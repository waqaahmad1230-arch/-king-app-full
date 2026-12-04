export type BlockColor =
  | 'gold'
  | 'cyan'
  | 'emerald'
  | 'purple'
  | 'ruby'
  | 'amber'
  | 'sapphire';

export interface CellCoord {
  row: number;
  col: number;
}

export interface PlacedBlock {
  id: string;
  color: BlockColor;
  placedAt: number;
}

export type BoardGrid = (PlacedBlock | null)[][];

export type ShapeMatrix = number[][];

export interface ShapeDefinition {
  id: string;
  name: string;
  matrix: ShapeMatrix;
  color: BlockColor;
  width: number;
  height: number;
}

export interface BlastResult {
  rowsToClear: number[];
  colsToClear: number[];
  blastedCells: CellCoord[];
  totalLines: number;
  pointsEarned: number;
  comboCount: number;
  isCombo: boolean;
}

export interface PlacementResult {
  success: boolean;
  placedCells: CellCoord[];
  blastResult?: BlastResult;
  isGameOver: boolean;
  scoreGained: number;
}

export interface GameStats {
  score: number;
  bestScore: number;
  linesCleared: number;
  combosCount: number;
  level: number;
  movesCount: number;
}

export const GRID_SIZE = 8;

export const BLOCK_PALETTE: Record<BlockColor, {
  hex: number;
  css: string;
  glow: string;
  border: string;
  name: string;
}> = {
  gold: {
    hex: 0xffd700,
    css: '#FFD700',
    glow: 'rgba(255, 215, 0, 0.6)',
    border: '#FFE55C',
    name: 'Royal Gold',
  },
  cyan: {
    hex: 0x00f0ff,
    css: '#00F0FF',
    glow: 'rgba(0, 240, 255, 0.6)',
    border: '#70F7FF',
    name: 'Cyber Cyan',
  },
  emerald: {
    hex: 0x10b981,
    css: '#10B981',
    glow: 'rgba(16, 185, 129, 0.6)',
    border: '#6EE7B7',
    name: 'Emerald Green',
  },
  purple: {
    hex: 0xa855f7,
    css: '#A855F7',
    glow: 'rgba(168, 85, 247, 0.6)',
    border: '#D8B4FE',
    name: 'Amethyst Purple',
  },
  ruby: {
    hex: 0xf43f5e,
    css: '#F43F5E',
    glow: 'rgba(244, 63, 94, 0.6)',
    border: '#FDA4AF',
    name: 'Ruby Crimson',
  },
  amber: {
    hex: 0xf59e0b,
    css: '#F59E0B',
    glow: 'rgba(245, 158, 11, 0.6)',
    border: '#FCD34D',
    name: 'Imperial Amber',
  },
  sapphire: {
    hex: 0x3b82f6,
    css: '#3B82F6',
    glow: 'rgba(59, 130, 246, 0.6)',
    border: '#93C5FD',
    name: 'Sapphire Blue',
  },
};
