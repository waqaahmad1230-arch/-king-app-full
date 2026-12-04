import { Cube200ColorDef, Cube200ColorId } from '../types';

export const CUBE200_TOTAL_LEVELS = 200;
export const CUBE200_SLOT_COUNT = 5;

// 5 fixed foreground turret lane centers evenly spaced beneath the rotating sculpture
export const CUBE200_SLOT_LANES_X: readonly number[] = [-1.16, -0.58, 0, 0.58, 1.16];

// Maximum left/right horizontal travel within each shooter's own lane (0.58 spacing -> 0.28 min center gap)
export const CUBE200_LANE_MOVE_HALF_SPAN = 0.15;
export const CUBE200_TRACK_SPEED = 2.8; // world units / second smooth horizontal tracking speed

// Configurable lane alignment + small forgiving aiming tolerance relative to cannon's current X
export const CUBE200_LANE_HALF_WIDTH = 0.22;
export const CUBE200_AIM_TOLERANCE = 0.12;

// Target voxel dimensions (restored original smaller rotating cube size)
export const CUBE200_VOXEL_SIZE = 0.11;
export const CUBE200_VOXEL_STEP = 0.125;

// Compact cartoon cannon scale and fixed spatial separation from target
export const CUBE200_TURRET_HEAD_SIZE = 0.26;
export const CUBE200_TURRET_Y = -1.75;
export const CUBE200_TURRET_Z = 3.65;

// Target sculpture world anchor (upper-center arena, well separated from bottom cannons)
export const CUBE200_TARGET_BASE_Y = 0.38;
export const CUBE200_TARGET_CENTER_Z = -0.85;

export function getSlotLanesForLevel(level: number): readonly number[] {
  const count = Math.min(5, Math.max(1, level));
  if (count === 1) return [0];
  if (count === 2) return [-0.52, 0.52];
  if (count === 3) return [-0.78, 0, 0.78];
  if (count === 4) return [-1.02, -0.34, 0.34, 1.02];
  return [-1.16, -0.58, 0, 0.58, 1.16];
}

// Default fire interval per slot (ms) when a matching cube is aligned & exposed
export const CUBE200_FIRE_COOLDOWN_MS = 145;
export const CUBE200_FIRST_SHOT_DELAY_MS = 65;

export const CUBE200_PALETTE: Record<Cube200ColorId, Cube200ColorDef> = {
  gold: {
    id: 'gold',
    name: 'Gold',
    hex: '#fbbf24',
    emissiveHex: '#b45309',
    badgeTextClass: 'text-amber-300',
    bgGradient: 'from-amber-400 to-yellow-600',
  },
  cyan: {
    id: 'cyan',
    name: 'Cyan',
    hex: '#22d3ee',
    emissiveHex: '#0e7490',
    badgeTextClass: 'text-cyan-300',
    bgGradient: 'from-cyan-400 to-sky-600',
  },
  crimson: {
    id: 'crimson',
    name: 'Crimson',
    hex: '#f43f5e',
    emissiveHex: '#9f1239',
    badgeTextClass: 'text-rose-300',
    bgGradient: 'from-rose-400 to-red-600',
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald',
    hex: '#10b981',
    emissiveHex: '#065f46',
    badgeTextClass: 'text-emerald-300',
    bgGradient: 'from-emerald-400 to-green-600',
  },
  violet: {
    id: 'violet',
    name: 'Violet',
    hex: '#a855f7',
    emissiveHex: '#6b21a8',
    badgeTextClass: 'text-purple-300',
    bgGradient: 'from-purple-400 to-violet-700',
  },
  amber: {
    id: 'amber',
    name: 'Copper',
    hex: '#fb923c',
    emissiveHex: '#9a3412',
    badgeTextClass: 'text-orange-300',
    bgGradient: 'from-orange-400 to-amber-700',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Cobalt',
    hex: '#3b82f6',
    emissiveHex: '#1d4ed8',
    badgeTextClass: 'text-blue-300',
    bgGradient: 'from-blue-400 to-indigo-700',
  },
  rose: {
    id: 'rose',
    name: 'Magenta',
    hex: '#ec4899',
    emissiveHex: '#9d174d',
    badgeTextClass: 'text-pink-300',
    bgGradient: 'from-pink-400 to-rose-700',
  },
};

export const CUBE200_COLOR_ORDER: readonly Cube200ColorId[] = [
  'gold',
  'cyan',
  'crimson',
  'emerald',
  'violet',
  'amber',
  'cobalt',
  'rose',
];

export const DEFAULT_CUBE200_CONFIG = {
  hearts: {
    maxHearts: 5,
    recoveryIntervalSeconds: 900, // 15 minutes
  },
  shopDefaults: {
    coinsPerAd: 50,
    heartsPerAd: 2,
    boosterPerAd: 1,
    starterPack: {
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
  },
  scoring: {
    pointsPerCubeDestroyed: 25,
    pointsPerLayerRevealBonus: 15,
    comboBonusStep: 5,
    levelClearBonusPerLevel: 40,
  },
} as const;
