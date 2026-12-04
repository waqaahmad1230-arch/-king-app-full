import assert from 'node:assert/strict';
import { generateKeyPairSync, sign as cryptoSign } from 'node:crypto';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  CUBE200_AIM_TOLERANCE,
  CUBE200_LANE_HALF_WIDTH,
  CUBE200_LANE_MOVE_HALF_SPAN,
  CUBE200_SLOT_COUNT,
  CUBE200_SLOT_LANES_X,
  CUBE200_TARGET_BASE_Y,
  CUBE200_TARGET_CENTER_Z,
  CUBE200_TURRET_HEAD_SIZE,
  CUBE200_TURRET_Y,
  CUBE200_TURRET_Z,
  CUBE200_VOXEL_SIZE,
  CUBE200_VOXEL_STEP,
} from '../src/components/games/Cube200Game/config/cube200Config.ts';
import {
  buildCube200LevelVoxels,
  getCube200LevelMetadata,
  getCube200LevelSpec,
  PAKISTAN_FIRST_20_SPECS,
} from '../src/components/games/Cube200Game/data/pakistanLevels.ts';
import {
  computeVoxelWorldCoords,
  createCube200LevelState,
  getSlotLaneBounds,
  inspectSlotFiringLane,
  selectShooterIntoSlot,
  stepCube200Simulation,
} from '../src/components/games/Cube200Game/engine/Cube200ShooterLogic.ts';
import {
  Cube200InventoryShooter,
  Cube200TargetCell,
} from '../src/components/games/Cube200Game/types.ts';
import { registerCube200Routes } from '../server/cube200Backend.ts';
import {
  DEFAULT_KING_PLAY_SETTINGS,
  OFFICIAL_TEST_REWARDED_AD_UNIT_ID,
  registerKingPlayRoutes,
  type AdMobVerifierKey,
  type KingPlayVerifiedUser,
} from '../server/kingPlayBackend.ts';

const TEST_USERS: Record<string, KingPlayVerifiedUser> = {
  'token-alice': { uid: 'alice_c200_1', email: 'alice200@example.com', emailVerified: true, name: 'Alice' },
  'token-bob': { uid: 'bob_c200_2', email: 'bob200@example.com', emailVerified: true, name: 'Bob' },
};

const FORBIDDEN_COLLECTIONS = [
  'king_shop_wallets',
  'king_shop_transactions',
  'king_shop_settings',
  'king_shop_orders',
  'catalog_products',
  'king_play_cube_wallets',
  'king_play_cube_ad_intents',
  'king_play_cube_ssv_events',
  'king_play_cube_limits',
  'king_play_cube_audit_logs',
];

class Cube200SpyFirestore {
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

describe('200 Level Cube Game — Isolated Shooter Mechanics & Pakistan Stages', () => {
  it('enforces level-wise active shooter slot count (Level 1 = 1 slot, Level 2 = 2 slots, Level 5 = 5 slots)', () => {
    let stateL1 = createCube200LevelState(1);
    const res1 = selectShooterIntoSlot(stateL1, 0);
    assert.equal(res1.placedSlotIndex, 0);
    const overflow1 = selectShooterIntoSlot(res1.state, 0);
    assert.equal(overflow1.placedSlotIndex, null); // level 1 has only 1 slot

    let stateL5 = createCube200LevelState(5);
    for (let i = 0; i < 5; i++) {
      const res = selectShooterIntoSlot(stateL5, 0);
      assert.equal(res.placedSlotIndex, i);
      stateL5 = res.state;
    }
    const overflow5 = selectShooterIntoSlot(stateL5, 0);
    assert.equal(overflow5.placedSlotIndex, null); // level 5 has 5 slots
  });

  it('verifies independent firing, tracking, blocking, and single-cube destruction across ALL 5 shooter positions at Level 5', () => {
    // Test all 5 shooter slots (0=Leftmost, 1=Second, 2=Center, 3=Fourth, 4=Rightmost) at Level 5
    for (let slotIdx = 0; slotIdx < CUBE200_SLOT_COUNT; slotIdx++) {
      const laneBounds = getSlotLaneBounds(slotIdx, 5);
      const targetWorldX = laneBounds.centerX;

      const voxels: Cube200TargetCell[] = [
        {
          id: `target_slot_${slotIdx}`,
          gx: Math.round(targetWorldX / CUBE200_VOXEL_STEP),
          gy: 0,
          gz: 0,
          layers: [{ color: 'gold', hp: 1, maxHp: 1 }],
          activeLayerIdx: 0,
          destroyed: false,
        },
      ];

      const deck: Cube200InventoryShooter[] = Array.from({ length: slotIdx + 1 }, (_, idx) => ({
        id: `dummy_${idx}`,
        color: 'cyan',
        ammo: 1,
        maxAmmo: 1,
        waveHint: 0,
      }));
      deck[slotIdx] = {
        id: `shooter_${slotIdx}`,
        color: 'gold',
        ammo: 2,
        maxAmmo: 2,
        waveHint: 0,
      };

      let state = createCube200LevelState(5, { overrideVoxels: voxels, overrideDeck: deck });
      state = { ...state, metadata: { ...state.metadata, targetRotationSpeed: 0, lateralOscillationAmp: 0 } };

      for (let s = 0; s <= slotIdx; s++) {
        state = selectShooterIntoSlot(state, 0).state;
      }

      // Step simulation: each slot independently calculates its lane and fires at its matching target
      const simRes = stepCube200Simulation(state, 200);
      const slotShot = simRes.newShots.find((sh) => sh.slotIndex === slotIdx);
      assert.ok(slotShot, `Shooter at Slot ${slotIdx + 1} (X=${laneBounds.centerX}) must fire successfully`);
      assert.equal(slotShot.targetCellId, `target_slot_${slotIdx}`);
      assert.equal(simRes.state.voxels.find((v) => v.id === `target_slot_${slotIdx}`)?.destroyed, true);
    }
  });

  it('handles left and right side shooters across offsets, ignores out-of-lane center cubes, blocks on different color, and syncs target rotation/Y movement', () => {
    for (const sideSlot of [0, 4]) {
      const slotX = CUBE200_SLOT_LANES_X[sideSlot];
      const offsetTargetX = slotX + (sideSlot === 0 ? 0.14 : -0.14);
      const gxSide = Math.round(offsetTargetX / CUBE200_VOXEL_STEP);

      const voxels: Cube200TargetCell[] = [
        {
          id: `side_${sideSlot}_target`,
          gx: gxSide,
          gy: 0,
          gz: -2,
          layers: [{ color: 'gold', hp: 1, maxHp: 1 }],
          activeLayerIdx: 0,
          destroyed: false,
        },
        {
          id: `side_${sideSlot}_blocker`,
          gx: gxSide,
          gy: 0,
          gz: 2,
          layers: [{ color: 'cyan', hp: 1, maxHp: 1 }],
          activeLayerIdx: 0,
          destroyed: false,
        },
        {
          // Exposed gold cube in the center lane — side shooter must NOT chase center!
          id: 'center_distractor',
          gx: 0,
          gy: 0,
          gz: 2,
          layers: [{ color: 'gold', hp: 1, maxHp: 1 }],
          activeLayerIdx: 0,
          destroyed: false,
        },
      ];

      const deck: Cube200InventoryShooter[] = Array.from({ length: sideSlot + 1 }, (_, i) => ({
        id: `pad_${sideSlot}_${i}`,
        color: i === sideSlot ? 'gold' : 'emerald',
        ammo: 2,
        maxAmmo: 2,
        waveHint: 0,
      }));

      let state = createCube200LevelState(5, { overrideVoxels: voxels, overrideDeck: deck });
      state = {
        ...state,
        targetYawRad: 0,
        targetOffsetY: CUBE200_TARGET_BASE_Y + 0.35,
        metadata: { ...state.metadata, targetRotationSpeed: 0, lateralOscillationAmp: 0 },
      };
      for (let i = 0; i <= sideSlot; i++) {
        state = selectShooterIntoSlot(state, 0).state;
      }

      // Blocked in its own lane -> must pause with 0 shots and 0 ammo wasted, and must stay in own lane (not drift to center)
      const step1 = stepCube200Simulation(state, 200);
      state = step1.state;
      assert.equal(step1.newShots.length, 0);
      assert.equal(state.slots[sideSlot]?.status, 'blocked');
      assert.equal(state.slots[sideSlot]?.ammo, 2);
      assert.ok(Math.abs((state.slots[sideSlot]?.currentX ?? 0) - slotX) <= CUBE200_LANE_MOVE_HALF_SPAN + 0.001);

      // Clear blocker -> side shooter automatically resumes, aims at exact world Y, and destroys matching side cube!
      state.voxels[1].destroyed = true;
      const step2 = stepCube200Simulation(state, 250);
      state = step2.state;
      const shot = step2.newShots.find((s) => s.slotIndex === sideSlot);
      assert.ok(shot, `Side slot ${sideSlot + 1} must resume automatically when matching target is exposed`);
      assert.equal(shot.targetCellId, `side_${sideSlot}_target`);
      assert.ok(Math.abs(shot.targetWorldY - (CUBE200_TARGET_BASE_Y + 0.35)) < 0.001);
      assert.equal(state.voxels[0].destroyed, true);
      assert.equal(state.voxels[2].destroyed, false, 'Side shooter must not shoot center distractor cube');
    }

    // Verify rotation brings a rotated cube into Slot 4's lane and fires cleanly
    const rotatedVox: Cube200TargetCell[] = [
      {
        id: 'rot_gold',
        gx: 0,
        gy: 0,
        gz: Math.round(CUBE200_SLOT_LANES_X[4] / CUBE200_VOXEL_STEP),
        layers: [{ color: 'gold', hp: 1, maxHp: 1 }],
        activeLayerIdx: 0,
        destroyed: false,
      },
    ];
    const deckRot: Cube200InventoryShooter[] = Array.from({ length: 5 }, (_, i) => ({
      id: `r_${i}`,
      color: i === 4 ? 'gold' : 'violet',
      ammo: 1,
      maxAmmo: 1,
      waveHint: 0,
    }));
    let rotState = createCube200LevelState(5, { overrideVoxels: rotatedVox, overrideDeck: deckRot });
    rotState = {
      ...rotState,
      targetYawRad: Math.PI / 2,
      metadata: { ...rotState.metadata, targetRotationSpeed: 0, lateralOscillationAmp: 0 },
    };
    for (let i = 0; i < 5; i++) rotState = selectShooterIntoSlot(rotState, 0).state;
    const rotStep = stepCube200Simulation(rotState, 200);
    const rotShot = rotStep.newShots.find((s) => s.slotIndex === 4);
    assert.ok(rotShot, 'Slot 4 must fire at matching cube rotated into right lane via yaw = PI/2');
  });

  it('maintains restored small rotating target cubes (0.11) and clear foreground/target vertical-depth separation', () => {
    assert.ok(CUBE200_VOXEL_SIZE >= 0.10 && CUBE200_VOXEL_SIZE <= 0.13);
    assert.ok(CUBE200_VOXEL_SIZE < CUBE200_TURRET_HEAD_SIZE * 0.65);
    assert.ok(CUBE200_TURRET_Y < CUBE200_TARGET_BASE_Y - 1.5);
    assert.ok(CUBE200_TURRET_Z > CUBE200_TARGET_CENTER_Z + 4.0);
  });

  it('provides all 20 exact Pakistan stages plus deterministic progression up to Level 200', () => {
    assert.equal(PAKISTAN_FIRST_20_SPECS.length, 20);
    assert.equal(getCube200LevelSpec(1).title, 'Karachi — Dog');
    assert.equal(getCube200LevelSpec(1).isTutorial, true);
    assert.equal(getCube200LevelSpec(10).title, 'Murree — Wolf (Boss)');
    assert.equal(getCube200LevelSpec(10).isBoss, true);
    assert.equal(getCube200LevelSpec(20).title, 'Pakistan Finale — Giant Pakistan Eagle');
    assert.equal(getCube200LevelSpec(20).isBoss, true);

    const l150 = getCube200LevelMetadata(150);
    assert.equal(l150.level, 150);
    assert.equal(l150.isBoss, true);
    const l200 = getCube200LevelMetadata(200);
    assert.equal(l200.level, 200);
    assert.equal(l200.isBoss, true);
    assert.ok(buildCube200LevelVoxels(200).length > buildCube200LevelVoxels(1).length);
  });
});

describe('200 Level Cube Game — Isolated Backend & AdMob SSV Security', () => {
  const spyDb = new Cube200SpyFirestore();
  let server: http.Server;
  let baseUrl = '';
  let nowDate = new Date('2026-12-03T12:00:00.000Z');

  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const TEST_KEY_ID = '987654321';

  const verifierKeysFetcher = async (): Promise<{ keys: AdMobVerifierKey[] }> => ({
    keys: [{ keyId: TEST_KEY_ID, pem: publicPem }],
  });

  function buildSignedSsvQuery(params: Record<string, string | number>): string {
    const orderedKeys = Object.keys(params).filter(
      (k) => k !== 'signature' && k !== 'key_id'
    );
    const unsigned = orderedKeys
      .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(params[k]))}`)
      .join('&');
    const signature = cryptoSign('sha256', Buffer.from(unsigned, 'utf8'), privateKey)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
    return `${unsigned}&signature=${encodeURIComponent(signature)}&key_id=${encodeURIComponent(TEST_KEY_ID)}`;
  }

  before(async () => {
    const app = express();
    const fakeAuth = (req: Request, res: Response, next: NextFunction) => {
      const authHeader = String(req.headers.authorization || '');
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const user = TEST_USERS[token];
      if (!user) return res.status(401).json({ ok: false, error: { message: 'Unauthorized' } });
      (req as any).user = user;
      next();
    };
    const passThrough = (_req: Request, _res: Response, next: NextFunction) => next();

    registerKingPlayRoutes(app, null, fakeAuth, passThrough, passThrough, {
      dbOverride: spyDb as any,
      nowProvider: () => nowDate,
      verifierKeysFetcher,
    });
    registerCube200Routes(app, null, fakeAuth, passThrough, {
      dbOverride: spyDb as any,
      nowProvider: () => nowDate,
      verifierKeysFetcher,
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as any;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(() => {
    spyDb.clear();
    nowDate = new Date('2026-12-03T12:00:00.000Z');
    spyDb.seedRawDoc('king_play_settings', 'config', {
      ...DEFAULT_KING_PLAY_SETTINGS,
      allowedAdUnitIds: [OFFICIAL_TEST_REWARDED_AD_UNIT_ID],
    });
  });

  it('enforces authentication on Cube200 endpoints and keeps existing collections untouched', async () => {
    const unauth = await fetch(`${baseUrl}/api/king-play/cube-200/state`);
    assert.equal(unauth.status, 401);

    const auth = await fetch(`${baseUrl}/api/king-play/cube-200/state`, {
      headers: { Authorization: 'Bearer token-alice' },
    });
    assert.equal(auth.status, 200);
    const body = (await auth.json()) as any;
    assert.equal(body.hearts, 5);
    assert.equal(body.coins, 0);

    for (const col of FORBIDDEN_COLLECTIONS) {
      assert.equal(spyDb.touchedWriteCollections.has(col), false, `Must not write ${col}`);
      assert.equal(spyDb.touchedReadCollections.has(col), false, `Must not read ${col}`);
    }
  });

  it('credits coins & boosters ONLY via verified AdMob SSV callback (`kc200_`) and blocks replay', async () => {
    const intentRes = await fetch(`${baseUrl}/api/king-play/cube-200/ads/intent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-alice',
      },
      body: JSON.stringify({ rewardSku: 'starter_pack' }),
    });
    assert.equal(intentRes.status, 201);
    const intentJson = (await intentRes.json()) as any;
    assert.ok(String(intentJson.intentId).startsWith('kc200_'));

    const qs = buildSignedSsvQuery({
      ad_network: '5450213213286189855',
      ad_unit: OFFICIAL_TEST_REWARDED_AD_UNIT_ID,
      custom_data: intentJson.intentId,
      reward_amount: 1,
      reward_item: 'starter_pack',
      timestamp: nowDate.getTime(),
      transaction_id: 'tx_c200_unique_001',
      user_id: TEST_USERS['token-alice'].uid,
    });

    const ssvRes = await fetch(`${baseUrl}/api/king-play/ads/ssv-callback?${qs}`);
    assert.equal(ssvRes.status, 200);
    const ssvBody = (await ssvRes.json()) as any;
    assert.equal(ssvBody.granted, true);
    assert.equal(ssvBody.wallet.coins, 75);
    assert.equal(ssvBody.wallet.boosters.magnet, 1);

    const replayRes = await fetch(`${baseUrl}/api/king-play/ads/ssv-callback?${qs}`);
    assert.equal(replayRes.status, 200);
    const replayBody = (await replayRes.json()) as any;
    assert.equal(replayBody.idempotentReplay, true);
    assert.equal(replayBody.granted, false);

    const bobUse = await fetch(`${baseUrl}/api/king-play/cube-200/boosters/use`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-bob',
      },
      body: JSON.stringify({ boosterType: 'magnet' }),
    });
    assert.equal(bobUse.status, 409);

    const aliceUse = await fetch(`${baseUrl}/api/king-play/cube-200/boosters/use`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-alice',
      },
      body: JSON.stringify({ boosterType: 'magnet' }),
    });
    assert.equal(aliceUse.status, 200);
    const aliceUseJson = (await aliceUse.json()) as any;
    assert.equal(aliceUseJson.boosters.magnet, 0);

    for (const col of FORBIDDEN_COLLECTIONS) {
      assert.equal(spyDb.touchedWriteCollections.has(col), false);
    }
  });

  it('enforces sequential level saving in king_play_cube200_progress', async () => {
    const skipRes = await fetch(`${baseUrl}/api/king-play/cube-200/levels/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-alice',
      },
      body: JSON.stringify({ level: 10, score: 5000 }),
    });
    assert.equal(skipRes.status, 403);

    const l1Res = await fetch(`${baseUrl}/api/king-play/cube-200/levels/complete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-alice',
      },
      body: JSON.stringify({ level: 1, score: 650 }),
    });
    assert.equal(l1Res.status, 200);
    const l1Json = (await l1Res.json()) as any;
    assert.equal(l1Json.highestCompletedLevel, 1);
  });
});
