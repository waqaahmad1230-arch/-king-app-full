import { CubeColorId, CubeColorSpec, CubeShooterGameConfig } from '../types';

export const CUBE_COLOR_ORDER: CubeColorId[] = [
  'gold',
  'cyan',
  'emerald',
  'ruby',
  'violet',
  'amber',
  'cobalt',
  'coral',
  'lime',
  'magenta',
  'teal',
  'indigo',
  'rose',
  'pearl',
  'bronze',
  'mint',
  'orange',
  'sky',
  'plum',
  'silver',
];

export const CUBE_PALETTE: Record<CubeColorId, CubeColorSpec> = {
  gold: { id: 'gold', name: 'Royal Gold', hex: 0xffd700, css: '#ffd700', glow: 'rgba(255, 215, 0, 0.65)' },
  cyan: { id: 'cyan', name: 'Cyber Cyan', hex: 0x00f0ff, css: '#00f0ff', glow: 'rgba(0, 240, 255, 0.65)' },
  emerald: { id: 'emerald', name: 'King Emerald', hex: 0x10b981, css: '#10b981', glow: 'rgba(16, 185, 129, 0.6)' },
  ruby: { id: 'ruby', name: 'Crimson Ruby', hex: 0xf43f5e, css: '#f43f5e', glow: 'rgba(244, 63, 94, 0.6)' },
  violet: { id: 'violet', name: 'Imperial Violet', hex: 0xa855f7, css: '#a855f7', glow: 'rgba(168, 85, 247, 0.6)' },
  amber: { id: 'amber', name: 'Solar Amber', hex: 0xf97316, css: '#f97316', glow: 'rgba(249, 115, 22, 0.6)' },
  cobalt: { id: 'cobalt', name: 'Cobalt Core', hex: 0x3b82f6, css: '#3b82f6', glow: 'rgba(59, 130, 246, 0.6)' },
  coral: { id: 'coral', name: 'Neon Coral', hex: 0xfb7185, css: '#fb7185', glow: 'rgba(251, 113, 133, 0.6)' },
  lime: { id: 'lime', name: 'Volt Lime', hex: 0x84cc16, css: '#84cc16', glow: 'rgba(132, 204, 22, 0.6)' },
  magenta: { id: 'magenta', name: 'Plasma Magenta', hex: 0xe879f9, css: '#e879f9', glow: 'rgba(232, 121, 249, 0.6)' },
  teal: { id: 'teal', name: 'Abyss Teal', hex: 0x14b8a6, css: '#14b8a6', glow: 'rgba(20, 184, 166, 0.6)' },
  indigo: { id: 'indigo', name: 'Deep Indigo', hex: 0x6366f1, css: '#6366f1', glow: 'rgba(99, 102, 241, 0.6)' },
  rose: { id: 'rose', name: 'Velvet Rose', hex: 0xec4899, css: '#ec4899', glow: 'rgba(236, 72, 153, 0.6)' },
  pearl: { id: 'pearl', name: 'Frost Pearl', hex: 0xf8fafc, css: '#f8fafc', glow: 'rgba(248, 250, 252, 0.55)' },
  bronze: { id: 'bronze', name: 'Forged Bronze', hex: 0xd97706, css: '#d97706', glow: 'rgba(217, 119, 6, 0.6)' },
  mint: { id: 'mint', name: 'Arctic Mint', hex: 0x34d399, css: '#34d399', glow: 'rgba(52, 211, 153, 0.6)' },
  orange: { id: 'orange', name: 'Magma Orange', hex: 0xea580c, css: '#ea580c', glow: 'rgba(234, 88, 12, 0.6)' },
  sky: { id: 'sky', name: 'Prism Sky', hex: 0x38bdf8, css: '#38bdf8', glow: 'rgba(56, 189, 248, 0.6)' },
  plum: { id: 'plum', name: 'Royal Plum', hex: 0x9333ea, css: '#9333ea', glow: 'rgba(147, 51, 234, 0.6)' },
  silver: { id: 'silver', name: 'Titanium Silver', hex: 0x94a3b8, css: '#94a3b8', glow: 'rgba(148, 163, 184, 0.55)' },
};

/**
 * Configurable gameplay & damage rules.
 * Weapon cube damage equals `weaponPower * baseMultiplier + salvoSlotBonus` by default,
 * with `colorMatchMultiplier` tunable without hardcoding unrequested arbitrary multipliers.
 */
export const DEFAULT_CUBE_SHOOTER_CONFIG: CubeShooterGameConfig = {
  maxAttackSlots: 5,
  weaponRackSize: 10,
  defaultShotsPerLevelBase: 8,
  rotationSpeedRadPerSec: 0.2,
  targetVoxelSize: 0.44,
  targetVoxelStep: 0.47,
  shooterCubeSize: 0.44,
  damageFormula: {
    baseMultiplier: 1,
    colorMatchMultiplier: 1,
    salvoSlotBonus: 0,
    targetDistribution: 'color_priority_then_front',
  },
  hearts: {
    maxHearts: 5,
    recoveryIntervalSeconds: 900, // 15 minutes per heart
  },
  deluxeBundleReward: {
    enabled: true,
    title: 'Royal Deluxe Cube Bundle',
    subtitle: 'Free Rewarded-Ad Bundle (Coins + Heart + All Boosters)',
    rewardCoins: 75,
    rewardHearts: 1,
    boosters: {
      magnet: 1,
      magic_wand: 1,
      hammer: 1,
      cannon: 1,
    },
  },
};
