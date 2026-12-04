import { CUBE_COLOR_ORDER } from '../config/cubeShooterConfig';
import { CubeColorId, CubeLayerSpec, TargetVoxelCell } from '../types';

export interface LevelBlueprintMeta {
  level: number;
  targetName: string;
  targetCategory: 'tutorial' | 'animal' | 'geometric';
  colorCount: number;
  description: string;
}

/**
 * Exact Color Scaling Rule:
 * - Level 0 (Tutorial): 2 colors
 * - Level 1: 2 colors
 * - Levels 2..8: +1 additional color per level (L2=3, L3=4, ..., L8=9)
 * - Level > 8: +2 additional colors per level (L9=11, L10=13, L11=15, ...)
 */
export function getLevelColorCount(level: number): number {
  const safeLevel = Math.max(0, Math.floor(level));
  if (safeLevel === 0 || safeLevel === 1) return 2;
  if (safeLevel <= 8) return 2 + (safeLevel - 1);
  return 9 + (safeLevel - 8) * 2;
}

export function getLevelPalette(level: number): CubeColorId[] {
  const count = getLevelColorCount(level);
  const palette: CubeColorId[] = [];
  for (let i = 0; i < count; i++) {
    palette.push(CUBE_COLOR_ORDER[i % CUBE_COLOR_ORDER.length]);
  }
  return palette;
}

export function getLevelMeta(level: number): LevelBlueprintMeta {
  const safeLevel = Math.max(0, Math.floor(level));
  const colorCount = getLevelColorCount(safeLevel);

  const presets: Record<
    number,
    { name: string; category: 'tutorial' | 'animal' | 'geometric'; desc: string }
  > = {
    0: {
      name: 'Tutorial: Starter Puppy Cube',
      category: 'tutorial',
      desc: 'Learn how 5 weapon cubes shatter outer & inner nested cubes.',
    },
    1: {
      name: 'Voxel Hound (Dog)',
      category: 'animal',
      desc: '13×11 3D voxel dog standing on an emerald ground plate.',
    },
    2: {
      name: 'Royal Cross Beacon',
      category: 'geometric',
      desc: 'Precision 3D voxel cross with a nested core.',
    },
    3: {
      name: 'Sovereign Crown',
      category: 'geometric',
      desc: 'Layered voxel crown with fortified outer crests.',
    },
    4: {
      name: 'Cyber Duck',
      category: 'animal',
      desc: 'Rotating 3D duck sculpture with multi-hue plumage.',
    },
    5: {
      name: 'Prism Pyramid',
      category: 'geometric',
      desc: 'Stepped 3D crystal pyramid hiding deep core layers.',
    },
    6: {
      name: 'Neon Cat',
      category: 'animal',
      desc: 'Nimble voxel feline with double-nested core armor.',
    },
    7: {
      name: 'Citadel Tower',
      category: 'geometric',
      desc: 'Fortified 3D tower with reinforced battlement cubes.',
    },
    8: {
      name: 'Crystal Rabbit',
      category: 'animal',
      desc: 'Tall-eared 3D rabbit spanning 9 distinct colors.',
    },
  };

  if (presets[safeLevel]) {
    const p = presets[safeLevel];
    return {
      level: safeLevel,
      targetName: p.name,
      targetCategory: p.category,
      colorCount,
      description: p.desc,
    };
  }

  const highCycle = [
    { name: 'Voxel Guardian Dragon', category: 'animal' as const },
    { name: 'Hyper-Octahedron Core', category: 'geometric' as const },
    { name: 'Mecha Wolf Alpha', category: 'animal' as const },
    { name: 'Imperial Star Fortress', category: 'geometric' as const },
  ];
  const pick = highCycle[(safeLevel - 9) % highCycle.length];

  return {
    level: safeLevel,
    targetName: `${pick.name} Mk.${safeLevel - 7}`,
    targetCategory: pick.category,
    colorCount,
    description: `${colorCount} distinct voxel hues with deep nested inner layers.`,
  };
}

interface RawCoord {
  gx: number;
  gy: number;
  gz: number;
  tag?: 'body' | 'accent' | 'core';
}

function buildDogCoords(): RawCoord[] {
  const coords: RawCoord[] = [];
  // Standing 3D Voxel Dog:
  // Width: gx = -6..+6 (13 cubes wide), Height: gy = 0..10 (11 cubes high), ~71 destructible cubes

  // 1. Four Legs (gy = 0..2) -> 12 cubes
  for (let gy = 0; gy <= 2; gy++) {
    coords.push({ gx: -4, gy, gz: -1, tag: 'accent' });
    coords.push({ gx: -4, gy, gz: 1, tag: 'accent' });
    coords.push({ gx: 2, gy, gz: -1, tag: 'accent' });
    coords.push({ gx: 2, gy, gz: 1, tag: 'accent' });
  }

  // 2. Torso Core Slab (gx = -4..2, gy = 3..5, gz = 0) -> 21 cubes
  for (let gx = -4; gx <= 2; gx++) {
    for (let gy = 3; gy <= 5; gy++) {
      const isCore = gy === 4 && gx >= -2 && gx <= 0;
      coords.push({ gx, gy, gz: 0, tag: isCore ? 'core' : 'body' });
    }
  }

  // 3. Torso Volumetric Side Flanks (gx = -3..1, gy = 4, gz = ±1) -> 10 cubes
  for (let gx = -3; gx <= 1; gx++) {
    coords.push({ gx, gy: 4, gz: -1, tag: 'body' });
    coords.push({ gx, gy: 4, gz: 1, tag: 'body' });
  }

  // 4. Collar Shoulders -> 2 cubes
  coords.push({ gx: 2, gy: 6, gz: -1, tag: 'accent' });
  coords.push({ gx: 2, gy: 6, gz: 1, tag: 'accent' });

  // 5. Wagging Tail reaching left edge gx = -6 -> 4 cubes
  coords.push({ gx: -5, gy: 5, gz: 0, tag: 'accent' });
  coords.push({ gx: -5, gy: 6, gz: 0, tag: 'accent' });
  coords.push({ gx: -6, gy: 6, gz: 0, tag: 'accent' });
  coords.push({ gx: -6, gy: 7, gz: 0, tag: 'accent' });

  // 6. Neck -> 3 cubes
  coords.push({ gx: 2, gy: 6, gz: 0, tag: 'body' });
  coords.push({ gx: 3, gy: 6, gz: 0, tag: 'body' });
  coords.push({ gx: 3, gy: 7, gz: 0, tag: 'core' });

  // 7. Head (gx = 2..4, gy = 7..9) -> 8 center + 4 cheek = 12 cubes
  coords.push({ gx: 2, gy: 7, gz: 0, tag: 'body' });
  coords.push({ gx: 4, gy: 7, gz: 0, tag: 'body' });
  for (let gx = 2; gx <= 4; gx++) {
    coords.push({ gx, gy: 8, gz: 0, tag: gx === 3 ? 'core' : 'body' });
    coords.push({ gx, gy: 9, gz: 0, tag: 'body' });
  }
  coords.push({ gx: 3, gy: 8, gz: -1, tag: 'accent' });
  coords.push({ gx: 3, gy: 8, gz: 1, tag: 'accent' });
  coords.push({ gx: 3, gy: 9, gz: -1, tag: 'body' });
  coords.push({ gx: 3, gy: 9, gz: 1, tag: 'body' });

  // 8. Snout + Nose reaching right edge gx = +6 -> 4 cubes
  coords.push({ gx: 5, gy: 7, gz: 0, tag: 'body' });
  coords.push({ gx: 5, gy: 8, gz: 0, tag: 'body' });
  coords.push({ gx: 6, gy: 7, gz: 0, tag: 'accent' });
  coords.push({ gx: 6, gy: 8, gz: 0, tag: 'accent' });

  // 9. Twin Erect Ears reaching top gy = 10 -> 3 cubes
  coords.push({ gx: 2, gy: 10, gz: -1, tag: 'accent' });
  coords.push({ gx: 2, gy: 10, gz: 1, tag: 'accent' });
  coords.push({ gx: 3, gy: 10, gz: 0, tag: 'accent' });

  return coords;
}

function buildDuckCoords(): RawCoord[] {
  const coords: RawCoord[] = [];
  // Body
  for (let gx = -1; gx <= 1; gx++) {
    for (let gz = -1; gz <= 1; gz++) {
      coords.push({ gx, gy: 0, gz, tag: gx === 0 && gz === 0 ? 'core' : 'body' });
    }
  }
  // Wings
  coords.push({ gx: -2, gy: 0, gz: 0, tag: 'accent' });
  coords.push({ gx: 2, gy: 0, gz: 0, tag: 'accent' });
  // Neck & Head
  coords.push({ gx: 0, gy: 1, gz: 1, tag: 'body' });
  coords.push({ gx: 0, gy: 2, gz: 1, tag: 'core' });
  coords.push({ gx: 0, gy: 2, gz: 2, tag: 'accent' }); // Beak
  // Feet
  coords.push({ gx: -1, gy: -1, gz: 0, tag: 'accent' });
  coords.push({ gx: 1, gy: -1, gz: 0, tag: 'accent' });
  // Tail
  coords.push({ gx: 0, gy: 1, gz: -2, tag: 'accent' });
  return coords;
}

function buildCatCoords(): RawCoord[] {
  const coords: RawCoord[] = [];
  for (let gx = -1; gx <= 1; gx++) {
    for (let gy = 0; gy <= 1; gy++) {
      for (let gz = -1; gz <= 0; gz++) {
        coords.push({ gx, gy, gz, tag: gy === 1 && gx === 0 ? 'core' : 'body' });
      }
    }
  }
  // Legs
  coords.push({ gx: -1, gy: -1, gz: 0, tag: 'accent' });
  coords.push({ gx: 1, gy: -1, gz: 0, tag: 'accent' });
  coords.push({ gx: -1, gy: -1, gz: -1, tag: 'accent' });
  coords.push({ gx: 1, gy: -1, gz: -1, tag: 'accent' });
  // Cat Head + Pointed Ears
  for (let gx = -1; gx <= 1; gx++) {
    coords.push({ gx, gy: 2, gz: 1, tag: gx === 0 ? 'core' : 'body' });
  }
  coords.push({ gx: -1, gy: 3, gz: 1, tag: 'accent' });
  coords.push({ gx: 1, gy: 3, gz: 1, tag: 'accent' });
  // Curled Tail
  coords.push({ gx: 0, gy: 1, gz: -2, tag: 'accent' });
  coords.push({ gx: 0, gy: 2, gz: -2, tag: 'accent' });
  return coords;
}

function buildRabbitCoords(): RawCoord[] {
  const coords: RawCoord[] = [];
  // Plump body
  for (let gx = -1; gx <= 1; gx++) {
    for (let gy = -1; gy <= 1; gy++) {
      for (let gz = -1; gz <= 1; gz++) {
        if (Math.abs(gx) + Math.abs(gz) <= 2) {
          coords.push({ gx, gy, gz, tag: gx === 0 && gy === 0 && gz === 0 ? 'core' : 'body' });
        }
      }
    }
  }
  // Long Twin Ears
  coords.push({ gx: -1, gy: 2, gz: 0, tag: 'accent' });
  coords.push({ gx: -1, gy: 3, gz: 0, tag: 'accent' });
  coords.push({ gx: 1, gy: 2, gz: 0, tag: 'accent' });
  coords.push({ gx: 1, gy: 3, gz: 0, tag: 'accent' });
  // Cotton Tail
  coords.push({ gx: 0, gy: -1, gz: -2, tag: 'accent' });
  return coords;
}

function buildGeometricCoords(level: number): RawCoord[] {
  const coords: RawCoord[] = [];
  if (level === 0) {
    // Compact Tutorial Starter Cluster
    for (let gx = -1; gx <= 1; gx += 2) {
      for (let gy = 0; gy <= 1; gy++) {
        coords.push({ gx, gy, gz: 0, tag: 'body' });
      }
    }
    coords.push({ gx: 0, gy: 0, gz: 0, tag: 'core' });
    coords.push({ gx: 0, gy: 1, gz: 0, tag: 'core' });
    coords.push({ gx: 0, gy: 2, gz: 0, tag: 'accent' });
    return coords;
  }

  if (level === 2) {
    // Royal Cross
    for (let i = -1; i <= 1; i++) {
      coords.push({ gx: i, gy: 0, gz: 0, tag: i === 0 ? 'core' : 'body' });
      if (i !== 0) {
        coords.push({ gx: 0, gy: i, gz: 0, tag: 'accent' });
        coords.push({ gx: 0, gy: 0, gz: i, tag: 'body' });
      }
    }
    coords.push({ gx: 0, gy: 2, gz: 0, tag: 'accent' });
    return coords;
  }

  if (level === 3) {
    // Sovereign Crown
    for (let gx = -2; gx <= 2; gx++) {
      for (let gz = -1; gz <= 1; gz++) {
        if (Math.abs(gx) === 2 || Math.abs(gz) === 1 || (gx === 0 && gz === 0)) {
          coords.push({ gx, gy: 0, gz, tag: gx === 0 && gz === 0 ? 'core' : 'body' });
        }
      }
    }
    [-2, 0, 2].forEach((gx) => {
      coords.push({ gx, gy: 1, gz: 1, tag: 'accent' });
      coords.push({ gx, gy: 1, gz: -1, tag: 'accent' });
    });
    coords.push({ gx: 0, gy: 2, gz: 0, tag: 'core' });
    return coords;
  }

  // Scalable Pyramid / Fortress / Star for Levels 5, 7, 9+
  const radius = level >= 9 ? 2 : 1;
  for (let gx = -radius; gx <= radius; gx++) {
    for (let gy = -1; gy <= 1; gy++) {
      for (let gz = -radius; gz <= radius; gz++) {
        const manhattan = Math.abs(gx) + Math.abs(gy) + Math.abs(gz);
        if (manhattan <= radius + 2) {
          coords.push({
            gx,
            gy,
            gz,
            tag: gx === 0 && gz === 0 ? 'core' : manhattan === radius + 2 ? 'accent' : 'body',
          });
        }
      }
    }
  }
  coords.push({ gx: 0, gy: 2, gz: 0, tag: 'accent' });
  return coords;
}

/**
 * Builds 3D target cells with outer and inner nested colored cubes.
 * Every level strictly honors `getLevelPalette(level)` color count scaling.
 */
export function buildLevelTargetCells(level: number): {
  cells: TargetVoxelCell[];
  paletteUsed: CubeColorId[];
} {
  const safeLevel = Math.max(0, Math.floor(level));
  const palette = getLevelPalette(safeLevel);

  let rawCoords: RawCoord[];
  if (safeLevel === 1) rawCoords = buildDogCoords();
  else if (safeLevel === 4) rawCoords = buildDuckCoords();
  else if (safeLevel === 6) rawCoords = buildCatCoords();
  else if (safeLevel === 8) rawCoords = buildRabbitCoords();
  else rawCoords = buildGeometricCoords(safeLevel);

  // Deduplicate any overlapping coordinate
  const uniqueMap = new Map<string, RawCoord>();
  rawCoords.forEach((rc) => {
    const key = `${rc.gx},${rc.gy},${rc.gz}`;
    if (!uniqueMap.has(key)) uniqueMap.set(key, rc);
  });

  const coords = Array.from(uniqueMap.values());
  const usedColorsSet = new Set<CubeColorId>();

  // Base HP scales gently by level; Level 0 & Level 1 use 1 HP outer layers so 71-cube Dog is crisp & fun
  const baseLayerHp = safeLevel <= 1 ? 1 : Math.min(8, 2 + Math.floor((safeLevel - 1) / 2));

  const cells: TargetVoxelCell[] = coords.map((rc, index) => {
    // Ensure ALL colors in the level's required palette appear across outer/inner cubes
    const outerColor = palette[index % palette.length];
    usedColorsSet.add(outerColor);

    const layers: CubeLayerSpec[] = [
      {
        layerIndex: 0,
        color: outerColor,
        hp: baseLayerHp,
        maxHp: baseLayerHp,
      },
    ];

    // Nested blocks: Core / strategic voxels contain 1 or 2 inner cubes of DIFFERENT colors!
    const hasNestedLayer1 =
      safeLevel <= 1 ? rc.tag === 'core' : rc.tag === 'core' || index % 2 === 0;
    if (hasNestedLayer1) {
      const innerColor = palette[(index + 1) % palette.length];
      usedColorsSet.add(innerColor);
      const innerHp = safeLevel <= 1 ? 1 : Math.max(2, baseLayerHp - 1);
      layers.push({
        layerIndex: 1,
        color: innerColor,
        hp: innerHp,
        maxHp: innerHp,
      });
    }

    // Deep Level 4+ core voxels get a 3rd innermost cube
    const hasDeepLayer2 = safeLevel >= 4 && rc.tag === 'core';
    if (hasDeepLayer2) {
      const coreColor = palette[(index + 2) % palette.length];
      usedColorsSet.add(coreColor);
      const coreHp = baseLayerHp + 1;
      layers.push({
        layerIndex: 2,
        color: coreColor,
        hp: coreHp,
        maxHp: coreHp,
      });
    }

    return {
      id: `voxel-${rc.gx}-${rc.gy}-${rc.gz}`,
      gx: rc.gx,
      gy: rc.gy,
      gz: rc.gz,
      layers,
      currentLayerIdx: 0,
      destroyed: false,
    };
  });

  // Guarantee every color in `palette` is assigned at least once even if a small geometry has fewer coords
  for (let pIdx = 0; pIdx < palette.length; pIdx++) {
    const reqColor = palette[pIdx];
    if (!usedColorsSet.has(reqColor) && cells.length > 0) {
      const targetCell = cells[pIdx % cells.length];
      targetCell.layers.push({
        layerIndex: targetCell.layers.length,
        color: reqColor,
        hp: baseLayerHp,
        maxHp: baseLayerHp,
      });
      usedColorsSet.add(reqColor);
    }
  }

  return {
    cells,
    paletteUsed: palette,
  };
}
