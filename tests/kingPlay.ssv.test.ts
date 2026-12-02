import assert from 'node:assert/strict';
import { generateKeyPairSync, sign as cryptoSign } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  DEFAULT_KING_PLAY_SETTINGS,
  KING_PLAY_FORBIDDEN_COIN_GAMES,
  KING_PLAY_RATE_LIMIT_TTL_GRACE_MS,
  OFFICIAL_TEST_REWARDED_AD_UNIT_ID,
  isPracticeGameAllowed,
  registerKingPlayRoutes,
  resolveAlertQuotaPool,
  resolveServerAlertSeverity,
  sanitizeSafeGameId,
  validateStoredKingPlaySettings,
  type AdMobVerifierKey,
  type KingPlayVerifiedUser,
} from '../server/kingPlayBackend.ts';

const SUPER_ADMIN_EMAIL = 'waqaahmad1230@gmail.com';
const TEST_PRACTICE_GAME_A = 'king-trivia-practice';
const TEST_PRACTICE_GAME_B = 'king-word-practice';

const TEST_USERS: Record<string, KingPlayVerifiedUser> = {
  'token-alice': { uid: 'alice_uid_123', email: 'alice@example.com', emailVerified: true, name: 'Alice King' },
  'token-bob': { uid: 'bob_uid_456', email: 'bob@example.com', emailVerified: true, name: 'Bob Empire' },
  'token-unverified-admin': { uid: 'fake_admin', email: SUPER_ADMIN_EMAIL, emailVerified: false, name: 'Unverified' },
  'token-admin': { uid: 'super_admin_uid', email: SUPER_ADMIN_EMAIL, emailVerified: true, name: 'KING Super Admin' },
};

const FORBIDDEN_KING_SHOP_COLLECTIONS = [
  'king_shop_wallets',
  'king_shop_transactions',
  'king_shop_settings',
  'king_shop_game_sessions',
  'king_shop_game_limits',
  'king_shop_quiz_history',
  'king_shop_missions',
  'king_shop_mission_progress',
  'king_shop_checkins',
  'king_shop_achievements',
  'king_shop_vip_profiles',
  'king_shop_vip_events',
  'king_shop_coupons',
  'king_shop_coupon_locks',
  'king_shop_redemption_limits',
  'king_shop_idempotency',
  'king_shop_orders',
  'king_shop_admin_audit',
  'catalog_products',
  'king_shop_special_offers',
] as const;

class IsolatedSpyFirestore {
  private collections = new Map<string, Map<string, Record<string, any>>>();
  private txQueue: Promise<any> = Promise.resolve();
  private autoIdCounter = 0;
  public touchedWriteCollections = new Set<string>();
  public touchedReadCollections = new Set<string>();
  public settingsReads: Array<{ inTx: boolean }> = [];
  public failAuditWrites = false;
  public failAlertWrites = false;
  public alertTxAttempts = 0;
  public configReadError: Error | null = null;
  public retryOnceOnConsumeMutation: (() => void) | null = null;

  clear() {
    this.collections.clear();
    this.touchedWriteCollections.clear();
    this.touchedReadCollections.clear();
    this.settingsReads = [];
    this.failAuditWrites = false;
    this.failAlertWrites = false;
    this.alertTxAttempts = 0;
    this.configReadError = null;
    this.retryOnceOnConsumeMutation = null;
  }

  seedRawDoc(colName: string, docId: string, data: any) {
    this.getColMap(colName).set(docId, structuredClone(data));
  }

  private getColMap(name: string): Map<string, Record<string, any>> {
    let col = this.collections.get(name);
    if (!col) {
      col = new Map();
      this.collections.set(name, col);
    }
    return col;
  }

  getCollectionSnapshot(name: string): Array<{ id: string; data: Record<string, any> }> {
    const col = this.collections.get(name);
    if (!col) return [];
    return Array.from(col.entries()).map(([id, data]) => ({ id, data: structuredClone(data) }));
  }

  private makeSnap(id: string, data: Record<string, any> | undefined) {
    const cloned = data ? structuredClone(data) : undefined;
    return {
      id,
      exists: Boolean(cloned),
      data: () => cloned,
    };
  }

  doc(colName: string, id?: string) {
    const docId = id || `auto_${++this.autoIdCounter}`;
    const self = this;
    return {
      id: docId,
      path: `${colName}/${docId}`,
      _col: colName,
      async get() {
        self.touchedReadCollections.add(colName);
        if (colName === 'king_play_settings' && docId === 'config') {
          self.settingsReads.push({ inTx: false });
          if (self.configReadError) throw self.configReadError;
        }
        return self.makeSnap(docId, self.getColMap(colName).get(docId));
      },
      async set(data: Record<string, any>, opts?: { merge?: boolean }) {
        if (self.failAuditWrites && colName === 'king_play_audit_logs') {
          throw new Error('SIMULATED_AUDIT_WRITE_FAILURE');
        }
        if (self.failAlertWrites && colName === 'king_play_security_alerts') {
          throw new Error('SIMULATED_ALERT_WRITE_FAILURE');
        }
        self.touchedWriteCollections.add(colName);
        const map = self.getColMap(colName);
        if (opts?.merge && map.has(docId)) {
          map.set(docId, { ...map.get(docId)!, ...structuredClone(data) });
        } else {
          map.set(docId, structuredClone(data));
        }
      },
      async update(data: Record<string, any>) {
        if (self.failAuditWrites && colName === 'king_play_audit_logs') {
          throw new Error('SIMULATED_AUDIT_WRITE_FAILURE');
        }
        self.touchedWriteCollections.add(colName);
        const map = self.getColMap(colName);
        if (!map.has(docId)) throw new Error(`NOT_FOUND: ${colName}/${docId}`);
        map.set(docId, { ...map.get(docId)!, ...structuredClone(data) });
      },
      async delete() {
        self.touchedWriteCollections.add(colName);
        self.getColMap(colName).delete(docId);
      },
    };
  }

  collection(colName: string) {
    const self = this;
    const filters: Array<{ field: string; op: string; val: any }> = [];
    let orderByField: string | null = null;
    let orderByDir: 'asc' | 'desc' = 'asc';
    let startAfterSnap: any = null;
    let limitCount: number | null = null;

    const compareValues = (aVal: any, bVal: any, aId: string, bId: string, dir: 'asc' | 'desc') => {
      let cmp = 0;
      if (aVal < bVal) cmp = -1;
      else if (aVal > bVal) cmp = 1;
      else cmp = aId.localeCompare(bId);
      return dir === 'desc' ? -cmp : cmp;
    };

    const queryObj: any = {
      doc(id?: string) {
        return self.doc(colName, id);
      },
      where(field: string, op: string, val: any) {
        filters.push({ field, op, val });
        return queryObj;
      },
      orderBy(field: string, dir: 'asc' | 'desc' = 'asc') {
        orderByField = field;
        orderByDir = dir;
        return queryObj;
      },
      startAfter(snap: any) {
        startAfterSnap = snap;
        return queryObj;
      },
      limit(n: number) {
        limitCount = n;
        return queryObj;
      },
      async get() {
        self.touchedReadCollections.add(colName);
        const map = self.getColMap(colName);
        let items = Array.from(map.entries()).map(([id, data]) => ({
          id,
          data: structuredClone(data),
        }));
        for (const f of filters) {
          if (f.op === '==') {
            items = items.filter((item) => item.data[f.field] === f.val);
          }
        }
        if (orderByField) {
          const field = orderByField;
          items = items.filter((item) => item.data[field] !== undefined);
          items.sort((a, b) => compareValues(a.data[field], b.data[field], a.id, b.id, orderByDir));
          if (startAfterSnap) {
            const cursorData = typeof startAfterSnap.data === 'function' ? startAfterSnap.data() : undefined;
            const cursorId = String(startAfterSnap.id || '');
            if (cursorData && cursorData[field] !== undefined) {
              items = items.filter(
                (item) => compareValues(item.data[field], cursorData[field], item.id, cursorId, orderByDir) > 0
              );
            } else {
              const idx = items.findIndex((item) => item.id === cursorId);
              if (idx >= 0) items = items.slice(idx + 1);
            }
          }
        } else if (startAfterSnap) {
          const idx = items.findIndex((item) => item.id === startAfterSnap.id);
          if (idx >= 0) items = items.slice(idx + 1);
        }
        if (limitCount !== null) items = items.slice(0, limitCount);
        return {
          size: items.length,
          docs: items.map((i) => self.makeSnap(i.id, i.data)),
        };
      },
    };
    return queryObj;
  }

  async runTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
    const run = async (): Promise<T> => {
      const self = this;
      const attempt = async (): Promise<T> => {
        let wrote = false;
        let readBenefitInTx = false;
        const staged: Array<() => void> = [];

        const tx = {
          async get(ref: { _col: string; id: string }) {
            if (wrote) {
              throw new Error('Firestore transactions require all reads before all writes.');
            }
            self.touchedReadCollections.add(ref._col);
            if (ref._col === 'king_play_benefits') {
              readBenefitInTx = true;
            }
            if (ref._col === 'king_play_security_alerts') {
              self.alertTxAttempts += 1;
            }
            if (ref._col === 'king_play_settings' && ref.id === 'config') {
              self.settingsReads.push({ inTx: true });
              if (self.configReadError) throw self.configReadError;
            }
            return self.makeSnap(ref.id, self.getColMap(ref._col).get(ref.id));
          },
          set(ref: { _col: string; id: string }, data: Record<string, any>, opts?: { merge?: boolean }) {
            wrote = true;
            const payload = structuredClone(data);
            staged.push(() => {
              if (self.failAuditWrites && ref._col === 'king_play_audit_logs') {
                throw new Error('SIMULATED_AUDIT_WRITE_FAILURE');
              }
              if (self.failAlertWrites && ref._col === 'king_play_security_alerts') {
                throw new Error('SIMULATED_ALERT_WRITE_FAILURE');
              }
              self.touchedWriteCollections.add(ref._col);
              const map = self.getColMap(ref._col);
              if (opts?.merge && map.has(ref.id)) {
                map.set(ref.id, { ...map.get(ref.id)!, ...payload });
              } else {
                map.set(ref.id, payload);
              }
            });
          },
          update(ref: { _col: string; id: string }, data: Record<string, any>) {
            wrote = true;
            const payload = structuredClone(data);
            staged.push(() => {
              if (self.failAuditWrites && ref._col === 'king_play_audit_logs') {
                throw new Error('SIMULATED_AUDIT_WRITE_FAILURE');
              }
              if (self.failAlertWrites && ref._col === 'king_play_security_alerts') {
                throw new Error('SIMULATED_ALERT_WRITE_FAILURE');
              }
              self.touchedWriteCollections.add(ref._col);
              const map = self.getColMap(ref._col);
              if (!map.has(ref.id)) throw new Error(`NOT_FOUND: ${ref._col}/${ref.id}`);
              map.set(ref.id, { ...map.get(ref.id)!, ...payload });
            });
          },
          delete(ref: { _col: string; id: string }) {
            wrote = true;
            staged.push(() => {
              self.touchedWriteCollections.add(ref._col);
              self.getColMap(ref._col).delete(ref.id);
            });
          },
        };

        const res = await fn(tx);
        if (readBenefitInTx && self.retryOnceOnConsumeMutation) {
          const mutator = self.retryOnceOnConsumeMutation;
          self.retryOnceOnConsumeMutation = null;
          mutator();
          return attempt();
        }
        // Apply staged writes cleanly (simulating atomic commit: if any write throws, nothing is committed)
        const snapshotBackup = structuredClone(self.collections);
        try {
          for (const apply of staged) apply();
        } catch (err) {
          self.collections = snapshotBackup;
          throw err;
        }
        return res;
      };

      return attempt();
    };

    const next = this.txQueue.then(run, run);
    this.txQueue = next.catch(() => {});
    return next;
  }
}

function toBase64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

const WRAPPER_HEADERS = {
  'X-King-Platform': 'android-webview',
  'User-Agent': 'KING-Android-WebView/1.0 (Linux; Android 14)',
};

describe('KING PLAY — Phase 3A.2 Security Remediation, AdMob SSV & KING SHOP Isolation Suite', () => {
  const { publicKey: publicKey1, privateKey: privateKey1 } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const publicPem1 = publicKey1.export({ type: 'spki', format: 'pem' }).toString();
  const VALID_KEY_ID = '3335741209';

  const { publicKey: publicKey2, privateKey: privateKey2 } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const publicPem2 = publicKey2.export({ type: 'spki', format: 'pem' }).toString();
  const ROTATED_KEY_ID = '4449991111';

  let db: IsolatedSpyFirestore;
  let server: http.Server;
  let baseUrl: string;
  let simulatedNow = new Date('2026-11-29T18:00:00.000Z');
  let playHandle: ReturnType<typeof registerKingPlayRoutes>;
  let activeVerifierFetcher: () => Promise<{ keys: AdMobVerifierKey[]; cacheTtlMs?: number }>;

  function buildSignedSsvQuery(params: {
    adNetwork?: string;
    adUnit?: string;
    customData: string;
    rewardAmount?: number;
    rewardItem?: string;
    timestampMs?: number;
    transactionId: string;
    userId: string;
    keyId?: string;
    signingKey?: ReturnType<typeof generateKeyPairSync>['privateKey'];
  }): string {
    const unsigned = [
      `ad_network=${params.adNetwork ?? '5450213213286189855'}`,
      `ad_unit=${params.adUnit ?? '5224354917'}`,
      `custom_data=${params.customData}`,
      `reward_amount=${params.rewardAmount ?? 1}`,
      `reward_item=${params.rewardItem ?? 'Reward'}`,
      `timestamp=${params.timestampMs ?? simulatedNow.getTime()}`,
      `transaction_id=${params.transactionId}`,
      `user_id=${params.userId}`,
    ].join('&');

    const sig = cryptoSign('sha256', Buffer.from(unsigned, 'utf8'), {
      key: params.signingKey ?? privateKey1,
      dsaEncoding: 'der',
    });
    return `${unsigned}&signature=${toBase64Url(sig)}&key_id=${params.keyId ?? VALID_KEY_ID}`;
  }

  async function api(
    method: string,
    endpoint: string,
    options: {
      token?: string;
      body?: unknown;
      headers?: Record<string, string>;
    } = {},
    targetBaseUrl = baseUrl
  ): Promise<{ status: number; data: any }> {
    const headers: Record<string, string> = { ...(options.headers || {}) };
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';

    const res = await fetch(`${targetBaseUrl}${endpoint}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  function makeTestAuthMiddleware() {
    const authenticateTestToken = (req: Request, res: Response, next: NextFunction) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: { message: 'Authentication required.' } });
      }
      const token = authHeader.slice(7).trim();
      const user = TEST_USERS[token];
      if (!user) {
        return res.status(401).json({ error: { message: 'Invalid token.' } });
      }
      (req as any).user = user;
      next();
    };

    const requireTestSuperAdmin = (req: Request, res: Response, next: NextFunction) => {
      const user = (req as any).user as KingPlayVerifiedUser | undefined;
      if (!user || user.email !== SUPER_ADMIN_EMAIL || user.emailVerified !== true) {
        return res.status(403).json({ error: { message: 'Super Admin privileges required.' } });
      }
      next();
    };

    const passLimiter = (_req: Request, _res: Response, next: NextFunction) => next();
    return { authenticateTestToken, requireTestSuperAdmin, passLimiter };
  }

  before(async () => {
    db = new IsolatedSpyFirestore();
    const app = express();
    const { authenticateTestToken, requireTestSuperAdmin, passLimiter } = makeTestAuthMiddleware();

    activeVerifierFetcher = async () => ({
      keys: [{ keyId: VALID_KEY_ID, pem: publicPem1 }],
      cacheTtlMs: 3600_000,
    });

    playHandle = registerKingPlayRoutes(app, null, authenticateTestToken, requireTestSuperAdmin, passLimiter, {
      dbOverride: db as any,
      nowProvider: () => simulatedNow,
      verifierKeysFetcher: () => activeVerifierFetcher(),
      staleKeyGraceMs: 10 * 60 * 1000,
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  beforeEach(() => {
    simulatedNow = new Date('2026-11-29T18:00:00.000Z');
    db.clear();
    playHandle.resetRateLimiters();
    playHandle.clearVerifierKeyCache();
    activeVerifierFetcher = async () => ({
      keys: [{ keyId: VALID_KEY_ID, pem: publicPem1 }],
      cacheTtlMs: 3600_000,
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  async function allowlistPracticeGames(games = [TEST_PRACTICE_GAME_A, TEST_PRACTICE_GAME_B]) {
    const res = await api('PATCH', '/api/king-play/admin/settings', {
      token: 'token-admin',
      body: { allowedPracticeGameIds: games },
    });
    assert.equal(res.status, 200);
    return res;
  }

  async function createPracticeSession(token = 'token-alice', gameId = TEST_PRACTICE_GAME_A) {
    const res = await api('POST', '/api/king-play/practice/session', {
      token,
      headers: WRAPPER_HEADERS,
      body: { gameId },
    });
    return res;
  }

  async function createIntentWithSession(
    token = 'token-alice',
    benefitType: string = 'hint',
    gameId = TEST_PRACTICE_GAME_A
  ) {
    const sess = await createPracticeSession(token, gameId);
    assert.equal(sess.status, 201, `Failed creating practice session: ${JSON.stringify(sess.data)}`);
    const practiceSessionId = sess.data.sessionId as string;

    const intentRes = await api('POST', '/api/king-play/ads/intent', {
      token,
      headers: WRAPPER_HEADERS,
      body: { gameId, practiceSessionId, benefitType, adUnitId: OFFICIAL_TEST_REWARDED_AD_UNIT_ID },
    });
    return { practiceSessionId, intentRes };
  }

  it('Fail-closed defaults: allowedPracticeGameIds is empty by default and blocks unconfigured games', async () => {
    assert.deepEqual(DEFAULT_KING_PLAY_SETTINGS.allowedPracticeGameIds, []);

    const cfg = await api('GET', '/api/king-play/config', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
    });
    assert.equal(cfg.status, 200);
    assert.deepEqual(cfg.data.allowedPracticeGameIds, []);
    assert.equal(cfg.data.adsAvailable, false);

    // Without Super Admin allowlisting a practice game, creating a session or intent fails closed
    const sessAttempt = await createPracticeSession('token-alice', TEST_PRACTICE_GAME_A);
    assert.equal(sessAttempt.status, 403);
    assert.equal(sessAttempt.data.code, 'GAME_NOT_ALLOWLISTED');
  });

  it('Enforces wrapper-only gating, allowed benefit types, and non-monetary defaults', async () => {
    await allowlistPracticeGames();
    assert.equal((await api('GET', '/api/king-play/config')).status, 401);

    const browserAttempt = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: {
        Origin: 'https://king-5f52e.web.app',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0',
      },
      body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: 'kps_dummy', benefitType: 'hint' },
    });
    assert.equal(browserAttempt.status, 403);
    assert.equal(browserAttempt.data.code, 'ANDROID_WRAPPER_REQUIRED');

    const sess = await createPracticeSession('token-alice', TEST_PRACTICE_GAME_A);
    assert.equal(sess.status, 201);

    for (const disallowed of ['practice_boost', 'coins', 'cash', 'pkr', 'coupon', 'vip']) {
      const bad = await api('POST', '/api/king-play/ads/intent', {
        token: 'token-alice',
        headers: WRAPPER_HEADERS,
        body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sess.data.sessionId, benefitType: disallowed },
      });
      assert.equal(bad.status, 400, `${disallowed} must be rejected`);
      assert.equal(bad.data.code, 'INVALID_BENEFIT_TYPE');
    }

    const cfg = await api('GET', '/api/king-play/config', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
    });
    assert.equal(cfg.status, 200);
    assert.equal(cfg.data.adUnitId, OFFICIAL_TEST_REWARDED_AD_UNIT_ID);
    assert.deepEqual(cfg.data.enabledBenefits, ['hint', 'undo', 'reveal_clue']);
    assert.deepEqual(cfg.data.disabledBenefits, ['practice_boost']);
    assert.equal(cfg.data.adsAvailable, true);
  });

  it('Rejects missing gameId, missing practiceSessionId, unknown games, and all 5 KING SHOP coin games', async () => {
    await allowlistPracticeGames();
    const sess = await createPracticeSession('token-alice', TEST_PRACTICE_GAME_A);
    const validSessionId = sess.data.sessionId;

    // Missing gameId on session, intent, consume
    assert.equal((await createPracticeSession('token-alice', '')).data.code, 'INVALID_GAME_ID');
    assert.equal(
      (
        await api('POST', '/api/king-play/ads/intent', {
          token: 'token-alice',
          headers: WRAPPER_HEADERS,
          body: { practiceSessionId: validSessionId, benefitType: 'hint' },
        })
      ).status,
      400
    );
    assert.equal(
      (
        await api('POST', '/api/king-play/benefits/consume', {
          token: 'token-alice',
          body: { benefitId: 'kpb_123456', practiceSessionId: validSessionId },
        })
      ).status,
      400
    );

    // Missing practiceSessionId on intent & consume
    const missingSessIntent = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: TEST_PRACTICE_GAME_A, benefitType: 'hint' },
    });
    assert.equal(missingSessIntent.status, 400);
    assert.equal(missingSessIntent.data.code, 'INVALID_PRACTICE_SESSION_ID');

    const missingSessConsume = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId: 'kpb_123456', gameId: TEST_PRACTICE_GAME_A },
    });
    assert.equal(missingSessConsume.status, 400);
    assert.equal(missingSessConsume.data.code, 'INVALID_PRACTICE_SESSION_ID');

    // Unknown non-allowlisted practice game rejected everywhere
    for (const [ep, body] of [
      ['/api/king-play/practice/session', { gameId: 'unapproved-game' }],
      ['/api/king-play/ads/intent', { gameId: 'unapproved-game', practiceSessionId: validSessionId, benefitType: 'hint' }],
      ['/api/king-play/benefits/consume', { benefitId: 'kpb_123456', gameId: 'unapproved-game', practiceSessionId: validSessionId }],
    ] as const) {
      const r = await api('POST', ep, { token: 'token-alice', headers: WRAPPER_HEADERS, body });
      assert.equal(r.status, 403);
      assert.equal(r.data.code, 'GAME_NOT_ALLOWLISTED');
    }

    // All 5 KING SHOP coin games forbidden everywhere (including admin allowlist injection)
    for (const coinGame of KING_PLAY_FORBIDDEN_COIN_GAMES) {
      const adminInject = await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { allowedPracticeGameIds: [TEST_PRACTICE_GAME_A, coinGame] },
      });
      assert.equal(adminInject.status, 403);
      assert.equal(adminInject.data.code, 'COIN_GAME_FORBIDDEN');

      const sessCoin = await createPracticeSession('token-alice', coinGame);
      assert.equal(sessCoin.status, 403);
      assert.equal(sessCoin.data.code, 'COIN_GAME_FORBIDDEN');

      const intentCoin = await api('POST', '/api/king-play/ads/intent', {
        token: 'token-alice',
        headers: WRAPPER_HEADERS,
        body: { gameId: coinGame.toUpperCase(), practiceSessionId: validSessionId, benefitType: 'hint' },
      });
      assert.equal(intentCoin.status, 403);
      assert.equal(intentCoin.data.code, 'COIN_GAME_FORBIDDEN');

      const consumeCoin = await api('POST', '/api/king-play/benefits/consume', {
        token: 'token-alice',
        body: { benefitId: 'kpb_123456', gameId: coinGame, practiceSessionId: validSessionId },
      });
      assert.equal(consumeCoin.status, 403);
      assert.equal(consumeCoin.data.code, 'COIN_GAME_FORBIDDEN');
    }
  });

  it('Enforces strict practice-session ownership, game matching, expiry, and non-coin mode binding', async () => {
    await allowlistPracticeGames();
    const sessAliceA = await createPracticeSession('token-alice', TEST_PRACTICE_GAME_A);
    const sessAliceA2 = await createPracticeSession('token-alice', TEST_PRACTICE_GAME_A);
    const sessAliceB = await createPracticeSession('token-alice', TEST_PRACTICE_GAME_B);
    const sessBobA = await createPracticeSession('token-bob', TEST_PRACTICE_GAME_A);

    // Bob cannot create an ad intent using Alice's session
    const crossOwnerIntent = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-bob',
      headers: WRAPPER_HEADERS,
      body: {
        gameId: TEST_PRACTICE_GAME_A,
        practiceSessionId: sessAliceA.data.sessionId,
        benefitType: 'hint',
      },
    });
    assert.equal(crossOwnerIntent.status, 403);
    assert.equal(crossOwnerIntent.data.code, 'PRACTICE_SESSION_FORBIDDEN');

    // Alice cannot create an ad intent for Game B inside a Game A session
    const wrongGameIntent = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: {
        gameId: TEST_PRACTICE_GAME_B,
        practiceSessionId: sessAliceA.data.sessionId,
        benefitType: 'hint',
      },
    });
    assert.equal(wrongGameIntent.status, 403);
    assert.equal(wrongGameIntent.data.code, 'SESSION_GAME_MISMATCH');

    // Create valid intent + settle benefit bound to sessAliceA / GAME_A
    const validIntent = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: {
        gameId: TEST_PRACTICE_GAME_A,
        practiceSessionId: sessAliceA.data.sessionId,
        benefitType: 'hint',
      },
    });
    assert.equal(validIntent.status, 201);
    const ssvRes = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
        customData: validIntent.data.intentId,
        userId: 'alice_uid_123',
        transactionId: 'tx_session_binding_001',
      })}`
    );
    assert.equal(ssvRes.status, 200);
    const benefitId = ssvRes.data.benefitId;

    // Cannot consume using Bob's session
    const bobSessConsume = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId, gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sessBobA.data.sessionId },
    });
    assert.equal(bobSessConsume.status, 403);
    assert.equal(bobSessConsume.data.code, 'PRACTICE_SESSION_FORBIDDEN');

    // Cannot consume in Game B session (benefit belongs to Game A -> GAME_MISMATCH)
    const wrongGameConsume = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId, gameId: TEST_PRACTICE_GAME_B, practiceSessionId: sessAliceB.data.sessionId },
    });
    assert.equal(wrongGameConsume.status, 403);
    assert.equal(wrongGameConsume.data.code, 'GAME_MISMATCH');

    // Cannot pass Game B with Game A's session (SESSION_GAME_MISMATCH)
    const mismatchedSessionGameConsume = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId, gameId: TEST_PRACTICE_GAME_B, practiceSessionId: sessAliceA.data.sessionId },
    });
    assert.equal(mismatchedSessionGameConsume.status, 403);
    assert.equal(mismatchedSessionGameConsume.data.code, 'SESSION_GAME_MISMATCH');

    // Cannot consume in a DIFFERENT Game A session than the one that earned it
    const otherSessConsume = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId, gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sessAliceA2.data.sessionId },
    });
    assert.equal(otherSessConsume.status, 403);
    assert.equal(otherSessConsume.data.code, 'PRACTICE_SESSION_MISMATCH');

    // Expire session and verify both intent and consume are blocked
    simulatedNow = new Date(simulatedNow.getTime() + 61 * 60 * 1000);
    const expiredSessIntent = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: {
        gameId: TEST_PRACTICE_GAME_A,
        practiceSessionId: sessAliceA2.data.sessionId,
        benefitType: 'hint',
      },
    });
    assert.equal(expiredSessIntent.status, 410);
    assert.equal(expiredSessIntent.data.code, 'PRACTICE_SESSION_EXPIRED');

    const expiredSessConsume = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId, gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sessAliceA.data.sessionId },
    });
    assert.equal(expiredSessConsume.status, 410);
    assert.equal(expiredSessConsume.data.code, 'PRACTICE_SESSION_EXPIRED');

    // Also test expired benefit specifically using a fresh active session (benefit expires after 3600s)
    const freshSess = await createPracticeSession('token-alice', TEST_PRACTICE_GAME_A);
    const freshIntent = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: freshSess.data.sessionId, benefitType: 'undo' },
    });
    const freshSsv = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
        customData: freshIntent.data.intentId,
        userId: 'alice_uid_123',
        transactionId: 'tx_exp_benefit_001',
      })}`
    );
    // Advance 3601s while keeping session valid by setting benefitTtl=60 vs sessionTtl=3600
    await api('PATCH', '/api/king-play/admin/settings', {
      token: 'token-admin',
      body: { benefitTtlSeconds: 60, cooldownSeconds: 0 },
    });
    const shortSess = await createPracticeSession('token-alice', TEST_PRACTICE_GAME_A);
    const shortIntent = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: shortSess.data.sessionId, benefitType: 'hint' },
    });
    const shortSsv = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
        customData: shortIntent.data.intentId,
        userId: 'alice_uid_123',
        transactionId: 'tx_short_benefit_001',
      })}`
    );
    assert.equal(shortSsv.status, 200);
    assert.ok(freshSsv.data.benefitId);

    simulatedNow = new Date(simulatedNow.getTime() + 65 * 1000); // Benefit expired (60s), session still valid (3600s)
    const expiredBenefitConsume = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: {
        benefitId: shortSsv.data.benefitId,
        gameId: TEST_PRACTICE_GAME_A,
        practiceSessionId: shortSess.data.sessionId,
      },
    });
    assert.equal(expiredBenefitConsume.status, 410);
    assert.equal(expiredBenefitConsume.data.code, 'BENEFIT_EXPIRED');
  });

  it('1. Valid SSV signature accepted and grants only originally approved non-monetary benefit', async () => {
    await allowlistPracticeGames();
    const { practiceSessionId, intentRes } = await createIntentWithSession('token-alice', 'reveal_clue');
    assert.equal(intentRes.status, 201);
    const { intentId } = intentRes.data;

    const query = buildSignedSsvQuery({
      customData: intentId,
      userId: 'alice_uid_123',
      transactionId: 'tx_valid_001',
      rewardItem: 'Reward',
      rewardAmount: 100,
    });

    const ssvRes = await api('GET', `/api/king-play/ads/ssv-callback?${query}`);
    assert.equal(ssvRes.status, 200);
    assert.equal(ssvRes.data.ok, true);
    assert.equal(ssvRes.data.granted, true);
    assert.equal(ssvRes.data.benefitType, 'reveal_clue');
    assert.equal(ssvRes.data.practiceSessionId, practiceSessionId);

    const statusRes = await api('GET', `/api/king-play/ads/intent/${intentId}/status`, { token: 'token-alice' });
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.data.status, 'verified');
    assert.equal(statusRes.data.benefitId, ssvRes.data.benefitId);
    assert.equal(statusRes.data.practiceSessionId, practiceSessionId);

    const benefits = db.getCollectionSnapshot('king_play_benefits');
    assert.equal(benefits.length, 1);
    assert.equal(benefits[0].data.benefitType, 'reveal_clue');
    assert.equal(benefits[0].data.practiceSessionId, practiceSessionId);
    assert.equal(benefits[0].data.remainingUses, 1);
    assert.equal(benefits[0].data.monetaryValue, 0);
  });

  it('1b. Accepts valid URL-encoded AdMob SSV parameters (encoded reward_item and custom_data)', async () => {
    await allowlistPracticeGames();
    const { practiceSessionId, intentRes } = await createIntentWithSession('token-alice', 'hint');
    assert.equal(intentRes.status, 201);
    const { intentId } = intentRes.data;

    // Construct query with URL-encoded reward_item and custom_data containing spaces/symbols
    const encodedRewardItem = 'Hint%20Bonus%20%231';
    const encodedCustomData = encodeURIComponent(intentId);

    const unsigned = [
      `ad_network=5450213213286189855`,
      `ad_unit=${OFFICIAL_TEST_REWARDED_AD_UNIT_ID}`,
      `custom_data=${encodedCustomData}`,
      `reward_amount=1`,
      `reward_item=${encodedRewardItem}`,
      `timestamp=${simulatedNow.getTime()}`,
      `transaction_id=tx_encoded_001`,
      `user_id=alice_uid_123`,
    ].join('&');

    const sig = cryptoSign('sha256', Buffer.from(unsigned, 'utf8'), {
      key: privateKey1,
      dsaEncoding: 'der',
    });
    const query = `${unsigned}&signature=${toBase64Url(sig)}&key_id=${VALID_KEY_ID}`;

    const ssvRes = await api('GET', `/api/king-play/ads/ssv-callback?${query}`);
    assert.equal(ssvRes.status, 200);
    assert.equal(ssvRes.data.ok, true);
    assert.equal(ssvRes.data.granted, true);
    assert.equal(ssvRes.data.benefitType, 'hint');
    assert.equal(ssvRes.data.practiceSessionId, practiceSessionId);
  });

  it('2 & 3 & Strict Query Validation: Invalid sig, tampering, reordering, duplicate params, trailing params, bad % encoding rejected WITHOUT audit-log flooding', async () => {
    await allowlistPracticeGames();
    const { intentRes } = await createIntentWithSession('token-alice', 'undo');
    const { intentId } = intentRes.data;
    const baselineAuditCount = db.getCollectionSnapshot('king_play_audit_logs').length;

    const validQuery = buildSignedSsvQuery({
      customData: intentId,
      userId: 'alice_uid_123',
      transactionId: 'tx_strict_001',
    });

    // Invalid signature
    const forgedQuery = validQuery.replace(/signature=[^&]+/, 'signature=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');
    const rForged = await api('GET', `/api/king-play/ads/ssv-callback?${forgedQuery}`);
    assert.equal(rForged.status, 403);
    assert.equal(rForged.data.code, 'INVALID_SSV_SIGNATURE');

    // Tampered param value
    const tamperedTx = validQuery.replace('transaction_id=tx_strict_001', 'transaction_id=tx_strict_999');
    const rTamper = await api('GET', `/api/king-play/ads/ssv-callback?${tamperedTx}`);
    assert.equal(rTamper.status, 403);
    assert.equal(rTamper.data.code, 'INVALID_SSV_SIGNATURE');

    // Reordered signed parameters
    const [prefix, sigPart] = validQuery.split('&signature=');
    const reorderedPrefix = prefix.split('&').reverse().join('&');
    const rReorder = await api('GET', `/api/king-play/ads/ssv-callback?${reorderedPrefix}&signature=${sigPart}`);
    assert.equal(rReorder.status, 403);
    assert.equal(rReorder.data.code, 'INVALID_SSV_SIGNATURE');

    // Duplicate parameters across signed/unsigned fields
    const rDupTx = await api('GET', `/api/king-play/ads/ssv-callback?${validQuery.replace('reward_item=Reward', 'reward_item=Reward&transaction_id=tx_dup')}`);
    assert.equal(rDupTx.status, 400);
    assert.equal(rDupTx.data.code, 'DUPLICATE_SSV_PARAMETER');

    const rDupUser = await api('GET', `/api/king-play/ads/ssv-callback?user_id=bob_uid_456&${validQuery}`);
    assert.equal(rDupUser.status, 400);
    assert.equal(rDupUser.data.code, 'DUPLICATE_SSV_PARAMETER');

    // Unexpected / unsigned trailing parameter after key_id
    const rExtraTrailing = await api('GET', `/api/king-play/ads/ssv-callback?${validQuery}&injected=1`);
    assert.equal(rExtraTrailing.status, 400);
    assert.equal(rExtraTrailing.data.code, 'UNEXPECTED_SSV_PARAMETER');

    // Unexpected parameter inside signed query
    const rExtraSigned = await api('GET', `/api/king-play/ads/ssv-callback?foo=bar&${validQuery}`);
    assert.equal(rExtraSigned.status, 400);
    assert.equal(rExtraSigned.data.code, 'UNEXPECTED_SSV_PARAMETER');

    // Swapped trailing order (key_id then signature — or key_id before signature)
    const rWrongTrailOrder = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${prefix}&key_id=${VALID_KEY_ID}&signature=AAAA&extra=1`
    );
    assert.equal(rWrongTrailOrder.status, 400);

    // Malformed percent-encoding (%ZZ)
    const rBadPercent = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${validQuery.replace('reward_item=Reward', 'reward_item=%ZZBad')}`
    );
    assert.equal(rBadPercent.status, 400);
    assert.equal(rBadPercent.data.code, 'MALFORMED_PERCENT_ENCODING');

    // CRITICAL: None of these unauthenticated / malformed / bad-signature failures may flood king_play_audit_logs!
    assert.equal(db.getCollectionSnapshot('king_play_audit_logs').length, baselineAuditCount);
    assert.equal(db.getCollectionSnapshot('king_play_benefits').length, 0);
  });

  it('4 & Key Rotation & Bounded Cache Expiry: Wrong key rejected, key rotation refreshes safely, expired cache fails closed past grace', async () => {
    await allowlistPracticeGames();
    const { intentRes } = await createIntentWithSession('token-alice', 'hint');
    const { intentId } = intentRes.data;

    // Unknown key_id rejected without writing audit log
    const baselineAudit = db.getCollectionSnapshot('king_play_audit_logs').length;
    const wrongKeyQuery = buildSignedSsvQuery({
      customData: intentId,
      userId: 'alice_uid_123',
      transactionId: 'tx_wrong_key_001',
      keyId: '9999999999',
    });
    const wrongRes = await api('GET', `/api/king-play/ads/ssv-callback?${wrongKeyQuery}`);
    assert.equal(wrongRes.status, 403);
    assert.equal(wrongRes.data.code, 'UNKNOWN_KEY_ID');
    assert.equal(db.getCollectionSnapshot('king_play_audit_logs').length, baselineAudit);

    // Seed initial key cache (ttl = 60_000ms clamped minimum, grace = 10m)
    const intent2 = await createIntentWithSession('token-alice', 'hint');
    // Wait cooldown? No, set cooldown 0 for test simplicity after first intent
    await api('PATCH', '/api/king-play/admin/settings', { token: 'token-admin', body: { cooldownSeconds: 0 } });

    activeVerifierFetcher = async () => ({
      keys: [{ keyId: VALID_KEY_ID, pem: publicPem1 }],
      cacheTtlMs: 60_000,
    });
    // Trigger initial cache fetch with bad sig on key 1
    const primeQuery = buildSignedSsvQuery({
      customData: intentRes.data.intentId,
      userId: 'alice_uid_123',
      transactionId: 'tx_prime_001',
    }).replace(/signature=[^&]+/, 'signature=BBBBBBBBBBBB');
    await api('GET', `/api/king-play/ads/ssv-callback?${primeQuery}`);

    // Now Google rotates keys (ROTATED_KEY_ID appears) and > 30s passes
    simulatedNow = new Date(simulatedNow.getTime() + 35_000);
    activeVerifierFetcher = async () => ({
      keys: [
        { keyId: VALID_KEY_ID, pem: publicPem1 },
        { keyId: ROTATED_KEY_ID, pem: publicPem2 },
      ],
      cacheTtlMs: 60_000,
    });

    const rotatedQuery = buildSignedSsvQuery({
      customData: intentId,
      userId: 'alice_uid_123',
      transactionId: 'tx_rotated_001',
      keyId: ROTATED_KEY_ID,
      signingKey: privateKey2,
    });
    const rotatedRes = await api('GET', `/api/king-play/ads/ssv-callback?${rotatedQuery}`);
    assert.equal(rotatedRes.status, 200);
    assert.equal(rotatedRes.data.granted, true);

    // Now expire cache AND make fetcher throw (network outage simulation):
    // Step A: Inside 10m stale grace window (expiresAt=60s, grace=600s -> advance 120s), cached key works cleanly
    simulatedNow = new Date(simulatedNow.getTime() + 120_000);
    activeVerifierFetcher = async () => {
      throw new Error('SIMULATED_NETWORK_OUTAGE');
    };
    const graceIntent = await createIntentWithSession('token-alice', 'undo');
    const graceQuery = buildSignedSsvQuery({
      customData: graceIntent.intentRes.data.intentId,
      userId: 'alice_uid_123',
      transactionId: 'tx_grace_001',
      keyId: ROTATED_KEY_ID,
      signingKey: privateKey2,
    });
    const graceRes = await api('GET', `/api/king-play/ads/ssv-callback?${graceQuery}`);
    assert.equal(graceRes.status, 200);

    // Step B: Past bounded maxStaleUntilMs (> 60s + 600s = 660s -> advance another 11m = 660s total > maxStaleUntilMs)
    const pastGraceIntent = await createIntentWithSession('token-alice', 'hint');
    simulatedNow = new Date(simulatedNow.getTime() + 11 * 60 * 1000);
    // Keep intent unexpired by adjusting intentTtl? Or test at SSV signature step (happens BEFORE intent lookup!)
    const pastGraceQuery = buildSignedSsvQuery({
      customData: pastGraceIntent.intentRes.data.intentId,
      userId: 'alice_uid_123',
      transactionId: 'tx_past_grace_001',
      keyId: ROTATED_KEY_ID,
      signingKey: privateKey2,
    });
    const pastGraceRes = await api('GET', `/api/king-play/ads/ssv-callback?${pastGraceQuery}`);
    assert.equal(pastGraceRes.status, 403);
    assert.equal(pastGraceRes.data.code, 'UNKNOWN_KEY_ID');
    assert.ok(intent2);
  });

  it('5 & 6 & 7 & 8 & 9. Enforces ad_unit, UID isolation, intent TTL, callback timestamp skew, and replay idempotency', async () => {
    await allowlistPracticeGames();

    // 5. Wrong ad_unit
    const { intentRes: i5 } = await createIntentWithSession('token-alice', 'hint');
    const wrongUnitRes = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
        customData: i5.data.intentId,
        userId: 'alice_uid_123',
        transactionId: 'tx_wrong_unit_001',
        adUnit: '1111222233',
      })}`
    );
    assert.equal(wrongUnitRes.status, 403);
    assert.equal(wrongUnitRes.data.code, 'AD_UNIT_NOT_ALLOWED');

    // 6. Wrong user
    const wrongUserRes = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
        customData: i5.data.intentId,
        userId: 'bob_uid_456',
        transactionId: 'tx_wrong_user_001',
      })}`
    );
    assert.equal(wrongUserRes.status, 403);
    assert.equal(wrongUserRes.data.code, 'USER_MISMATCH');
    assert.equal((await api('GET', `/api/king-play/ads/intent/${i5.data.intentId}/status`, { token: 'token-bob' })).status, 403);

    // 8. Expired callback timestamp
    const staleTsRes = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
        customData: i5.data.intentId,
        userId: 'alice_uid_123',
        transactionId: 'tx_expired_ts_001',
        timestampMs: simulatedNow.getTime() - 20 * 60 * 1000,
      })}`
    );
    assert.equal(staleTsRes.status, 400);
    assert.equal(staleTsRes.data.code, 'CALLBACK_TIMESTAMP_EXPIRED');

    // 9. Concurrent duplicate transaction_id replay
    const replayQuery = buildSignedSsvQuery({
      customData: i5.data.intentId,
      userId: 'alice_uid_123',
      transactionId: 'tx_replay_001',
    });
    const [r1, r2, r3] = await Promise.all([
      api('GET', `/api/king-play/ads/ssv-callback?${replayQuery}`),
      api('GET', `/api/king-play/ads/ssv-callback?${replayQuery}`),
      api('GET', `/api/king-play/ads/ssv-callback?${replayQuery}`),
    ]);
    assert.equal([r1, r2, r3].filter((r) => r.data.granted === true).length, 1);
    assert.equal(db.getCollectionSnapshot('king_play_ssv_events').length, 1);

    // 7. Expired intent
    simulatedNow = new Date(simulatedNow.getTime() + 120_000);
    const { intentRes: i7 } = await createIntentWithSession('token-alice', 'undo');
    simulatedNow = new Date(simulatedNow.getTime() + 11 * 60 * 1000);
    const expIntentRes = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
        customData: i7.data.intentId,
        userId: 'alice_uid_123',
        transactionId: 'tx_expired_intent_001',
        timestampMs: simulatedNow.getTime(),
      })}`
    );
    assert.equal(expIntentRes.status, 410);
    assert.equal(expIntentRes.data.code, 'INTENT_EXPIRED');
  });

  it('Enforces daily quota exhaustion and cooldown rate controls', async () => {
    await allowlistPracticeGames();
    await api('PATCH', '/api/king-play/admin/settings', {
      token: 'token-admin',
      body: { dailyLimitPerUser: 1, cooldownSeconds: 60 },
    });

    const { practiceSessionId, intentRes } = await createIntentWithSession('token-alice', 'hint');
    assert.equal(intentRes.status, 201);

    // Immediate second intent hits cooldown
    const cooldownAttempt = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId, benefitType: 'hint' },
    });
    assert.equal(cooldownAttempt.status, 429);
    assert.equal(cooldownAttempt.data.code, 'COOLDOWN_ACTIVE');

    // Settle first intent (verifiedCount becomes 1 == dailyLimitPerUser)
    const ssvRes = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
        customData: intentRes.data.intentId,
        userId: 'alice_uid_123',
        transactionId: 'tx_quota_001',
      })}`
    );
    assert.equal(ssvRes.status, 200);

    // Advance past cooldown -> daily quota limit blocks next intent
    simulatedNow = new Date(simulatedNow.getTime() + 120_000);
    const quotaAttempt = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId, benefitType: 'hint' },
    });
    assert.equal(quotaAttempt.status, 429);
    assert.equal(quotaAttempt.data.code, 'DAILY_LIMIT_REACHED');
  });

  it('10 & 11 & 12. Kill switch & atomic single-use benefit consumption (concurrent)', async () => {
    await allowlistPracticeGames();
    const { practiceSessionId, intentRes } = await createIntentWithSession('token-alice', 'undo');
    assert.equal(intentRes.status, 201);

    // Non-boolean kill-switch input rejected strictly (never coerced)
    for (const badActive of ['false', 'true', 1, 0, null, undefined]) {
      const badKs = await api('POST', '/api/king-play/admin/kill-switch', {
        token: 'token-admin',
        body: badActive === undefined ? {} : { active: badActive },
      });
      assert.equal(badKs.status, 400);
      assert.equal(badKs.data.code, 'INVALID_KILL_SWITCH_STATE');
    }

    // Activate kill switch
    const ksRes = await api('POST', '/api/king-play/admin/kill-switch', {
      token: 'token-admin',
      body: { active: true, reason: 'Emergency test halt' },
    });
    assert.equal(ksRes.status, 200);
    assert.equal(ksRes.data.killSwitchActive, true);

    simulatedNow = new Date(simulatedNow.getTime() + 120_000);
    assert.equal((await createPracticeSession('token-bob', TEST_PRACTICE_GAME_A)).status, 503);

    // Pending valid intent still settles safely
    const settleRes = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
        customData: intentRes.data.intentId,
        userId: 'alice_uid_123',
        transactionId: 'tx_ks_settle_001',
      })}`
    );
    assert.equal(settleRes.status, 200);
    const benefitId = settleRes.data.benefitId;

    // While kill switch is active, consumption is blocked with 503
    const blockedConsume = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId, gameId: TEST_PRACTICE_GAME_A, practiceSessionId },
    });
    assert.equal(blockedConsume.status, 503);
    assert.equal(blockedConsume.data.code, 'KILL_SWITCH_ACTIVE');

    // Deactivate kill switch
    const ksOffRes = await api('POST', '/api/king-play/admin/kill-switch', {
      token: 'token-admin',
      body: { active: false, reason: 'All clear test' },
    });
    assert.equal(ksOffRes.status, 200);

    // Concurrent consume succeeds once and rejects second
    const [c1, c2] = await Promise.all([
      api('POST', '/api/king-play/benefits/consume', {
        token: 'token-alice',
        body: { benefitId, gameId: TEST_PRACTICE_GAME_A, practiceSessionId },
      }),
      api('POST', '/api/king-play/benefits/consume', {
        token: 'token-alice',
        body: { benefitId, gameId: TEST_PRACTICE_GAME_A, practiceSessionId },
      }),
    ]);
    assert.deepEqual([c1.status, c2.status].sort((a, b) => a - b), [200, 409]);
  });

  it('13 & Admin Hardening: Auth checks, strict settings validation, HTTPS check, and atomic audit rollback', async () => {
    for (const tok of [undefined, 'token-alice', 'token-unverified-admin']) {
      const expected = tok ? 403 : 401;
      assert.equal((await api('GET', '/api/king-play/admin/settings', { token: tok })).status, expected);
      assert.equal(
        (await api('PATCH', '/api/king-play/admin/settings', { token: tok, body: { dailyLimitPerUser: 5 } })).status,
        expected
      );
      assert.equal(
        (await api('POST', '/api/king-play/admin/kill-switch', { token: tok, body: { active: true } })).status,
        expected
      );
    }

    // Rejects practice_boost: true, invalid types, out-of-range limits
    assert.equal(
      (
        await api('PATCH', '/api/king-play/admin/settings', {
          token: 'token-admin',
          body: { enabledBenefits: { practice_boost: true } },
        })
      ).status,
      400
    );
    assert.equal(
      (
        await api('PATCH', '/api/king-play/admin/settings', {
          token: 'token-admin',
          body: { dailyLimitPerUser: 999 },
        })
      ).status,
      400
    );

    // Atomic audit failure rollback test: kill-switch & settings MUST NOT update if audit write fails
    await api('PATCH', '/api/king-play/admin/settings', {
      token: 'token-admin',
      body: { dailyLimitPerUser: 7 },
    });
    db.failAuditWrites = true;

    const failedKs = await api('POST', '/api/king-play/admin/kill-switch', {
      token: 'token-admin',
      body: { active: true, reason: 'Should rollback' },
    });
    assert.equal(failedKs.status, 500);

    const failedPatch = await api('PATCH', '/api/king-play/admin/settings', {
      token: 'token-admin',
      body: { dailyLimitPerUser: 2 },
    });
    assert.equal(failedPatch.status, 500);

    db.failAuditWrites = false;
    const afterRollback = await api('GET', '/api/king-play/admin/settings', { token: 'token-admin' });
    assert.equal(afterRollback.data.settings.killSwitchActive, false);
    assert.equal(afterRollback.data.settings.dailyLimitPerUser, 7);
  });

  it('SSV Rate Limiter: Ignores spoofed X-Forwarded-For, enforces memory bound maxEntries, and enforces HTTPS verifier URL', async () => {
    const localDb = new IsolatedSpyFirestore();
    const proxyApp = express();
    proxyApp.set('trust proxy', 1);
    const { authenticateTestToken, requireTestSuperAdmin, passLimiter } = makeTestAuthMiddleware();

    const limitedHandle = registerKingPlayRoutes(
      proxyApp,
      null,
      authenticateTestToken,
      requireTestSuperAdmin,
      passLimiter,
      {
        dbOverride: localDb as any,
        nowProvider: () => simulatedNow,
        verifierKeysUrl: 'http://insecure.example.com/keys.json', // Should fail HTTPS check
        ssvLimiterMaxRequests: 3,
        ssvLimiterMaxEntries: 4,
      }
    );

    const proxyServer = await new Promise<http.Server>((resolve) => {
      const s = proxyApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    const proxyBaseUrl = `http://127.0.0.1:${(proxyServer.address() as { port: number }).port}`;

    try {
      // 1. Spoofing leftmost X-Forwarded-For IP behind 1 trusted LB hop cannot evade SSV limit on real client IP (203.0.113.9)
      for (let i = 1; i <= 3; i++) {
        const res = await api(
          'GET',
          '/api/king-play/ads/ssv-callback?bad=1',
          { headers: { 'X-Forwarded-For': `10.0.0.${i}, 203.0.113.9` } },
          proxyBaseUrl
        );
        assert.notEqual(res.status, 429);
      }
      const blockedSpoof = await api(
        'GET',
        '/api/king-play/ads/ssv-callback?bad=1',
        { headers: { 'X-Forwarded-For': '198.51.100.77, 203.0.113.9' } },
        proxyBaseUrl
      );
      assert.equal(blockedSpoof.status, 429);
      assert.equal(blockedSpoof.data.code, 'RATE_LIMITED');

      // 2. HTTPS check rejects http:// verifierKeysUrl cleanly (fail-closed)
      limitedHandle.resetRateLimiters();
      const validSignedForHttpCheck = buildSignedSsvQuery({
        customData: 'kpi_123456',
        userId: 'alice_uid_123',
        transactionId: 'tx_https_check_001',
      });
      const httpsRejectRes = await api(
        'GET',
        `/api/king-play/ads/ssv-callback?${validSignedForHttpCheck}`,
        {},
        proxyBaseUrl
      );
      assert.equal(httpsRejectRes.status, 403);
      assert.equal(httpsRejectRes.data.code, 'UNKNOWN_KEY_ID');

      // 3. Memory bound maxEntries=4 holds even under 15 distinct client IPs
      for (let i = 1; i <= 15; i++) {
        await api(
          'GET',
          '/api/king-play/ads/ssv-callback?bad=1',
          { headers: { 'X-Forwarded-For': `198.51.100.${i}` } },
          proxyBaseUrl
        );
      }
      assert.ok(
        limitedHandle.getRateLimiterSizes().ssvCallback <= 4,
        `Expected <= 4 tracked IPs, got ${limitedHandle.getRateLimiterSizes().ssvCallback}`
      );
    } finally {
      await new Promise<void>((resolve) => proxyServer.close(() => resolve()));
    }
  });

  it('14. Strict KING SHOP zero-touch boundary (zero runtime reads/writes and zero backend code references)', async () => {
    await allowlistPracticeGames();
    const { practiceSessionId, intentRes } = await createIntentWithSession('token-alice', 'hint');
    const query = buildSignedSsvQuery({
      customData: intentRes.data.intentId,
      userId: 'alice_uid_123',
      transactionId: 'tx_isolation_001',
    });
    const ssvRes = await api('GET', `/api/king-play/ads/ssv-callback?${query}`);
    await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId: ssvRes.data.benefitId, gameId: TEST_PRACTICE_GAME_A, practiceSessionId },
    });

    for (const forbidden of FORBIDDEN_KING_SHOP_COLLECTIONS) {
      assert.equal(db.touchedWriteCollections.has(forbidden), false, `Must never write ${forbidden}`);
      assert.equal(db.touchedReadCollections.has(forbidden), false, `Must never read ${forbidden}`);
    }

    const backendSrc = fs.readFileSync(path.resolve(process.cwd(), 'server/kingPlayBackend.ts'), 'utf8');
    assert.equal(/king_shop_|catalog_products|kingShopBackend/.test(backendSrc), false);
  });

  it('15. Kill Switch blocks Hint, Undo, and Reveal consumption inside transaction and blocks concurrent race retry', async () => {
    await allowlistPracticeGames();
    await api('PATCH', '/api/king-play/admin/settings', {
      token: 'token-admin',
      body: {
        cooldownSeconds: 0,
        dailyLimitPerUser: 10,
        totalDailyBenefits: 10,
        maxBenefitsPerSession: 10,
        hintDailyLimit: 5,
        undoDailyLimit: 5,
        revealDailyLimit: 5,
      },
    });

    const sessRes = await createPracticeSession('token-alice', TEST_PRACTICE_GAME_A);
    assert.equal(sessRes.status, 201);
    const practiceSessionId = sessRes.data.sessionId as string;

    const grantedByType: Record<string, string> = {};
    for (const [idx, bType] of (['hint', 'undo', 'reveal_clue'] as const).entries()) {
      const intentRes = await api('POST', '/api/king-play/ads/intent', {
        token: 'token-alice',
        headers: WRAPPER_HEADERS,
        body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId, benefitType: bType },
      });
      assert.equal(intentRes.status, 201);
      const q = buildSignedSsvQuery({
        customData: intentRes.data.intentId,
        userId: 'alice_uid_123',
        transactionId: `tx_all_types_${idx}`,
      });
      const ssvRes = await api('GET', `/api/king-play/ads/ssv-callback?${q}`);
      assert.equal(ssvRes.status, 200);
      grantedByType[bType] = ssvRes.data.benefitId;
    }

    // Engage emergency kill switch after benefits already exist
    const ksOn = await api('POST', '/api/king-play/admin/kill-switch', {
      token: 'token-admin',
      body: { active: true, reason: 'Phase 3B.6 transaction kill switch test' },
    });
    assert.equal(ksOn.status, 200);

    // Every benefit type (hint, undo, reveal_clue) MUST be blocked with 503 KILL_SWITCH_ACTIVE
    for (const bType of ['hint', 'undo', 'reveal_clue'] as const) {
      db.settingsReads = [];
      const blocked = await api('POST', '/api/king-play/benefits/consume', {
        token: 'token-alice',
        body: { benefitId: grantedByType[bType], gameId: TEST_PRACTICE_GAME_A, practiceSessionId },
      });
      assert.equal(blocked.status, 503, `Expected 503 for ${bType} while kill switch active`);
      assert.equal(blocked.data.code, 'KILL_SWITCH_ACTIVE');
      // Verify settings read happened strictly inside transaction
      assert.ok(db.settingsReads.length >= 1);
      assert.equal(db.settingsReads.every((r) => r.inTx), true);
    }

    // Deactivate kill switch, then disable master switch -> 503 KING_PLAY_DISABLED
    await api('POST', '/api/king-play/admin/kill-switch', {
      token: 'token-admin',
      body: { active: false, reason: 'Check master disable' },
    });
    await api('PATCH', '/api/king-play/admin/settings', {
      token: 'token-admin',
      body: { enabled: false },
    });
    const masterDisabled = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId: grantedByType.hint, gameId: TEST_PRACTICE_GAME_A, practiceSessionId },
    });
    assert.equal(masterDisabled.status, 503);
    assert.equal(masterDisabled.data.code, 'KING_PLAY_DISABLED');

    // Re-enable master switch and simulate Firestore optimistic concurrency retry when Kill Switch turns ON mid-flight
    await api('PATCH', '/api/king-play/admin/settings', {
      token: 'token-admin',
      body: { enabled: true },
    });
    db.retryOnceOnConsumeMutation = () => {
      const currentCfg = db.getCollectionSnapshot('king_play_settings')[0]?.data || { ...DEFAULT_KING_PLAY_SETTINGS };
      db.seedRawDoc('king_play_settings', 'config', { ...currentCfg, killSwitchActive: true });
    };
    const raceBlocked = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId: grantedByType.undo, gameId: TEST_PRACTICE_GAME_A, practiceSessionId },
    });
    assert.equal(raceBlocked.status, 503);
    assert.equal(raceBlocked.data.code, 'KILL_SWITCH_ACTIVE');
    const undoSnap = db.getCollectionSnapshot('king_play_benefits').find((d) => d.id === grantedByType.undo)?.data;
    assert.equal(undoSnap?.status, 'active');
    assert.equal(undoSnap?.remainingUses, 1);

    // Clear kill switch and check wrong-user, wrong-game, wrong-session, expired, and replay consume guards
    await api('POST', '/api/king-play/admin/kill-switch', {
      token: 'token-admin',
      body: { active: false, reason: 'Resume for binding checks' },
    });
    const bobWrongUser = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-bob',
      body: { benefitId: grantedByType.reveal_clue, gameId: TEST_PRACTICE_GAME_A, practiceSessionId },
    });
    assert.equal(bobWrongUser.status, 403);

    const wrongGame = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId: grantedByType.reveal_clue, gameId: TEST_PRACTICE_GAME_B, practiceSessionId },
    });
    assert.equal(wrongGame.status, 403);

    const otherSess = await createPracticeSession('token-alice', TEST_PRACTICE_GAME_A);
    const wrongSess = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId: grantedByType.reveal_clue, gameId: TEST_PRACTICE_GAME_A, practiceSessionId: otherSess.data.sessionId },
    });
    assert.equal(wrongSess.status, 403);

    // Expired benefit rejected 410
    simulatedNow = new Date(simulatedNow.getTime() + 7200_000);
    const expiredSess = await createPracticeSession('token-alice', TEST_PRACTICE_GAME_A);
    const expiredBenefit = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      body: { benefitId: grantedByType.reveal_clue, gameId: TEST_PRACTICE_GAME_A, practiceSessionId },
    });
    assert.ok([410].includes(expiredBenefit.status));
    assert.equal(expiredSess.status, 201);
  });

  it('16. Fail-closed configuration outage, timeout, permission denial, and malformed settings across all endpoints', async () => {
    await allowlistPracticeGames();
    const { practiceSessionId, intentRes } = await createIntentWithSession('token-alice', 'hint');
    assert.equal(intentRes.status, 201);
    const ssvRes = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
        customData: intentRes.data.intentId,
        userId: 'alice_uid_123',
        transactionId: 'tx_failclosed_preseed',
      })}`
    );
    assert.equal(ssvRes.status, 200);
    const validBenefitId = ssvRes.data.benefitId;

    const { practiceSessionId: sess2, intentRes: intent2 } = await createIntentWithSession('token-bob', 'undo');
    assert.equal(intent2.status, 201);
    const validSsvQuery2 = buildSignedSsvQuery({
      customData: intent2.data.intentId,
      userId: 'bob_uid_456',
      transactionId: 'tx_failclosed_probe2',
    });

    const failureCases: Array<{ label: string; setup: () => void; cleanup: () => void }> = [
      {
        label: 'Firestore unavailable',
        setup: () => {
          db.configReadError = new Error('503 UNAVAILABLE: Firestore upstream disconnected');
        },
        cleanup: () => {
          db.configReadError = null;
        },
      },
      {
        label: 'Firestore timeout',
        setup: () => {
          db.configReadError = new Error('DEADLINE_EXCEEDED: Request timed out');
        },
        cleanup: () => {
          db.configReadError = null;
        },
      },
      {
        label: 'Permission error',
        setup: () => {
          db.configReadError = Object.assign(new Error('7 PERMISSION_DENIED: Missing permissions'), { code: 7 });
        },
        cleanup: () => {
          db.configReadError = null;
        },
      },
      {
        label: 'Malformed config (practice_boost: true)',
        setup: () => {
          db.seedRawDoc('king_play_settings', 'config', {
            ...DEFAULT_KING_PLAY_SETTINGS,
            enabledBenefits: { hint: true, undo: true, reveal_clue: true, practice_boost: true },
          });
        },
        cleanup: () => {},
      },
      {
        label: 'Malformed config (invalid boolean enabled)',
        setup: () => {
          db.seedRawDoc('king_play_settings', 'config', {
            enabled: 'true',
            killSwitchActive: false,
          });
        },
        cleanup: () => {},
      },
      {
        label: 'Malformed config (array doc)',
        setup: () => {
          db.seedRawDoc('king_play_settings', 'config', ['corrupted']);
        },
        cleanup: () => {},
      },
    ];

    for (const fc of failureCases) {
      fc.setup();
      try {
        const checks = await Promise.all([
          api('GET', '/api/king-play/config', { token: 'token-alice', headers: WRAPPER_HEADERS }),
          api('POST', '/api/king-play/practice/session', {
            token: 'token-alice',
            headers: WRAPPER_HEADERS,
            body: { gameId: TEST_PRACTICE_GAME_A },
          }),
          api('POST', '/api/king-play/ads/intent', {
            token: 'token-alice',
            headers: WRAPPER_HEADERS,
            body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId, benefitType: 'hint' },
          }),
          api('GET', `/api/king-play/ads/ssv-callback?${validSsvQuery2}`),
          api('POST', '/api/king-play/benefits/consume', {
            token: 'token-alice',
            body: { benefitId: validBenefitId, gameId: TEST_PRACTICE_GAME_A, practiceSessionId },
          }),
          api('GET', '/api/king-play/admin/settings', { token: 'token-admin' }),
          api('PATCH', '/api/king-play/admin/settings', { token: 'token-admin', body: { dailyLimitPerUser: 5 } }),
          api('POST', '/api/king-play/admin/kill-switch', { token: 'token-admin', body: { active: false } }),
          api('GET', '/api/king-play/admin/status', { token: 'token-admin' }),
        ]);

        for (const r of checks) {
          assert.equal(r.status, 503, `${fc.label}: expected 503, got ${r.status} (${JSON.stringify(r.data)})`);
          assert.equal(r.data.code, 'CONFIG_UNAVAILABLE', `${fc.label}: expected CONFIG_UNAVAILABLE`);
          assert.notEqual(r.data.enabled, true);
        }
      } finally {
        fc.cleanup();
      }
    }

    // Benefit and session 2 were NEVER settled/consumed during outages
    const bSnap = db.getCollectionSnapshot('king_play_benefits').find((d) => d.id === validBenefitId)?.data;
    assert.equal(bSnap?.status, 'active');
    assert.equal(bSnap?.remainingUses, 1);
    const i2Snap = db.getCollectionSnapshot('king_play_ad_intents').find((d) => d.id === intent2.data.intentId)?.data;
    assert.equal(i2Snap?.status, 'pending');
    assert.equal(typeof sess2, 'string');

    // Malformed config emits configuration_failure security alert
    const alerts = db.getCollectionSnapshot('king_play_security_alerts').map((a) => a.data);
    assert.ok(alerts.some((a) => a.eventType === 'configuration_failure'), 'Expected configuration_failure alert');
  });

  it('17. Granular per-benefit quotas, total daily benefits, max per session, UTC rollover, and SSV race settlement caps', async () => {
    await allowlistPracticeGames();
    const patchRes = await api('PATCH', '/api/king-play/admin/settings', {
      token: 'token-admin',
      body: {
        dailyLimitPerUser: 10,
        hintDailyLimit: 1,
        undoDailyLimit: 2,
        revealDailyLimit: 1,
        totalDailyBenefits: 2,
        maxBenefitsPerSession: 2,
        cooldownSeconds: 0,
        timezone: 'UTC',
      },
    });
    assert.equal(patchRes.status, 200);

    const sessRes = await createPracticeSession('token-alice', TEST_PRACTICE_GAME_A);
    assert.equal(sessRes.status, 201);
    const sessionId = sessRes.data.sessionId as string;

    // 1. Unverified ad intent does NOT consume quota
    const unverifiedIntent = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sessionId, benefitType: 'hint' },
    });
    assert.equal(unverifiedIntent.status, 201);
    const limitsAfterIntent = db.getCollectionSnapshot('king_play_user_limits');
    assert.equal(limitsAfterIntent.length, 1);
    assert.equal(limitsAfterIntent[0].data.verifiedCount, 0, 'Unverified intent must not increment verifiedCount');
    assert.equal(limitsAfterIntent[0].data.totalBenefitsCount, 0, 'Unverified intent must not increment totalBenefitsCount');
    assert.deepEqual(limitsAfterIntent[0].data.benefitCounts, { hint: 0, undo: 0, reveal_clue: 0 });
    const sessionAfterIntent = db.getCollectionSnapshot('king_play_practice_sessions').find((d) => d.id === sessionId)?.data;
    assert.equal(Number(sessionAfterIntent?.benefitsGrantedCount || 0), 0);

    // 2. Two concurrent pending hint intents created before SSV: only 1st fulfills since hintDailyLimit = 1
    const secondPendingHint = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sessionId, benefitType: 'hint' },
    });
    assert.equal(secondPendingHint.status, 201);

    const [ssvA, ssvB] = await Promise.all([
      api(
        'GET',
        `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
          customData: unverifiedIntent.data.intentId,
          userId: 'alice_uid_123',
          transactionId: 'tx_quota_race_hint_1',
        })}`
      ),
      api(
        'GET',
        `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
          customData: secondPendingHint.data.intentId,
          userId: 'alice_uid_123',
          transactionId: 'tx_quota_race_hint_2',
        })}`
      ),
    ]);
    const sortedStatuses = [ssvA.status, ssvB.status].sort((a, b) => a - b);
    assert.deepEqual(sortedStatuses, [200, 429]);
    const failedSsv = ssvA.status === 429 ? ssvA : ssvB;
    assert.equal(failedSsv.data.code, 'BENEFIT_DAILY_LIMIT_REACHED');

    // 3. Subsequent hint intent blocked 429 BENEFIT_DAILY_LIMIT_REACHED
    const blockedHintIntent = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sessionId, benefitType: 'hint' },
    });
    assert.equal(blockedHintIntent.status, 429);
    assert.equal(blockedHintIntent.data.code, 'BENEFIT_DAILY_LIMIT_REACHED');

    // 4. Undo fulfills (totalDailyBenefits now 2 / 2, session benefits now 2 / 2)
    const undoIntent = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sessionId, benefitType: 'undo' },
    });
    assert.equal(undoIntent.status, 201);
    const undoSsv = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
        customData: undoIntent.data.intentId,
        userId: 'alice_uid_123',
        transactionId: 'tx_quota_undo_1',
      })}`
    );
    assert.equal(undoSsv.status, 200);

    // 5. Reveal blocked by totalDailyBenefits = 2
    const blockedTotal = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sessionId, benefitType: 'reveal_clue' },
    });
    assert.equal(blockedTotal.status, 429);
    assert.equal(blockedTotal.data.code, 'TOTAL_DAILY_LIMIT_REACHED');

    // 6. Raise totalDailyBenefits=10 while keeping maxBenefitsPerSession=2 -> same session still blocked!
    await api('PATCH', '/api/king-play/admin/settings', {
      token: 'token-admin',
      body: { totalDailyBenefits: 10 },
    });
    const blockedSessionCap = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sessionId, benefitType: 'reveal_clue' },
    });
    assert.equal(blockedSessionCap.status, 429);
    assert.equal(blockedSessionCap.data.code, 'SESSION_BENEFIT_LIMIT_REACHED');

    // 7. UTC midnight rollover resets daily counters cleanly
    simulatedNow = new Date('2026-11-30T00:00:05.000Z');
    const newSessionAfterMidnight = await createPracticeSession('token-alice', TEST_PRACTICE_GAME_A);
    assert.equal(newSessionAfterMidnight.status, 201);
    const hintAfterMidnight = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: {
        gameId: TEST_PRACTICE_GAME_A,
        practiceSessionId: newSessionAfterMidnight.data.sessionId,
        benefitType: 'hint',
      },
    });
    assert.equal(hintAfterMidnight.status, 201);
  });

  it('18. Security alert pipeline: generation across all paths, concurrency dedup, flood throttle, and outage resilience', async () => {
    const localDb = new IsolatedSpyFirestore();
    const alertApp = express();
    const { authenticateTestToken, requireTestSuperAdmin, passLimiter } = makeTestAuthMiddleware();
    let failVerifierFetch = false;

    const alertHandle = registerKingPlayRoutes(
      alertApp,
      null,
      authenticateTestToken,
      requireTestSuperAdmin,
      passLimiter,
      {
        dbOverride: localDb as any,
        nowProvider: () => simulatedNow,
        verifierKeysFetcher: async () => {
          if (failVerifierFetch) throw new Error('ADMOB_UPSTREAM_503');
          return { keys: [{ keyId: VALID_KEY_ID, pem: publicPem1 }], cacheTtlMs: 3600_000 };
        },
        intentLimiterMaxRequests: 2,
        alertDedupWindowMs: 15 * 60_000,
        alertFloodWindowMs: 60_000,
        alertFloodMaxNewDocsPerWindow: 4,
        alertFloodMaxWritesPerWindow: 10,
      }
    );

    const alertServer = await new Promise<http.Server>((resolve) => {
      const s = alertApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    const alertBaseUrl = `http://127.0.0.1:${(alertServer.address() as { port: number }).port}`;

    try {
      await api(
        'PATCH',
        '/api/king-play/admin/settings',
        { token: 'token-admin', body: { allowedPracticeGameIds: [TEST_PRACTICE_GAME_A] } },
        alertBaseUrl
      );

      // 1. Concurrent invalid SSV signatures dedup to ONE doc with incremented occurrenceCount
      const badQuery = `${buildSignedSsvQuery({
        customData: 'kpi_123456',
        userId: 'alice_uid_123',
        transactionId: 'tx_bad_sig_01',
      }).replace(/&signature=[^&]+/, '&signature=AAAA')}`;
      await Promise.all([
        api('GET', `/api/king-play/ads/ssv-callback?${badQuery}`, {}, alertBaseUrl),
        api('GET', `/api/king-play/ads/ssv-callback?${badQuery}`, {}, alertBaseUrl),
        api('GET', `/api/king-play/ads/ssv-callback?${badQuery}`, {}, alertBaseUrl),
      ]);

      // 2. SSV replay alert (returns 200 granted: false AND records ssv_replay_attempt)
      const sess = await api(
        'POST',
        '/api/king-play/practice/session',
        { token: 'token-alice', headers: WRAPPER_HEADERS, body: { gameId: TEST_PRACTICE_GAME_A } },
        alertBaseUrl
      );
      const intentRes = await api(
        'POST',
        '/api/king-play/ads/intent',
        {
          token: 'token-alice',
          headers: WRAPPER_HEADERS,
          body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sess.data.sessionId, benefitType: 'hint' },
        },
        alertBaseUrl
      );
      const ssvQ = buildSignedSsvQuery({
        customData: intentRes.data.intentId,
        userId: 'alice_uid_123',
        transactionId: 'tx_replay_alert_01',
      });
      await api('GET', `/api/king-play/ads/ssv-callback?${ssvQ}`, {}, alertBaseUrl);
      const replayRes = await api('GET', `/api/king-play/ads/ssv-callback?${ssvQ}`, {}, alertBaseUrl);
      assert.equal(replayRes.status, 200);
      assert.equal(replayRes.data.granted, false);

      // 3. Rate burst alert (intentLimiterMaxRequests = 2 -> 3rd call hits 429)
      await api(
        'POST',
        '/api/king-play/ads/intent',
        { token: 'token-alice', headers: WRAPPER_HEADERS, body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sess.data.sessionId, benefitType: 'hint' } },
        alertBaseUrl
      );
      const burstRes = await api(
        'POST',
        '/api/king-play/ads/intent',
        { token: 'token-alice', headers: WRAPPER_HEADERS, body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sess.data.sessionId, benefitType: 'hint' } },
        alertBaseUrl
      );
      assert.equal(burstRes.status, 429);

      // 4. Unauthorized admin access alert
      const unauthAdmin = await api('GET', '/api/king-play/admin/settings', { token: 'token-alice' }, alertBaseUrl);
      assert.equal(unauthAdmin.status, 403);

      // 5. Flood throttle caps new docs at alertFloodMaxNewDocsPerWindow (= 4) within window!
      const alertsAfter4 = localDb.getCollectionSnapshot('king_play_security_alerts').map((a) => a.data);
      assert.ok(alertsAfter4.length <= 4, `Expected flood throttle <= 4 alert docs, got ${alertsAfter4.length}`);
      const sigAlert = alertsAfter4.find((a) => a.eventType === 'ssv_invalid_signature');
      assert.ok(sigAlert, 'Expected deduplicated ssv_invalid_signature alert');
      assert.equal(sigAlert.occurrenceCount, 3);
      assert.ok(alertsAfter4.some((a) => a.eventType === 'ssv_replay_attempt'));
      assert.ok(alertsAfter4.some((a) => a.eventType === 'abnormal_request_burst'));
      assert.ok(alertsAfter4.some((a) => a.eventType === 'unauthorized_admin_access'));

      // 6. Advance flood window and test emergency stop + AdMob key failure alerts + alert write failure safety
      simulatedNow = new Date(simulatedNow.getTime() + 120_000);
      alertHandle.resetRateLimiters();
      await api(
        'POST',
        '/api/king-play/admin/kill-switch',
        { token: 'token-admin', body: { active: true, reason: 'Alert check' } },
        alertBaseUrl
      );
      failVerifierFetch = true;
      const keyFailRes = await api('POST', '/api/king-play/admin/refresh-keys', { token: 'token-admin' }, alertBaseUrl);
      assert.equal(keyFailRes.status, 500);

      const alertsPhase2 = localDb.getCollectionSnapshot('king_play_security_alerts').map((a) => a.data);
      assert.ok(alertsPhase2.some((a) => a.eventType === 'emergency_stop_activated'));
      assert.ok(alertsPhase2.some((a) => a.eventType === 'admob_verifier_key_error'));

      // 7. Alert persistence failure does not crash request flow
      localDb.failAlertWrites = true;
      const safeOnAlertErr = await api('GET', '/api/king-play/admin/settings', { token: 'token-alice' }, alertBaseUrl);
      assert.equal(safeOnAlertErr.status, 403);
    } finally {
      await new Promise<void>((resolve) => alertServer.close(() => resolve()));
    }
  });

  it('19. GET /api/king-play/config keeps newly granted active benefits visible when user has >25 lifetime consumed/expired benefits', async () => {
    await allowlistPracticeGames();
    await api('PATCH', '/api/king-play/admin/settings', {
      token: 'token-admin',
      body: { cooldownSeconds: 0 },
    });

    // Seed 30 lifetime consumed/expired benefits for Alice across timestamps
    const baseMs = simulatedNow.getTime() - 3 * 24 * 60 * 60 * 1000;
    for (let i = 0; i < 30; i++) {
      const id = `kpb_old_${String(i).padStart(2, '0')}`;
      const ts = new Date(baseMs + i * 60_000).toISOString();
      db.seedRawDoc('king_play_benefits', id, {
        id,
        uid: 'alice_uid_123',
        gameId: TEST_PRACTICE_GAME_A,
        practiceSessionId: 'kps_old_session',
        benefitType: 'hint',
        remainingUses: i % 2 === 0 ? 0 : 1,
        status: i % 2 === 0 ? 'consumed' : 'expired',
        monetaryValue: 0,
        createdAt: ts,
        expiresAt: i % 2 === 0 ? new Date(simulatedNow.getTime() + 3600_000).toISOString() : ts,
      });
    }

    // Grant 2 brand-new active benefits after those 30 old lifetime docs
    const grantedIds: string[] = [];
    for (const [idx, bType] of (['hint', 'undo'] as const).entries()) {
      const { intentRes } = await createIntentWithSession('token-alice', bType, TEST_PRACTICE_GAME_A);
      assert.equal(intentRes.status, 201);
      const ssvRes = await api(
        'GET',
        `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
          customData: intentRes.data.intentId,
          userId: 'alice_uid_123',
          transactionId: `tx_visible_30_${idx}`,
        })}`
      );
      assert.equal(ssvRes.status, 200);
      grantedIds.push(ssvRes.data.benefitId);
    }

    const cfg = await api('GET', '/api/king-play/config', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
    });
    assert.equal(cfg.status, 200);
    assert.equal(cfg.data.activeBenefits.length, 2);
    for (const id of grantedIds) {
      assert.ok(cfg.data.activeBenefits.some((b: any) => b.id === id), `Expected new active benefit ${id} to be returned`);
    }
    assert.ok(cfg.data.activeBenefits.every((b: any) => !String(b.id).startsWith('kpb_old_')));
  });

  it('20. Multi-instance shared rate limits & alert flood protection across 2 backend replicas sharing Firestore', async () => {
    const sharedDb = new IsolatedSpyFirestore();
    const { authenticateTestToken, requireTestSuperAdmin, passLimiter } = makeTestAuthMiddleware();
    const sharedOpts = {
      dbOverride: sharedDb as any,
      nowProvider: () => simulatedNow,
      verifierKeysFetcher: async () => ({
        keys: [{ keyId: VALID_KEY_ID, pem: publicPem1 }],
        cacheTtlMs: 3600_000,
      }),
      intentLimiterMaxRequests: 4,
      ssvLimiterMaxRequests: 3,
      generalLimiterMaxRequests: 5,
      alertFloodMaxNewDocsPerWindow: 2,
      alertFloodMaxWritesPerWindow: 3,
      alertFloodWindowMs: 60_000,
    };

    const appA = express();
    const appB = express();
    registerKingPlayRoutes(appA, null, authenticateTestToken, requireTestSuperAdmin, passLimiter, sharedOpts);
    registerKingPlayRoutes(appB, null, authenticateTestToken, requireTestSuperAdmin, passLimiter, sharedOpts);

    const serverA = await new Promise<http.Server>((resolve) => {
      const s = appA.listen(0, '127.0.0.1', () => resolve(s));
    });
    const serverB = await new Promise<http.Server>((resolve) => {
      const s = appB.listen(0, '127.0.0.1', () => resolve(s));
    });
    const urlA = `http://127.0.0.1:${(serverA.address() as { port: number }).port}`;
    const urlB = `http://127.0.0.1:${(serverB.address() as { port: number }).port}`;

    try {
      await api(
        'PATCH',
        '/api/king-play/admin/settings',
        {
          token: 'token-admin',
          body: { allowedPracticeGameIds: [TEST_PRACTICE_GAME_A], cooldownSeconds: 0 },
        },
        urlA
      );

      // Part A: General limiter (max 5 total across Instance A & Instance B)
      const genStatuses: number[] = [];
      for (let i = 0; i < 6; i++) {
        const target = i % 2 === 0 ? urlA : urlB;
        const r = await api('GET', '/api/king-play/config', { token: 'token-alice', headers: WRAPPER_HEADERS }, target);
        genStatuses.push(r.status);
      }
      assert.deepEqual(genStatuses, [200, 200, 200, 200, 200, 429]);

      // Part B: Intent limiter (max 4 globally across Instance A & Instance B for Bob)
      const sessBob = await api(
        'POST',
        '/api/king-play/practice/session',
        { token: 'token-bob', headers: WRAPPER_HEADERS, body: { gameId: TEST_PRACTICE_GAME_A } },
        urlA
      );
      const intentStatuses: number[] = [];
      for (let i = 0; i < 5; i++) {
        const target = i % 2 === 0 ? urlA : urlB;
        const r = await api(
          'POST',
          '/api/king-play/ads/intent',
          {
            token: 'token-bob',
            headers: WRAPPER_HEADERS,
            body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sessBob.data.sessionId, benefitType: 'hint' },
          },
          target
        );
        intentStatuses.push(r.status);
      }
      assert.deepEqual(intentStatuses, [201, 201, 201, 201, 429]);

      // Part C: SSV callback limiter (max 3 globally across Instance A & Instance B from 127.0.0.1)
      const ssvStatuses: number[] = [];
      for (let i = 0; i < 4; i++) {
        const target = i % 2 === 0 ? urlA : urlB;
        const r = await api('GET', '/api/king-play/ads/ssv-callback?bad=1', {}, target);
        ssvStatuses.push(r.status);
      }
      assert.deepEqual(ssvStatuses, [400, 400, 400, 429]);

      // Verify shared king_play_rate_limits persisted docs
      assert.ok(sharedDb.getCollectionSnapshot('king_play_rate_limits').length > 0);

      // Part D: Shared alert flood cap across replicas (max 2 new alert docs across A & B in same flood window)
      // Trigger alerts in a fresh flood window so prior bursts do not pollute this check
      simulatedNow = new Date(simulatedNow.getTime() + 120_000);
      await api('GET', '/api/king-play/admin/settings', { token: 'token-alice' }, urlA); // doc #1 (unauthorized_admin_access alice)
      await api('GET', '/api/king-play/admin/settings', { token: 'token-bob' }, urlB); // doc #2 (unauthorized_admin_access bob)
      await api('POST', '/api/king-play/admin/kill-switch', { token: 'token-admin', body: { active: true, reason: 'Cross replica' } }, urlA); // doc #3 would exceed global maxNewDocs=2!

      const postFloodAlerts = sharedDb.getCollectionSnapshot('king_play_security_alerts');
      const recentWindowAlerts = postFloodAlerts.filter(
        (a) => a.data.createdAt === simulatedNow.toISOString()
      );
      assert.equal(recentWindowAlerts.length, 2, 'Shared alert flood cap must hold globally across Instance A and Instance B');
    } finally {
      await Promise.all([
        new Promise<void>((resolve) => serverA.close(() => resolve())),
        new Promise<void>((resolve) => serverB.close(() => resolve())),
      ]);
    }
  });

  it('21. CRITICAL alert flood protection, concurrent transaction dedup, L1 window epoch alignment, and outage safety across replicas', async () => {
    const sharedDb = new IsolatedSpyFirestore();
    const { authenticateTestToken, requireTestSuperAdmin, passLimiter } = makeTestAuthMiddleware();
    let localNow = new Date('2026-11-30T10:30:50.000Z'); // 10s before exact 60s epoch boundary 10:31:00.000Z
    let failVerifier = false;

    const replicaOpts = {
      dbOverride: sharedDb as any,
      nowProvider: () => localNow,
      verifierKeysFetcher: async () => {
        if (failVerifier) throw new Error('ADMOB_KEYS_DOWN');
        return { keys: [{ keyId: VALID_KEY_ID, pem: publicPem1 }], cacheTtlMs: 3600_000 };
      },
      ssvLimiterMaxRequests: 200,
      generalLimiterMaxRequests: 200,
      alertFloodWindowMs: 60_000,
      alertFloodMaxNewDocsPerWindow: 4,
      alertFloodMaxWritesPerWindow: 6,
      criticalAlertFloodMaxNewDocsPerWindow: 4,
      criticalAlertFloodMaxWritesPerWindow: 6,
    };

    const appA = express();
    const appB = express();
    registerKingPlayRoutes(appA, null, authenticateTestToken, requireTestSuperAdmin, passLimiter, replicaOpts);
    registerKingPlayRoutes(appB, null, authenticateTestToken, requireTestSuperAdmin, passLimiter, replicaOpts);

    const sA = await new Promise<http.Server>((resolve) => {
      const s = appA.listen(0, '127.0.0.1', () => resolve(s));
    });
    const sB = await new Promise<http.Server>((resolve) => {
      const s = appB.listen(0, '127.0.0.1', () => resolve(s));
    });
    const urlA = `http://127.0.0.1:${(sA.address() as { port: number }).port}`;
    const urlB = `http://127.0.0.1:${(sB.address() as { port: number }).port}`;

    try {
      // 1. Exhaust WARNING/normal alert quota via unauthenticated SSV unknown key_id probes across A & B
      const baseSigned = buildSignedSsvQuery({
        customData: 'kpi_probe',
        userId: 'alice_uid_123',
        transactionId: 'tx_flood_probe',
      });
      await Promise.all(
        Array.from({ length: 12 }, (_, idx) => {
          const target = idx % 2 === 0 ? urlA : urlB;
          const probeQ = baseSigned.replace(/key_id=\d+/, `key_id=${99000 + idx}`);
          return api('GET', `/api/king-play/ads/ssv-callback?${probeQ}`, {}, target);
        })
      );

      const alertsAfterNormalFlood = sharedDb.getCollectionSnapshot('king_play_security_alerts').map((d) => d.data);
      const warningCount = alertsAfterNormalFlood.filter((a) => a.severity === 'WARNING').length;
      assert.equal(warningCount, 4, 'Normal WARNING flood must still be strictly bounded at maxNewDocs=4');

      // 2. While normal quota is exhausted, genuine CRITICAL alerts MUST remain persistable concurrently across replicas!
      failVerifier = true;
      const [ksRes, refreshFailRes] = await Promise.all([
        api('POST', '/api/king-play/admin/kill-switch', { token: 'token-admin', body: { active: true, reason: 'Real emergency under flood' } }, urlA),
        api('POST', '/api/king-play/admin/refresh-keys', { token: 'token-admin' }, urlB),
      ]);
      assert.equal(ksRes.status, 200);
      assert.equal(refreshFailRes.status, 500);

      const alertsWithCritical = sharedDb.getCollectionSnapshot('king_play_security_alerts').map((d) => d.data);
      assert.ok(alertsWithCritical.some((a) => a.eventType === 'emergency_stop_activated' && a.severity === 'CRITICAL'));
      assert.ok(alertsWithCritical.some((a) => a.eventType === 'admob_verifier_key_error' && a.severity === 'CRITICAL'));

      // 3. Cross-instance CRITICAL deduplication + bounded CRITICAL quota (no unlimited writes/docs)
      await Promise.all([
        api('GET', '/api/king-play/admin/settings', { token: 'token-alice' }, urlA),
        api('GET', '/api/king-play/admin/settings', { token: 'token-alice' }, urlB),
        api('GET', '/api/king-play/admin/settings', { token: 'token-bob' }, urlA),
      ]);
      // 5th distinct CRITICAL doc beyond criticalMaxNewDocs=4 -> must be throttled cleanly
      await api('GET', '/api/king-play/admin/settings', { token: 'token-unverified-admin' }, urlB);
      const allCrits = sharedDb
        .getCollectionSnapshot('king_play_security_alerts')
        .map((d) => d.data)
        .filter((a) => a.severity === 'CRITICAL');
      assert.equal(allCrits.length, 4, 'CRITICAL alert docs must remain bounded at criticalMaxNewDocs=4');
      const aliceUnauth = allCrits.find((a) => a.dedupKey === 'unauth_admin:super_admin:403:alice_uid_123');
      assert.ok(aliceUnauth && aliceUnauth.occurrenceCount >= 2, 'Cross-replica CRITICAL alerts must deduplicate cleanly');

      // 4. L1 window alignment: 1ms before boundary stays throttled; exact boundary 10:31:00.000Z resets BOTH replicas identically
      localNow = new Date('2026-11-30T10:30:59.999Z');
      const preBoundaryQ = baseSigned.replace(/key_id=\d+/, 'key_id=88001');
      await api('GET', `/api/king-play/ads/ssv-callback?${preBoundaryQ}`, {}, urlA);
      await api('GET', `/api/king-play/ads/ssv-callback?${preBoundaryQ}`, {}, urlB);
      assert.equal(
        sharedDb.getCollectionSnapshot('king_play_security_alerts').some((d) => d.data.dedupKey === 'ssv_unknown_key:88001'),
        false,
        'Immediately before epoch boundary (10:30:59.999Z), saturated bucket must remain throttled'
      );

      // Advance to exact epoch boundary (only 10s after 10:30:50, NOT +60s from first event!)
      localNow = new Date('2026-11-30T10:31:00.000Z');
      const atBoundaryQA = baseSigned.replace(/key_id=\d+/, 'key_id=88002');
      const atBoundaryQB = baseSigned.replace(/key_id=\d+/, 'key_id=88003');
      await api('GET', `/api/king-play/ads/ssv-callback?${atBoundaryQA}`, {}, urlA);
      await api('GET', `/api/king-play/ads/ssv-callback?${atBoundaryQB}`, {}, urlB);
      const alertsAtBoundary = sharedDb.getCollectionSnapshot('king_play_security_alerts').map((d) => d.data);
      assert.ok(alertsAtBoundary.some((a) => a.dedupKey === 'ssv_unknown_key:88002'), 'Replica A must reset L1 cleanly at epoch boundary');
      assert.ok(alertsAtBoundary.some((a) => a.dedupKey === 'ssv_unknown_key:88003'), 'Replica B must reset L1 cleanly at epoch boundary');

      // 5. Firestore outage safety: L1 continues capping failed alert write attempts per aligned bucket (no retry storms)
      localNow = new Date('2026-11-30T10:32:00.000Z');
      sharedDb.failAlertWrites = true;
      const beforeOutageAlertColGets = sharedDb.touchedReadCollections.size;
      assert.ok(beforeOutageAlertColGets >= 0);
      for (let i = 0; i < 12; i++) {
        const q = baseSigned.replace(/key_id=\d+/, `key_id=${77000 + i}`);
        const res = await api('GET', `/api/king-play/ads/ssv-callback?${q}`, {}, urlA);
        assert.equal(res.status, 403);
      }
      // After L1 outage cap hits maxNewDocs=4, verify bucket advances and allows next window safely when Firestore recovers
      sharedDb.failAlertWrites = false;
      localNow = new Date('2026-11-30T10:33:00.000Z');
      const recoveryQ = baseSigned.replace(/key_id=\d+/, 'key_id=77999');
      await api('GET', `/api/king-play/ads/ssv-callback?${recoveryQ}`, {}, urlA);
      assert.ok(
        sharedDb.getCollectionSnapshot('king_play_security_alerts').some((d) => d.data.dedupKey === 'ssv_unknown_key:77999')
      );
    } finally {
      await Promise.all([
        new Promise<void>((resolve) => sA.close(() => resolve())),
        new Promise<void>((resolve) => sB.close(() => resolve())),
      ]);
    }
  });

  it('22. Allowlist game ID casing: canonical normalization across settings, requests, sessions, and boundary checks', async () => {
    const mixedCatalogId = 'AbCdEfGh1234567890Xy';
    const canonicalCatalogId = 'abcdefgh1234567890xy';

    // Direct helper checks: invalid IDs, forbidden KING SHOP games (all casings), unauthorized games
    assert.equal(sanitizeSafeGameId(`  ${mixedCatalogId}  `), canonicalCatalogId);
    assert.equal(sanitizeSafeGameId('invalid game!'), '');

    const storedMixed = validateStoredKingPlaySettings({
      enabled: true,
      killSwitchActive: false,
      allowedPracticeGameIds: [mixedCatalogId, '  Chess-Master  '],
    });
    assert.deepEqual(storedMixed.allowedPracticeGameIds, [canonicalCatalogId, 'chess-master']);
    assert.equal(isPracticeGameAllowed(mixedCatalogId, storedMixed).ok, true);
    assert.equal(isPracticeGameAllowed('ABCDEFGH1234567890XY', storedMixed).ok, true);
    assert.equal(isPracticeGameAllowed('SPIN', storedMixed).ok, false);
    assert.equal((isPracticeGameAllowed('SPIN', storedMixed) as any).code, 'COIN_GAME_FORBIDDEN');
    assert.equal((isPracticeGameAllowed('Unlisted-Game', storedMixed) as any).code, 'GAME_NOT_ALLOWLISTED');
    assert.equal((isPracticeGameAllowed('bad id!', storedMixed) as any).code, 'INVALID_GAME_ID');

    // Full HTTP flow: Admin PATCH mixed-case catalog ID -> persists canonical lowercase
    const patchRes = await api('PATCH', '/api/king-play/admin/settings', {
      token: 'token-admin',
      body: {
        allowedPracticeGameIds: [mixedCatalogId, '  CHESS-MASTER  ', canonicalCatalogId],
        cooldownSeconds: 0,
      },
    });
    assert.equal(patchRes.status, 200);
    assert.deepEqual(patchRes.data.settings.allowedPracticeGameIds, [canonicalCatalogId, 'chess-master']);

    // Forbidden coin games in mixed case must still return 403 COIN_GAME_FORBIDDEN
    for (const badCoin of ['SPIN', 'Quiz', 'PuZzLe', 'MEMORY', 'Scratch']) {
      const badPatch = await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { allowedPracticeGameIds: [badCoin] },
      });
      assert.equal(badPatch.status, 403);
      assert.equal(badPatch.data.code, 'COIN_GAME_FORBIDDEN');
    }

    // Practice session + Ad intent + SSV callback + Consume benefit work seamlessly with mixed-case catalog ID
    const sess = await api('POST', '/api/king-play/practice/session', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: mixedCatalogId },
    });
    assert.equal(sess.status, 201);
    assert.equal(sess.data.gameId, canonicalCatalogId);

    const intent = await api('POST', '/api/king-play/ads/intent', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: {
        gameId: 'ABCDEFGH1234567890XY',
        practiceSessionId: sess.data.sessionId,
        benefitType: 'hint',
      },
    });
    assert.equal(intent.status, 201);

    const ssvRes = await api(
      'GET',
      `/api/king-play/ads/ssv-callback?${buildSignedSsvQuery({
        customData: intent.data.intentId,
        userId: 'alice_uid_123',
        transactionId: 'tx_mixed_case_01',
      })}`
    );
    assert.equal(ssvRes.status, 200);
    assert.equal(ssvRes.data.granted, true);

    const consumeRes = await api('POST', '/api/king-play/benefits/consume', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: {
        benefitId: ssvRes.data.benefitId,
        gameId: mixedCatalogId,
        practiceSessionId: sess.data.sessionId,
      },
    });
    assert.equal(consumeRes.status, 200);
    assert.equal(consumeRes.data.ok, true);
    assert.equal(consumeRes.data.remainingUses, 0);
    assert.equal(consumeRes.data.gameId, canonicalCatalogId);

    // Unlisted game remains strictly blocked
    const unlistedRes = await api('POST', '/api/king-play/practice/session', {
      token: 'token-alice',
      headers: WRAPPER_HEADERS,
      body: { gameId: 'Not-Allowlisted-Game' },
    });
    assert.equal(unlistedRes.status, 403);
    assert.equal(unlistedRes.data.code, 'GAME_NOT_ALLOWLISTED');
  });

  it('23. Server-side alert severity enforcement, independent normal/critical concurrent floods, cross-replica doc saturation, and outage cooldown', async () => {
    // 1. Server-side severity map cannot be escalated by untrusted event types
    assert.equal(resolveServerAlertSeverity('emergency_stop_activated'), 'CRITICAL');
    assert.equal(resolveServerAlertSeverity('admob_verifier_key_error'), 'CRITICAL');
    assert.equal(resolveServerAlertSeverity('configuration_failure'), 'CRITICAL');
    assert.equal(resolveServerAlertSeverity('ssv_binding_mismatch'), 'CRITICAL');
    assert.equal(resolveServerAlertSeverity('ssv_ad_unit_mismatch'), 'CRITICAL');
    assert.equal(resolveServerAlertSeverity('ssv_invalid_signature'), 'WARNING');
    assert.equal(resolveServerAlertSeverity('unauthorized_admin_access'), 'CRITICAL');

    assert.equal(resolveServerAlertSeverity('ssv_malformed_callback'), 'WARNING');
    assert.equal(resolveServerAlertSeverity('ssv_unknown_key'), 'WARNING');
    assert.equal(resolveServerAlertSeverity('ssv_replay_attempt'), 'WARNING');
    assert.equal(resolveServerAlertSeverity('ssv_rate_limit_exceeded'), 'WARNING');
    assert.equal(resolveServerAlertSeverity('abnormal_request_burst'), 'WARNING');
    assert.equal(resolveServerAlertSeverity('quota_abuse'), 'WARNING');
    assert.equal(resolveServerAlertSeverity('unauthenticated_admin_access'), 'WARNING');
    assert.equal(resolveServerAlertSeverity('spoofed_critical_event'), 'WARNING');
    assert.equal(resolveServerAlertSeverity(''), 'WARNING');

    assert.equal(resolveAlertQuotaPool('ssv_invalid_signature'), 'public_ssv');
    assert.equal(resolveAlertQuotaPool('emergency_stop_activated'), 'critical');
    assert.equal(resolveAlertQuotaPool('admob_verifier_key_error'), 'critical');
    assert.equal(resolveAlertQuotaPool('configuration_failure'), 'critical');
    assert.equal(resolveAlertQuotaPool('ssv_binding_mismatch'), 'critical');
    assert.equal(resolveAlertQuotaPool('ssv_ad_unit_mismatch'), 'critical');
    assert.equal(resolveAlertQuotaPool('unauthorized_admin_access'), 'critical');
    assert.equal(resolveAlertQuotaPool('ssv_malformed_callback'), 'normal');
    assert.equal(resolveAlertQuotaPool('unauthenticated_admin_access'), 'normal');
    assert.equal(resolveAlertQuotaPool('spoofed_critical_event'), 'normal');

    const sharedDb = new IsolatedSpyFirestore();
    let localNow = new Date('2026-11-30T11:00:00.000Z');
    let failVerifier = false;

    const authWith401 = (req: Request, res: Response, next: NextFunction) => {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const user = TEST_USERS[token];
      if (!user) {
        return res.status(401).json({ error: { message: 'Missing token' } });
      }
      (req as any).user = user;
      next();
    };
    const superGuard = (req: Request, res: Response, next: NextFunction) => {
      const u = (req as any).user as KingPlayVerifiedUser | undefined;
      if (!u || !u.emailVerified || u.email !== SUPER_ADMIN_EMAIL) {
        return res.status(403).json({ error: { message: 'Forbidden' } });
      }
      next();
    };
    const passLimiter = (_req: Request, _res: Response, next: NextFunction) => next();

    const replicaOpts = {
      dbOverride: sharedDb as any,
      nowProvider: () => localNow,
      verifierKeysFetcher: async () => {
        if (failVerifier) throw new Error('ADMOB_DOWN');
        return { keys: [{ keyId: VALID_KEY_ID, pem: publicPem1 }], cacheTtlMs: 3600_000 };
      },
      ssvLimiterMaxRequests: 2,
      generalLimiterMaxRequests: 500,
      alertFloodWindowMs: 60_000,
      alertFloodMaxNewDocsPerWindow: 2,
      alertFloodMaxWritesPerWindow: 5,
      criticalAlertFloodMaxNewDocsPerWindow: 3,
      criticalAlertFloodMaxWritesPerWindow: 4,
    };

    const appA = express();
    const appB = express();
    registerKingPlayRoutes(appA, null, authWith401, superGuard, passLimiter, replicaOpts);
    registerKingPlayRoutes(appB, null, authWith401, superGuard, passLimiter, replicaOpts);

    const sA = await new Promise<http.Server>((resolve) => {
      const s = appA.listen(0, '127.0.0.1', () => resolve(s));
    });
    const sB = await new Promise<http.Server>((resolve) => {
      const s = appB.listen(0, '127.0.0.1', () => resolve(s));
    });
    const urlA = `http://127.0.0.1:${(sA.address() as { port: number }).port}`;
    const urlB = `http://127.0.0.1:${(sB.address() as { port: number }).port}`;

    try {
      // 2. Unauthenticated 401 admin probes, malformed SSV callbacks, and SSV rate-limit bursts must stay WARNING and NOT consume CRITICAL quota
      await api('GET', '/api/king-play/admin/settings', {}, urlA); // unauthenticated_admin_access (WARNING #1)
      await api('GET', '/api/king-play/ads/ssv-callback?bad=1', {}, urlA); // ssv_malformed_callback (WARNING #2)
      // Cross-replica saturation: Replica A already filled normal maxNewDocs=2; Replica B gets 1 shared rejection then saturates L1 without tx storm
      const txBeforeCrossReplicaFlood = sharedDb.alertTxAttempts;
      for (let i = 0; i < 6; i++) {
        await api('GET', `/api/king-play/ads/ssv-callback?bad=probe_${i}&user_id=u${i}`, {}, urlB);
      }
      const txUsedByCrossReplicaFlood = sharedDb.alertTxAttempts - txBeforeCrossReplicaFlood;
      assert.ok(
        txUsedByCrossReplicaFlood <= 2,
        `Cross-replica normal doc-flood must saturate L1 cleanly without transaction storm (got ${txUsedByCrossReplicaFlood})`
      );

      // Even after unauthenticated normal/SSV probes and SSV rate limiter hits (429), CRITICAL quota remains intact
      await Promise.all([
        api('POST', '/api/king-play/admin/kill-switch', { token: 'token-admin', body: { active: true } }, urlA),
        api('GET', '/api/king-play/admin/settings', { token: 'token-alice' }, urlA),
        api('GET', '/api/king-play/admin/settings', { token: 'token-bob' }, urlB),
        api('GET', '/api/king-play/admin/settings', { token: 'token-unverified-admin' }, urlB),
      ]);

      const window1Alerts = sharedDb.getCollectionSnapshot('king_play_security_alerts').map((d) => d.data);
      const normalW1 = window1Alerts.filter((a) => a.severity === 'WARNING');
      const critW1 = window1Alerts.filter((a) => a.severity === 'CRITICAL');
      assert.equal(normalW1.length, 2, 'Normal WARNING alerts capped independently at 2');
      assert.equal(critW1.length, 3, 'CRITICAL alerts capped independently at criticalAlertFloodMaxNewDocsPerWindow=3');
      assert.ok(normalW1.some((a) => a.eventType === 'unauthenticated_admin_access'));
      assert.ok(normalW1.some((a) => a.eventType === 'ssv_malformed_callback'));

      // 3. Firestore outage safety: both distinct dedupKeys and repeated identical dedupKey must remain strictly bounded
      localNow = new Date('2026-11-30T11:02:00.000Z');
      sharedDb.failAlertWrites = true;
      const txBeforeOutage = sharedDb.alertTxAttempts;
      for (let i = 0; i < 10; i++) {
        await api('GET', '/api/king-play/admin/settings', { token: 'token-alice' }, urlA);
      }
      const txDuringSameKeyOutage = sharedDb.alertTxAttempts - txBeforeOutage;
      assert.ok(
        txDuringSameKeyOutage <= 3,
        `Repeated identical dedupKey during Firestore outage must trip L1 cooldown after <=3 failures (got ${txDuringSameKeyOutage})`
      );

      const txBeforeDistinctOutage = sharedDb.alertTxAttempts;
      for (let i = 0; i < 8; i++) {
        await api('GET', `/api/king-play/admin/settings`, { token: i % 2 === 0 ? 'token-bob' : 'token-unverified-admin' }, urlB);
      }
      const txDuringDistinctOutage = sharedDb.alertTxAttempts - txBeforeDistinctOutage;
      assert.ok(
        txDuringDistinctOutage <= 3,
        `Distinct dedupKeys during Firestore outage on Replica B must remain strictly bounded <=3 (got ${txDuringDistinctOutage})`
      );
    } finally {
      await Promise.all([
        new Promise<void>((resolve) => sA.close(() => resolve())),
        new Promise<void>((resolve) => sB.close(() => resolve())),
      ]);
    }
  });

  it('24. Phase 3B.14: public_ssv forged-signature flood isolation from CRITICAL/normal pools, outage separation, and rate-limit TTL expireAt', async () => {
    const sharedDb = new IsolatedSpyFirestore();
    let localNow = new Date('2026-11-30T12:00:00.000Z');
    let failVerifierFetch = false;

    const { authenticateTestToken, requireTestSuperAdmin, passLimiter } = makeTestAuthMiddleware();
    const replicaOpts = {
      dbOverride: sharedDb as any,
      nowProvider: () => localNow,
      verifierKeysFetcher: async () => {
        if (failVerifierFetch) throw new Error('ADMOB_KEYS_DOWN');
        return {
          keys: [
            { keyId: VALID_KEY_ID, pem: publicPem1 },
            { keyId: ROTATED_KEY_ID, pem: publicPem2 },
          ],
          cacheTtlMs: 3600_000,
        };
      },
      ssvLimiterMaxRequests: 200,
      generalLimiterMaxRequests: 200,
      intentLimiterMaxRequests: 2,
      alertFloodWindowMs: 60_000,
      alertFloodMaxNewDocsPerWindow: 2,
      alertFloodMaxWritesPerWindow: 4,
      criticalAlertFloodMaxNewDocsPerWindow: 4,
      criticalAlertFloodMaxWritesPerWindow: 6,
      publicSsvAlertFloodMaxNewDocsPerWindow: 2,
      publicSsvAlertFloodMaxWritesPerWindow: 3,
    };

    const appA = express();
    const appB = express();
    registerKingPlayRoutes(appA, null, authenticateTestToken, requireTestSuperAdmin, passLimiter, replicaOpts);
    registerKingPlayRoutes(appB, null, authenticateTestToken, requireTestSuperAdmin, passLimiter, replicaOpts);

    const sA = await new Promise<http.Server>((resolve) => {
      const s = appA.listen(0, '127.0.0.1', () => resolve(s));
    });
    const sB = await new Promise<http.Server>((resolve) => {
      const s = appB.listen(0, '127.0.0.1', () => resolve(s));
    });
    const urlA = `http://127.0.0.1:${(sA.address() as { port: number }).port}`;
    const urlB = `http://127.0.0.1:${(sB.address() as { port: number }).port}`;

    try {
      // 1. Blast forged-signature SSV requests across two replicas & multiple active key IDs
      const txBeforePubFlood = sharedDb.alertTxAttempts;
      const keyIds = [VALID_KEY_ID, ROTATED_KEY_ID];
      const forgedPromises: Array<Promise<{ status: number; data: any }>> = [];
      for (let i = 0; i < 8; i++) {
        const q = buildSignedSsvQuery({
          customData: `kpi_forged_${i}`,
          userId: `attacker_uid_${i}`,
          transactionId: `tx_forged_${i}`,
          keyId: keyIds[i % keyIds.length],
        }).replace(/&signature=[^&]+/, '&signature=AAAA_FORGED');
        forgedPromises.push(api('GET', `/api/king-play/ads/ssv-callback?${q}`, {}, i % 2 === 0 ? urlA : urlB));
      }
      const forgedResults = await Promise.all(forgedPromises);
      for (const r of forgedResults) {
        assert.equal(r.status, 403);
        assert.equal(r.data.code, 'INVALID_SSV_SIGNATURE');
      }
      const txAfterPubFlood = sharedDb.alertTxAttempts - txBeforePubFlood;
      assert.ok(txAfterPubFlood <= 6, `Expected bounded alert transactions for public_ssv flood, got ${txAfterPubFlood}`);

      const floodBucket = Math.floor(localNow.getTime() / 60_000);
      const floodDocs = sharedDb.getCollectionSnapshot('king_play_rate_limits');
      const alertFloodDoc = floodDocs.find((d) => d.id === `kpa_flood_${floodBucket}`)?.data;
      assert.ok(alertFloodDoc, 'Expected shared kpa_flood document');
      assert.equal(alertFloodDoc.pubSsvNewDocsCount, 2, 'public_ssv new docs capped at 2');
      assert.ok(alertFloodDoc.pubSsvWritesCount <= 3, 'public_ssv writes capped at 3');
      assert.equal(alertFloodDoc.critWritesCount, 0, 'public_ssv flood must consume ZERO critical writes');
      assert.equal(alertFloodDoc.critNewDocsCount, 0, 'public_ssv flood must consume ZERO critical docs');
      assert.equal(alertFloodDoc.writesCount, 0, 'public_ssv flood must consume ZERO normal writes');

      // 2. Also saturate normal WARNING pool in the same window
      await api('GET', '/api/king-play/ads/ssv-callback?malformed=1', {}, urlA);
      await api('GET', '/api/king-play/ads/ssv-callback?malformed=2', {}, urlB);
      await api('GET', '/api/king-play/admin/settings', {}, urlA);

      // 3. Genuine internal CRITICAL alerts MUST all persist cleanly while public_ssv + normal pools are saturated
      failVerifierFetch = true;
      await api('POST', '/api/king-play/admin/refresh-keys', { token: 'token-admin' }, urlA);
      await api('POST', '/api/king-play/admin/kill-switch', { token: 'token-admin', body: { active: true } }, urlB);
      await api('GET', '/api/king-play/admin/settings', { token: 'token-alice' }, urlA);
      await api('GET', '/api/king-play/admin/settings', { token: 'token-bob' }, urlB);

      const allAlerts = sharedDb.getCollectionSnapshot('king_play_security_alerts').map((d) => d.data);
      const invalidSigAlerts = allAlerts.filter((a) => a.eventType === 'ssv_invalid_signature');
      assert.equal(invalidSigAlerts.length, 2, 'ssv_invalid_signature capped cleanly at 2 docs');
      assert.ok(invalidSigAlerts.every((a) => a.severity === 'WARNING'), 'ssv_invalid_signature stored strictly as WARNING');

      const critAlerts = allAlerts.filter((a) => a.severity === 'CRITICAL');
      assert.equal(critAlerts.length, 4, 'All 4 distinct genuine CRITICAL alerts must persist despite public_ssv & normal floods');
      assert.ok(critAlerts.some((a) => a.eventType === 'admob_verifier_key_error'));
      assert.ok(critAlerts.some((a) => a.eventType === 'emergency_stop_activated'));
      assert.equal(critAlerts.filter((a) => a.eventType === 'unauthorized_admin_access').length, 2);

      // 4. Outage cooldown isolation: failing writes on public_ssv trip public_ssv cooldown (<=3 txs) WITHOUT blocking critical pool
      localNow = new Date('2026-11-30T12:02:00.000Z');
      failVerifierFetch = false;
      sharedDb.failAlertWrites = true;
      const txBeforeOutage = sharedDb.alertTxAttempts;
      for (let i = 0; i < 8; i++) {
        const q = buildSignedSsvQuery({
          customData: `kpi_outage_${i}`,
          userId: `outage_uid_${i}`,
          transactionId: `tx_outage_${i}`,
          keyId: keyIds[i % keyIds.length],
        }).replace(/&signature=[^&]+/, '&signature=BBBB_FORGED');
        await api('GET', `/api/king-play/ads/ssv-callback?${q}`, {}, urlA);
      }
      const txPubOutage = sharedDb.alertTxAttempts - txBeforeOutage;
      assert.ok(txPubOutage <= 3, `public_ssv outage cooldown must stop after <=3 tx attempts (got ${txPubOutage})`);

      // Recover Firestore within the SAME flood window: public_ssv stays on L1 cooldown, critical succeeds immediately
      sharedDb.failAlertWrites = false;
      const qStillCooled = buildSignedSsvQuery({
        customData: 'kpi_cooled',
        userId: 'cooled_uid',
        transactionId: 'tx_cooled',
        keyId: VALID_KEY_ID,
      }).replace(/&signature=[^&]+/, '&signature=CCCC_FORGED');
      await api('GET', `/api/king-play/ads/ssv-callback?${qStillCooled}`, {}, urlA);
      await api('GET', '/api/king-play/admin/settings', { token: 'token-alice' }, urlA);

      const postOutageAlerts = sharedDb.getCollectionSnapshot('king_play_security_alerts').map((d) => d.data);
      assert.ok(
        postOutageAlerts.some(
          (a) => a.eventType === 'unauthorized_admin_access' && a.lastSeenAt === localNow.toISOString()
        ),
        'CRITICAL alert must NOT be blocked by public_ssv outage cooldown'
      );

      // 5. Rate-limit & alert-flood docs carry expireAt strictly >= expiresAtMs + KING_PLAY_RATE_LIMIT_TTL_GRACE_MS and enforce limits cleanly
      await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { killSwitchActive: false, allowedPracticeGameIds: [TEST_PRACTICE_GAME_A], cooldownSeconds: 0 },
      }, urlA);
      const sess = await api('POST', '/api/king-play/practice/session', {
        token: 'token-alice',
        headers: WRAPPER_HEADERS,
        body: { gameId: TEST_PRACTICE_GAME_A },
      }, urlA);
      const i1 = await api('POST', '/api/king-play/ads/intent', {
        token: 'token-alice',
        headers: WRAPPER_HEADERS,
        body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sess.data.sessionId, benefitType: 'hint' },
      }, urlA);
      const i2 = await api('POST', '/api/king-play/ads/intent', {
        token: 'token-alice',
        headers: WRAPPER_HEADERS,
        body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sess.data.sessionId, benefitType: 'undo' },
      }, urlB);
      const i3 = await api('POST', '/api/king-play/ads/intent', {
        token: 'token-alice',
        headers: WRAPPER_HEADERS,
        body: { gameId: TEST_PRACTICE_GAME_A, practiceSessionId: sess.data.sessionId, benefitType: 'reveal_clue' },
      }, urlA);
      assert.equal(i1.status, 201);
      assert.equal(i2.status, 201);
      assert.equal(i3.status, 429);

      const allRateLimitDocs = sharedDb.getCollectionSnapshot('king_play_rate_limits');
      const kprlDocs = allRateLimitDocs.filter((d) => d.id.startsWith('kprl_'));
      const kpaFloodDocs = allRateLimitDocs.filter((d) => d.id.startsWith('kpa_flood_'));
      assert.ok(kprlDocs.length >= 1, 'Expected kprl_* rate-limit documents');
      assert.ok(kpaFloodDocs.length >= 1, 'Expected kpa_flood_* documents');
      for (const doc of [...kprlDocs, ...kpaFloodDocs]) {
        assert.equal(typeof doc.data.expiresAtMs, 'number', `${doc.id} missing numeric expiresAtMs`);
        const expireAt = doc.data.expireAt;
        assert.ok(expireAt && typeof expireAt === 'object', `${doc.id} missing Timestamp expireAt`);
        const expireAtMs =
          typeof expireAt.toMillis === 'function'
            ? expireAt.toMillis()
            : Number(expireAt._seconds) * 1000 + Math.floor(Number(expireAt._nanoseconds) / 1e6);
        assert.equal(
          expireAtMs,
          doc.data.expiresAtMs + KING_PLAY_RATE_LIMIT_TTL_GRACE_MS,
          `${doc.id} expireAt must include grace period past expiresAtMs`
        );
      }
    } finally {
      await Promise.all([
        new Promise<void>((resolve) => sA.close(() => resolve())),
        new Promise<void>((resolve) => sB.close(() => resolve())),
      ]);
    }
  });
});

