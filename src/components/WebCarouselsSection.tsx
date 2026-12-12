import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  Sparkles,
} from 'lucide-react';
import type { WebCarousel, WebCarouselItem, WebCarouselPage } from '../types/webCarousel';

interface WebCarouselsSectionProps {
  carousels: WebCarousel[];
  pages: WebCarouselPage[];
  onSelectCarouselItem: (carousel: WebCarousel, item: WebCarouselItem, page: WebCarouselPage) => void;
}

interface SingleWebCarouselRowProps {
  carousel: WebCarousel;
  pageById: Map<string, WebCarouselPage>;
  onSelectItem: (carousel: WebCarousel, item: WebCarouselItem, page: WebCarouselPage) => void;
}

function SingleWebCarouselRow({
  carousel,
  pageById,
  onSelectItem,
}: SingleWebCarouselRowProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const visibleItems = carousel.items.filter(
    (item) => item.isVisible && item.isPublished && pageById.has(item.pageId)
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [carousel.id, visibleItems.length]);

  const scrollToIndex = (targetIdx: number) => {
    const container = scrollRef.current;
    if (!container || visibleItems.length === 0) return;
    const clamped = ((targetIdx % visibleItems.length) + visibleItems.length) % visibleItems.length;
    setActiveIndex(clamped);
    const cards = container.querySelectorAll<HTMLElement>('[data-web-carousel-card="true"]');
    const targetCard = cards[clamped];
    if (targetCard) {
      container.scrollTo({
        left: Math.max(0, targetCard.offsetLeft - container.offsetLeft),
        behavior: 'smooth',
      });
    }
  };

  useEffect(() => {
    if (!carousel.autoSlide || visibleItems.length <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % visibleItems.length;
        const container = scrollRef.current;
        const cards = container?.querySelectorAll<HTMLElement>('[data-web-carousel-card="true"]');
        const target = cards?.[next];
        if (container && target) {
          container.scrollTo({
            left: Math.max(0, target.offsetLeft - container.offsetLeft),
            behavior: 'smooth',
          });
        }
        return next;
      });
    }, 4500);
    return () => window.clearInterval(timer);
  }, [carousel.autoSlide, visibleItems.length, isPaused]);

  if (visibleItems.length === 0) return null;

  return (
    <section
      aria-label={carousel.title}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setTimeout(() => setIsPaused(false), 3000)}
      className="space-y-2.5"
    >
      {/* Carousel Header */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="min-w-0 flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight truncate">
              {carousel.title}
            </h2>
            {carousel.subtitle && (
              <p className="text-[11px] text-slate-500 font-medium truncate">
                {carousel.subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {visibleItems.length > 1 && (
            <span className="text-[11px] font-bold text-[#1D4ED8] bg-[#EFF6FF] border border-blue-100 px-2 py-1 rounded-lg tabular-nums">
              {activeIndex + 1}/{visibleItems.length}
            </span>
          )}
          {visibleItems.length > 1 && (
            <>
              <button
                type="button"
                aria-label={`Previous in ${carousel.title}`}
                onClick={() => scrollToIndex(activeIndex - 1)}
                className="w-8 h-8 rounded-xl bg-white border border-slate-200 hover:border-blue-300 text-slate-700 hover:text-[#1D4ED8] flex items-center justify-center shadow-sm transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label={`Next in ${carousel.title}`}
                onClick={() => scrollToIndex(activeIndex + 1)}
                className="w-8 h-8 rounded-xl bg-white border border-slate-200 hover:border-blue-300 text-slate-700 hover:text-[#1D4ED8] flex items-center justify-center shadow-sm transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Horizontal Swipe Track */}
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          const cards = el.querySelectorAll<HTMLElement>('[data-web-carousel-card="true"]');
          if (!cards.length) return;
          let closestIdx = 0;
          let minDist = Infinity;
          cards.forEach((card, idx) => {
            const dist = Math.abs(card.offsetLeft - el.offsetLeft - el.scrollLeft);
            if (dist < minDist) {
              minDist = dist;
              closestIdx = idx;
            }
          });
          setActiveIndex(closestIdx);
        }}
        className="flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1 scrollbar-none"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {visibleItems.map((item) => {
          const linkedPage = pageById.get(item.pageId);
          if (!linkedPage) return null;
          const coverImg = item.thumbnailUrl || linkedPage.brandCover?.imageUrl || '';

          return (
            <button
              key={item.id}
              type="button"
              data-web-carousel-card="true"
              onClick={() => onSelectItem(carousel, item, linkedPage)}
              className="group relative shrink-0 w-[78%] sm:w-[290px] md:w-[305px] snap-start text-left bg-white border border-slate-200 hover:border-blue-400 rounded-3xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/40"
            >
              {/* Card Visual Cover */}
              <div className="relative w-full aspect-[16/10] bg-slate-100 overflow-hidden">
                {coverImg ? (
                  <img
                    src={coverImg}
                    alt={item.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#2563EB] to-[#1E3A8A] flex items-center justify-center text-white/90">
                    <Sparkles className="w-8 h-8" />
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/15 to-transparent" />

                {item.badgeText && (
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-white/95 text-[#1D4ED8] text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
                    {item.badgeText}
                  </span>
                )}

                <span className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-full bg-white/95 text-[#1D4ED8] flex items-center justify-center shadow-md group-hover:bg-[#1D4ED8] group-hover:text-white transition">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>

              {/* Card Body */}
              <div className="p-3.5 space-y-1">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#1D4ED8] truncate">
                  {linkedPage.brandCover?.companyName || 'FEATURED STORY'}
                </div>
                <h3 className="text-sm font-extrabold text-slate-900 line-clamp-1 group-hover:text-[#1D4ED8] transition-colors">
                  {item.title}
                </h3>
                {item.subtitle && (
                  <p className="text-xs text-slate-500 line-clamp-2 leading-snug">
                    {item.subtitle}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Pagination Dots */}
      {visibleItems.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 pt-0.5">
          {visibleItems.map((item, idx) => (
            <button
              key={`dot-${item.id}`}
              type="button"
              aria-label={`Go to ${item.title}`}
              onClick={() => scrollToIndex(idx)}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === activeIndex ? 'w-5 bg-[#1D4ED8]' : 'w-1.5 bg-slate-300 hover:bg-slate-400'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default function WebCarouselsSection({
  carousels,
  pages,
  onSelectCarouselItem,
}: WebCarouselsSectionProps) {
  const pageById = new Map<string, WebCarouselPage>();
  pages.forEach((p) => {
    if (p.isPublished) {
      pageById.set(p.id, p);
    }
  });

  const visibleCarousels = [...carousels]
    .filter((c) => c.isVisible && c.isPublished)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  if (visibleCarousels.length === 0) return null;

  return (
    <div className="space-y-5">
      {visibleCarousels.map((carousel) => (
        <SingleWebCarouselRow
          key={carousel.id}
          carousel={carousel}
          pageById={pageById}
          onSelectItem={onSelectCarouselItem}
        />
      ))}
    </div>
  );
}
