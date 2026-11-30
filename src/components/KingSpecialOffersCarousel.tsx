import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Crown, Sparkles } from 'lucide-react';
import { SpecialOffer } from '../types/catalog';
import { getVisibleSpecialOffers } from '../utils/specialOffers';
import { KingSpecialOfferCard } from './KingSpecialOfferCard';

export const DEFAULT_CAROUSEL_AUTO_SLIDE_MS = 4000;

interface KingSpecialOffersCarouselProps {
  offers: SpecialOffer[];
  isLoading: boolean;
  onSelectOffer: (offer: SpecialOffer) => void;
  onOrderOffer?: (offer: SpecialOffer) => void;
  showEmptyState?: boolean;
  nowMs?: number;
  titleText?: string;
  subtitleText?: string;
  autoSlide?: boolean;
  autoSlideIntervalMs?: number;
}

export default function KingSpecialOffersCarousel({
  offers,
  isLoading,
  onSelectOffer,
  onOrderOffer,
  showEmptyState = false,
  nowMs,
  titleText = 'KING SPECIAL OFFERS',
  subtitleText = 'Exclusive deals & limited offers',
  autoSlide = true,
  autoSlideIntervalMs = DEFAULT_CAROUSEL_AUTO_SLIDE_MS,
}: KingSpecialOffersCarouselProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isUserInteracting, setIsUserInteracting] = useState(false);

  const visibleOffers = useMemo(() => getVisibleSpecialOffers(offers, nowMs), [offers, nowMs]);

  useEffect(() => {
    setActiveIndex((prev) => {
      if (visibleOffers.length === 0) return 0;
      return prev >= visibleOffers.length ? 0 : prev;
    });
  }, [visibleOffers.length]);

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current) {
        clearTimeout(resumeTimerRef.current);
      }
    };
  }, []);

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container || visibleOffers.length <= 1) return;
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
      if (!container || visibleOffers.length === 0) return;
      const clampedIdx = Math.max(0, Math.min(targetIdx, visibleOffers.length - 1));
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
    [visibleOffers.length]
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

  // Automatic carousel sliding every 4 seconds (loops seamlessly without blocking manual controls)
  useEffect(() => {
    if (!autoSlide || isLoading || visibleOffers.length <= 1 || isUserInteracting) {
      return;
    }
    const safeInterval = Math.max(3000, autoSlideIntervalMs);
    const timerId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }
      setActiveIndex((prevIdx) => {
        const nextIdx = prevIdx >= visibleOffers.length - 1 ? 0 : prevIdx + 1;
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
    }, safeInterval);

    return () => window.clearInterval(timerId);
  }, [autoSlide, autoSlideIntervalMs, isLoading, isUserInteracting, visibleOffers.length]);

  // Loading Skeleton
  if (isLoading) {
    return (
      <section aria-label="KING Special Offers Loading" className="space-y-2.5 overflow-hidden">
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

  // Hide cleanly when no active valid offers exist (unless empty state explicitly requested)
  if (visibleOffers.length === 0) {
    if (!showEmptyState) return null;
    return (
      <section
        aria-label={titleText}
        className="rounded-2xl bg-[#0b101d] border border-blue-500/20 p-4 text-center space-y-1.5"
      >
        <div className="w-9 h-9 mx-auto rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
          <Crown className="w-4 h-4" />
        </div>
        <h2 className="text-xs font-black uppercase tracking-wider text-white">
          {titleText}
        </h2>
        <p className="text-[11px] text-slate-400">
          Exclusive deals &amp; limited offers will appear here when live.
        </p>
      </section>
    );
  }

  const singleOffer = visibleOffers.length === 1;

  return (
    <section
      aria-label={titleText}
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
              {titleText}
            </h2>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {subtitleText}
          </p>
        </div>

        {/* Desktop Carousel Arrows + Counter */}
        {!singleOffer && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-label="Previous offer"
              onClick={() => {
                pauseAutoSlideBriefly();
                scrollToCard(activeIndex <= 0 ? visibleOffers.length - 1 : activeIndex - 1);
                scheduleAutoSlideResume();
              }}
              className="hidden sm:flex w-8 h-8 rounded-xl bg-[#0f172a] border border-slate-800 text-slate-300 hover:text-white hover:border-blue-500/40 items-center justify-center transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-[10px] font-black text-amber-400/90 tabular-nums px-1.5 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20">
              {Math.min(activeIndex + 1, visibleOffers.length)}/{visibleOffers.length}
            </span>
            <button
              type="button"
              aria-label="Next offer"
              onClick={() => {
                pauseAutoSlideBriefly();
                scrollToCard(activeIndex >= visibleOffers.length - 1 ? 0 : activeIndex + 1);
                scheduleAutoSlideResume();
              }}
              className="hidden sm:flex w-8 h-8 rounded-xl bg-[#0f172a] border border-slate-800 text-slate-300 hover:text-white hover:border-blue-500/40 items-center justify-center transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Horizontal Snap Promotional Carousel */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className={`flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 scrollbar-none -mx-3 px-3 ${
          singleOffer ? '' : 'scroll-px-3'
        }`}
      >
        {visibleOffers.map((offer, idx) => (
          <KingSpecialOfferCard
            key={offer.id}
            offer={offer}
            isFeatured={idx === activeIndex}
            onClick={() => onSelectOffer(offer)}
            onOrderOffer={onOrderOffer}
            className={
              singleOffer
                ? 'w-full snap-center'
                : 'w-[83%] sm:w-[80%] shrink-0 snap-center'
            }
          />
        ))}
      </div>

      {/* Minimal Carousel Dots */}
      {!singleOffer && (
        <div className="flex items-center justify-center gap-1.5 pt-0.5" aria-hidden="true">
          {visibleOffers.map((offer, idx) => (
            <button
              key={offer.id}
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
