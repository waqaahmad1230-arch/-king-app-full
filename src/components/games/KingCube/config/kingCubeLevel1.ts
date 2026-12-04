import type {
  KingCubeCell,
  KingCubeLevelConfig,
} from '../types';

const COLORS = [
  'red',
  'blue',
  'green',
  'yellow',
  'purple',
  'cyan',
  'orange',
  'gold',
] as const;

const cells: KingCubeCell[] = [];

for (let x = 0; x < 3; x++) {
  for (let y = 0; y < 3; y++) {
    for (let z = 0; z < 3; z++) {
      const color = COLORS[(x + y + z) % COLORS.length];

      cells.push({
        id: `cube-${x}-${y}-${z}`,
        x,
        y,
        z,
        color,
        hp: 1,
        maxHp: 1,
        destroyed: false,
        isBlocker: false,
      });
    }
  }
}

export const KING_CUBE_LEVEL_1: KingCubeLevelConfig = {
  level: 1,
  targetName: 'Prism Cube',
  targetType: 'geometry',
  rotationSpeed: 0.35,
  cells,
  cannons: [
    {
      id: 'cannon-red',
      color: 'red',
      position: 0,
      enabled: true,
      firing: true,
    },
    {
      id: 'cannon-blue',
      color: 'blue',
      position: 1,
      enabled: true,
      firing: true,
    },
    {
      id: 'cannon-green',
      color: 'green',
      position: 2,
      enabled: true,
      firing: true,
    },
  ],
  maxShots: 30,
};
