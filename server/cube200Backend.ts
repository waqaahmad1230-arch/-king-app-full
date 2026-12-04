import { createPublicKey, randomBytes } from 'node:crypto';
import express from 'express';
import type { Express, RequestHandler } from 'express';
import { getFirestore } from 'firebase-admin/firestore';
import type { Firestore } from 'firebase-admin/firestore';
import {
  DEFAULT_KING_PLAY_SETTINGS,
  GOOGLE_ADMOB_VERIFIER_KEYS_URL,
  KING_PLAY_FIRESTORE_DB_ID,
  OFFICIAL_TEST_REWARDED_AD_UNIT_ID,
  extractSignedSsvParts,
  getKingPlayDateKey,
  isAdUnitMatch,
  sanitizeSafeDocId,
  validateStoredKingPlaySettings,
  verifyAdMobEcdsaSignature,
} from './kingPlayBackend';
import type {
  AdMobVerifierKey,
  KingPlaySettings,
  KingPlayVerifiedUser,
  ParsedSsvQuery,
} from './kingPlayBackend';

export type Cube200BoosterType = 'magnet' | 'wand' | 'hammer' | 'shuffle';
export type Cube200RewardSku =
  | 'coins'
  | 'hearts'
  | 'magnet'
  | 'wand'
  | 'hammer'
  | 'shuffle'
  | 'starter_pack';

export const ALLOWED_CUBE200_BOOSTERS: readonly Cube200BoosterType[] = [
  'magnet',
  'wand',
  'hammer',
  'shuffle',
] as const;

export const ALLOWED_CUBE200_REWARD_SKUS: readonly Cube200RewardSku[] = [
  'coins',
  'hearts',
  'magnet',
  'wand',
  'hammer',
  'shuffle',
  'starter_pack',
] as const;

export interface Cube200ShopRewardsConfig {
  coinsPerAd: number;
  heartsPerAd: number;
  boosterPerAd: number;
  maxHearts: number;
  recoveryIntervalSeconds: number;
  starterPack: {
    enabled: boolean;
    title: string;
    subtitle: string;
    rewardCoins: number;
    rewardHearts: number;
    boosters: Record<Cube200BoosterType, number>;
  };
}

export const DEFAULT_CUBE200_SHOP_CONFIG: Cube200ShopRewardsConfig = {
  coinsPerAd: 50,
  heartsPerAd: 2,
  boosterPerAd: 1,
  maxHearts: 5,
  recoveryIntervalSeconds: 900,
  starterPack: {
    enabled: true,
    title: 'Pakistan Expedition Booster Pack',
    subtitle: 'Rewarded-Ad Only • Coins + Heart + All 4 Tactical Boosters',
    rewardCoins: 75,
    rewardHearts: 1,
    boosters: {
      magnet: 1,
      wand: 1,
      hammer: 1,
      shuffle: 1,
    },
  },
};

export interface Cube200WalletDoc {
  uid: string;
  coins: number;
  hearts: number;
  lastHeartUpdatedAt: string;
  infiniteHeartsUntil: string | null;
  boosters: Record<Cube200BoosterType, number>;
  createdAt: string;
  updatedAt: string;
}

export interface Cube200ProgressDoc {
  uid: string;
  highestCompletedLevel: number;
  totalScore: number;
  bestScoresByLevel: Record<string, number>;
  completedLevels: number[];
  createdAt: string;
  updatedAt: string;
}

export interface Cube200RouteOptions {
  dbOverride?: Firestore;
  nowProvider?: () => Date;
  verifierKeysFetcher?: () => Promise<{ keys: AdMobVerifierKey[]; cacheTtlMs?: number }>;
  shopConfigOverride?: Partial<Cube200ShopRewardsConfig>;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

export function isValidCube200Booster(raw: unknown): raw is Cube200BoosterType {
  return typeof raw === 'string' && (ALLOWED_CUBE200_BOOSTERS as readonly string[]).includes(raw);
}

export function isValidCube200RewardSku(raw: unknown): raw is Cube200RewardSku {
  return typeof raw === 'string' && (ALLOWED_CUBE200_REWARD_SKUS as readonly string[]).includes(raw);
}

function getInfiniteHeartsStatus(
  infiniteHeartsUntil: string | null | undefined,
  nowMs: number
): { active: boolean; remainingSeconds: number; untilIso: string | null } {
  if (typeof infiniteHeartsUntil !== 'string' || !infiniteHeartsUntil) {
    return { active: false, remainingSeconds: 0, untilIso: null };
  }
  const endMs = Date.parse(infiniteHeartsUntil);
  if (!Number.isFinite(endMs) || endMs <= nowMs) {
    return { active: false, remainingSeconds: 0, untilIso: null };
  }
  return {
    active: true,
    remainingSeconds: Math.max(1, Math.ceil((endMs - nowMs) / 1000)),
    untilIso: new Date(endMs).toISOString(),
  };
}

export function computeCube200RecoveredHearts(
  currentHearts: number,
  lastHeartUpdatedAtIso: string,
  nowMs: number,
  maxHearts: number,
  recoveryIntervalSeconds: number
): {
  hearts: number;
  recoveryRemainingSeconds: number;
  nextHeartAt: string | null;
  newLastHeartUpdatedAt: string;
} {
  const clampedHearts = Math.max(0, Math.min(maxHearts, Math.floor(currentHearts)));
  if (clampedHearts >= maxHearts) {
    return {
      hearts: maxHearts,
      recoveryRemainingSeconds: 0,
      nextHeartAt: null,
      newLastHeartUpdatedAt: new Date(nowMs).toISOString(),
    };
  }

  const intervalMs = Math.max(10, recoveryIntervalSeconds) * 1000;
  const lastMs = Date.parse(lastHeartUpdatedAtIso);
  const safeLastMs = Number.isFinite(lastMs) ? Math.min(lastMs, nowMs) : nowMs;
  const elapsedMs = Math.max(0, nowMs - safeLastMs);
  const gained = Math.floor(elapsedMs / intervalMs);

  const nextHearts = Math.min(maxHearts, clampedHearts + gained);
  if (nextHearts >= maxHearts) {
    return {
      hearts: maxHearts,
      recoveryRemainingSeconds: 0,
      nextHeartAt: null,
      newLastHeartUpdatedAt: new Date(nowMs).toISOString(),
    };
  }

  const remainderMs = elapsedMs % intervalMs;
  const remainingMs = intervalMs - remainderMs;
  const nextUpdatedAtMs = safeLastMs + gained * intervalMs;

  return {
    hearts: nextHearts,
    recoveryRemainingSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
    nextHeartAt: new Date(nextUpdatedAtMs + intervalMs).toISOString(),
    newLastHeartUpdatedAt: new Date(nextUpdatedAtMs).toISOString(),
  };
}

function normalizeCube200Wallet(
  uid: string,
  raw: Record<string, any> | undefined,
  nowMs: number,
  cfg: Cube200ShopRewardsConfig
): Cube200WalletDoc & {
  recoveryRemainingSeconds: number;
  nextHeartAt: string | null;
  infiniteHeartsActive: boolean;
  infiniteHeartsRemainingSeconds: number;
} {
  const nowIso = new Date(nowMs).toISOString();
  const baseHearts =
    raw && typeof raw.hearts === 'number' && Number.isFinite(raw.hearts)
      ? raw.hearts
      : cfg.maxHearts;
  const lastUpdated =
    raw && typeof raw.lastHeartUpdatedAt === 'string' && raw.lastHeartUpdatedAt
      ? raw.lastHeartUpdatedAt
      : nowIso;

  const recovery = computeCube200RecoveredHearts(
    baseHearts,
    lastUpdated,
    nowMs,
    cfg.maxHearts,
    cfg.recoveryIntervalSeconds
  );

  const infStatus = getInfiniteHeartsStatus(raw?.infiniteHeartsUntil, nowMs);
  const rawBoosters = isPlainObject(raw?.boosters) ? raw.boosters : {};

  return {
    uid,
    coins: Math.max(0, Math.floor(Number(raw?.coins) || 0)),
    hearts: recovery.hearts,
    lastHeartUpdatedAt: recovery.newLastHeartUpdatedAt,
    infiniteHeartsUntil: infStatus.untilIso,
    boosters: {
      magnet: Math.max(0, Math.floor(Number(rawBoosters.magnet) || 0)),
      wand: Math.max(0, Math.floor(Number(rawBoosters.wand) || 0)),
      hammer: Math.max(0, Math.floor(Number(rawBoosters.hammer) || 0)),
      shuffle: Math.max(0, Math.floor(Number(rawBoosters.shuffle) || 0)),
    },
    createdAt: typeof raw?.createdAt === 'string' && raw.createdAt ? raw.createdAt : nowIso,
    updatedAt: nowIso,
    recoveryRemainingSeconds: recovery.recoveryRemainingSeconds,
    nextHeartAt: recovery.nextHeartAt,
    infiniteHeartsActive: infStatus.active,
    infiniteHeartsRemainingSeconds: infStatus.remainingSeconds,
  };
}

function normalizeCube200Progress(
  uid: string,
  raw: Record<string, any> | undefined,
  nowMs: number
): Cube200ProgressDoc {
  const nowIso = new Date(nowMs).toISOString();
  const highestCompletedLevel =
    raw && typeof raw.highestCompletedLevel === 'number' && Number.isFinite(raw.highestCompletedLevel)
      ? Math.max(0, Math.min(200, Math.floor(raw.highestCompletedLevel)))
      : 0;
  const totalScore = Math.max(0, Math.floor(Number(raw?.totalScore) || 0));

  const bestScoresByLevel: Record<string, number> = {};
  if (isPlainObject(raw?.bestScoresByLevel)) {
    for (const [k, v] of Object.entries(raw.bestScoresByLevel)) {
      const lvl = Number(k);
      const val = Number(v);
      if (Number.isInteger(lvl) && lvl >= 1 && lvl <= 200 && Number.isFinite(val) && val >= 0) {
        bestScoresByLevel[String(lvl)] = Math.floor(val);
      }
    }
  }

  const completedLevels = Array.isArray(raw?.completedLevels)
    ? Array.from(
        new Set(
          raw.completedLevels.filter(
            (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 200
          )
        )
      ).sort((a, b) => a - b)
    : [];

  return {
    uid,
    highestCompletedLevel,
    totalScore,
    bestScoresByLevel,
    completedLevels,
    createdAt: typeof raw?.createdAt === 'string' && raw.createdAt ? raw.createdAt : nowIso,
    updatedAt: nowIso,
  };
}

export interface Cube200SsvFulfillInput {
  intentId: string;
  transactionId: string;
  userId: string;
  adUnit: string;
  adNetwork: string;
  rewardItem: string;
  rewardAmount: number;
  keyId: string | number;
  timestampMs: number;
  now: Date;
  settings: KingPlaySettings;
  shopConfig?: Cube200ShopRewardsConfig;
}

/**
 * Authoritative transactional AdMob SSV fulfillment for 200 Level Cube Game.
 * Must ONLY be invoked AFTER cryptographic ECDSA signature, timestamp skew, and allowlisted ad_unit are verified.
 */
export async function fulfillCube200SsvCallback(
  db: Firestore,
  input: Cube200SsvFulfillInput
): Promise<{ status: number; body: Record<string, any> }> {
  const cfg = input.shopConfig || DEFAULT_CUBE200_SHOP_CONFIG;
  const nowMs = input.now.getTime();
  const nowIso = input.now.toISOString();

  const ssvEventRef = db.collection('king_play_cube200_ssv_events').doc(input.transactionId);
  const intentRef = db.collection('king_play_cube200_ad_intents').doc(input.intentId);
  const walletRef = db.collection('king_play_cube200_wallets').doc(input.userId);
  const auditRef = db.collection('king_play_cube200_audit_logs').doc();

  const txOutcome = await db.runTransaction(async (tx) => {
    const [ssvSnap, intentSnap, walletSnap] = await Promise.all([
      tx.get(ssvEventRef),
      tx.get(intentRef),
      tx.get(walletRef),
    ]);

    if (ssvSnap.exists) {
      return {
        ok: true as const,
        status: 200,
        idempotentReplay: true,
        granted: false,
        rewardSku: String(ssvSnap.data()?.rewardSku || ''),
      };
    }

    if (!intentSnap.exists) {
      return {
        ok: false as const,
        status: 404,
        code: 'INTENT_NOT_FOUND',
        message: 'Cube200 ad intent does not exist.',
      };
    }

    const intentData = intentSnap.data()!;
    if (intentData.uid !== input.userId) {
      return {
        ok: false as const,
        status: 403,
        code: 'USER_MISMATCH',
        message: 'SSV user_id does not match intent owner.',
      };
    }

    if (!isAdUnitMatch(input.adUnit, String(intentData.adUnitId || ''))) {
      return {
        ok: false as const,
        status: 403,
        code: 'INTENT_AD_UNIT_MISMATCH',
        message: 'SSV ad_unit does not match intent ad unit.',
      };
    }

    if (intentData.status !== 'pending') {
      return {
        ok: false as const,
        status: 409,
        code: 'INTENT_NOT_PENDING',
        message: `Intent is already ${intentData.status}.`,
      };
    }

    if (typeof intentData.expiresAt !== 'string' || intentData.expiresAt <= nowIso) {
      tx.update(intentRef, { status: 'expired' });
      return {
        ok: false as const,
        status: 410,
        code: 'INTENT_EXPIRED',
        message: 'Ad intent expired before SSV completion.',
      };
    }

    const rewardSku = intentData.rewardSku as Cube200RewardSku;
    if (!isValidCube200RewardSku(rewardSku)) {
      return {
        ok: false as const,
        status: 400,
        code: 'INVALID_REWARD_SKU',
        message: 'Unsupported reward SKU.',
      };
    }

    if (rewardSku === 'starter_pack' && !cfg.starterPack.enabled) {
      return {
        ok: false as const,
        status: 403,
        code: 'BUNDLE_DISABLED',
        message: 'Starter rewarded-ad pack is currently disabled.',
      };
    }

    const dateKey = getKingPlayDateKey(input.now, input.settings.timezone);
    const limitRef = db.collection('king_play_cube200_limits').doc(`${input.userId}_${dateKey}`);
    const limitSnap = await tx.get(limitRef);
    const limitData = limitSnap.exists ? limitSnap.data() || {} : {};
    const verifiedToday = Math.max(0, Number(limitData.verifiedCount) || 0);

    if (verifiedToday >= input.settings.dailyLimitPerUser) {
      return {
        ok: false as const,
        status: 429,
        code: 'DAILY_LIMIT_REACHED',
        message: `Daily rewarded ad limit reached (${verifiedToday}/${input.settings.dailyLimitPerUser}).`,
      };
    }

    const currentWallet = normalizeCube200Wallet(
      input.userId,
      walletSnap.exists ? walletSnap.data() : undefined,
      nowMs,
      cfg
    );

    const grantedSummary: Record<string, number> = {};
    let nextCoins = currentWallet.coins;
    let nextHearts = currentWallet.hearts;
    const nextBoosters = { ...currentWallet.boosters };

    if (rewardSku === 'coins') {
      nextCoins += cfg.coinsPerAd;
      grantedSummary.coins = cfg.coinsPerAd;
    } else if (rewardSku === 'hearts') {
      nextHearts = Math.min(cfg.maxHearts, currentWallet.hearts + cfg.heartsPerAd);
      grantedSummary.hearts = Math.max(0, nextHearts - currentWallet.hearts);
    } else if (
      rewardSku === 'magnet' ||
      rewardSku === 'wand' ||
      rewardSku === 'hammer' ||
      rewardSku === 'shuffle'
    ) {
      nextBoosters[rewardSku] += cfg.boosterPerAd;
      grantedSummary[rewardSku] = cfg.boosterPerAd;
    } else if (rewardSku === 'starter_pack') {
      nextCoins += cfg.starterPack.rewardCoins;
      nextHearts = Math.min(cfg.maxHearts, currentWallet.hearts + cfg.starterPack.rewardHearts);
      nextBoosters.magnet += cfg.starterPack.boosters.magnet;
      nextBoosters.wand += cfg.starterPack.boosters.wand;
      nextBoosters.hammer += cfg.starterPack.boosters.hammer;
      nextBoosters.shuffle += cfg.starterPack.boosters.shuffle;
      grantedSummary.coins = cfg.starterPack.rewardCoins;
      grantedSummary.hearts = Math.max(0, nextHearts - currentWallet.hearts);
      grantedSummary.magnet = cfg.starterPack.boosters.magnet;
      grantedSummary.wand = cfg.starterPack.boosters.wand;
      grantedSummary.hammer = cfg.starterPack.boosters.hammer;
      grantedSummary.shuffle = cfg.starterPack.boosters.shuffle;
    }

    tx.set(
      walletRef,
      {
        uid: input.userId,
        coins: nextCoins,
        hearts: nextHearts,
        lastHeartUpdatedAt:
          nextHearts >= cfg.maxHearts ? nowIso : currentWallet.lastHeartUpdatedAt,
        infiniteHeartsUntil: currentWallet.infiniteHeartsUntil,
        boosters: nextBoosters,
        createdAt: currentWallet.createdAt,
        updatedAt: nowIso,
      },
      { merge: true }
    );

    tx.set(ssvEventRef, {
      transactionId: input.transactionId,
      intentId: input.intentId,
      uid: input.userId,
      gameId: 'cube-200-game',
      rewardSku,
      grantedSummary,
      adNetwork: input.adNetwork,
      adUnit: input.adUnit,
      expectedAdUnitId: intentData.adUnitId,
      rewardItem: input.rewardItem,
      rewardAmount: input.rewardAmount,
      keyId: input.keyId,
      signatureVerified: true,
      timestampMs: input.timestampMs,
      processedAt: nowIso,
    });

    tx.update(intentRef, {
      status: 'verified',
      ssvTransactionId: input.transactionId,
      grantedSummary,
      verifiedAt: nowIso,
    });

    tx.set(
      limitRef,
      {
        uid: input.userId,
        dateKey,
        verifiedCount: verifiedToday + 1,
        lastVerifiedAt: nowIso,
        updatedAt: nowIso,
      },
      { merge: true }
    );

    tx.set(auditRef, {
      id: auditRef.id,
      eventType: 'cube200_ssv_verified',
      actorUid: input.userId,
      intentId: input.intentId,
      transactionId: input.transactionId,
      rewardSku,
      grantedSummary,
      createdAt: nowIso,
    });

    return {
      ok: true as const,
      status: 200,
      idempotentReplay: false,
      granted: true,
      rewardSku,
      grantedSummary,
      wallet: {
        coins: nextCoins,
        hearts: nextHearts,
        boosters: nextBoosters,
      },
    };
  });

  if (!txOutcome.ok) {
    return {
      status: txOutcome.status,
      body: {
        ok: false,
        code: txOutcome.code,
        error: { message: txOutcome.message },
      },
    };
  }

  return {
    status: 200,
    body: txOutcome,
  };
}

export function registerCube200Routes(
  app: Express,
  adminApp: any,
  authenticateFirebaseToken: RequestHandler,
  generalApiRateLimiter: RequestHandler,
  options: Cube200RouteOptions = {}
) {
  const getDb = (): Firestore => options.dbOverride || getFirestore(adminApp, KING_PLAY_FIRESTORE_DB_ID);
  const getNow = (): Date => (options.nowProvider ? options.nowProvider() : new Date());
  const jsonParser = express.json({ limit: '16kb' });

  const shopConfig: Cube200ShopRewardsConfig = {
    ...DEFAULT_CUBE200_SHOP_CONFIG,
    ...(options.shopConfigOverride || {}),
    starterPack: {
      ...DEFAULT_CUBE200_SHOP_CONFIG.starterPack,
      ...(options.shopConfigOverride?.starterPack || {}),
      boosters: {
        ...DEFAULT_CUBE200_SHOP_CONFIG.starterPack.boosters,
        ...(options.shopConfigOverride?.starterPack?.boosters || {}),
      },
    },
  };

  let verifierKeyCache: { keysById: Map<string, string>; expiresAtMs: number } | null = null;

  async function resolveVerifierKey(keyId: string, nowMs: number): Promise<string | null> {
    if (verifierKeyCache && nowMs < verifierKeyCache.expiresAtMs && verifierKeyCache.keysById.has(keyId)) {
      return verifierKeyCache.keysById.get(keyId) || null;
    }

    try {
      let keys: AdMobVerifierKey[] = [];
      let ttlMs = 6 * 60 * 60 * 1000;
      if (options.verifierKeysFetcher) {
        const res = await options.verifierKeysFetcher();
        keys = res.keys || [];
        if (res.cacheTtlMs) ttlMs = res.cacheTtlMs;
      } else {
        const resp = await fetch(GOOGLE_ADMOB_VERIFIER_KEYS_URL, { headers: { Accept: 'application/json' } });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const json = (await resp.json()) as { keys?: AdMobVerifierKey[] };
        keys = json.keys || [];
      }

      const map = new Map<string, string>();
      for (const item of keys) {
        if (!item || item.keyId === undefined || typeof item.pem !== 'string') continue;
        const cleanPem = item.pem.trim();
        try {
          createPublicKey(cleanPem);
          map.set(String(item.keyId).trim(), cleanPem);
        } catch {}
      }
      verifierKeyCache = { keysById: map, expiresAtMs: nowMs + ttlMs };
      return map.get(keyId) || null;
    } catch {
      return verifierKeyCache?.keysById.get(keyId) || null;
    }
  }

  async function loadKingPlaySettingsSafe(db: Firestore): Promise<KingPlaySettings> {
    try {
      const snap = await db.collection('king_play_settings').doc('config').get();
      if (!snap.exists) return { ...DEFAULT_KING_PLAY_SETTINGS };
      return validateStoredKingPlaySettings(snap.data());
    } catch {
      return { ...DEFAULT_KING_PLAY_SETTINGS };
    }
  }

  function buildShopCatalogPayload() {
    return {
      coins: { label: `+${shopConfig.coinsPerAd} Coins`, amount: shopConfig.coinsPerAd, sku: 'coins' as const },
      hearts: { label: `+${shopConfig.heartsPerAd} Hearts`, amount: shopConfig.heartsPerAd, sku: 'hearts' as const },
      magnet: { label: `+${shopConfig.boosterPerAd} Magnet`, amount: shopConfig.boosterPerAd, sku: 'magnet' as const },
      wand: { label: `+${shopConfig.boosterPerAd} Color Wand`, amount: shopConfig.boosterPerAd, sku: 'wand' as const },
      hammer: { label: `+${shopConfig.boosterPerAd} Breaker Hammer`, amount: shopConfig.boosterPerAd, sku: 'hammer' as const },
      shuffle: { label: `+${shopConfig.boosterPerAd} Deck Shuffle`, amount: shopConfig.boosterPerAd, sku: 'shuffle' as const },
      starter_pack: {
        ...shopConfig.starterPack,
        sku: 'starter_pack' as const,
      },
    };
  }

  // 1. GET /api/king-play/cube-200/state
  app.get(
    '/api/king-play/cube-200/state',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    async (req, res) => {
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const db = getDb();
        const now = getNow();
        const nowMs = now.getTime();

        const [settings, walletSnap, progressSnap] = await Promise.all([
          loadKingPlaySettingsSafe(db),
          db.collection('king_play_cube200_wallets').doc(user.uid).get(),
          db.collection('king_play_cube200_progress').doc(user.uid).get(),
        ]);

        const dateKey = getKingPlayDateKey(now, settings.timezone);
        const limitSnap = await db.collection('king_play_cube200_limits').doc(`${user.uid}_${dateKey}`).get();
        const verifiedToday = Math.max(0, Number(limitSnap.data()?.verifiedCount) || 0);

        const wallet = normalizeCube200Wallet(
          user.uid,
          walletSnap.exists ? walletSnap.data() : undefined,
          nowMs,
          shopConfig
        );

        const progress = normalizeCube200Progress(
          user.uid,
          progressSnap.exists ? progressSnap.data() : undefined,
          nowMs
        );

        if (!walletSnap.exists || wallet.hearts !== walletSnap.data()?.hearts) {
          await db.collection('king_play_cube200_wallets').doc(user.uid).set(
            {
              uid: user.uid,
              coins: wallet.coins,
              hearts: wallet.hearts,
              lastHeartUpdatedAt: wallet.lastHeartUpdatedAt,
              infiniteHeartsUntil: wallet.infiniteHeartsUntil,
              boosters: wallet.boosters,
              createdAt: wallet.createdAt,
              updatedAt: wallet.updatedAt,
            },
            { merge: true }
          );
        }

        if (!progressSnap.exists) {
          await db.collection('king_play_cube200_progress').doc(user.uid).set(progress, { merge: true });
        }

        const adsAvailable =
          settings.enabled &&
          !settings.killSwitchActive &&
          settings.rewardedAdsEnabled !== false;

        return res.json({
          ok: true,
          uid: user.uid,
          authenticated: true,
          hearts: wallet.hearts,
          maxHearts: shopConfig.maxHearts,
          recoveryIntervalSeconds: shopConfig.recoveryIntervalSeconds,
          recoveryRemainingSeconds: wallet.recoveryRemainingSeconds,
          nextHeartAt: wallet.nextHeartAt,
          infiniteHeartsActive: wallet.infiniteHeartsActive,
          infiniteHeartsUntil: wallet.infiniteHeartsUntil,
          infiniteHeartsRemainingSeconds: wallet.infiniteHeartsRemainingSeconds,
          coins: wallet.coins,
          boosters: wallet.boosters,
          highestCompletedLevel: progress.highestCompletedLevel,
          totalScore: progress.totalScore,
          completedLevels: progress.completedLevels,
          adsAvailable,
          adUnitId: settings.allowedAdUnitIds[0] || OFFICIAL_TEST_REWARDED_AD_UNIT_ID,
          dailyAdStats: {
            verifiedToday,
            dailyLimit: settings.dailyLimitPerUser,
            cooldownSeconds: settings.cooldownSeconds,
          },
          shopRewards: buildShopCatalogPayload(),
        });
      } catch (err: any) {
        console.error('[Cube200] /state error:', err);
        return res.status(500).json({
          ok: false,
          code: 'STATE_LOAD_FAILED',
          error: { message: 'Failed to load Cube200 wallet state.' },
        });
      }
    }
  );

  // 2. POST /api/king-play/cube-200/hearts/spend
  app.post(
    '/api/king-play/cube-200/hearts/spend',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    jsonParser,
    async (req, res) => {
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const db = getDb();
        const now = getNow();
        const nowMs = now.getTime();
        const nowIso = now.toISOString();
        const walletRef = db.collection('king_play_cube200_wallets').doc(user.uid);

        const txResult = await db.runTransaction(async (tx) => {
          const walletSnap = await tx.get(walletRef);
          const wallet = normalizeCube200Wallet(
            user.uid,
            walletSnap.exists ? walletSnap.data() : undefined,
            nowMs,
            shopConfig
          );

          if (wallet.infiniteHeartsActive) {
            return {
              ok: true as const,
              hearts: wallet.hearts,
              maxHearts: shopConfig.maxHearts,
              recoveryRemainingSeconds: wallet.recoveryRemainingSeconds,
              nextHeartAt: wallet.nextHeartAt,
              infiniteHeartsActive: true,
              infiniteHeartsUntil: wallet.infiniteHeartsUntil,
              infiniteHeartsRemainingSeconds: wallet.infiniteHeartsRemainingSeconds,
            };
          }

          if (wallet.hearts <= 0) {
            return {
              ok: false as const,
              status: 409,
              code: 'INSUFFICIENT_HEARTS',
              message: 'No hearts remaining. Wait for recovery or watch a Rewarded Ad in the Shop.',
              recoveryRemainingSeconds: wallet.recoveryRemainingSeconds,
              nextHeartAt: wallet.nextHeartAt,
            };
          }

          const nextHearts = wallet.hearts - 1;
          const nextUpdatedAt = wallet.hearts === shopConfig.maxHearts ? nowIso : wallet.lastHeartUpdatedAt;
          const postRecovery = computeCube200RecoveredHearts(
            nextHearts,
            nextUpdatedAt,
            nowMs,
            shopConfig.maxHearts,
            shopConfig.recoveryIntervalSeconds
          );

          tx.set(
            walletRef,
            {
              uid: user.uid,
              coins: wallet.coins,
              hearts: nextHearts,
              lastHeartUpdatedAt: nextUpdatedAt,
              infiniteHeartsUntil: null,
              boosters: wallet.boosters,
              createdAt: wallet.createdAt,
              updatedAt: nowIso,
            },
            { merge: true }
          );

          return {
            ok: true as const,
            hearts: nextHearts,
            maxHearts: shopConfig.maxHearts,
            recoveryRemainingSeconds: postRecovery.recoveryRemainingSeconds,
            nextHeartAt: postRecovery.nextHeartAt,
            infiniteHeartsActive: false,
            infiniteHeartsUntil: null,
            infiniteHeartsRemainingSeconds: 0,
          };
        });

        if (!txResult.ok) {
          return res.status(txResult.status).json({
            ok: false,
            code: txResult.code,
            recoveryRemainingSeconds: txResult.recoveryRemainingSeconds,
            nextHeartAt: txResult.nextHeartAt,
            error: { message: txResult.message },
          });
        }

        return res.json(txResult);
      } catch (err: any) {
        console.error('[Cube200] /hearts/spend error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to spend heart.' } });
      }
    }
  );

  // 3. POST /api/king-play/cube-200/boosters/use
  app.post(
    '/api/king-play/cube-200/boosters/use',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    jsonParser,
    async (req, res) => {
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const body = isPlainObject(req.body) ? req.body : {};
        const boosterType = body.boosterType;
        if (!isValidCube200Booster(boosterType)) {
          return res.status(400).json({
            ok: false,
            code: 'INVALID_BOOSTER_TYPE',
            error: { message: 'Valid boosterType (magnet, wand, hammer, shuffle) is required.' },
          });
        }

        const db = getDb();
        const nowMs = getNow().getTime();
        const nowIso = new Date(nowMs).toISOString();
        const walletRef = db.collection('king_play_cube200_wallets').doc(user.uid);
        const auditRef = db.collection('king_play_cube200_audit_logs').doc();

        const txResult = await db.runTransaction(async (tx) => {
          const walletSnap = await tx.get(walletRef);
          const wallet = normalizeCube200Wallet(
            user.uid,
            walletSnap.exists ? walletSnap.data() : undefined,
            nowMs,
            shopConfig
          );

          const owned = wallet.boosters[boosterType];
          if (owned <= 0) {
            return {
              ok: false as const,
              status: 409,
              code: 'INSUFFICIENT_BOOSTER',
              message: `You have 0 ${boosterType} boosters. Watch a Rewarded Ad in the Shop to earn one.`,
            };
          }

          const nextBoosters = {
            ...wallet.boosters,
            [boosterType]: owned - 1,
          };

          tx.set(
            walletRef,
            {
              uid: user.uid,
              coins: wallet.coins,
              hearts: wallet.hearts,
              lastHeartUpdatedAt: wallet.lastHeartUpdatedAt,
              infiniteHeartsUntil: wallet.infiniteHeartsUntil,
              boosters: nextBoosters,
              createdAt: wallet.createdAt,
              updatedAt: nowIso,
            },
            { merge: true }
          );

          tx.set(auditRef, {
            id: auditRef.id,
            eventType: 'cube200_booster_used',
            actorUid: user.uid,
            boosterType,
            remainingCount: owned - 1,
            createdAt: nowIso,
          });

          return {
            ok: true as const,
            boosterType,
            boosters: nextBoosters,
          };
        });

        if (!txResult.ok) {
          return res.status(txResult.status).json({
            ok: false,
            code: txResult.code,
            error: { message: txResult.message },
          });
        }

        return res.json(txResult);
      } catch (err: any) {
        console.error('[Cube200] /boosters/use error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to consume booster.' } });
      }
    }
  );

  // 4. POST /api/king-play/cube-200/levels/complete
  app.post(
    '/api/king-play/cube-200/levels/complete',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    jsonParser,
    async (req, res) => {
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const body = isPlainObject(req.body) ? req.body : {};
        const rawLevel = Number(body.level);
        const rawScore = Number(body.score ?? 0);

        if (!Number.isInteger(rawLevel) || rawLevel < 1 || rawLevel > 200) {
          return res.status(400).json({
            ok: false,
            code: 'INVALID_LEVEL',
            error: { message: 'Valid integer level (1..200) is required.' },
          });
        }

        const safeScore = Number.isFinite(rawScore) && rawScore >= 0 ? Math.floor(rawScore) : 0;
        const db = getDb();
        const nowMs = getNow().getTime();
        const nowIso = new Date(nowMs).toISOString();
        const progressRef = db.collection('king_play_cube200_progress').doc(user.uid);
        const auditRef = db.collection('king_play_cube200_audit_logs').doc();

        const txResult = await db.runTransaction(async (tx) => {
          const progressSnap = await tx.get(progressRef);
          const progress = normalizeCube200Progress(
            user.uid,
            progressSnap.exists ? progressSnap.data() : undefined,
            nowMs
          );

          const maxCompletableNow = Math.max(1, progress.highestCompletedLevel + 1);
          if (rawLevel > maxCompletableNow) {
            return {
              ok: false as const,
              status: 403,
              code: 'LEVEL_PROGRESSION_VIOLATION',
              message: `Complete Level ${maxCompletableNow} before Level ${rawLevel}.`,
            };
          }

          const nextHighest = Math.max(progress.highestCompletedLevel, rawLevel);
          const nextBestScores = {
            ...progress.bestScoresByLevel,
            [String(rawLevel)]: Math.max(progress.bestScoresByLevel[String(rawLevel)] || 0, safeScore),
          };
          const nextCompleted = Array.from(new Set([...progress.completedLevels, rawLevel])).sort(
            (a, b) => a - b
          );
          const nextTotalScore = Object.values(nextBestScores).reduce((sum, n) => sum + n, 0);

          tx.set(
            progressRef,
            {
              uid: user.uid,
              highestCompletedLevel: nextHighest,
              totalScore: nextTotalScore,
              bestScoresByLevel: nextBestScores,
              completedLevels: nextCompleted,
              createdAt: progress.createdAt,
              updatedAt: nowIso,
            },
            { merge: true }
          );

          tx.set(auditRef, {
            id: auditRef.id,
            eventType: 'cube200_level_completed',
            actorUid: user.uid,
            level: rawLevel,
            score: safeScore,
            highestCompletedLevel: nextHighest,
            createdAt: nowIso,
          });

          return {
            ok: true as const,
            level: rawLevel,
            highestCompletedLevel: nextHighest,
            totalScore: nextTotalScore,
            completedLevels: nextCompleted,
          };
        });

        if (!txResult.ok) {
          return res.status(txResult.status).json({
            ok: false,
            code: txResult.code,
            error: { message: txResult.message },
          });
        }

        return res.json(txResult);
      } catch (err: any) {
        console.error('[Cube200] /levels/complete error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to save level progress.' } });
      }
    }
  );

  // 5. POST /api/king-play/cube-200/ads/intent
  app.post(
    '/api/king-play/cube-200/ads/intent',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    jsonParser,
    async (req, res) => {
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const body = isPlainObject(req.body) ? req.body : {};
        const rewardSku = body.rewardSku;
        const requestedAdUnit = typeof body.adUnitId === 'string' ? body.adUnitId.trim() : '';

        if (!isValidCube200RewardSku(rewardSku)) {
          return res.status(400).json({
            ok: false,
            code: 'INVALID_REWARD_SKU',
            error: { message: 'Unsupported reward SKU requested.' },
          });
        }

        if (rewardSku === 'starter_pack' && !shopConfig.starterPack.enabled) {
          return res.status(403).json({
            ok: false,
            code: 'BUNDLE_DISABLED',
            error: { message: 'Starter pack is currently disabled.' },
          });
        }

        const db = getDb();
        const now = getNow();
        const nowMs = now.getTime();
        const nowIso = now.toISOString();
        const settings = await loadKingPlaySettingsSafe(db);

        if (!settings.enabled || settings.killSwitchActive || settings.rewardedAdsEnabled === false) {
          return res.status(503).json({
            ok: false,
            code: settings.killSwitchActive ? 'KILL_SWITCH_ACTIVE' : 'REWARDED_ADS_DISABLED',
            error: { message: 'Rewarded ads are currently paused by Admin.' },
          });
        }

        const adUnitId = requestedAdUnit || settings.allowedAdUnitIds[0] || OFFICIAL_TEST_REWARDED_AD_UNIT_ID;
        if (!settings.allowedAdUnitIds.includes(adUnitId)) {
          return res.status(403).json({
            ok: false,
            code: 'AD_UNIT_NOT_ALLOWED',
            error: { message: 'Requested Ad Unit ID is not allowlisted.' },
          });
        }

        const dateKey = getKingPlayDateKey(now, settings.timezone);
        const limitSnap = await db.collection('king_play_cube200_limits').doc(`${user.uid}_${dateKey}`).get();
        const verifiedToday = Math.max(0, Number(limitSnap.data()?.verifiedCount) || 0);
        if (verifiedToday >= settings.dailyLimitPerUser) {
          return res.status(429).json({
            ok: false,
            code: 'DAILY_LIMIT_REACHED',
            error: { message: `Daily rewarded ad quota reached (${verifiedToday}/${settings.dailyLimitPerUser}).` },
          });
        }

        const intentId = `kc200_${randomBytes(12).toString('hex')}`;
        const expiresAtIso = new Date(nowMs + settings.intentTtlSeconds * 1000).toISOString();

        await db.collection('king_play_cube200_ad_intents').doc(intentId).set({
          id: intentId,
          uid: user.uid,
          gameId: 'cube-200-game',
          rewardSku,
          adUnitId,
          status: 'pending',
          ssvTransactionId: '',
          createdAt: nowIso,
          expiresAt: expiresAtIso,
          verifiedAt: '',
        });

        return res.status(201).json({
          ok: true,
          intentId,
          rewardSku,
          adUnitId,
          expiresAt: expiresAtIso,
          userId: user.uid,
          customData: intentId,
        });
      } catch (err: any) {
        console.error('[Cube200] /ads/intent error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to create Cube200 ad intent.' } });
      }
    }
  );

  // 6. GET /api/king-play/cube-200/ads/intent/:intentId/status
  app.get(
    '/api/king-play/cube-200/ads/intent/:intentId/status',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    async (req, res) => {
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const intentId = sanitizeSafeDocId(req.params.intentId);
        if (!intentId) {
          return res.status(400).json({ ok: false, code: 'INVALID_INTENT_ID', error: { message: 'Invalid intentId.' } });
        }

        const db = getDb();
        const nowIso = getNow().toISOString();
        const snap = await db.collection('king_play_cube200_ad_intents').doc(intentId).get();
        if (!snap.exists) {
          return res.status(404).json({ ok: false, code: 'INTENT_NOT_FOUND', error: { message: 'Intent not found.' } });
        }

        const data = snap.data()!;
        if (data.uid !== user.uid) {
          return res.status(403).json({ ok: false, code: 'FORBIDDEN', error: { message: 'Access denied.' } });
        }

        const effectiveStatus =
          data.status === 'pending' && typeof data.expiresAt === 'string' && data.expiresAt <= nowIso
            ? 'expired'
            : data.status;

        return res.json({
          ok: true,
          intentId: data.id,
          rewardSku: data.rewardSku,
          status: effectiveStatus,
          grantedSummary: data.grantedSummary || null,
          verifiedAt: data.verifiedAt || null,
        });
      } catch (err: any) {
        console.error('[Cube200] /ads/intent/status error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to check ad intent status.' } });
      }
    }
  );

  // 7. GET /api/king-play/cube-200/ads/ssv-callback
  app.get('/api/king-play/cube-200/ads/ssv-callback', async (req, res) => {
    try {
      const db = getDb();
      const now = getNow();
      const nowMs = now.getTime();

      const parsed = extractSignedSsvParts(req.originalUrl || req.url);
      if (!parsed.ok || !parsed.messageToVerify || !parsed.signatureBase64Url || !parsed.keyId) {
        return res.status(400).json({
          ok: false,
          code: parsed.errorCode || 'MALFORMED_CALLBACK',
          error: { message: parsed.errorMessage || 'Malformed SSV callback.' },
        });
      }

      const {
        messageToVerify,
        signatureBase64Url,
        keyId,
        adUnit,
        adNetwork,
        customData: intentId,
        rewardAmount,
        rewardItem,
        timestampMs,
        transactionId,
        userId,
      } = parsed as Required<ParsedSsvQuery>;

      const pem = await resolveVerifierKey(keyId, nowMs);
      if (!pem) {
        return res.status(403).json({
          ok: false,
          code: 'UNKNOWN_KEY_ID',
          error: { message: 'Unknown or unavailable verifier key_id.' },
        });
      }

      const signatureValid = verifyAdMobEcdsaSignature(messageToVerify, signatureBase64Url, pem);
      if (!signatureValid) {
        return res.status(403).json({
          ok: false,
          code: 'INVALID_SSV_SIGNATURE',
          error: { message: 'SSV cryptographic signature verification failed.' },
        });
      }

      const settings = await loadKingPlaySettingsSafe(db);
      if (
        timestampMs > nowMs + 2 * 60 * 1000 ||
        nowMs - timestampMs > settings.ssvMaxTimestampSkewMs
      ) {
        return res.status(400).json({
          ok: false,
          code: 'CALLBACK_TIMESTAMP_EXPIRED',
          error: { message: 'SSV callback timestamp is outside the allowed window.' },
        });
      }

      const isAllowlistedAdUnit = settings.allowedAdUnitIds.some((allowed) => isAdUnitMatch(adUnit, allowed));
      if (!isAllowlistedAdUnit) {
        return res.status(403).json({
          ok: false,
          code: 'AD_UNIT_NOT_ALLOWED',
          error: { message: 'Callback ad_unit is not allowlisted.' },
        });
      }

      const outcome = await fulfillCube200SsvCallback(db, {
        intentId,
        transactionId,
        userId,
        adUnit,
        adNetwork: adNetwork || '',
        rewardItem: rewardItem || '',
        rewardAmount,
        keyId,
        timestampMs,
        now,
        settings,
        shopConfig,
      });

      return res.status(outcome.status).json(outcome.body);
    } catch (err: any) {
      console.error('[Cube200] /ads/ssv-callback error:', err);
      return res.status(500).json({ ok: false, error: { message: 'Cube200 SSV processing failed.' } });
    }
  });
}
