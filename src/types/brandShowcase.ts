export type MobileBrandType =
  | 'samsung'
  | 'apple'
  | 'xiaomi'
  | 'infinix'
  | 'tecno'
  | 'vivo'
  | 'oppo'
  | 'realme'
  | 'google'
  | 'oneplus'
  | 'nothing'
  | 'other';

export interface ShowcaseMediaItem {
  id: string;
  type: 'photo' | 'video';
  url: string;
  description: string;
  videoSize?: 'compact' | 'standard' | 'immersive';
  order: number;
}

export interface BrandShowcaseEntry {
  id: string;
  productId: string;
  brand: MobileBrandType | string;
  modelName: string;
  brandName: string;
  thumbnailUrl: string;
  publishedAt: string; // ISO string
  isPublished: boolean;
  carouselPosition: number; // 1 to 4 for active carousel, >4 or history for previous entries
  mediaItems: ShowcaseMediaItem[];
  moreModelsProductIds?: string[];
  customThemeOverrides?: {
    primaryColor?: string;
    accentColor?: string;
    backgroundColor?: string;
  };
}

export interface BrandThemeConfig {
  brandKey: string;
  displayName: string;
  bgGradient: string;
  cardBg: string;
  textColor: string;
  accentColor: string;
  accentBg: string;
  borderColor: string;
  fontFamilyClass: string;
  buttonGradient: string;
}

export function detectMobileBrand(brandInput: string): MobileBrandType {
  const b = String(brandInput || '').trim().toLowerCase();
  if (b.includes('samsung')) return 'samsung';
  if (b.includes('apple') || b.includes('iphone')) return 'apple';
  if (b.includes('xiaomi') || b.includes('redmi') || b.includes('poco')) return 'xiaomi';
  if (b.includes('infinix')) return 'infinix';
  if (b.includes('tecno')) return 'tecno';
  if (b.includes('vivo')) return 'vivo';
  if (b.includes('oppo')) return 'oppo';
  if (b.includes('realme')) return 'realme';
  if (b.includes('google') || b.includes('pixel')) return 'google';
  if (b.includes('oneplus')) return 'oneplus';
  if (b.includes('nothing')) return 'nothing';
  return 'other';
}

export function getBrandThemeConfig(brandInput: string): BrandThemeConfig {
  const brand = detectMobileBrand(brandInput);
  switch (brand) {
    case 'samsung':
      return {
        brandKey: 'samsung',
        displayName: 'Samsung Galaxy Experience',
        bgGradient: 'bg-gradient-to-br from-[#0b1329] via-[#0f172a] to-[#020617]',
        cardBg: 'bg-slate-900/80 backdrop-blur-xl border border-blue-500/20',
        textColor: 'text-slate-100',
        accentColor: 'text-blue-400',
        accentBg: 'bg-blue-600 hover:bg-blue-500 text-white',
        borderColor: 'border-blue-500/30',
        fontFamilyClass: 'font-sans',
        buttonGradient: 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-lg shadow-blue-900/30',
      };
    case 'apple':
      return {
        brandKey: 'apple',
        displayName: 'Apple Studio Showcase',
        bgGradient: 'bg-gradient-to-br from-[#09090b] via-[#18181b] to-[#27272a]',
        cardBg: 'bg-zinc-900/80 backdrop-blur-xl border border-zinc-700/40',
        textColor: 'text-zinc-100',
        accentColor: 'text-zinc-200',
        accentBg: 'bg-zinc-100 hover:bg-white text-zinc-900',
        borderColor: 'border-zinc-700/50',
        fontFamilyClass: 'font-sans',
        buttonGradient: 'bg-zinc-100 hover:bg-white text-zinc-900 font-medium shadow-lg shadow-black/40',
      };
    case 'xiaomi':
      return {
        brandKey: 'xiaomi',
        displayName: 'Xiaomi Tech Showcase',
        bgGradient: 'bg-gradient-to-br from-[#09090b] via-[#1c1917] to-[#0c0a09]',
        cardBg: 'bg-zinc-900/90 backdrop-blur-xl border border-orange-500/30',
        textColor: 'text-orange-50',
        accentColor: 'text-orange-400',
        accentBg: 'bg-orange-600 hover:bg-orange-500 text-white',
        borderColor: 'border-orange-500/40',
        fontFamilyClass: 'font-sans',
        buttonGradient: 'bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white shadow-lg shadow-orange-950/50',
      };
    case 'infinix':
      return {
        brandKey: 'infinix',
        displayName: 'Infinix Gaming & Tech',
        bgGradient: 'bg-gradient-to-br from-[#030712] via-[#0b0f19] to-[#020617]',
        cardBg: 'bg-slate-950/90 backdrop-blur-xl border border-cyan-500/30',
        textColor: 'text-cyan-50',
        accentColor: 'text-cyan-400',
        accentBg: 'bg-cyan-600 hover:bg-cyan-500 text-white',
        borderColor: 'border-cyan-500/40',
        fontFamilyClass: 'font-sans',
        buttonGradient: 'bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-white shadow-lg shadow-cyan-950/60',
      };
    case 'oneplus':
      return {
        brandKey: 'oneplus',
        displayName: 'OnePlus Fast & Smooth',
        bgGradient: 'bg-gradient-to-br from-[#0f0707] via-[#1a0f0f] to-[#0a0505]',
        cardBg: 'bg-neutral-950/90 backdrop-blur-xl border border-red-500/30',
        textColor: 'text-red-50',
        accentColor: 'text-red-400',
        accentBg: 'bg-red-600 hover:bg-red-500 text-white',
        borderColor: 'border-red-500/40',
        fontFamilyClass: 'font-sans',
        buttonGradient: 'bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white shadow-lg shadow-red-950/60',
      };
    default:
      return {
        brandKey: 'standard',
        displayName: 'KING SHOP Brand Showcase',
        bgGradient: 'bg-gradient-to-br from-[#040711] via-[#090e24] to-[#02040a]',
        cardBg: 'bg-slate-900/80 backdrop-blur-xl border border-blue-500/30',
        textColor: 'text-slate-100',
        accentColor: 'text-blue-400',
        accentBg: 'bg-blue-600 hover:bg-blue-500 text-white',
        borderColor: 'border-blue-500/30',
        fontFamilyClass: 'font-sans',
        buttonGradient: 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-lg shadow-blue-900/40',
      };
  }
}
