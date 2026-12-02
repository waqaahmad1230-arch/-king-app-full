import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, RotateCcw, Smartphone, Sparkles } from 'lucide-react';
import { CatalogProduct } from '../types/catalog';
import { DEFAULT_CAROUSEL_AUTO_SLIDE_MS } from './KingSpecialOffersCarousel';

const PREFERRED_BRAND_ORDER = [
  'apple',
  'samsung',
  'xiaomi',
  'infinix',
  'tecno',
  'vivo',
  'oppo',
];

export function getMobileBrandKey(product: CatalogProduct): string {
  const rawBrand = (product.brand || '').trim();
  const brandLower = rawBrand.toLowerCase();
  const textLower = `${rawBrand} ${product.model || ''} ${product.name || ''}`.toLowerCase();

  if (
    brandLower === 'apple' ||
    brandLower === 'iphone' ||
    ((!rawBrand || brandLower === 'other') &&
      (textLower.includes('iphone') || textLower.includes('apple')))
  ) {
    return 'Apple';
  }
  if (
    brandLower === 'samsung' ||
    ((!rawBrand || brandLower === 'other') &&
      (textLower.includes('samsung') || textLower.includes('galaxy')))
  ) {
    return 'Samsung';
  }
  if (
    brandLower === 'xiaomi' ||
    brandLower === 'redmi' ||
    brandLower === 'poco' ||
    ((!rawBrand || brandLower === 'other') &&
      (textLower.includes('xiaomi') || textLower.includes('redmi') || textLower.includes('poco')))
  ) {
    return 'Xiaomi';
  }
  if (
    brandLower === 'infinix' ||
    ((!rawBrand || brandLower === 'other') && textLower.includes('infinix'))
  ) {
    return 'Infinix';
  }
  if (
    brandLower === 'tecno' ||
    ((!rawBrand || brandLower === 'other') && textLower.includes('tecno'))
  ) {
    return 'Tecno';
  }
  if (
    brandLower === 'vivo' ||
    ((!rawBrand || brandLower === 'other') && textLower.includes('vivo'))
  ) {
    return 'Vivo';
  }
  if (
    brandLower === 'oppo' ||
    ((!rawBrand || brandLower === 'other') && textLower.includes('oppo'))
  ) {
    return 'Oppo';
  }

  if (rawBrand && brandLower !== 'other') {
    return rawBrand;
  }
  return 'Other';
}

export function getMobileBrandLabel(brandKey: string): string {
  if (brandKey.toLowerCase() === 'apple') return 'Apple / iPhone';
  return brandKey;
}

interface MobileBrandGroup {
  brandKey: string;
  displayLabel: string;
  count: number;
  minPrice: number | null;
  imageUrl: string;
  modelsPreview: string;
}

interface KingMobileTypesCarouselProps {
  mobileProducts: CatalogProduct[];
  isLoading: boolean;
  selectedBrand: string;
  onSelectBrand: (brandKey: string) => void;
}

export default function KingMobileTypesCarousel({
  mobileProducts,
  isLoading,
  selectedBrand,
  onSelectBrand,
}: KingMobileTypesCarouselProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isUserInteracting, setIsUserInteracting] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const brandGroups = useMemo<MobileBrandGroup[]>(() => {
    const grouped = new Map<string, CatalogProduct[]>();

    mobileProducts.forEach((product) => {
      const key = getMobileBrandKey(product);
      const list = grouped.get(key) || [];
      list.push(product);
      grouped.set(key, list);
    });

    const entries: MobileBrandGroup[] = Array.from(grouped.entries()).map(
      ([brandKey, items]) => {
        const prices = items
          .map((p) => p.discountPrice || p.originalPrice)
          .filter((price) => typeof price === 'number' && price > 0);
        const minPrice = prices.length > 0 ? Math.min(...prices) : null;

        const firstWithImage =
          items.find((p) => p.stock > 0 && Array.isArray(p.imageUrls) && p.imageUrls[0]) ||
          items.find((p) => Array.isArray(p.imageUrls) && p.imageUrls[0]);
        const imageUrl = firstWithImage?.imageUrls[0] || '';

        const modelNames = Array.from(
          new Set(
            items
              .map((p) => (p.model || p.name || '').trim())
              .filter(Boolean)
          )
        );
        const modelsPreview = modelNames.slice(0, 3).join(' • ');

        return {
          brandKey,
          displayLabel: getMobileBrandLabel(brandKey),
          count: items.length,
          minPrice,
          imageUrl,
          modelsPreview,
        };
      }
    );

    entries.sort((a, b) => {
      const idxA = PREFERRED_BRAND_ORDER.indexOf(a.brandKey.toLowerCase());
      const idxB = PREFERRED_BRAND_ORDER.indexOf(b.brandKey.toLowerCase());
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      if (a.brandKey === 'Other') return 1;
      if (b.brandKey === 'Other') return -1;
      return a.displayLabel.localeCompare(b.displayLabel);
    });

    return entries;
  }, [mobileProducts]);

  useEffect(() => {
    setActiveIndex((prev) => {
      if (brandGroups.length === 0) return 0;
      return prev >= brandGroups.length ? 0 : prev;
    });
  }, [brandGroups.length]);

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current) {
        clearTimeout(resumeTimerRef.current);
      }
    };
  }, []);

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container || brandGroups.length <= 1) return;
    const cards = Array.from(container.children) as HTMLElement[];
    if (cards.length === 0) return;

    const containerCenter = container.scrollLeft + container.clientWidth / 2;
    let closestIdx = 0;
    let closestDist = Infinity;

    cards.forEach((card, idx) => {
      const cardCenter = card.offsetLeft + card.clientWidth / 2;
      const dist = Math.abs(containerCenter - cardCenter);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });

    if (closestIdx !== activeIndex) {
      setActiveIndex(closestIdx);
    }
  };

  const scrollToCard = useCallback(
    (targetIdx: number) => {
      const container = scrollContainerRef.current;
      if (!container || brandGroups.length === 0) return;
      const clampedIdx = Math.max(0, Math.min(targetIdx, brandGroups.length - 1));
      const card = container.children[clampedIdx] as HTMLElement | undefined;
      if (card) {
        const targetLeft = card.offsetLeft - (container.clientWidth - card.clientWidth) / 2;
        container.scrollTo({
          left: Math.max(0, targetLeft),
          behavior: 'smooth',
        });
        setActiveIndex(clampedIdx);
      }
    },
    [brandGroups.length]
  );

  const pauseAutoSlideBriefly = () => {
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    setIsUserInteracting(true);
  };

  const scheduleAutoSlideResume = () => {
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = setTimeout(() => {
      setIsUserInteracting(false);
    }, 3500);
  };

  useEffect(() => {
    if (
      isLoading ||
      brandGroups.length <= 1 ||
      isUserInteracting ||
      selectedBrand !== 'All'
    ) {
      return;
    }
    const timerId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }
      setActiveIndex((prevIdx) => {
        const nextIdx = prevIdx >= brandGroups.length - 1 ? 0 : prevIdx + 1;
        const container = scrollContainerRef.current;
        const card = container?.children[nextIdx] as HTMLElement | undefined;
        if (container && card) {
          const targetLeft = card.offsetLeft - (container.clientWidth - card.clientWidth) / 2;
          container.scrollTo({
            left: Math.max(0, targetLeft),
            behavior: 'smooth',
          });
        }
        return nextIdx;
      });
    }, DEFAULT_CAROUSEL_AUTO_SLIDE_MS);

    return () => window.clearInterval(timerId);
  }, [brandGroups.length, isLoading, isUserInteracting, selectedBrand]);

  if (isLoading) {
    return (
      <section aria-label="KING Mobile Brands Loading" className="space-y-2.5 overflow-hidden">
        <div className="flex items-center justify-between px-0.5">
          <div className="space-y-1">
            <div className="h-4 w-40 rounded bg-slate-800/90 animate-pulse" />
            <div className="h-3 w-48 rounded bg-slate-800/60 animate-pulse" />
          </div>
        </div>
        <div className="flex gap-3 overflow-hidden">
          <div className="w-[82%] shrink-0 h-56 rounded-3xl bg-[#0b1120] border border-blue-500/20 animate-pulse" />
          <div className="w-[82%] shrink-0 h-56 rounded-3xl bg-[#0b1120] border border-blue-500/10 animate-pulse" />
        </div>
      </section>
    );
  }

  if (brandGroups.length === 0) {
    return null;
  }

  const singleBrand = brandGroups.length === 1;

  return (
    <section
      aria-label="KING MOBILE BRANDS"
      onMouseEnter={pauseAutoSlideBriefly}
      onMouseLeave={scheduleAutoSlideResume}
      onTouchStart={pauseAutoSlideBriefly}
      onTouchEnd={scheduleAutoSlideResume}
      onTouchCancel={scheduleAutoSlideResume}
      className="space-y-2.5 pt-0.5 overflow-hidden"
    >
      {/* Section Header */}
      <div className="flex items-end justify-between gap-2 px-0.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <h2 className="text-sm font-black uppercase tracking-wider text-white">
              KING MOBILE BRANDS
            </h2>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {selectedBrand !== 'All'
              ? `Filtering: ${getMobileBrandLabel(selectedBrand)}`
              : 'Browse available smartphone brands'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {selectedBrand !== 'All' && (
            <button
              type="button"
              onClick={() => onSelectBrand('All')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-500/15 border border-amber-400/40 text-amber-300 hover:bg-amber-500/25 text-[10px] font-black transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>All Mobiles</span>
            </button>
          )}

          {!singleBrand && (
            <>
              <button
                type="button"
                aria-label="Previous brand"
                onClick={() => {
                  pauseAutoSlideBriefly();
                  scrollToCard(activeIndex <= 0 ? brandGroups.length - 1 : activeIndex - 1);
                  scheduleAutoSlideResume();
                }}
                className="hidden sm:flex w-8 h-8 rounded-xl bg-[#0f172a] border border-slate-800 text-slate-300 hover:text-white hover:border-blue-500/40 items-center justify-center transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[10px] font-black text-amber-400/90 tabular-nums px-1.5 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20">
                {Math.min(activeIndex + 1, brandGroups.length)}/{brandGroups.length}
              </span>
              <button
                type="button"
                aria-label="Next brand"
                onClick={() => {
                  pauseAutoSlideBriefly();
                  scrollToCard(activeIndex >= brandGroups.length - 1 ? 0 : activeIndex + 1);
                  scheduleAutoSlideResume();
                }}
                className="hidden sm:flex w-8 h-8 rounded-xl bg-[#0f172a] border border-slate-800 text-slate-300 hover:text-white hover:border-blue-500/40 items-center justify-center transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Horizontal Snap Promotional Carousel (Matches KingSpecialOffersCarousel) */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className={`flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 scrollbar-none -mx-3 px-3 ${
          singleBrand ? '' : 'scroll-px-3'
        }`}
      >
        {brandGroups.map((group, idx) => {
          const isSelected = selectedBrand.toLowerCase() === group.brandKey.toLowerCase();
          const isFeatured = idx === activeIndex;
          const showImage = Boolean(group.imageUrl) && !failedImages[group.brandKey];

          return (
            <div
              key={group.brandKey}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={`Filter Mobiles by ${group.displayLabel}`}
              onClick={() => {
                pauseAutoSlideBriefly();
                scrollToCard(idx);
                onSelectBrand(isSelected ? 'All' : group.brandKey);
                scheduleAutoSlideResume();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectBrand(isSelected ? 'All' : group.brandKey);
                }
              }}
              className={`group relative text-left rounded-3xl overflow-hidden bg-gradient-to-br from-[#0e172c] via-[#09101f] to-[#09090d] border transition-all duration-300 flex flex-col focus:outline-none focus:ring-2 focus:ring-amber-400/60 active:scale-[0.985] cursor-pointer ${
                isSelected
                  ? 'border-amber-400/80 shadow-[0_10px_28px_rgba(245,158,11,0.28)]'
                  : isFeatured
                    ? 'border-blue-400/50 shadow-[0_10px_28px_rgba(37,99,235,0.28)]'
                    : 'border-blue-500/25 hover:border-amber-400/50 shadow-[0_8px_24px_rgba(15,23,42,0.75)]'
              } ${
                singleBrand
                  ? 'w-full snap-center'
                  : 'w-[83%] sm:w-[80%] shrink-0 snap-center'
              }`}
            >
              {/* Subtle Ambient Rim Glow */}
              <div className="pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-blue-500/15 blur-2xl" />
              <div className="pointer-events-none absolute -bottom-10 -left-10 w-28 h-28 rounded-full bg-amber-500/10 blur-2xl" />

              {/* Artwork Area — matching h-40 sm:h-44 w-full & uncropped object-contain */}
              <div className="relative h-40 sm:h-44 w-full overflow-hidden bg-[#070b14] flex items-center justify-center border-b border-white/5">
                {showImage ? (
                  <img
                    src={group.imageUrl}
                    alt={group.displayLabel}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [group.brandKey]: true }))
                    }
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="w-full h-full relative flex items-center justify-center bg-gradient-to-br from-[#0f1f44] via-[#091229] to-[#1a1305]">
                    <div className="relative flex flex-col items-center gap-1.5 text-center px-4">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400/20 to-blue-500/20 border border-amber-400/40 flex items-center justify-center shadow-inner">
                        <Smartphone className="w-5 h-5 text-amber-400" />
                      </div>
                      <span className="text-[10px] font-black uppercase tracking-[0.22em] text-amber-300">
                        {group.displayLabel}
                      </span>
                    </div>
                  </div>
                )}

                {/* Top Left Model Count Badge */}
                <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 text-[10px] font-black tracking-wide shadow-md shadow-amber-500/25">
                  <Smartphone className="w-3 h-3 shrink-0" />
                  <span>
                    {group.count} {group.count === 1 ? 'Model' : 'Models'}
                  </span>
                </div>

                {/* Top Right Selected Indicator */}
                {isSelected && (
                  <div className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950/85 backdrop-blur-md border border-amber-400/50 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                    <Check className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                    <span>Selected</span>
                  </div>
                )}
              </div>

              {/* Concise Content Area */}
              <div className="relative flex-1 p-3.5 pt-2.5 flex flex-col justify-between gap-2.5">
                <div className="space-y-1">
                  <h3 className="text-sm font-black text-white leading-snug line-clamp-1 group-hover:text-amber-300 transition-colors">
                    {group.displayLabel}
                  </h3>
                  {group.modelsPreview && (
                    <p className="text-[11px] text-slate-300/90 leading-relaxed line-clamp-2">
                      {group.modelsPreview}
                    </p>
                  )}
                </div>

                {/* Footer Row */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                    {group.minPrice ? (
                      <span className="text-xs font-black text-amber-400 whitespace-nowrap">
                        From Rs. {group.minPrice.toLocaleString()}
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-blue-300 whitespace-nowrap">
                        KING MOBILE
                      </span>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-0.5 text-[11px] font-black text-amber-400 group-hover:text-amber-300 whitespace-nowrap shrink-0">
                    <span>{isSelected ? 'Show All Mobiles' : 'Filter Brand'}</span>
                    <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Minimal Carousel Dots */}
      {!singleBrand && (
        <div className="flex items-center justify-center gap-1.5 pt-0.5" aria-hidden="true">
          {brandGroups.map((group, idx) => (
            <button
              key={group.brandKey}
              type="button"
              tabIndex={-1}
              onClick={() => {
                pauseAutoSlideBriefly();
                scrollToCard(idx);
                scheduleAutoSlideResume();
              }}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === activeIndex
                  ? 'w-5 bg-gradient-to-r from-amber-400 to-blue-400'
                  : 'w-1.5 bg-slate-700 hover:bg-slate-500'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
