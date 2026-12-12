import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  GripHorizontal,
  Image as ImageIcon,
  Maximize2,
  MessageCircle,
  Pause,
  PictureInPicture2,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  MiniGalleryPhotoItem,
  MiniPlayerSize,
  WebCarouselPage,
  WebPageSection,
  WebPhotoGallerySection,
  WebVideoSection,
  WebVideoTextSection,
} from '../types/webCarousel';
import {
  clampMiniPlayerPosition,
  resolveActiveBrandBannerSlides,
  sanitizeWebLinkUrl,
  sanitizeWebMediaUrl,
} from '../utils/webCarousel';
import { openDirectWhatsAppChat } from '../utils/whatsappOrder';

interface WebCarouselPageViewProps {
  page: WebCarouselPage;
  isPreviewMode?: boolean;
  onBack: () => void;
  onNavigateToCatalog?: () => void;
}

interface MiniGalleryCardProps {
  title: string;
  description?: string;
  images: MiniGalleryPhotoItem[];
  backgroundColor?: string;
  textColor?: string;
  onCopySuccess: (msg: string) => void;
}

function CompactMiniPhotoGallery({
  title,
  description,
  images,
  backgroundColor = '#FFFFFF',
  textColor = '#0F172A',
  onCopySuccess,
}: MiniGalleryCardProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    setSelectedIndex((prev) => (prev < images.length ? prev : 0));
  }, [images.length]);

  if (images.length === 0) return null;
  const activePhoto = images[selectedIndex] || images[0];
  const safeUrl = sanitizeWebMediaUrl(activePhoto.url);

  const handleCopyLink = async () => {
    if (!safeUrl) return;
    try {
      await navigator.clipboard.writeText(safeUrl);
      setCopiedId(activePhoto.id);
      onCopySuccess('Image link copied');
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      onCopySuccess('Unable to copy link automatically');
    }
  };

  const handleSaveImage = async () => {
    if (!safeUrl || isDownloading) return;
    setIsDownloading(true);
    try {
      const response = await fetch(safeUrl);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      const cleanName = (activePhoto.title || 'king-shop-image')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      a.download = `${cleanName || 'king-shop-image'}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
      onCopySuccess('Image download started');
    } catch {
      // Fallback anchor download when CORS restricts direct blob fetch
      const a = document.createElement('a');
      a.href = safeUrl;
      a.download = 'king-shop-image.jpg';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
      onCopySuccess('Opened image save target');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div style={{ backgroundColor, color: textColor }} className="w-full py-6 sm:py-9">
      <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#1D4ED8] mb-1">
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Photo Gallery</span>
            </div>
            {title && <h3 className="text-lg sm:text-2xl font-extrabold tracking-tight">{title}</h3>}
            {description && <p className="text-xs sm:text-sm opacity-75 mt-0.5">{description}</p>}
          </div>
          <span className="text-xs font-bold opacity-70 tabular-nums shrink-0">
            {selectedIndex + 1} / {images.length}
          </span>
        </div>

        {/* Main Preview Image (updates cleanly in place — NO forced fullscreen lightbox) */}
        <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] overflow-hidden bg-slate-950/5 flex items-center justify-center">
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

        {/* Active Photo Caption + Save Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="min-w-0">
            {activePhoto.title && (
              <div className="text-xs sm:text-sm font-extrabold truncate">{activePhoto.title}</div>
            )}
            {activePhoto.description && (
              <p className="text-[11px] sm:text-xs opacity-75 leading-relaxed mt-0.5">
                {activePhoto.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isDownloading || !safeUrl}
              onClick={() => void handleSaveImage()}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isDownloading ? 'Saving...' : 'Save Image'}</span>
            </button>

            <button
              type="button"
              disabled={!safeUrl}
              onClick={() => void handleCopyLink()}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              {copiedId === activePhoto.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Save Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Compact Thumbnail Switcher Strip */}
        {images.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {images.map((img, idx) => {
              const thumbUrl = sanitizeWebMediaUrl(img.url);
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={img.id}
                  type="button"
                  aria-label={`Show ${img.title || `photo ${idx + 1}`}`}
                  onClick={() => setSelectedIndex(idx)}
                  className={`relative w-16 h-16 sm:w-20 sm:h-16 rounded-lg overflow-hidden border-2 shrink-0 transition cursor-pointer bg-slate-100 ${
                    isSelected
                      ? 'border-[#1D4ED8] ring-2 ring-blue-200 scale-[1.02]'
                      : 'border-transparent opacity-75 hover:opacity-100'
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
        )}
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
  onBack,
  onNavigateToCatalog,
}: WebCarouselPageViewProps) {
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

  const coverHeightClass =
    cover.bannerHeight === 'compact'
      ? 'min-h-[260px] sm:min-h-[320px]'
      : cover.bannerHeight === 'tall'
      ? 'min-h-[420px] sm:min-h-[540px]'
      : cover.bannerHeight === 'hero'
      ? 'min-h-[500px] sm:min-h-[640px]'
      : 'min-h-[340px] sm:min-h-[430px]';

  const objectPositionClass =
    cover.imagePosition === 'top'
      ? 'object-top'
      : cover.imagePosition === 'bottom'
      ? 'object-bottom'
      : cover.imagePosition === 'left'
      ? 'object-left'
      : cover.imagePosition === 'right'
      ? 'object-right'
      : 'object-center';

  const textAlignClass =
    cover.textAlign === 'center'
      ? 'items-center text-center mx-auto'
      : cover.textAlign === 'right'
      ? 'items-end text-right ml-auto'
      : 'items-start text-left mr-auto';

  const textPlacementClass =
    cover.textPlacement === 'top'
      ? 'justify-start pt-16 sm:pt-20 pb-8'
      : cover.textPlacement === 'center'
      ? 'justify-center py-12'
      : 'justify-end pt-16 pb-8 sm:pb-12';

  const activeMiniDescriptor = activeVideoId ? videoDescriptorById.get(activeVideoId) || null : null;
  const miniDims = MINI_PLAYER_DIMENSIONS[miniSize];

  return (
    <div
      style={{ backgroundColor: page.pageBackgroundColor || '#FFFFFF' }}
      className="min-h-screen w-full text-slate-900 pb-24"
    >
      {isPreviewMode && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center justify-between gap-3 text-xs font-extrabold text-amber-900">
          <span>
            Super Admin Pre-Publish Preview Mode — Inspect mobile &amp; desktop layout before publishing live.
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

      {/* PHASE 4: FIXED TOP BRAND COVER / HERO BANNER (Scrolls naturally with page, NOT sticky) */}
      <section
        aria-label="Brand Cover Hero Banner"
        style={{
          backgroundColor: cover.backgroundColor || '#0F172A',
          color: cover.textColor || '#FFFFFF',
        }}
        className={`relative w-full overflow-hidden flex flex-col ${coverHeightClass} ${textPlacementClass}`}
      >
        {bannerSlides.map((slide, idx) => {
          const isCurrent = idx === activeBannerIdx;
          const slidePosClass =
            slide.objectPosition === 'top'
              ? 'object-top'
              : slide.objectPosition === 'bottom'
              ? 'object-bottom'
              : slide.objectPosition === 'left'
              ? 'object-left'
              : slide.objectPosition === 'right'
              ? 'object-right'
              : objectPositionClass;
          const transitionClass =
            bannerSlides.length > 1 && !prefersReducedMotion
              ? 'transition-opacity duration-700 ease-in-out'
              : '';
          return (
            <img
              key={slide.id}
              src={slide.imageUrl}
              alt={slide.alt}
              aria-hidden={!isCurrent}
              data-brand-banner-slide="true"
              data-active={isCurrent ? 'true' : 'false'}
              className={`absolute inset-0 w-full h-full ${
                cover.imageFit === 'contain' ? 'object-contain' : 'object-cover'
              } ${slidePosClass} ${transitionClass} ${
                isCurrent ? 'opacity-100 z-[1]' : 'opacity-0 z-0 pointer-events-none'
              }`}
            />
          );
        })}

        {/* Overlay Scrim */}
        <div
          aria-hidden="true"
          style={{
            backgroundColor: cover.overlayColor || '#0F172A',
            opacity: cover.overlayOpacity ?? 0.45,
          }}
          className="absolute inset-0 z-[2]"
        />

        {/* Hero Foreground Content */}
        <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-8">
          <div className={`max-w-2xl flex flex-col space-y-3 ${textAlignClass}`}>
            {cover.showCompanyName && cover.companyName && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/15 backdrop-blur-md border border-white/20 text-[11px] font-extrabold uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>{cover.companyName}</span>
              </span>
            )}

            {cover.showHeading && cover.heading && (
              <h1 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight leading-[1.08]">
                {cover.heading}
              </h1>
            )}

            {cover.showSubtitle && cover.subtitle && (
              <p className="text-xs sm:text-base opacity-90 leading-relaxed max-w-xl">
                {cover.subtitle}
              </p>
            )}

            {cover.ctaText && cover.ctaActionType !== 'none' && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => handleCtaAction(cover.ctaActionType, cover.ctaDestination)}
                  className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-extrabold shadow-lg shadow-blue-900/25 inline-flex items-center gap-2 transition cursor-pointer"
                >
                  <span>{cover.ctaText}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* PHASE 5: DYNAMIC CUSTOM SECTIONS IN ADMIN ORDER (Continuous Web-Style Page Flow) */}
      <div ref={sectionsContainerRef} className="w-full">
        {visibleSections.map((section: WebPageSection) => {
          const secBg = section.backgroundColor || '#FFFFFF';
          const secText = section.textColor || '#0F172A';

          if (section.type === 'heading_description') {
            const alignClass =
              section.align === 'left'
                ? 'text-left'
                : section.align === 'right'
                ? 'text-right ml-auto'
                : 'text-center mx-auto';
            return (
              <section
                key={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: secBg, color: secText }}
                className="w-full py-6 sm:py-9"
              >
                <div className="w-full max-w-5xl mx-auto px-4 sm:px-8">
                  <div className={`max-w-3xl space-y-2.5 ${alignClass}`}>
                    {section.eyebrow && (
                      <div className="text-[11px] font-extrabold uppercase tracking-widest text-[#1D4ED8]">
                        {section.eyebrow}
                      </div>
                    )}
                    {section.heading && (
                      <h2 className="text-xl sm:text-3xl font-black tracking-tight leading-tight">
                        {section.heading}
                      </h2>
                    )}
                    {section.description && (
                      <p className="text-sm sm:text-base opacity-80 leading-relaxed whitespace-pre-line">
                        {section.description}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            );
          }

          if (section.type === 'image') {
            const safeImg = sanitizeWebMediaUrl(section.imageUrl);
            const aspectCls =
              section.aspectRatio === 'square'
                ? 'aspect-square max-w-xl mx-auto overflow-hidden'
                : section.aspectRatio === 'portrait'
                ? 'aspect-[3/4] max-w-md mx-auto overflow-hidden'
                : section.aspectRatio === 'wide'
                ? 'aspect-[16/9] w-full overflow-hidden'
                : 'w-full';
            const imgElement = safeImg ? (
              <div className={aspectCls}>
                <img
                  src={safeImg}
                  alt={section.alt || section.caption || 'Showcase visual'}
                  loading="lazy"
                  className={
                    section.aspectRatio === 'auto'
                      ? 'w-full h-auto block'
                      : 'w-full h-full object-cover block'
                  }
                />
              </div>
            ) : null;

            return (
              <section
                key={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: secBg, color: secText }}
                className={`w-full ${section.fullWidth ? 'py-2 sm:py-4' : 'py-5 sm:py-8'}`}
              >
                {section.fullWidth ? (
                  <>
                    {imgElement}
                    {section.caption && (
                      <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 pt-2.5">
                        <p className="text-xs sm:text-sm opacity-80 leading-relaxed">
                          {section.caption}
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 space-y-2.5">
                    {imgElement}
                    {section.caption && (
                      <p className="text-xs sm:text-sm opacity-80 leading-relaxed">
                        {section.caption}
                      </p>
                    )}
                  </div>
                )}
              </section>
            );
          }

          if (section.type === 'full_image_screen') {
            const safeImg = sanitizeWebMediaUrl(section.imageUrl);
            if (!safeImg) return null;
            const posClass =
              section.objectPosition === 'top'
                ? 'object-top'
                : section.objectPosition === 'bottom'
                ? 'object-bottom'
                : section.objectPosition === 'left'
                ? 'object-left'
                : section.objectPosition === 'right'
                ? 'object-right'
                : 'object-center';
            const fitClass = section.objectFit === 'contain' ? 'object-contain' : 'object-cover';

            return (
              <section
                key={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
                data-full-image-screen="true"
                aria-label={section.alt || 'Full screen showcase visual'}
                className="w-full p-0 m-0 overflow-hidden bg-slate-950"
              >
                <img
                  src={safeImg}
                  alt={section.alt || 'Full screen showcase visual'}
                  loading="lazy"
                  className={`block w-full h-[100svh] min-h-[480px] ${fitClass} ${posClass}`}
                />
              </section>
            );
          }

          if (section.type === 'image_text') {
            const safeImg = sanitizeWebMediaUrl(section.imageUrl);
            const safeCta = sanitizeWebLinkUrl(section.ctaUrl);
            return (
              <section
                key={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: secBg, color: secText }}
                className="w-full py-6 sm:py-10"
              >
                <div className="w-full max-w-5xl mx-auto px-4 sm:px-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-10 items-center">
                    <div className={section.layout === 'image_right' ? 'md:order-2' : ''}>
                      {safeImg && (
                        <div className="aspect-[4/3] w-full overflow-hidden">
                          <img
                            src={safeImg}
                            alt={section.heading || 'Featured image'}
                            loading="lazy"
                            className="w-full h-full object-cover block"
                          />
                        </div>
                      )}
                    </div>
                    <div className="space-y-3">
                      {section.heading && (
                        <h3 className="text-xl sm:text-2xl font-black tracking-tight leading-snug">
                          {section.heading}
                        </h3>
                      )}
                      {section.body && (
                        <p className="text-sm sm:text-base opacity-80 leading-relaxed whitespace-pre-line">
                          {section.body}
                        </p>
                      )}
                      {section.ctaText && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              safeCta
                                ? handleCtaAction('external_url', safeCta)
                                : handleCtaAction('open_catalog', '')
                            }
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <span>{section.ctaText}</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          if (section.type === 'video' || section.type === 'video_text') {
            const safeVideo = sanitizeWebMediaUrl(section.videoUrl);
            const safePoster = sanitizeWebMediaUrl(section.posterUrl);
            const isLoaded = Boolean(loadedVideoIds[section.id]);
            const aspectCls =
              section.aspectMode === 'compact'
                ? 'max-w-lg mx-auto aspect-video'
                : section.aspectMode === 'immersive'
                ? 'w-full aspect-[21/9]'
                : 'w-full aspect-video';

            const renderVideoBox = () => (
              <div
                data-video-section-id={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
                className={`relative overflow-hidden bg-black ${
                  section.type === 'video' ? aspectCls : 'w-full aspect-video'
                }`}
              >
                {safeVideo ? (
                  <video
                    ref={(el) => {
                      inlineVideoRefs.current[section.id] = el;
                    }}
                    src={isLoaded ? safeVideo : undefined}
                    poster={safePoster || undefined}
                    controls
                    muted={isMuted}
                    loop
                    playsInline
                    preload="metadata"
                    onPlay={() => handleInlineVideoPlay(section.id)}
                    onPause={() => handleInlineVideoPause(section.id)}
                    className="block w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                    Video not uploaded yet
                  </div>
                )}

                {safeVideo && page.miniPlayer?.enabled !== false && (
                  <button
                    type="button"
                    onClick={() => handlePopOutMiniPlayer(section.id)}
                    className="absolute top-3 right-3 px-2.5 py-1.5 rounded-lg bg-slate-950/80 hover:bg-slate-900 text-white text-[11px] font-bold flex items-center gap-1.5 backdrop-blur-md border border-white/15 cursor-pointer"
                  >
                    <PictureInPicture2 className="w-3.5 h-3.5 text-sky-400" />
                    <span>Mini-Player</span>
                  </button>
                )}
              </div>
            );

            if (section.type === 'video') {
              const isImmersive = section.aspectMode === 'immersive';
              return (
                <section
                  key={section.id}
                  style={{ backgroundColor: secBg, color: secText }}
                  className="w-full py-5 sm:py-8 space-y-3"
                >
                  {section.title && (
                    <div className="w-full max-w-5xl mx-auto px-4 sm:px-8">
                      <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">
                        {section.title}
                      </h3>
                    </div>
                  )}
                  {isImmersive ? (
                    renderVideoBox()
                  ) : (
                    <div className="w-full max-w-5xl mx-auto px-4 sm:px-8">
                      {renderVideoBox()}
                    </div>
                  )}
                  {section.caption && (
                    <div className="w-full max-w-5xl mx-auto px-4 sm:px-8">
                      <p className="text-xs sm:text-sm opacity-75 leading-relaxed">
                        {section.caption}
                      </p>
                    </div>
                  )}
                </section>
              );
            }

            const vText = section as WebVideoTextSection;
            return (
              <section
                key={section.id}
                style={{ backgroundColor: secBg, color: secText }}
                className="w-full py-6 sm:py-10"
              >
                <div className="w-full max-w-5xl mx-auto px-4 sm:px-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-10 items-center">
                    <div className={vText.layout === 'video_right' ? 'md:order-2' : ''}>
                      {renderVideoBox()}
                    </div>
                    <div className="space-y-3">
                      {vText.heading && (
                        <h3 className="text-xl sm:text-2xl font-black tracking-tight leading-snug">
                          {vText.heading}
                        </h3>
                      )}
                      {vText.body && (
                        <p className="text-sm sm:text-base opacity-80 leading-relaxed whitespace-pre-line">
                          {vText.body}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          if (section.type === 'promo_banner') {
            const safeImg = sanitizeWebMediaUrl(section.imageUrl);
            return (
              <section
                key={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: secBg, color: secText }}
                className="relative w-full overflow-hidden py-10 sm:py-14"
              >
                {safeImg && (
                  <img
                    src={safeImg}
                    alt={section.heading}
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover opacity-20"
                  />
                )}
                <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
                  <div className="space-y-2 max-w-2xl">
                    {section.eyebrow && (
                      <span
                        style={{ color: section.accentColor || '#FACC15' }}
                        className="text-[11px] font-extrabold uppercase tracking-widest block"
                      >
                        {section.eyebrow}
                      </span>
                    )}
                    {section.heading && (
                      <h3 className="text-xl sm:text-3xl font-black tracking-tight leading-tight">
                        {section.heading}
                      </h3>
                    )}
                    {section.body && (
                      <p className="text-sm sm:text-base opacity-90 leading-relaxed">
                        {section.body}
                      </p>
                    )}
                  </div>

                  {section.ctaText && section.ctaActionType !== 'none' && (
                    <button
                      type="button"
                      onClick={() =>
                        handleCtaAction(section.ctaActionType, section.ctaDestination)
                      }
                      className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-white text-[#1D4ED8] hover:bg-blue-50 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition shrink-0 cursor-pointer"
                    >
                      {section.ctaActionType === 'whatsapp' && (
                        <MessageCircle className="w-4 h-4 text-emerald-600" />
                      )}
                      <span>{section.ctaText}</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </section>
            );
          }

          if (section.type === 'horizontal_carousel') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: secBg, color: secText }}
                className="w-full py-6 sm:py-9"
              >
                <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 space-y-4">
                  <div>
                    {section.title && (
                      <h3 className="text-lg sm:text-xl font-extrabold tracking-tight">
                        {section.title}
                      </h3>
                    )}
                    {section.subtitle && (
                      <p className="text-xs sm:text-sm opacity-75 mt-0.5">{section.subtitle}</p>
                    )}
                  </div>

                  {section.items.length > 0 ? (
                    <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 scrollbar-none">
                      {section.items.map((card) => {
                        const cardImg = sanitizeWebMediaUrl(card.imageUrl);
                        const cardLink = sanitizeWebLinkUrl(card.ctaUrl);
                        const cardClassName =
                          'group relative shrink-0 w-[230px] sm:w-[260px] aspect-[4/3] snap-start rounded-2xl border border-slate-200 bg-slate-100 overflow-hidden shadow-sm block';
                        const cardContent = (
                          <>
                            {cardImg && (
                              <img
                                src={cardImg}
                                alt={card.title || section.title || 'Featured Edition'}
                                loading="lazy"
                                className="block w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                            )}
                            {card.badge && (
                              <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-white/95 text-[#1D4ED8] text-[10px] font-extrabold shadow-sm">
                                {card.badge}
                              </span>
                            )}
                          </>
                        );

                        return cardLink ? (
                          <a
                            key={card.id}
                            href={cardLink}
                            target={cardLink.startsWith('http') ? '_blank' : '_self'}
                            rel="noopener noreferrer"
                            aria-label={card.title || section.title || 'Open featured link'}
                            data-horizontal-carousel-card="true"
                            className={cardClassName}
                          >
                            {cardContent}
                          </a>
                        ) : (
                          <div
                            key={card.id}
                            role="img"
                            aria-label={card.title || section.title || 'Featured Edition'}
                            data-horizontal-carousel-card="true"
                            className={cardClassName}
                          >
                            {cardContent}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs opacity-60">No carousel cards configured yet.</p>
                  )}
                </div>
              </section>
            );
          }

          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section
                key={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
              >
                <CompactMiniPhotoGallery
                  title={gSec.title}
                  description={gSec.description}
                  images={gSec.images}
                  backgroundColor={secBg}
                  textColor={secText}
                  onCopySuccess={showToast}
                />
              </section>
            );
          }

          if (section.type === 'custom_content') {
            const bgImg = sanitizeWebMediaUrl(section.backgroundImageUrl);
            const padCls =
              section.padding === 'compact'
                ? 'py-5 sm:py-7'
                : section.padding === 'spacious'
                ? 'py-10 sm:py-16'
                : 'py-7 sm:py-11';
            const ctaLink = sanitizeWebLinkUrl(section.ctaUrl);
            return (
              <section
                key={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: secBg, color: secText }}
                className={`relative w-full overflow-hidden ${padCls}`}
              >
                {bgImg && (
                  <img
                    src={bgImg}
                    alt={section.heading || 'Custom section backdrop'}
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover opacity-15"
                  />
                )}
                <div className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-8">
                  <div className="max-w-3xl space-y-2.5">
                    {section.eyebrow && (
                      <div
                        style={{ color: section.accentColor || '#1D4ED8' }}
                        className="text-[11px] font-extrabold uppercase tracking-widest"
                      >
                        {section.eyebrow}
                      </div>
                    )}
                    {section.heading && (
                      <h3 className="text-xl sm:text-2xl font-black tracking-tight">
                        {section.heading}
                      </h3>
                    )}
                    {section.body && (
                      <p className="text-sm sm:text-base opacity-85 leading-relaxed whitespace-pre-line">
                        {section.body}
                      </p>
                    )}
                    {section.ctaText && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() =>
                            ctaLink
                              ? handleCtaAction('external_url', ctaLink)
                              : handleCtaAction('open_catalog', '')
                          }
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <span>{section.ctaText}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }

          return null;
        })}

        {/* PHASE 7: PAGE-LEVEL COMPACT MINI PHOTO GALLERY (when enabled with photos) */}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery
            title={page.miniGallery.title}
            description={page.miniGallery.description}
            images={page.miniGallery.images}
            backgroundColor={page.pageBackgroundColor || '#FFFFFF'}
            onCopySuccess={showToast}
          />
        )}
      </div>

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
