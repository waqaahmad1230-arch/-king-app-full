export type KingCubeColor =
  | 'red'
  | 'blue'
  | 'green'
  | 'yellow'
  | 'purple'
  | 'cyan'
  | 'orange'
  | 'gold';

export type KingCubeGameStatus =
  | 'playing'
  | 'won'
  | 'lost';

export interface KingCubeCell {
  id: string;
  x: number;
  y: number;
  z: number;
  color: KingCubeColor;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  isBlocker: boolean;
}

export interface KingCubeCannon {
  id: string;
  color: KingCubeColor;
  position: number;
  enabled: boolean;
  firing: boolean;
}

export interface KingCubeProjectile {
  id: string;
  color: KingCubeColor;
  cannonId: string;
  targetCellId: string;
}

export interface KingCubeLevelConfig {
  level: number;
  targetName: string;
  targetType: 'geometry' | 'animal' | 'hybrid' | 'boss';
  rotationSpeed: number;
  cells: KingCubeCell[];
  cannons: KingCubeCannon[];
  maxShots: number;
}

export interface KingCubeProgress {
  highestUnlockedLevel: number;
  highestCompletedLevel: number;
  completedLevels: number[];
  totalStars: number;
}

export interface KingCubeGameState {
  level: number;
  status: KingCubeGameStatus;
  score: number;
  shotsRemaining: number;
  cells: KingCubeCell[];
  cannons: KingCubeCannon[];
}
