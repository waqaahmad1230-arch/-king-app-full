import assert from 'node:assert/strict';
import { generateKeyPairSync, sign as cryptoSign } from 'node:crypto';
import http from 'node:http';
import process from 'node:process';
import { after, before, beforeEach, describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import { deleteApp, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, Timestamp, type Firestore } from 'firebase-admin/firestore';
import {
  KING_PLAY_RATE_LIMIT_TTL_GRACE_MS,
  OFFICIAL_TEST_REWARDED_AD_UNIT_ID,
  registerKingPlayRoutes,
  type KingPlayVerifiedUser,
} from '../server/kingPlayBackend.ts';

const TEST_PROJECT_ID = 'demo-king-rules-test';
const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8088';
const SUPER_ADMIN_EMAIL = 'waqaahmad1230@gmail.com';
const GAME_ID = 'emu-chess-practice';

const TEST_USERS: Record<string, KingPlayVerifiedUser> = {
  'token-alice': { uid: 'alice_uid_123', email: 'alice@example.com', emailVerified: true, name: 'Alice' },
  'token-bob': { uid: 'bob_uid_456', email: 'bob@example.com', emailVerified: true, name: 'Bob' },
  'token-admin': { uid: 'super_admin_uid', email: SUPER_ADMIN_EMAIL, emailVerified: true, name: 'Super Admin' },
};

const WRAPPER_HEADERS = {
  'X-King-Platform': 'android-webview',
  'User-Agent': 'KING-Android-WebView/1.0 (Linux; Android 14)',
};

function toBase64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function clearEmulatorFirestore() {
  const res = await fetch(
    `http://${EMULATOR_HOST}/emulator/v1/projects/${TEST_PROJECT_ID}/databases/(default)/documents`,
    { method: 'DELETE' }
  );
  assert.equal(res.ok, true, `Failed clearing Firestore emulator: HTTP ${res.status}`);
}

describe('KING PLAY — Phase 3B.8 Real Firestore Emulator Endpoint Integration Tests', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const KEY_ID = '777888999';

  let adminApp: App;
  let adminDb: Firestore;
  let server: http.Server;
  let baseUrl: string;
  let simulatedNow = new Date('2026-11-30T10:00:00.000Z');
  let routeHandle: ReturnType<typeof registerKingPlayRoutes>;

  function buildSignedSsvQuery(params: {
    customData: string;
    transactionId: string;
    userId: string;
    adUnit?: string;
    timestampMs?: number;
  }): string {
    const unsigned = [
      'ad_network=5450213213286189855',
      `ad_unit=${params.adUnit ?? '5224354917'}`,
      `custom_data=${params.customData}`,
      'reward_amount=1',
      'reward_item=Reward',
      `timestamp=${params.timestampMs ?? simulatedNow.getTime()}`,
      `transaction_id=${params.transactionId}`,
      `user_id=${params.userId}`,
    ].join('&');
    const sig = cryptoSign('sha256', Buffer.from(unsigned, 'utf8'), {
      key: privateKey,
      dsaEncoding: 'der',
    });
    return `${unsigned}&signature=${toBase64Url(sig)}&key_id=${KEY_ID}`;
  }

  function makeAuthGuards() {
    const authenticate = (req: Request, res: Response, next: NextFunction) => {
      const h = req.headers.authorization;
      if (!h || !h.startsWith('Bearer ')) {
        return res.status(401).json({ error: { message: 'Missing auth token.' } });
      }
      const user = TEST_USERS[h.slice(7).trim()];
      if (!user) return res.status(401).json({ error: { message: 'Invalid auth token.' } });
      (req as any).user = user;
      next();
    };
    const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
      const u = (req as any).user as KingPlayVerifiedUser | undefined;
      if (!u || u.email !== SUPER_ADMIN_EMAIL || u.emailVerified !== true) {
        return res.status(403).json({ error: { message: 'Super Admin required.' } });
      }
      next();
    };
    const passLimiter = (_req: Request, _res: Response, next: NextFunction) => next();
    return { authenticate, requireAdmin, passLimiter };
  }

  async function api(
    method: string,
    path: string,
    opts: { token?: string; body?: unknown; headers?: Record<string, string> } = {},
    target = baseUrl
  ) {
    const headers: Record<string, string> = { ...(opts.headers || {}) };
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${target}${path}`, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  before(async () => {
    process.env.FIRESTORE_EMULATOR_HOST = EMULATOR_HOST;
    adminApp = initializeApp({ projectId: TEST_PROJECT_ID }, 'king-play-emulator-test-app');
    adminDb = getFirestore(adminApp);

    const app = express();
    const { authenticate, requireAdmin, passLimiter } = makeAuthGuards();
    routeHandle = registerKingPlayRoutes(app, adminApp, authenticate, requireAdmin, passLimiter, {
      dbOverride: adminDb,
      nowProvider: () => simulatedNow,
      verifierKeysFetcher: async () => ({
        keys: [{ keyId: KEY_ID, pem: publicPem }],
        cacheTtlMs: 3600_000,
      }),
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
        resolve();
      });
    });
  });

  beforeEach(async () => {
    simulatedNow = new Date('2026-11-30T10:00:00.000Z');
    await clearEmulatorFirestore();
    routeHandle.resetRateLimiters();
    routeHandle.clearVerifierKeyCache();
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await deleteApp(adminApp);
  });

  it('1. Security Alerts (>100 docs): real Firestore ordering, severity/status filtering, cursor pagination, and idempotent acknowledge', async () => {
    const baseMs = Date.parse('2026-11-30T08:00:00.000Z');
    const batch = adminDb.batch();

    for (let i = 0; i < 112; i++) {
      const ts = new Date(baseMs + i * 1000).toISOString();
      const id = `kpa_noise_${String(i).padStart(3, '0')}`;
      batch.set(adminDb.collection('king_play_security_alerts').doc(id), {
        id,
        eventType: 'noise_event',
        severity: 'INFO',
        createdAt: ts,
        lastSeenAt: ts,
        summary: `Noise alert ${i}`,
        occurrenceCount: 1,
        status: i % 2 === 0 ? 'acknowledged' : 'active',
        dedupKey: `noise:${i}`,
      });
    }
    for (let i = 0; i < 6; i++) {
      const ts = new Date(baseMs + (500 + i) * 1000).toISOString();
      const id = `kpa_crit_${i}`;
      batch.set(adminDb.collection('king_play_security_alerts').doc(id), {
        id,
        eventType: 'ssv_invalid_signature',
        severity: 'CRITICAL',
        createdAt: ts,
        lastSeenAt: ts,
        summary: `Critical signature anomaly ${i}`,
        occurrenceCount: 2,
        status: 'active',
        dedupKey: `crit:${i}`,
      });
    }
    for (let i = 0; i < 4; i++) {
      const ts = new Date(baseMs + (400 + i) * 1000).toISOString();
      const id = `kpa_warn_${i}`;
      batch.set(adminDb.collection('king_play_security_alerts').doc(id), {
        id,
        eventType: 'quota_abuse',
        severity: 'WARNING',
        createdAt: ts,
        lastSeenAt: ts,
        summary: `Quota warning ${i}`,
        occurrenceCount: 1,
        status: 'active',
        dedupKey: `warn:${i}`,
      });
    }
    await batch.commit();

    // Compound filter (severity + status + lastSeenAt DESC) on real Firestore Emulator
    const critPage1 = await api('GET', '/api/king-play/admin/alerts?severity=CRITICAL&status=active&limit=4', {
      token: 'token-admin',
    });
    assert.equal(critPage1.status, 200);
    assert.equal(critPage1.data.alerts.length, 4);
    assert.equal(critPage1.data.hasMore, true);
    assert.deepEqual(
      critPage1.data.alerts.map((a: any) => a.id),
      ['kpa_crit_5', 'kpa_crit_4', 'kpa_crit_3', 'kpa_crit_2']
    );

    const critPage2 = await api(
      'GET',
      `/api/king-play/admin/alerts?severity=CRITICAL&status=active&limit=4&cursor=${critPage1.data.nextCursor}`,
      { token: 'token-admin' }
    );
    assert.equal(critPage2.status, 200);
    assert.deepEqual(
      critPage2.data.alerts.map((a: any) => a.id),
      ['kpa_crit_1', 'kpa_crit_0']
    );
    assert.equal(critPage2.data.hasMore, false);

    // Traverse all 122 alerts in descending lastSeenAt order
    const allIds: string[] = [];
    let cursor: string | null = null;
    for (let i = 0; i < 5; i++) {
      const url = cursor
        ? `/api/king-play/admin/alerts?limit=50&cursor=${cursor}`
        : '/api/king-play/admin/alerts?limit=50';
      const page = await api('GET', url, { token: 'token-admin' });
      assert.equal(page.status, 200);
      for (const item of page.data.alerts) allIds.push(item.id);
      if (!page.data.hasMore) break;
      cursor = page.data.nextCursor;
    }
    assert.equal(allIds.length, 122);
    assert.equal(new Set(allIds).size, 122);
    assert.equal(allIds[0], 'kpa_crit_5');

    // Idempotent acknowledge in real Firestore transaction
    const ack1 = await api('POST', '/api/king-play/admin/alerts/kpa_crit_5/acknowledge', { token: 'token-admin' });
    assert.equal(ack1.status, 200);
    assert.equal(ack1.data.alreadyAcknowledged, false);

    simulatedNow = new Date(simulatedNow.getTime() + 60_000);
    const ack2 = await api('POST', '/api/king-play/admin/alerts/kpa_crit_5/acknowledge', { token: 'token-admin' });
    assert.equal(ack2.status, 200);
    assert.equal(ack2.data.alreadyAcknowledged, true);
    assert.equal(ack2.data.acknowledgedAt, ack1.data.acknowledgedAt);
  });

  it('2. Admin Logs (>50 audit logs & >50 SSV events): real Firestore timestamp ordering & cursor pagination', async () => {
    const baseMs = Date.parse('2026-11-30T06:00:00.000Z');
    const batch = adminDb.batch();
    for (let i = 0; i < 60; i++) {
      const ts = new Date(baseMs + i * 5000).toISOString();
      const aId = `audit_${String(i).padStart(3, '0')}`;
      batch.set(adminDb.collection('king_play_audit_logs').doc(aId), {
        id: aId,
        eventType: 'admin_settings_updated',
        actorUid: 'super_admin_uid',
        createdAt: ts,
      });
      const sId = `tx_${String(i).padStart(3, '0')}`;
      batch.set(adminDb.collection('king_play_ssv_events').doc(sId), {
        transactionId: sId,
        intentId: `kpi_${i}`,
        uid: 'alice_uid_123',
        gameId: GAME_ID,
        adUnit: '5224354917',
        grantedBenefitType: 'hint',
        signatureVerified: true,
        processedAt: ts,
      });
    }
    await batch.commit();

    const p1 = await api('GET', '/api/king-play/admin/logs?type=all&limit=25', { token: 'token-admin' });
    assert.equal(p1.status, 200);
    assert.equal(p1.data.auditLogs[0].id, 'audit_059');
    assert.equal(p1.data.ssvEvents[0].transactionId, 'tx_059');
    assert.equal(p1.data.hasMoreAudit, true);
    assert.equal(p1.data.hasMoreSsv, true);

    const p2Audit = await api('GET', `/api/king-play/admin/logs?type=audit&limit=50&auditCursor=${p1.data.nextAuditCursor}`, {
      token: 'token-admin',
    });
    assert.equal(p2Audit.status, 200);
    assert.equal(p2Audit.data.auditLogs.length, 35);
    assert.equal(p2Audit.data.auditLogs[34].id, 'audit_000');
    assert.equal(p2Audit.data.hasMoreAudit, false);
  });

  it('3. Active Benefits (>25 lifetime consumed/expired docs): compound Firestore query surfaces newly granted active benefits', async () => {
    await api('PATCH', '/api/king-play/admin/settings', {
      token: 'token-admin',
      body: { allowedPracticeGameIds: [GAME_ID], cooldownSeconds: 0 },
    });

    const batch = adminDb.batch();
    const baseMs = simulatedNow.getTime() - 48 * 3600_000;
    for (let i = 0; i < 30; i++) {
      const id = `kpb_old_${String(i).padStart(2, '0')}`;
      const ts = new Date(baseMs + i * 60_000).toISOString();
      batch.set(adminDb.collection('king_play_benefits').doc(id), {
        id,
        uid: 'alice_uid_123',
        gameId: GAME_ID,
        practiceSessionId: 'kps_old',
        benefitType: 'hint',
        remainingUses: 0,
        status: i % 2 === 0 ? 'consumed' : 'expired',
        monetaryValue: 0,
        createdAt: ts,
        expiresAt: new Date(simulatedNow.getTime() + 3600_000).toISOString(),
      });
    }
    await batch.commit();

    const sess = await api('POST', '/api/king-play/practice/session', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: GAME_ID },
    });
    const intent = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: {
        gameId: GAME_ID,
        practiceSessionId: sess.data.sessionId,
        benefitType: 'reveal_clue',
        adUnitId: OFFICIAL_TEST_REWARDED_AD_UNIT_ID,
      },
    });
    const ssv = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
        customData: intent.data.intentId,
        userId: 'alice_uid_123',
        transactionId: 'tx_emu_visible_001',
      })}`
    );
    assert.equal(ssv.status, 200);

    const cfg = await api('GET', '/api/king-play/config', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
    });
    assert.equal(cfg.status, 200);
    assert.equal(cfg.data.activeBenefits.length, 1);
    assert.equal(cfg.data.activeBenefits[0].id, ssv.data.benefitId);
  });

  it('4. Real Firestore transactions: granular quotas, SSV replay idempotency, and Kill Switch benefit consumption block', async () => {
    await api('PATCH', '/api/king-play/admin/settings', {
      token: 'token-admin',
      body: {
        allowedPracticeGameIds: [GAME_ID],
        hintDailyLimit: 1,
        totalDailyBenefits: 3,
        maxBenefitsPerSession: 3,
        cooldownSeconds: 0,
      },
    });

    const sess = await api('POST', '/api/king-play/practice/session', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: GAME_ID },
    });
    const sessionId = sess.data.sessionId;

    const intent = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: GAME_ID, practiceSessionId: sessionId, benefitType: 'hint' },
    });
    assert.equal(intent.status, 201);

    const ssvQuery = buildSignedSsvQuery({
      customData: intent.data.intentId,
      userId: 'alice_uid_123',
      transactionId: 'tx_emu_idemp_001',
    });
    const [r1, r2] = await Promise.all([
      api('GET', `/api/king-play/ads/ssv-callback?${ssvQuery}`),
      api('GET', `/api/king-play/ads/ssv-callback?${ssvQuery}`),
    ]);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.equal([r1, r2].filter((r) => r.data.granted === true).length, 1);
    const benefitId = r1.data.benefitId || r2.data.benefitId;

    // Granular hintDailyLimit = 1 blocks 2nd hint intent
    const secondHint = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: GAME_ID, practiceSessionId: sessionId, benefitType: 'hint' },
    });
    assert.equal(secondHint.status, 429);
    assert.equal(secondHint.data.code, 'BENEFIT_DAILY_LIMIT_REACHED');

    // Engage Kill Switch -> existing earned benefit consumption fails closed with 503 KILL_SWITCH_ACTIVE
    await api('POST', '/api/king-play/admin/kill-switch', {
      token: 'token-admin',
      body: { active: true, reason: 'Emulator kill test' },
    });
    const blockedConsume = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId, gameId: GAME_ID, practiceSessionId: sessionId },
    });
    assert.equal(blockedConsume.status, 503);
    assert.equal(blockedConsume.data.code, 'KILL_SWITCH_ACTIVE');

    // Clear Kill Switch -> benefit consumption succeeds once and rejects replay 409
    await api('POST', '/api/king-play/admin/kill-switch', {
      token: 'token-admin',
      body: { active: false, reason: 'Recovered' },
    });
    const okConsume = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId, gameId: GAME_ID, practiceSessionId: sessionId },
    });
    assert.equal(okConsume.status, 200);
    assert.equal(okConsume.data.remainingUses, 0);

    const replayConsume = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId, gameId: GAME_ID, practiceSessionId: sessionId },
    });
    assert.equal(replayConsume.status, 409);
    assert.equal(replayConsume.data.code, 'BENEFIT_ALREADY_CONSUMED');
  });

  it('5. Multi-instance shared rate limits & alert flood controls across two replicas backed by real Firestore Emulator', async () => {
    const { authenticate, requireAdmin, passLimiter } = makeAuthGuards();
    const replicaOpts = {
      dbOverride: adminDb,
      nowProvider: () => simulatedNow,
      verifierKeysFetcher: async () => ({
        keys: [{ keyId: KEY_ID, pem: publicPem }],
        cacheTtlMs: 3600_000,
      }),
      intentLimiterMaxRequests: 4,
      ssvLimiterMaxRequests: 3,
      alertFloodMaxNewDocsPerWindow: 2,
      alertFloodMaxWritesPerWindow: 3,
      alertFloodWindowMs: 60_000,
    };

    const appA = express();
    const appB = express();
    registerKingPlayRoutes(appA, adminApp, authenticate, requireAdmin, passLimiter, replicaOpts);
    registerKingPlayRoutes(appB, adminApp, authenticate, requireAdmin, passLimiter, replicaOpts);

    const sA = await new Promise<http.Server>((resolve) => {
      const s = appA.listen(0, '127.0.0.1', () => resolve(s));
    });
    const sB = await new Promise<http.Server>((resolve) => {
      const s = appB.listen(0, '127.0.0.1', () => resolve(s));
    });
    const urlA = `http://127.0.0.1:${(sA.address() as { port: number }).port}`;
    const urlB = `http://127.0.0.1:${(sB.address() as { port: number }).port}`;

    try {
      await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { allowedPracticeGameIds: [GAME_ID], cooldownSeconds: 0 },
      }, urlA);

      const sessBob = await api('POST', '/api/king-play/practice/session', {
        token: 'token-bob',
        headers: WRAPPER_HEADERS,
        body: { gameId: GAME_ID },
      }, urlA);

      // Intent limiter maxRequests = 4 shared globally across A & B
      const statuses: number[] = [];
      for (let i = 0; i < 5; i++) {
        const target = i % 2 === 0 ? urlA : urlB;
        const r = await api('POST', '/api/king-play/ads/intent', {
          token: 'token-bob',
          headers: WRAPPER_HEADERS,
          body: { gameId: GAME_ID, practiceSessionId: sessBob.data.sessionId, benefitType: 'hint' },
        }, target);
        statuses.push(r.status);
      }
      assert.deepEqual(statuses, [201, 201, 201, 201, 429]);

      // Shared alert flood control across A & B (maxNewDocs = 2)
      simulatedNow = new Date(simulatedNow.getTime() + 120_000);
      await api('GET', '/api/king-play/admin/settings', { token: 'token-alice' }, urlA);
      await api('GET', '/api/king-play/admin/settings', { token: 'token-bob' }, urlB);
      await api('POST', '/api/king-play/admin/kill-switch', { token: 'token-admin', body: { active: true } }, urlA);

      const windowAlertsSnap = await adminDb
        .collection('king_play_security_alerts')
        .where('createdAt', '==', simulatedNow.toISOString())
        .get();
      assert.equal(windowAlertsSnap.size, 2);
      assert.equal(
        windowAlertsSnap.docs.some((d) => d.data().eventType === 'emergency_stop_activated'),
        false,
        '3rd distinct alert in flood window across replicas must be throttled'
      );

      const rlSnap = await adminDb.collection('king_play_rate_limits').get();
      assert.ok(rlSnap.size >= 2);
    } finally {
      await Promise.all([
        new Promise<void>((resolve) => sA.close(() => resolve())),
        new Promise<void>((resolve) => sB.close(() => resolve())),
      ]);
    }
  });

  it('6. Phase 3B.12 Firestore Emulator: CRITICAL flood isolation across replicas, same-timestamp log pagination, and allowlist canonicalization', async () => {
    const { authenticate, requireAdmin, passLimiter } = makeAuthGuards();
    const replicaOpts = {
      dbOverride: adminDb,
      nowProvider: () => simulatedNow,
      verifierKeysFetcher: async () => ({
        keys: [{ keyId: KEY_ID, pem: publicPem }],
        cacheTtlMs: 3600_000,
      }),
      ssvLimiterMaxRequests: 200,
      generalLimiterMaxRequests: 200,
      alertFloodWindowMs: 60_000,
      alertFloodMaxNewDocsPerWindow: 2,
      alertFloodMaxWritesPerWindow: 2,
      criticalAlertFloodMaxNewDocsPerWindow: 2,
      criticalAlertFloodMaxWritesPerWindow: 4,
    };

    const appA = express();
    const appB = express();
    registerKingPlayRoutes(appA, adminApp, authenticate, requireAdmin, passLimiter, replicaOpts);
    registerKingPlayRoutes(appB, adminApp, authenticate, requireAdmin, passLimiter, replicaOpts);

    const sA = await new Promise<http.Server>((resolve) => {
      const s = appA.listen(0, '127.0.0.1', () => resolve(s));
    });
    const sB = await new Promise<http.Server>((resolve) => {
      const s = appB.listen(0, '127.0.0.1', () => resolve(s));
    });
    const urlA = `http://127.0.0.1:${(sA.address() as { port: number }).port}`;
    const urlB = `http://127.0.0.1:${(sB.address() as { port: number }).port}`;

    try {
      // A. Exhaust normal WARNING flood via unauthenticated SSV probes across A & B
      simulatedNow = new Date(simulatedNow.getTime() + 180_000);
      const baseSigned = buildSignedSsvQuery({
        customData: 'kpi_emu_flood',
        userId: 'alice_uid_123',
        transactionId: 'tx_emu_flood_01',
      });
      await Promise.all([
        api('GET', '/api/king-play/ads/ssv-callback?bad=1', {}, urlA),
        api('GET', `/api/king-play/ads/ssv-callback?${baseSigned.replace(/key_id=\d+/, 'key_id=99101')}`, {}, urlB),
        api('GET', `/api/king-play/ads/ssv-callback?${baseSigned.replace(/key_id=\d+/, 'key_id=99102')}`, {}, urlA),
      ]);

      // CRITICAL alerts must still persist while normal quota is exhausted, then cap cleanly at criticalMaxNewDocs=2
      await api('POST', '/api/king-play/admin/kill-switch', { token: 'token-admin', body: { active: true } }, urlA);
      await api('GET', '/api/king-play/admin/settings', { token: 'token-alice' }, urlB);
      await api('GET', '/api/king-play/admin/settings', { token: 'token-bob' }, urlA); // 3rd CRITICAL doc capped!

      const windowAlertsSnap = await adminDb
        .collection('king_play_security_alerts')
        .where('createdAt', '==', simulatedNow.toISOString())
        .get();
      const windowDocs = windowAlertsSnap.docs.map((d) => d.data());
      assert.equal(windowDocs.filter((d) => d.severity === 'WARNING').length, 2);
      assert.equal(windowDocs.filter((d) => d.severity === 'CRITICAL').length, 2);
      assert.ok(windowDocs.some((d) => d.eventType === 'emergency_stop_activated'));

      // B. Mixed-case allowlist canonicalization & forbidden coin-game blocking against Firestore Emulator
      const badCoin = await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { allowedPracticeGameIds: ['SPIN'] },
      }, urlA);
      assert.equal(badCoin.status, 403);
      assert.equal(badCoin.data.code, 'COIN_GAME_FORBIDDEN');

      const mixedPatch = await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { killSwitchActive: false, allowedPracticeGameIds: ['AbCdEf12345'] },
      }, urlA);
      assert.equal(mixedPatch.status, 200);
      assert.deepEqual(mixedPatch.data.settings.allowedPracticeGameIds, ['abcdef12345']);

      const sessMixed = await api('POST', '/api/king-play/practice/session', {
        token: 'token-alice',
        headers: WRAPPER_HEADERS,
        body: { gameId: 'AbCdEf12345' },
      }, urlB);
      assert.equal(sessMixed.status, 201);
      assert.equal(sessMixed.data.gameId, 'abcdef12345');

      // C. Same-timestamp tie pagination in real Firestore Emulator (zero duplicates/skips)
      const tiedIso = '2026-11-30T09:55:00.000Z';
      for (let i = 0; i < 10; i++) {
        await adminDb.collection('king_play_audit_logs').doc(`emu_tie_audit_${i}`).set({
          id: `emu_tie_audit_${i}`,
          eventType: 'admin_settings_updated',
          actorUid: 'super_admin_uid',
          createdAt: tiedIso,
        });
        await adminDb.collection('king_play_ssv_events').doc(`emu_tie_tx_${i}`).set({
          transactionId: `emu_tie_tx_${i}`,
          intentId: `kpi_${i}`,
          uid: 'alice_uid_123',
          gameId: 'abcdef12345',
          adUnit: '5224354917',
          grantedBenefitType: 'hint',
          signatureVerified: true,
          processedAt: tiedIso,
        });
      }

      const seenAudit = new Set<string>();
      let aCursor: string | null = null;
      while (true) {
        const qs = aCursor ? `&auditCursor=${encodeURIComponent(aCursor)}` : '';
        const res = await api('GET', `/api/king-play/admin/logs?type=audit&limit=4${qs}`, { token: 'token-admin' }, urlA);
        assert.equal(res.status, 200);
        for (const item of res.data.auditLogs) {
          assert.equal(seenAudit.has(item.id), false, `Duplicate tied audit row ${item.id}`);
          seenAudit.add(item.id);
        }
        if (!res.data.hasMoreAudit) break;
        aCursor = res.data.nextAuditCursor;
      }
      for (let i = 0; i < 10; i++) {
        assert.equal(seenAudit.has(`emu_tie_audit_${i}`), true, `Missing tied audit row emu_tie_audit_${i}`);
      }

      const seenSsv = new Set<string>();
      let sCursor: string | null = null;
      while (true) {
        const qs = sCursor ? `&ssvCursor=${encodeURIComponent(sCursor)}` : '';
        const res = await api('GET', `/api/king-play/admin/logs?type=ssv&limit=4${qs}`, { token: 'token-admin' }, urlB);
        assert.equal(res.status, 200);
        for (const item of res.data.ssvEvents) {
          assert.equal(seenSsv.has(item.transactionId), false, `Duplicate tied SSV row ${item.transactionId}`);
          seenSsv.add(item.transactionId);
        }
        if (!res.data.hasMoreSsv) break;
        sCursor = res.data.nextSsvCursor;
      }
      for (let i = 0; i < 10; i++) {
        assert.equal(seenSsv.has(`emu_tie_tx_${i}`), true, `Missing tied SSV row emu_tie_tx_${i}`);
      }
    } finally {
      await Promise.all([
        new Promise<void>((resolve) => sA.close(() => resolve())),
        new Promise<void>((resolve) => sB.close(() => resolve())),
      ]);
    }
  });

  it('7. Phase 3B.14 Firestore Emulator: public_ssv forged-signature flood isolation & Timestamp expireAt on king_play_rate_limits', async () => {
    const { publicKey: pub2 } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const publicPem2 = pub2.export({ type: 'spki', format: 'pem' }).toString();
    const KEY_ID_2 = '888999000';

    const { authenticate, requireAdmin, passLimiter } = makeAuthGuards();
    const replicaOpts = {
      dbOverride: adminDb,
      nowProvider: () => simulatedNow,
      verifierKeysFetcher: async () => ({
        keys: [
          { keyId: KEY_ID, pem: publicPem },
          { keyId: KEY_ID_2, pem: publicPem2 },
        ],
        cacheTtlMs: 3600_000,
      }),
      ssvLimiterMaxRequests: 200,
      generalLimiterMaxRequests: 200,
      intentLimiterMaxRequests: 2,
      alertFloodWindowMs: 60_000,
      alertFloodMaxNewDocsPerWindow: 2,
      alertFloodMaxWritesPerWindow: 3,
      criticalAlertFloodMaxNewDocsPerWindow: 3,
      criticalAlertFloodMaxWritesPerWindow: 5,
      publicSsvAlertFloodMaxNewDocsPerWindow: 2,
      publicSsvAlertFloodMaxWritesPerWindow: 3,
    };

    const appA = express();
    const appB = express();
    registerKingPlayRoutes(appA, adminApp, authenticate, requireAdmin, passLimiter, replicaOpts);
    registerKingPlayRoutes(appB, adminApp, authenticate, requireAdmin, passLimiter, replicaOpts);

    const sA = await new Promise<http.Server>((resolve) => {
      const s = appA.listen(0, '127.0.0.1', () => resolve(s));
    });
    const sB = await new Promise<http.Server>((resolve) => {
      const s = appB.listen(0, '127.0.0.1', () => resolve(s));
    });
    const urlA = `http://127.0.0.1:${(sA.address() as { port: number }).port}`;
    const urlB = `http://127.0.0.1:${(sB.address() as { port: number }).port}`;

    try {
      simulatedNow = new Date(simulatedNow.getTime() + 240_000);
      const keys = [KEY_ID, KEY_ID_2];
      await Promise.all(
        Array.from({ length: 6 }, (_, i) => {
          const baseQ = buildSignedSsvQuery({
            customData: `kpi_emu_forged_${i}`,
            userId: `emu_attacker_${i}`,
            transactionId: `tx_emu_forged_${i}`,
          })
            .replace(/key_id=\d+/, `key_id=${keys[i % 2]}`)
            .replace(/&signature=[^&]+/, '&signature=EEEE_FORGED');
          return api('GET', `/api/king-play/ads/ssv-callback?${baseQ}`, {}, i % 2 === 0 ? urlA : urlB);
        })
      );

      // Verify genuine CRITICAL alerts still persist immediately without interference
      await api('POST', '/api/king-play/admin/kill-switch', { token: 'token-admin', body: { active: true } }, urlA);
      await api('GET', '/api/king-play/admin/settings', { token: 'token-alice' }, urlB);

      const floodBucket = Math.floor(simulatedNow.getTime() / 60_000);
      const floodSnap = await adminDb.collection('king_play_rate_limits').doc(`kpa_flood_${floodBucket}`).get();
      assert.equal(floodSnap.exists, true);
      const floodData = floodSnap.data()!;
      assert.equal(floodData.pubSsvNewDocsCount, 2);
      assert.ok(floodData.pubSsvWritesCount <= 3);
      assert.equal(floodData.critNewDocsCount, 2);
      assert.equal(floodData.critWritesCount, 2);
      assert.equal(floodData.writesCount, 0);

      // Trigger intent limiter to create kprl_* document and verify Timestamp expireAt on all rate-limit docs
      await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { killSwitchActive: false, allowedPracticeGameIds: [GAME_ID], cooldownSeconds: 0 },
      }, urlA);
      const sess = await api('POST', '/api/king-play/practice/session', {
        token: 'token-alice',
        headers: WRAPPER_HEADERS,
        body: { gameId: GAME_ID },
      }, urlA);
      await api('POST', '/api/king-play/ads/intent', {
        token: 'token-alice',
        headers: WRAPPER_HEADERS,
        body: { gameId: GAME_ID, practiceSessionId: sess.data.sessionId, benefitType: 'hint' },
      }, urlA);
      await api('POST', '/api/king-play/ads/intent', {
        token: 'token-alice',
        headers: WRAPPER_HEADERS,
        body: { gameId: GAME_ID, practiceSessionId: sess.data.sessionId, benefitType: 'undo' },
      }, urlB);
      const limitedRes = await api('POST', '/api/king-play/ads/intent', {
        token: 'token-alice',
        headers: WRAPPER_HEADERS,
        body: { gameId: GAME_ID, practiceSessionId: sess.data.sessionId, benefitType: 'reveal_clue' },
      }, urlA);
      assert.equal(limitedRes.status, 429);

      const rlSnap = await adminDb.collection('king_play_rate_limits').get();
      assert.ok(rlSnap.size >= 2);
      for (const d of rlSnap.docs) {
        const data = d.data();
        assert.equal(typeof data.expiresAtMs, 'number', `${d.id} missing expiresAtMs`);
        assert.equal(data.expireAt instanceof Timestamp, true, `${d.id} expireAt must be Firestore Timestamp`);
        assert.equal(data.expireAt.toMillis(), data.expiresAtMs + KING_PLAY_RATE_LIMIT_TTL_GRACE_MS);
      }
    } finally {
      await Promise.all([
        new Promise<void>((resolve) => sA.close(() => resolve())),
        new Promise<void>((resolve) => sB.close(() => resolve())),
      ]);
    }
  });
});
