import { auth } from '../firebase';
import { DEFAULT_CUBE200_CONFIG } from '../components/games/Cube200Game/config/cube200Config';
import {
  Cube200BoosterType,
  Cube200ProgressRecord,
  Cube200RewardSku,
  Cube200ServerState,
} from '../components/games/Cube200Game/types';

export const CUBE200_ADMOB_TEST_REWARDED_UNIT = 'ca-app-pub-3940256099942544/5224354917';
const PROGRESS_STORAGE_PREFIX = 'king_cube_200_progress_v1';

export interface Cube200AdIntentResponse {
  ok: true;
  intentId: string;
  rewardSku: Cube200RewardSku;
  adUnitId: string;
  expiresAt: string;
  userId: string;
  customData: string;
}

export interface Cube200AdIntentStatusResponse {
  ok: boolean;
  intentId: string;
  rewardSku: Cube200RewardSku;
  status: 'pending' | 'verified' | 'expired';
  grantedSummary: Record<string, number> | null;
  verifiedAt: string | null;
}

export function getUnauthenticatedCube200PreviewState(): Cube200ServerState {
  return {
    uid: null,
    authenticated: false,
    hearts: DEFAULT_CUBE200_CONFIG.hearts.maxHearts,
    maxHearts: DEFAULT_CUBE200_CONFIG.hearts.maxHearts,
    recoveryIntervalSeconds: DEFAULT_CUBE200_CONFIG.hearts.recoveryIntervalSeconds,
    recoveryRemainingSeconds: 0,
    nextHeartAt: null,
    infiniteHeartsActive: false,
    infiniteHeartsUntil: null,
    infiniteHeartsRemainingSeconds: 0,
    coins: 0,
    boosters: {
      magnet: 0,
      wand: 0,
      hammer: 0,
      shuffle: 0,
    },
    highestCompletedLevel: 0,
    totalScore: 0,
    completedLevels: [],
    adsAvailable: false,
    adUnitId: CUBE200_ADMOB_TEST_REWARDED_UNIT,
    dailyAdStats: {
      verifiedToday: 0,
      dailyLimit: 10,
      cooldownSeconds: 60,
    },
    shopRewards: {
      coins: { label: '+50 Coins', amount: 50, sku: 'coins' },
      hearts: { label: '+2 Hearts', amount: 2, sku: 'hearts' },
      magnet: { label: '+1 Magnet', amount: 1, sku: 'magnet' },
      wand: { label: '+1 Color Wand', amount: 1, sku: 'wand' },
      hammer: { label: '+1 Breaker Hammer', amount: 1, sku: 'hammer' },
      shuffle: { label: '+1 Deck Shuffle', amount: 1, sku: 'shuffle' },
      starter_pack: {
        ...DEFAULT_CUBE200_CONFIG.shopDefaults.starterPack,
        sku: 'starter_pack',
      },
    },
  };
}

async function getAuthHeaders(): Promise<Record<string, string> | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const json = await res.json();
    return json?.error?.message || json?.error || json?.message || fallback;
  } catch {
    return fallback;
  }
}

export async function fetchCube200State(): Promise<Cube200ServerState> {
  const headers = await getAuthHeaders();
  if (!headers) {
    return getUnauthenticatedCube200PreviewState();
  }

  const res = await fetch('/api/king-play/cube-200/state', {
    method: 'GET',
    headers,
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, `Failed to load Cube 200 state (${res.status})`));
  }

  return (await res.json()) as Cube200ServerState;
}

export async function spendCube200Heart(): Promise<{
  ok: true;
  hearts: number;
  maxHearts: number;
  recoveryRemainingSeconds: number;
  nextHeartAt: string | null;
  infiniteHeartsActive?: boolean;
  infiniteHeartsUntil?: string | null;
  infiniteHeartsRemainingSeconds?: number;
}> {
  const headers = await getAuthHeaders();
  if (!headers) {
    throw new Error('Sign in with Google to track hearts on your account.');
  }

  const res = await fetch('/api/king-play/cube-200/hearts/spend', {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, `Unable to spend heart (${res.status})`));
  }

  return await res.json();
}

export async function useCube200Booster(boosterType: Cube200BoosterType): Promise<{
  ok: true;
  boosterType: Cube200BoosterType;
  boosters: Record<Cube200BoosterType, number>;
}> {
  const headers = await getAuthHeaders();
  if (!headers) {
    throw new Error('Sign in with Google to use server-verified boosters.');
  }

  const res = await fetch('/api/king-play/cube-200/boosters/use', {
    method: 'POST',
    headers,
    body: JSON.stringify({ boosterType }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, `Unable to activate booster (${res.status})`));
  }

  return await res.json();
}

export async function completeCube200Level(
  level: number,
  score: number
): Promise<{
  ok: true;
  level: number;
  highestCompletedLevel: number;
  totalScore: number;
  completedLevels: number[];
}> {
  const headers = await getAuthHeaders();
  if (!headers) {
    throw new Error('Sign in required to save server progress.');
  }

  const res = await fetch('/api/king-play/cube-200/levels/complete', {
    method: 'POST',
    headers,
    body: JSON.stringify({ level, score }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, `Unable to save level completion (${res.status})`));
  }

  return await res.json();
}

export async function createCube200AdIntent(
  rewardSku: Cube200RewardSku,
  adUnitId?: string
): Promise<Cube200AdIntentResponse> {
  const headers = await getAuthHeaders();
  if (!headers) {
    throw new Error('Please sign in first to watch a Rewarded Ad.');
  }

  const res = await fetch('/api/king-play/cube-200/ads/intent', {
    method: 'POST',
    headers,
    body: JSON.stringify({ rewardSku, adUnitId }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, `Failed to start rewarded ad intent (${res.status})`));
  }

  return (await res.json()) as Cube200AdIntentResponse;
}

export async function pollCube200AdIntentStatus(
  intentId: string
): Promise<Cube200AdIntentStatusResponse> {
  const headers = await getAuthHeaders();
  if (!headers) {
    throw new Error('Authentication required to verify ad completion.');
  }

  const res = await fetch(`/api/king-play/cube-200/ads/intent/${encodeURIComponent(intentId)}/status`, {
    method: 'GET',
    headers,
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, `Failed to check ad reward status (${res.status})`));
  }

  return (await res.json()) as Cube200AdIntentStatusResponse;
}

/**
 * Triggers native Android WebView Rewarded Ad bridge if available.
 * Never grants rewards on the client; the native AdMob SDK sends SSV callback
 * to `/api/king-play/cube-200/ads/ssv-callback` or `/api/king-play/ads/ssv-callback`.
 */
export function triggerCube200NativeRewardedAdBridge(intent: Cube200AdIntentResponse): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as any;

  try {
    if (win.AndroidAdMob && typeof win.AndroidAdMob.showRewardedAd === 'function') {
      win.AndroidAdMob.showRewardedAd(intent.adUnitId, intent.intentId, intent.userId);
      return true;
    }
    if (win.KingAndroidBridge && typeof win.KingAndroidBridge.showRewardedAd === 'function') {
      win.KingAndroidBridge.showRewardedAd(
        JSON.stringify({
          adUnitId: intent.adUnitId,
          customData: intent.customData,
          userId: intent.userId,
          rewardSku: intent.rewardSku,
        })
      );
      return true;
    }
  } catch (err) {
    console.warn('[Cube200Service] Native AdMob bridge notice:', err);
  }
  return false;
}

// --- Local Cache for Level Unlocking & Scores ONLY (never coins, hearts, or boosters) ---

export function loadCube200Progress(uid?: string | null): Cube200ProgressRecord {
  const key = `${PROGRESS_STORAGE_PREFIX}_${uid || 'guest'}`;
  const fallback: Cube200ProgressRecord = {
    highestUnlockedLevel: 1,
    highestCompletedLevel: 0,
    completedLevels: [],
    levelBestScores: {},
    levelStars: {},
    totalScore: 0,
  };

  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      highestUnlockedLevel: Math.max(1, Math.min(200, Number(parsed.highestUnlockedLevel) || 1)),
      highestCompletedLevel: Math.max(0, Math.min(200, Number(parsed.highestCompletedLevel) || 0)),
      completedLevels: Array.isArray(parsed.completedLevels)
        ? parsed.completedLevels.filter((n: unknown) => typeof n === 'number' && n >= 1 && n <= 200)
        : [],
      levelBestScores:
        parsed.levelBestScores && typeof parsed.levelBestScores === 'object'
          ? parsed.levelBestScores
          : {},
      levelStars:
        parsed.levelStars && typeof parsed.levelStars === 'object' ? parsed.levelStars : {},
      totalScore: Math.max(0, Number(parsed.totalScore) || 0),
    };
  } catch {
    return fallback;
  }
}

export function saveCube200LevelCompletion(
  level: number,
  score: number,
  stars: number,
  uid?: string | null
): Cube200ProgressRecord {
  const prev = loadCube200Progress(uid);
  const completedSet = new Set(prev.completedLevels);
  completedSet.add(level);

  const nextBestScores = {
    ...prev.levelBestScores,
    [level]: Math.max(prev.levelBestScores[level] || 0, score),
  };
  const nextStars = {
    ...prev.levelStars,
    [level]: Math.max(prev.levelStars[level] || 0, Math.min(3, Math.max(1, stars))),
  };
  const nextTotalScore = Object.values(nextBestScores).reduce((sum, n) => sum + Number(n || 0), 0);

  const next: Cube200ProgressRecord = {
    highestUnlockedLevel: Math.min(200, Math.max(prev.highestUnlockedLevel, level + 1)),
    highestCompletedLevel: Math.min(200, Math.max(prev.highestCompletedLevel, level)),
    completedLevels: Array.from(completedSet).sort((a, b) => a - b),
    levelBestScores: nextBestScores,
    levelStars: nextStars,
    totalScore: nextTotalScore,
  };

  if (typeof window !== 'undefined') {
    try {
      const key = `${PROGRESS_STORAGE_PREFIX}_${uid || 'guest'}`;
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }

  return next;
}
