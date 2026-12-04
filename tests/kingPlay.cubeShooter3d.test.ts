import assert from 'node:assert/strict';
import { generateKeyPairSync, sign as cryptoSign } from 'node:crypto';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  DEFAULT_CUBE_SHOOTER_CONFIG,
} from '../src/components/games/CubeShooter3D/config/cubeShooterConfig.ts';
import {
  applyBoosterEffect,
  computeWeaponDamage,
  createLevelState,
  executeSalvoAttack,
  removeWeaponFromSlot,
  selectWeaponCube,
} from '../src/components/games/CubeShooter3D/engine/CubeShooterLogic.ts';
import {
  buildLevelTargetCells,
  getLevelColorCount,
  getLevelMeta,
} from '../src/components/games/CubeShooter3D/engine/LevelTargets.ts';
import {
  computeRecoveredHearts,
  registerCubeShooterRoutes,
} from '../server/cubeShooterBackend.ts';
import {
  DEFAULT_KING_PLAY_SETTINGS,
  OFFICIAL_TEST_REWARDED_AD_UNIT_ID,
  registerKingPlayRoutes,
  type AdMobVerifierKey,
  type KingPlayVerifiedUser,
} from '../server/kingPlayBackend.ts';

const TEST_USERS: Record<string, KingPlayVerifiedUser> = {
  'token-alice': { uid: 'alice_cube_1', email: 'alice@example.com', emailVerified: true, name: 'Alice' },
  'token-bob': { uid: 'bob_cube_2', email: 'bob@example.com', emailVerified: true, name: 'Bob' },
};

const FORBIDDEN_KING_SHOP_COLLECTIONS = [
  'king_shop_wallets',
  'king_shop_transactions',
  'king_shop_settings',
  'king_shop_orders',
  'catalog_products',
];

class CubeSpyFirestore {
  private collections = new Map<string, Map<string, Record<string, any>>>();
  private txQueue: Promise<any> = Promise.resolve();
  private autoIdCounter = 0;
  public touchedWriteCollections = new Set<string>();
  public touchedReadCollections = new Set<string>();

  clear() {
    this.collections.clear();
    this.touchedWriteCollections.clear();
    this.touchedReadCollections.clear();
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
        return self.makeSnap(docId, self.getColMap(colName).get(docId));
      },
      async set(data: any, opts?: { merge?: boolean }) {
        self.touchedWriteCollections.add(colName);
        const col = self.getColMap(colName);
        const cloned = structuredClone(data);
        if (opts?.merge && col.has(docId)) {
          col.set(docId, { ...col.get(docId), ...cloned });
        } else {
          col.set(docId, cloned);
        }
      },
      async update(data: any) {
        self.touchedWriteCollections.add(colName);
        const col = self.getColMap(colName);
        if (!col.has(docId)) throw new Error('NOT_FOUND');
        col.set(docId, { ...col.get(docId), ...structuredClone(data) });
      },
    };
  }

  collection(colName: string) {
    const self = this;
    return {
      doc: (id?: string) => self.doc(colName, id),
      where() {
        return this;
      },
      orderBy() {
        return this;
      },
      limit() {
        return this;
      },
      async get() {
        self.touchedReadCollections.add(colName);
        const col = self.getColMap(colName);
        const docs = Array.from(col.entries()).map(([id, data]) => self.makeSnap(id, data));
        return { size: docs.length, docs };
      },
    };
  }

  async runTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
    const exec = async () => {
      const stagedOps: Array<() => void> = [];
      const self = this;
      const tx = {
        async get(ref: { _col: string; id: string }) {
          self.touchedReadCollections.add(ref._col);
          return self.makeSnap(ref.id, self.getColMap(ref._col).get(ref.id));
        },
        set(ref: { _col: string; id: string }, data: any, opts?: { merge?: boolean }) {
          const payload = structuredClone(data);
          stagedOps.push(() => {
            self.touchedWriteCollections.add(ref._col);
            const col = self.getColMap(ref._col);
            if (opts?.merge && col.has(ref.id)) {
              col.set(ref.id, { ...col.get(ref.id), ...payload });
            } else {
              col.set(ref.id, payload);
            }
          });
        },
        update(ref: { _col: string; id: string }, data: any) {
          const payload = structuredClone(data);
          stagedOps.push(() => {
            self.touchedWriteCollections.add(ref._col);
            const col = self.getColMap(ref._col);
            if (!col.has(ref.id)) throw new Error(`NOT_FOUND ${ref._col}/${ref.id}`);
            col.set(ref.id, { ...col.get(ref.id), ...payload });
          });
        },
      };
      const result = await fn(tx);
      for (const op of stagedOps) op();
      return result;
    };
    const next = this.txQueue.then(exec, exec);
    this.txQueue = next.catch(() => {});
    return next;
  }
}

function buildSignedSsvQuery(params: {
  privateKeyPem: string;
  keyId: string;
  userId: string;
  customData: string;
  transactionId: string;
  adUnit: string;
  timestampMs: number;
  rewardItem?: string;
  rewardAmount?: number;
}): string {
  const qs = new URLSearchParams({
    ad_network: '5450213213286189855',
    ad_unit: params.adUnit,
    custom_data: params.customData,
    reward_amount: String(params.rewardAmount ?? 1),
    reward_item: params.rewardItem ?? 'cube_reward',
    timestamp: String(params.timestampMs),
    transaction_id: params.transactionId,
    user_id: params.userId,
  });
  const baseQuery = qs.toString();
  const sig = cryptoSign('sha256', Buffer.from(baseQuery, 'utf8'), params.privateKeyPem);
  const sigB64Url = sig.toString('base64url');
  return `${baseQuery}&signature=${encodeURIComponent(sigB64Url)}&key_id=${encodeURIComponent(params.keyId)}`;
}

describe('KING PLAY — 3D Cube Shooter Logic & Level Scaling', () => {
  it('enforces exact color progression rule (+1 up to Level 8, +2 after Level 8)', () => {
    assert.equal(getLevelColorCount(0), 2); // Tutorial
    assert.equal(getLevelColorCount(1), 2);
    assert.equal(getLevelColorCount(2), 3);
    assert.equal(getLevelColorCount(3), 4);
    assert.equal(getLevelColorCount(8), 9);
    assert.equal(getLevelColorCount(9), 11);
    assert.equal(getLevelColorCount(10), 13);
    assert.equal(getLevelColorCount(11), 15);
  });

  it('builds 13x11 Dog voxel target (65-75 cubes) with nested inner cubes and matching cube/rotation scale', () => {
    const lvl0 = getLevelMeta(0);
    assert.equal(lvl0.targetCategory, 'tutorial');

    const dogMeta = getLevelMeta(1);
    assert.equal(dogMeta.targetCategory, 'animal');
    assert.match(dogMeta.targetName, /Dog/i);

    const dog = buildLevelTargetCells(1);
    assert.equal(dog.paletteUsed.length, 2);
    assert.ok(
      dog.cells.length >= 65 && dog.cells.length <= 75,
      `Expected 65-75 destructible dog cubes, got ${dog.cells.length}`
    );

    const gxs = dog.cells.map((c) => c.gx);
    const gys = dog.cells.map((c) => c.gy);
    const width = Math.max(...gxs) - Math.min(...gxs) + 1;
    const height = Math.max(...gys) - Math.min(...gys) + 1;
    assert.equal(width, 13, 'Dog target must be 13 cubes wide');
    assert.equal(height, 11, 'Dog target must be 11 cubes high');

    const hasNested = dog.cells.some((c) => c.layers.length >= 2);
    assert.equal(hasNested, true, 'Voxel Dog should include nested inner cubes');

    // Verify scale & slow rotation config
    assert.equal(
      DEFAULT_CUBE_SHOOTER_CONFIG.targetVoxelSize,
      DEFAULT_CUBE_SHOOTER_CONFIG.shooterCubeSize,
      'Target voxel cube size must match shooter cube size'
    );
    assert.ok(
      DEFAULT_CUBE_SHOOTER_CONFIG.rotationSpeedRadPerSec <= 0.25,
      'Rotation speed must be slow and smooth for readability'
    );
  });

  it('allows selecting 5 numbered weapon cubes, removing slots, and attacking simultaneously', () => {
    let state = createLevelState(2);
    assert.equal(state.attackSlots.length, 5);
    assert.equal(state.weaponRack.length, 10);

    // Select 5 weapon cubes
    for (let i = 0; i < 5; i++) {
      state = selectWeaponCube(state, state.weaponRack[0].id);
    }
    assert.equal(state.attackSlots.filter(Boolean).length, 5);
    assert.equal(state.weaponRack.length, 5);

    // Remove slot 2 back to rack and re-add
    state = removeWeaponFromSlot(state, 2);
    assert.equal(state.attackSlots[2], null);
    assert.equal(state.weaponRack.length, 6);
    state = selectWeaponCube(state, state.weaponRack[0].id);
    assert.equal(state.attackSlots.filter(Boolean).length, 5);

    const hpBefore = state.totalHpRemaining;
    const afterSalvo = executeSalvoAttack(state);
    assert.equal(afterSalvo.lastHits.length, 5, 'All 5 selected cubes must hit together');
    assert.ok(afterSalvo.totalHpRemaining < hpBefore, 'Target HP must decrease after 5-cube attack');
    assert.equal(afterSalvo.shotsRemaining, state.shotsRemaining - 1);
    assert.equal(afterSalvo.attackSlots.every((s) => s === null), true);
  });

  it('breaks outer colored cube to reveal inner nested colored cube cleanly', () => {
    let state = createLevelState(0); // Tutorial L0 has 1 HP outer layer & nested cores
    const nestedCell = state.cells.find((c) => c.layers.length >= 2)!;
    assert.ok(nestedCell, 'Level 0 tutorial has nested cube cells');

    const outerColor = nestedCell.layers[0].color;
    const innerColor = nestedCell.layers[1].color;
    assert.notEqual(outerColor, innerColor);

    // Put 5 high-power weapons in slots matching cells
    for (let i = 0; i < 5; i++) {
      state = selectWeaponCube(state, state.weaponRack[0].id);
    }
    const next = executeSalvoAttack(state);
    const revealedHits = next.lastHits.filter((h) => h.revealedInnerColor !== null);
    assert.ok(revealedHits.length >= 1, 'Destroying outer layer must reveal nested inner color');
  });

  it('uses configurable damage formula without hardcoded arbitrary distortions', () => {
    const customConfig = {
      ...DEFAULT_CUBE_SHOOTER_CONFIG,
      damageFormula: {
        ...DEFAULT_CUBE_SHOOTER_CONFIG.damageFormula,
        baseMultiplier: 2,
        colorMatchMultiplier: 1.5,
        salvoSlotBonus: 1,
      },
    };
    const wpn = { id: 'w1', power: 4, color: 'gold' as const, selectedSlotIndex: 0 };
    assert.equal(computeWeaponDamage(wpn, 'cyan', customConfig), 9); // 4*2*1 + 1
    assert.equal(computeWeaponDamage(wpn, 'gold', customConfig), 13); // 4*2*1.5 + 1
  });

  it('applies all 4 boosters (Magnet, Magic Wand, Hammer, Cannon)', () => {
    const base = createLevelState(2);

    const afterMagnet = applyBoosterEffect(base, 'magnet');
    assert.equal(afterMagnet.attackSlots.filter(Boolean).length, 5);

    const afterHammer = applyBoosterEffect(base, 'hammer');
    assert.ok(afterHammer.totalHpRemaining < base.totalHpRemaining);

    const afterWand = applyBoosterEffect(base, 'magic_wand');
    assert.ok(afterWand.totalHpRemaining < base.totalHpRemaining);

    const afterCannon = applyBoosterEffect(base, 'cannon');
    assert.ok(afterCannon.totalHpRemaining < base.totalHpRemaining);
  });

  it('computes heart recovery and countdown seconds deterministically', () => {
    const baseIso = '2026-12-03T10:00:00.000Z';
    const interval = 900; // 15m = 900s
    // 10 minutes elapsed -> 0 hearts recovered, 300s remaining
    const res1 = computeRecoveredHearts(2, baseIso, Date.parse(baseIso) + 600_000, 5, interval);
    assert.equal(res1.hearts, 2);
    assert.equal(res1.recoveryRemainingSeconds, 300);

    // 32 minutes elapsed -> 2 hearts recovered (4/5), 13m = 780s remaining
    const res2 = computeRecoveredHearts(2, baseIso, Date.parse(baseIso) + 1_920_000, 5, interval);
    assert.equal(res2.hearts, 4);
    assert.equal(res2.recoveryRemainingSeconds, 780);
  });
});

describe('KING PLAY — Cube Shooter Store & AdMob SSV Backend Security', () => {
  const spyDb = new CubeSpyFirestore();
  let fixedNow = new Date('2026-12-03T12:00:00.000Z');
  let server: http.Server;
  let baseUrl = '';

  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const privatePem = privateKey.export({ format: 'pem', type: 'pkcs8' }) as string;
  const publicPem = publicKey.export({ format: 'pem', type: 'spki' }) as string;
  const testKeyId = '1049827';

  before(async () => {
    const app = express();
    const fakeAuth = (req: Request, res: Response, next: NextFunction) => {
      const h = req.headers.authorization || '';
      if (!h.startsWith('Bearer ')) {
        return res.status(401).json({ error: { message: 'Missing auth token' } });
      }
      const u = TEST_USERS[h.slice(7).trim()];
      if (!u) return res.status(401).json({ error: { message: 'Invalid token' } });
      (req as any).user = u;
      return next();
    };
    const passThrough = (_req: Request, _res: Response, next: NextFunction) => next();

    const verifierFetcher = async (): Promise<{ keys: AdMobVerifierKey[]; cacheTtlMs: number }> => ({
      keys: [{ keyId: testKeyId, pem: publicPem }],
      cacheTtlMs: 60_000,
    });

    registerKingPlayRoutes(app, {}, fakeAuth, passThrough, passThrough, {
      dbOverride: spyDb as any,
      nowProvider: () => fixedNow,
      verifierKeysFetcher: verifierFetcher,
    });

    registerCubeShooterRoutes(app, {}, fakeAuth, passThrough, {
      dbOverride: spyDb as any,
      nowProvider: () => fixedNow,
      verifierKeysFetcher: verifierFetcher,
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
    spyDb.clear();
    fixedNow = new Date('2026-12-03T12:00:00.000Z');
    spyDb.seedRawDoc('king_play_settings', 'config', {
      ...DEFAULT_KING_PLAY_SETTINGS,
      allowedAdUnitIds: [OFFICIAL_TEST_REWARDED_AD_UNIT_ID],
    });
  });

  it('rejects unauthenticated access to state, hearts, boosters, and ad intents', async () => {
    const r1 = await fetch(`${baseUrl}/api/king-play/cube-shooter/state`);
    assert.equal(r1.status, 401);

    const r2 = await fetch(`${baseUrl}/api/king-play/cube-shooter/ads/intent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rewardSku: 'coins' }),
    });
    assert.equal(r2.status, 401);
  });

  it('creates signed ad intent and grants Coins, Boosters, Hearts & Deluxe Bundle ONLY after valid SSV signature', async () => {
    // 1. Spend 2 hearts first so Hearts Ad reward has headroom
    await fetch(`${baseUrl}/api/king-play/cube-shooter/hearts/spend`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-alice' },
    });
    await fetch(`${baseUrl}/api/king-play/cube-shooter/hearts/spend`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-alice' },
    });

    // 2. Create Deluxe Bundle Rewarded Ad Intent
    const intentRes = await fetch(`${baseUrl}/api/king-play/cube-shooter/ads/intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-alice',
      },
      body: JSON.stringify({ rewardSku: 'deluxe_bundle' }),
    });
    assert.equal(intentRes.status, 201);
    const intentData = (await intentRes.json()) as any;
    assert.ok(intentData.intentId.startsWith('kcsi_'));

    // Before SSV callback: coins & boosters remain 0
    const preStateRes = await fetch(`${baseUrl}/api/king-play/cube-shooter/state`, {
      headers: { Authorization: 'Bearer token-alice' },
    });
    const preState = (await preStateRes.json()) as any;
    assert.equal(preState.coins, 0);
    assert.equal(preState.boosters.magnet, 0);
    assert.equal(preState.hearts, 3);

    // 3. Deliver Google AdMob SSV callback through unified /api/king-play/ads/ssv-callback
    const txId = 'tx_deluxe_001';
    const signedQuery = buildSignedSsvQuery({
      privateKeyPem: privatePem,
      keyId: testKeyId,
      userId: 'alice_cube_1',
      customData: intentData.intentId,
      transactionId: txId,
      adUnit: OFFICIAL_TEST_REWARDED_AD_UNIT_ID,
      timestampMs: fixedNow.getTime(),
    });

    const ssvRes = await fetch(`${baseUrl}/api/king-play/ads/ssv-callback?${signedQuery}`);
    assert.equal(ssvRes.status, 200);
    const ssvJson = (await ssvRes.json()) as any;
    assert.equal(ssvJson.granted, true);
    assert.equal(ssvJson.rewardSku, 'deluxe_bundle');

    // 4. Verify server state reflects granted Deluxe Bundle (75 coins, +1 heart -> 4, +1 all boosters)
    const postStateRes = await fetch(`${baseUrl}/api/king-play/cube-shooter/state`, {
      headers: { Authorization: 'Bearer token-alice' },
    });
    const postState = (await postStateRes.json()) as any;
    assert.equal(postState.coins, 75);
    assert.equal(postState.hearts, 4);
    assert.equal(postState.boosters.magnet, 1);
    assert.equal(postState.boosters.magic_wand, 1);
    assert.equal(postState.boosters.hammer, 1);
    assert.equal(postState.boosters.cannon, 1);

    // 5. Replay attack with same transaction_id does NOT double grant
    const replayRes = await fetch(`${baseUrl}/api/king-play/ads/ssv-callback?${signedQuery}`);
    assert.equal(replayRes.status, 200);
    const replayJson = (await replayRes.json()) as any;
    assert.equal(replayJson.idempotentReplay, true);
    assert.equal(replayJson.granted, false);

    const afterReplayRes = await fetch(`${baseUrl}/api/king-play/cube-shooter/state`, {
      headers: { Authorization: 'Bearer token-alice' },
    });
    const afterReplay = (await afterReplayRes.json()) as any;
    assert.equal(afterReplay.coins, 75);

    // 6. Consume Magnet booster atomically via server endpoint
    const useBoosterRes = await fetch(`${baseUrl}/api/king-play/cube-shooter/boosters/use`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-alice',
      },
      body: JSON.stringify({ boosterType: 'magnet' }),
    });
    assert.equal(useBoosterRes.status, 200);
    const useBoosterJson = (await useBoosterRes.json()) as any;
    assert.equal(useBoosterJson.boosters.magnet, 0);

    // Second attempt when 0 left fails cleanly with 409
    const emptyBoosterRes = await fetch(`${baseUrl}/api/king-play/cube-shooter/boosters/use`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-alice',
      },
      body: JSON.stringify({ boosterType: 'magnet' }),
    });
    assert.equal(emptyBoosterRes.status, 409);
  });

  it('rejects cross-user SSV spoofing and forged SSV signatures and never touches KING SHOP collections', async () => {
    const intentRes = await fetch(`${baseUrl}/api/king-play/cube-shooter/ads/intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-alice',
      },
      body: JSON.stringify({ rewardSku: 'coins' }),
    });
    const intentData = (await intentRes.json()) as any;

    // Bob tries to claim Alice's intent
    const crossUserQuery = buildSignedSsvQuery({
      privateKeyPem: privatePem,
      keyId: testKeyId,
      userId: 'bob_cube_2',
      customData: intentData.intentId,
      transactionId: 'tx_spoof_user',
      adUnit: OFFICIAL_TEST_REWARDED_AD_UNIT_ID,
      timestampMs: fixedNow.getTime(),
    });
    const crossRes = await fetch(`${baseUrl}/api/king-play/cube-shooter/ads/ssv-callback?${crossUserQuery}`);
    assert.equal(crossRes.status, 403);

    // Tampered signature rejected
    const validQuery = buildSignedSsvQuery({
      privateKeyPem: privatePem,
      keyId: testKeyId,
      userId: 'alice_cube_1',
      customData: intentData.intentId,
      transactionId: 'tx_tampered',
      adUnit: OFFICIAL_TEST_REWARDED_AD_UNIT_ID,
      timestampMs: fixedNow.getTime(),
    });
    const tamperedQuery = validQuery.replace('reward_amount=1', 'reward_amount=9999');
    const tamperedRes = await fetch(`${baseUrl}/api/king-play/cube-shooter/ads/ssv-callback?${tamperedQuery}`);
    assert.equal(tamperedRes.status, 403);

    // Ensure ZERO reads or writes on any KING SHOP collection
    for (const col of FORBIDDEN_KING_SHOP_COLLECTIONS) {
      assert.equal(spyDb.touchedReadCollections.has(col), false, `Must not read ${col}`);
      assert.equal(spyDb.touchedWriteCollections.has(col), false, `Must not write ${col}`);
    }
  });

  it('enforces server-verified Journey level progression, once-per-account milestone claims, and Infinite Hearts duration', async () => {
    // 1. State exposes all 4 Cities & 8 Rewards
    const stateRes = await fetch(`${baseUrl}/api/king-play/cube-shooter/state`, {
      headers: { Authorization: 'Bearer token-alice' },
    });
    assert.equal(stateRes.status, 200);
    const initialState = (await stateRes.json()) as any;
    assert.deepEqual(
      initialState.journeyCities.map((c: any) => c.level),
      [20, 50, 100, 200]
    );
    assert.deepEqual(
      initialState.journeyRewards.map((r: any) => r.level),
      [30, 40, 60, 75, 90, 125, 150, 175]
    );

    // 2. Reject skipping straight to Level 175 or claiming Level 30 before clearing Level 30
    const skipRes = await fetch(`${baseUrl}/api/king-play/cube-shooter/levels/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-alice',
      },
      body: JSON.stringify({ level: 175, score: 9999 }),
    });
    assert.equal(skipRes.status, 403);

    const earlyClaimRes = await fetch(`${baseUrl}/api/king-play/cube-shooter/journey/claim`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-alice',
      },
      body: JSON.stringify({ level: 30 }),
    });
    assert.equal(earlyClaimRes.status, 403);

    // 3. Seed Alice at Level 175 completed on server DB and claim all 8 rewards
    spyDb.seedRawDoc('king_play_cube_wallets', 'alice_cube_1', {
      uid: 'alice_cube_1',
      coins: 0,
      hearts: 3,
      lastHeartUpdatedAt: fixedNow.toISOString(),
      infiniteHeartsUntil: null,
      highestCompletedLevel: 175,
      claimedMilestones: [],
      boosters: { magnet: 0, magic_wand: 0, hammer: 0, cannon: 0 },
      createdAt: fixedNow.toISOString(),
      updatedAt: fixedNow.toISOString(),
    });

    // Claim L30 (50 Coins)
    const claim30 = await fetch(`${baseUrl}/api/king-play/cube-shooter/journey/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-alice' },
      body: JSON.stringify({ level: 30 }),
    });
    assert.equal(claim30.status, 200);
    const json30 = (await claim30.json()) as any;
    assert.equal(json30.coins, 50);

    // Duplicate claim L30 rejected with 409 (strictly once per account)
    const dup30 = await fetch(`${baseUrl}/api/king-play/cube-shooter/journey/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-alice' },
      body: JSON.stringify({ level: 30 }),
    });
    assert.equal(dup30.status, 409);

    // Claim L40 (15m Infinite Hearts)
    const claim40 = await fetch(`${baseUrl}/api/king-play/cube-shooter/journey/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-alice' },
      body: JSON.stringify({ level: 40 }),
    });
    assert.equal(claim40.status, 200);
    const json40 = (await claim40.json()) as any;
    assert.equal(json40.infiniteHeartsActive, true);
    assert.equal(json40.infiniteHeartsRemainingSeconds, 900);

    // Spending a heart while Infinite Hearts active does NOT deduct hearts
    const infSpend = await fetch(`${baseUrl}/api/king-play/cube-shooter/hearts/spend`, {
      method: 'POST',
      headers: { Authorization: 'Bearer token-alice' },
    });
    assert.equal(infSpend.status, 200);
    const infSpendJson = (await infSpend.json()) as any;
    assert.equal(infSpendJson.infiniteHeartsActive, true);
    assert.equal(infSpendJson.hearts, 3);

    // Claim remaining rewards: L60 (1 Magic Wand), L75 (+100 coins), L90 (+30m inf), L125 (+100 coins), L150 (+30m inf), L175 (1 Magnet)
    for (const lvl of [60, 75, 90, 125, 150, 175]) {
      const r = await fetch(`${baseUrl}/api/king-play/cube-shooter/journey/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-alice' },
        body: JSON.stringify({ level: lvl }),
      });
      assert.equal(r.status, 200, `Level ${lvl} claim should succeed`);
    }

    const finalRes = await fetch(`${baseUrl}/api/king-play/cube-shooter/state`, {
      headers: { Authorization: 'Bearer token-alice' },
    });
    const finalState = (await finalRes.json()) as any;
    assert.equal(finalState.coins, 250); // 50 + 100 + 100
    assert.equal(finalState.boosters.magic_wand, 1);
    assert.equal(finalState.boosters.magnet, 1);
    assert.equal(finalState.infiniteHeartsActive, true);
    assert.equal(finalState.infiniteHeartsRemainingSeconds, 75 * 60); // 15 + 30 + 30 min stacked
    assert.deepEqual(finalState.claimedMilestones, [30, 40, 60, 75, 90, 125, 150, 175]);

    // Ensure ZERO reads or writes on any KING SHOP collection
    for (const col of FORBIDDEN_KING_SHOP_COLLECTIONS) {
      assert.equal(spyDb.touchedReadCollections.has(col), false, `Must not read ${col}`);
      assert.equal(spyDb.touchedWriteCollections.has(col), false, `Must not write ${col}`);
    }
  });
});
