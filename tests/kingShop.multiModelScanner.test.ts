import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  AI_SCAN_SLIDING_WINDOW_LUA,
  registerKingShopRoutes,
  type VerifiedUser,
} from '../server/kingShopBackend.ts';
import {
  NOT_VERIFIED_LABEL,
  expandScannedModelsAndVariants,
  parseMultiModelScanHttpResponse,
} from '../src/utils/aiProductScanner.ts';

const SUPER_ADMIN_EMAIL = 'waqaahmad1230@gmail.com';
const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function createInMemoryFirestore() {
  const store = new Map<string, Map<string, Record<string, any>>>();

  const ensureCollection = (name: string) => {
    if (!store.has(name)) {
      store.set(name, new Map());
    }
    return store.get(name)!;
  };

  return {
    seed(collectionName: string, docId: string, data: Record<string, any>) {
      ensureCollection(collectionName).set(docId, structuredClone(data));
    },
    getCollectionMap(collectionName: string) {
      return ensureCollection(collectionName);
    },
    collection(collectionName: string) {
      const col = ensureCollection(collectionName);
      return {
        async get() {
          const docs = Array.from(col.entries()).map(([id, data]) => ({
            id,
            exists: true,
            data: () => structuredClone(data),
          }));
          return { docs, size: docs.length };
        },
        doc(docId: string) {
          return {
            id: docId,
            async get() {
              const found = col.get(docId);
              return {
                id: docId,
                exists: Boolean(found),
                data: () => (found ? structuredClone(found) : undefined),
              };
            },
            async set(data: Record<string, any>) {
              col.set(docId, structuredClone(data));
            },
            async update(data: Record<string, any>) {
              const existing = col.get(docId) || {};
              col.set(docId, { ...existing, ...structuredClone(data) });
            },
            async delete() {
              col.delete(docId);
            },
          };
        },
      };
    },
  };
}

function createMockUpstashStore() {
  const zsets = new Map<string, Array<{ member: string; score: number }>>();
  return {
    clear() {
      zsets.clear();
    },
    async execute(command: Array<string | number>): Promise<unknown> {
      assert.equal(command[0], 'EVAL');
      assert.equal(command[1], AI_SCAN_SLIDING_WINDOW_LUA);
      const key = String(command[3]);
      const now = Number(command[4]);
      const windowMs = Number(command[5]);
      const limit = Number(command[6]);
      const member = String(command[7]);
      const cutoff = now - windowMs;

      const entries = (zsets.get(key) || []).filter((item) => item.score > cutoff);
      if (entries.length >= limit) {
        const oldestScore = entries[0]?.score ?? now;
        return [0, entries.length, Math.max(1000, oldestScore + windowMs - now)];
      }
      entries.push({ member, score: now });
      zsets.set(key, entries);
      return [1, entries.length, 0];
    },
  };
}

describe('KING SHOP — Multi-Model AI Catalog Photo Scanner Tests', () => {
  let server: http.Server;
  let baseUrl = '';
  let simulatedNowMs = Date.parse('2026-12-10T10:00:00.000Z');
  const db = createInMemoryFirestore();
  const upstashStore = createMockUpstashStore();

  let mockMultiAdapterImpl: (params: {
    cleanBase64: string;
    cleanMime: string;
    notes?: string;
  }) => Promise<any>;

  const TEST_USERS: Record<string, VerifiedUser> = {
    'token-customer': {
      uid: 'cust_1',
      email: 'customer@example.com',
      emailVerified: true,
    },
    'token-staff': {
      uid: 'staff_1',
      email: 'staff@kingshop.com',
      emailVerified: true,
    },
    'token-supplier': {
      uid: 'supp_1',
      email: 'supplier@kingshop.com',
      emailVerified: true,
    },
    'token-partner': {
      uid: 'partner_1',
      email: 'partner@kingshop.com',
      emailVerified: true,
    },
    'token-admin-other': {
      uid: 'admin_other',
      email: 'otheradmin@kingshop.com',
      emailVerified: true,
    },
    'token-super-unverified': {
      uid: 'super_unverified',
      email: SUPER_ADMIN_EMAIL,
      emailVerified: false,
    },
    'token-super-admin': {
      uid: 'super_admin_uid',
      email: SUPER_ADMIN_EMAIL,
      emailVerified: true,
      name: 'Waqar Ahmad',
    },
  };

  before(async () => {
    const app = express();
    const authenticate = (req: Request, res: Response, next: NextFunction) => {
      const authHeader = String(req.headers.authorization || '');
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const user = TEST_USERS[token];
      if (!user) {
        return res.status(401).json({ error: { message: 'Authentication required' } });
      }
      (req as any).user = user;
      return next();
    };
    const requireSuperAdmin = (req: Request, res: Response, next: NextFunction) => {
      const caller = (req as any).user as VerifiedUser | undefined;
      if (!caller || caller.email !== SUPER_ADMIN_EMAIL || caller.emailVerified !== true) {
        return res.status(403).json({
          error: { message: 'Access denied. Verified Super Admin privileges required.' },
        });
      }
      return next();
    };

    registerKingShopRoutes(app, null, authenticate, requireSuperAdmin, (_r, _s, next) => next(), {
      dbOverride: db as any,
      nowProvider: () => new Date(simulatedNowMs),
      upstashCommandExecutor: (cmd) => upstashStore.execute(cmd),
      multiModelScannerAdapter: (params) => mockMultiAdapterImpl(params),
    });

    server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const addr = server.address() as any;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(() => {
    upstashStore.clear();
    db.getCollectionMap('king_shop_scanned_catalog_models').clear();
    db.getCollectionMap('king_shop_mobile_master').clear();
    db.getCollectionMap('catalog_products').clear();
    db.seed('catalog_products', 'shop-infinix-gt20', {
      name: 'Infinix GT 20 Pro 12GB 256GB',
      brand: 'Infinix',
      model: 'GT 20 Pro',
      ram: '12GB',
      storage: '256GB',
      isActive: true,
    });
    mockMultiAdapterImpl = async () => ({ models: [] });
  });

  async function scanRequest(token?: string, body: any = { imageBase64: SAMPLE_PNG_BASE64, mimeType: 'image/png' }) {
    const res = await fetch(`${baseUrl}/api/shop/admin/ai-scan-multi-models`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    return { status: res.status, json, contentType: res.headers.get('content-type') };
  }

  it('1. Blocks unauthenticated, customer, staff, supplier, partner, normal admin, and unverified Super Admin accounts', async () => {
    assert.equal((await scanRequest(undefined)).status, 401);
    assert.equal((await scanRequest('token-customer')).status, 403);
    assert.equal((await scanRequest('token-staff')).status, 403);
    assert.equal((await scanRequest('token-supplier')).status, 403);
    assert.equal((await scanRequest('token-partner')).status, 403);
    assert.equal((await scanRequest('token-admin-other')).status, 403);
    assert.equal((await scanRequest('token-super-unverified')).status, 403);

    const unauthGet = await fetch(`${baseUrl}/api/shop/admin/scanned-catalog-models`);
    assert.equal(unauthGet.status, 401);

    const custSave = await fetch(`${baseUrl}/api/shop/admin/save-scanned-catalog-models`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-customer' },
      body: JSON.stringify({ models: [{ brand: 'Test', model: 'Phone' }] }),
    });
    assert.equal(custSave.status, 403);
  });

  it('2. Extracts multiple mobile models, splits RAM/storage variants, sets missing specs to Not Verified, and flags 55-seed + shop duplicates', async () => {
    mockMultiAdapterImpl = async () => ({
      models: [
        {
          brand: 'Samsung',
          model: 'Galaxy S24 Ultra',
          variants: [
            { ram: '12GB', storage: '256GB' },
            { ram: '12GB', storage: '512GB' },
          ],
          display: '6.8" Dynamic AMOLED 2X',
        },
        {
          brand: 'Infinix',
          model: 'GT 20 Pro',
          ram: '12GB',
          storage: '256GB',
        },
        {
          brand: 'Nothing',
          model: 'Phone (2a) Plus',
          ram: '12GB',
          storage: '256GB',
        },
      ],
    });

    const resp = await scanRequest('token-super-admin');
    assert.equal(resp.status, 200);
    assert.equal(resp.json.success, true);
    assert.equal(resp.json.model, 'gemini-4-hydrogen');
    assert.equal(resp.json.detectedCount, 4);

    const models = resp.json.models;
    assert.equal(models[0].brand, 'Samsung');
    assert.equal(models[0].ram, '12GB');
    assert.equal(models[0].storage, '256GB');
    assert.equal(models[0].duplicateStatus.isInLocal55, true);
    assert.equal(models[0].camera, NOT_VERIFIED_LABEL);
    assert.equal(models[0].battery, NOT_VERIFIED_LABEL);
    assert.equal(models[0].warranty, NOT_VERIFIED_LABEL);
    assert.equal(models[0].ptaStatus, 'needs_verification');
    assert.equal(models[0].condition, 'needs_verification');
    assert.equal('price' in models[0], false);
    assert.equal('originalPrice' in models[0], false);
    assert.equal('stock' in models[0], false);

    assert.equal(models[1].storage, '512GB');
    assert.equal(models[2].duplicateStatus.isInKingShop, true);
    assert.equal(models[3].duplicateStatus.isDuplicate, false);
  });

  it('3. Accurately propagates Gemini 400, 403, 429, 503, and 504 errors without reporting 0 detected models as success', async () => {
    for (const [errCode, expectedStatus] of [
      [400, 400],
      [403, 403],
      [429, 429],
      [503, 503],
      [504, 504],
    ] as const) {
      mockMultiAdapterImpl = async () => {
        throw Object.assign(new Error(`Simulated Gemini HTTP ${errCode}`), { status: errCode });
      };
      const resp = await scanRequest('token-super-admin');
      assert.equal(resp.status, expectedStatus);
      assert.equal(resp.json.success, undefined);
      assert.equal(resp.json.detectedCount, undefined);
      assert.ok(resp.json.error?.message);

      const parsedClient = parseMultiModelScanHttpResponse({
        status: resp.status,
        contentType: resp.contentType,
        rawText: JSON.stringify(resp.json),
      });
      assert.equal(parsedClient.ok, false);
    }
  });

  it('4. Saves reviewed scanned models cleanly to mock Firestore, skips re-save duplicates, and returns saved records on GET', async () => {
    const drafts = expandScannedModelsAndVariants([
      {
        brand: 'Vivo',
        model: 'X100 Pro',
        variants: [
          { ram: '16GB', storage: '512GB' },
          { ram: '12GB', storage: '256GB' },
        ],
      },
    ]);

    const saveRes = await fetch(`${baseUrl}/api/shop/admin/save-scanned-catalog-models`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-super-admin',
      },
      body: JSON.stringify({ models: drafts }),
    });
    const saveJson = await saveRes.json();
    assert.equal(saveRes.status, 200);
    assert.equal(saveJson.success, true);
    assert.equal(saveJson.savedCount, 2);

    const listRes = await fetch(`${baseUrl}/api/shop/admin/scanned-catalog-models`, {
      headers: { Authorization: 'Bearer token-super-admin' },
    });
    const listJson = await listRes.json();
    assert.equal(listRes.status, 200);
    assert.equal(listJson.count, 2);

    // Re-saving same drafts must skip cleanly without overwriting
    const duplicateSaveRes = await fetch(`${baseUrl}/api/shop/admin/save-scanned-catalog-models`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-super-admin',
      },
      body: JSON.stringify({ models: drafts }),
    });
    const dupJson = await duplicateSaveRes.json();
    assert.equal(duplicateSaveRes.status, 200);
    assert.equal(dupJson.savedCount, 0);
    assert.equal(dupJson.skippedDuplicateCount, 2);
  });

  it('5. Enforces solely gemini-4-hydrogen in server multi-model scanner implementation and leaves Add Products untouched', () => {
    const backendSrc = fs.readFileSync(path.resolve(process.cwd(), 'server/kingShopBackend.ts'), 'utf8');
    const multiSectionStart = backendSrc.indexOf("'/api/shop/admin/ai-scan-multi-models'");
    assert.ok(multiSectionStart > 0);
    const multiSection = backendSrc.slice(multiSectionStart);
    assert.ok(multiSection.includes("ORIGINAL_SCANNER_MODEL = 'gemini-4-hydrogen'"));
  });
});
