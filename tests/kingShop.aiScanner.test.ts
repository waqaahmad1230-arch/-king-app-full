import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  AI_SCAN_RATE_LIMIT_MAX_SCANS,
  AI_SCAN_RATE_LIMIT_REDIS_KEY_PREFIX,
  AI_SCAN_RATE_LIMIT_WINDOW_MS,
  AI_SCAN_SLIDING_WINDOW_LUA,
  registerKingShopRoutes,
  type ScannedProductData,
  type VerifiedUser,
} from '../server/kingShopBackend.ts';
import {
  extractAiScanApiErrorMessage,
  isHtmlResponseText,
  isServerWarmupHtml,
  normalizeScannedProductData,
  parseAiScanHttpResponse,
  resolveImageMimeFromFile,
  scrubAiScannerSecrets,
} from '../src/utils/aiProductScanner.ts';

const SUPER_ADMIN_EMAIL = 'waqaahmad1230@gmail.com';
const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

/**
 * Shared atomic sorted-set store simulating Upstash Redis EVAL execution across
 * isolated serverless instances. Runs synchronously inside each step (like Redis single-thread EVAL).
 */
function createMockUpstashSortedSetStore() {
  const zsets = new Map<string, Array<{ member: string; score: number }>>();
  const keysSeen: string[] = [];
  let failError: Error | null = null;
  let delayMs = 0;

  return {
    clear() {
      zsets.clear();
      keysSeen.length = 0;
      failError = null;
      delayMs = 0;
    },
    setFailure(err: Error | null) {
      failError = err;
    },
    setDelayMs(ms: number) {
      delayMs = ms;
    },
    getKeysSeen() {
      return [...keysSeen];
    },
    async execute(command: Array<string | number>): Promise<unknown> {
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      if (failError) {
        throw failError;
      }

      assert.equal(command[0], 'EVAL');
      assert.equal(command[1], AI_SCAN_SLIDING_WINDOW_LUA);
      assert.equal(command[2], '1');

      const key = String(command[3]);
      const now = Number(command[4]);
      const windowMs = Number(command[5]);
      const limit = Number(command[6]);
      const member = String(command[7]);
      const cutoff = now - windowMs;

      keysSeen.push(key);

      let entries = (zsets.get(key) || []).filter((item) => item.score > cutoff);
      entries.sort((a, b) => a.score - b.score);

      if (entries.length >= limit) {
        const oldestScore = entries[0]?.score ?? now;
        const retryAfterMs = Math.max(1000, oldestScore + windowMs - now);
        zsets.set(key, entries);
        return [0, entries.length, retryAfterMs];
      }

      entries.push({ member, score: now });
      entries.sort((a, b) => a.score - b.score);
      zsets.set(key, entries);
      return [1, entries.length, 0];
    },
  };
}

describe('KING SHOP AI Product Scanner Audit, Security, Accuracy & Distributed Rate Limiting', () => {
  let server: http.Server;
  let baseUrl = '';
  let aiAdapterCallCount = 0;
  let simulatedNowMs = Date.parse('2026-12-08T01:00:00.000Z');
  const upstashStore = createMockUpstashSortedSetStore();

  let mockAdapterImpl: (params: {
    cleanBase64: string;
    cleanMime: string;
    categoryHint?: string;
  }) => Promise<ScannedProductData>;

  const TEST_USERS: Record<string, VerifiedUser> = {
    'token-customer': {
      uid: 'cust_123',
      email: 'customer@example.com',
      emailVerified: true,
      name: 'Regular Customer',
    },
    'token-staff': {
      uid: 'staff_456',
      email: 'staff@kingshop.com',
      emailVerified: true,
      name: 'Store Staff',
    },
    'token-supplier': {
      uid: 'supplier_789',
      email: 'supplier@kingshop.com',
      emailVerified: true,
      name: 'Mobile Supplier',
    },
    'token-partner': {
      uid: 'partner_101',
      email: 'financing@partner.pk',
      emailVerified: true,
      name: 'Financing Partner',
    },
    'token-normal-admin': {
      uid: 'admin_202',
      email: 'manager@kingshop.com',
      emailVerified: true,
      name: 'Normal Admin',
    },
    'token-unverified-admin': {
      uid: 'unverified_admin',
      email: SUPER_ADMIN_EMAIL,
      emailVerified: false,
      name: 'Unverified Admin',
    },
    'token-super-admin': {
      uid: 'super_admin_uid',
      email: SUPER_ADMIN_EMAIL,
      emailVerified: true,
      name: 'KING Super Admin',
    },
  };

  function createAuthMiddlewares() {
    const authenticate = (req: Request, res: Response, next: NextFunction) => {
      const auth = req.headers.authorization;
      if (!auth || !auth.startsWith('Bearer ')) {
        return res.status(401).json({ error: { message: 'Authentication required.' } });
      }
      const u = TEST_USERS[auth.slice(7)];
      if (!u) {
        return res.status(401).json({ error: { message: 'Invalid or expired authentication token.' } });
      }
      (req as any).user = u;
      next();
    };
    const requireSuperAdmin = (req: Request, res: Response, next: NextFunction) => {
      const u = (req as any).user as VerifiedUser | undefined;
      if (!u || u.email !== SUPER_ADMIN_EMAIL || u.emailVerified !== true) {
        return res.status(403).json({
          error: { message: 'Access denied. Verified Super Admin privileges required.' },
        });
      }
      next();
    };
    return { authenticate, requireSuperAdmin };
  }

  const apiCall = async (
    token: string | null,
    body: any,
    extraHeaders: Record<string, string> = {},
    targetBaseUrl = baseUrl
  ) => {
    const rawBody = typeof body === 'string' ? body : JSON.stringify(body);
    const res = await fetch(`${targetBaseUrl}/api/shop/admin/ai-scan-product`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...extraHeaders,
      },
      body: rawBody,
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, headers: res.headers, json, text };
  };

  before(async () => {
    mockAdapterImpl = async () => ({
      name: 'Samsung Galaxy S24 Ultra Titanium Gray',
      category: 'Mobiles',
      description: 'Flagship smartphone visible in product photo.',
      brand: 'Samsung',
      model: 'Galaxy S24 Ultra',
      color: 'Titanium Gray',
      condition: 'needs_verification',
      ptaStatus: 'needs_verification',
      specifications: [
        { label: 'Display', value: '6.8-inch QHD+ AMOLED (Needs Verification)', status: 'needs_verification' },
        { label: 'Battery', value: 'Not Found', status: 'not_found' },
      ],
      confidenceNote: 'RAM, storage, PTA status, warranty, and price are not printed on the shown surface.',
    });

    const app = express();
    const { authenticate, requireSuperAdmin } = createAuthMiddlewares();

    registerKingShopRoutes(app, null, authenticate, requireSuperAdmin, (_r, _s, n) => n(), {
      nowProvider: () => new Date(simulatedNowMs),
      upstashCommandExecutor: (cmd) => upstashStore.execute(cmd),
      aiScannerAdapter: async (params) => {
        aiAdapterCallCount += 1;
        return mockAdapterImpl(params);
      },
    });

    server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(() => {
    aiAdapterCallCount = 0;
    simulatedNowMs = Date.parse('2026-12-08T01:00:00.000Z');
    upstashStore.clear();
  });

  it('1. Rejects unauthenticated, customer, staff, supplier, financing partner, normal admin, and unverified-email admin BEFORE rate limiter, JSON parsing, or AI', async () => {
    // Even if Upstash is failing, unauthorized callers must still get 401/403 (never 503 or AI execution)
    upstashStore.setFailure(new Error('Simulated Redis outage'));

    const unauth = await apiCall(null, '{malformed-json');
    assert.equal(unauth.status, 401);
    assert.equal(aiAdapterCallCount, 0);

    for (const token of [
      'token-customer',
      'token-staff',
      'token-supplier',
      'token-partner',
      'token-normal-admin',
      'token-unverified-admin',
    ]) {
      const denied = await apiCall(token, '{malformed-json', {
        'X-User-Id': 'super_admin_uid',
        'X-Admin-Email': SUPER_ADMIN_EMAIL,
      });
      assert.equal(denied.status, 403, `Expected 403 for ${token}`);
      assert.equal(aiAdapterCallCount, 0);
    }

    assert.equal(upstashStore.getKeysSeen().length, 0);
  });

  it('2. Accepts imageBase64 (and legacy image alias) for verified Super Admin without inventing missing specs', async () => {
    const res = await apiCall('token-super-admin', {
      imageBase64: SAMPLE_PNG_BASE64,
      mimeType: 'image/png',
      categoryHint: 'Mobiles',
    });
    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.equal(aiAdapterCallCount, 1);
    assert.equal(res.json.data.name, 'Samsung Galaxy S24 Ultra Titanium Gray');
    assert.equal(res.json.data.category, 'Mobiles');
    assert.equal(res.json.data.brand, 'Samsung');
    assert.equal(res.json.data.model, 'Galaxy S24 Ultra');
    assert.equal(res.json.data.condition, 'needs_verification');
    assert.equal(res.json.data.ptaStatus, 'needs_verification');
    assert.equal(res.json.data.suggestedOriginalPrice, undefined);
    assert.ok(res.json.data.fieldsNeedingVerification.includes('Price'));
    assert.ok(res.json.data.fieldsNeedingVerification.includes('PTA Status'));
    assert.ok(res.json.data.fieldsNeedingVerification.includes('Condition'));

    // Also supports data-URI prefixed legacy `image` field cleanly
    const legacyRes = await apiCall('token-super-admin', {
      image: `data:image/png;base64,${SAMPLE_PNG_BASE64}`,
      mimeType: 'image/png',
    });
    assert.equal(legacyRes.status, 200);
    assert.equal(legacyRes.json.success, true);
    assert.equal(aiAdapterCallCount, 2);
  });

  it('3. Validates missing payload, unsupported MIME format, corrupted base64, and >4MB size cleanly', async () => {
    const missing = await apiCall('token-super-admin', { mimeType: 'image/png' });
    assert.equal(missing.status, 400);
    assert.equal(typeof missing.json.error.message, 'string');
    assert.equal(aiAdapterCallCount, 0);

    const badMime = await apiCall('token-super-admin', {
      imageBase64: SAMPLE_PNG_BASE64,
      mimeType: 'image/gif',
    });
    assert.equal(badMime.status, 400);
    assert.ok(badMime.json.error.message.includes('Unsupported image format'));
    assert.equal(aiAdapterCallCount, 0);

    const badEncoding = await apiCall('token-super-admin', {
      imageBase64: '!!!not-valid-base64!!!',
      mimeType: 'image/png',
    });
    assert.equal(badEncoding.status, 400);
    assert.equal(aiAdapterCallCount, 0);

    // >4MB decoded buffer must reject with 400
    const oversizedBase64 = Buffer.alloc(4 * 1024 * 1024 + 512, 65).toString('base64');
    const oversized = await apiCall('token-super-admin', {
      imageBase64: oversizedBase64,
      mimeType: 'image/jpeg',
    });
    assert.equal(oversized.status, 400);
    assert.ok(oversized.json.error.message.includes('4MB'));
    assert.equal(aiAdapterCallCount, 0);
  });

  it('4. Handles non-mobile product categories without adding smartphone-only PTA defaults', () => {
    const audioResult = normalizeScannedProductData(
      {
        name: 'Sony WH-1000XM5 Wireless Headphones',
        category: 'Headphones / Audio',
        description: 'Over-ear wireless noise-canceling headphones visible in matte black.',
        brand: 'Sony',
        model: 'WH-1000XM5',
        color: 'Black',
        ram: 'Needs Verification',
        warranty: 'Not Visible',
        specifications: [
          { label: 'Connectivity', value: 'Bluetooth', status: 'verified' },
          { label: 'Battery Life', value: 'Needs Verification', status: 'needs_verification' },
        ],
      },
      'Audio'
    );

    assert.equal(audioResult.category, 'Audio');
    assert.equal(audioResult.ptaStatus, undefined);
    assert.equal(audioResult.ram, undefined);
    assert.equal(audioResult.warranty, undefined);
    assert.equal(audioResult.condition, 'needs_verification');
    assert.ok(audioResult.fieldsNeedingVerification?.includes('Price'));
    assert.ok(audioResult.fieldsNeedingVerification?.includes('Warranty'));
    assert.equal(audioResult.specifications?.[0]?.status, 'verified');
    assert.equal(audioResult.specifications?.[1]?.status, 'needs_verification');
  });

  it('5. Error extraction NEVER renders [object Object] and ALWAYS scrubs sensitive secrets', async () => {
    const msg1 = extractAiScanApiErrorMessage(
      { error: { message: 'Image base64 payload is required.' } },
      400
    );
    assert.equal(msg1, 'Image base64 payload is required.');
    assert.equal(msg1.includes('[object Object]'), false);

    const msg2 = extractAiScanApiErrorMessage({ ok: false, error: 'Payload too large' }, 413);
    assert.equal(msg2, 'Payload too large');

    const msg3 = extractAiScanApiErrorMessage(
      new Error('{"error":{"code":503,"message":"This model is currently experiencing high demand."}}'),
      503
    );
    assert.equal(msg3, 'This model is currently experiencing high demand.');

    const prevImpl = mockAdapterImpl;
    mockAdapterImpl = async () => {
      throw new Error('Upstream failed with key AIzaSyD1234567890abcdefghijklmnop and Bearer secret_jwt_token_12345');
    };
    const errRes = await apiCall('token-super-admin', {
      imageBase64: SAMPLE_PNG_BASE64,
      mimeType: 'image/png',
    });
    mockAdapterImpl = prevImpl;

    assert.equal(errRes.status, 502);
    assert.equal(errRes.json.error.message.includes('AIzaSy'), false);
    assert.equal(errRes.json.error.message.includes('secret_jwt_token_12345'), false);
    assert.ok(errRes.json.error.message.includes('[REDACTED_KEY]'));
    assert.ok(errRes.json.error.message.includes('Bearer [REDACTED_TOKEN]'));

    assert.equal(resolveImageMimeFromFile({ type: '', name: 'IMG_2026.JPG' }), 'image/jpeg');
    assert.equal(resolveImageMimeFromFile({ type: 'image/jpg', name: 'photo' }), 'image/jpeg');
    assert.equal(resolveImageMimeFromFile({ type: 'image/webp', name: 'photo.webp' }), 'image/webp');
    assert.equal(scrubAiScannerSecrets('x-goog-api-key=AIzaSySecret12345678901234'), 'x-goog-api-key=[REDACTED]');
  });

  it('6. Distributed Rate Limit: allows 10 scans per 10-minute window, blocks 11th with HTTP 429 + Retry-After before body parsing/AI, and ignores spoofed UIDs', async () => {
    for (let i = 1; i <= AI_SCAN_RATE_LIMIT_MAX_SCANS; i++) {
      const okRes = await apiCall(
        'token-super-admin',
        {
          imageBase64: SAMPLE_PNG_BASE64,
          mimeType: 'image/png',
          uid: `spoofed_uid_${i}`,
        },
        {
          'X-User-Id': `spoofed_header_uid_${i}`,
          'X-Forwarded-For': `10.0.0.${i}`,
        }
      );
      assert.equal(okRes.status, 200, `Scan #${i} should succeed`);
      assert.equal(okRes.headers.get('x-ratelimit-limit'), '10');
      assert.equal(okRes.headers.get('x-ratelimit-remaining'), String(10 - i));
    }

    assert.equal(aiAdapterCallCount, 10);

    // Every single Redis key used MUST be the verified Firebase UID bucket, ignoring spoofed headers/body
    for (const usedKey of upstashStore.getKeysSeen()) {
      assert.equal(usedKey, `${AI_SCAN_RATE_LIMIT_REDIS_KEY_PREFIX}super_admin_uid`);
    }

    // 11th request (even with malformed JSON!) must be rejected with HTTP 429 BEFORE jsonParser & BEFORE Gemini
    const blockedRes = await apiCall('token-super-admin', '{malformed-json-not-parsed');
    assert.equal(blockedRes.status, 429);
    assert.equal(blockedRes.json.error.code, 'AI_SCAN_RATE_LIMIT_EXCEEDED');
    assert.equal(blockedRes.headers.get('x-ratelimit-remaining'), '0');
    const retryAfter = Number(blockedRes.headers.get('retry-after'));
    assert.ok(Number.isFinite(retryAfter) && retryAfter > 0 && retryAfter <= 600);
    assert.equal(aiAdapterCallCount, 10, '11th scan must NOT invoke Gemini adapter');
  });

  it('7. Distributed Rate Limit: accurately resets on 10-minute rolling window (partial & full expiry)', async () => {
    // 5 scans at t = 0
    for (let i = 0; i < 5; i++) {
      const res = await apiCall('token-super-admin', { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' });
      assert.equal(res.status, 200);
    }

    // Advance 5 minutes -> 5 more scans at t = +5m (total 10 in rolling window)
    simulatedNowMs += 5 * 60 * 1000;
    for (let i = 0; i < 5; i++) {
      const res = await apiCall('token-super-admin', { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' });
      assert.equal(res.status, 200);
    }

    // At t = +6m, still blocked (Retry-After should reflect ~4m = 240s remaining until t=0 entries expire!)
    simulatedNowMs += 60 * 1000;
    const blockedMid = await apiCall('token-super-admin', { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' });
    assert.equal(blockedMid.status, 429);
    const midRetryAfter = Number(blockedMid.headers.get('retry-after'));
    assert.ok(midRetryAfter >= 235 && midRetryAfter <= 245, `Expected ~240s retry-after, got ${midRetryAfter}`);

    // Advance past t = 10m + 1s (first 5 scans expired, 5 scans from t=+5m remain active!)
    simulatedNowMs += 4 * 60 * 1000 + 1_000;
    for (let i = 0; i < 5; i++) {
      const res = await apiCall('token-super-admin', { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' });
      assert.equal(res.status, 200, `Rolling slot #${i + 1} should reopen after first 5 scans expire`);
    }
    const blockedAgain = await apiCall('token-super-admin', { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' });
    assert.equal(blockedAgain.status, 429);

    // Advance past full 10-minute window -> full reset (all 10 available again)
    simulatedNowMs += AI_SCAN_RATE_LIMIT_WINDOW_MS + 1_000;
    const resetRes = await apiCall('token-super-admin', { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.headers.get('x-ratelimit-remaining'), '9');
  });

  it('8. Concurrency across simulated Vercel serverless instances: strictly 10 of 15 concurrent scans pass', async () => {
    const { authenticate, requireSuperAdmin } = createAuthMiddlewares();
    let instanceACalls = 0;
    let instanceBCalls = 0;

    // Slight async latency on Redis round-trip to maximize concurrent overlap across both instances
    upstashStore.setDelayMs(15);

    const appA = express();
    registerKingShopRoutes(appA, null, authenticate, requireSuperAdmin, (_r, _s, n) => n(), {
      nowProvider: () => new Date(simulatedNowMs),
      upstashCommandExecutor: (cmd) => upstashStore.execute(cmd),
      aiScannerAdapter: async () => {
        instanceACalls += 1;
        return { name: 'Instance A Scan', category: 'Mobiles', description: 'OK' };
      },
    });

    const appB = express();
    registerKingShopRoutes(appB, null, authenticate, requireSuperAdmin, (_r, _s, n) => n(), {
      nowProvider: () => new Date(simulatedNowMs),
      upstashCommandExecutor: (cmd) => upstashStore.execute(cmd),
      aiScannerAdapter: async () => {
        instanceBCalls += 1;
        return { name: 'Instance B Scan', category: 'Mobiles', description: 'OK' };
      },
    });

    const srvA = appA.listen(0);
    const srvB = appB.listen(0);
    await Promise.all([
      new Promise<void>((r) => srvA.once('listening', r)),
      new Promise<void>((r) => srvB.once('listening', r)),
    ]);

    try {
      const urlA = `http://127.0.0.1:${(srvA.address() as any).port}`;
      const urlB = `http://127.0.0.1:${(srvB.address() as any).port}`;

      const requests = Array.from({ length: 15 }, (_, idx) =>
        apiCall(
          'token-super-admin',
          { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' },
          {},
          idx % 2 === 0 ? urlA : urlB
        )
      );

      const responses = await Promise.all(requests);
      const passed = responses.filter((r) => r.status === 200);
      const limited = responses.filter((r) => r.status === 429);

      assert.equal(passed.length, 10, 'Exactly 10 concurrent requests must pass across instances');
      assert.equal(limited.length, 5, 'Exactly 5 concurrent requests must receive HTTP 429');
      assert.equal(instanceACalls + instanceBCalls, 10, 'Exactly 10 Gemini calls total');
    } finally {
      await Promise.all([
        new Promise<void>((r) => srvA.close(() => r())),
        new Promise<void>((r) => srvB.close(() => r())),
      ]);
    }
  });

  it('9. Fail-closed safety: Upstash connection outage OR unconfigured Upstash returns HTTP 503 with ZERO fallback and ZERO secret leak', async () => {
    // Case A: Upstash command fails with secret token in error message
    upstashStore.setFailure(
      new Error('connect ECONNREFUSED https://secret-host.upstash.io Authorization: Bearer super_secret_upstash_tok')
    );

    const outageRes = await apiCall('token-super-admin', '{malformed-should-not-reach-json-parser');
    assert.equal(outageRes.status, 503);
    assert.equal(outageRes.json.error.code, 'AI_SCAN_RATE_LIMIT_UNAVAILABLE');
    assert.equal(outageRes.text.includes('super_secret_upstash_tok'), false);
    assert.equal(outageRes.text.includes('secret-host.upstash.io'), false);
    assert.equal(aiAdapterCallCount, 0);

    // Case B: Production wiring with NO upstashCommandExecutor override and NO env vars configured -> MUST fail closed 503
    const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
    const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;

    const { authenticate, requireSuperAdmin } = createAuthMiddlewares();
    const unconfiguredApp = express();
    let unconfiguredAiCalls = 0;
    registerKingShopRoutes(unconfiguredApp, null, authenticate, requireSuperAdmin, (_r, _s, n) => n(), {
      aiScannerAdapter: async () => {
        unconfiguredAiCalls += 1;
        return { name: 'Should Never Run', category: 'Mobiles', description: 'Blocked' };
      },
    });
    const unconfSrv = unconfiguredApp.listen(0);
    await new Promise<void>((r) => unconfSrv.once('listening', r));

    try {
      const unconfUrl = `http://127.0.0.1:${(unconfSrv.address() as any).port}`;
      const res = await apiCall(
        'token-super-admin',
        { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' },
        {},
        unconfUrl
      );
      assert.equal(res.status, 503);
      assert.equal(res.json.error.code, 'AI_SCAN_RATE_LIMIT_UNAVAILABLE');
      assert.equal(unconfiguredAiCalls, 0);
    } finally {
      if (prevUrl !== undefined) process.env.UPSTASH_REDIS_REST_URL = prevUrl;
      if (prevToken !== undefined) process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
      await new Promise<void>((r) => unconfSrv.close(() => r()));
    }
  });

  it('10. Never renders raw HTML documents (warmup, Vite error, 403/502/503 proxy HTML) inside AI scanner error box', () => {
    const warmupHtml = `<!doctype html><html lang="en"><head><title>Starting Server...</title></head><body><h1>Please wait while your application starts...</h1><p>There was an error during the build process.</p><button class="reload-button">Reload now</button><script>document.querySelector("h1").textContent = "Your application failed to start";</script></body></html>`;
    assert.equal(isHtmlResponseText(warmupHtml), true);

    const extractedWarmup200 = extractAiScanApiErrorMessage(warmupHtml, 200, 'AI Product Scanner failed (HTTP 200).', 'text/html');
    assert.equal(extractedWarmup200.includes('<'), false);
    assert.equal(extractedWarmup200.includes('Your application failed to start'), false);
    assert.equal(extractedWarmup200.includes('build process'), false);
    assert.match(extractedWarmup200, /temporarily unavailable/i);

    const extractedWarmup503 = extractAiScanApiErrorMessage(warmupHtml, 503, undefined, 'text/html; charset=utf-8');
    assert.equal(extractedWarmup503.includes('<'), false);
    assert.match(extractedWarmup503, /temporarily unavailable/i);

    const forbiddenHtml = '<html><head><title>403 Forbidden</title></head><body><h1>403 Forbidden</h1></body></html>';
    const extractedForbidden = extractAiScanApiErrorMessage(forbiddenHtml, 403, undefined, 'text/html');
    assert.equal(extractedForbidden.includes('<'), false);
    assert.match(extractedForbidden, /Access denied/i);

    const thrownHtmlErr = extractAiScanApiErrorMessage(new Error('<div>502 Bad Gateway</div>'), 0, 'Fallback');
    assert.equal(thrownHtmlErr.includes('<'), false);
    assert.match(thrownHtmlErr, /unexpected server page|temporarily unavailable/i);

    const generic200NonJson = extractAiScanApiErrorMessage('not-json-plain-text', 200);
    assert.equal(generic200NonJson, 'not-json-plain-text');

    const empty200NonJson = extractAiScanApiErrorMessage('', 200);
    assert.match(empty200NonJson, /unexpected response format/i);
  });

  it('11. Local dev single-instance fallback enforces 10-scan/10-min limit when Upstash is unset in dev, while Vercel/production/partial-config still fail closed with 503', async () => {
    const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
    const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
    const prevNodeEnv = process.env.NODE_ENV;
    const prevVercel = process.env.VERCEL;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.VERCEL;
    process.env.NODE_ENV = 'development';

    let fakeNowMs = 1_800_000_000_000;
    const { authenticate, requireSuperAdmin } = createAuthMiddlewares();
    const devApp = express();
    let devAiCalls = 0;
    registerKingShopRoutes(devApp, null, authenticate, requireSuperAdmin, (_r, _s, n) => n(), {
      nowProvider: () => new Date(fakeNowMs),
      allowLocalDevRateLimitFallback: true,
      aiScannerAdapter: async () => {
        devAiCalls += 1;
        return { name: 'Dev Scanned Product', category: 'Mobiles', description: 'OK' };
      },
    });
    const devSrv = devApp.listen(0);
    await new Promise<void>((r) => devSrv.once('listening', r));

    try {
      const devUrl = `http://127.0.0.1:${(devSrv.address() as any).port}`;

      // 1..10 succeed in local dev without Upstash
      for (let i = 1; i <= 10; i++) {
        const res = await apiCall('token-super-admin', { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' }, {}, devUrl);
        assert.equal(res.status, 200, `Dev fallback scan #${i} should succeed`);
      }
      assert.equal(devAiCalls, 10);

      // 11th request blocked with HTTP 429 + Retry-After before AI call
      const blocked = await apiCall('token-super-admin', { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' }, {}, devUrl);
      assert.equal(blocked.status, 429);
      assert.equal(blocked.json.error.code, 'AI_SCAN_RATE_LIMIT_EXCEEDED');
      assert.ok(Number(blocked.headers.get('retry-after')) >= 1);
      assert.equal(devAiCalls, 10);

      // Even with allowLocalDevRateLimitFallback: true, VERCEL=1 MUST fail closed 503
      process.env.VERCEL = '1';
      const vercelRes = await apiCall('token-super-admin', { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' }, {}, devUrl);
      assert.equal(vercelRes.status, 503);
      assert.equal(vercelRes.json.error.code, 'AI_SCAN_RATE_LIMIT_UNAVAILABLE');
      delete process.env.VERCEL;

      // Even with allowLocalDevRateLimitFallback: true, NODE_ENV=production MUST fail closed 503
      process.env.NODE_ENV = 'production';
      const prodRes = await apiCall('token-super-admin', { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' }, {}, devUrl);
      assert.equal(prodRes.status, 503);
      assert.equal(prodRes.json.error.code, 'AI_SCAN_RATE_LIMIT_UNAVAILABLE');
      process.env.NODE_ENV = 'development';

      // Partial Upstash config (URL set, token missing) MUST fail closed 503
      process.env.UPSTASH_REDIS_REST_URL = 'https://partial-only.upstash.io';
      const partialRes = await apiCall('token-super-admin', { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' }, {}, devUrl);
      assert.equal(partialRes.status, 503);
      delete process.env.UPSTASH_REDIS_REST_URL;

      // Advance >10 min in dev: window resets cleanly
      fakeNowMs += AI_SCAN_RATE_LIMIT_WINDOW_MS + 1000;
      const resetRes = await apiCall('token-super-admin', { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' }, {}, devUrl);
      assert.equal(resetRes.status, 200);
      assert.equal(devAiCalls, 11);
    } finally {
      if (prevUrl !== undefined) process.env.UPSTASH_REDIS_REST_URL = prevUrl;
      else delete process.env.UPSTASH_REDIS_REST_URL;
      if (prevToken !== undefined) process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
      else delete process.env.UPSTASH_REDIS_REST_TOKEN;
      if (prevNodeEnv !== undefined) process.env.NODE_ENV = prevNodeEnv;
      else delete process.env.NODE_ENV;
      if (prevVercel !== undefined) process.env.VERCEL = prevVercel;
      else delete process.env.VERCEL;
      await new Promise<void>((r) => devSrv.close(() => r()));
    }
  });

  it('12. Content-Type-first parsing handles Vercel 500 plain-text ("An error o..."), JSON errors, HTML proxy errors, stack traces, and pre-parsed Vercel req.body safely', async () => {
    // 1) Vercel 500 plain-text response starting with "An error o..."
    const vercelPlain = parseAiScanHttpResponse({
      status: 500,
      contentType: 'text/plain; charset=utf-8',
      rawText: 'An error occurred with your application and your request could not be completed. Please try again later.',
    });
    assert.equal(vercelPlain.ok, false);
    if (vercelPlain.ok === false) {
      assert.equal(vercelPlain.status, 500);
      assert.match(vercelPlain.error, /HTTP 500/);
      assert.equal(vercelPlain.error.includes('Unexpected token'), false);
    }

    // 2) Upstream plain-text error preserving HTTP status and stripping stack trace
    const upstreamPlain = parseAiScanHttpResponse({
      status: 502,
      contentType: 'text/plain',
      rawText: 'Upstream gateway timeout\n    at Object.handler (/var/task/api/shop.js:12:5)',
    });
    assert.equal(upstreamPlain.ok, false);
    if (upstreamPlain.ok === false) {
      assert.equal(upstreamPlain.status, 502);
      assert.match(upstreamPlain.error, /Upstream gateway timeout/);
      assert.match(upstreamPlain.error, /502/);
      assert.equal(upstreamPlain.error.includes('/var/task'), false);
    }

    // 3) Malformed body even with application/json Content-Type never crashes
    const brokenJson = parseAiScanHttpResponse({
      status: 502,
      contentType: 'application/json; charset=utf-8',
      rawText: 'An error occurred upstream',
    });
    assert.equal(brokenJson.ok, false);
    if (brokenJson.ok === false) {
      assert.equal(brokenJson.status, 502);
      assert.match(brokenJson.error, /HTTP 502/);
      assert.equal(brokenJson.error.includes('Unexpected token'), false);
    }

    // 4) Valid JSON error response preserves HTTP status and message
    const validJsonErr = parseAiScanHttpResponse({
      status: 429,
      contentType: 'application/json',
      rawText: JSON.stringify({ error: { message: 'Rate limit exceeded. Retry after 45s.' } }),
    });
    assert.equal(validJsonErr.ok, false);
    if (validJsonErr.ok === false) {
      assert.equal(validJsonErr.status, 429);
      assert.match(validJsonErr.error, /Rate limit exceeded/);
      assert.match(validJsonErr.error, /429/);
    }

    // 5) Raw SyntaxError "Unexpected token 'A', \"An error o\"..." never leaks directly
    const rawSyntaxMsg = extractAiScanApiErrorMessage(
      new SyntaxError(`Unexpected token 'A', "An error o"... is not valid JSON`),
      502
    );
    assert.equal(rawSyntaxMsg.includes("Unexpected token 'A'"), false);
    assert.match(rawSyntaxMsg, /HTTP 502/);

    // 6) Valid JSON success payload returns extracted data cleanly
    const validOk = parseAiScanHttpResponse({
      status: 200,
      contentType: 'application/json; charset=utf-8',
      rawText: JSON.stringify({
        success: true,
        data: {
          name: 'Samsung Galaxy S24 Ultra',
          category: 'Mobiles',
          description: 'Visible retail box.',
          brand: 'Samsung',
          model: 'Galaxy S24 Ultra',
        },
      }),
    });
    assert.equal(validOk.ok, true);
    if (validOk.ok) {
      assert.equal(validOk.data.name, 'Samsung Galaxy S24 Ultra');
      assert.equal(validOk.data.category, 'Mobiles');
    }

    // 7) Backend pre-parsed req.body (Vercel @vercel/node behavior) works without hanging express.json()
    const { authenticate, requireSuperAdmin } = createAuthMiddlewares();
    const preParsedApp = express();
    preParsedApp.use((req: any, _res, next) => {
      req.body = JSON.stringify({ imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png', categoryHint: 'Gaming' });
      next();
    });
    registerKingShopRoutes(preParsedApp, null, authenticate, requireSuperAdmin, (_r, _s, n) => n(), {
      upstashCommandExecutor: (cmd) => upstashStore.execute(cmd),
      aiScannerAdapter: async () => ({
        name: 'PreParsed Console',
        category: 'Gaming',
        description: 'Detected cleanly.',
      }),
    });
    const srv = preParsedApp.listen(0);
    await new Promise<void>((r) => srv.once('listening', r));
    try {
      const preUrl = `http://127.0.0.1:${(srv.address() as any).port}`;
      const r = await apiCall('token-super-admin', undefined, {}, preUrl);
      assert.equal(r.status, 200);
      assert.equal(r.json.success, true);
      assert.equal(r.json.data.name, 'PreParsed Console');
    } finally {
      await new Promise<void>((r) => srv.close(() => r()));
    }
  });

  it('13. Distinguishes Nginx server warmup HTML (retryableWarmup) from Vite build errors and TimeoutError cleanly', () => {
    const pureWarmupHtml =
      '<!doctype html><html lang="en"><head><title>Starting Server...</title></head><body><h1>Please wait while your application starts...</h1></body></html>';
    assert.equal(isServerWarmupHtml(pureWarmupHtml), true);

    const parsedWarmup = parseAiScanHttpResponse({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      rawText: pureWarmupHtml,
    });
    assert.equal(parsedWarmup.ok, false);
    if (parsedWarmup.ok === false) {
      assert.equal(parsedWarmup.retryableWarmup, true);
      assert.match(parsedWarmup.error, /temporarily unavailable/i);
      assert.equal(parsedWarmup.error.includes('rate-limit'), false);
    }

    const buildErrorHtml =
      '<!doctype html><html><head><title>Starting Server...</title></head><body><h1>Your application failed to start</h1><p>There was an error during the build process.</p></body></html>';
    const parsedBuildErr = parseAiScanHttpResponse({
      status: 200,
      contentType: 'text/html',
      rawText: buildErrorHtml,
    });
    assert.equal(parsedBuildErr.ok, false);
    if (parsedBuildErr.ok === false) {
      assert.equal(parsedBuildErr.retryableWarmup, undefined);
      assert.match(parsedBuildErr.error, /startup issue/i);
    }

    const timeoutMsg = extractAiScanApiErrorMessage(Object.assign(new Error('signal timed out'), { name: 'TimeoutError' }));
    assert.match(timeoutMsg, /timed out/i);
  });

  it('14. Restored AI Product Scanner uses solely original gemini-4-hydrogen model with no unapproved fallback models', () => {
    const backendSrc = fs.readFileSync(path.resolve(process.cwd(), 'server/kingShopBackend.ts'), 'utf8');
    const scanSectionStart = backendSrc.indexOf("'/api/shop/admin/ai-scan-product'");
    assert.ok(scanSectionStart > 0);
    const scanSection = backendSrc.slice(scanSectionStart);

    assert.ok(scanSection.includes("gemini-4-hydrogen"), 'Original gemini-4-hydrogen model must be configured');
    assert.equal(scanSection.includes('gemini-3.1-flash-lite'), false);
    assert.equal(scanSection.includes('gemini-3.5-flash-lite'), false);
    assert.equal(scanSection.includes('gemini-3.5-flash'), false);
  });
});
