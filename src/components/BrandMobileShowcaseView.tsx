import React, { useState, useEffect, useRef } from 'react';
import { BrandShowcaseEntry, ShowcaseMediaItem, getBrandThemeConfig } from '../types/brandShowcase';
import { CatalogProduct } from '../types/catalog';
import { ArrowLeft, ShoppingBag, Layers, Play, Pause, X, Download, Copy, Check, Sparkles } from 'lucide-react';

interface BrandMobileShowcaseViewProps {
  entry: BrandShowcaseEntry;
  catalogProducts: CatalogProduct[];
  allShowcaseEntries: BrandShowcaseEntry[];
  onBack: () => void;
  onSelectOtherShowcase: (entry: BrandShowcaseEntry) => void;
  onOrderNow: (product: CatalogProduct) => void;
}

export const BrandMobileShowcaseView: React.FC<BrandMobileShowcaseViewProps> = ({
  entry,
  catalogProducts,
  allShowcaseEntries,
  onBack,
  onSelectOtherShowcase,
  onOrderNow,
}) => {
  const theme = getBrandThemeConfig(entry.brand);

  const matchingProduct = catalogProducts.find(
    (p) =>
      p.id === entry.productId ||
      (p.name && p.name.toLowerCase().includes(entry.modelName.toLowerCase())) ||
      (p.model && p.model.toLowerCase().includes(entry.modelName.toLowerCase()))
  ) || catalogProducts[0];

  const [activeMiniVideo, setActiveMiniVideo] = useState<ShowcaseMediaItem | null>(null);
  const [playingVideoIds, setPlayingVideoIds] = useState<Record<string, boolean>>({});
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [saveActionModalUrl, setSaveActionModalUrl] = useState<string | null>(null);

  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((obsEntry) => {
          const videoId = obsEntry.target.getAttribute('data-video-id');
          if (!videoId) return;

          const videoEl = videoRefs.current[videoId];
          if (!videoEl) return;

          if (obsEntry.isIntersecting && obsEntry.intersectionRatio >= 0.5) {
            videoEl.play().then(() => {
              setPlayingVideoIds((prev: Record<string, boolean>) => ({ ...prev, [videoId]: true }));
            }).catch(() => {
              setPlayingVideoIds((prev: Record<string, boolean>) => ({ ...prev, [videoId]: false }));
            });
          } else {
            videoEl.pause();
            setPlayingVideoIds((prev: Record<string, boolean>) => ({ ...prev, [videoId]: false }));
          }
        });
      },
      { threshold: [0.5] }
    );

    Object.values(videoRefs.current).forEach((v) => {
      if (v) observer.observe(v);
    });

    return () => {
      observer.disconnect();
    };
  }, [entry.mediaItems]);

  const handlePhotoTap = (media: ShowcaseMediaItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setSaveActionModalUrl(media.url);
  };

  const copyImageUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedLinkId(url);
    setTimeout(() => setCopiedLinkId(null), 2000);
  };

  const sameBrandEntries = allShowcaseEntries.filter(
    (e) => e.brand.toLowerCase() === entry.brand.toLowerCase() && e.id !== entry.id
  );

  return (
    <div className={`min-w-full min-h-screen ${theme.bgGradient} ${theme.textColor} font-sans pb-24`}>
      <div className="sticky top-0 z-40 backdrop-blur-xl bg-black/60 border-b border-white/10 px-4 py-3 flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs transition"
          aria-label="Back"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="text-center">
          <div className="text-[9px] font-mono uppercase tracking-widest text-slate-400">
            {entry.brandName} Showcase
          </div>
          <h1 className="text-xs font-black tracking-tight text-white line-clamp-1">
            {entry.modelName}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {matchingProduct && (
            <button
              onClick={() => onOrderNow(matchingProduct)}
              className={`px-3 py-1.5 rounded-xl ${theme.buttonGradient} text-xs font-bold flex items-center gap-1 transition`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Order Now</span>
            </button>
          )}
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-6 space-y-8">
        <div className="text-center space-y-3 py-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs font-bold text-white uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            {theme.displayName}
          </div>
          <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
            {entry.modelName}
          </h2>
          <p className="text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
            Immersive photography, high-definition videos, and official technical specifications curated for the {entry.brandName} ecosystem.
          </p>

          {sameBrandEntries.length > 0 && (
            <div className="pt-4">
              <div className="text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider flex items-center justify-center gap-1">
                <Layers className="w-3.5 h-3.5" />
                More {entry.brandName} Models
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {sameBrandEntries.map((other) => (
                  <button
                    key={other.id}
                    onClick={() => onSelectOtherShowcase(other)}
                    className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-medium text-white transition flex items-center gap-1.5"
                  >
                    <img src={other.thumbnailUrl} alt={other.modelName} className="w-4 h-4 rounded object-cover" />
                    <span>{other.modelName}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-12">
          {entry.mediaItems
            .sort((a: ShowcaseMediaItem, b: ShowcaseMediaItem) => a.order - b.order)
            .map((media: ShowcaseMediaItem) => {
              if (media.type === 'photo') {
                return (
                  <div key={media.id} className="space-y-2.5">
                    <div
                      onClick={(e: React.MouseEvent) => handlePhotoTap(media, e)}
                      className="relative w-full overflow-hidden rounded-2xl bg-black/40 cursor-pointer group"
                    >
                      <img
                        src={media.url}
                        alt={media.description || entry.modelName}
                        className="w-full h-auto object-contain max-h-[700px] mx-auto group-hover:scale-[1.01] transition-transform duration-500"
                        loading="lazy"
                      />
                      <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-lg text-[10px] text-white font-mono flex items-center gap-1">
                        <Download className="w-3 h-3" />
                        <span>Tap to Save Image / Link</span>
                      </div>
                    </div>

                    {media.description && (
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed px-1 font-sans">
                        {media.description}
                      </p>
                    )}
                  </div>
                );
              }

              const sizeClass =
                media.videoSize === 'compact'
                  ? 'max-w-md mx-auto aspect-video'
                  : media.videoSize === 'immersive'
                  ? 'w-full aspect-[21/9]'
                  : 'w-full aspect-video';

              return (
                <div key={media.id} className="space-y-2.5">
                  <div
                    className={`relative overflow-hidden rounded-2xl bg-black/80 cursor-pointer group ${sizeClass}`}
                    onClick={() => setActiveMiniVideo(media)}
                  >
                    <video
                      ref={(el: HTMLVideoElement | null) => {
                        videoRefs.current[media.id] = el;
                      }}
                      data-video-id={media.id}
                      src={media.url}
                      muted
                      loop
                      playsInline
                      preload="none"
                      className="w-full h-full object-cover"
                    />

                    <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="p-3 rounded-full bg-black/70 backdrop-blur-md text-white shadow-xl">
                        <Play className="w-6 h-6 fill-white" />
                      </div>
                    </div>

                    <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-black/60 backdrop-blur-md text-[10px] text-white font-mono uppercase tracking-wider flex items-center gap-1.5">
                      <Play className="w-3 h-3 text-red-400 fill-red-400" />
                      <span>Tap for Mini-Player</span>
                    </div>
                  </div>

                  {media.description && (
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed px-1 font-sans">
                      {media.description}
                    </p>
                  )}
                </div>
              );
            })}
        </div>

        {matchingProduct && (
          <div className="pt-8 border-t border-white/10 text-center space-y-4">
            <h3 className="text-lg font-black text-white">Ready to own the {entry.modelName}?</h3>
            <button
              onClick={() => onOrderNow(matchingProduct)}
              className={`px-8 py-3.5 rounded-2xl ${theme.buttonGradient} text-sm font-bold flex items-center justify-center gap-2 mx-auto transition shadow-2xl`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Proceed to Checkout ({matchingProduct.name})</span>
            </button>
          </div>
        )}
      </div>

      {saveActionModalUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setSaveActionModalUrl(null)}
        >
          <div
            className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl"
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white">Photo Actions</h3>
              <button
                onClick={() => setSaveActionModalUrl(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <a
                href={saveActionModalUrl}
                target="_blank"
                rel="noopener noreferrer"
                download
                className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition"
              >
                <Download className="w-4 h-4" />
                <span>Save Image / Download</span>
              </a>

              <button
                onClick={() => copyImageUrl(saveActionModalUrl)}
                className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-2 transition"
              >
                {copiedLinkId === saveActionModalUrl ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span className="text-emerald-400">Image Link Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy Image Link</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {activeMiniVideo && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-slate-950 border border-slate-800 rounded-3xl overflow-hidden max-w-xl w-full shadow-2xl space-y-4 p-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <Play className="w-3.5 h-3.5 text-red-400 fill-red-400" />
                <span>Mini-Video Player ({activeMiniVideo.videoSize || 'standard'})</span>
              </div>
              <button
                onClick={() => setActiveMiniVideo(null)}
                className="p-1.5 rounded-lg bg-slate-900 text-slate-300 hover:text-white"
                aria-label="Close mini player"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black">
              <video
                src={activeMiniVideo.url}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain"
              />
            </div>

            {activeMiniVideo.description && (
              <p className="text-xs text-slate-300 px-1 leading-relaxed">
                {activeMiniVideo.description}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
