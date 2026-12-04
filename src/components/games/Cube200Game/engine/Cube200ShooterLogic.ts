import {
  CUBE200_AIM_TOLERANCE,
  CUBE200_FIRE_COOLDOWN_MS,
  CUBE200_FIRST_SHOT_DELAY_MS,
  CUBE200_LANE_HALF_WIDTH,
  CUBE200_LANE_MOVE_HALF_SPAN,
  CUBE200_SLOT_COUNT,
  CUBE200_SLOT_LANES_X,
  CUBE200_TARGET_BASE_Y,
  CUBE200_TARGET_CENTER_Z,
  CUBE200_TRACK_SPEED,
  CUBE200_TURRET_Z,
  CUBE200_VOXEL_SIZE,
  CUBE200_VOXEL_STEP,
  DEFAULT_CUBE200_CONFIG,
  getSlotLanesForLevel,
} from '../config/cube200Config';
import {
  buildCube200LevelVoxels,
  getCube200LevelMetadata,
} from '../data/pakistanLevels';
import {
  Cube200ActiveSlot,
  Cube200BoosterType,
  Cube200ColorId,
  Cube200InventoryShooter,
  Cube200ShotEvent,
  Cube200SimulationState,
  Cube200TargetCell,
} from '../types';

export interface LaneInspectionResult {
  aligned: boolean;
  matchedCell: Cube200TargetCell | null;
  blockerCell: Cube200TargetCell | null;
  blockerColor: Cube200ColorId | null;
  status: 'searching' | 'firing' | 'blocked';
  worldX: number;
  worldY: number;
  worldZ: number;
}

export interface TransformedTargetVoxel {
  cell: Cube200TargetCell;
  wx: number;
  wy: number;
  wz: number;
  color: Cube200ColorId;
  occluded: boolean;
}

/**
 * Computes exact world coordinates matching Three.js `targetPivot` transforms:
 * `targetPivot.position = (targetOffsetX, targetOffsetY, CUBE200_TARGET_CENTER_Z)`
 * `targetPivot.rotation.y = targetYawRad`
 */
export function computeVoxelWorldCoords(
  cell: Pick<Cube200TargetCell, 'gx' | 'gy' | 'gz'>,
  targetYawRad: number,
  targetOffsetX: number,
  minVoxelY = 0,
  targetOffsetY = CUBE200_TARGET_BASE_Y
): { wx: number; wy: number; wz: number } {
  const cosY = Math.cos(targetYawRad);
  const sinY = Math.sin(targetYawRad);
  const lx = cell.gx * CUBE200_VOXEL_STEP;
  const lz = cell.gz * CUBE200_VOXEL_STEP;
  return {
    wx: targetOffsetX + lx * cosY + lz * sinY,
    wy: targetOffsetY + (cell.gy - minVoxelY) * CUBE200_VOXEL_STEP,
    wz: CUBE200_TARGET_CENTER_Z + (-lx * sinY + lz * cosY),
  };
}

export function getActiveCellLayerColor(cell: Cube200TargetCell): Cube200ColorId | null {
  if (cell.destroyed || cell.activeLayerIdx >= cell.layers.length) return null;
  return cell.layers[cell.activeLayerIdx].color;
}

export function countRemainingLayers(voxels: Cube200TargetCell[]): number {
  let total = 0;
  for (const cell of voxels) {
    if (cell.destroyed) continue;
    total += Math.max(0, cell.layers.length - cell.activeLayerIdx);
  }
  return total;
}

/**
 * Precomputes world transforms and front-view occlusion once per simulation step
 * across all living voxels (shared across all 5 turret lane evaluations).
 */
export function buildTransformedVoxelSnapshot(
  voxels: Cube200TargetCell[],
  targetYawRad: number,
  targetOffsetX: number,
  targetOffsetY = CUBE200_TARGET_BASE_Y
): TransformedTargetVoxel[] {
  let minY = Infinity;
  for (const c of voxels) {
    if (c.gy < minY) minY = c.gy;
  }
  if (!Number.isFinite(minY)) minY = 0;

  const list: TransformedTargetVoxel[] = [];
  for (const cell of voxels) {
    if (cell.destroyed) continue;
    const color = getActiveCellLayerColor(cell);
    if (!color) continue;
    const { wx, wy, wz } = computeVoxelWorldCoords(
      cell,
      targetYawRad,
      targetOffsetX,
      minY,
      targetOffsetY
    );
    list.push({ cell, wx, wy, wz, color, occluded: false });
  }

  // Sort front-to-back once so occlusion checks terminate early on wz ordering
  list.sort((a, b) => b.wz - a.wz);

  const depthMargin = CUBE200_VOXEL_STEP * 0.45;
  const xOverlap = CUBE200_VOXEL_STEP * 0.92;
  const yOverlap = CUBE200_VOXEL_SIZE * 0.92;

  for (let i = 0; i < list.length; i++) {
    const v = list[i];
    for (let j = 0; j < i; j++) {
      const front = list[j];
      if (front.wz - v.wz <= depthMargin) break;
      if (Math.abs(front.wx - v.wx) < xOverlap && Math.abs(front.wy - v.wy) < yOverlap) {
        v.occluded = true;
        break;
      }
    }
  }

  return list;
}

/**
 * Evaluates a single turret's firing lane (`|wx - slotX| <= laneHalfWidth + aimTolerance`):
 * - No living cubes in lane -> `'searching'` (misaligned, no ammo wasted)
 * - Exposed (unoccluded) cubes in lane contain matching color -> `'firing'` on closest/frontmost match
 * - Exposed cubes in lane are all non-matching colors -> `'blocked'` (never shoot through different color!)
 */
export function inspectSlotFiringLane(
  voxelsOrSnapshot: Cube200TargetCell[] | TransformedTargetVoxel[],
  slotX: number,
  shooterColor: Cube200ColorId,
  targetYawRad: number,
  targetOffsetX: number,
  laneHalfWidth = CUBE200_LANE_HALF_WIDTH,
  aimTolerance = CUBE200_AIM_TOLERANCE,
  targetOffsetY = CUBE200_TARGET_BASE_Y
): LaneInspectionResult {
  const snapshot: TransformedTargetVoxel[] =
    voxelsOrSnapshot.length > 0 && 'cell' in voxelsOrSnapshot[0]
      ? (voxelsOrSnapshot as TransformedTargetVoxel[])
      : buildTransformedVoxelSnapshot(
          voxelsOrSnapshot as Cube200TargetCell[],
          targetYawRad,
          targetOffsetX,
          targetOffsetY
        );

  const effectiveHalfWidth = Math.max(0.05, laneHalfWidth + Math.max(0, aimTolerance));
  const inLane: Array<{ item: TransformedTargetVoxel; distX: number }> = [];

  for (const item of snapshot) {
    const distX = Math.abs(item.wx - slotX);
    if (distX <= effectiveHalfWidth) {
      inLane.push({ item, distX });
    }
  }

  if (inLane.length === 0) {
    return {
      aligned: false,
      matchedCell: null,
      blockerCell: null,
      blockerColor: null,
      status: 'searching',
      worldX: slotX,
      worldY: targetOffsetY,
      worldZ: CUBE200_TARGET_CENTER_Z,
    };
  }

  const exposedInLane = inLane.filter((entry) => !entry.item.occluded);
  const visibleSurface = exposedInLane.length > 0 ? exposedInLane : [inLane[0]];

  // Pick exposed matching-color cube closest to turret beam center, breaking ties frontmost first
  const matching = visibleSurface
    .filter((entry) => entry.item.color === shooterColor)
    .sort((a, b) => b.item.wz - a.item.wz || a.distX - b.distX);

  if (matching.length > 0) {
    const target = matching[0].item;
    return {
      aligned: true,
      matchedCell: target.cell,
      blockerCell: null,
      blockerColor: null,
      status: 'firing',
      worldX: target.wx,
      worldY: target.wy,
      worldZ: target.wz,
    };
  }

  // Otherwise an exposed different-color cube occupies this lane
  visibleSurface.sort((a, b) => a.distX - b.distX || b.item.wz - a.item.wz);
  const blocker = visibleSurface[0].item;
  return {
    aligned: false,
    matchedCell: null,
    blockerCell: blocker.cell,
    blockerColor: blocker.color,
    status: 'blocked',
    worldX: blocker.wx,
    worldY: blocker.wy,
    worldZ: blocker.wz,
  };
}

export function getSlotLaneBounds(slotIndex: number, level = 1): {
  centerX: number;
  minX: number;
  maxX: number;
} {
  const lanes = getSlotLanesForLevel(level);
  const centerX = lanes[slotIndex] ?? 0;
  return {
    centerX,
    minX: centerX - CUBE200_LANE_MOVE_HALF_SPAN,
    maxX: centerX + CUBE200_LANE_MOVE_HALF_SPAN,
  };
}

/**
 * Selects the best exposed matching-color cube strictly reachable within this shooter's
 * own assigned lane `[minX - effectiveHalfWidth, maxX + effectiveHalfWidth]`.
 * Never targets different-color cubes, occluded cubes, or out-of-lane center/far cubes.
 */
export function findBestTrackedTargetForLane(
  snapshot: TransformedTargetVoxel[],
  slotIndex: number,
  currentX: number,
  shooterColor: Cube200ColorId,
  level = 1
): TransformedTargetVoxel | null {
  const { minX, maxX } = getSlotLaneBounds(slotIndex, level);
  const effectiveHalfWidth = CUBE200_LANE_HALF_WIDTH + CUBE200_AIM_TOLERANCE;

  let bestReachable: TransformedTargetVoxel | null = null;
  let bestReachableScore = Infinity;

  for (const item of snapshot) {
    if (item.occluded || item.color !== shooterColor) continue;

    const clampedX = Math.max(minX, Math.min(maxX, item.wx));
    const distFromLane = Math.abs(item.wx - clampedX);
    if (distFromLane > effectiveHalfWidth) continue;

    const distFromCurrent = Math.abs(item.wx - currentX);
    const score = distFromLane * 4 + distFromCurrent - item.wz * 0.05;

    if (score < bestReachableScore) {
      bestReachableScore = score;
      bestReachable = item;
    }
  }

  return bestReachable;
}

function clampAimYaw(dx: number, dz: number): number {
  const yaw = Math.atan2(-dx, -dz);
  return Math.max(-0.55, Math.min(0.55, yaw));
}

/**
 * Generates an ordered, guaranteed-solvable shooter deck matching every cube layer in the level.
 */
export function buildInventoryDeckFromVoxels(
  voxels: Cube200TargetCell[],
  level: number
): Cube200InventoryShooter[] {
  const maxLayerCount = voxels.reduce((m, c) => Math.max(m, c.layers.length), 1);
  const deck: Cube200InventoryShooter[] = [];
  const maxAmmoPerCard = level <= 3 ? 14 : level <= 10 ? 18 : 22;
  let seq = 1;

  for (let wave = 0; wave < maxLayerCount; wave++) {
    const counts = new Map<Cube200ColorId, number>();
    for (const cell of voxels) {
      if (wave < cell.layers.length) {
        const color = cell.layers[wave].color;
        counts.set(color, (counts.get(color) || 0) + 1);
      }
    }

    const waveColors = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
    const colorQueues = waveColors.map(([color, totalCount]) => {
      const cards: Cube200InventoryShooter[] = [];
      let rem = totalCount;
      while (rem > 0) {
        const ammo = Math.min(maxAmmoPerCard, rem);
        rem -= ammo;
        cards.push({
          id: `sh_${level}_w${wave}_${seq++}`,
          color,
          ammo,
          maxAmmo: ammo,
          waveHint: wave,
        });
      }
      return cards;
    });

    let addedInPass = true;
    while (addedInPass) {
      addedInPass = false;
      for (const q of colorQueues) {
        const nextCard = q.shift();
        if (nextCard) {
          deck.push(nextCard);
          addedInPass = true;
        }
      }
    }
  }

  return deck;
}

export function createCube200LevelState(
  level: number,
  options?: { overrideVoxels?: Cube200TargetCell[]; overrideDeck?: Cube200InventoryShooter[] }
): Cube200SimulationState {
  const safeLevel = Math.max(1, Math.min(200, Math.floor(level)));
  const metadata = getCube200LevelMetadata(safeLevel);
  const voxels = options?.overrideVoxels
    ? options.overrideVoxels.map((c) => ({
        ...c,
        layers: c.layers.map((l) => ({ ...l })),
      }))
    : buildCube200LevelVoxels(safeLevel);
  const inventoryDeck = options?.overrideDeck
    ? options.overrideDeck.map((s) => ({ ...s }))
    : buildInventoryDeckFromVoxels(voxels, safeLevel);

  const totalInitialLayers = countRemainingLayers(voxels);

  return {
    level: safeLevel,
    metadata,
    voxels,
    slots: Array.from({ length: CUBE200_SLOT_COUNT }, () => null),
    inventoryDeck,
    visibleTraySize: 6,
    elapsedMs: 0,
    targetYawRad: 0,
    targetOffsetX: 0,
    targetOffsetY: CUBE200_TARGET_BASE_Y,
    score: 0,
    comboCount: 0,
    totalInitialLayers,
    remainingLayers: totalInitialLayers,
    shotsFiredTotal: 0,
    phase: totalInitialLayers === 0 ? 'won' : 'playing',
    statusBanner: metadata.subtitle,
    recentShots: [],
  };
}

/**
 * Selects a shooter from the bottom inventory (`index` in `inventoryDeck`, usually `0..5`)
 * and places it automatically into the next empty slot (`0..4`).
 */
export function selectShooterIntoSlot(
  state: Cube200SimulationState,
  inventoryIndex: number
): { state: Cube200SimulationState; placedSlotIndex: number | null; reason?: string } {
  if (state.phase !== 'playing') {
    return { state, placedSlotIndex: null, reason: 'Stage already finished.' };
  }

  const activeCount = Math.min(5, state.level);
  const nextEmptyIndex = state.slots.slice(0, activeCount).findIndex((s) => s === null);
  if (nextEmptyIndex === -1) {
    return { state, placedSlotIndex: null, reason: `All ${activeCount} shooter slots for Level ${state.level} are full!` };
  }

  if (inventoryIndex < 0 || inventoryIndex >= state.inventoryDeck.length) {
    return { state, placedSlotIndex: null, reason: 'Selected shooter not found in inventory.' };
  }

  const picked = state.inventoryDeck[inventoryIndex];
  const nextDeck = state.inventoryDeck.filter((_, i) => i !== inventoryIndex);
  const nextSlots = [...state.slots];

  const laneBounds = getSlotLaneBounds(nextEmptyIndex, state.level);
  const laneInspect = inspectSlotFiringLane(
    state.voxels,
    laneBounds.centerX,
    picked.color,
    state.targetYawRad,
    state.targetOffsetX,
    CUBE200_LANE_HALF_WIDTH,
    CUBE200_AIM_TOLERANCE,
    state.targetOffsetY ?? CUBE200_TARGET_BASE_Y
  );

  nextSlots[nextEmptyIndex] = {
    slotIndex: nextEmptyIndex,
    id: picked.id,
    color: picked.color,
    ammo: picked.ammo,
    maxAmmo: picked.maxAmmo,
    cooldownRemainingMs: CUBE200_FIRST_SHOT_DELAY_MS,
    status: laneInspect.status,
    currentX: laneBounds.centerX,
    targetAimX: laneBounds.centerX,
    aimYawRad: 0,
    lastTargetId: laneInspect.matchedCell?.id || null,
    lastBlockedColor: laneInspect.blockerColor,
    shotsFired: 0,
  };

  return {
    state: {
      ...state,
      slots: nextSlots,
      inventoryDeck: nextDeck,
      statusBanner: `Loaded ${picked.color.toUpperCase()} shooter (${picked.ammo} ammo) into Slot ${nextEmptyIndex + 1}.`,
    },
    placedSlotIndex: nextEmptyIndex,
  };
}

function checkAllSlotsPermanentlyJammed(state: Cube200SimulationState): boolean {
  const activeCount = Math.min(5, state.level);
  const activeSlots = state.slots.slice(0, activeCount);
  if (activeSlots.some((s) => s === null)) return false;
  if (state.remainingLayers === 0) return false;

  const activeOuterColors = new Set<Cube200ColorId>();
  for (const cell of state.voxels) {
    const color = getActiveCellLayerColor(cell);
    if (color) activeOuterColors.add(color);
  }

  for (const slot of activeSlots) {
    if (slot && slot.ammo > 0 && activeOuterColors.has(slot.color)) {
      return false;
    }
  }
  return true;
}

/**
 * Advances simulation by `dtMs` milliseconds:
 * - Rotates & shifts target sculpture smoothly
 * - Each of the active occupied slots independently evaluates its own firing lane using the shared world transform
 * - Fires 1 shot -> destroys 1 exposed outer cube layer -> decrements ammo by 1
 * - Pauses automatically without wasting ammo when no exposed matching target is aligned in lane
 * - Resumes automatically when a matching cube becomes aligned & exposed
 * - Clears slot automatically when ammo hits 0
 */
export function stepCube200Simulation(
  prevState: Cube200SimulationState,
  dtMs: number,
  options?: { pauseAutoTransform?: boolean }
): { state: Cube200SimulationState; newShots: Cube200ShotEvent[] } {
  if (prevState.phase !== 'playing') {
    return { state: prevState, newShots: [] };
  }

  const clampedDtMs = Math.max(0, Math.min(250, dtMs));
  const dtSec = clampedDtMs / 1000;
  const pauseSpin = Boolean(options?.pauseAutoTransform);
  const nextElapsedMs = prevState.elapsedMs + clampedDtMs;

  const nextYaw = pauseSpin
    ? prevState.targetYawRad
    : prevState.targetYawRad + prevState.metadata.targetRotationSpeed * dtSec;
  const nextOffsetX = pauseSpin
    ? prevState.targetOffsetX
    : prevState.metadata.lateralOscillationAmp > 0
      ? Math.sin((nextElapsedMs / 1000) * prevState.metadata.lateralOscillationSpeed) *
        prevState.metadata.lateralOscillationAmp
      : 0;
  const nextOffsetY = prevState.targetOffsetY ?? CUBE200_TARGET_BASE_Y;

  const nextVoxels: Cube200TargetCell[] = prevState.voxels.map((c) => ({
    ...c,
    layers: c.layers.map((l) => ({ ...l })),
  }));
  const voxelById = new Map<string, Cube200TargetCell>();
  for (const v of nextVoxels) voxelById.set(v.id, v);

  const nextSlots: (Cube200ActiveSlot | null)[] = prevState.slots.map((s) => (s ? { ...s } : null));
  const newShots: Cube200ShotEvent[] = [];

  let nextScore = prevState.score;
  let nextCombo = prevState.comboCount;
  let nextShotsTotal = prevState.shotsFiredTotal;

  // Build world snapshot once; only rebuild in the rare case an earlier slot destroys a cube mid-tick
  let snapshot = buildTransformedVoxelSnapshot(nextVoxels, nextYaw, nextOffsetX, nextOffsetY);

  const activeCount = Math.min(5, prevState.level);
  for (let i = 0; i < activeCount; i++) {
    const slot = nextSlots[i];
    if (!slot) continue;

    if (slot.ammo <= 0) {
      nextSlots[i] = null;
      continue;
    }

    const laneBounds = getSlotLaneBounds(i, prevState.level);
    const prevX = Number.isFinite(slot.currentX) ? slot.currentX : laneBounds.centerX;

    // Track ONLY exposed matching-color cubes reachable in this slot's own assigned lane
    const tracked = findBestTrackedTargetForLane(snapshot, i, prevX, slot.color, prevState.level);
    const desiredX = tracked
      ? Math.max(laneBounds.minX, Math.min(laneBounds.maxX, tracked.wx))
      : laneBounds.centerX;

    const deltaX = desiredX - prevX;
    const maxStep = CUBE200_TRACK_SPEED * dtSec;
    let nextX = prevX;
    if (Math.abs(deltaX) <= Math.max(0.012, maxStep)) {
      nextX = desiredX; // Stop cleanly once aligned with target X / lane boundary
    } else {
      nextX = prevX + Math.sign(deltaX) * maxStep;
    }
    nextX = Math.max(laneBounds.minX, Math.min(laneBounds.maxX, nextX));

    slot.currentX = nextX;
    slot.targetAimX = desiredX;

    const lane = inspectSlotFiringLane(
      snapshot,
      nextX,
      slot.color,
      nextYaw,
      nextOffsetX,
      CUBE200_LANE_HALF_WIDTH,
      CUBE200_AIM_TOLERANCE,
      nextOffsetY
    );
    slot.status = lane.status;
    slot.lastBlockedColor = lane.blockerColor;
    slot.lastTargetId = lane.matchedCell?.id || null;

    if (
      (lane.status === 'firing' && lane.matchedCell) ||
      (lane.status === 'blocked' && lane.blockerCell)
    ) {
      slot.aimYawRad = clampAimYaw(lane.worldX - nextX, lane.worldZ - CUBE200_TURRET_Z);
    } else if (tracked) {
      slot.aimYawRad = clampAimYaw(tracked.wx - nextX, tracked.wz - CUBE200_TURRET_Z);
    } else {
      slot.aimYawRad = 0;
    }

    if (lane.status !== 'firing' || !lane.matchedCell) {
      slot.cooldownRemainingMs = Math.min(slot.cooldownRemainingMs, 35);
      continue;
    }

    slot.cooldownRemainingMs -= clampedDtMs;
    if (slot.cooldownRemainingMs > 0) {
      continue;
    }

    const targetCell = voxelById.get(lane.matchedCell.id);
    if (!targetCell || targetCell.destroyed) {
      continue;
    }
    const activeColor = getActiveCellLayerColor(targetCell);
    if (activeColor !== slot.color) {
      continue;
    }

    slot.ammo -= 1;
    slot.shotsFired += 1;
    slot.cooldownRemainingMs = CUBE200_FIRE_COOLDOWN_MS;
    nextShotsTotal += 1;

    const currentLayer = targetCell.layers[targetCell.activeLayerIdx];
    currentLayer.hp -= 1;

    let layerRemoved = false;
    let cellDestroyed = false;
    let revealedColor: Cube200ColorId | null = null;

    if (currentLayer.hp <= 0) {
      layerRemoved = true;
      targetCell.activeLayerIdx += 1;
      if (targetCell.activeLayerIdx >= targetCell.layers.length) {
        targetCell.destroyed = true;
        cellDestroyed = true;
      } else {
        revealedColor = targetCell.layers[targetCell.activeLayerIdx].color;
      }
      // Refresh front occlusion snapshot cleanly so remaining slots see updated exposure immediately
      snapshot = buildTransformedVoxelSnapshot(nextVoxels, nextYaw, nextOffsetX, nextOffsetY);
    }

    nextCombo += 1;
    nextScore +=
      DEFAULT_CUBE200_CONFIG.scoring.pointsPerCubeDestroyed +
      (revealedColor ? DEFAULT_CUBE200_CONFIG.scoring.pointsPerLayerRevealBonus : 0) +
      Math.min(60, nextCombo * DEFAULT_CUBE200_CONFIG.scoring.comboBonusStep);

    newShots.push({
      id: `shot_${nextElapsedMs}_${i}_${nextShotsTotal}`,
      slotIndex: i,
      color: slot.color,
      sourceWorldX: nextX,
      targetCellId: targetCell.id,
      targetWorldX: lane.worldX,
      targetWorldY: lane.worldY,
      targetWorldZ: lane.worldZ,
      layerRemoved,
      cellDestroyed,
      revealedColor,
      timestampMs: nextElapsedMs,
    });

    if (slot.ammo <= 0) {
      nextSlots[i] = null;
    }
  }

  const remainingLayers = countRemainingLayers(nextVoxels);
  const hasAnyActiveShooter = nextSlots.some((s) => s !== null && s.ammo > 0);
  const hasDeckShooters = prevState.inventoryDeck.length > 0;

  let nextPhase: 'playing' | 'won' | 'lost' = 'playing';
  let statusBanner = prevState.statusBanner;

  if (remainingLayers === 0) {
    nextPhase = 'won';
    nextScore += prevState.level * DEFAULT_CUBE200_CONFIG.scoring.levelClearBonusPerLevel;
    statusBanner = `Victory! ${prevState.metadata.city} cleared!`;
  } else if (!hasAnyActiveShooter && !hasDeckShooters) {
    nextPhase = 'lost';
    statusBanner = 'Out of shooters before clearing the target!';
  } else if (
    checkAllSlotsPermanentlyJammed({
      ...prevState,
      voxels: nextVoxels,
      slots: nextSlots,
      remainingLayers,
    })
  ) {
    nextPhase = 'lost';
    statusBanner = 'Active slots are jammed with non-exposed colors! Use a booster or retry.';
  } else if (newShots.length > 0) {
    const latest = newShots[newShots.length - 1];
    statusBanner = latest.revealedColor
      ? `Slot ${latest.slotIndex + 1} broke ${latest.color} cube & revealed ${latest.revealedColor}!`
      : `Slot ${latest.slotIndex + 1} destroyed ${latest.color} cube!`;
  }

  const retainedShots = [...prevState.recentShots.slice(-16), ...newShots];

  return {
    state: {
      ...prevState,
      voxels: nextVoxels,
      slots: nextSlots,
      elapsedMs: nextElapsedMs,
      targetYawRad: nextYaw,
      targetOffsetX: nextOffsetX,
      targetOffsetY: nextOffsetY,
      score: nextScore,
      comboCount: nextCombo,
      remainingLayers,
      shotsFiredTotal: nextShotsTotal,
      phase: nextPhase,
      statusBanner,
      recentShots: retainedShots,
    },
    newShots,
  };
}

/**
 * Tactical boosters for Cube200 (triggered ONLY after verified server `/boosters/use` deduction).
 */
export function applyCube200Booster(
  prevState: Cube200SimulationState,
  boosterType: Cube200BoosterType
): { state: Cube200SimulationState; summary: string } {
  if (prevState.phase !== 'playing') {
    return { state: prevState, summary: 'Stage already completed.' };
  }

  const nextVoxels: Cube200TargetCell[] = prevState.voxels.map((c) => ({
    ...c,
    layers: c.layers.map((l) => ({ ...l })),
  }));

  if (boosterType === 'shuffle') {
    const exposedCounts = new Map<Cube200ColorId, number>();
    for (const c of nextVoxels) {
      const col = getActiveCellLayerColor(c);
      if (col) exposedCounts.set(col, (exposedCounts.get(col) || 0) + 1);
    }
    const reordered = [...prevState.inventoryDeck].sort((a, b) => {
      const ca = exposedCounts.get(a.color) || 0;
      const cb = exposedCounts.get(b.color) || 0;
      return cb - ca || a.waveHint - b.waveHint;
    });
    return {
      state: {
        ...prevState,
        inventoryDeck: reordered,
        statusBanner: 'Deck Shuffled! Exposed outer-color shooters brought forward.',
      },
      summary: 'Deck shuffled to frontmost exposed colors',
    };
  }

  if (boosterType === 'hammer') {
    const living = nextVoxels
      .filter((c) => !c.destroyed)
      .map((c) => ({
        c,
        pos: computeVoxelWorldCoords(
          c,
          prevState.targetYawRad,
          prevState.targetOffsetX,
          0,
          prevState.targetOffsetY ?? CUBE200_TARGET_BASE_Y
        ),
      }))
      .sort((a, b) => b.pos.wz - a.pos.wz || Math.abs(a.pos.wx) - Math.abs(b.pos.wx));

    let hits = 0;
    for (const item of living.slice(0, 6)) {
      item.c.activeLayerIdx += 1;
      if (item.c.activeLayerIdx >= item.c.layers.length) {
        item.c.destroyed = true;
      }
      hits++;
    }
    const rem = countRemainingLayers(nextVoxels);
    return {
      state: {
        ...prevState,
        voxels: nextVoxels,
        remainingLayers: rem,
        score: prevState.score + hits * 30,
        phase: rem === 0 ? 'won' : 'playing',
        statusBanner: `Breaker Hammer shattered ${hits} frontmost cube layers!`,
      },
      summary: `Hammer broke ${hits} frontmost layers`,
    };
  }

  if (boosterType === 'wand') {
    const colorFreq = new Map<Cube200ColorId, number>();
    for (const c of nextVoxels) {
      const col = getActiveCellLayerColor(c);
      if (col) colorFreq.set(col, (colorFreq.get(col) || 0) + 1);
    }
    const topEntry = Array.from(colorFreq.entries()).sort((a, b) => b[1] - a[1])[0];
    if (!topEntry) return { state: prevState, summary: 'No exposed cubes.' };

    const targetColor = topEntry[0];
    let cleared = 0;
    for (const c of nextVoxels) {
      if (getActiveCellLayerColor(c) === targetColor) {
        c.activeLayerIdx += 1;
        if (c.activeLayerIdx >= c.layers.length) c.destroyed = true;
        cleared++;
      }
    }
    const rem = countRemainingLayers(nextVoxels);
    return {
      state: {
        ...prevState,
        voxels: nextVoxels,
        remainingLayers: rem,
        score: prevState.score + cleared * 25,
        phase: rem === 0 ? 'won' : 'playing',
        statusBanner: `Color Wand cleared ${cleared} exposed ${targetColor.toUpperCase()} cubes!`,
      },
      summary: `Color Wand cleared ${cleared} ${targetColor} cubes`,
    };
  }

  const exposedSet = new Set<Cube200ColorId>();
  for (const c of nextVoxels) {
    const col = getActiveCellLayerColor(c);
    if (col) exposedSet.add(col);
  }
  const nextSlots = [...prevState.slots];
  const nextDeck = [...prevState.inventoryDeck];
  const activeCount = Math.min(CUBE200_SLOT_COUNT, prevState.level);
  const lanes = getSlotLanesForLevel(prevState.level);
  let filled = 0;

  for (let slotIdx = 0; slotIdx < activeCount; slotIdx++) {
    if (nextSlots[slotIdx] !== null) continue;
    let pickIdx = nextDeck.findIndex((item) => exposedSet.has(item.color));
    if (pickIdx === -1 && nextDeck.length > 0) pickIdx = 0;
    if (pickIdx === -1) break;
    const [picked] = nextDeck.splice(pickIdx, 1);
    const laneCenterX = lanes[slotIdx] ?? CUBE200_SLOT_LANES_X[slotIdx] ?? 0;
    nextSlots[slotIdx] = {
      slotIndex: slotIdx,
      id: picked.id,
      color: picked.color,
      ammo: picked.ammo,
      maxAmmo: picked.maxAmmo,
      cooldownRemainingMs: 40,
      status: 'searching',
      currentX: laneCenterX,
      targetAimX: laneCenterX,
      aimYawRad: 0,
      lastTargetId: null,
      lastBlockedColor: null,
      shotsFired: 0,
    };
    filled++;
  }

  return {
    state: {
      ...prevState,
      slots: nextSlots,
      inventoryDeck: nextDeck,
      statusBanner:
        filled > 0
          ? `Magnet auto-loaded ${filled} exposed shooter${filled === 1 ? '' : 's'} into open slots!`
          : 'All active slots are already full.',
    },
    summary: `Magnet loaded ${filled} slot(s)`,
  };
}
