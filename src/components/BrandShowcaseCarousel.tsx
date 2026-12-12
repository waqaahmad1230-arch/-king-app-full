import React, { useState, useRef } from 'react';
import { BrandShowcaseEntry } from '../types/brandShowcase';
import { ChevronLeft, ChevronRight, Sparkles, ArrowUpRight, Play, Image as ImageIcon } from 'lucide-react';

interface BrandShowcaseCarouselProps {
  entries: BrandShowcaseEntry[];
  onSelectShowcase: (entry: BrandShowcaseEntry) => void;
}

export const BrandShowcaseCarousel: React.FC<BrandShowcaseCarouselProps> = ({
  entries,
  onSelectShowcase,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const publishedEntries = entries.filter((e: BrandShowcaseEntry) => e.isPublished);
  const carouselItems = publishedEntries
    .filter((e: BrandShowcaseEntry) => e.carouselPosition >= 1 && e.carouselPosition <= 4)
    .sort((a: BrandShowcaseEntry, b: BrandShowcaseEntry) => a.carouselPosition - b.carouselPosition);

  const historyItems = publishedEntries
    .filter((e: BrandShowcaseEntry) => e.carouselPosition > 4)
    .sort((a: BrandShowcaseEntry, b: BrandShowcaseEntry) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  const [scrollIndex, setScrollIndex] = useState(0);

  const scrollLeft = () => {
    const nextIdx = Math.max(0, scrollIndex - 1);
    setScrollIndex(nextIdx);
    scrollContainerRef.current?.scrollBy({ left: -260, behavior: 'smooth' });
  };

  const scrollRight = () => {
    const maxIdx = Math.max(0, carouselItems.length - 1);
    const nextIdx = Math.min(maxIdx, scrollIndex + 1);
    setScrollIndex(nextIdx);
    scrollContainerRef.current?.scrollBy({ left: 260, behavior: 'smooth' });
  };

  if (carouselItems.length === 0 && historyItems.length === 0) return null;

  return (
    <div className="w-full my-4 space-y-4">
      {carouselItems.length > 0 && (
        <>
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20">
                <Sparkles className="w-4 h-4 animate-pulse" />
              </div>
              <div>
                <h2 className="text-sm font-black tracking-tight text-white uppercase font-sans">
                  Brand-Themed Mobile Showcase
                </h2>
                <p className="text-[11px] text-slate-400">
                  Immersive brand experiences & multi-media explorations
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={scrollLeft}
                className="p-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
                aria-label="Previous showcase"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={scrollRight}
                className="p-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
                aria-label="Next showcase"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative overflow-hidden py-1">
            <div
              ref={scrollContainerRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                setScrollIndex(Math.round(el.scrollLeft / 240));
              }}
              className="flex gap-4 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory px-0.5 pb-2"
              style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
            >
          {carouselItems.map((entry: BrandShowcaseEntry) => {
            const photoCount = entry.mediaItems.filter((m: any) => m.type === 'photo').length;
            const videoCount = entry.mediaItems.filter((m: any) => m.type === 'video').length;

            return (
              <div
                key={entry.id}
                onClick={() => onSelectShowcase(entry)}
                className="group relative shrink-0 w-[220px] sm:w-[240px] snap-start cursor-pointer rounded-2xl overflow-hidden bg-gradient-to-b from-slate-900/90 via-slate-950/95 to-[#040711] border border-slate-800/80 hover:border-blue-500/50 transition-all duration-300 hover:scale-[1.02] shadow-xl"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-black/60">
                  <img
                    src={entry.thumbnailUrl}
                    alt={entry.modelName}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90 group-hover:opacity-100"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-black/20" />

                  <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-[10px] font-bold text-white uppercase tracking-wider">
                    {entry.brandName}
                  </div>

                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                    {photoCount > 0 && (
                      <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/60 backdrop-blur-md text-[9px] text-slate-200 font-mono">
                        <ImageIcon className="w-3 h-3 text-blue-400" />
                        {photoCount}
                      </span>
                    )}
                    {videoCount > 0 && (
                      <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-black/60 backdrop-blur-md text-[9px] text-slate-200 font-mono">
                        <Play className="w-3 h-3 text-red-400 fill-red-400" />
                        {videoCount}
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-3.5 space-y-2">
                  <div>
                    <div className="text-[10px] font-mono text-blue-400 font-bold uppercase tracking-wider">
                      {entry.brandName} Experience
                    </div>
                    <h3 className="text-sm font-black text-white group-hover:text-blue-300 transition line-clamp-1">
                      {entry.modelName}
                    </h3>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-slate-800/80 text-[11px]">
                    <span className="text-slate-400 font-mono">
                      {new Date(entry.publishedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                    <span className="flex items-center gap-1 font-bold text-blue-400 group-hover:translate-x-0.5 transition-transform">
                      Explore Showcase
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
            </div>
          </div>
        </>
      )}

      {historyItems.length > 0 && (
        <div className="mt-6 space-y-3 pt-4 border-t border-slate-800/60">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Previous Brand Showcases ({historyItems.length})
            </h3>
            <span className="text-[10px] text-slate-500 font-mono">Archived chronologically</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {historyItems.map((historyEntry: BrandShowcaseEntry) => (
              <div
                key={historyEntry.id}
                onClick={() => onSelectShowcase(historyEntry)}
                className="group flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/70 hover:border-slate-700 hover:bg-slate-900/80 cursor-pointer transition"
              >
                <div className="relative w-14 h-14 rounded-lg overflow-hidden shrink-0 bg-black">
                  <img
                    src={historyEntry.thumbnailUrl}
                    alt={historyEntry.modelName}
                    className="w-full h-full object-cover group-hover:scale-105 transition"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-mono text-slate-400 uppercase">
                    {historyEntry.brandName}
                  </div>
                  <h4 className="text-xs font-bold text-white truncate group-hover:text-blue-300 transition">
                    {historyEntry.modelName}
                  </h4>
                  <div className="text-[10px] text-slate-500">
                    Published {new Date(historyEntry.publishedAt).toLocaleDateString()}
                  </div>
                </div>
                <div className="p-1.5 rounded-lg bg-slate-900 text-slate-400 group-hover:text-white group-hover:bg-blue-600 transition">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
