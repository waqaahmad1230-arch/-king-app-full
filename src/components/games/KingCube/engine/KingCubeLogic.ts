import type {
  KingCubeCell,
  KingCubeCannon,
} from '../types';

export interface KingCubeShotResult {
  cannonId: string;
  targetCellId: string;
  cells: KingCubeCell[];
  destroyed: boolean;
}

function isSameColor(
  cannon: KingCubeCannon,
  cell: KingCubeCell,
): boolean {
  return (
    cannon.enabled &&
    cannon.firing &&
    !cell.destroyed &&
    !cell.isBlocker &&
    cannon.color === cell.color
  );
}

export function findMatchingTarget(
  cannon: KingCubeCannon,
  cells: KingCubeCell[],
): KingCubeCell | null {
  const candidates = cells
    .filter((cell) => isSameColor(cannon, cell))
    .sort((a, b) => {
      const distanceA =
        Math.abs(a.x - cannon.position) +
        Math.abs(a.y) +
        Math.abs(a.z);

      const distanceB =
        Math.abs(b.x - cannon.position) +
        Math.abs(b.y) +
        Math.abs(b.z);

      return distanceA - distanceB;
    });

  return candidates[0] ?? null;
}

export function fireMatchingShot(
  cannon: KingCubeCannon,
  cells: KingCubeCell[],
): KingCubeShotResult | null {
  if (!cannon.enabled || !cannon.firing) {
    return null;
  }

  const target = findMatchingTarget(cannon, cells);

  if (!target) {
    return null;
  }

  const updatedCells = cells.map((cell) => {
    if (cell.id !== target.id) {
      return cell;
    }

    const newHp = Math.max(0, cell.hp - 1);

    return {
      ...cell,
      hp: newHp,
      destroyed: newHp === 0,
    };
  });

  return {
    cannonId: cannon.id,
    targetCellId: target.id,
    cells: updatedCells,
    destroyed: target.hp <= 1,
  };
}

export function getRemainingTargetCount(
  cells: KingCubeCell[],
): number {
  return cells.filter(
    (cell) => !cell.destroyed && !cell.isBlocker,
  ).length;
}
