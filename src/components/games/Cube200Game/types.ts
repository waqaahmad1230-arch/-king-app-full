export type Cube200ColorId =
  | 'gold'
  | 'cyan'
  | 'crimson'
  | 'emerald'
  | 'violet'
  | 'amber'
  | 'cobalt'
  | 'rose';

export type Cube200BoosterType = 'magnet' | 'wand' | 'hammer' | 'shuffle';

export type Cube200RewardSku =
  | 'coins'
  | 'hearts'
  | 'magnet'
  | 'wand'
  | 'hammer'
  | 'shuffle'
  | 'starter_pack';

export interface Cube200ColorDef {
  id: Cube200ColorId;
  name: string;
  hex: string;
  emissiveHex: string;
  badgeTextClass: string;
  bgGradient: string;
}

export interface Cube200Layer {
  color: Cube200ColorId;
  hp: number;
  maxHp: number;
}

export interface Cube200TargetCell {
  id: string;
  gx: number;
  gy: number;
  gz: number;
  layers: Cube200Layer[];
  activeLayerIdx: number;
  destroyed: boolean;
}

export interface Cube200InventoryShooter {
  id: string;
  color: Cube200ColorId;
  ammo: number;
  maxAmmo: number;
  waveHint: number;
}

export type Cube200SlotStatus = 'idle' | 'searching' | 'firing' | 'blocked';

export interface Cube200ActiveSlot {
  slotIndex: number; // 0..4
  id: string;
  color: Cube200ColorId;
  ammo: number;
  maxAmmo: number;
  cooldownRemainingMs: number;
  status: Cube200SlotStatus;
  currentX: number; // live horizontal position clamped inside assigned lane bounds
  targetAimX: number; // desired horizontal target X inside assigned lane bounds
  aimYawRad: number; // smooth cannon head yaw toward tracked/aligned cube
  lastTargetId: string | null;
  lastBlockedColor: Cube200ColorId | null;
  shotsFired: number;
}

export interface Cube200ShotEvent {
  id: string;
  slotIndex: number;
  color: Cube200ColorId;
  sourceWorldX: number;
  targetCellId: string;
  targetWorldX: number;
  targetWorldY: number;
  targetWorldZ: number;
  layerRemoved: boolean;
  cellDestroyed: boolean;
  revealedColor: Cube200ColorId | null;
  timestampMs: number;
}

export interface Cube200LevelMetadata {
  level: number;
  city: string;
  title: string;
  shapeName: string;
  subtitle: string;
  isTutorial: boolean;
  isBoss: boolean;
  difficultyLabel: string;
  targetRotationSpeed: number; // rad/s
  lateralOscillationAmp: number; // world units (0 for static X)
  lateralOscillationSpeed: number; // rad/s
  maxLayers: number;
  colorCount: number;
}

export interface Cube200SimulationState {
  level: number;
  metadata: Cube200LevelMetadata;
  voxels: Cube200TargetCell[];
  slots: (Cube200ActiveSlot | null)[]; // length 5
  inventoryDeck: Cube200InventoryShooter[];
  visibleTraySize: number;
  elapsedMs: number;
  targetYawRad: number;
  targetOffsetX: number;
  targetOffsetY: number;
  score: number;
  comboCount: number;
  totalInitialLayers: number;
  remainingLayers: number;
  shotsFiredTotal: number;
  phase: 'playing' | 'won' | 'lost';
  statusBanner: string;
  recentShots: Cube200ShotEvent[];
}

export interface Cube200ProgressRecord {
  highestUnlockedLevel: number; // 1..200
  highestCompletedLevel: number; // 0..200
  completedLevels: number[];
  levelBestScores: Record<number, number>;
  levelStars: Record<number, number>;
  totalScore: number;
}

export interface Cube200ServerState {
  ok?: boolean;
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
  boosters: Record<Cube200BoosterType, number>;
  highestCompletedLevel: number;
  totalScore: number;
  completedLevels: number[];
  adsAvailable: boolean;
  adUnitId: string;
  dailyAdStats: {
    verifiedToday: number;
    dailyLimit: number;
    cooldownSeconds: number;
  };
  shopRewards: {
    coins: { label: string; amount: number; sku: Cube200RewardSku };
    hearts: { label: string; amount: number; sku: Cube200RewardSku };
    magnet: { label: string; amount: number; sku: Cube200RewardSku };
    wand: { label: string; amount: number; sku: Cube200RewardSku };
    hammer: { label: string; amount: number; sku: Cube200RewardSku };
    shuffle: { label: string; amount: number; sku: Cube200RewardSku };
    starter_pack: {
      title: string;
      subtitle: string;
      rewardCoins: number;
      rewardHearts: number;
      boosters: Record<Cube200BoosterType, number>;
      sku: Cube200RewardSku;
    };
  };
}
