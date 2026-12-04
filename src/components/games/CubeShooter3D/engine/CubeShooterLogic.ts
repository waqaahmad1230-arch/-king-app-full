import { DEFAULT_CUBE_SHOOTER_CONFIG } from '../config/cubeShooterConfig';
import {
  CubeBoosterType,
  CubeColorId,
  CubeShooterGameConfig,
  CubeShooterLevelState,
  SalvoHitRecord,
  TargetVoxelCell,
  WeaponCube,
} from '../types';
import { buildLevelTargetCells, getLevelMeta } from './LevelTargets';

let weaponCounter = 0;

function nextWeaponId(): string {
  weaponCounter += 1;
  return `wpn_${Date.now()}_${weaponCounter}_${Math.floor(Math.random() * 10000)}`;
}

export function computeTargetRemainingHp(cells: TargetVoxelCell[]): number {
  let total = 0;
  for (const cell of cells) {
    if (cell.destroyed) continue;
    for (let i = cell.currentLayerIdx; i < cell.layers.length; i++) {
      total += Math.max(0, cell.layers[i].hp);
    }
  }
  return total;
}

export function generateWeaponRack(
  level: number,
  palette: CubeColorId[],
  rackSize: number
): WeaponCube[] {
  const safePalette: CubeColorId[] = palette.length > 0 ? palette : ['gold', 'cyan'];
  const minPower = level === 0 ? 1 : 2;
  const maxPower = level === 0 ? 2 : Math.min(8, 3 + Math.floor(level / 2));

  const rack: WeaponCube[] = [];
  for (let i = 0; i < rackSize; i++) {
    const color = safePalette[i % safePalette.length];
    // Deterministic-friendly variety ensuring both low & high damage numbers exist
    const power =
      level === 0
        ? i % 2 === 0
          ? 2
          : 1
        : minPower + (i % (maxPower - minPower + 1));

    rack.push({
      id: nextWeaponId(),
      power,
      color,
      selectedSlotIndex: null,
    });
  }
  return rack;
}

export function createLevelState(
  level: number,
  config: CubeShooterGameConfig = DEFAULT_CUBE_SHOOTER_CONFIG
): CubeShooterLevelState {
  const meta = getLevelMeta(level);
  const { cells, paletteUsed } = buildLevelTargetCells(level);
  const totalHp = computeTargetRemainingHp(cells);

  // Enough shots to comfortably clear with smart weapon picks while preserving challenge
  const weaponRack = generateWeaponRack(level, paletteUsed, config.weaponRackSize);
  const avgPower =
    weaponRack.reduce((sum, w) => sum + w.power, 0) / Math.max(1, weaponRack.length);
  const effectivePerSalvo = config.maxAttackSlots * Math.min(avgPower, 2.2);
  const estimatedNeededShots = Math.ceil(totalHp / Math.max(1, effectivePerSalvo));
  const shotsRemaining =
    level === 0
      ? 10
      : Math.max(config.defaultShotsPerLevelBase, Math.max(cells.length >= 40 ? 18 : 8, estimatedNeededShots + 6));

  return {
    level: meta.level,
    targetName: meta.targetName,
    targetCategory: meta.targetCategory,
    colorCount: paletteUsed.length,
    paletteUsed,
    cells,
    attackSlots: Array(config.maxAttackSlots).fill(null),
    weaponRack,
    shotsRemaining,
    shotsUsed: 0,
    score: 0,
    totalHpRemaining: totalHp,
    totalMaxHp: totalHp,
    status: 'playing',
    lastHits: [],
    tutorialStep: 0,
  };
}

/**
 * Selects a numbered weapon cube from the bottom rack into the first available attack slot (0..4).
 */
export function selectWeaponCube(
  state: CubeShooterLevelState,
  weaponId: string
): CubeShooterLevelState {
  if (state.status !== 'playing') return state;

  const emptySlotIdx = state.attackSlots.findIndex((s) => s === null);
  if (emptySlotIdx === -1) return state; // All 5 slots full

  const wpnIndex = state.weaponRack.findIndex((w) => w.id === weaponId);
  if (wpnIndex === -1) return state;

  const picked = state.weaponRack[wpnIndex];
  const nextSlots = [...state.attackSlots];
  nextSlots[emptySlotIdx] = { ...picked, selectedSlotIndex: emptySlotIdx };

  const nextRack = state.weaponRack.filter((w) => w.id !== weaponId);

  return {
    ...state,
    attackSlots: nextSlots,
    weaponRack: nextRack,
    tutorialStep: state.level === 0 && emptySlotIdx === 4 ? Math.max(state.tutorialStep, 1) : state.tutorialStep,
  };
}

/**
 * Removes a weapon cube from one of the 5 attack slots back into the rack.
 */
export function removeWeaponFromSlot(
  state: CubeShooterLevelState,
  slotIndex: number
): CubeShooterLevelState {
  if (state.status !== 'playing') return state;
  if (slotIndex < 0 || slotIndex >= state.attackSlots.length) return state;

  const current = state.attackSlots[slotIndex];
  if (!current) return state;

  const nextSlots = [...state.attackSlots];
  nextSlots[slotIndex] = null;

  return {
    ...state,
    attackSlots: nextSlots,
    weaponRack: [...state.weaponRack, { ...current, selectedSlotIndex: null }],
  };
}

function cloneCells(cells: TargetVoxelCell[]): TargetVoxelCell[] {
  return cells.map((cell) => ({
    ...cell,
    layers: cell.layers.map((layer) => ({ ...layer })),
  }));
}

/**
 * Configurable per-weapon damage calculation:
 * `round(weapon.power * baseMultiplier * (colorMatch ? colorMatchMultiplier : 1) + salvoSlotBonus)`
 */
export function computeWeaponDamage(
  weapon: WeaponCube,
  targetColor: CubeColorId,
  config: CubeShooterGameConfig = DEFAULT_CUBE_SHOOTER_CONFIG
): number {
  const { baseMultiplier, colorMatchMultiplier, salvoSlotBonus } = config.damageFormula;
  const colorFactor = weapon.color === targetColor ? colorMatchMultiplier : 1;
  return Math.max(1, Math.round(weapon.power * baseMultiplier * colorFactor + salvoSlotBonus));
}

function pickTargetCell(
  cells: TargetVoxelCell[],
  weaponColor: CubeColorId,
  mode: CubeShooterGameConfig['damageFormula']['targetDistribution']
): TargetVoxelCell | null {
  const alive = cells.filter((c) => !c.destroyed && c.currentLayerIdx < c.layers.length);
  if (alive.length === 0) return null;

  if (mode === 'color_priority_then_front') {
    const colorMatched = alive.filter(
      (c) => c.layers[c.currentLayerIdx].color === weaponColor
    );
    if (colorMatched.length > 0) {
      // Pick outermost/frontmost matching cell
      return colorMatched.sort((a, b) => b.gz - a.gz || Math.abs(a.gx) - Math.abs(b.gx))[0];
    }
  }

  // Default: hit exposed frontmost outer blocks first
  return alive.sort((a, b) => b.gz - a.gz || b.gy - a.gy)[0];
}

/**
 * Fires all 5 filled weapon slots simultaneously at the rotating 3D cube target.
 * Updates individual cube HP, breaks outer layers to reveal inner nested cubes,
 * checks win/loss state, and replenishes the bottom weapon rack.
 */
export function executeSalvoAttack(
  state: CubeShooterLevelState,
  config: CubeShooterGameConfig = DEFAULT_CUBE_SHOOTER_CONFIG
): CubeShooterLevelState {
  if (state.status !== 'playing') return state;

  const filledCount = state.attackSlots.filter(Boolean).length;
  if (filledCount < config.maxAttackSlots) {
    return state; // Must fill all 5 slots before coordinated 5-cube attack
  }

  const nextCells = cloneCells(state.cells);
  const hits: SalvoHitRecord[] = [];
  let pointsEarned = 0;

  for (let slotIdx = 0; slotIdx < state.attackSlots.length; slotIdx++) {
    const weapon = state.attackSlots[slotIdx];
    if (!weapon) continue;

    const targetCell = pickTargetCell(
      nextCells,
      weapon.color,
      config.damageFormula.targetDistribution
    );
    if (!targetCell) break; // Target completely destroyed mid-salvo

    let remainingDamage = computeWeaponDamage(
      weapon,
      targetCell.layers[targetCell.currentLayerIdx].color,
      config
    );

    // Apply damage cleanly to current exposed layer (and overflow if layer shatters? Configurable: exact excess or single-layer cap; here cap per layer hit so nested reveals are clearly visible!)
    const activeLayer = targetCell.layers[targetCell.currentLayerIdx];
    const dealt = Math.min(activeLayer.hp, remainingDamage);
    activeLayer.hp -= dealt;

    let layerDestroyed = false;
    let revealedInnerColor: CubeColorId | null = null;
    let cellFullyDestroyed = false;

    if (activeLayer.hp <= 0) {
      activeLayer.hp = 0;
      layerDestroyed = true;
      pointsEarned += activeLayer.maxHp * 25;

      if (targetCell.currentLayerIdx + 1 < targetCell.layers.length) {
        targetCell.currentLayerIdx += 1;
        revealedInnerColor = targetCell.layers[targetCell.currentLayerIdx].color;
      } else {
        targetCell.currentLayerIdx = targetCell.layers.length;
        targetCell.destroyed = true;
        cellFullyDestroyed = true;
        pointsEarned += 50;
      }
    } else {
      pointsEarned += dealt * 10;
    }

    hits.push({
      slotIndex: slotIdx,
      weaponId: weapon.id,
      weaponPower: weapon.power,
      weaponColor: weapon.color,
      targetCellId: targetCell.id,
      hitLayerIndex: activeLayer.layerIndex,
      hitLayerColor: activeLayer.color,
      damageDealt: dealt,
      layerDestroyed,
      revealedInnerColor,
      cellFullyDestroyed,
    });
  }

  const totalHpRemaining = computeTargetRemainingHp(nextCells);
  const nextShotsRemaining = Math.max(0, state.shotsRemaining - 1);
  const allDestroyed = nextCells.every((c) => c.destroyed);

  const nextStatus: CubeShooterLevelState['status'] = allDestroyed
    ? 'won'
    : nextShotsRemaining <= 0
    ? 'lost'
    : 'playing';

  // Refill rack up to weaponRackSize
  const needed = Math.max(0, config.weaponRackSize - state.weaponRack.length);
  const activeColors = Array.from(
    new Set(
      nextCells
        .filter((c) => !c.destroyed && c.currentLayerIdx < c.layers.length)
        .map((c) => c.layers[c.currentLayerIdx].color)
    )
  );
  const refillPalette = activeColors.length > 0 ? activeColors : state.paletteUsed;
  const replenished = generateWeaponRack(state.level, refillPalette, needed);

  return {
    ...state,
    cells: nextCells,
    attackSlots: Array(config.maxAttackSlots).fill(null),
    weaponRack: [...state.weaponRack, ...replenished],
    shotsRemaining: nextShotsRemaining,
    shotsUsed: state.shotsUsed + 1,
    score: state.score + pointsEarned,
    totalHpRemaining,
    status: nextStatus,
    lastHits: hits,
    tutorialStep: state.level === 0 ? 2 : state.tutorialStep,
  };
}

/**
 * Applies a server-authorized booster inside active Cube Shooter gameplay.
 */
export function applyBoosterEffect(
  state: CubeShooterLevelState,
  booster: CubeBoosterType,
  config: CubeShooterGameConfig = DEFAULT_CUBE_SHOOTER_CONFIG
): CubeShooterLevelState {
  if (state.status !== 'playing') return state;

  if (booster === 'magnet') {
    // Magnet pulls the strongest available weapon cubes into empty attack slots
    let nextState = { ...state, attackSlots: [...state.attackSlots], weaponRack: [...state.weaponRack] };
    const sortedRack = [...nextState.weaponRack].sort((a, b) => b.power - a.power);

    for (let i = 0; i < config.maxAttackSlots; i++) {
      if (!nextState.attackSlots[i] && sortedRack.length > 0) {
        const best = sortedRack.shift()!;
        nextState = selectWeaponCube(nextState, best.id);
      }
    }
    return nextState;
  }

  const nextCells = cloneCells(state.cells);
  const hits: SalvoHitRecord[] = [];
  let bonusPoints = 0;

  if (booster === 'hammer') {
    // Smashes frontmost exposed cluster (up to 4 cells)
    const alive = nextCells
      .filter((c) => !c.destroyed)
      .sort((a, b) => b.gz - a.gz || Math.abs(a.gx) - Math.abs(b.gx))
      .slice(0, 4);

    alive.forEach((cell, idx) => {
      const layer = cell.layers[cell.currentLayerIdx];
      const dmg = layer.hp;
      layer.hp = 0;
      bonusPoints += layer.maxHp * 30;
      let revealed: CubeColorId | null = null;
      let full = false;
      if (cell.currentLayerIdx + 1 < cell.layers.length) {
        cell.currentLayerIdx += 1;
        revealed = cell.layers[cell.currentLayerIdx].color;
      } else {
        cell.currentLayerIdx = cell.layers.length;
        cell.destroyed = true;
        full = true;
      }
      hits.push({
        slotIndex: idx,
        weaponId: 'booster_hammer',
        weaponPower: dmg,
        weaponColor: 'gold',
        targetCellId: cell.id,
        hitLayerIndex: layer.layerIndex,
        hitLayerColor: layer.color,
        damageDealt: dmg,
        layerDestroyed: true,
        revealedInnerColor: revealed,
        cellFullyDestroyed: full,
      });
    });
  } else if (booster === 'magic_wand') {
    // Clears all exposed layers sharing the most common exposed color
    const colorCounts = new Map<CubeColorId, number>();
    nextCells.forEach((c) => {
      if (!c.destroyed) {
        const col = c.layers[c.currentLayerIdx].color;
        colorCounts.set(col, (colorCounts.get(col) || 0) + 1);
      }
    });
    let dominantColor: CubeColorId = state.paletteUsed[0] || 'gold';
    let bestCount = -1;
    colorCounts.forEach((cnt, col) => {
      if (cnt > bestCount) {
        bestCount = cnt;
        dominantColor = col;
      }
    });

    nextCells.forEach((cell, idx) => {
      if (cell.destroyed) return;
      const layer = cell.layers[cell.currentLayerIdx];
      if (layer.color !== dominantColor) return;
      const dmg = layer.hp;
      layer.hp = 0;
      bonusPoints += layer.maxHp * 30;
      let revealed: CubeColorId | null = null;
      let full = false;
      if (cell.currentLayerIdx + 1 < cell.layers.length) {
        cell.currentLayerIdx += 1;
        revealed = cell.layers[cell.currentLayerIdx].color;
      } else {
        cell.currentLayerIdx = cell.layers.length;
        cell.destroyed = true;
        full = true;
      }
      hits.push({
        slotIndex: idx % 5,
        weaponId: 'booster_magic_wand',
        weaponPower: dmg,
        weaponColor: dominantColor,
        targetCellId: cell.id,
        hitLayerIndex: layer.layerIndex,
        hitLayerColor: layer.color,
        damageDealt: dmg,
        layerDestroyed: true,
        revealedInnerColor: revealed,
        cellFullyDestroyed: full,
      });
    });
  } else if (booster === 'cannon') {
    // Pierces all nested layers along the central column/cells (up to 3 cells completely vaporized)
    const alive = nextCells
      .filter((c) => !c.destroyed)
      .sort((a, b) => Math.abs(a.gx) - Math.abs(b.gx) || b.gz - a.gz)
      .slice(0, 3);

    alive.forEach((cell, idx) => {
      const layer = cell.layers[cell.currentLayerIdx];
      let totalDmg = 0;
      for (let i = cell.currentLayerIdx; i < cell.layers.length; i++) {
        totalDmg += cell.layers[i].hp;
        cell.layers[i].hp = 0;
      }
      cell.currentLayerIdx = cell.layers.length;
      cell.destroyed = true;
      bonusPoints += totalDmg * 35;

      hits.push({
        slotIndex: idx % 5,
        weaponId: 'booster_cannon',
        weaponPower: totalDmg,
        weaponColor: 'cyan',
        targetCellId: cell.id,
        hitLayerIndex: layer.layerIndex,
        hitLayerColor: layer.color,
        damageDealt: totalDmg,
        layerDestroyed: true,
        revealedInnerColor: null,
        cellFullyDestroyed: true,
      });
    });
  }

  const totalHpRemaining = computeTargetRemainingHp(nextCells);
  const allDestroyed = nextCells.every((c) => c.destroyed);

  return {
    ...state,
    cells: nextCells,
    score: state.score + bonusPoints,
    totalHpRemaining,
    status: allDestroyed ? 'won' : state.status,
    lastHits: hits,
  };
}
