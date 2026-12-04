import { CUBE200_COLOR_ORDER } from '../config/cube200Config';
import {
  Cube200ColorId,
  Cube200Layer,
  Cube200LevelMetadata,
  Cube200TargetCell,
} from '../types';

export interface PakistanLevelSpec {
  level: number;
  city: string;
  shapeName: string;
  title: string;
  subtitle: string;
  isTutorial: boolean;
  isBoss: boolean;
  difficultyLabel: string;
  targetRotationSpeed: number;
  lateralOscillationAmp: number;
  lateralOscillationSpeed: number;
  colors: Cube200ColorId[];
  maxLayers: number;
}

export const PAKISTAN_FIRST_20_SPECS: readonly PakistanLevelSpec[] = [
  {
    level: 1,
    city: 'Karachi',
    shapeName: 'Dog',
    title: 'Karachi — Dog',
    subtitle: 'Tutorial: Tap shooters below; turrets auto-fire at matching exposed cubes!',
    isTutorial: true,
    isBoss: false,
    difficultyLabel: 'Tutorial 1',
    targetRotationSpeed: 0.42,
    lateralOscillationAmp: 0,
    lateralOscillationSpeed: 0,
    colors: ['gold', 'cyan'],
    maxLayers: 1,
  },
  {
    level: 2,
    city: 'Hyderabad',
    shapeName: 'Cat',
    title: 'Hyderabad — Cat',
    subtitle: 'Tutorial: Different-color front cubes block the firing lane until cleared!',
    isTutorial: true,
    isBoss: false,
    difficultyLabel: 'Tutorial 2',
    targetRotationSpeed: 0.46,
    lateralOscillationAmp: 0,
    lateralOscillationSpeed: 0,
    colors: ['gold', 'cyan', 'crimson'],
    maxLayers: 1,
  },
  {
    level: 3,
    city: 'Sukkur',
    shapeName: 'Rabbit',
    title: 'Sukkur — Rabbit',
    subtitle: 'Tutorial: Turrets pause without wasting ammo and resume once aligned!',
    isTutorial: true,
    isBoss: false,
    difficultyLabel: 'Tutorial 3',
    targetRotationSpeed: 0.5,
    lateralOscillationAmp: 0,
    lateralOscillationSpeed: 0,
    colors: ['cyan', 'crimson', 'emerald'],
    maxLayers: 1,
  },
  {
    level: 4,
    city: 'Multan',
    shapeName: 'Camel',
    title: 'Multan — Camel',
    subtitle: 'Layered armor begins! 1 shot breaks 1 outer cube layer to reveal inner color.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 4',
    targetRotationSpeed: 0.54,
    lateralOscillationAmp: 0,
    lateralOscillationSpeed: 0,
    colors: ['gold', 'amber', 'cyan', 'emerald'],
    maxLayers: 2,
  },
  {
    level: 5,
    city: 'Bahawalpur',
    shapeName: 'Lion',
    title: 'Bahawalpur — Lion',
    subtitle: 'Royal golden mane guards layered emerald and crimson core cubes.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 5',
    targetRotationSpeed: 0.58,
    lateralOscillationAmp: 0,
    lateralOscillationSpeed: 0,
    colors: ['gold', 'amber', 'crimson', 'emerald'],
    maxLayers: 2,
  },
  {
    level: 6,
    city: 'Lahore',
    shapeName: 'Elephant',
    title: 'Lahore — Elephant',
    subtitle: 'Heavy layered hide — run multiple matching turrets simultaneously.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 6',
    targetRotationSpeed: 0.62,
    lateralOscillationAmp: 0,
    lateralOscillationSpeed: 0,
    colors: ['cyan', 'cobalt', 'gold', 'emerald', 'violet'],
    maxLayers: 2,
  },
  {
    level: 7,
    city: 'Faisalabad',
    shapeName: 'Peacock',
    title: 'Faisalabad — Peacock',
    subtitle: 'Vibrant tail plumes demand multi-slot color coverage.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 7',
    targetRotationSpeed: 0.66,
    lateralOscillationAmp: 0,
    lateralOscillationSpeed: 0,
    colors: ['cyan', 'emerald', 'violet', 'gold', 'crimson'],
    maxLayers: 2,
  },
  {
    level: 8,
    city: 'Islamabad',
    shapeName: 'Panda',
    title: 'Islamabad — Panda',
    subtitle: 'Balanced 2-layer voxel torso with dense shoulder blockers.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 8',
    targetRotationSpeed: 0.7,
    lateralOscillationAmp: 0.3,
    lateralOscillationSpeed: 0.55,
    colors: ['cobalt', 'cyan', 'gold', 'emerald', 'crimson'],
    maxLayers: 2,
  },
  {
    level: 9,
    city: 'Rawalpindi',
    shapeName: 'Horse',
    title: 'Rawalpindi — Horse',
    subtitle: 'Moving target! Lateral drift shifts firing lanes dynamically.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 9',
    targetRotationSpeed: 0.74,
    lateralOscillationAmp: 0.52,
    lateralOscillationSpeed: 0.8,
    colors: ['amber', 'gold', 'crimson', 'cyan', 'violet', 'emerald'],
    maxLayers: 2,
  },
  {
    level: 10,
    city: 'Murree',
    shapeName: 'Wolf',
    title: 'Murree — Wolf (Boss)',
    subtitle: 'BOSS: Triple-layered alpine predator rotating & gliding across lanes!',
    isTutorial: false,
    isBoss: true,
    difficultyLabel: 'BOSS 10',
    targetRotationSpeed: 0.78,
    lateralOscillationAmp: 0.6,
    lateralOscillationSpeed: 0.9,
    colors: ['cobalt', 'cyan', 'crimson', 'gold', 'violet', 'emerald'],
    maxLayers: 3,
  },
  {
    level: 11,
    city: 'Peshawar',
    shapeName: 'Eagle',
    title: 'Peshawar — Eagle',
    subtitle: 'Wide wing span sweeps all 5 lanes simultaneously.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 11',
    targetRotationSpeed: 0.8,
    lateralOscillationAmp: 0.45,
    lateralOscillationSpeed: 0.85,
    colors: ['gold', 'amber', 'crimson', 'cobalt', 'cyan', 'emerald'],
    maxLayers: 2,
  },
  {
    level: 12,
    city: 'Mardan',
    shapeName: 'Gorilla',
    title: 'Mardan — Gorilla',
    subtitle: 'Thick armored chest plates protect nested crimson & violet cores.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 12',
    targetRotationSpeed: 0.82,
    lateralOscillationAmp: 0.5,
    lateralOscillationSpeed: 0.9,
    colors: ['violet', 'cobalt', 'crimson', 'gold', 'amber', 'emerald'],
    maxLayers: 3,
  },
  {
    level: 13,
    city: 'Swat',
    shapeName: 'Snow Leopard',
    title: 'Swat — Snow Leopard',
    subtitle: 'Agile valley feline with shifting spotted outer shell.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 13',
    targetRotationSpeed: 0.86,
    lateralOscillationAmp: 0.6,
    lateralOscillationSpeed: 0.95,
    colors: ['cyan', 'cobalt', 'violet', 'gold', 'emerald', 'rose'],
    maxLayers: 3,
  },
  {
    level: 14,
    city: 'Chitral',
    shapeName: 'Markhor',
    title: 'Chitral — Markhor',
    subtitle: 'Spiral-horned national beast with stacked horn & crest armor.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 14',
    targetRotationSpeed: 0.9,
    lateralOscillationAmp: 0.65,
    lateralOscillationSpeed: 1.0,
    colors: ['amber', 'gold', 'emerald', 'cyan', 'crimson', 'violet', 'cobalt'],
    maxLayers: 3,
  },
  {
    level: 15,
    city: 'Gilgit',
    shapeName: 'Yak',
    title: 'Gilgit — Yak',
    subtitle: 'High-altitude titan with dense triple-layer front horns.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 15',
    targetRotationSpeed: 0.92,
    lateralOscillationAmp: 0.7,
    lateralOscillationSpeed: 1.05,
    colors: ['cobalt', 'amber', 'gold', 'crimson', 'cyan', 'emerald', 'rose'],
    maxLayers: 3,
  },
  {
    level: 16,
    city: 'Hunza',
    shapeName: 'Dragon',
    title: 'Hunza — Dragon',
    subtitle: 'Complex 3-layer serpent weave — clear outer scales before inner fire.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 16',
    targetRotationSpeed: 0.96,
    lateralOscillationAmp: 0.72,
    lateralOscillationSpeed: 1.1,
    colors: ['emerald', 'gold', 'crimson', 'violet', 'cyan', 'amber', 'rose'],
    maxLayers: 3,
  },
  {
    level: 17,
    city: 'Skardu',
    shapeName: 'Giant Elephant',
    title: 'Skardu — Giant Elephant',
    subtitle: 'Massive mountain silhouette packed with multi-color layered blocks.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 17',
    targetRotationSpeed: 1.0,
    lateralOscillationAmp: 0.72,
    lateralOscillationSpeed: 1.12,
    colors: ['cobalt', 'cyan', 'gold', 'amber', 'emerald', 'crimson', 'violet'],
    maxLayers: 3,
  },
  {
    level: 18,
    city: 'Khunjerab',
    shapeName: 'Ice Monster',
    title: 'Khunjerab — Ice Monster',
    subtitle: 'Glacial pass guardian with crisp frost outer shell over molten cores.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 18',
    targetRotationSpeed: 1.04,
    lateralOscillationAmp: 0.75,
    lateralOscillationSpeed: 1.15,
    colors: ['cyan', 'cobalt', 'violet', 'rose', 'gold', 'crimson', 'emerald'],
    maxLayers: 3,
  },
  {
    level: 19,
    city: 'Mohenjo-daro',
    shapeName: 'Stone Guardian',
    title: 'Mohenjo-daro — Stone Guardian',
    subtitle: 'Ancient Indus citadel monolith with full 8-color triple-layered masonry.',
    isTutorial: false,
    isBoss: false,
    difficultyLabel: 'Stage 19',
    targetRotationSpeed: 1.08,
    lateralOscillationAmp: 0.8,
    lateralOscillationSpeed: 1.2,
    colors: [...CUBE200_COLOR_ORDER],
    maxLayers: 3,
  },
  {
    level: 20,
    city: 'Pakistan Finale',
    shapeName: 'Giant Pakistan Eagle',
    title: 'Pakistan Finale — Giant Pakistan Eagle',
    subtitle: 'MULTI-LAYER BOSS: Massive emerald & gold guardian across all 3 concentric shells!',
    isTutorial: false,
    isBoss: true,
    difficultyLabel: 'BOSS 20',
    targetRotationSpeed: 1.12,
    lateralOscillationAmp: 0.82,
    lateralOscillationSpeed: 1.25,
    colors: ['emerald', 'gold', 'cyan', 'crimson', 'cobalt', 'amber', 'violet', 'rose'],
    maxLayers: 3,
  },
] as const;

const EXTENDED_CITIES = [
  'Gwadar',
  'Quetta',
  'Ziarat',
  'Kalash',
  'Naran',
  'Kaghan',
  'Fairy Meadows',
  'Neelum Valley',
  'Taxila',
  'Makli',
  'Rohtas Fort',
  'Derawar',
  'Hingol',
  'Deosai',
  'Passu Cones',
  'Attabad Lake',
  'Badshahi',
  'Khyber Pass',
  'K2 Basecamp',
  'Karachi Port',
] as const;

const EXTENDED_SHAPES = [
  'Falcon',
  'Tiger',
  'Leopard',
  'Ibex',
  'Phoenix',
  'Wolf',
  'Eagle',
  'Dragon',
  'Lion',
  'Monolith',
] as const;

type Coord3 = [number, number, number];

/**
 * Higher-density voxel sculptures built for smaller cubes (`size = 0.11`, `step = 0.125`)
 * using a gap-free 1.5x grid expansion and interior hollow-shell culling so targets stay crisp,
 * span across all 5 foreground shooter lanes, and render smoothly at 60fps.
 */
function buildVoxelSilhouette(shapeKey: string, level: number): Coord3[] {
  const solid = new Map<string, Coord3>();
  const lo = (v: number) => Math.round(v * 1.5 - 0.25);
  const hi = (v: number) => Math.round(v * 1.5 + 0.25);

  const fillRange = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          solid.set(`${x},${y},${z}`, [x, y, z]);
        }
      }
    }
  };

  const add = (gx: number, gy: number, gz: number) => {
    fillRange(lo(gx), hi(gx), lo(gy), hi(gy), lo(gz), hi(gz));
  };

  const shellBox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    fillRange(lo(x0), hi(x1), lo(y0), hi(y1), lo(z0), hi(z1));
  };

  const legColumns = (xs: number[], zs: number[], h = 1) => {
    for (const x of xs) {
      for (const z of zs) {
        fillRange(lo(x), hi(x), lo(0), hi(h), lo(z), hi(z));
      }
    }
  };

  const normalized = shapeKey.toLowerCase();

  if (normalized === 'dog') {
    // Recognizable higher-detail 3D Dog (spanning gx -3..+4, gy 0..6, gz -2..+2)
    legColumns([-2, 2], [-1, 1], 1); // 4 legs
    shellBox(-2, 2, 2, 3, -1, 1); // torso
    shellBox(1, 3, 4, 5, -1, 1); // raised head
    add(4, 4, 0); // protruding snout nose
    add(1, 6, -1);
    add(1, 6, 1); // upright dog ears
    add(-3, 3, 0);
    add(-4, 4, 0); // wagging tail
  } else if (normalized === 'cat') {
    // Sleek Cat with tall pointed ears, whiskers/snout, arched back & high tail
    legColumns([-2, 2], [-1, 1], 1);
    shellBox(-2, 2, 2, 3, -1, 1);
    shellBox(1, 3, 4, 5, -1, 1);
    add(4, 4, 0); // muzzle
    add(1, 6, -1);
    add(2, 7, -1); // left ear tip
    add(1, 6, 1);
    add(2, 7, 1); // right ear tip
    add(-3, 3, 0);
    add(-3, 4, 0);
    add(-2, 5, 0); // curled vertical cat tail
  } else if (normalized === 'rabbit') {
    // Cute Bunny with tall twin ears, round head, front paws & cotton puff tail
    legColumns([-2, 1], [-1, 1], 1);
    shellBox(-2, 2, 2, 3, -1, 1);
    shellBox(0, 2, 4, 5, -1, 1);
    add(3, 4, 0); // nose
    // Tall twin bunny ears
    for (let y = 6; y <= 8; y++) {
      add(1, y, -1);
      add(1, y, 1);
    }
    // Fluffy tail
    add(-3, 2, 0);
    add(-3, 3, 0);
  } else if (normalized === 'camel') {
    // Desert Camel with 4 tall legs, twin humps, curved neck & head
    legColumns([-3, 2], [-1, 1], 2);
    shellBox(-3, 2, 3, 4, -1, 1);
    // Double desert humps
    add(-2, 5, 0);
    add(-1, 5, 0);
    add(-1, 6, 0);
    add(1, 5, 0);
    // Neck & head
    add(3, 4, 0);
    add(3, 5, 0);
    add(3, 6, 0);
    add(4, 6, 0);
  } else if (normalized === 'lion') {
    // Regal Lion with broad flared mane
    legColumns([-2, 2], [-1, 1], 1);
    shellBox(-2, 2, 2, 3, -1, 1);
    // Broad 3D mane around head
    shellBox(1, 3, 3, 6, -2, 2);
    add(4, 4, 0); // lion snout
    add(-3, 2, 0);
    add(-4, 2, 0);
    add(-4, 3, 0); // tufted tail
  } else if (normalized === 'elephant' || normalized === 'giant elephant') {
    const ext = normalized === 'giant elephant' ? 1 : 0;
    legColumns([-3 - ext, 2 + ext], [-2, 2], 1);
    shellBox(-3 - ext, 2 + ext, 2, 4 + ext, -2, 2);
    // Wide flared ears on +/-Z sides
    for (let y = 3; y <= 5 + ext; y++) {
      add(1, y, -3);
      add(2, y, -3);
      add(1, y, 3);
      add(2, y, 3);
    }
    // Curved front trunk
    add(3 + ext, 4, 0);
    add(4 + ext, 3, 0);
    add(4 + ext, 2, 0);
    add(4 + ext, 1, 0);
    add(5 + ext, 1, 0);
  } else if (normalized === 'peacock') {
    // Peacock with proud crest and wide fanned 3D plume
    legColumns([-1, 1], [0, 1], 1);
    shellBox(-1, 1, 2, 3, 0, 2);
    add(0, 4, 2);
    add(0, 5, 2);
    add(0, 5, 3); // crest & beak
    // Wide arched fan tail behind at z = -1..-2
    shellBox(-4, 4, 3, 6, -1, -1);
    for (let x = -3; x <= 3; x++) {
      add(x, 7, -1);
    }
    for (let x = -2; x <= 2; x++) {
      add(x, 8, -1);
    }
  } else if (normalized === 'panda') {
    legColumns([-2, 2], [-1, 1], 1);
    shellBox(-2, 2, 2, 4, -2, 2); // chunky body
    shellBox(-2, 2, 5, 6, -1, 2); // round head
    add(-2, 7, 0);
    add(2, 7, 0); // round panda ears
    add(-3, 3, 1);
    add(3, 3, 1); // arms
  } else if (normalized === 'horse') {
    legColumns([-3, 2], [-1, 1], 2);
    shellBox(-3, 2, 3, 4, -1, 1);
    add(2, 5, 0);
    add(3, 5, 0);
    add(3, 6, 0);
    add(4, 6, 0); // arched neck & muzzle
    add(2, 7, -1);
    add(2, 7, 1); // ears
    add(-4, 4, 0);
    add(-4, 3, 0);
    add(-4, 2, 0); // flowing tail
  } else if (normalized === 'wolf') {
    legColumns([-3, 2], [-1, 1], 2);
    shellBox(-3, 2, 3, 4, -1, 1);
    shellBox(1, 3, 5, 6, -1, 1);
    add(4, 5, 0);
    add(5, 5, 0); // long wolf snout
    add(1, 7, -1);
    add(1, 7, 1); // sharp ears
    add(-4, 4, 0);
    add(-5, 4, 0);
  } else if (normalized === 'eagle' || normalized === 'giant pakistan eagle' || normalized === 'falcon') {
    const wing = normalized === 'giant pakistan eagle' ? 5 : 4;
    legColumns([-1, 1], [0], 1);
    shellBox(-1, 1, 2, 5, -1, 1); // chest/body
    add(0, 6, 0);
    add(0, 6, 1);
    add(0, 6, 2); // hooked beak
    // Wide stepped wingspan
    for (let x = 2; x <= wing; x++) {
      add(-x, 4, 0);
      add(-x, 5, 0);
      add(x, 4, 0);
      add(x, 5, 0);
      if (x <= wing - 1) {
        add(-x, 6, 0);
        add(x, 6, 0);
      }
    }
    if (normalized === 'giant pakistan eagle') {
      for (let x = -4; x <= 4; x++) {
        add(x, 7, -1);
      }
      add(0, 8, 0);
    }
  } else if (normalized === 'gorilla') {
    legColumns([-3, 3], [-1, 1], 1);
    shellBox(-3, 3, 2, 5, -2, 2); // massive chest
    shellBox(-2, 2, 6, 7, -1, 2); // brow & crown
    add(-4, 2, 1);
    add(-4, 3, 1);
    add(4, 2, 1);
    add(4, 3, 1); // heavy fists
  } else if (normalized === 'snow leopard' || normalized === 'tiger' || normalized === 'leopard') {
    legColumns([-3, 2], [-1, 1], 1);
    shellBox(-3, 2, 2, 3, -1, 1);
    shellBox(1, 3, 4, 5, -1, 1);
    add(4, 4, 0);
    add(2, 6, -1);
    add(2, 6, 1);
    for (let i = 1; i <= 4; i++) {
      add(-3 - i, 2 + Math.floor(i / 2), 0); // long leopard tail
    }
  } else if (normalized === 'markhor' || normalized === 'ibex') {
    legColumns([-2, 2], [-1, 1], 1);
    shellBox(-2, 2, 2, 3, -1, 1);
    shellBox(1, 3, 4, 5, -1, 1);
    add(4, 4, 0); // muzzle & goatee
    add(3, 3, 0);
    // Tall spiral V-horns
    add(1, 6, -1);
    add(0, 7, -2);
    add(-1, 8, -2);
    add(1, 6, 1);
    add(0, 7, 2);
    add(-1, 8, 2);
  } else if (normalized === 'yak') {
    legColumns([-3, 2], [-2, 2], 1);
    shellBox(-3, 3, 2, 5, -2, 2);
    add(4, 4, 0);
    add(3, 6, -2);
    add(3, 7, -2);
    add(3, 6, 2);
    add(3, 7, 2); // wide yak horns
  } else if (normalized === 'dragon' || normalized === 'phoenix') {
    legColumns([-2, 2], [-1, 1], 1);
    shellBox(-2, 2, 2, 4, -1, 1);
    add(3, 5, 0);
    add(3, 6, 0);
    add(4, 6, 0); // dragon head & jaw
    add(2, 7, -1);
    add(2, 7, 1); // horns
    // Wide dragon wings
    for (let x = -5; x <= 5; x++) {
      if (Math.abs(x) >= 2) {
        add(x, 4, -1);
        add(x, 5, -1);
      }
    }
    add(-3, 2, 0);
    add(-4, 2, 0);
    add(-5, 3, 0); // spiked tail
  } else if (normalized === 'ice monster') {
    legColumns([-3, 3], [-1, 1], 1);
    shellBox(-3, 3, 2, 5, -2, 2);
    add(-3, 6, 0);
    add(-3, 7, 0);
    add(0, 6, 0);
    add(0, 7, 0);
    add(3, 6, 0);
    add(3, 7, 0); // ice crystal spikes
    add(-4, 3, 1);
    add(4, 3, 1);
  } else if (normalized === 'stone guardian' || normalized === 'monolith' || normalized === 'royal monolith') {
    const ext = normalized === 'royal monolith' ? 1 : 0;
    legColumns([-3 - ext, 3 + ext], [-1, 1], 1);
    shellBox(-3 - ext, 3 + ext, 2, 6 + ext, -2, 2);
    shellBox(-2, 2, 7 + ext, 8 + ext, -1, 1);
    add(-4 - ext, 4, 0);
    add(4 + ext, 4, 0);
  } else {
    const span = level >= 120 ? 4 : level >= 60 ? 3 : 2;
    legColumns([-span, span], [-1, 1], 1);
    shellBox(-span, span, 2, 5, -1, 1);
    add(0, 6, 0);
    add(0, 7, 0);
  }

  // Extract connected hollow outer shell (discarding completely occluded interior solid cells)
  const shell: Coord3[] = [];
  for (const [x, y, z] of solid.values()) {
    const isOuter =
      !solid.has(`${x + 1},${y},${z}`) ||
      !solid.has(`${x - 1},${y},${z}`) ||
      !solid.has(`${x},${y + 1},${z}`) ||
      !solid.has(`${x},${y - 1},${z}`) ||
      !solid.has(`${x},${y},${z + 1}`) ||
      !solid.has(`${x},${y},${z - 1}`);
    if (isOuter) {
      shell.push([x, y, z]);
    }
  }
  return shell;
}

export function getCube200LevelSpec(level: number): PakistanLevelSpec {
  const safeLevel = Math.max(1, Math.min(200, Math.floor(level)));
  if (safeLevel <= PAKISTAN_FIRST_20_SPECS.length) {
    return PAKISTAN_FIRST_20_SPECS[safeLevel - 1];
  }

  const city = EXTENDED_CITIES[(safeLevel - 21) % EXTENDED_CITIES.length];
  const shapeName = EXTENDED_SHAPES[(safeLevel - 21) % EXTENDED_SHAPES.length];
  const isBoss = safeLevel % 10 === 0;
  const tier = Math.floor((safeLevel - 1) / 20);
  const colorCount = Math.min(CUBE200_COLOR_ORDER.length, 5 + Math.floor(tier / 2) + (isBoss ? 1 : 0));
  const colors = CUBE200_COLOR_ORDER.slice(0, colorCount);

  return {
    level: safeLevel,
    city,
    shapeName: isBoss ? `Royal ${shapeName}` : shapeName,
    title: `${city} — ${isBoss ? `Royal ${shapeName} (Boss)` : shapeName}`,
    subtitle: isBoss
      ? `Boss Stage ${safeLevel}: Multi-layered armor & high-speed lateral drift.`
      : `Stage ${safeLevel}: ${colors.length} colors, ${isBoss ? 3 : 2}-layer voxel target.`,
    isTutorial: false,
    isBoss,
    difficultyLabel: isBoss ? `BOSS ${safeLevel}` : `Stage ${safeLevel}`,
    targetRotationSpeed: Math.min(1.25, 0.78 + tier * 0.045 + (isBoss ? 0.08 : 0)),
    lateralOscillationAmp: Math.min(0.85, 0.45 + tier * 0.05),
    lateralOscillationSpeed: Math.min(1.3, 0.85 + tier * 0.05),
    colors: [...colors],
    maxLayers: isBoss || safeLevel >= 50 ? 3 : 2,
  };
}

export function getCube200LevelMetadata(level: number): Cube200LevelMetadata {
  const spec = getCube200LevelSpec(level);
  return {
    level: spec.level,
    city: spec.city,
    title: spec.title,
    shapeName: spec.shapeName,
    subtitle: spec.subtitle,
    isTutorial: spec.isTutorial,
    isBoss: spec.isBoss,
    difficultyLabel: spec.difficultyLabel,
    targetRotationSpeed: spec.targetRotationSpeed,
    lateralOscillationAmp: spec.lateralOscillationAmp,
    lateralOscillationSpeed: spec.lateralOscillationSpeed,
    maxLayers: spec.maxLayers,
    colorCount: spec.colors.length,
  };
}

/**
 * Deterministically builds 3D layered voxel target cells for Levels 1..200.
 * Outer layers (layers[0]) sit visibly on top; destroying layer 0 reveals layer 1 underneath.
 */
export function buildCube200LevelVoxels(level: number): Cube200TargetCell[] {
  const spec = getCube200LevelSpec(level);
  const coords = buildVoxelSilhouette(spec.shapeName, spec.level);
  const palette = spec.colors;

  return coords.map(([gx, gy, gz], idx) => {
    // Group adjacent small cubes cleanly into bold, cohesive color blocks
    const bandX = Math.floor((gx + 12) / 3);
    const bandY = Math.floor((gy + 2) / 3);
    const bandZ = Math.floor((gz + 6) / 3);
    const colorHash = Math.abs(bandX * 3 + bandY * 5 + bandZ * 7 + spec.level);
    const outerColor = palette[colorHash % palette.length];

    let layerCount = 1;
    if (spec.maxLayers >= 2) {
      const isCore = Math.abs(gx) <= 3 && gy >= 3 && gy <= 7;
      if (isCore || spec.isBoss || (idx + spec.level) % 3 === 0) {
        layerCount = 2;
      }
    }
    if (spec.maxLayers >= 3) {
      const isDeepCore = Math.abs(gx) <= 2 && gy >= 3 && gy <= 7 && Math.abs(gz) <= 2;
      if (spec.isBoss ? (idx % 3 === 0 || isDeepCore) : (isDeepCore && (idx + spec.level) % 2 === 0)) {
        layerCount = 3;
      }
    }

    const layers: Cube200Layer[] = [];
    for (let l = 0; l < layerCount; l++) {
      const layerColor = palette[(colorHash + l) % palette.length];
      layers.push({
        color: l === 0 ? outerColor : layerColor,
        hp: 1,
        maxHp: 1,
      });
    }

    return {
      id: `v_${gx}_${gy}_${gz}`,
      gx,
      gy,
      gz,
      layers,
      activeLayerIdx: 0,
      destroyed: false,
    };
  });
}
