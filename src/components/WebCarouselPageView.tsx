import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  GripHorizontal,
  Image as ImageIcon,
  Maximize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  MiniGalleryPhotoItem,
  MiniPlayerSize,
  WebCarouselPage,
  WebPageAnimationStyleId,
  WebPageDesignStyleId,
  WebVideoSection,
  WebVideoTextSection,
} from '../types/webCarousel';
import {
  clampMiniPlayerPosition,
  resolveActiveBrandBannerSlides,
  resolveShowcaseAnimationStyle,
  sanitizeWebLinkUrl,
  sanitizeWebMediaUrl,
} from '../utils/webCarousel';
import {
  getWebPageDesignTheme,
  type WebPageDesignTheme,
} from '../utils/webDesignStyles';
import {
  attachAirborneParallax,
  attachScrollRevealObserver,
  getDesignMotionProfile,
  getMotionCssVariables,
} from '../utils/scrollReveal';
import { openDirectWhatsAppChat } from '../utils/whatsappOrder';
import { BuyNowAndMoreModelsButtons, WebPageStructuredRenderer } from './WebCarouselLayouts';

interface WebCarouselPageViewProps {
  page: WebCarouselPage;
  isPreviewMode?: boolean;
  designStyleOverride?: WebPageDesignStyleId;
  onBack: () => void;
  onNavigateToCatalog?: () => void;
  onBuyNow?: (page: WebCarouselPage) => void;
  onMoreModels?: (page: WebCarouselPage) => void;
  onOpenAuth?: () => void;
}

interface MiniGalleryCardProps {
  title: string;
  description?: string;
  images: MiniGalleryPhotoItem[];
  backgroundColor?: string;
  textColor?: string;
  theme?: WebPageDesignTheme;
}

function CompactMiniPhotoGallery({
  title,
  description,
  images,
  backgroundColor = '#FFFFFF',
  textColor = '#0F172A',
  theme,
}: MiniGalleryCardProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    setSelectedIndex((prev) => (prev < images.length ? prev : 0));
  }, [images.length]);

  if (images.length === 0) return null;
  const activePhoto = images[selectedIndex] || images[0];
  const safeUrl = sanitizeWebMediaUrl(activePhoto.url);

  const themed = Boolean(theme?.isCustomThemed);
  const arch = theme?.layoutArchetype || 'default';

  const headingEl = title ? (
    <h3
      data-reveal="text"
      style={
        themed && theme
          ? {
              fontFamily: theme.headingFont,
              letterSpacing: theme.headingTracking,
              fontWeight: theme.headingWeight,
            }
          : undefined
      }
      className="text-lg sm:text-2xl font-extrabold tracking-tight"
    >
      {title}
    </h3>
  ) : null;

  const kickerEl = (
    <div
      data-reveal="text"
      style={
        themed && theme
          ? {
              color: theme.accentInkColor,
              fontFamily: theme.heroKickerStyle === 'mono-tag' ? theme.monoFont : theme.bodyFont,
              letterSpacing: theme.eyebrowTracking,
            }
          : undefined
      }
      className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider mb-1 ${
        themed ? '' : 'text-[#1D4ED8]'
      }`}
    >
      <ImageIcon className="w-3.5 h-3.5" />
      <span>Photo Gallery</span>
    </div>
  );

  const mainStage = (aspectCls = 'aspect-[16/10] sm:aspect-[16/9]') => (
    <div
      data-reveal="photo"
      style={
        themed && theme
          ? {
              backgroundColor: theme.cardSurfaceBg,
              borderRadius: theme.radiusPx,
              border: `1px solid ${theme.borderColor}`,
            }
          : undefined
      }
      className={`relative w-full ${aspectCls} overflow-hidden flex items-center justify-center ${
        themed ? '' : 'bg-slate-950/5'
      }`}
    >
      {safeUrl ? (
        <img
          key={activePhoto.id}
          src={safeUrl}
          alt={activePhoto.title || title || 'Gallery preview'}
          className="w-full h-full object-contain sm:object-cover transition-opacity duration-200"
        />
      ) : (
        <div className="text-xs opacity-60 flex items-center gap-1.5">
          <ImageIcon className="w-4 h-4" />
          <span>No image available</span>
        </div>
      )}
    </div>
  );

  const thumbButtons = (verticalGrid = false) =>
    images.length > 1 ? (
      <div
        className={
          verticalGrid
            ? 'grid grid-cols-4 lg:grid-cols-2 gap-2'
            : 'flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none'
        }
      >
        {images.map((img, idx) => {
          const thumbUrl = sanitizeWebMediaUrl(img.url);
          const isSelected = idx === selectedIndex;
          return (
            <button
              key={img.id}
              type="button"
              data-reveal="gallery-item"
              data-reveal-delay={String(idx % 8)}
              aria-label={`Show ${img.title || `photo ${idx + 1}`}`}
              onClick={() => setSelectedIndex(idx)}
              style={
                themed && theme
                  ? {
                      borderRadius: theme.buttonRadiusPx,
                      borderColor: isSelected ? theme.accentColor : 'transparent',
                      backgroundColor: theme.cardSurfaceBg,
                    }
                  : undefined
              }
              className={`relative overflow-hidden border-2 shrink-0 transition cursor-pointer ${
                verticalGrid ? 'aspect-square w-full' : 'w-16 h-16 sm:w-20 sm:h-16'
              } ${
                themed
                  ? isSelected
                    ? 'scale-[1.02]'
                    : 'opacity-70 hover:opacity-100'
                  : `rounded-lg bg-slate-100 ${
                      isSelected
                        ? 'border-[#1D4ED8] ring-2 ring-blue-200 scale-[1.02]'
                        : 'border-transparent opacity-75 hover:opacity-100'
                    }`
              }`}
            >
              {thumbUrl && (
                <img
                  src={thumbUrl}
                  alt={img.title || `Thumbnail ${idx + 1}`}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              )}
            </button>
          );
        })}
      </div>
    ) : null;

  // 1. Modern Minimal — Centered High-Whitespace Gallery Column
  if (arch === 'centered_minimal') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-12 sm:py-18">
        <div className="w-full max-w-3xl mx-auto px-4 sm:px-8 text-center space-y-5">
          <div className="space-y-1.5">
            {kickerEl}
            {headingEl}
            {description && (
              <p style={theme ? { color: theme.mutedInkColor } : undefined} className="text-xs sm:text-sm max-w-xl mx-auto leading-relaxed">
                {description}
              </p>
            )}
          </div>
          {mainStage('aspect-[4/3]')}
          <div className="flex flex-col items-center gap-3">
            {(activePhoto.title || activePhoto.description) && (
              <div className="max-w-lg space-y-0.5">
                {activePhoto.title && <div className="text-xs sm:text-sm font-semibold">{activePhoto.title}</div>}
                {activePhoto.description && (
                  <p style={theme ? { color: theme.mutedInkColor } : undefined} className="text-xs">
                    {activePhoto.description}
                  </p>
                )}
              </div>
            )}
            {thumbButtons(false)}
          </div>
        </div>
      </div>
    );
  }

  // 2. Premium Luxury — Obsidian & Gold 6/6 Atelier Portrait Plate Spread
  if (arch === 'obsidian_atelier_split') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor: '#161310', color: '#FAF7F2' }} className="w-full py-12 sm:py-16 border-t border-[#8C6226]/30">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 border border-[#8C6226]/40 p-1.5 bg-black">
            {mainStage('aspect-[4/5] max-w-md mx-auto')}
          </div>
          <div className="lg:col-span-6 space-y-4">
            <div className="w-10 h-px bg-[#D4A762]" />
            <div>
              {kickerEl}
              {headingEl}
              {description && <p className="text-xs sm:text-sm text-[#D6CFC2] mt-1 leading-relaxed">{description}</p>}
            </div>
            {(activePhoto.title || activePhoto.description) && (
              <div className="pt-3 border-t border-[#8C6226]/30 space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#D4A762] tabular-nums">
                  <span className="truncate">{activePhoto.title || 'Atelier Plate'}</span>
                  <span>{selectedIndex + 1} / {images.length}</span>
                </div>
                {activePhoto.description && <p className="text-xs text-[#C9BFA9] leading-relaxed">{activePhoto.description}</p>}
              </div>
            )}
            {thumbButtons(true)}
          </div>
        </div>
      </div>
    );
  }

  // 3. Editorial Magazine — Broadsheet 4-Col Index Rail + 8-Col Framed Plate
  if (arch === 'editorial_broadsheet') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-10 sm:py-14 border-b border-[#D6CFC2]">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 border-t-2 border-[#111827] pt-3 space-y-4">
            <div>
              {kickerEl}
              {headingEl}
              {description && (
                <p style={theme ? { color: theme.mutedInkColor } : undefined} className="text-xs sm:text-sm mt-1 leading-relaxed">
                  {description}
                </p>
              )}
            </div>
            <div className="border-t border-[#D6CFC2] pt-2.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-widest text-[#991B1B]">
              <span>Plate Archive</span>
              <span className="tabular-nums">{selectedIndex + 1} / {images.length}</span>
            </div>
            {activePhoto.description && (
              <p style={theme ? { color: theme.mutedInkColor } : undefined} className="text-xs italic leading-relaxed">
                {activePhoto.description}
              </p>
            )}
            {thumbButtons(true)}
          </div>
          <div className="lg:col-span-8">
            <div className="border border-[#111827] p-1.5 bg-[#F4EFE6]">
              {mainStage('aspect-[3/2]')}
            </div>
            {activePhoto.title && <div className="text-xs font-bold mt-2">{activePhoto.title}</div>}
          </div>
        </div>
      </div>
    );
  }

  // 4. Modern Technology — Dark Telemetry Viewport Monitor
  if (arch === 'tech_command_bento') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-10 sm:py-14">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-8">
          <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                {kickerEl}
                {headingEl}
                {description && <p className="text-xs sm:text-sm text-slate-400 mt-0.5">{description}</p>}
              </div>
              <span className="text-[11px] font-mono text-sky-400 tabular-nums shrink-0">
                SENSOR FRAME {String(selectedIndex + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
              </span>
            </div>
            {mainStage('aspect-[4/3]')}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="min-w-0">
                {activePhoto.title && <div className="text-xs sm:text-sm font-bold text-white truncate">{activePhoto.title}</div>}
                {activePhoto.description && <p className="text-xs text-slate-400">{activePhoto.description}</p>}
              </div>
              {thumbButtons(false)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 5. Bold Creative — 2px Hard-Border Brutalist Contact Box
  if (arch === 'brutalist_offset') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-10 sm:py-14">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-8">
          <div className="border-2 border-zinc-900 bg-white p-4 sm:p-6 shadow-[6px_6px_0_#09090B] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b-2 border-zinc-900 pb-3">
              <div>
                {kickerEl}
                {headingEl}
              </div>
              <span className="text-xs font-black font-mono tabular-nums text-[#C2410C]">
                FRAME {String(selectedIndex + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
              </span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-7 border-2 border-zinc-900">{mainStage('aspect-square max-w-lg mx-auto')}</div>
              <div className="lg:col-span-5 flex flex-col justify-between gap-3">
                {description && <p className="text-xs text-zinc-700 leading-relaxed">{description}</p>}
                {activePhoto.title && <div className="text-xs font-black uppercase">{activePhoto.title}</div>}
                {thumbButtons(true)}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 6. Clean Business — Symmetric 7/5 Enterprise Inspection Matrix
  if (arch === 'corporate_split') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-10 sm:py-14 border-t border-slate-200">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-8">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7">{mainStage('aspect-[4/3]')}</div>
            <div className="lg:col-span-5 space-y-3">
              <div className="w-8 h-1 rounded-full bg-[#1E40AF]" />
              {kickerEl}
              {headingEl}
              {description && <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{description}</p>}
              {(activePhoto.title || activePhoto.description) && (
                <div className="rounded-lg bg-white border border-slate-200 p-3 space-y-0.5">
                  <div className="text-xs font-bold text-slate-900">{activePhoto.title || `View ${selectedIndex + 1}`}</div>
                  {activePhoto.description && <p className="text-xs text-slate-600">{activePhoto.description}</p>}
                </div>
              )}
              {thumbButtons(true)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 7. Fashion Showcase — Tall Runway Lookbook Portrait With Side Rail
  if (arch === 'runway_lookbook') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-12 sm:py-16">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 border-t border-neutral-400 pt-3 space-y-2.5">
            {kickerEl}
            {headingEl}
            {description && <p className="text-xs text-neutral-600 leading-relaxed">{description}</p>}
            <div className="pt-2 text-[10px] uppercase tracking-[0.24em] text-neutral-500 tabular-nums">
              Look {String(selectedIndex + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
            </div>
            {(activePhoto.title || activePhoto.description) && (
              <div className="text-xs font-medium text-neutral-700 pt-2 border-t border-neutral-200">
                {activePhoto.title}
                {activePhoto.description ? ` — ${activePhoto.description}` : ''}
              </div>
            )}
          </div>
          <div className="lg:col-span-5">
            {mainStage('aspect-[3/4] max-w-md mx-auto')}
          </div>
          <div className="lg:col-span-3 space-y-2">
            {thumbButtons(true)}
          </div>
        </div>
      </div>
    );
  }

  // 8. Product Showcase — Dark Theater Screening Vault
  if (arch === 'product_spotlight') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor: '#0B0C14', color: '#FFFFFF' }} className="w-full py-10 sm:py-14">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-8">
          <div className="rounded-2xl bg-[#141627] border border-indigo-500/30 p-4 sm:p-7 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                {kickerEl}
                {headingEl}
                {description && <p className="text-xs sm:text-sm text-slate-300 mt-0.5">{description}</p>}
              </div>
              <span className="text-xs font-mono text-indigo-300 tabular-nums">
                REEL {selectedIndex + 1} / {images.length}
              </span>
            </div>
            <div className="rounded-xl overflow-hidden border border-indigo-500/30 bg-black">
              {mainStage('aspect-[21/9] min-h-[190px]')}
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="min-w-0">
                {activePhoto.title && <div className="text-xs sm:text-sm font-bold text-white truncate">{activePhoto.title}</div>}
                {activePhoto.description && <p className="text-xs text-slate-300">{activePhoto.description}</p>}
              </div>
              {thumbButtons(false)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 9. Modern Magazine — 7-Col Featured Story + 5-Col Interactive Mosaic Grid
  if (arch === 'magazine_mosaic') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-10 sm:py-14 border-t border-stone-300">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-stone-300 pb-3">
            <div>
              {kickerEl}
              {headingEl}
            </div>
            {description && <p style={theme ? { color: theme.mutedInkColor } : undefined} className="text-xs sm:text-sm max-w-md">{description}</p>}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-7 space-y-2">
              {mainStage('aspect-[5/4]')}
              {(activePhoto.title || activePhoto.description) && (
                <div className="flex items-baseline justify-between gap-3 pt-1">
                  <span className="text-xs sm:text-sm font-bold">{activePhoto.title || 'Featured Plate'}</span>
                  <span className="text-[11px] font-mono opacity-75 shrink-0">{selectedIndex + 1} / {images.length}</span>
                </div>
              )}
            </div>
            <div className="lg:col-span-5 grid grid-cols-2 gap-2.5 content-start">
              {images.map((img, idx) => {
                const tileUrl = sanitizeWebMediaUrl(img.url);
                const isSelected = idx === selectedIndex;
                return (
                  <button
                    key={img.id}
                    type="button"
                    data-reveal="gallery-item"
                    data-reveal-delay={String(idx % 8)}
                    aria-label={`Show ${img.title || `photo ${idx + 1}`}`}
                    onClick={() => setSelectedIndex(idx)}
                    className={`group relative aspect-[4/3] rounded-lg overflow-hidden border-2 text-left transition cursor-pointer ${
                      isSelected ? 'border-[#B45309] ring-2 ring-amber-500/30' : 'border-stone-300 opacity-85 hover:opacity-100'
                    }`}
                  >
                    {tileUrl && <img src={tileUrl} alt={img.title || `Mosaic tile ${idx + 1}`} loading="lazy" className="w-full h-full object-cover" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 10. Elegant Brand — Pearl-Arched Atelier Gallery With Centered Nameplate
  if (arch === 'pearl_arch_atelier') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-12 sm:py-16">
        <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 space-y-5">
          {mainStage('aspect-[4/5] max-w-md mx-auto rounded-t-[100px] rounded-b-xl')}
          <div
            style={{ backgroundColor: '#FDFCFB', borderColor: '#DDE3E0' }}
            className="relative z-10 -mt-6 sm:-mt-10 max-w-2xl mx-auto rounded-xl border p-5 sm:p-6 text-center space-y-3"
          >
            {kickerEl}
            {headingEl}
            <div className="w-10 h-px bg-[#0F766E] mx-auto" />
            {description && <p style={theme ? { color: theme.mutedInkColor } : undefined} className="text-xs sm:text-sm">{description}</p>}
            {activePhoto.title && <div className="text-xs font-bold text-slate-900">{activePhoto.title} ({selectedIndex + 1} / {images.length})</div>}
            <div className="flex justify-center pt-1">{thumbButtons(false)}</div>
          </div>
        </div>
      </div>
    );
  }

  // 11. Royal Atelier — Velvet Crest Folio Gallery
  if (arch === 'royal_crest_atelier') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-12 sm:py-16 border-b border-[#9A6B27]/25">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 p-2 rounded-t-[94px] rounded-b-lg border border-[#9A6B27]/45">
            {mainStage('aspect-[4/5] max-w-md mx-auto rounded-t-[90px] rounded-b-md')}
          </div>
          <div className="lg:col-span-5 space-y-4">
            <div className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#9A6B27]">Royal Gallery Folio</div>
            {headingEl}
            <div className="w-10 h-px bg-[#9A6B27]" />
            {description && <p style={theme ? { color: theme.mutedInkColor } : undefined} className="text-xs sm:text-sm">{description}</p>}
            {activePhoto.title && <div className="text-xs font-bold">{activePhoto.title} · {selectedIndex + 1} / {images.length}</div>}
            {thumbButtons(false)}
          </div>
        </div>
      </div>
    );
  }

  // 12. Vogue Studio — Monochrome Runway Sheet
  if (arch === 'vogue_runway_spread') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-12 px-4 sm:px-8 border-b border-neutral-300">
        <div className="max-w-7xl mx-auto space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#0A0A0A] pb-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#BE123C]">RUNWAY PLATES</div>
              {headingEl}
            </div>
            <span className="text-xs font-bold tabular-nums">{selectedIndex + 1} / {images.length}</span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-6">{mainStage('aspect-[3/4] max-w-md mx-auto')}</div>
            <div className="lg:col-span-6 flex flex-col justify-between gap-4 border-t-2 lg:border-t-0 border-neutral-300 pt-2">
              {description && <p style={theme ? { color: theme.mutedInkColor } : undefined} className="text-xs">{description}</p>}
              {activePhoto.title && <div className="text-xs font-bold uppercase tracking-wider text-[#BE123C]">{activePhoto.title}</div>}
              {thumbButtons(true)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 13. Cinema Pro — Widescreen 21:9 Contact Sheet
  if (arch === 'cinema_widescreen_reel') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-10 px-4 sm:px-8 border-b border-zinc-800">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-amber-400">
            <span>STILL FRAMES // 2.39:1</span>
            <span>FRAME {selectedIndex + 1} OF {images.length}</span>
          </div>
          {mainStage('aspect-[21/9] min-h-[200px] border-y-2 border-amber-500/45')}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div>
              {headingEl}
              {activePhoto.title && <div className="text-xs text-zinc-400 mt-0.5">{activePhoto.title}</div>}
            </div>
            {thumbButtons(false)}
          </div>
        </div>
      </div>
    );
  }

  // 14. Editorial Pro — Swiss Monograph Gallery Index
  if (arch === 'editorial_swiss_monograph') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-12 px-4 sm:px-8 border-b border-[#C9C2B4]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3 border-t-2 border-[#1B4332] pt-3 space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#1B4332]">ARCHIVAL PLATES</div>
            {headingEl}
            {description && <p className="text-xs text-[#48594F]">{description}</p>}
            <div className="text-[11px] font-bold text-[#14261C]">{selectedIndex + 1} / {images.length}</div>
          </div>
          <div className="lg:col-span-9 space-y-3">
            {mainStage('aspect-[4/3] border border-[#14261C]')}
            <div className="flex flex-wrap items-center justify-between gap-3">
              {activePhoto.title && <span className="text-xs italic text-[#48594F]">{activePhoto.title}</span>}
              {thumbButtons(false)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 15. Tech Vision — Cyan Optical Inspection Matrix
  if (arch === 'tech_vision_schematic') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-10 px-4 sm:px-8 border-b border-slate-800">
        <div className="max-w-7xl mx-auto rounded-xl border border-cyan-500/30 bg-[#0E172A] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <div className="text-[10px] font-mono text-cyan-300">OPTICAL GALLERY MATRIX</div>
              {headingEl}
            </div>
            <span className="text-xs font-mono text-cyan-300">[{selectedIndex + 1}/{images.length}]</span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-8">{mainStage('aspect-[5/4] rounded-lg border border-cyan-500/30')}</div>
            <div className="lg:col-span-4 space-y-3">
              {activePhoto.title && <div className="text-sm font-bold text-white">{activePhoto.title}</div>}
              {activePhoto.description && <p className="text-xs text-slate-300">{activePhoto.description}</p>}
              {thumbButtons(false)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 16. Signature — Curved Salon Arch Gallery
  if (arch === 'signature_monogram_salon') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-12 sm:py-16 px-4 sm:px-8 border-b border-[#E5DDD5]">
        <div className="max-w-4xl mx-auto space-y-5 text-center">
          <div className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#8B6239]">SALON LOOKBOOK</div>
            {headingEl}
          </div>
          <div className="max-w-md mx-auto rounded-t-[100px] rounded-b-2xl overflow-hidden border border-[#E5DDD5] p-1.5 bg-white">
            {mainStage('aspect-[4/5] rounded-t-[94px] rounded-b-xl')}
          </div>
          {activePhoto.title && <div className="text-xs font-bold text-[#2C221E]">{activePhoto.title} · {selectedIndex + 1}/{images.length}</div>}
          <div className="flex justify-center">{thumbButtons(false)}</div>
        </div>
      </div>
    );
  }

  // 17. Creative Flow — Cobalt Cascade Strip Gallery
  if (arch === 'creative_flow_cascade') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-10 px-4 sm:px-8 border-b border-slate-300">
        <div className="max-w-7xl mx-auto rounded-xl bg-white border-2 border-[#1D4ED8] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-[#1D4ED8]">CASCADE GALLERY</span>
              {headingEl}
            </div>
            {thumbButtons(false)}
          </div>
          {mainStage('aspect-square max-w-lg mx-auto rounded-lg')}
          {(activePhoto.title || description) && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>{activePhoto.title || description}</span>
              <span className="font-bold text-[#1D4ED8]">{selectedIndex + 1} / {images.length}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 18. Gallery Master — Museum Matte Wall Plates
  if (arch === 'gallery_master_exhibition') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-14 px-4 sm:px-10 border-b border-[#D4D4D0]">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="bg-white p-5 sm:p-8 border border-[#D4D4D0]">
            {mainStage('aspect-[5/4]')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <div className="sm:col-span-6 bg-white border border-[#D4D4D0] p-4 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-500">GALLERY PLATE {selectedIndex + 1} / {images.length}</div>
              {headingEl}
              {activePhoto.title && <div className="text-xs text-[#575754]">{activePhoto.title}</div>}
            </div>
            <div className="sm:col-span-6 bg-white border border-[#D4D4D0] p-3 flex justify-center sm:justify-end">
              {thumbButtons(false)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 19. Immersive Pro — Edge-to-Edge Panoramic Glass Dock
  if (arch === 'immersive_pro_parallax') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-10 px-2 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          {mainStage('aspect-[21/9] min-h-[220px] rounded-2xl border border-sky-400/25')}
          <div className="rounded-2xl bg-[#131826] border border-sky-400/20 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              {headingEl}
              {activePhoto.title && <div className="text-xs text-sky-300 mt-0.5">{activePhoto.title} ({selectedIndex + 1}/{images.length})</div>}
            </div>
            {thumbButtons(false)}
          </div>
        </div>
      </div>
    );
  }

  // 20. Prestige — Satin-Gold Pedestal Gallery
  if (arch === 'prestige_obsidian_pedestal') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-12 px-4 sm:px-8 border-b border-[#30363D]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 rounded-md border border-[#D4AF37]/40 bg-[#141920] p-2">
            {mainStage('aspect-[16/10]')}
          </div>
          <div className="lg:col-span-4 space-y-3 border-t border-[#D4AF37]/40 pt-4">
            <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#E6C65C]">EXECUTIVE GALLERY</div>
            {headingEl}
            {description && <p className="text-xs text-slate-400">{description}</p>}
            {activePhoto.title && <div className="text-xs font-semibold text-white">{activePhoto.title} ({selectedIndex + 1}/{images.length})</div>}
            {thumbButtons(false)}
          </div>
        </div>
      </div>
    );
  }

  // 21. Airborne Reveal — Floating Aerial Layered Card Deck
  if (arch === 'airborne_floating_canvas') {
    return (
      <div data-gallery-layout={arch} style={{ backgroundColor, color: textColor }} className="w-full py-12 sm:py-16 px-4 sm:px-8">
        <div
          data-airborne-parallax="true"
          className="max-w-6xl mx-auto rounded-2xl bg-white p-4 sm:p-7 border border-sky-200/90 shadow-[0_28px_65px_-22px_rgba(2,132,199,0.28)] space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-sky-100 pb-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#0284C7]">AIRBORNE GALLERY</span>
              {headingEl}
            </div>
            <span className="text-xs font-mono text-[#0284C7] tabular-nums">
              {String(selectedIndex + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
            </span>
          </div>
          {mainStage('aspect-[4/5] sm:aspect-[16/10] rounded-xl')}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="min-w-0">
              {activePhoto.title && <div className="text-xs sm:text-sm font-bold text-[#0C192C] truncate">{activePhoto.title}</div>}
              {(activePhoto.description || description) && (
                <p className="text-xs text-[#475569]">{activePhoto.description || description}</p>
              )}
            </div>
            {thumbButtons(false)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-gallery-layout={arch}
      style={{ backgroundColor, color: textColor }}
      className="w-full py-6 sm:py-9"
    >
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            {kickerEl}
            {headingEl}
            {description && (
              <p
                style={themed && theme ? { color: theme.mutedInkColor } : undefined}
                className={`text-xs sm:text-sm mt-0.5 ${themed ? '' : 'opacity-75'}`}
              >
                {description}
              </p>
            )}
          </div>
          <span
            style={themed && theme ? { color: theme.mutedInkColor } : undefined}
            className="text-xs font-bold opacity-75 tabular-nums shrink-0"
          >
            {selectedIndex + 1} / {images.length}
          </span>
        </div>

        {/* Main Preview Image (updates cleanly in place — NO forced fullscreen lightbox) */}
        {mainStage()}

        {/* Active Photo Caption */}
        {(activePhoto.title || activePhoto.description) && (
          <div className="min-w-0 pt-1">
            {activePhoto.title && (
              <div className="text-xs sm:text-sm font-extrabold truncate">{activePhoto.title}</div>
            )}
            {activePhoto.description && (
              <p
                style={themed && theme ? { color: theme.mutedInkColor } : undefined}
                className={`text-[11px] sm:text-xs leading-relaxed mt-0.5 ${
                  themed ? '' : 'opacity-75'
                }`}
              >
                {activePhoto.description}
              </p>
            )}
          </div>
        )}

        {/* Compact Thumbnail Switcher Strip */}
        {thumbButtons(false)}
      </div>
    </div>
  );
}

interface ActiveVideoDescriptor {
  sectionId: string;
  url: string;
  posterUrl: string;
  title: string;
}

const MINI_PLAYER_DIMENSIONS: Record<MiniPlayerSize, { width: number; height: number }> = {
  compact: { width: 216, height: 158 },
  medium: { width: 276, height: 196 },
  large: { width: 336, height: 234 },
};

export default function WebCarouselPageView({
  page,
  isPreviewMode = false,
  designStyleOverride,
  onBack,
  onNavigateToCatalog,
  onBuyNow,
  onMoreModels,
  onOpenAuth,
}: WebCarouselPageViewProps) {
  const theme = useMemo(
    () => getWebPageDesignTheme(designStyleOverride ?? page.designStyle),
    [designStyleOverride, page.designStyle]
  );
  const activeAnimationStyle = useMemo<WebPageAnimationStyleId>(() => {
    if (designStyleOverride === 'airborne_reveal') return 'airborne_reveal';
    if (page.animationStyle) return resolveShowcaseAnimationStyle(page);
    if (designStyleOverride) return 'premium_scroll_reveal';
    return resolveShowcaseAnimationStyle(page);
  }, [designStyleOverride, page]);
  const motionProfile = useMemo(
    () =>
      getDesignMotionProfile(
        activeAnimationStyle === 'airborne_reveal' ? 'airborne_reveal' : theme.id
      ),
    [activeAnimationStyle, theme.id]
  );
  const motionCssVars = useMemo(() => getMotionCssVariables(motionProfile), [motionProfile]);
  const pageRootRef = useRef<HTMLDivElement | null>(null);
  const sectionsContainerRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const inlineVideoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const miniVideoRef = useRef<HTMLVideoElement | null>(null);

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [loadedVideoIds, setLoadedVideoIds] = useState<Record<string, boolean>>({});
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isMiniPlayerOpen, setIsMiniPlayerOpen] = useState(false);
  const [miniPlayerDismissedForId, setMiniPlayerDismissedForId] = useState<string | null>(null);
  const [miniSize, setMiniSize] = useState<MiniPlayerSize>(page.miniPlayer?.defaultSize || 'medium');
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const [isPageVisible, setIsPageVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);
  const [miniPos, setMiniPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 16, y: 120 };
    const dims = MINI_PLAYER_DIMENSIONS[page.miniPlayer?.defaultSize || 'medium'];
    return clampMiniPlayerPosition({
      x: window.innerWidth - dims.width - 16,
      y: window.innerHeight - dims.height - 92,
      playerWidth: dims.width,
      playerHeight: dims.height,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    });
  });

  const dragRef = useRef<{
    dragging: boolean;
    startPointerX: number;
    startPointerY: number;
    startX: number;
    startY: number;
  }>({
    dragging: false,
    startPointerX: 0,
    startPointerY: 0,
    startX: 0,
    startY: 0,
  });

  const visibleSections = useMemo(
    () =>
      [...page.sections]
        .filter((s) => (isPreviewMode ? s.isVisible : s.isVisible && s.isPublished))
        .sort((a, b) => a.order - b.order),
    [page.sections, isPreviewMode]
  );

  const videoDescriptorById = useMemo(() => {
    const map = new Map<string, ActiveVideoDescriptor>();
    for (const sec of visibleSections) {
      if (sec.type === 'video' || sec.type === 'video_text') {
        const vSec = sec as WebVideoSection | WebVideoTextSection;
        const safeVideo = sanitizeWebMediaUrl(vSec.videoUrl);
        if (safeVideo) {
          map.set(sec.id, {
            sectionId: sec.id,
            url: safeVideo,
            posterUrl: sanitizeWebMediaUrl(vSec.posterUrl),
            title:
              sec.type === 'video'
                ? (sec as WebVideoSection).title || 'Featured Video'
                : (sec as WebVideoTextSection).heading || 'Featured Video',
          });
        }
      }
    }
    return map;
  }, [visibleSections]);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  }, []);

  // Re-sync default mini-player size when switching page
  useEffect(() => {
    const nextSize = page.miniPlayer?.defaultSize || 'medium';
    setMiniSize(nextSize);
    setActiveVideoId(null);
    setIsPlaying(false);
    setIsMuted(true);
    setIsMiniPlayerOpen(false);
    setMiniPlayerDismissedForId(null);
    setLoadedVideoIds({});
    if (typeof window !== 'undefined') {
      const dims = MINI_PLAYER_DIMENSIONS[nextSize];
      setMiniPos(
        clampMiniPlayerPosition({
          x: window.innerWidth - dims.width - 16,
          y: window.innerHeight - dims.height - 92,
          playerWidth: dims.width,
          playerHeight: dims.height,
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
        })
      );
    }
  }, [page.id, page.miniPlayer?.defaultSize]);

  // Strict single-video pause helper & unmount cleanup (NO cross-page persistent playback!)
  const pauseAllOtherVideos = useCallback((exceptSectionId: string | null) => {
    Object.entries(inlineVideoRefs.current).forEach(([id, vid]) => {
      if (vid && id !== exceptSectionId && !vid.paused) {
        try {
          vid.pause();
        } catch {
          // ignore
        }
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      Object.values(inlineVideoRefs.current).forEach((vid) => {
        if (vid && !vid.paused) {
          try {
            vid.pause();
          } catch {
            // ignore
          }
        }
      });
      if (miniVideoRef.current && !miniVideoRef.current.paused) {
        try {
          miniVideoRef.current.pause();
        } catch {
          // ignore
        }
      }
    };
  }, [page.id]);

  // Re-clamp mini-player cleanly if viewport resizes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      const dims = MINI_PLAYER_DIMENSIONS[miniSize];
      setMiniPos((prev) =>
        clampMiniPlayerPosition({
          x: prev.x,
          y: prev.y,
          playerWidth: dims.width,
          playerHeight: dims.height,
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
        })
      );
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [miniSize]);

  // Lazy load & muted autoplay IntersectionObserver for all video sections on this page
  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return;

    const lazyObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const secId = entry.target.getAttribute('data-video-section-id');
          if (!secId) return;
          if (entry.isIntersecting) {
            setLoadedVideoIds((prev) => (prev[secId] ? prev : { ...prev, [secId]: true }));
          }
        });
      },
      { rootMargin: '260px 0px' }
    );

    const autoplayObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const secId = entry.target.getAttribute('data-video-section-id');
          if (!secId) return;
          const sec = visibleSections.find((s) => s.id === secId) as
            | WebVideoSection
            | WebVideoTextSection
            | undefined;
          const vidEl = inlineVideoRefs.current[secId];
          if (!sec || !vidEl) return;

          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            // If scrolled back to the active mini-player video, restore inline smoothly
            if (activeVideoId === secId && isMiniPlayerOpen) {
              const miniTime = miniVideoRef.current?.currentTime;
              if (typeof miniTime === 'number' && Number.isFinite(miniTime)) {
                try {
                  vidEl.currentTime = miniTime;
                } catch {
                  // ignore
                }
              }
              vidEl.muted = isMuted;
              setIsMiniPlayerOpen(false);
              if (isPlaying) {
                void vidEl.play().catch(() => {});
              }
              return;
            }

            if (
              page.miniPlayer?.autoplayMutedWhenVisible !== false &&
              sec.autoplayMuted &&
              !activeVideoId
            ) {
              pauseAllOtherVideos(secId);
              vidEl.muted = true;
              setIsMuted(true);
              setActiveVideoId(secId);
              void vidEl
                .play()
                .then(() => {
                  setIsPlaying(true);
                  setMiniPlayerDismissedForId(null);
                })
                .catch(() => {
                  setIsPlaying(false);
                });
            }
          } else if (
            !entry.isIntersecting &&
            activeVideoId === secId &&
            isPlaying &&
            page.miniPlayer?.enabled !== false &&
            miniPlayerDismissedForId !== secId
          ) {
            // Collapse active playing video into Same-Page Floating Mini-Player!
            const currentInlineTime = vidEl.currentTime || 0;
            try {
              vidEl.pause();
            } catch {
              // ignore
            }
            setIsMiniPlayerOpen(true);
            setTimeout(() => {
              const miniEl = miniVideoRef.current;
              if (miniEl) {
                try {
                  miniEl.currentTime = currentInlineTime;
                  miniEl.muted = isMuted;
                  void miniEl.play().catch(() => {});
                } catch {
                  // ignore
                }
              }
            }, 40);
          }
        });
      },
      { threshold: [0.15, 0.55] }
    );

    Object.entries(sectionRefs.current).forEach(([secId, el]) => {
      if (el && videoDescriptorById.has(secId)) {
        lazyObserver.observe(el);
        autoplayObserver.observe(el);
      }
    });

    return () => {
      lazyObserver.disconnect();
      autoplayObserver.disconnect();
    };
  }, [
    visibleSections,
    videoDescriptorById,
    activeVideoId,
    isPlaying,
    isMuted,
    isMiniPlayerOpen,
    miniPlayerDismissedForId,
    page.miniPlayer?.enabled,
    page.miniPlayer?.autoplayMutedWhenVisible,
    pauseAllOtherVideos,
  ]);

  const handleInlineVideoPlay = (secId: string) => {
    pauseAllOtherVideos(secId);
    const vidEl = inlineVideoRefs.current[secId];
    setActiveVideoId(secId);
    setIsPlaying(true);
    setMiniPlayerDismissedForId(null);
    setIsMiniPlayerOpen(false);
    if (vidEl) {
      setIsMuted(vidEl.muted);
    }
  };

  const handleInlineVideoPause = (secId: string) => {
    if (activeVideoId === secId && !isMiniPlayerOpen) {
      setIsPlaying(false);
    }
  };

  const handlePopOutMiniPlayer = (secId: string) => {
    if (page.miniPlayer?.enabled === false) return;
    pauseAllOtherVideos(secId);
    const vidEl = inlineVideoRefs.current[secId];
    const currentInlineTime = vidEl?.currentTime || 0;
    const nextMuted = vidEl ? vidEl.muted : isMuted;
    if (vidEl && !vidEl.paused) {
      try {
        vidEl.pause();
      } catch {
        // ignore
      }
    }
    setActiveVideoId(secId);
    setIsMuted(nextMuted);
    setIsPlaying(true);
    setMiniPlayerDismissedForId(null);
    setIsMiniPlayerOpen(true);
    setTimeout(() => {
      const miniEl = miniVideoRef.current;
      if (miniEl) {
        try {
          miniEl.currentTime = currentInlineTime;
          miniEl.muted = nextMuted;
          void miniEl.play().catch(() => {});
        } catch {
          // ignore
        }
      }
    }, 50);
  };

  const handleRestoreFromMiniPlayer = () => {
    if (!activeVideoId) {
      setIsMiniPlayerOpen(false);
      return;
    }
    const targetSecEl = sectionRefs.current[activeVideoId];
    const inlineVid = inlineVideoRefs.current[activeVideoId];
    const miniTime = miniVideoRef.current?.currentTime || 0;
    if (miniVideoRef.current && !miniVideoRef.current.paused) {
      try {
        miniVideoRef.current.pause();
      } catch {
        // ignore
      }
    }
    setIsMiniPlayerOpen(false);
    setMiniPlayerDismissedForId(null);
    targetSecEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (inlineVid) {
      try {
        inlineVid.currentTime = miniTime;
        inlineVid.muted = isMuted;
        if (isPlaying) {
          void inlineVid.play().catch(() => {});
        }
      } catch {
        // ignore
      }
    }
  };

  const handleCloseMiniPlayer = () => {
    if (miniVideoRef.current && !miniVideoRef.current.paused) {
      try {
        miniVideoRef.current.pause();
      } catch {
        // ignore
      }
    }
    if (activeVideoId) {
      const inlineVid = inlineVideoRefs.current[activeVideoId];
      if (inlineVid && !inlineVid.paused) {
        try {
          inlineVid.pause();
        } catch {
          // ignore
        }
      }
      setMiniPlayerDismissedForId(activeVideoId);
    }
    setIsMiniPlayerOpen(false);
    setIsPlaying(false);
  };

  const handleToggleMiniPlay = () => {
    const miniEl = miniVideoRef.current;
    if (!miniEl) return;
    if (miniEl.paused) {
      void miniEl
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    } else {
      miniEl.pause();
      setIsPlaying(false);
    }
  };

  const handleToggleMiniMute = () => {
    const miniEl = miniVideoRef.current;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (miniEl) {
      miniEl.muted = nextMuted;
    }
  };

  const handleMiniPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragRef.current = {
      dragging: true,
      startPointerX: e.clientX,
      startPointerY: e.clientY,
      startX: miniPos.x,
      startY: miniPos.y,
    };
    const onMove = (moveEvent: PointerEvent) => {
      if (!dragRef.current.dragging || typeof window === 'undefined') return;
      const dims = MINI_PLAYER_DIMENSIONS[miniSize];
      const next = clampMiniPlayerPosition({
        x: dragRef.current.startX + (moveEvent.clientX - dragRef.current.startPointerX),
        y: dragRef.current.startY + (moveEvent.clientY - dragRef.current.startPointerY),
        playerWidth: dims.width,
        playerHeight: dims.height,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      });
      setMiniPos(next);
    };
    const onUp = () => {
      dragRef.current.dragging = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleCtaAction = (
    actionType: string,
    destination: string
  ) => {
    if (actionType === 'scroll_to_sections') {
      sectionsContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (actionType === 'scroll_to_section' && destination) {
      const cleanId = destination.replace(/^#/, '');
      sectionRefs.current[cleanId]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (actionType === 'open_catalog') {
      if (onNavigateToCatalog) {
        onNavigateToCatalog();
      } else {
        onBack();
      }
      return;
    }
    if (actionType === 'whatsapp') {
      const msg = destination || `Hello KING SHOP, I'd like to inquire about "${page.title}".`;
      openDirectWhatsAppChat({ message: msg });
      return;
    }
    const safeLink = sanitizeWebLinkUrl(destination);
    if (safeLink) {
      const a = document.createElement('a');
      a.href = safeLink;
      a.target = safeLink.startsWith('http') ? '_blank' : '_self';
      a.rel = 'noopener noreferrer';
      a.click();
    }
  };

  const cover = page.brandCover;
  const bannerSlides = useMemo(
    () => resolveActiveBrandBannerSlides(cover, page.title),
    [cover, page.title]
  );

  useEffect(() => {
    setActiveBannerIdx(0);
  }, [page.id]);

  useEffect(() => {
    setActiveBannerIdx((prev) => (bannerSlides.length > 0 ? prev % bannerSlides.length : 0));
  }, [bannerSlides.length]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => {
      setIsPageVisible(document.visibilityState !== 'hidden');
    };
    handleVisibility();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setPrefersReducedMotion(Boolean(mediaQuery.matches));
    syncMotion();
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', syncMotion);
      return () => mediaQuery.removeEventListener('change', syncMotion);
    }
    mediaQuery.addListener?.(syncMotion);
    return () => mediaQuery.removeListener?.(syncMotion);
  }, []);

  useEffect(() => {
    if (bannerSlides.length <= 1 || !isPageVisible || prefersReducedMotion) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveBannerIdx((prev) => (prev + 1) % bannerSlides.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [bannerSlides.length, isPageVisible, prefersReducedMotion]);

  useEffect(() => {
    const attachment = attachScrollRevealObserver(pageRootRef.current, {
      prefersReducedMotion,
    });
    const parallaxAttachment = attachAirborneParallax(pageRootRef.current, {
      enabled: activeAnimationStyle === 'airborne_reveal',
      prefersReducedMotion,
    });
    return () => {
      attachment.disconnect();
      parallaxAttachment.disconnect();
    };
  }, [page.id, theme.id, activeAnimationStyle, visibleSections.length, prefersReducedMotion]);

  const activeMiniDescriptor = activeVideoId ? videoDescriptorById.get(activeVideoId) || null : null;
  const miniDims = MINI_PLAYER_DIMENSIONS[miniSize];

  const isThemed = theme.isCustomThemed;

  return (
    <div
      ref={pageRootRef}
      data-design-style={theme.id}
      data-animation-style={activeAnimationStyle}
      data-motion-style={theme.id}
      data-reveal-clip={motionProfile.clipReveal ? 'true' : 'false'}
      style={{
        ...(motionCssVars as React.CSSProperties),
        backgroundColor: isThemed ? theme.canvasBg : page.pageBackgroundColor || '#FFFFFF',
        color: isThemed ? theme.inkColor : '#0F172A',
        fontFamily: theme.bodyFont,
      }}
      className={`ks-reveal-root w-full overflow-x-clip ${isThemed ? 'pb-0' : 'min-h-screen pb-36'}`}
    >
      {isPreviewMode && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center justify-between gap-3 text-xs font-extrabold text-amber-900">
          <span>
            Super Admin Pre-Publish Preview Mode ({theme.name}) — Inspect mobile &amp; desktop layout before publishing live.
          </span>
          <button
            type="button"
            onClick={() => {
              handleCloseMiniPlayer();
              onBack();
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close Preview</span>
          </button>
        </div>
      )}

      {toastMsg && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[180] bg-slate-900 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {(() => {
        const layoutProps = {
          page,
          theme,
          bannerSlides,
          activeBannerIdx,
          prefersReducedMotion,
          visibleSections,
          loadedVideoIds,
          isMuted,
          sectionsContainerRef,
          sectionRefs,
          inlineVideoRefs,
          onBack,
          onNavigateToCatalog,
          onBuyNow,
          onMoreModels,
          onOpenAuth,
          onShowToast: showToast,
          onCtaAction: handleCtaAction,
          onInlineVideoPlay: handleInlineVideoPlay,
          onInlineVideoPause: handleInlineVideoPause,
          onPopOutMiniPlayer: handlePopOutMiniPlayer,
          CompactMiniPhotoGallery,
        };
        return (
          <>
            <WebPageStructuredRenderer styleId={theme.id} layoutProps={layoutProps} />

            {/* FIXED VIEWPORT BOTTOM ACTIONS (Default layout only; omitted on all 10 website designs) */}
            {!isThemed && (
              <div
                data-viewport-bottom-action-bar="true"
                className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-[170] w-auto max-w-[calc(100vw-24px)] pointer-events-none pb-[env(safe-area-inset-bottom,0px)]"
              >
                <BuyNowAndMoreModelsButtons
                  props={layoutProps}
                  centered
                  className="pointer-events-auto"
                />
              </div>
            )}
          </>
        );
      })()}

      {/* PHASE 6: YOUTUBE-STYLE SAME-PAGE FLOATING DRAGGABLE MINI-PLAYER */}
      {isMiniPlayerOpen && activeMiniDescriptor && (
        <div
          role="region"
          aria-label="Floating video mini-player"
          style={{
            left: `${miniPos.x}px`,
            top: `${miniPos.y}px`,
            width: `${miniDims.width}px`,
          }}
          className="fixed z-[165] rounded-2xl overflow-hidden bg-slate-950 text-white border border-slate-700/90 shadow-2xl select-none"
        >
          {/* Draggable Top Control Bar */}
          <div
            onPointerDown={handleMiniPointerDown}
            title="Drag to move mini-player"
            className="px-2.5 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-1.5 cursor-grab active:cursor-grabbing touch-none"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <GripHorizontal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="text-[11px] font-bold truncate">{activeMiniDescriptor.title}</span>
            </div>

            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="flex items-center gap-1 shrink-0"
            >
              {(['compact', 'medium', 'large'] as MiniPlayerSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => {
                    setMiniSize(sz);
                    if (typeof window !== 'undefined') {
                      const nextDims = MINI_PLAYER_DIMENSIONS[sz];
                      setMiniPos((prev) =>
                        clampMiniPlayerPosition({
                          x: prev.x,
                          y: prev.y,
                          playerWidth: nextDims.width,
                          playerHeight: nextDims.height,
                          viewportWidth: window.innerWidth,
                          viewportHeight: window.innerHeight,
                        })
                      );
                    }
                  }}
                  aria-label={`Set mini-player size ${sz}`}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase cursor-pointer ${
                    miniSize === sz
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {sz === 'compact' ? 'S' : sz === 'medium' ? 'M' : 'L'}
                </button>
              ))}
              <button
                type="button"
                onClick={handleRestoreFromMiniPlayer}
                aria-label="Expand back to video section"
                title="Expand to section"
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleCloseMiniPlayer}
                aria-label="Close mini-player"
                title="Close mini-player"
                className="p-1 rounded bg-slate-800 hover:bg-rose-600 text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Floating Video Viewport */}
          <div className="relative aspect-video w-full bg-black">
            <video
              ref={miniVideoRef}
              src={activeMiniDescriptor.url}
              poster={activeMiniDescriptor.posterUrl || undefined}
              muted={isMuted}
              loop
              playsInline
              className="w-full h-full object-contain"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
            />

            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 pointer-events-none">
              <div className="flex items-center gap-1.5 pointer-events-auto">
                <button
                  type="button"
                  onClick={handleToggleMiniPlay}
                  aria-label={isPlaying ? 'Pause mini-player' : 'Play mini-player'}
                  className="w-8 h-8 rounded-full bg-slate-950/85 hover:bg-[#1D4ED8] text-white flex items-center justify-center border border-white/20 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={handleToggleMiniMute}
                  aria-label={isMuted ? 'Unmute mini-player' : 'Mute mini-player'}
                  className="w-8 h-8 rounded-full bg-slate-950/85 hover:bg-slate-800 text-white flex items-center justify-center border border-white/20 cursor-pointer"
                >
                  {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
              </div>
              <button
                type="button"
                onClick={handleRestoreFromMiniPlayer}
                className="pointer-events-auto px-2 py-1 rounded-md bg-slate-950/85 hover:bg-[#1D4ED8] text-white text-[10px] font-bold border border-white/15 cursor-pointer"
              >
                Restore
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
