import {
  BoardGrid,
  ShapeDefinition,
  ShapeMatrix,
  CellCoord,
  PlacedBlock,
  BlastResult,
  BlockColor,
  GRID_SIZE,
} from '../types';

export const RAW_SHAPE_TEMPLATES: {
  name: string;
  matrix: ShapeMatrix;
  color: BlockColor;
}[] = [
  // 1x1 Single
  { name: 'Dot', matrix: [[1]], color: 'gold' },

  // Dominoes
  { name: 'Domino H', matrix: [[1, 1]], color: 'cyan' },
  { name: 'Domino V', matrix: [[1], [1]], color: 'cyan' },

  // Triominoes
  { name: 'Trio H', matrix: [[1, 1, 1]], color: 'emerald' },
  { name: 'Trio V', matrix: [[1], [1], [1]], color: 'emerald' },
  { name: 'Corner 2x2 TR', matrix: [[1, 1], [0, 1]], color: 'purple' },
  { name: 'Corner 2x2 TL', matrix: [[1, 1], [1, 0]], color: 'purple' },
  { name: 'Corner 2x2 BR', matrix: [[0, 1], [1, 1]], color: 'purple' },
  { name: 'Corner 2x2 BL', matrix: [[1, 0], [1, 1]], color: 'purple' },

  // Tetrominoes
  { name: 'Tetra H', matrix: [[1, 1, 1, 1]], color: 'amber' },
  { name: 'Tetra V', matrix: [[1], [1], [1], [1]], color: 'amber' },
  { name: 'Square 2x2', matrix: [[1, 1], [1, 1]], color: 'gold' },
  { name: 'T-Shape Down', matrix: [[1, 1, 1], [0, 1, 0]], color: 'sapphire' },
  { name: 'T-Shape Up', matrix: [[0, 1, 0], [1, 1, 1]], color: 'sapphire' },
  { name: 'T-Shape Right', matrix: [[1, 0], [1, 1], [1, 0]], color: 'sapphire' },
  { name: 'T-Shape Left', matrix: [[0, 1], [1, 1], [0, 1]], color: 'sapphire' },
  { name: 'Z-Shape H', matrix: [[1, 1, 0], [0, 1, 1]], color: 'ruby' },
  { name: 'S-Shape H', matrix: [[0, 1, 1], [1, 1, 0]], color: 'ruby' },
  { name: 'L-Shape 3x2 Normal', matrix: [[1, 0], [1, 0], [1, 1]], color: 'emerald' },
  { name: 'L-Shape 3x2 Invert', matrix: [[0, 1], [0, 1], [1, 1]], color: 'emerald' },
  { name: 'L-Shape 2x3 Normal', matrix: [[1, 1, 1], [1, 0, 0]], color: 'emerald' },
  { name: 'L-Shape 2x3 Invert', matrix: [[1, 1, 1], [0, 0, 1]], color: 'emerald' },

  // Pentaminoes & Big Shapes
  { name: 'Penta H', matrix: [[1, 1, 1, 1, 1]], color: 'purple' },
  { name: 'Penta V', matrix: [[1], [1], [1], [1], [1]], color: 'purple' },
  { name: 'Big L 3x3', matrix: [[1, 0, 0], [1, 0, 0], [1, 1, 1]], color: 'amber' },
  { name: 'Big L 3x3 Invert', matrix: [[0, 0, 1], [0, 0, 1], [1, 1, 1]], color: 'amber' },
  { name: 'Square 3x3', matrix: [[1, 1, 1], [1, 1, 1], [1, 1, 1]], color: 'gold' },
];

export function createEmptyBoard(): BoardGrid {
  const grid: BoardGrid = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    const row: (PlacedBlock | null)[] = [];
    for (let c = 0; c < GRID_SIZE; c++) {
      row.push(null);
    }
    grid.push(row);
  }
  return grid;
}

export function cloneBoard(board: BoardGrid): BoardGrid {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function generateShapeFromTemplate(
  index?: number,
  overrideColor?: BlockColor
): ShapeDefinition {
  const chosenIndex =
    typeof index === 'number' && index >= 0 && index < RAW_SHAPE_TEMPLATES.length
      ? index
      : Math.floor(Math.random() * RAW_SHAPE_TEMPLATES.length);
  const template = RAW_SHAPE_TEMPLATES[chosenIndex];
  const id = `shape-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const height = template.matrix.length;
  const width = template.matrix[0].length;

  return {
    id,
    name: template.name,
    matrix: template.matrix,
    color: overrideColor || template.color,
    width,
    height,
  };
}

export function getFreshOfferShapes(count = 3): ShapeDefinition[] {
  const shapes: ShapeDefinition[] = [];
  for (let i = 0; i < count; i++) {
    shapes.push(generateShapeFromTemplate());
  }
  return shapes;
}

export function canPlaceShape(
  board: BoardGrid,
  shape: ShapeMatrix,
  startRow: number,
  startCol: number
): boolean {
  const shapeH = shape.length;
  const shapeW = shape[0].length;

  if (startRow < 0 || startCol < 0) return false;
  if (startRow + shapeH > GRID_SIZE || startCol + shapeW > GRID_SIZE) return false;

  for (let r = 0; r < shapeH; r++) {
    for (let c = 0; c < shapeW; c++) {
      if (shape[r][c] === 1) {
        const boardR = startRow + r;
        const boardC = startCol + c;
        if (board[boardR][boardC] !== null) {
          return false;
        }
      }
    }
  }

  return true;
}

export function placeShape(
  board: BoardGrid,
  shape: ShapeMatrix,
  startRow: number,
  startCol: number,
  color: BlockColor
): { newBoard: BoardGrid; placedCells: CellCoord[] } {
  if (!canPlaceShape(board, shape, startRow, startCol)) {
    throw new Error('Invalid block placement location.');
  }

  const newBoard = cloneBoard(board);
  const placedCells: CellCoord[] = [];
  const now = Date.now();

  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[0].length; c++) {
      if (shape[r][c] === 1) {
        const boardR = startRow + r;
        const boardC = startCol + c;
        newBoard[boardR][boardC] = {
          id: `block-${boardR}-${boardC}-${now}`,
          color,
          placedAt: now,
        };
        placedCells.push({ row: boardR, col: boardC });
      }
    }
  }

  return { newBoard, placedCells };
}

export function checkCompletedLines(board: BoardGrid): {
  rowsToClear: number[];
  colsToClear: number[];
} {
  const rowsToClear: number[] = [];
  const colsToClear: number[] = [];

  // Check all rows
  for (let r = 0; r < GRID_SIZE; r++) {
    let full = true;
    for (let c = 0; c < GRID_SIZE; c++) {
      if (board[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) {
      rowsToClear.push(r);
    }
  }

  // Check all columns
  for (let c = 0; c < GRID_SIZE; c++) {
    let full = true;
    for (let r = 0; r < GRID_SIZE; r++) {
      if (board[r][c] === null) {
        full = false;
        break;
      }
    }
    if (full) {
      colsToClear.push(c);
    }
  }

  return { rowsToClear, colsToClear };
}

export function clearCompletedLines(
  board: BoardGrid,
  rowsToClear: number[],
  colsToClear: number[]
): { clearedBoard: BoardGrid; blastedCells: CellCoord[] } {
  const clearedBoard = cloneBoard(board);
  const blastedSet = new Set<string>();
  const blastedCells: CellCoord[] = [];

  for (const r of rowsToClear) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const key = `${r},${c}`;
      if (!blastedSet.has(key)) {
        blastedSet.add(key);
        blastedCells.push({ row: r, col: c });
      }
      clearedBoard[r][c] = null;
    }
  }

  for (const c of colsToClear) {
    for (let r = 0; r < GRID_SIZE; r++) {
      const key = `${r},${c}`;
      if (!blastedSet.has(key)) {
        blastedSet.add(key);
        blastedCells.push({ row: r, col: c });
      }
      clearedBoard[r][c] = null;
    }
  }

  return { clearedBoard, blastedCells };
}

export function calculateScoreGain(
  placedCellsCount: number,
  totalLinesCleared: number,
  comboCount: number
): { points: number; bonusLabel: string } {
  // 10 points per placed block
  let points = placedCellsCount * 10;
  let bonusLabel = '';

  if (totalLinesCleared > 0) {
    // Line clearing bonuses
    let lineBonus = 0;
    if (totalLinesCleared === 1) {
      lineBonus = 100;
      bonusLabel = 'SINGLE!';
    } else if (totalLinesCleared === 2) {
      lineBonus = 300;
      bonusLabel = 'DOUBLE BLAST!';
    } else if (totalLinesCleared === 3) {
      lineBonus = 600;
      bonusLabel = 'TRIPLE BLAST!';
    } else if (totalLinesCleared === 4) {
      lineBonus = 1000;
      bonusLabel = 'QUAD BLAST!!';
    } else {
      lineBonus = totalLinesCleared * 300;
      bonusLabel = 'MEGA BLAST!!!';
    }

    // Combo streak multiplier: e.g. combo 1 -> 1.0x, combo 2 -> 1.5x, combo 3 -> 2.0x
    const multiplier = 1 + Math.max(0, comboCount - 1) * 0.5;
    const multipliedLineBonus = Math.round(lineBonus * multiplier);
    points += multipliedLineBonus;

    if (comboCount > 1) {
      bonusLabel = `${bonusLabel} ${comboCount}x COMBO!`;
    }
  }

  return { points, bonusLabel };
}

export function hasAnyValidMove(
  board: BoardGrid,
  shapes: (ShapeDefinition | null)[]
): boolean {
  const activeShapes = shapes.filter(
    (s): s is ShapeDefinition => s !== null && s !== undefined
  );
  if (activeShapes.length === 0) return true; // Waiting for new offer

  for (const shape of activeShapes) {
    const shapeH = shape.matrix.length;
    const shapeW = shape.matrix[0].length;

    for (let r = 0; r <= GRID_SIZE - shapeH; r++) {
      for (let c = 0; c <= GRID_SIZE - shapeW; c++) {
        if (canPlaceShape(board, shape.matrix, r, c)) {
          return true; // At least one position is playable
        }
      }
    }
  }

  return false; // No shape can fit anywhere -> GAME OVER
}

export function findValidPositionsForShape(
  board: BoardGrid,
  shape: ShapeMatrix
): CellCoord[] {
  const positions: CellCoord[] = [];
  const shapeH = shape.length;
  const shapeW = shape[0].length;

  for (let r = 0; r <= GRID_SIZE - shapeH; r++) {
    for (let c = 0; c <= GRID_SIZE - shapeW; c++) {
      if (canPlaceShape(board, shape, r, c)) {
        positions.push({ row: r, col: c });
      }
    }
  }

  return positions;
}
