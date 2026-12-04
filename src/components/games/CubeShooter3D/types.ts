export type CubeColorId =
  | 'gold'
  | 'cyan'
  | 'emerald'
  | 'ruby'
  | 'violet'
  | 'amber'
  | 'cobalt'
  | 'coral'
  | 'lime'
  | 'magenta'
  | 'teal'
  | 'indigo'
  | 'rose'
  | 'pearl'
  | 'bronze'
  | 'mint'
  | 'orange'
  | 'sky'
  | 'plum'
  | 'silver';

export interface CubeColorSpec {
  id: CubeColorId;
  name: string;
  hex: number;
  css: string;
  glow: string;
}

export type CubeBoosterType = 'magnet' | 'magic_wand' | 'hammer' | 'cannon';

export type CubeRewardSku =
  | 'coins'
  | 'hearts'
  | 'magnet'
  | 'magic_wand'
  | 'hammer'
  | 'cannon'
  | 'deluxe_bundle';

export interface CubeLayerSpec {
  layerIndex: number; // 0 = outer shell, 1 = middle layer, 2 = inner core
  color: CubeColorId;
  hp: number;
  maxHp: number;
}

export interface TargetVoxelCell {
  id: string;
  gx: number;
  gy: number;
  gz: number;
  layers: CubeLayerSpec[]; // Sorted from layer 0 (outermost) inward
  currentLayerIdx: number; // Active exposed layer index; >= layers.length means fully destroyed
  destroyed: boolean;
}

export interface WeaponCube {
  id: string;
  power: number; // Number shown on the weapon cube = damage strength
  color: CubeColorId;
  selectedSlotIndex: number | null;
}

export interface DamageFormulaConfig {
  /** Linear multiplier applied to weapon cube number (default: 1 => damage = power * 1) */
  baseMultiplier: number;
  /** Optional bonus multiplier when weapon color matches hit cube color (default: 1 => no arbitrary bias) */
  colorMatchMultiplier: number;
  /** Optional flat bonus per simultaneous slot filled (default: 0) */
  salvoSlotBonus: number;
  /** How simultaneous 5-cube attacks pick exposed cubes */
  targetDistribution: 'front_exposed_first' | 'color_priority_then_front';
}

export interface DeluxeBundleConfig {
  enabled: boolean;
  title: string;
  subtitle: string;
  rewardCoins: number;
  rewardHearts: number;
  boosters: Record<CubeBoosterType, number>;
}

export interface CubeShooterGameConfig {
  maxAttackSlots: number;
  weaponRackSize: number;
  defaultShotsPerLevelBase: number;
  rotationSpeedRadPerSec: number;
  targetVoxelSize: number;
  targetVoxelStep: number;
  shooterCubeSize: number;
  damageFormula: DamageFormulaConfig;
  hearts: {
    maxHearts: number;
    recoveryIntervalSeconds: number;
  };
  deluxeBundleReward: DeluxeBundleConfig;
}

export interface SalvoHitRecord {
  slotIndex: number;
  weaponId: string;
  weaponPower: number;
  weaponColor: CubeColorId;
  targetCellId: string;
  hitLayerIndex: number;
  hitLayerColor: CubeColorId;
  damageDealt: number;
  layerDestroyed: boolean;
  revealedInnerColor: CubeColorId | null;
  cellFullyDestroyed: boolean;
}

export interface LevelProgressRecord {
  highestUnlockedLevel: number;
  completedLevels: number[];
  levelBestScores: Record<number, number>;
  levelStars: Record<number, number>;
  tutorialCompleted: boolean;
}

export interface CubeShooterLevelState {
  level: number;
  targetName: string;
  targetCategory: 'tutorial' | 'animal' | 'geometric';
  colorCount: number;
  paletteUsed: CubeColorId[];
  cells: TargetVoxelCell[];
  attackSlots: (WeaponCube | null)[];
  weaponRack: WeaponCube[];
  shotsRemaining: number;
  shotsUsed: number;
  score: number;
  totalHpRemaining: number;
  totalMaxHp: number;
  status: 'playing' | 'won' | 'lost';
  lastHits: SalvoHitRecord[];
  tutorialStep: number; // Used during Level 0 interactive tutorial
}

export type JourneyRewardKind = 'coins' | 'infinite_hearts' | 'booster';

export interface JourneyRewardMilestone {
  level: number;
  kind: JourneyRewardKind;
  amount: number;
  durationMinutes?: number;
  boosterType?: CubeBoosterType;
  label: string;
}

export interface JourneyCityMilestone {
  level: number;
  city: string;
  country: string;
  landmark: string;
  themeAccent: string;
}

export interface CubeShooterServerState {
  uid: string | null;
  authenticated: boolean;
  hearts: number;
  maxHearts: number;
  recoveryIntervalSeconds: number;
  recoveryRemainingSeconds: number;
  nextHeartAt: string | null;
  infiniteHeartsActive: boolean;
  infiniteHeartsUntil: string | null;
  infiniteHeartsRemainingSeconds: number;
  coins: number;
  boosters: Record<CubeBoosterType, number>;
  highestCompletedLevel: number;
  claimedMilestones: number[];
  journeyRewards: JourneyRewardMilestone[];
  journeyCities: JourneyCityMilestone[];
  adsAvailable: boolean;
  adUnitId: string;
  dailyAdStats: {
    verifiedToday: number;
    dailyLimit: number;
    cooldownSeconds: number;
  };
  shopRewards: {
    coins: { label: string; amount: number; sku: 'coins' };
    hearts: { label: string; amount: number; sku: 'hearts' };
    magnet: { label: string; amount: number; sku: 'magnet' };
    magic_wand: { label: string; amount: number; sku: 'magic_wand' };
    hammer: { label: string; amount: number; sku: 'hammer' };
    cannon: { label: string; amount: number; sku: 'cannon' };
    deluxe_bundle: DeluxeBundleConfig & { sku: 'deluxe_bundle' };
  };
}
