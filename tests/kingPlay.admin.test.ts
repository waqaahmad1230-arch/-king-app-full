import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import express, { type Request, type Response, type NextFunction } from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { registerKingPlayRoutes, type KingPlaySettings } from '../server/kingPlayBackend';
import { KingPlayAdminSection, KingPlaySecurityAlertInbox } from '../src/components/KingPlayAdminSection';

const SUPER_ADMIN_EMAIL = 'waqaahmad1230@gmail.com';

const MOCK_AUTH_TOKENS: Record<string, { uid: string; email: string; emailVerified: boolean; name: string }> = {
  'token-alice': { uid: 'alice_uid_123', email: 'alice@example.com', emailVerified: true, name: 'Alice' },
  'token-unverified-admin': { uid: 'fake_admin', email: SUPER_ADMIN_EMAIL, emailVerified: false, name: 'Unverified Admin' },
  'token-admin': { uid: 'super_admin_uid', email: SUPER_ADMIN_EMAIL, emailVerified: true, name: 'KING Super Admin' },
};

class IsolatedAdminSpyFirestore {
  collections = new Map<string, Map<string, any>>();
  touchedReadCollections = new Set<string>();
  touchedWriteCollections = new Set<string>();
  txQueue: Promise<any> = Promise.resolve();
  failAuditWrites = false;

  getColMap(col: string) {
    if (!this.collections.has(col)) {
      this.collections.set(col, new Map());
    }
    return this.collections.get(col)!;
  }

  makeSnap(id: string, data?: any) {
    return {
      id,
      exists: Boolean(data),
      data: () => (data ? structuredClone(data) : undefined),
    };
  }

  collection(col: string) {
    const self = this;
    const map = this.getColMap(col);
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
      _col: col,
      doc(id?: string) {
        const docId = id || `auto_${Math.random().toString(36).slice(2, 11)}`;
        return {
          id: docId,
          _col: col,
          async get() {
            self.touchedReadCollections.add(col);
            return self.makeSnap(docId, map.get(docId));
          },
          async set(data: Record<string, any>, opts?: { merge?: boolean }) {
            if (self.failAuditWrites && col === 'king_play_audit_logs') {
              throw new Error('SIMULATED_AUDIT_WRITE_FAILURE');
            }
            self.touchedWriteCollections.add(col);
            const payload = structuredClone(data);
            if (opts?.merge && map.has(docId)) {
              map.set(docId, { ...map.get(docId), ...payload });
            } else {
              map.set(docId, payload);
            }
          },
          async update(data: Record<string, any>) {
            if (self.failAuditWrites && col === 'king_play_audit_logs') {
              throw new Error('SIMULATED_AUDIT_WRITE_FAILURE');
            }
            self.touchedWriteCollections.add(col);
            if (!map.has(docId)) throw new Error(`NOT_FOUND: ${col}/${docId}`);
            map.set(docId, { ...map.get(docId), ...structuredClone(data) });
          },
        };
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
        self.touchedReadCollections.add(col);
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
    const run = async () => {
      let wrote = false;
      const staged: Array<() => void> = [];
      const self = this;

      const tx = {
        async get(ref: { _col: string; id: string }) {
          if (wrote) {
            throw new Error('Firestore transactions require all reads before all writes.');
          }
          self.touchedReadCollections.add(ref._col);
          return self.makeSnap(ref.id, self.getColMap(ref._col).get(ref.id));
        },
        set(ref: { _col: string; id: string }, data: Record<string, any>, opts?: { merge?: boolean }) {
          wrote = true;
          const payload = structuredClone(data);
          staged.push(() => {
            if (self.failAuditWrites && ref._col === 'king_play_audit_logs') {
              throw new Error('SIMULATED_AUDIT_WRITE_FAILURE');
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
            self.touchedWriteCollections.add(ref._col);
            const map = self.getColMap(ref._col);
            if (!map.has(ref.id)) throw new Error(`NOT_FOUND: ${ref._col}/${ref.id}`);
            map.set(ref.id, { ...map.get(ref.id)!, ...payload });
          });
        },
      };

      const res = await fn(tx);
      const snapshotBackup = structuredClone(self.collections);
      try {
        for (const apply of staged) apply();
      } catch (err) {
        self.collections = snapshotBackup;
        throw err;
      }
      return res;
    };

    const next = this.txQueue.then(run, run);
    this.txQueue = next.catch(() => {});
    return next;
  }
}

describe('KING PLAY — Phase 3B Admin Panel Security & Integration Test Suite', () => {
  const { publicKey: testPublicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const testPublicPem = testPublicKey.export({ type: 'spki', format: 'pem' }).toString();

  function setupAdminTestServer() {
    const app = express();
    app.set('trust proxy', 1);
    const db = new IsolatedAdminSpyFirestore();
    let simulatedNow = new Date('2026-11-30T10:00:00.000Z');

    const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
      const header = req.headers['authorization'];
      if (!header || !header.startsWith('Bearer ')) {
        return res.status(401).json({ error: { message: 'Authentication required. Missing Bearer token.' } });
      }
      const token = header.slice(7).trim();
      const verified = MOCK_AUTH_TOKENS[token];
      if (!verified) {
        return res.status(401).json({ error: { message: 'Invalid or expired authentication token.' } });
      }
      (req as any).user = verified;
      next();
    };

    const requireAdminMiddleware = (req: Request, res: Response, next: NextFunction) => {
      const user = (req as any).user;
      if (!user || user.email !== SUPER_ADMIN_EMAIL || user.emailVerified !== true) {
        return res.status(403).json({ error: { message: 'Access denied. Verified Super Admin privileges required.' } });
      }
      next();
    };

    const passLimiter = (_req: Request, _res: Response, next: NextFunction) => next();

    const handle = registerKingPlayRoutes(
      app,
      {},
      authMiddleware,
      requireAdminMiddleware,
      passLimiter,
      {
        dbOverride: db as any,
        nowProvider: () => simulatedNow,
        verifierKeysFetcher: async () => ({
          keys: [{ keyId: 12345, pem: testPublicPem }],
          cacheTtlMs: 3600_000,
        }),
      }
    );

    return new Promise<{
      app: express.Express;
      db: IsolatedAdminSpyFirestore;
      api: (method: string, path: string, opts?: { token?: string; body?: any; headers?: Record<string, string> }) => Promise<{ status: number; data: any }>;
      close: () => Promise<void>;
      setNow: (d: Date) => void;
    }>((resolve) => {
      const server = app.listen(0, () => {
        const addr = server.address() as any;
        const port = addr.port;
        const baseUrl = `http://127.0.0.1:${port}`;

        async function api(method: string, path: string, opts: { token?: string; body?: any; headers?: Record<string, string> } = {}) {
          const reqHeaders: Record<string, string> = {
            ...(opts.headers || {}),
          };
          if (opts.token) reqHeaders['Authorization'] = `Bearer ${opts.token}`;
          if (opts.body !== undefined) reqHeaders['Content-Type'] = 'application/json';

          const res = await fetch(`${baseUrl}${path}`, {
            method,
            headers: reqHeaders,
            body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
          });
          const data = await res.json().catch(() => ({}));
          return { status: res.status, data };
        }

        resolve({
          app,
          db,
          api,
          close: () => new Promise<void>((r) => server.close(() => r())),
          setNow: (d: Date) => (simulatedNow = d),
        });
      });
    });
  }

  it('1. Strict Super Admin server-side authorization on all admin endpoints and unauthorized alert emission', async () => {
    const { api, db, close } = await setupAdminTestServer();
    try {
      const adminEndpoints = [
        { method: 'GET', path: '/api/king-play/admin/settings' },
        { method: 'PATCH', path: '/api/king-play/admin/settings', body: { dailyLimitPerUser: 5 } },
        { method: 'POST', path: '/api/king-play/admin/kill-switch', body: { active: true } },
        { method: 'GET', path: '/api/king-play/admin/status' },
        { method: 'POST', path: '/api/king-play/admin/refresh-keys' },
        { method: 'GET', path: '/api/king-play/admin/logs' },
        { method: 'GET', path: '/api/king-play/admin/alerts' },
        { method: 'POST', path: '/api/king-play/admin/alerts/kpa_nonexistent/acknowledge' },
      ];

      for (const ep of adminEndpoints) {
        // Unauthenticated -> 401
        const unauth = await api(ep.method, ep.path, { body: ep.body });
        assert.equal(unauth.status, 401, `Expected 401 for unauth on ${ep.method} ${ep.path}`);

        // Regular authenticated user -> 403
        const userRes = await api(ep.method, ep.path, { token: 'token-alice', body: ep.body });
        assert.equal(userRes.status, 403, `Expected 403 for regular user on ${ep.method} ${ep.path}`);

        // Unverified email admin -> 403
        const unverified = await api(ep.method, ep.path, { token: 'token-unverified-admin', body: ep.body });
        assert.equal(unverified.status, 403, `Expected 403 for unverified admin on ${ep.method} ${ep.path}`);

        // Verified Super Admin -> Allowed (not 401 and not 403)
        const adminRes = await api(ep.method, ep.path, { token: 'token-admin', body: ep.body });
        assert.notEqual(adminRes.status, 401, `Admin got 401 on ${ep.method} ${ep.path}`);
        assert.notEqual(adminRes.status, 403, `Admin got 403 on ${ep.method} ${ep.path}`);
      }

      const alertDocs = Array.from(db.getColMap('king_play_security_alerts').values());
      assert.ok(
        alertDocs.some((a) => a.eventType === 'unauthorized_admin_access'),
        'Unauthorized admin attempts must persist unauthorized_admin_access security alerts'
      );
    } finally {
      await close();
    }
  });

  it('2. Authorized admin access: settings, status, key refresh, and logs retrieval', async () => {
    const { api, close } = await setupAdminTestServer();
    try {
      // GET /admin/settings
      const settingsRes = await api('GET', '/api/king-play/admin/settings', { token: 'token-admin' });
      assert.equal(settingsRes.status, 200);
      assert.equal(settingsRes.data.ok, true);
      assert.equal(settingsRes.data.settings.enabled, true);
      assert.equal(settingsRes.data.settings.killSwitchActive, false);
      assert.equal(settingsRes.data.settings.rewardedAdsEnabled, true);

      // GET /admin/status
      const statusRes = await api('GET', '/api/king-play/admin/status', { token: 'token-admin' });
      assert.equal(statusRes.status, 200);
      assert.equal(statusRes.data.ok, true);
      assert.equal(statusRes.data.status.adMob.httpsEnforced, true);
      assert.equal(statusRes.data.status.adMob.algorithm, 'ECDSA P-256 with SHA-256');
      assert.equal(statusRes.data.status.rewardedAdsEnabled, true);

      // POST /admin/refresh-keys
      const refreshRes = await api('POST', '/api/king-play/admin/refresh-keys', { token: 'token-admin' });
      assert.equal(refreshRes.status, 200);
      assert.equal(refreshRes.data.ok, true);
      assert.equal(refreshRes.data.keysCount, 1);

      // GET /admin/logs
      const logsRes = await api('GET', '/api/king-play/admin/logs?type=all&limit=10', { token: 'token-admin' });
      assert.equal(logsRes.status, 200);
      assert.equal(logsRes.data.ok, true);
      assert.ok(Array.isArray(logsRes.data.auditLogs));
      // The refresh-keys call should have recorded an audit log
      const refreshLog = logsRes.data.auditLogs.find((l: any) => l.eventType === 'verifier_keys_refreshed');
      assert.ok(refreshLog, 'Expected verifier_keys_refreshed audit log');
    } finally {
      await close();
    }
  });

  it('3. Strict settings input validation: types, ranges, timezones, and practice_boost lockdown', async () => {
    const { api, close } = await setupAdminTestServer();
    try {
      // Rejects non-object payload
      const nonObj = await api('PATCH', '/api/king-play/admin/settings', { token: 'token-admin', body: 'invalid' });
      assert.equal(nonObj.status, 400);

      // Rejects invalid boolean types
      const badBool = await api('PATCH', '/api/king-play/admin/settings', { token: 'token-admin', body: { rewardedAdsEnabled: 'yes' } });
      assert.equal(badBool.status, 400);

      // Rejects out-of-range integer limits
      const badLimit1 = await api('PATCH', '/api/king-play/admin/settings', { token: 'token-admin', body: { dailyLimitPerUser: 0 } });
      assert.equal(badLimit1.status, 400);
      const badLimit2 = await api('PATCH', '/api/king-play/admin/settings', { token: 'token-admin', body: { dailyLimitPerUser: 51 } });
      assert.equal(badLimit2.status, 400);

      // Rejects out-of-range cooldown
      const badCooldown = await api('PATCH', '/api/king-play/admin/settings', { token: 'token-admin', body: { cooldownSeconds: -5 } });
      assert.equal(badCooldown.status, 400);

      // Rejects invalid IANA timezone
      const badTz = await api('PATCH', '/api/king-play/admin/settings', { token: 'token-admin', body: { timezone: 'Fake/Unknown_Tz' } });
      assert.equal(badTz.status, 400);
      assert.equal(badTz.data.code, 'INVALID_TIMEZONE');

      // Rejects practice_boost: true
      const badBoost = await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { enabledBenefits: { practice_boost: true } },
      });
      assert.equal(badBoost.status, 400);
      assert.equal(badBoost.data.code, 'PRACTICE_BOOST_FORBIDDEN');

      // Rejects non-test ad unit in test mode
      const badAdUnit = await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { allowedAdUnitIds: ['ca-app-pub-1234567890123456/9876543210'] },
      });
      assert.equal(badAdUnit.status, 400);
      assert.equal(badAdUnit.data.code, 'TEST_MODE_ONLY_VIOLATION');
    } finally {
      await close();
    }
  });

  it('4. Kill switch and Rewarded Ads toggling with immediate fail-closed enforcement', async () => {
    const { api, close } = await setupAdminTestServer();
    try {
      // 1. Allowlist practice game
      await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { allowedPracticeGameIds: ['chess-practice'] },
      });

      // 2. Activate emergency kill switch
      const ksOn = await api('POST', '/api/king-play/admin/kill-switch', {
        token: 'token-admin',
        body: { active: true, reason: 'Emergency security audit' },
      });
      assert.equal(ksOn.status, 200);
      assert.equal(ksOn.data.killSwitchActive, true);

      // Practice session blocked with 503 KILL_SWITCH_ACTIVE
      const sessionBlocked = await api('POST', '/api/king-play/practice/session', {
        token: 'token-alice',
        headers: { 'X-King-Platform': 'android-webview', 'User-Agent': 'KING-Android-WebView/1.0' },
        body: { gameId: 'chess-practice' },
      });
      assert.equal(sessionBlocked.status, 503);
      assert.equal(sessionBlocked.data.code, 'KILL_SWITCH_ACTIVE');

      // Ad intent blocked with 503 KILL_SWITCH_ACTIVE
      const intentBlocked = await api('POST', '/api/king-play/ads/intent', {
        token: 'token-alice',
        headers: { 'X-King-Platform': 'android-webview', 'User-Agent': 'KING-Android-WebView/1.0' },
        body: { gameId: 'chess-practice', benefitType: 'hint', practiceSessionId: 'kps_fake' },
      });
      assert.equal(intentBlocked.status, 503);
      assert.equal(intentBlocked.data.code, 'KILL_SWITCH_ACTIVE');

      // 3. Deactivate kill switch
      const ksOff = await api('POST', '/api/king-play/admin/kill-switch', {
        token: 'token-admin',
        body: { active: false, reason: 'All clear' },
      });
      assert.equal(ksOff.status, 200);
      assert.equal(ksOff.data.killSwitchActive, false);

      // Practice session now succeeds
      const sessionOk = await api('POST', '/api/king-play/practice/session', {
        token: 'token-alice',
        headers: { 'X-King-Platform': 'android-webview', 'User-Agent': 'KING-Android-WebView/1.0' },
        body: { gameId: 'chess-practice' },
      });
      assert.equal(sessionOk.status, 201);
      const validSessionId = sessionOk.data.sessionId;

      // 4. Disable only rewardedAdsEnabled
      await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { rewardedAdsEnabled: false },
      });

      // Practice session still succeeds (practice mode itself remains accessible)
      const sessionStillOk = await api('POST', '/api/king-play/practice/session', {
        token: 'token-alice',
        headers: { 'X-King-Platform': 'android-webview', 'User-Agent': 'KING-Android-WebView/1.0' },
        body: { gameId: 'chess-practice' },
      });
      assert.equal(sessionStillOk.status, 201);

      // But ad intent is rejected with REWARDED_ADS_DISABLED
      const intentAdsDisabled = await api('POST', '/api/king-play/ads/intent', {
        token: 'token-alice',
        headers: { 'X-King-Platform': 'android-webview', 'User-Agent': 'KING-Android-WebView/1.0' },
        body: { gameId: 'chess-practice', benefitType: 'hint', practiceSessionId: validSessionId },
      });
      assert.equal(intentAdsDisabled.status, 503);
      assert.equal(intentAdsDisabled.data.code, 'REWARDED_ADS_DISABLED');
    } finally {
      await close();
    }
  });

  it('5. Practice allowlist restrictions: rejects all 5 coin games and unallowlisted games', async () => {
    const { api, close } = await setupAdminTestServer();
    try {
      // Attempt to inject each of the 5 forbidden coin games (including mixed/uppercase) into allowlist
      const forbiddenGames = ['spin', 'SPIN', 'quiz', 'Quiz', 'puzzle', 'memory', 'scratch', 'ScRaTcH'];
      for (const coinGame of forbiddenGames) {
        const res = await api('PATCH', '/api/king-play/admin/settings', {
          token: 'token-admin',
          body: { allowedPracticeGameIds: [coinGame] },
        });
        assert.equal(res.status, 403, `Expected 403 when adding coin game "${coinGame}" to allowlist`);
        assert.equal(res.data.code, 'COIN_GAME_FORBIDDEN');
      }

      // Configure safe allowlist with mixed-case IDs -> normalized and deduplicated canonically lowercase
      const mixedPatch = await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { allowedPracticeGameIds: ['Safe-Chess-Game', 'safe-chess-game', 'CatalogGame123Xy'] },
      });
      assert.equal(mixedPatch.status, 200);
      assert.deepEqual(mixedPatch.data.settings.allowedPracticeGameIds, ['safe-chess-game', 'cataloggame123xy']);

      // Unallowlisted game rejected with 403
      const unallowlisted = await api('POST', '/api/king-play/practice/session', {
        token: 'token-alice',
        headers: { 'X-King-Platform': 'android-webview', 'User-Agent': 'KING-Android-WebView/1.0' },
        body: { gameId: 'unlisted-game' },
      });
      assert.equal(unallowlisted.status, 403);
      assert.equal(unallowlisted.data.code, 'GAME_NOT_ALLOWLISTED');
    } finally {
      await close();
    }
  });

  it('6. Audit log atomicity: transactional rollback on audit write failure', async () => {
    const { api, db, close } = await setupAdminTestServer();
    try {
      // Baseline settings
      await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { dailyLimitPerUser: 12 },
      });

      // Trigger simulated audit write failure
      db.failAuditWrites = true;

      const failedPatch = await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { dailyLimitPerUser: 45 },
      });
      assert.equal(failedPatch.status, 500);

      const failedKs = await api('POST', '/api/king-play/admin/kill-switch', {
        token: 'token-admin',
        body: { active: true, reason: 'Should rollback' },
      });
      assert.equal(failedKs.status, 500);

      db.failAuditWrites = false;

      // Verify settings were NOT updated
      const after = await api('GET', '/api/king-play/admin/settings', { token: 'token-admin' });
      assert.equal(after.data.settings.dailyLimitPerUser, 12);
      assert.equal(after.data.settings.killSwitchActive, false);
    } finally {
      await close();
    }
  });

  it('7. Strict KING SHOP boundary: zero touches to KING SHOP collections during admin operations', async () => {
    const { api, db, close } = await setupAdminTestServer();
    try {
      const shopCollections = [
        'users',
        'king_shop_wallets',
        'king_shop_coupons',
        'king_shop_orders',
        'king_shop_transactions',
        'king_shop_admin_audit',
        'king_shop_vip_tiers',
      ];

      // Perform series of admin operations
      await api('GET', '/api/king-play/admin/settings', { token: 'token-admin' });
      await api('GET', '/api/king-play/admin/status', { token: 'token-admin' });
      await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: { allowedPracticeGameIds: ['sudoku-practice'], dailyLimitPerUser: 15 },
      });
      await api('POST', '/api/king-play/admin/kill-switch', {
        token: 'token-admin',
        body: { active: true, reason: 'Test boundary' },
      });
      await api('POST', '/api/king-play/admin/kill-switch', {
        token: 'token-admin',
        body: { active: false, reason: 'Clear test' },
      });
      await api('POST', '/api/king-play/admin/refresh-keys', { token: 'token-admin' });
      await api('GET', '/api/king-play/admin/logs', { token: 'token-admin' });

      for (const shopCol of shopCollections) {
        assert.equal(
          db.touchedReadCollections.has(shopCol),
          false,
          `KING PLAY admin operation read forbidden KING SHOP collection: ${shopCol}`
        );
        assert.equal(
          db.touchedWriteCollections.has(shopCol),
          false,
          `KING PLAY admin operation wrote forbidden KING SHOP collection: ${shopCol}`
        );
      }
    } finally {
      await close();
    }
  });

  it('8. Granular quota settings validation & persistence (hint/undo/reveal/totalDaily/maxPerSession)', async () => {
    const { api, close } = await setupAdminTestServer();
    try {
      const invalidCases = [
        { hintDailyLimit: 0 },
        { hintDailyLimit: 21 },
        { hintDailyLimit: 1.5 },
        { undoDailyLimit: -1 },
        { undoDailyLimit: 21 },
        { revealDailyLimit: 0 },
        { revealDailyLimit: 25 },
        { totalDailyBenefits: 0 },
        { totalDailyBenefits: 51 },
        { maxBenefitsPerSession: 0 },
        { maxBenefitsPerSession: 21 },
      ];
      for (const badBody of invalidCases) {
        const res = await api('PATCH', '/api/king-play/admin/settings', {
          token: 'token-admin',
          body: badBody,
        });
        assert.equal(res.status, 400, `Expected 400 for ${JSON.stringify(badBody)}`);
        assert.equal(res.data.code, 'INVALID_SETTING_RANGE');
      }

      const validPatch = await api('PATCH', '/api/king-play/admin/settings', {
        token: 'token-admin',
        body: {
          dailyLimitPerUser: 14,
          hintDailyLimit: 4,
          undoDailyLimit: 3,
          revealDailyLimit: 2,
          totalDailyBenefits: 8,
          maxBenefitsPerSession: 3,
        },
      });
      assert.equal(validPatch.status, 200);
      assert.equal(validPatch.data.settings.hintDailyLimit, 4);
      assert.equal(validPatch.data.settings.undoDailyLimit, 3);
      assert.equal(validPatch.data.settings.revealDailyLimit, 2);
      assert.equal(validPatch.data.settings.totalDailyBenefits, 8);
      assert.equal(validPatch.data.settings.maxBenefitsPerSession, 3);

      const statusRes = await api('GET', '/api/king-play/admin/status', { token: 'token-admin' });
      assert.equal(statusRes.status, 200);
      assert.equal(statusRes.data.status.summary.hintDailyLimit, 4);
      assert.equal(statusRes.data.status.summary.undoDailyLimit, 3);
      assert.equal(statusRes.data.status.summary.revealDailyLimit, 2);
      assert.equal(statusRes.data.status.summary.totalDailyBenefits, 8);
      assert.equal(statusRes.data.status.summary.maxBenefitsPerSession, 3);
    } finally {
      await close();
    }
  });

  it('9. Security Alert Inbox API: listing/filtering, atomic acknowledgement, and duplicate-ack idempotency', async () => {
    const { api, db, setNow, close } = await setupAdminTestServer();
    try {
      // Trigger an emergency stop alert + an unauthorized access alert
      await api('POST', '/api/king-play/admin/kill-switch', {
        token: 'token-admin',
        body: { active: true, reason: 'Inbox audit' },
      });
      await api('GET', '/api/king-play/admin/settings', { token: 'token-alice' });

      // Seed a WARNING alert directly in DB to verify severity filtering
      await db.collection('king_play_security_alerts').doc('kpa_warn_sample').set({
        id: 'kpa_warn_sample',
        eventType: 'quota_abuse',
        severity: 'WARNING',
        createdAt: '2026-11-30T09:50:00.000Z',
        lastSeenAt: '2026-11-30T09:55:00.000Z',
        summary: 'Daily quota threshold exceeded',
        uid: 'alice_uid_123',
        occurrenceCount: 3,
        status: 'active',
        dedupKey: 'quota_abuse:alice_uid_123',
      });

      const allAlerts = await api('GET', '/api/king-play/admin/alerts?limit=50', { token: 'token-admin' });
      assert.equal(allAlerts.status, 200);
      assert.ok(allAlerts.data.alerts.length >= 2);

      const warnOnly = await api('GET', '/api/king-play/admin/alerts?severity=WARNING&status=active', {
        token: 'token-admin',
      });
      assert.equal(warnOnly.status, 200);
      assert.equal(warnOnly.data.alerts.length, 1);
      assert.equal(warnOnly.data.alerts[0].id, 'kpa_warn_sample');

      // Non-existent alert -> 404
      const missingAck = await api('POST', '/api/king-play/admin/alerts/kpa_missing_999/acknowledge', {
        token: 'token-admin',
      });
      assert.equal(missingAck.status, 404);

      // Invalid alert ID -> 400
      const badIdAck = await api('POST', '/api/king-play/admin/alerts/bad$id/acknowledge', {
        token: 'token-admin',
      });
      assert.equal(badIdAck.status, 400);

      // First acknowledge -> sets status=acknowledged and writes ONE audit entry
      setNow(new Date('2026-11-30T10:05:00.000Z'));
      const firstAck = await api('POST', '/api/king-play/admin/alerts/kpa_warn_sample/acknowledge', {
        token: 'token-admin',
      });
      assert.equal(firstAck.status, 200);
      assert.equal(firstAck.data.status, 'acknowledged');
      assert.equal(firstAck.data.alreadyAcknowledged, false);
      assert.equal(firstAck.data.acknowledgedBy, SUPER_ADMIN_EMAIL);
      assert.equal(firstAck.data.acknowledgedAt, '2026-11-30T10:05:00.000Z');

      // Second acknowledge at a later timestamp -> idempotent, preserves original timestamp & no duplicate audit log
      setNow(new Date('2026-11-30T11:00:00.000Z'));
      const secondAck = await api('POST', '/api/king-play/admin/alerts/kpa_warn_sample/acknowledge', {
        token: 'token-admin',
      });
      assert.equal(secondAck.status, 200);
      assert.equal(secondAck.data.alreadyAcknowledged, true);
      assert.equal(secondAck.data.acknowledgedAt, '2026-11-30T10:05:00.000Z');

      const auditDocs = Array.from(db.getColMap('king_play_audit_logs').values()).filter(
        (l) => l.eventType === 'admin_alert_acknowledged' && l.details?.alertId === 'kpa_warn_sample'
      );
      assert.equal(auditDocs.length, 1, 'Duplicate acknowledge must not emit duplicate audit entries');

      // Filter by status=acknowledged confirms visibility
      const ackFiltered = await api('GET', '/api/king-play/admin/alerts?status=acknowledged', {
        token: 'token-admin',
      });
      assert.equal(ackFiltered.status, 200);
      assert.ok(ackFiltered.data.alerts.some((a: any) => a.id === 'kpa_warn_sample'));
    } finally {
      await close();
    }
  });

  it('10. Admin Security Alert Inbox UI rendering & accurate SSV callback endpoint copy', () => {
    // Verify SSR rendering of Security Alert Inbox states
    const activeHtml = renderToStaticMarkup(
      React.createElement(KingPlaySecurityAlertInbox, {
        alerts: [
          {
            id: 'kpa_ui_1',
            eventType: 'ssv_invalid_signature',
            severity: 'CRITICAL',
            createdAt: '2026-11-30T10:00:00.000Z',
            lastSeenAt: '2026-11-30T10:04:00.000Z',
            summary: 'Invalid AdMob SSV cryptographic signature rejected',
            uid: 'alice_uid_123',
            occurrenceCount: 4,
            status: 'active',
            dedupKey: 'ssv_invalid_sig:test',
          },
          {
            id: 'kpa_ui_2',
            eventType: 'quota_abuse',
            severity: 'WARNING',
            createdAt: '2026-11-30T09:00:00.000Z',
            summary: 'Daily quota cap hit',
            occurrenceCount: 2,
            status: 'acknowledged',
            acknowledgedBy: SUPER_ADMIN_EMAIL,
            acknowledgedAt: '2026-11-30T09:30:00.000Z',
            dedupKey: 'quota:test',
          },
        ],
        loading: false,
        error: null,
        severityFilter: 'ALL',
        statusFilter: 'all',
        acknowledgingAlertId: null,
        onSeverityFilterChange: () => {},
        onStatusFilterChange: () => {},
        onRefresh: () => {},
        onAcknowledge: () => {},
      })
    );
    assert.ok(activeHtml.includes('Security Alert Inbox'));
    assert.ok(activeHtml.includes('ssv_invalid_signature'));
    assert.ok(activeHtml.includes('CRITICAL'));
    assert.ok(activeHtml.includes('x4'));
    assert.ok(activeHtml.includes('Acknowledge'));
    assert.ok(activeHtml.includes('Acknowledged'));
    assert.ok(activeHtml.includes(SUPER_ADMIN_EMAIL));

    const errorHtml = renderToStaticMarkup(
      React.createElement(KingPlaySecurityAlertInbox, {
        alerts: [],
        loading: false,
        error: 'Alerts backend unreachable',
        severityFilter: 'ALL',
        statusFilter: 'all',
        acknowledgingAlertId: null,
        onSeverityFilterChange: () => {},
        onStatusFilterChange: () => {},
        onRefresh: () => {},
        onAcknowledge: () => {},
      })
    );
    assert.ok(errorHtml.includes('Alerts backend unreachable'));
    assert.ok(errorHtml.includes('Retry'));

    const unauthHtml = renderToStaticMarkup(
      React.createElement(KingPlayAdminSection, {
        isSuperAdminAuthed: false,
        showToast: () => {},
      })
    );
    assert.ok(unauthHtml.includes('Super Admin Authentication Required'));

    // Verify KingPlayAdminSection source exposes Security Alerts tab & fixed SSV callback endpoint
    const uiSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/KingPlayAdminSection.tsx'), 'utf8');
    assert.ok(uiSrc.includes('Security Alerts'));
    assert.ok(uiSrc.includes('/api/king-play/ads/ssv-callback'));
    assert.equal(uiSrc.includes('/api/king-play/admob/ssv'), false);
  });

  it('11. Security Alerts (>100 docs): server-side severity/status filtering, lastSeenAt DESC ordering, and cursor pagination', async () => {
    const { api, db, close } = await setupAdminTestServer();
    try {
      const col = db.collection('king_play_security_alerts');
      const baseMs = Date.parse('2026-11-30T08:00:00.000Z');

      // Seed 115 older INFO/acknowledged noise documents FIRST and AFTER
      for (let i = 0; i < 115; i++) {
        const ts = new Date(baseMs + i * 1000).toISOString();
        const id = `kpa_noise_${String(i).padStart(3, '0')}`;
        await col.doc(id).set({
          id,
          eventType: 'noise_event',
          severity: 'INFO',
          createdAt: ts,
          lastSeenAt: ts,
          summary: `Older info alert ${i}`,
          occurrenceCount: 1,
          status: i % 2 === 0 ? 'acknowledged' : 'active',
          dedupKey: `noise:${i}`,
        });
      }

      // Seed 6 recent CRITICAL active alerts (newest timestamps) and 4 recent WARNING active alerts
      const criticalIds: string[] = [];
      for (let i = 0; i < 6; i++) {
        const ts = new Date(baseMs + (500 + i) * 1000).toISOString();
        const id = `kpa_crit_${i}`;
        criticalIds.push(id);
        await col.doc(id).set({
          id,
          eventType: 'ssv_invalid_signature',
          severity: 'CRITICAL',
          createdAt: ts,
          lastSeenAt: ts,
          summary: `Critical alert ${i}`,
          occurrenceCount: 2,
          status: 'active',
          dedupKey: `crit:${i}`,
        });
      }
      for (let i = 0; i < 4; i++) {
        const ts = new Date(baseMs + (400 + i) * 1000).toISOString();
        const id = `kpa_warn_${i}`;
        await col.doc(id).set({
          id,
          eventType: 'quota_abuse',
          severity: 'WARNING',
          createdAt: ts,
          lastSeenAt: ts,
          summary: `Warning alert ${i}`,
          occurrenceCount: 1,
          status: 'active',
          dedupKey: `warn:${i}`,
        });
      }

      // Unfiltered query must return newest alerts first (the 6 CRITICAL alerts at top 6 slots!)
      const topPage = await api('GET', '/api/king-play/admin/alerts?limit=50', { token: 'token-admin' });
      assert.equal(topPage.status, 200);
      assert.equal(topPage.data.alerts.length, 50);
      assert.equal(topPage.data.hasMore, true);
      assert.ok(topPage.data.nextCursor);
      assert.deepEqual(
        topPage.data.alerts.slice(0, 6).map((a: any) => a.id),
        [...criticalIds].reverse()
      );

      // Filtered query (CRITICAL + active) must filter before limit so zero noise obscures recent CRITICALs
      const critFiltered = await api('GET', '/api/king-play/admin/alerts?severity=CRITICAL&status=active&limit=5', {
        token: 'token-admin',
      });
      assert.equal(critFiltered.status, 200);
      assert.equal(critFiltered.data.alerts.length, 5);
      assert.equal(critFiltered.data.hasMore, true);
      assert.equal(critFiltered.data.alerts[0].id, 'kpa_crit_5');

      const critPage2 = await api(
        'GET',
        `/api/king-play/admin/alerts?severity=CRITICAL&status=active&limit=5&cursor=${critFiltered.data.nextCursor}`,
        { token: 'token-admin' }
      );
      assert.equal(critPage2.status, 200);
      assert.equal(critPage2.data.alerts.length, 1);
      assert.equal(critPage2.data.alerts[0].id, 'kpa_crit_0');
      assert.equal(critPage2.data.hasMore, false);

      // Full pagination traversal across all 125 documents yields zero duplicates and strict lastSeenAt DESC
      const collected: any[] = [];
      let cursor: string | null = null;
      for (let page = 0; page < 5; page++) {
        const q = cursor
          ? `/api/king-play/admin/alerts?limit=50&cursor=${encodeURIComponent(cursor)}`
          : '/api/king-play/admin/alerts?limit=50';
        const res = await api('GET', q, { token: 'token-admin' });
        assert.equal(res.status, 200);
        collected.push(...res.data.alerts);
        if (!res.data.hasMore) {
          cursor = null;
          break;
        }
        cursor = res.data.nextCursor;
      }
      assert.equal(cursor, null);
      assert.equal(collected.length, 125);
      assert.equal(new Set(collected.map((a) => a.id)).size, 125);
      for (let i = 1; i < collected.length; i++) {
        assert.ok(collected[i - 1].lastSeenAt >= collected[i].lastSeenAt);
      }

      // Invalid cursors fail closed with 400
      assert.equal(
        (await api('GET', '/api/king-play/admin/alerts?cursor=nonexistent_doc', { token: 'token-admin' })).status,
        400
      );
      assert.equal(
        (await api('GET', '/api/king-play/admin/alerts?cursor=bad$cursor', { token: 'token-admin' })).status,
        400
      );
    } finally {
      await close();
    }
  });

  it('12. Admin Logs (>50 audit logs & >50 SSV events): deterministic newest-first ordering and cursor pagination', async () => {
    const { api, db, close } = await setupAdminTestServer();
    try {
      const auditCol = db.collection('king_play_audit_logs');
      const ssvCol = db.collection('king_play_ssv_events');
      const baseMs = Date.parse('2026-11-30T05:00:00.000Z');

      // Seed 65 audit logs and 65 SSV events in shuffled chronological insertion order
      const shuffledIndices = Array.from({ length: 65 }, (_, i) => i).sort((a, b) => ((a * 37) % 65) - ((b * 37) % 65));
      for (const idx of shuffledIndices) {
        const ts = new Date(baseMs + idx * 5000).toISOString();
        const aId = `audit_${String(idx).padStart(3, '0')}`;
        await auditCol.doc(aId).set({
          id: aId,
          eventType: 'admin_settings_updated',
          actorUid: 'super_admin_uid',
          createdAt: ts,
        });

        const sId = `tx_${String(idx).padStart(3, '0')}`;
        await ssvCol.doc(sId).set({
          transactionId: sId,
          intentId: `kpi_${idx}`,
          uid: 'alice_uid_123',
          gameId: 'chess-practice',
          adUnit: '5224354917',
          grantedBenefitType: 'hint',
          signatureVerified: true,
          processedAt: ts,
        });
      }

      const firstPage = await api('GET', '/api/king-play/admin/logs?type=all&limit=25', { token: 'token-admin' });
      assert.equal(firstPage.status, 200);
      assert.equal(firstPage.data.auditLogs.length, 25);
      assert.equal(firstPage.data.ssvEvents.length, 25);
      assert.equal(firstPage.data.hasMoreAudit, true);
      assert.equal(firstPage.data.hasMoreSsv, true);
      assert.equal(firstPage.data.auditLogs[0].id, 'audit_064');
      assert.equal(firstPage.data.auditLogs[24].id, 'audit_040');
      assert.equal(firstPage.data.ssvEvents[0].transactionId, 'tx_064');
      assert.equal(firstPage.data.ssvEvents[24].transactionId, 'tx_040');

      // Paginate through all 65 audit logs and verify completeness & strict descending createdAt
      const allAudit: any[] = [...firstPage.data.auditLogs];
      let aCursor: string | null = firstPage.data.nextAuditCursor;
      while (aCursor) {
        const res = await api('GET', `/api/king-play/admin/logs?type=audit&limit=25&auditCursor=${aCursor}`, {
          token: 'token-admin',
        });
        assert.equal(res.status, 200);
        allAudit.push(...res.data.auditLogs);
        aCursor = res.data.hasMoreAudit ? res.data.nextAuditCursor : null;
      }
      assert.equal(allAudit.length, 65);
      assert.equal(new Set(allAudit.map((x) => x.id)).size, 65);
      assert.equal(allAudit[64].id, 'audit_000');

      // Paginate through all 65 SSV events and verify completeness & strict descending processedAt
      const allSsv: any[] = [...firstPage.data.ssvEvents];
      let sCursor: string | null = firstPage.data.nextSsvCursor;
      while (sCursor) {
        const res = await api('GET', `/api/king-play/admin/logs?type=ssv&limit=25&ssvCursor=${sCursor}`, {
          token: 'token-admin',
        });
        assert.equal(res.status, 200);
        allSsv.push(...res.data.ssvEvents);
        sCursor = res.data.hasMoreSsv ? res.data.nextSsvCursor : null;
      }
      assert.equal(allSsv.length, 65);
      assert.equal(new Set(allSsv.map((x) => x.transactionId)).size, 65);
      assert.equal(allSsv[64].transactionId, 'tx_000');
    } finally {
      await close();
    }
  });

  it('13. Admin Logs: same-timestamp tie pagination produces zero duplicates/skips and malformed/missing cursors fail with 400 INVALID_CURSOR', async () => {
    const { api, db, close } = await setupAdminTestServer();
    try {
      const auditCol = db.collection('king_play_audit_logs');
      const ssvCol = db.collection('king_play_ssv_events');
      const tiedIso = '2026-11-30T08:00:00.000Z';

      for (let i = 0; i < 15; i++) {
        const aId = `audit_tie_${String(i).padStart(2, '0')}`;
        await auditCol.doc(aId).set({
          id: aId,
          eventType: 'admin_settings_updated',
          actorUid: 'super_admin_uid',
          createdAt: tiedIso,
        });

        const sId = `tx_tie_${String(i).padStart(2, '0')}`;
        await ssvCol.doc(sId).set({
          transactionId: sId,
          intentId: `kpi_tie_${i}`,
          uid: 'alice_uid_123',
          gameId: 'chess-practice',
          adUnit: '5224354917',
          grantedBenefitType: 'hint',
          signatureVerified: true,
          processedAt: tiedIso,
        });
      }

      // Paginate 15 tied audit logs in pages of 5
      const collectedAudit: string[] = [];
      let aCursor: string | undefined;
      for (let p = 0; p < 5; p++) {
        const qs = aCursor ? `&auditCursor=${encodeURIComponent(aCursor)}` : '';
        const res = await api('GET', `/api/king-play/admin/logs?type=audit&limit=5${qs}`, { token: 'token-admin' });
        assert.equal(res.status, 200);
        assert.equal(res.data.ssvEvents.length, 0, 'Audit-only query must not return SSV events');
        collectedAudit.push(...res.data.auditLogs.map((x: any) => x.id));
        if (!res.data.hasMoreAudit) break;
        aCursor = res.data.nextAuditCursor;
      }
      assert.equal(collectedAudit.length, 15);
      assert.equal(new Set(collectedAudit).size, 15, 'Same-timestamp audit pagination must have zero duplicates or skips');

      // Paginate 15 tied SSV events in pages of 5
      const collectedSsv: string[] = [];
      let sCursor: string | undefined;
      for (let p = 0; p < 5; p++) {
        const qs = sCursor ? `&ssvCursor=${encodeURIComponent(sCursor)}` : '';
        const res = await api('GET', `/api/king-play/admin/logs?type=ssv&limit=5${qs}`, { token: 'token-admin' });
        assert.equal(res.status, 200);
        assert.equal(res.data.auditLogs.length, 0, 'SSV-only query must not return audit logs');
        collectedSsv.push(...res.data.ssvEvents.map((x: any) => x.transactionId));
        if (!res.data.hasMoreSsv) break;
        sCursor = res.data.nextSsvCursor;
      }
      assert.equal(collectedSsv.length, 15);
      assert.equal(new Set(collectedSsv).size, 15, 'Same-timestamp SSV pagination must have zero duplicates or skips');

      // Malformed and nonexistent cursors fail closed with 400 INVALID_CURSOR
      for (const badQs of [
        'type=audit&auditCursor=bad$cursor',
        'type=audit&auditCursor=missing_audit_doc',
        'type=ssv&ssvCursor=bad$cursor',
        'type=ssv&ssvCursor=missing_ssv_doc',
      ]) {
        const badRes = await api('GET', `/api/king-play/admin/logs?${badQs}`, { token: 'token-admin' });
        assert.equal(badRes.status, 400);
        assert.equal(badRes.data.code, 'INVALID_CURSOR');
      }
    } finally {
      await close();
    }
  });
});

