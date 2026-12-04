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

export type CubeBoosterType = 'magnet' | 'magic_wand' | 'hammer' | 'cannon';
export type CubeRewardSku =
  | 'coins'
  | 'hearts'
  | 'magnet'
  | 'magic_wand'
  | 'hammer'
  | 'cannon'
  | 'deluxe_bundle';

export const ALLOWED_CUBE_REWARD_SKUS: readonly CubeRewardSku[] = [
  'coins',
  'hearts',
  'magnet',
  'magic_wand',
  'hammer',
  'cannon',
  'deluxe_bundle',
] as const;

export const ALLOWED_CUBE_BOOSTERS: readonly CubeBoosterType[] = [
  'magnet',
  'magic_wand',
  'hammer',
  'cannon',
] as const;

export interface CubeShooterShopRewardsConfig {
  coinsPerAd: number;
  heartsPerAd: number;
  boosterPerAd: number;
  maxHearts: number;
  recoveryIntervalSeconds: number;
  deluxeBundle: {
    enabled: boolean;
    title: string;
    subtitle: string;
    rewardCoins: number;
    rewardHearts: number;
    boosters: Record<CubeBoosterType, number>;
  };
}

export const DEFAULT_CUBE_SHOOTER_SHOP_CONFIG: CubeShooterShopRewardsConfig = {
  coinsPerAd: 50,
  heartsPerAd: 2,
  boosterPerAd: 1,
  maxHearts: 5,
  recoveryIntervalSeconds: 900, // 15 minutes per heart
  deluxeBundle: {
    enabled: true,
    title: 'Royal Deluxe Cube Bundle',
    subtitle: 'Free Rewarded-Ad Bundle (Coins + Heart + All 4 Boosters)',
    rewardCoins: 75,
    rewardHearts: 1,
    boosters: {
      magnet: 1,
      magic_wand: 1,
      hammer: 1,
      cannon: 1,
    },
  },
};

export interface JourneyRewardMilestoneDef {
  level: number;
  kind: 'coins' | 'infinite_hearts' | 'booster';
  amount: number;
  durationMinutes?: number;
  boosterType?: CubeBoosterType;
  label: string;
}

export interface JourneyCityMilestoneDef {
  level: number;
  city: string;
  country: string;
  landmark: string;
  themeAccent: string;
}

export const JOURNEY_CITY_MILESTONES: readonly JourneyCityMilestoneDef[] = [
  {
    level: 20,
    city: 'Cairo',
    country: 'Egypt',
    landmark: 'Pyramids',
    themeAccent: '#f59e0b',
  },
  {
    level: 50,
    city: 'Rome',
    country: 'Italy',
    landmark: 'Green Dinosaur Voxel Sculpture',
    themeAccent: '#22c55e',
  },
  {
    level: 100,
    city: 'Tokyo',
    country: 'Japan',
    landmark: 'Mount Fuji, Temple, Sakura & Sumo',
    themeAccent: '#f472b6',
  },
  {
    level: 200,
    city: 'Paris',
    country: 'France',
    landmark: 'Eiffel Tower, Nighttime Water & Fish',
    themeAccent: '#38bdf8',
  },
] as const;

export const JOURNEY_REWARD_MILESTONES: readonly JourneyRewardMilestoneDef[] = [
  { level: 30, kind: 'coins', amount: 50, label: '50 Coins' },
  { level: 40, kind: 'infinite_hearts', amount: 15, durationMinutes: 15, label: '15-Min Infinite Hearts' },
  { level: 60, kind: 'booster', amount: 1, boosterType: 'magic_wand', label: '1 Magic Wand' },
  { level: 75, kind: 'coins', amount: 100, label: '100 Coins' },
  { level: 90, kind: 'infinite_hearts', amount: 30, durationMinutes: 30, label: '30-Min Infinite Hearts' },
  { level: 125, kind: 'coins', amount: 100, label: '100 Coins' },
  { level: 150, kind: 'infinite_hearts', amount: 30, durationMinutes: 30, label: '30-Min Infinite Hearts' },
  { level: 175, kind: 'booster', amount: 1, boosterType: 'magnet', label: '1 Magnet' },
] as const;

export function getJourneyRewardDef(level: number): JourneyRewardMilestoneDef | null {
  return JOURNEY_REWARD_MILESTONES.find((m) => m.level === level) || null;
}

export function getInfiniteHeartsStatus(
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

export interface CubeWalletDoc {
  uid: string;
  coins: number;
  hearts: number;
  lastHeartUpdatedAt: string;
  infiniteHeartsUntil: string | null;
  highestCompletedLevel: number;
  claimedMilestones: number[];
  boosters: Record<CubeBoosterType, number>;
  createdAt: string;
  updatedAt: string;
}

export interface CubeShooterRouteOptions {
  dbOverride?: Firestore;
  nowProvider?: () => Date;
  verifierKeysFetcher?: () => Promise<{ keys: AdMobVerifierKey[]; cacheTtlMs?: number }>;
  shopConfigOverride?: Partial<CubeShooterShopRewardsConfig>;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

export function isValidCubeRewardSku(raw: unknown): raw is CubeRewardSku {
  return typeof raw === 'string' && (ALLOWED_CUBE_REWARD_SKUS as readonly string[]).includes(raw);
}

export function isValidCubeBooster(raw: unknown): raw is CubeBoosterType {
  return typeof raw === 'string' && (ALLOWED_CUBE_BOOSTERS as readonly string[]).includes(raw);
}

/**
 * Deterministically calculates recovered hearts & remaining countdown seconds.
 */
export function computeRecoveredHearts(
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

function normalizeCubeWallet(
  uid: string,
  raw: Record<string, any> | undefined,
  nowMs: number,
  cfg: CubeShooterShopRewardsConfig
): CubeWalletDoc & {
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

  const recovery = computeRecoveredHearts(
    baseHearts,
    lastUpdated,
    nowMs,
    cfg.maxHearts,
    cfg.recoveryIntervalSeconds
  );

  const infStatus = getInfiniteHeartsStatus(raw?.infiniteHeartsUntil, nowMs);
  const rawBoosters = isPlainObject(raw?.boosters) ? raw!.boosters : {};
  const rawHighest =
    raw && typeof raw.highestCompletedLevel === 'number' && Number.isFinite(raw.highestCompletedLevel)
      ? Math.max(-1, Math.floor(raw.highestCompletedLevel))
      : -1;
  const rawClaimed = Array.isArray(raw?.claimedMilestones)
    ? Array.from(
        new Set(
          raw.claimedMilestones
            .filter((n: unknown): n is number => typeof n === 'number' && Number.isInteger(n))
        )
      ).sort((a, b) => a - b)
    : [];

  return {
    uid,
    coins: Math.max(0, Math.floor(Number(raw?.coins) || 0)),
    hearts: recovery.hearts,
    lastHeartUpdatedAt: recovery.newLastHeartUpdatedAt,
    infiniteHeartsUntil: infStatus.untilIso,
    highestCompletedLevel: rawHighest,
    claimedMilestones: rawClaimed,
    boosters: {
      magnet: Math.max(0, Math.floor(Number(rawBoosters.magnet) || 0)),
      magic_wand: Math.max(0, Math.floor(Number(rawBoosters.magic_wand) || 0)),
      hammer: Math.max(0, Math.floor(Number(rawBoosters.hammer) || 0)),
      cannon: Math.max(0, Math.floor(Number(rawBoosters.cannon) || 0)),
    },
    createdAt: typeof raw?.createdAt === 'string' && raw.createdAt ? raw.createdAt : nowIso,
    updatedAt: nowIso,
    recoveryRemainingSeconds: recovery.recoveryRemainingSeconds,
    nextHeartAt: recovery.nextHeartAt,
    infiniteHeartsActive: infStatus.active,
    infiniteHeartsRemainingSeconds: infStatus.remainingSeconds,
  };
}

export interface CubeSsvFulfillInput {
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
  shopConfig?: CubeShooterShopRewardsConfig;
}

/**
 * Authoritative transactional AdMob SSV fulfillment for Cube Shooter Shop rewards.
 * Must ONLY be invoked AFTER ECDSA signature, timestamp skew, and allowlisted ad_unit are verified.
 */
export async function fulfillCubeShooterSsvCallback(
  db: Firestore,
  input: CubeSsvFulfillInput
): Promise<{ status: number; body: Record<string, any> }> {
  const cfg = input.shopConfig || DEFAULT_CUBE_SHOOTER_SHOP_CONFIG;
  const nowMs = input.now.getTime();
  const nowIso = input.now.toISOString();

  const ssvEventRef = db.collection('king_play_cube_ssv_events').doc(input.transactionId);
  const intentRef = db.collection('king_play_cube_ad_intents').doc(input.intentId);
  const walletRef = db.collection('king_play_cube_wallets').doc(input.userId);
  const auditRef = db.collection('king_play_cube_audit_logs').doc();

  const txOutcome = await db.runTransaction(async (tx) => {
    const [ssvSnap, intentSnap, walletSnap] = await Promise.all([
      tx.get(ssvEventRef),
      tx.get(intentRef),
      tx.get(walletRef),
    ]);

    // Replay-safe idempotency: duplicate transaction_id returns 200 without granting again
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
        message: 'Cube Shooter ad intent does not exist.',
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

    const rewardSku = intentData.rewardSku as CubeRewardSku;
    if (!isValidCubeRewardSku(rewardSku)) {
      return {
        ok: false as const,
        status: 400,
        code: 'INVALID_REWARD_SKU',
        message: 'Unsupported reward SKU.',
      };
    }

    if (rewardSku === 'deluxe_bundle' && !cfg.deluxeBundle.enabled) {
      return {
        ok: false as const,
        status: 403,
        code: 'BUNDLE_DISABLED',
        message: 'Deluxe rewarded-ad bundle is currently disabled.',
      };
    }

    const dateKey = getKingPlayDateKey(input.now, input.settings.timezone);
    const limitRef = db.collection('king_play_cube_limits').doc(`${input.userId}_${dateKey}`);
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

    const currentWallet = normalizeCubeWallet(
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
      rewardSku === 'magic_wand' ||
      rewardSku === 'hammer' ||
      rewardSku === 'cannon'
    ) {
      nextBoosters[rewardSku] += cfg.boosterPerAd;
      grantedSummary[rewardSku] = cfg.boosterPerAd;
    } else if (rewardSku === 'deluxe_bundle') {
      nextCoins += cfg.deluxeBundle.rewardCoins;
      nextHearts = Math.min(cfg.maxHearts, currentWallet.hearts + cfg.deluxeBundle.rewardHearts);
      nextBoosters.magnet += cfg.deluxeBundle.boosters.magnet;
      nextBoosters.magic_wand += cfg.deluxeBundle.boosters.magic_wand;
      nextBoosters.hammer += cfg.deluxeBundle.boosters.hammer;
      nextBoosters.cannon += cfg.deluxeBundle.boosters.cannon;
      grantedSummary.coins = cfg.deluxeBundle.rewardCoins;
      grantedSummary.hearts = Math.max(0, nextHearts - currentWallet.hearts);
      grantedSummary.magnet = cfg.deluxeBundle.boosters.magnet;
      grantedSummary.magic_wand = cfg.deluxeBundle.boosters.magic_wand;
      grantedSummary.hammer = cfg.deluxeBundle.boosters.hammer;
      grantedSummary.cannon = cfg.deluxeBundle.boosters.cannon;
    }

    tx.set(
      walletRef,
      {
        uid: input.userId,
        coins: nextCoins,
        hearts: nextHearts,
        lastHeartUpdatedAt:
          nextHearts >= cfg.maxHearts ? nowIso : currentWallet.lastHeartUpdatedAt,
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
      gameId: 'cube-shooter-3d',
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
      eventType: 'cube_shooter_ssv_verified',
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

export function registerCubeShooterRoutes(
  app: Express,
  adminApp: any,
  authenticateFirebaseToken: RequestHandler,
  generalApiRateLimiter: RequestHandler,
  options: CubeShooterRouteOptions = {}
) {
  const getDb = (): Firestore => options.dbOverride || getFirestore(adminApp, KING_PLAY_FIRESTORE_DB_ID);
  const getNow = (): Date => (options.nowProvider ? options.nowProvider() : new Date());
  const jsonParser = express.json({ limit: '16kb' });

  const shopConfig: CubeShooterShopRewardsConfig = {
    ...DEFAULT_CUBE_SHOOTER_SHOP_CONFIG,
    ...(options.shopConfigOverride || {}),
    deluxeBundle: {
      ...DEFAULT_CUBE_SHOOTER_SHOP_CONFIG.deluxeBundle,
      ...(options.shopConfigOverride?.deluxeBundle || {}),
      boosters: {
        ...DEFAULT_CUBE_SHOOTER_SHOP_CONFIG.deluxeBundle.boosters,
        ...(options.shopConfigOverride?.deluxeBundle?.boosters || {}),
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
      magic_wand: {
        label: `+${shopConfig.boosterPerAd} Magic Wand`,
        amount: shopConfig.boosterPerAd,
        sku: 'magic_wand' as const,
      },
      hammer: { label: `+${shopConfig.boosterPerAd} Hammer`, amount: shopConfig.boosterPerAd, sku: 'hammer' as const },
      cannon: { label: `+${shopConfig.boosterPerAd} Cannon`, amount: shopConfig.boosterPerAd, sku: 'cannon' as const },
      deluxe_bundle: {
        ...shopConfig.deluxeBundle,
        sku: 'deluxe_bundle' as const,
      },
    };
  }

  // 1. GET /api/king-play/cube-shooter/state
  app.get(
    '/api/king-play/cube-shooter/state',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    async (req, res) => {
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const db = getDb();
        const now = getNow();
        const nowMs = now.getTime();
        const [settings, walletSnap] = await Promise.all([
          loadKingPlaySettingsSafe(db),
          db.collection('king_play_cube_wallets').doc(user.uid).get(),
        ]);

        const dateKey = getKingPlayDateKey(now, settings.timezone);
        const limitSnap = await db.collection('king_play_cube_limits').doc(`${user.uid}_${dateKey}`).get();
        const verifiedToday = Math.max(0, Number(limitSnap.data()?.verifiedCount) || 0);

        const wallet = normalizeCubeWallet(
          user.uid,
          walletSnap.exists ? walletSnap.data() : undefined,
          nowMs,
          shopConfig
        );

        // Persist initial or recovered wallet state cleanly on read if hearts changed or wallet doesn't exist yet
        if (!walletSnap.exists || wallet.hearts !== walletSnap.data()?.hearts) {
          await db.collection('king_play_cube_wallets').doc(user.uid).set(
            {
              uid: user.uid,
              coins: wallet.coins,
              hearts: wallet.hearts,
              lastHeartUpdatedAt: wallet.lastHeartUpdatedAt,
              infiniteHeartsUntil: wallet.infiniteHeartsUntil,
              highestCompletedLevel: wallet.highestCompletedLevel,
              claimedMilestones: wallet.claimedMilestones,
              boosters: wallet.boosters,
              createdAt: wallet.createdAt,
              updatedAt: wallet.updatedAt,
            },
            { merge: true }
          );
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
          highestCompletedLevel: wallet.highestCompletedLevel,
          claimedMilestones: wallet.claimedMilestones,
          journeyRewards: JOURNEY_REWARD_MILESTONES,
          journeyCities: JOURNEY_CITY_MILESTONES,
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
        console.error('[CubeShooter] /state error:', err);
        return res.status(500).json({
          ok: false,
          code: 'STATE_LOAD_FAILED',
          error: { message: 'Failed to load Cube Shooter wallet state.' },
        });
      }
    }
  );

  // 2. POST /api/king-play/cube-shooter/hearts/spend
  app.post(
    '/api/king-play/cube-shooter/hearts/spend',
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
        const walletRef = db.collection('king_play_cube_wallets').doc(user.uid);

        const txResult = await db.runTransaction(async (tx) => {
          const walletSnap = await tx.get(walletRef);
          const wallet = normalizeCubeWallet(
            user.uid,
            walletSnap.exists ? walletSnap.data() : undefined,
            nowMs,
            shopConfig
          );

          // Infinite Hearts reward active: allow play without deducting a heart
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
              message: 'No hearts remaining. Wait for recovery or watch a Rewarded Ad in the Store.',
              recoveryRemainingSeconds: wallet.recoveryRemainingSeconds,
              nextHeartAt: wallet.nextHeartAt,
            };
          }

          const nextHearts = wallet.hearts - 1;
          const nextUpdatedAt = wallet.hearts === shopConfig.maxHearts ? nowIso : wallet.lastHeartUpdatedAt;
          const postRecovery = computeRecoveredHearts(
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
              highestCompletedLevel: wallet.highestCompletedLevel,
              claimedMilestones: wallet.claimedMilestones,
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
        console.error('[CubeShooter] /hearts/spend error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to spend heart.' } });
      }
    }
  );

  // 2b. POST /api/king-play/cube-shooter/levels/complete
  app.post(
    '/api/king-play/cube-shooter/levels/complete',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    jsonParser,
    async (req, res) => {
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const body = isPlainObject(req.body) ? req.body : {};
        const rawLevel = Number(body.level);
        const rawScore = Number(body.score ?? 0);

        if (!Number.isInteger(rawLevel) || rawLevel < 0 || rawLevel > 1000) {
          return res.status(400).json({
            ok: false,
            code: 'INVALID_LEVEL',
            error: { message: 'Valid integer level (0..1000) is required.' },
          });
        }

        const safeScore = Number.isFinite(rawScore) && rawScore >= 0 ? Math.floor(rawScore) : 0;
        const db = getDb();
        const nowMs = getNow().getTime();
        const nowIso = new Date(nowMs).toISOString();
        const walletRef = db.collection('king_play_cube_wallets').doc(user.uid);
        const auditRef = db.collection('king_play_cube_audit_logs').doc();

        const txResult = await db.runTransaction(async (tx) => {
          const walletSnap = await tx.get(walletRef);
          const wallet = normalizeCubeWallet(
            user.uid,
            walletSnap.exists ? walletSnap.data() : undefined,
            nowMs,
            shopConfig
          );

          // Prevent arbitrary level skipping (Level 0 Tutorial and Level 1 are initially playable)
          const maxCompletableNow = Math.max(1, wallet.highestCompletedLevel + 1);
          if (rawLevel > maxCompletableNow) {
            return {
              ok: false as const,
              status: 403,
              code: 'LEVEL_PROGRESSION_VIOLATION',
              message: `Complete Level ${maxCompletableNow} before Level ${rawLevel}.`,
            };
          }

          const nextHighest = Math.max(wallet.highestCompletedLevel, rawLevel);
          tx.set(
            walletRef,
            {
              uid: user.uid,
              coins: wallet.coins,
              hearts: wallet.hearts,
              lastHeartUpdatedAt: wallet.lastHeartUpdatedAt,
              infiniteHeartsUntil: wallet.infiniteHeartsUntil,
              highestCompletedLevel: nextHighest,
              claimedMilestones: wallet.claimedMilestones,
              boosters: wallet.boosters,
              createdAt: wallet.createdAt,
              updatedAt: nowIso,
            },
            { merge: true }
          );

          tx.set(auditRef, {
            id: auditRef.id,
            eventType: 'cube_shooter_level_completed',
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
        console.error('[CubeShooter] /levels/complete error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to record level completion.' } });
      }
    }
  );

  // 2c. POST /api/king-play/cube-shooter/journey/claim
  app.post(
    '/api/king-play/cube-shooter/journey/claim',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    jsonParser,
    async (req, res) => {
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const body = isPlainObject(req.body) ? req.body : {};
        const milestoneLevel = Number(body.level);

        if (!Number.isInteger(milestoneLevel)) {
          return res.status(400).json({
            ok: false,
            code: 'INVALID_MILESTONE',
            error: { message: 'Valid integer milestone level is required.' },
          });
        }

        const rewardDef = getJourneyRewardDef(milestoneLevel);
        if (!rewardDef) {
          return res.status(404).json({
            ok: false,
            code: 'MILESTONE_NOT_FOUND',
            error: { message: `No Journey reward configured for Level ${milestoneLevel}.` },
          });
        }

        const db = getDb();
        const nowMs = getNow().getTime();
        const nowIso = new Date(nowMs).toISOString();
        const walletRef = db.collection('king_play_cube_wallets').doc(user.uid);
        const claimRef = db.collection('king_play_cube_journey_claims').doc(`${user.uid}_${milestoneLevel}`);
        const auditRef = db.collection('king_play_cube_audit_logs').doc();

        const txResult = await db.runTransaction(async (tx) => {
          const [walletSnap, claimSnap] = await Promise.all([
            tx.get(walletRef),
            tx.get(claimRef),
          ]);

          if (claimSnap.exists) {
            return {
              ok: false as const,
              status: 409,
              code: 'MILESTONE_ALREADY_CLAIMED',
              message: `Journey Level ${milestoneLevel} reward has already been claimed on this account.`,
            };
          }

          const wallet = normalizeCubeWallet(
            user.uid,
            walletSnap.exists ? walletSnap.data() : undefined,
            nowMs,
            shopConfig
          );

          if (wallet.claimedMilestones.includes(milestoneLevel)) {
            return {
              ok: false as const,
              status: 409,
              code: 'MILESTONE_ALREADY_CLAIMED',
              message: `Journey Level ${milestoneLevel} reward has already been claimed on this account.`,
            };
          }

          if (wallet.highestCompletedLevel < milestoneLevel) {
            return {
              ok: false as const,
              status: 403,
              code: 'MILESTONE_LOCKED',
              message: `Complete Level ${milestoneLevel} before claiming this Journey reward.`,
            };
          }

          let nextCoins = wallet.coins;
          const nextBoosters = { ...wallet.boosters };
          let nextInfiniteUntil = wallet.infiniteHeartsUntil;

          if (rewardDef.kind === 'coins') {
            nextCoins += rewardDef.amount;
          } else if (rewardDef.kind === 'booster' && rewardDef.boosterType) {
            nextBoosters[rewardDef.boosterType] += rewardDef.amount;
          } else if (rewardDef.kind === 'infinite_hearts' && rewardDef.durationMinutes) {
            const existingEndMs =
              wallet.infiniteHeartsUntil && Date.parse(wallet.infiniteHeartsUntil) > nowMs
                ? Date.parse(wallet.infiniteHeartsUntil)
                : nowMs;
            nextInfiniteUntil = new Date(
              existingEndMs + rewardDef.durationMinutes * 60_000
            ).toISOString();
          }

          const nextClaimed = Array.from(
            new Set([...wallet.claimedMilestones, milestoneLevel])
          ).sort((a, b) => a - b);

          const postInf = getInfiniteHeartsStatus(nextInfiniteUntil, nowMs);

          tx.set(claimRef, {
            id: `${user.uid}_${milestoneLevel}`,
            uid: user.uid,
            milestoneLevel,
            reward: rewardDef,
            claimedAt: nowIso,
          });

          tx.set(
            walletRef,
            {
              uid: user.uid,
              coins: nextCoins,
              hearts: wallet.hearts,
              lastHeartUpdatedAt: wallet.lastHeartUpdatedAt,
              infiniteHeartsUntil: postInf.untilIso,
              highestCompletedLevel: wallet.highestCompletedLevel,
              claimedMilestones: nextClaimed,
              boosters: nextBoosters,
              createdAt: wallet.createdAt,
              updatedAt: nowIso,
            },
            { merge: true }
          );

          tx.set(auditRef, {
            id: auditRef.id,
            eventType: 'cube_shooter_journey_reward_claimed',
            actorUid: user.uid,
            milestoneLevel,
            reward: rewardDef,
            createdAt: nowIso,
          });

          return {
            ok: true as const,
            milestoneLevel,
            reward: rewardDef,
            coins: nextCoins,
            hearts: wallet.hearts,
            boosters: nextBoosters,
            claimedMilestones: nextClaimed,
            infiniteHeartsActive: postInf.active,
            infiniteHeartsUntil: postInf.untilIso,
            infiniteHeartsRemainingSeconds: postInf.remainingSeconds,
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
        console.error('[CubeShooter] /journey/claim error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to claim Journey reward.' } });
      }
    }
  );

  // 3. POST /api/king-play/cube-shooter/boosters/use
  app.post(
    '/api/king-play/cube-shooter/boosters/use',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    jsonParser,
    async (req, res) => {
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const body = isPlainObject(req.body) ? req.body : {};
        const boosterType = body.boosterType;
        if (!isValidCubeBooster(boosterType)) {
          return res.status(400).json({
            ok: false,
            code: 'INVALID_BOOSTER_TYPE',
            error: { message: 'Valid boosterType (magnet, magic_wand, hammer, cannon) is required.' },
          });
        }

        const db = getDb();
        const nowMs = getNow().getTime();
        const nowIso = new Date(nowMs).toISOString();
        const walletRef = db.collection('king_play_cube_wallets').doc(user.uid);
        const auditRef = db.collection('king_play_cube_audit_logs').doc();

        const txResult = await db.runTransaction(async (tx) => {
          const walletSnap = await tx.get(walletRef);
          const wallet = normalizeCubeWallet(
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
              message: `You have 0 ${boosterType} boosters. Watch a Rewarded Ad in the Store to earn one.`,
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
              boosters: nextBoosters,
              createdAt: wallet.createdAt,
              updatedAt: nowIso,
            },
            { merge: true }
          );

          tx.set(auditRef, {
            id: auditRef.id,
            eventType: 'cube_shooter_booster_used',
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
        console.error('[CubeShooter] /boosters/use error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to consume booster.' } });
      }
    }
  );

  // 4. POST /api/king-play/cube-shooter/ads/intent
  app.post(
    '/api/king-play/cube-shooter/ads/intent',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    jsonParser,
    async (req, res) => {
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const body = isPlainObject(req.body) ? req.body : {};
        const rewardSku = body.rewardSku;
        const requestedAdUnit = typeof body.adUnitId === 'string' ? body.adUnitId.trim() : '';

        if (!isValidCubeRewardSku(rewardSku)) {
          return res.status(400).json({
            ok: false,
            code: 'INVALID_REWARD_SKU',
            error: { message: 'Unsupported reward SKU requested.' },
          });
        }

        if (rewardSku === 'deluxe_bundle' && !shopConfig.deluxeBundle.enabled) {
          return res.status(403).json({
            ok: false,
            code: 'BUNDLE_DISABLED',
            error: { message: 'Deluxe rewarded-ad bundle is currently disabled.' },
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
        const limitSnap = await db.collection('king_play_cube_limits').doc(`${user.uid}_${dateKey}`).get();
        const verifiedToday = Math.max(0, Number(limitSnap.data()?.verifiedCount) || 0);
        if (verifiedToday >= settings.dailyLimitPerUser) {
          return res.status(429).json({
            ok: false,
            code: 'DAILY_LIMIT_REACHED',
            error: { message: `Daily rewarded ad quota reached (${verifiedToday}/${settings.dailyLimitPerUser}).` },
          });
        }

        const intentId = `kcsi_${randomBytes(12).toString('hex')}`;
        const expiresAtIso = new Date(nowMs + settings.intentTtlSeconds * 1000).toISOString();

        await db.collection('king_play_cube_ad_intents').doc(intentId).set({
          id: intentId,
          uid: user.uid,
          gameId: 'cube-shooter-3d',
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
        console.error('[CubeShooter] /ads/intent error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to create Cube Shooter ad intent.' } });
      }
    }
  );

  // 5. GET /api/king-play/cube-shooter/ads/intent/:intentId/status
  app.get(
    '/api/king-play/cube-shooter/ads/intent/:intentId/status',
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
        const snap = await db.collection('king_play_cube_ad_intents').doc(intentId).get();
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
        console.error('[CubeShooter] /ads/intent/status error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to check ad intent status.' } });
      }
    }
  );

  // 6. GET /api/king-play/cube-shooter/ads/ssv-callback (Direct Cryptographic AdMob SSV Endpoint)
  app.get('/api/king-play/cube-shooter/ads/ssv-callback', async (req, res) => {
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

      const outcome = await fulfillCubeShooterSsvCallback(db, {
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
      console.error('[CubeShooter] /ads/ssv-callback error:', err);
      return res.status(500).json({ ok: false, error: { message: 'Cube Shooter SSV processing failed.' } });
    }
  });
}
