import { auth } from '../firebase';
import { DEFAULT_CUBE_SHOOTER_CONFIG } from '../components/games/CubeShooter3D/config/cubeShooterConfig';
import {
  CubeBoosterType,
  CubeRewardSku,
  CubeShooterServerState,
  JourneyCityMilestone,
  JourneyRewardMilestone,
  LevelProgressRecord,
} from '../components/games/CubeShooter3D/types';

export const OFFICIAL_ADMOB_TEST_REWARDED_UNIT = 'ca-app-pub-3940256099942544/5224354917';
const PROGRESS_STORAGE_PREFIX = 'king_cube_shooter_progress_v1';

export const DEFAULT_JOURNEY_CITIES: JourneyCityMilestone[] = [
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
];

export const DEFAULT_JOURNEY_REWARDS: JourneyRewardMilestone[] = [
  { level: 30, kind: 'coins', amount: 50, label: '50 Coins' },
  { level: 40, kind: 'infinite_hearts', amount: 15, durationMinutes: 15, label: '15-Min Infinite Hearts' },
  { level: 60, kind: 'booster', amount: 1, boosterType: 'magic_wand', label: '1 Magic Wand' },
  { level: 75, kind: 'coins', amount: 100, label: '100 Coins' },
  { level: 90, kind: 'infinite_hearts', amount: 30, durationMinutes: 30, label: '30-Min Infinite Hearts' },
  { level: 125, kind: 'coins', amount: 100, label: '100 Coins' },
  { level: 150, kind: 'infinite_hearts', amount: 30, durationMinutes: 30, label: '30-Min Infinite Hearts' },
  { level: 175, kind: 'booster', amount: 1, boosterType: 'magnet', label: '1 Magnet' },
];

export interface CubeAdIntentResponse {
  ok: true;
  intentId: string;
  rewardSku: CubeRewardSku;
  adUnitId: string;
  expiresAt: string;
  userId: string;
  customData: string;
}

export interface CubeAdIntentStatusResponse {
  ok: boolean;
  intentId: string;
  rewardSku: CubeRewardSku;
  status: 'pending' | 'verified' | 'expired';
  grantedSummary: Record<string, number> | null;
  verifiedAt: string | null;
}

export function getUnauthenticatedCubePreviewState(): CubeShooterServerState {
  return {
    uid: null,
    authenticated: false,
    hearts: DEFAULT_CUBE_SHOOTER_CONFIG.hearts.maxHearts,
    maxHearts: DEFAULT_CUBE_SHOOTER_CONFIG.hearts.maxHearts,
    recoveryIntervalSeconds: DEFAULT_CUBE_SHOOTER_CONFIG.hearts.recoveryIntervalSeconds,
    recoveryRemainingSeconds: 0,
    nextHeartAt: null,
    infiniteHeartsActive: false,
    infiniteHeartsUntil: null,
    infiniteHeartsRemainingSeconds: 0,
    coins: 0,
    boosters: {
      magnet: 0,
      magic_wand: 0,
      hammer: 0,
      cannon: 0,
    },
    highestCompletedLevel: -1,
    claimedMilestones: [],
    journeyRewards: DEFAULT_JOURNEY_REWARDS,
    journeyCities: DEFAULT_JOURNEY_CITIES,
    adsAvailable: false,
    adUnitId: OFFICIAL_ADMOB_TEST_REWARDED_UNIT,
    dailyAdStats: {
      verifiedToday: 0,
      dailyLimit: 10,
      cooldownSeconds: 60,
    },
    shopRewards: {
      coins: { label: '+50 Coins', amount: 50, sku: 'coins' },
      hearts: { label: '+2 Hearts', amount: 2, sku: 'hearts' },
      magnet: { label: '+1 Magnet', amount: 1, sku: 'magnet' },
      magic_wand: { label: '+1 Magic Wand', amount: 1, sku: 'magic_wand' },
      hammer: { label: '+1 Hammer', amount: 1, sku: 'hammer' },
      cannon: { label: '+1 Cannon', amount: 1, sku: 'cannon' },
      deluxe_bundle: {
        ...DEFAULT_CUBE_SHOOTER_CONFIG.deluxeBundleReward,
        sku: 'deluxe_bundle',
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

export async function fetchCubeShooterState(): Promise<CubeShooterServerState> {
  const headers = await getAuthHeaders();
  if (!headers) {
    return getUnauthenticatedCubePreviewState();
  }

  const res = await fetch('/api/king-play/cube-shooter/state', {
    method: 'GET',
    headers,
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, `Failed to load game wallet (${res.status})`));
  }

  return (await res.json()) as CubeShooterServerState;
}

export async function spendCubeShooterHeart(): Promise<{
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

  const res = await fetch('/api/king-play/cube-shooter/hearts/spend', {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, `Unable to spend heart (${res.status})`));
  }

  return await res.json();
}

export async function completeCubeShooterLevel(
  level: number,
  score: number
): Promise<{ ok: true; level: number; highestCompletedLevel: number }> {
  const headers = await getAuthHeaders();
  if (!headers) {
    throw new Error('Sign in required to save server Journey milestones.');
  }

  const res = await fetch('/api/king-play/cube-shooter/levels/complete', {
    method: 'POST',
    headers,
    body: JSON.stringify({ level, score }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, `Unable to record level completion (${res.status})`));
  }

  return await res.json();
}

export async function claimJourneyMilestoneReward(level: number): Promise<{
  ok: true;
  milestoneLevel: number;
  reward: JourneyRewardMilestone;
  coins: number;
  hearts: number;
  boosters: Record<CubeBoosterType, number>;
  claimedMilestones: number[];
  infiniteHeartsActive: boolean;
  infiniteHeartsUntil: string | null;
  infiniteHeartsRemainingSeconds: number;
}> {
  const headers = await getAuthHeaders();
  if (!headers) {
    throw new Error('Sign in with Google to claim Journey milestone rewards.');
  }

  const res = await fetch('/api/king-play/cube-shooter/journey/claim', {
    method: 'POST',
    headers,
    body: JSON.stringify({ level }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, `Unable to claim Journey reward (${res.status})`));
  }

  return await res.json();
}

export async function useCubeShooterBooster(boosterType: CubeBoosterType): Promise<{
  ok: true;
  boosterType: CubeBoosterType;
  boosters: Record<CubeBoosterType, number>;
}> {
  const headers = await getAuthHeaders();
  if (!headers) {
    throw new Error('Sign in with Google to use server-verified boosters.');
  }

  const res = await fetch('/api/king-play/cube-shooter/boosters/use', {
    method: 'POST',
    headers,
    body: JSON.stringify({ boosterType }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, `Unable to activate booster (${res.status})`));
  }

  return await res.json();
}

export async function createCubeShooterAdIntent(
  rewardSku: CubeRewardSku,
  adUnitId?: string
): Promise<CubeAdIntentResponse> {
  const headers = await getAuthHeaders();
  if (!headers) {
    throw new Error('Please sign in first to watch a Rewarded Ad and earn verified rewards.');
  }

  const res = await fetch('/api/king-play/cube-shooter/ads/intent', {
    method: 'POST',
    headers,
    body: JSON.stringify({ rewardSku, adUnitId }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, `Failed to start rewarded ad intent (${res.status})`));
  }

  return (await res.json()) as CubeAdIntentResponse;
}

export async function pollCubeShooterAdIntentStatus(
  intentId: string
): Promise<CubeAdIntentStatusResponse> {
  const headers = await getAuthHeaders();
  if (!headers) {
    throw new Error('Authentication required to verify ad completion.');
  }

  const res = await fetch(`/api/king-play/cube-shooter/ads/intent/${encodeURIComponent(intentId)}/status`, {
    method: 'GET',
    headers,
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, `Failed to check ad reward status (${res.status})`));
  }

  return (await res.json()) as CubeAdIntentStatusResponse;
}

/**
 * Triggers native Android WebView Rewarded Ad bridge if available.
 * Never grants rewards on the client; the native AdMob SDK sends SSV callback
 * to `/api/king-play/cube-shooter/ads/ssv-callback` or `/api/king-play/ads/ssv-callback`.
 */
export function triggerNativeRewardedAdBridge(intent: CubeAdIntentResponse): boolean {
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
    console.warn('[CubeShooterShop] Native AdMob bridge invocation warning:', err);
  }
  return false;
}

// --- Level Progression Persistence (Levels unlocked/scores only — never coins or boosters) ---

export function loadCubeShooterProgress(uid?: string | null): LevelProgressRecord {
  const key = `${PROGRESS_STORAGE_PREFIX}_${uid || 'guest'}`;
  const fallback: LevelProgressRecord = {
    highestUnlockedLevel: 1, // Level 0 (Tutorial) and Level 1 always playable
    completedLevels: [],
    levelBestScores: {},
    levelStars: {},
    tutorialCompleted: false,
  };

  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      highestUnlockedLevel: Math.max(1, Number(parsed.highestUnlockedLevel) || 1),
      completedLevels: Array.isArray(parsed.completedLevels)
        ? parsed.completedLevels.filter((n: unknown) => typeof n === 'number')
        : [],
      levelBestScores:
        parsed.levelBestScores && typeof parsed.levelBestScores === 'object'
          ? parsed.levelBestScores
          : {},
      levelStars:
        parsed.levelStars && typeof parsed.levelStars === 'object' ? parsed.levelStars : {},
      tutorialCompleted: Boolean(parsed.tutorialCompleted),
    };
  } catch {
    return fallback;
  }
}

export function saveCubeShooterLevelCompletion(
  level: number,
  score: number,
  stars: number,
  uid?: string | null
): LevelProgressRecord {
  const prev = loadCubeShooterProgress(uid);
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

  const next: LevelProgressRecord = {
    highestUnlockedLevel: Math.max(prev.highestUnlockedLevel, level + 1),
    completedLevels: Array.from(completedSet).sort((a, b) => a - b),
    levelBestScores: nextBestScores,
    levelStars: nextStars,
    tutorialCompleted: prev.tutorialCompleted || level === 0,
  };

  if (typeof window !== 'undefined') {
    try {
      const key = `${PROGRESS_STORAGE_PREFIX}_${uid || 'guest'}`;
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }

  return next;
}
