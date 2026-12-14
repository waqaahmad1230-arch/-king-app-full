import React from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  ChevronRight,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  PictureInPicture2,
  Play,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import type {
  MiniGalleryPhotoItem,
  WebCarouselPage,
  WebPageDesignStyleId,
  WebPageSection,
  WebPhotoGallerySection,
  WebVideoTextSection,
} from '../types/webCarousel';
import {
  executeShowcaseOrderNavigation,
  resolveShowcaseOrderDestination,
  sanitizeWebLinkUrl,
  sanitizeWebMediaUrl,
  sanitizeWebPageSocialLinks,
} from '../utils/webCarousel';
import type { WebPageDesignTheme } from '../utils/webDesignStyles';

export interface ActiveBrandBannerSlide {
  id: string;
  imageUrl: string;
  alt: string;
  objectPosition: 'center' | 'top' | 'bottom' | 'left' | 'right';
}

export interface WebPageLayoutRenderProps {
  page: WebCarouselPage;
  theme: WebPageDesignTheme;
  bannerSlides: ActiveBrandBannerSlide[];
  activeBannerIdx: number;
  prefersReducedMotion: boolean;
  visibleSections: WebPageSection[];
  loadedVideoIds: Record<string, boolean>;
  isMuted: boolean;
  sectionsContainerRef: React.MutableRefObject<HTMLDivElement | null>;
  sectionRefs: React.MutableRefObject<Record<string, HTMLElement | null>>;
  inlineVideoRefs: React.MutableRefObject<Record<string, HTMLVideoElement | null>>;
  onBack: () => void;
  onNavigateToCatalog?: () => void;
  onBuyNow?: (page: WebCarouselPage) => void;
  onMoreModels?: (page: WebCarouselPage) => void;
  onShowToast: (msg: string) => void;
  onCtaAction: (actionType: string, destination: string) => void;
  onInlineVideoPlay: (sectionId: string) => void;
  onInlineVideoPause: (sectionId: string) => void;
  onPopOutMiniPlayer: (sectionId: string) => void;
  CompactMiniPhotoGallery: React.ComponentType<{
    title: string;
    description?: string;
    images: MiniGalleryPhotoItem[];
    backgroundColor?: string;
    textColor?: string;
    theme?: WebPageDesignTheme;
  }>;
}

function getObjectPosClass(pos?: string): string {
  if (pos === 'top') return 'object-top';
  if (pos === 'bottom') return 'object-bottom';
  if (pos === 'left') return 'object-left';
  if (pos === 'right') return 'object-right';
  return 'object-center';
}

function BrandCoverSlideshowLayers({
  props,
  extraImgClass = '',
}: {
  props: WebPageLayoutRenderProps;
  extraImgClass?: string;
}) {
  const { page, bannerSlides, activeBannerIdx, prefersReducedMotion } = props;
  const cover = page.brandCover;
  const fallbackPosClass = getObjectPosClass(cover.imagePosition);

  return (
    <>
      {bannerSlides.map((slide, idx) => {
        const isCurrent = idx === activeBannerIdx;
        const slidePosClass = slide.objectPosition
          ? getObjectPosClass(slide.objectPosition)
          : fallbackPosClass;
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
            } ${extraImgClass}`}
          />
        );
      })}
    </>
  );
}

export function BuyNowAndMoreModelsButtons({
  props,
  centered = false,
  stacked = false,
  className = '',
}: {
  props: WebPageLayoutRenderProps;
  centered?: boolean;
  stacked?: boolean;
  className?: string;
}) {
  const { page, theme, onBuyNow, onMoreModels, onNavigateToCatalog, onShowToast } = props;
  const isThemed = theme.isCustomThemed;

  const orderDest = resolveShowcaseOrderDestination(page);

  const handleBuy = () => {
    if (onBuyNow) {
      onBuyNow(page);
      return;
    }
    executeShowcaseOrderNavigation(orderDest, {
      page,
      onBuyNow,
      showToast: onShowToast,
    });
  };

  const handleModels = () => {
    if (onMoreModels) {
      onMoreModels(page);
      return;
    }
    if (onNavigateToCatalog) {
      onNavigateToCatalog();
      return;
    }
    onShowToast('Preview mode: MORE MODELS opens this brand in KING SHOP catalog.');
  };

  return (
    <div
      data-showcase-top-actions="true"
      className={`${
        stacked
          ? 'flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8'
          : centered
          ? 'flex items-center justify-center gap-6 sm:gap-10'
          : 'flex items-center justify-start gap-6 sm:gap-10'
      } ${className}`}
    >
      <button
        type="button"
        onClick={handleBuy}
        data-order-destination={orderDest.url || orderDest.productId || ''}
        className="min-h-[44px] px-3 sm:px-4 py-2 bg-transparent text-white text-xs sm:text-sm font-bold tracking-widest uppercase inline-flex items-center justify-center gap-2 transition hover:opacity-80 active:scale-[0.98] cursor-pointer whitespace-nowrap drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)] border-0 shadow-none outline-none"
      >
        <ShoppingBag className="w-4 h-4 shrink-0 text-white" />
        <span>BUY NOW</span>
      </button>

      <button
        type="button"
        onClick={handleModels}
        className="min-h-[44px] px-3 sm:px-4 py-2 bg-transparent text-white text-xs sm:text-sm font-bold tracking-widest uppercase inline-flex items-center justify-center gap-2 transition hover:opacity-80 active:scale-[0.98] cursor-pointer whitespace-nowrap drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)] border-0 shadow-none outline-none"
      >
        <Layers className="w-4 h-4 shrink-0 text-white" />
        <span>MORE MODELS</span>
      </button>
    </div>
  );
}

function HeroCoverCtaButton({ props, darkInvert = false }: { props: WebPageLayoutRenderProps; darkInvert?: boolean }) {
  const { page, theme, onCtaAction } = props;
  const cover = page.brandCover;
  if (!cover.ctaText || cover.ctaActionType === 'none') return null;

  return (
    <button
      type="button"
      onClick={() => onCtaAction(cover.ctaActionType, cover.ctaDestination)}
      style={
        theme.isCustomThemed
          ? {
              backgroundColor: darkInvert ? '#FFFFFF' : theme.accentColor,
              color: darkInvert ? '#09090B' : theme.accentTextOnAccent,
              borderRadius: theme.buttonRadiusPx,
            }
          : undefined
      }
      className={
        theme.isCustomThemed
          ? 'min-h-[42px] px-5 py-2.5 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition hover:opacity-90 cursor-pointer whitespace-nowrap'
          : 'min-h-[44px] px-5 py-2.5 rounded-2xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs sm:text-sm font-extrabold shadow-lg shadow-blue-900/25 inline-flex items-center gap-2 transition cursor-pointer whitespace-nowrap'
      }
    >
      <span>{cover.ctaText}</span>
      <ArrowUpRight className="w-4 h-4" />
    </button>
  );
}

function SectionCtaControl({
  href,
  label,
  style,
  className,
  onCatalogFallback,
}: {
  href?: string;
  label: string;
  style?: React.CSSProperties;
  className: string;
  onCatalogFallback: () => void;
}) {
  if (href) {
    return (
      <a
        href={href}
        target={href.startsWith('http') ? '_blank' : '_self'}
        rel="noopener noreferrer"
        style={style}
        className={className}
      >
        <span>{label}</span>
        <ArrowUpRight className="w-3.5 h-3.5" />
      </a>
    );
  }
  return (
    <button type="button" onClick={onCatalogFallback} style={style} className={className}>
      <span>{label}</span>
      <ArrowUpRight className="w-3.5 h-3.5" />
    </button>
  );
}

function SocialMediaFooterBar({
  page,
  surface = 'dark',
  align = 'left',
  theme,
}: {
  page: WebCarouselPage;
  surface?: 'dark' | 'light';
  align?: 'left' | 'center';
  theme?: WebPageDesignTheme;
}) {
  const links = sanitizeWebPageSocialLinks(page.socialLinks);
  const items: Array<{
    key: 'facebook' | 'instagram' | 'youtube' | 'tiktok';
    label: string;
    href: string;
  }> = [];

  if (links.facebook) items.push({ key: 'facebook', label: 'Facebook', href: links.facebook });
  if (links.instagram) items.push({ key: 'instagram', label: 'Instagram', href: links.instagram });
  if (links.youtube) items.push({ key: 'youtube', label: 'YouTube', href: links.youtube });
  if (links.tiktok) items.push({ key: 'tiktok', label: 'TikTok', href: links.tiktok });

  if (items.length === 0) return null;

  const isDark = surface === 'dark';
  const radius = theme?.isCustomThemed ? theme.buttonRadiusPx : '10px';

  return (
    <div
      data-social-footer-bar="true"
      className={`flex flex-wrap items-center gap-2 ${
        align === 'center' ? 'justify-center' : 'justify-start'
      }`}
    >
      {items.map((item) => (
        <a
          key={item.key}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Follow on ${item.label}`}
          title={item.label}
          data-social-icon={item.key}
          style={{ borderRadius: radius }}
          className={`inline-flex items-center justify-center w-9 h-9 border transition cursor-pointer ${
            isDark
              ? 'border-white/20 bg-white/10 text-white hover:bg-white hover:text-slate-950'
              : 'border-slate-300 bg-white text-slate-800 hover:border-slate-900 hover:bg-slate-900 hover:text-white'
          }`}
        >
          {item.key === 'facebook' && (
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
              <path d="M14.5 3h-2.5a4.5 4.5 0 0 0-4.5 4.5v2.5H5v4h2.5v7h4v-7H14l.7-4h-3.2V7.8c0-.7.4-1.3 1.3-1.3h1.7V3z" />
            </svg>
          )}
          {item.key === 'instagram' && (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-4 h-4"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none" />
            </svg>
          )}
          {item.key === 'youtube' && (
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
              <path d="M21.5 7.6a2.8 2.8 0 0 0-2-2C17.8 5.1 12 5.1 12 5.1s-5.8 0-7.5.5a2.8 2.8 0 0 0-2 2C2 9.4 2 12 2 12s0 2.6.5 4.4a2.8 2.8 0 0 0 2 2c1.7.5 7.5.5 7.5.5s5.8 0 7.5-.5a2.8 2.8 0 0 0 2-2c.5-1.8.5-4.4.5-4.4s0-2.6-.5-4.4zM10 15.2V8.8l5.5 3.2-5.5 3.2z" />
            </svg>
          )}
          {item.key === 'tiktok' && (
            <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
              <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.3 0 .59.04.88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.1z" />
            </svg>
          )}
        </a>
      ))}
    </div>
  );
}

function FullImageScreenSection({
  props,
  section,
  variant = 'default',
}: {
  props: WebPageLayoutRenderProps;
  section: Extract<WebPageSection, { type: 'full_image_screen' }>;
  variant?: WebPageDesignStyleId;
}) {
  const safeImg = sanitizeWebMediaUrl(section.imageUrl);
  if (!safeImg) return null;
  const posClass = getObjectPosClass(section.objectPosition);
  const fitClass = section.objectFit === 'contain' ? 'object-contain' : 'object-cover';

  if (variant === 'default') {
    return (
      <section
        key={section.id}
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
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

  if (variant === 'modern_minimal') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        data-full-image-screen="true"
        data-screen-style="centered_minimal"
        aria-label={section.alt || 'Full screen showcase visual'}
        className="w-full bg-white py-10 sm:py-16 px-4 sm:px-10 border-t border-zinc-200"
      >
        <div className="max-w-5xl mx-auto border border-zinc-200 rounded-md overflow-hidden bg-zinc-50">
          <img
            src={safeImg}
            alt={section.alt || 'Full screen showcase visual'}
            loading="lazy"
            className={`block w-full h-[78svh] min-h-[420px] ${fitClass} ${posClass}`}
          />
        </div>
      </section>
    );
  }

  if (variant === 'premium_luxury') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        data-full-image-screen="true"
        data-screen-style="obsidian_atelier_split"
        aria-label={section.alt || 'Full screen showcase visual'}
        className="w-full bg-[#161310] py-8 sm:py-12 px-4 sm:px-10 border-y border-[#8C6226]/35"
      >
        <div className="max-w-6xl mx-auto border border-[#8C6226]/40 p-1.5 sm:p-2 bg-black">
          <img
            src={safeImg}
            alt={section.alt || 'Full screen showcase visual'}
            loading="lazy"
            className={`block w-full h-[85svh] min-h-[440px] ${fitClass} ${posClass}`}
          />
        </div>
      </section>
    );
  }

  if (variant === 'editorial_magazine') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        data-full-image-screen="true"
        data-screen-style="editorial_broadsheet"
        aria-label={section.alt || 'Full screen showcase visual'}
        className="w-full bg-[#FBF9F5] py-8 px-4 sm:px-8 border-y-2 border-[#111827]"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#991B1B] border-t border-[#111827] pt-2">
            Full Plate Exhibition
          </div>
          <div className="lg:col-span-10 border border-[#D6CFC2] bg-stone-950 overflow-hidden">
            <img
              src={safeImg}
              alt={section.alt || 'Full screen showcase visual'}
              loading="lazy"
              className={`block w-full h-[82svh] min-h-[420px] ${fitClass} ${posClass}`}
            />
          </div>
        </div>
      </section>
    );
  }

  if (variant === 'modern_technology') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        data-full-image-screen="true"
        data-screen-style="tech_command_bento"
        aria-label={section.alt || 'Full screen showcase visual'}
        className="w-full bg-[#05080F] p-3 sm:p-6 border-y border-slate-800"
      >
        <div className="max-w-6xl mx-auto rounded-xl border border-slate-700 bg-slate-950 overflow-hidden">
          <img
            src={safeImg}
            alt={section.alt || 'Full screen showcase visual'}
            loading="lazy"
            className={`block w-full h-[84svh] min-h-[440px] ${fitClass} ${posClass}`}
          />
        </div>
      </section>
    );
  }

  if (variant === 'bold_creative') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        data-full-image-screen="true"
        data-screen-style="brutalist_offset"
        aria-label={section.alt || 'Full screen showcase visual'}
        className="w-full bg-[#FAFAFA] py-6 sm:py-10 px-4 sm:px-8"
      >
        <div className="max-w-6xl mx-auto border-2 border-zinc-900 shadow-[8px_8px_0_#C2410C] overflow-hidden bg-zinc-950">
          <img
            src={safeImg}
            alt={section.alt || 'Full screen showcase visual'}
            loading="lazy"
            className={`block w-full h-[82svh] min-h-[420px] ${fitClass} ${posClass}`}
          />
        </div>
      </section>
    );
  }

  if (variant === 'clean_business') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        data-full-image-screen="true"
        data-screen-style="corporate_split"
        aria-label={section.alt || 'Full screen showcase visual'}
        className="w-full bg-[#F1F5F9] py-6 sm:py-8 px-4 sm:px-8 border-y border-slate-200"
      >
        <div className="max-w-6xl mx-auto rounded-xl overflow-hidden border border-slate-300 bg-slate-950">
          <img
            src={safeImg}
            alt={section.alt || 'Full screen showcase visual'}
            loading="lazy"
            className={`block w-full h-[80svh] min-h-[420px] ${fitClass} ${posClass}`}
          />
        </div>
      </section>
    );
  }

  if (variant === 'fashion_showcase') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        data-full-image-screen="true"
        data-screen-style="runway_lookbook"
        aria-label={section.alt || 'Full screen showcase visual'}
        className="w-full p-0 m-0 overflow-hidden bg-neutral-950"
      >
        <img
          src={safeImg}
          alt={section.alt || 'Full screen showcase visual'}
          loading="lazy"
          className={`block w-full h-[100svh] min-h-[520px] ${fitClass} ${posClass}`}
        />
      </section>
    );
  }

  if (variant === 'product_showcase') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        data-full-image-screen="true"
        data-screen-style="product_spotlight"
        aria-label={section.alt || 'Full screen showcase visual'}
        className="w-full bg-[#0B0C14] py-4 sm:py-8 px-2 sm:px-6 border-y border-indigo-500/25"
      >
        <div className="max-w-7xl mx-auto rounded-2xl overflow-hidden border border-indigo-500/30 bg-black">
          <img
            src={safeImg}
            alt={section.alt || 'Full screen showcase visual'}
            loading="lazy"
            className={`block w-full h-[88svh] min-h-[460px] ${fitClass} ${posClass}`}
          />
        </div>
      </section>
    );
  }

  if (variant === 'modern_magazine') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        data-full-image-screen="true"
        data-screen-style="magazine_mosaic"
        aria-label={section.alt || 'Full screen showcase visual'}
        className="w-full bg-[#F9F8F6] py-6 sm:py-10 px-4 sm:px-8 border-y border-stone-300"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-10 rounded-lg overflow-hidden border border-stone-300 bg-stone-950">
            <img
              src={safeImg}
              alt={section.alt || 'Full screen showcase visual'}
              loading="lazy"
              className={`block w-full h-[80svh] min-h-[420px] ${fitClass} ${posClass}`}
            />
          </div>
          <div className="lg:col-span-2 text-xs text-stone-600 space-y-1 border-t border-[#B45309] pt-2">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#B45309]">
              Centerfold
            </div>
            <p className="italic">{section.alt || 'Editorial visual'}</p>
          </div>
        </div>
      </section>
    );
  }

  // elegant_brand
  return (
    <section
      ref={(el) => {
        props.sectionRefs.current[section.id] = el;
      }}
      data-full-image-screen="true"
      data-screen-style="pearl_arch_atelier"
      aria-label={section.alt || 'Full screen showcase visual'}
      className="w-full bg-[#FDFCFB] py-8 sm:py-12 px-4 sm:px-10 border-y border-[#DDE3E0]"
    >
      <div className="max-w-6xl mx-auto rounded-xl overflow-hidden border border-[#DDE3E0] bg-[#132A2E]">
        <img
          src={safeImg}
          alt={section.alt || 'Full screen showcase visual'}
          loading="lazy"
          className={`block w-full h-[84svh] min-h-[440px] ${fitClass} ${posClass}`}
        />
      </div>
    </section>
  );
}

function CollectionHighlightsInner({
  props,
  section,
  headerAlign = 'left',
}: {
  props: WebPageLayoutRenderProps;
  section: Extract<WebPageSection, { type: 'horizontal_carousel' }>;
  headerAlign?: 'left' | 'center';
}) {
  const { theme } = props;
  const isThemed = theme.isCustomThemed;

  return (
    <div className="space-y-4">
      <div className={headerAlign === 'center' ? 'text-center mx-auto max-w-2xl' : ''}>
        {section.title && (
          <h3
            style={
              isThemed
                ? {
                    fontFamily: theme.headingFont,
                    letterSpacing: theme.headingTracking,
                    fontWeight: theme.headingWeight,
                  }
                : undefined
            }
            className="text-lg sm:text-xl font-extrabold tracking-tight"
          >
            {section.title}
          </h3>
        )}
        {section.subtitle && (
          <p
            style={isThemed ? { color: theme.mutedInkColor } : undefined}
            className={`text-xs sm:text-sm mt-0.5 ${isThemed ? '' : 'opacity-75'}`}
          >
            {section.subtitle}
          </p>
        )}
      </div>

      {section.items.length > 0 ? (
        <div
          className={`flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 scrollbar-none ${
            headerAlign === 'center' ? 'sm:justify-center' : ''
          }`}
        >
          {section.items.map((card) => {
            const cardImg = sanitizeWebMediaUrl(card.imageUrl);
            const cardLink = sanitizeWebLinkUrl(card.ctaUrl);
            const cardFrameClass = isThemed
              ? theme.collectionFrameClass
              : 'rounded-2xl border border-slate-200 bg-slate-100';
            const cardClassName = `group relative shrink-0 w-[230px] sm:w-[260px] aspect-[4/3] snap-start ${cardFrameClass} overflow-hidden block`;
            const cardContent = (
              <>
                {cardImg && (
                  <img
                    src={cardImg}
                    alt={card.title || section.title || 'Featured Edition'}
                    loading="lazy"
                    className="block w-full h-full object-contain object-center transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                )}
                {card.badge && (
                  <span
                    style={
                      isThemed
                        ? {
                            backgroundColor: theme.canvasBg,
                            color: theme.accentInkColor,
                            borderRadius: theme.buttonRadiusPx,
                          }
                        : undefined
                    }
                    className={
                      isThemed
                        ? 'absolute top-2.5 left-2.5 px-2 py-0.5 text-[10px] font-extrabold shadow-sm'
                        : 'absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-white/95 text-[#1D4ED8] text-[10px] font-extrabold shadow-sm'
                    }
                  >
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
  );
}

function VideoPlayerViewport({
  props,
  section,
  radiusStyle,
  borderStyle,
  aspectOverrideClass,
  variant = 'default',
}: {
  props: WebPageLayoutRenderProps;
  section: Extract<WebPageSection, { type: 'video' | 'video_text' }>;
  radiusStyle?: React.CSSProperties;
  borderStyle?: React.CSSProperties;
  aspectOverrideClass?: string;
  variant?: WebPageDesignStyleId;
}) {
  const safeVideo = sanitizeWebMediaUrl(section.videoUrl);
  const safePoster = sanitizeWebMediaUrl(section.posterUrl);
  const isLoaded = Boolean(props.loadedVideoIds[section.id]);
  const aspectCls =
    aspectOverrideClass ||
    (section.type === 'video'
      ? section.aspectMode === 'compact'
        ? 'max-w-lg mx-auto aspect-video'
        : section.aspectMode === 'immersive'
        ? 'w-full aspect-[21/9]'
        : 'w-full aspect-video'
      : 'w-full aspect-video');

  const stageLabel =
    section.type === 'video'
      ? section.title || 'Motion Preview'
      : section.heading || 'Motion Feature';

  const coreViewport = (
    <div
      data-video-section-id={section.id}
      data-video-stage={variant}
      ref={(el) => {
        props.sectionRefs.current[section.id] = el;
      }}
      style={{
        ...(section.type === 'video' && section.aspectMode === 'immersive' ? {} : radiusStyle),
        ...borderStyle,
      }}
      className={`relative overflow-hidden bg-slate-950 ${aspectCls}`}
    >
      {safeVideo ? (
        <video
          ref={(el) => {
            props.inlineVideoRefs.current[section.id] = el;
          }}
          src={isLoaded ? safeVideo : undefined}
          poster={safePoster || undefined}
          controls
          muted={props.isMuted}
          loop
          playsInline
          preload="metadata"
          onPlay={() => props.onInlineVideoPlay(section.id)}
          onPause={() => props.onInlineVideoPause(section.id)}
          className="block w-full h-full object-cover"
        />
      ) : safePoster ? (
        <div className="relative w-full h-full group">
          <img
            src={safePoster}
            alt={stageLabel}
            loading="lazy"
            className="block w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/20"
          />
          <button
            type="button"
            onClick={() =>
              props.onShowToast('Preview poster active. Upload video media in Super Admin to play full reel.')
            }
            aria-label={`Play preview: ${stageLabel}`}
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white cursor-pointer"
          >
            <span className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/95 text-slate-950 flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
              <Play className="w-5 h-5 fill-current ml-0.5" />
            </span>
            <span className="px-2.5 py-1 bg-black/65 backdrop-blur-sm text-[10px] font-bold uppercase tracking-wider text-white border border-white/20">
              {stageLabel}
            </span>
          </button>
        </div>
      ) : (
        <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
          Video not uploaded yet
        </div>
      )}

      {safeVideo && props.page.miniPlayer?.enabled !== false && (
        <button
          type="button"
          onClick={() => props.onPopOutMiniPlayer(section.id)}
          className="absolute top-3 right-3 px-2.5 py-1.5 rounded-lg bg-slate-950/80 hover:bg-slate-900 text-white text-[11px] font-bold flex items-center gap-1.5 backdrop-blur-md border border-white/15 cursor-pointer"
        >
          <PictureInPicture2 className="w-3.5 h-3.5 text-sky-400" />
          <span>Mini-Player</span>
        </button>
      )}
    </div>
  );

  if (variant === 'modern_technology') {
    return (
      <div className="rounded-xl border border-slate-700 bg-[#05080F] p-2 space-y-2">
        <div className="flex items-center justify-between px-2 text-[10px] font-mono text-sky-400">
          <span>VIDEO MONITOR</span>
          <span className="text-slate-400 truncate max-w-[180px]">{stageLabel}</span>
        </div>
        {coreViewport}
      </div>
    );
  }
  if (variant === 'product_showcase') {
    return (
      <div className="rounded-2xl border border-indigo-500/35 bg-[#090A12] p-2 sm:p-3 space-y-2">
        <div className="flex items-center justify-between px-2 text-[10px] font-bold uppercase tracking-widest text-indigo-300">
          <span>Theater Projection</span>
          <span className="text-zinc-400 truncate max-w-[200px]">{stageLabel}</span>
        </div>
        {coreViewport}
      </div>
    );
  }
  if (variant === 'premium_luxury') {
    return (
      <div className="border border-[#8C6226]/50 bg-[#161310] p-2 space-y-1.5">
        <div className="flex items-center justify-between px-1 text-[9px] uppercase tracking-[0.22em] text-[#D4A762]">
          <span>Maison Screening</span>
          <span className="truncate max-w-[180px]">{stageLabel}</span>
        </div>
        {coreViewport}
      </div>
    );
  }
  if (variant === 'bold_creative') {
    return (
      <div className="border-2 border-zinc-900 shadow-[5px_5px_0_#C2410C] bg-[#09090B] p-1.5">
        {coreViewport}
      </div>
    );
  }
  if (variant === 'editorial_magazine') {
    return (
      <div className="border border-[#111827] bg-[#F4EFE6] p-2 space-y-1.5">
        <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#991B1B] px-0.5">
          Archival Reel Plate
        </div>
        {coreViewport}
      </div>
    );
  }
  if (variant === 'modern_minimal') {
    return (
      <div className="border border-zinc-200 rounded-md bg-white p-2 sm:p-3">{coreViewport}</div>
    );
  }
  if (variant === 'clean_business') {
    return (
      <div className="rounded-xl border border-slate-300 bg-slate-100 p-1.5">{coreViewport}</div>
    );
  }
  if (variant === 'modern_magazine') {
    return (
      <div className="rounded-lg border border-stone-300 bg-[#F1EFEA] p-2">{coreViewport}</div>
    );
  }
  if (variant === 'elegant_brand') {
    return (
      <div className="rounded-xl border border-[#0F766E]/35 bg-[#F3F5F4] p-2">{coreViewport}</div>
    );
  }
  return coreViewport;
}

function ImageSectionMedia({
  section,
  radiusStyle,
  borderStyle,
  overrideAspectClass,
}: {
  section: Extract<WebPageSection, { type: 'image' }>;
  radiusStyle?: React.CSSProperties;
  borderStyle?: React.CSSProperties;
  overrideAspectClass?: string;
}) {
  const safeImg = sanitizeWebMediaUrl(section.imageUrl);
  if (!safeImg) {
    return (
      <div
        style={{ ...radiusStyle, ...borderStyle }}
        className="w-full aspect-[16/9] bg-slate-900/5 flex items-center justify-center text-xs opacity-60 gap-1.5"
      >
        <ImageIcon className="w-4 h-4" />
        <span>Showcase visual</span>
      </div>
    );
  }
  const aspectCls =
    overrideAspectClass ||
    (section.aspectRatio === 'square'
      ? 'aspect-square max-w-xl mx-auto overflow-hidden'
      : section.aspectRatio === 'portrait'
      ? 'aspect-[3/4] max-w-md mx-auto overflow-hidden'
      : section.aspectRatio === 'wide'
      ? 'aspect-[16/9] w-full overflow-hidden'
      : 'w-full overflow-hidden');

  return (
    <div style={{ ...(!section.fullWidth ? radiusStyle : {}), ...borderStyle }} className={aspectCls}>
      <img
        src={safeImg}
        alt={section.alt || section.caption || 'Showcase visual'}
        loading="lazy"
        className={
          !overrideAspectClass && section.aspectRatio === 'auto'
            ? 'w-full h-auto block'
            : 'w-full h-full object-cover block'
        }
      />
    </div>
  );
}

function PromoBannerInner({
  props,
  section,
  centered = false,
  variant = 'default',
}: {
  props: WebPageLayoutRenderProps;
  section: Extract<WebPageSection, { type: 'promo_banner' }>;
  centered?: boolean;
  variant?: WebPageDesignStyleId;
}) {
  const { theme, onCtaAction } = props;
  const isThemed = theme.isCustomThemed;

  const ctaButton = section.ctaText && section.ctaActionType !== 'none' && (
    <button
      type="button"
      onClick={() => onCtaAction(section.ctaActionType, section.ctaDestination)}
      style={
        isThemed
          ? {
              backgroundColor: theme.accentColor,
              color: theme.accentTextOnAccent,
              borderRadius: theme.buttonRadiusPx,
            }
          : undefined
      }
      className={
        isThemed
          ? 'min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition hover:opacity-90 shrink-0 cursor-pointer'
          : 'min-h-[44px] px-5 py-2.5 rounded-2xl bg-white text-[#1D4ED8] hover:bg-blue-50 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition shrink-0 cursor-pointer'
      }
    >
      {section.ctaActionType === 'whatsapp' && (
        <MessageCircle className="w-4 h-4 text-emerald-500" />
      )}
      <span>{section.ctaText}</span>
      <ArrowUpRight className="w-4 h-4" />
    </button>
  );

  const headingEl = section.heading && (
    <h3
      style={
        isThemed
          ? {
              fontFamily: theme.headingFont,
              letterSpacing: theme.headingTracking,
              fontWeight: theme.headingWeight,
            }
          : undefined
      }
      className="text-xl sm:text-3xl font-black tracking-tight leading-tight break-words"
    >
      {section.heading}
    </h3>
  );

  const eyebrowEl = section.eyebrow && (
    <span
      style={{
        color: isThemed ? theme.bannerMutedText : section.accentColor || '#FACC15',
        fontFamily: theme.heroKickerStyle === 'mono-tag' ? theme.monoFont : theme.bodyFont,
        letterSpacing: theme.eyebrowTracking,
      }}
      className="text-[11px] font-extrabold uppercase block"
    >
      {section.eyebrow}
    </span>
  );

  const bodyEl = section.body && (
    <p
      style={isThemed ? { color: theme.bannerMutedText } : undefined}
      className="text-sm sm:text-base opacity-90 leading-relaxed"
    >
      {section.body}
    </p>
  );

  if (variant === 'editorial_magazine' || variant === 'modern_magazine') {
    return (
      <div
        data-promo-layout={variant}
        className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
      >
        <div className="md:col-span-3 space-y-2 border-b md:border-b-0 md:border-r border-white/25 pb-4 md:pb-0 md:pr-6">
          {eyebrowEl}
          <div className="pt-1">{ctaButton}</div>
        </div>
        <div className="md:col-span-9 space-y-2">
          {headingEl}
          {bodyEl}
        </div>
      </div>
    );
  }

  if (variant === 'modern_technology' || variant === 'product_showcase') {
    return (
      <div data-promo-layout={variant} className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8">
        <div className="rounded-xl border border-white/15 bg-white/5 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            {eyebrowEl}
            {headingEl}
            {bodyEl}
          </div>
          {ctaButton}
        </div>
      </div>
    );
  }

  if (variant === 'bold_creative') {
    return (
      <div data-promo-layout={variant} className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8">
        <div className="border-2 border-white p-5 sm:p-8 shadow-[6px_6px_0_#C2410C] flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            {eyebrowEl}
            {headingEl}
            {bodyEl}
          </div>
          {ctaButton}
        </div>
      </div>
    );
  }

  return (
    <div
      data-promo-layout={variant}
      className={`relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-8 flex ${
        centered
          ? 'flex-col items-center text-center gap-5'
          : 'flex-col md:flex-row md:items-center justify-between gap-5'
      }`}
    >
      <div className="space-y-2 max-w-2xl">
        {eyebrowEl}
        {headingEl}
        {bodyEl}
      </div>
      {ctaButton}
    </div>
  );
}

/* ============================================================================
 * COMPLETE FULL-PAGE NAVIGATION, SECTION COLLECTION DECK & FOOTER BUILDERS
 * ============================================================================ */

interface SectionNavItem {
  id: string;
  label: string;
}

function getSectionAnchorItems(visibleSections: WebPageSection[]): SectionNavItem[] {
  const items: SectionNavItem[] = [];
  for (const sec of visibleSections) {
    if (items.length >= 4) break;
    if (sec.type === 'heading_description' && sec.heading) {
      items.push({ id: sec.id, label: 'Overview' });
    } else if (sec.type === 'image_text' || sec.type === 'video_text') {
      if (!items.some((x) => x.label === 'Craft')) {
        items.push({ id: sec.id, label: 'Craft' });
      }
    } else if (sec.type === 'video') {
      if (!items.some((x) => x.label === 'Film')) {
        items.push({ id: sec.id, label: 'Film' });
      }
    } else if (sec.type === 'horizontal_carousel') {
      items.push({ id: sec.id, label: 'Highlights' });
    } else if (sec.type === 'photo_gallery') {
      items.push({ id: sec.id, label: 'Gallery' });
    } else if (sec.type === 'custom_content') {
      items.push({ id: sec.id, label: 'Details' });
    }
  }
  return items;
}

function scrollPageToSection(props: WebPageLayoutRenderProps, sectionId: string) {
  const el = props.sectionRefs.current[sectionId];
  if (el && typeof el.scrollIntoView === 'function') {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  props.sectionsContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function scrollPageToTop(props: WebPageLayoutRenderProps) {
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  props.sectionsContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function triggerModelsAction(props: WebPageLayoutRenderProps) {
  if (props.onMoreModels) {
    props.onMoreModels(props.page);
    return;
  }
  if (props.onNavigateToCatalog) {
    props.onNavigateToCatalog();
    return;
  }
  props.sectionsContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function triggerBuyAction(props: WebPageLayoutRenderProps) {
  if (props.onBuyNow) {
    props.onBuyNow(props.page);
    return;
  }
  props.onShowToast(
    props.page.linkedProductId
      ? 'Preview mode: Opens direct checkout for the linked flagship item.'
      : 'Use Super Admin product link to connect checkout.'
  );
}

function WebsiteTopNavigation({
  props,
  variant,
}: {
  props: WebPageLayoutRenderProps;
  variant: Exclude<WebPageDesignStyleId, 'default'>;
}) {
  const { page, theme, visibleSections } = props;
  const brandTitle =
    page.brandCover.companyName || page.brandName || page.title || 'BRAND SHOWCASE';
  const navLinks = getSectionAnchorItems(visibleSections);

  if (variant === 'modern_minimal') {
    return (
      <nav
        aria-label="Minimal site navigation"
        data-layout-header={variant}
        className="w-full border-b border-zinc-200 bg-white px-4 sm:px-8 py-4"
      >
        <div className="max-w-4xl mx-auto flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => scrollPageToTop(props)}
            className="text-xs font-semibold uppercase tracking-[0.28em] text-zinc-900 cursor-pointer"
          >
            {brandTitle}
          </button>
          <div className="flex flex-wrap items-center justify-center gap-5 text-[11px] font-medium text-zinc-500">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollPageToSection(props, item.id)}
                className="hover:text-zinc-900 transition cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => triggerModelsAction(props)}
              className="text-zinc-900 underline underline-offset-4 hover:opacity-75 cursor-pointer"
            >
              Collection
            </button>
          </div>
        </div>
      </nav>
    );
  }

  if (variant === 'premium_luxury') {
    return (
      <nav
        aria-label="Luxury atelier navigation"
        data-layout-header={variant}
        style={{ backgroundColor: '#161310', color: '#FAF7F2' }}
        className="w-full border-b border-[#8C6226]/35 px-4 sm:px-8 py-4"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-5 h-px bg-[#D4A762] shrink-0" />
            <span
              style={{ fontFamily: theme.headingFont }}
              className="text-sm sm:text-base font-bold tracking-wider truncate"
            >
              {brandTitle}
            </span>
          </div>
          <div className="hidden md:flex items-center gap-6 text-[11px] uppercase tracking-[0.2em] text-[#D6CFC2]">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollPageToSection(props, item.id)}
                className="hover:text-[#D4A762] transition cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => triggerModelsAction(props)}
            className="px-3.5 py-1.5 border border-[#D4A762]/60 text-[10px] font-bold uppercase tracking-[0.18em] text-[#D4A762] hover:bg-[#D4A762] hover:text-[#161310] transition cursor-pointer shrink-0"
          >
            Models
          </button>
        </div>
      </nav>
    );
  }

  if (variant === 'editorial_magazine') {
    return (
      <nav
        aria-label="Editorial broadsheet navigation"
        data-layout-header={variant}
        className="w-full bg-[#FBF9F5] px-4 sm:px-8 pt-5"
      >
        <div className="max-w-6xl mx-auto border-y-2 border-[#111827] py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#991B1B]">
            Special Issue
          </div>
          <div
            style={{ fontFamily: theme.headingFont }}
            className="text-base sm:text-lg font-black italic tracking-wide text-[#111827]"
          >
            {brandTitle}
          </div>
          <div className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-[0.16em] text-[#4B5563]">
            {navLinks.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollPageToSection(props, item.id)}
                className="hover:text-[#991B1B] transition cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </nav>
    );
  }

  if (variant === 'modern_technology') {
    return (
      <nav
        aria-label="Technical system navigation"
        data-layout-header={variant}
        style={{ backgroundColor: '#090D16', color: '#F8FAFC' }}
        className="w-full border-b border-slate-800 px-4 sm:px-8 py-3.5"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2 h-2 bg-sky-400 shrink-0" />
            <span
              style={{ fontFamily: theme.monoFont }}
              className="text-xs font-bold uppercase tracking-widest text-white truncate"
            >
              {brandTitle}
            </span>
          </div>
          <div
            style={{ fontFamily: theme.monoFont }}
            className="hidden md:flex items-center gap-5 text-[11px] text-slate-400"
          >
            {navLinks.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollPageToSection(props, item.id)}
                className="hover:text-sky-300 transition cursor-pointer"
              >
                {String(idx + 1).padStart(2, '0')} · {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => triggerModelsAction(props)}
            style={{ fontFamily: theme.monoFont }}
            className="px-3 py-1.5 rounded bg-sky-500/15 border border-sky-400/40 text-sky-300 hover:bg-sky-500 hover:text-white text-[11px] font-bold transition cursor-pointer shrink-0"
          >
            LINEUP
          </button>
        </div>
      </nav>
    );
  }

  if (variant === 'bold_creative') {
    return (
      <nav
        aria-label="Creative drop navigation"
        data-layout-header={variant}
        className="w-full border-b-2 border-zinc-900 bg-white px-4 sm:px-8 py-3"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <span className="bg-[#09090B] text-white px-3 py-1 text-xs font-black uppercase tracking-widest">
            {brandTitle}
          </span>
          <div className="hidden md:flex items-center gap-2">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollPageToSection(props, item.id)}
                className="px-2.5 py-1 border border-zinc-900 bg-[#FAFAFA] hover:bg-zinc-900 hover:text-white text-[11px] font-black uppercase tracking-wider transition cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => triggerModelsAction(props)}
            className="px-3 py-1 bg-[#C2410C] text-white border border-zinc-900 shadow-[2px_2px_0_#09090B] text-[11px] font-black uppercase tracking-wider cursor-pointer shrink-0"
          >
            All Models
          </button>
        </div>
      </nav>
    );
  }

  if (variant === 'clean_business') {
    return (
      <nav
        aria-label="Corporate site navigation"
        data-layout-header={variant}
        className="w-full border-b border-slate-200 bg-white px-4 sm:px-8 py-3.5"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-1.5 h-5 bg-[#1E40AF] shrink-0" />
            <span
              style={{ fontFamily: theme.headingFont }}
              className="text-sm font-extrabold tracking-tight text-slate-900 truncate"
            >
              {brandTitle}
            </span>
          </div>
          <div className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollPageToSection(props, item.id)}
                className="hover:text-[#1E40AF] transition cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => triggerModelsAction(props)}
            className="px-3.5 py-1.5 rounded-lg bg-[#1E40AF] hover:bg-blue-900 text-white text-xs font-bold transition cursor-pointer shrink-0"
          >
            Browse Models
          </button>
        </div>
      </nav>
    );
  }

  if (variant === 'fashion_showcase') {
    return (
      <nav
        aria-label="Runway lookbook navigation"
        data-layout-header={variant}
        className="w-full border-b border-neutral-300 bg-[#F6F5F3] px-4 sm:px-8 py-4"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-3 items-center gap-3">
          <div className="flex items-center gap-4 text-[10px] uppercase tracking-[0.22em] text-neutral-600">
            {navLinks.slice(0, 2).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollPageToSection(props, item.id)}
                className="hover:text-neutral-950 transition cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
          <div
            style={{ fontFamily: theme.headingFont }}
            className="text-center text-sm sm:text-base font-bold uppercase tracking-[0.28em] text-neutral-900 truncate"
          >
            {brandTitle}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => triggerModelsAction(props)}
              className="text-[10px] uppercase tracking-[0.22em] font-semibold text-neutral-900 border-b border-neutral-900 pb-0.5 cursor-pointer"
            >
              Lookbook Lineup
            </button>
          </div>
        </div>
      </nav>
    );
  }

  if (variant === 'product_showcase') {
    return (
      <nav
        aria-label="Flagship theater navigation"
        data-layout-header={variant}
        style={{ backgroundColor: '#0B0C14', color: '#FFFFFF' }}
        className="w-full border-b border-indigo-500/25 px-4 sm:px-8 py-3.5"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-6 h-6 rounded-md bg-indigo-600 text-white text-[11px] font-black flex items-center justify-center shrink-0">
              {brandTitle.slice(0, 1).toUpperCase()}
            </span>
            <span
              style={{ fontFamily: theme.headingFont }}
              className="text-sm font-bold text-white truncate"
            >
              {brandTitle}
            </span>
          </div>
          <div className="hidden md:flex items-center gap-5 text-xs font-semibold text-indigo-200/80">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollPageToSection(props, item.id)}
                className="hover:text-white transition cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => triggerModelsAction(props)}
            className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition cursor-pointer shrink-0"
          >
            Compare Lineup
          </button>
        </div>
      </nav>
    );
  }

  if (variant === 'modern_magazine') {
    return (
      <nav
        aria-label="Journal navigation"
        data-layout-header={variant}
        className="w-full border-b border-stone-300 bg-[#F9F8F6] px-4 sm:px-8 py-3.5"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-1 h-5 bg-[#B45309] shrink-0" />
            <span
              style={{ fontFamily: theme.headingFont }}
              className="text-base font-bold text-[#1C1917] truncate"
            >
              {brandTitle}
            </span>
          </div>
          <div className="hidden md:flex items-center gap-5 text-xs font-medium text-stone-600">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollPageToSection(props, item.id)}
                className="hover:text-[#B45309] transition cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => triggerModelsAction(props)}
            className="px-3 py-1.5 rounded bg-[#292524] hover:bg-[#B45309] text-white text-xs font-semibold transition cursor-pointer shrink-0"
          >
            Editions
          </button>
        </div>
      </nav>
    );
  }

  // elegant_brand
  return (
    <nav
      aria-label="Signature brand navigation"
      data-layout-header={variant}
      className="w-full border-b border-[#DDE3E0] bg-[#FDFCFB] px-4 sm:px-8 py-4"
    >
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
        <div className="hidden sm:flex items-center gap-5 text-xs font-semibold text-slate-600">
          {navLinks.slice(0, 2).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollPageToSection(props, item.id)}
              className="hover:text-[#0F766E] transition cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 mx-auto sm:mx-0">
          <span className="w-4 h-px bg-[#0F766E]" />
          <span
            style={{ fontFamily: theme.headingFont }}
            className="text-base font-bold tracking-tight text-slate-900"
          >
            {brandTitle}
          </span>
          <span className="w-4 h-px bg-[#0F766E]" />
        </div>
        <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
          {navLinks.slice(2, 3).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollPageToSection(props, item.id)}
              className="hidden sm:inline hover:text-[#0F766E] transition cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => triggerModelsAction(props)}
            className="px-3.5 py-1.5 rounded-lg border border-[#0F766E] text-[#0F766E] hover:bg-[#0F766E] hover:text-white text-xs font-bold transition cursor-pointer shrink-0"
          >
            Catalog
          </button>
        </div>
      </div>
    </nav>
  );
}

function CollectionHighlightsBand({
  props,
  section,
  variant,
  bandStyle,
  index,
}: {
  props: WebPageLayoutRenderProps;
  section: Extract<WebPageSection, { type: 'horizontal_carousel' }>;
  variant: Exclude<WebPageDesignStyleId, 'default'>;
  bandStyle?: React.CSSProperties;
  index?: number;
}) {
  const { theme } = props;

  if (variant === 'modern_minimal') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        style={bandStyle}
        className="w-full py-14 sm:py-18 px-4 sm:px-8"
      >
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="w-10 h-px bg-zinc-300 mx-auto" />
          <CollectionHighlightsInner props={props} section={section} headerAlign="center" />
        </div>
      </section>
    );
  }

  if (variant === 'premium_luxury') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        style={bandStyle}
        className="w-full py-12 sm:py-16 px-4 sm:px-8"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3 space-y-2 border-t border-[#B88946] pt-3">
            <div className="text-[10px] uppercase tracking-[0.22em] text-[#B88946] font-bold">
              Curated Shelf {index !== undefined ? String(index + 1).padStart(2, '0') : '01'}
            </div>
            <p className="text-xs opacity-75 leading-relaxed">
              Signature hardware finishes presented with bronze framing.
            </p>
          </div>
          <div className="lg:col-span-9 min-w-0">
            <CollectionHighlightsInner props={props} section={section} />
          </div>
        </div>
      </section>
    );
  }

  if (variant === 'editorial_magazine') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        className="w-full py-10 px-4 sm:px-8 border-b border-[#D6CFC2]"
      >
        <div className="max-w-6xl mx-auto border-y-2 border-[#111827] py-6">
          <CollectionHighlightsInner props={props} section={section} />
        </div>
      </section>
    );
  }

  if (variant === 'modern_technology') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        className="w-full py-8 px-4 sm:px-8 border-t border-slate-800/80"
      >
        <div className="max-w-6xl mx-auto rounded-xl border border-slate-800 bg-[#0F172A] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between text-[10px] font-mono text-sky-400 border-b border-slate-800 pb-2">
            <span>COLLECTION DECK</span>
            <span>{section.items.length} UNITS</span>
          </div>
          <CollectionHighlightsInner props={props} section={section} />
        </div>
      </section>
    );
  }

  if (variant === 'bold_creative') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        className="w-full py-10 px-4 sm:px-8"
      >
        <div className="max-w-6xl mx-auto border-2 border-zinc-900 bg-white p-5 sm:p-6 shadow-[6px_6px_0_#09090B]">
          <CollectionHighlightsInner props={props} section={section} />
        </div>
      </section>
    );
  }

  if (variant === 'clean_business') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        style={bandStyle}
        className="w-full py-12 px-4 sm:px-8"
      >
        <div className="max-w-6xl mx-auto space-y-4">
          <div style={{ backgroundColor: theme.accentColor }} className="w-10 h-1" />
          <CollectionHighlightsInner props={props} section={section} />
        </div>
      </section>
    );
  }

  if (variant === 'fashion_showcase') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        style={{ backgroundColor: theme.altSurfaceBg }}
        className="w-full py-12 sm:py-16 px-4 sm:px-8"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3 pt-2 border-t border-neutral-400 text-[10px] uppercase tracking-[0.24em] text-neutral-600">
            Capsule Selection
          </div>
          <div className="lg:col-span-9 min-w-0">
            <CollectionHighlightsInner props={props} section={section} />
          </div>
        </div>
      </section>
    );
  }

  if (variant === 'product_showcase') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        style={{ backgroundColor: '#0F101A', color: '#FFFFFF' }}
        className="w-full py-10 px-4 sm:px-8 border-y border-indigo-500/25"
      >
        <div className="max-w-6xl mx-auto rounded-2xl bg-[#161828] border border-indigo-500/30 p-5 sm:p-8 space-y-4">
          <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-indigo-300">
            Theater Collection Lineup
          </div>
          <CollectionHighlightsInner props={props} section={section} />
        </div>
      </section>
    );
  }

  if (variant === 'modern_magazine') {
    return (
      <section
        ref={(el) => {
          props.sectionRefs.current[section.id] = el;
        }}
        style={{ backgroundColor: theme.altSurfaceBg }}
        className="w-full py-10 px-4 sm:px-8 border-y border-stone-300"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3 space-y-1.5 border-t-2 border-[#B45309] pt-3">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#B45309]">
              Editorial Picks
            </div>
            <p className="text-xs text-stone-600 leading-relaxed">
              Curated seasonal hardware editions featured across this journal issue.
            </p>
          </div>
          <div className="lg:col-span-9 min-w-0">
            <CollectionHighlightsInner props={props} section={section} />
          </div>
        </div>
      </section>
    );
  }

  // elegant_brand
  return (
    <section
      ref={(el) => {
        props.sectionRefs.current[section.id] = el;
      }}
      style={bandStyle}
      className="w-full py-14 px-4 sm:px-8"
    >
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="w-12 h-px bg-[#0F766E] mx-auto" />
        <CollectionHighlightsInner props={props} section={section} headerAlign="center" />
      </div>
    </section>
  );
}

function WebsiteBottomFooter({
  props,
  variant,
}: {
  props: WebPageLayoutRenderProps;
  variant: Exclude<WebPageDesignStyleId, 'default'>;
}) {
  const { page, theme, visibleSections } = props;
  const brandTitle =
    page.brandCover.companyName || page.brandName || page.title || 'Flagship Showcase';
  const navLinks = getSectionAnchorItems(visibleSections);

  if (variant === 'modern_minimal') {
    return (
      <footer
        data-layout-footer={variant}
        className="w-full border-t border-zinc-200 bg-white px-4 sm:px-8 py-14 text-center"
      >
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="text-[11px] uppercase tracking-[0.25em] text-zinc-500">
            {brandTitle}
          </div>
          <p style={{ fontFamily: theme.headingFont }} className="text-lg sm:text-xl text-zinc-900">
            {page.brandCover.heading || page.title}
          </p>
          <div className="flex flex-wrap justify-center gap-5 text-xs text-zinc-500">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollPageToSection(props, item.id)}
                className="hover:text-zinc-900 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => scrollPageToTop(props)}
              className="inline-flex items-center gap-1 text-zinc-900 font-semibold cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Top</span>
            </button>
          </div>
          <SocialMediaFooterBar page={page} surface="light" align="center" theme={theme} />
        </div>
      </footer>
    );
  }

  if (variant === 'premium_luxury') {
    return (
      <footer
        data-layout-footer={variant}
        style={{ backgroundColor: '#161310', color: '#FAF7F2' }}
        className="w-full border-t border-[#8C6226]/40 px-4 sm:px-8 py-14"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-5 space-y-3">
            <div className="text-[10px] uppercase tracking-[0.25em] text-[#D4A762]">
              Maison Flagship
            </div>
            <h3 style={{ fontFamily: theme.headingFont }} className="text-2xl font-bold">
              {brandTitle}
            </h3>
            <p className="text-xs text-[#C9BFA9] leading-relaxed max-w-sm">
              Official brand experience curated with direct flagship acquisition and nationwide service.
            </p>
            <div className="pt-2">
              <SocialMediaFooterBar page={page} surface="dark" align="left" theme={theme} />
            </div>
          </div>
          <div className="md:col-span-3 space-y-2.5 text-xs text-[#D6CFC2]">
            <div className="text-[10px] uppercase tracking-[0.2em] text-[#D4A762] font-semibold">
              Chapters
            </div>
            <div className="flex flex-col items-start gap-2">
              {navLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollPageToSection(props, item.id)}
                  className="hover:text-[#D4A762] transition cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="md:col-span-4 space-y-3">
            <div className="text-[10px] uppercase tracking-[0.2em] text-[#D4A762] font-semibold">
              Acquisition
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => triggerBuyAction(props)}
                className="px-4 py-2 bg-[#8C6226] hover:bg-[#B88946] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Acquire Flagship
              </button>
              <button
                type="button"
                onClick={() => scrollPageToTop(props)}
                className="px-4 py-2 border border-white/25 text-xs font-bold text-[#FAF7F2] hover:border-[#D4A762] inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>Top</span>
              </button>
            </div>
          </div>
        </div>
      </footer>
    );
  }

  if (variant === 'editorial_magazine') {
    return (
      <footer
        data-layout-footer={variant}
        className="w-full bg-[#FBF9F5] border-t-4 border-[#111827] px-4 sm:px-8 py-12"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-5 space-y-3 border-r-0 md:border-r border-[#D6CFC2] md:pr-6">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#991B1B]">
              Colophon
            </div>
            <div style={{ fontFamily: theme.headingFont }} className="text-2xl font-bold italic">
              {brandTitle}
            </div>
            <p className="text-xs text-[#4B5563] leading-relaxed">
              Broadsheet flagship dossier presenting verified craft details and direct release access.
            </p>
            <SocialMediaFooterBar page={page} surface="light" align="left" theme={theme} />
          </div>
          <div className="md:col-span-4 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#111827]">
              Index
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-[#4B5563]">
              {navLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollPageToSection(props, item.id)}
                  className="text-left hover:text-[#991B1B] cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="md:col-span-3 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => triggerModelsAction(props)}
              className="px-4 py-2 bg-[#111827] text-white text-xs font-bold uppercase tracking-wider cursor-pointer text-center"
            >
              View Lineup
            </button>
            <button
              type="button"
              onClick={() => scrollPageToTop(props)}
              className="px-4 py-2 border border-[#111827] text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Return Top</span>
            </button>
          </div>
        </div>
      </footer>
    );
  }

  if (variant === 'modern_technology') {
    return (
      <footer
        data-layout-footer={variant}
        style={{ backgroundColor: '#05080F', color: '#F8FAFC' }}
        className="w-full border-t border-slate-800 px-4 sm:px-8 py-12"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-5 space-y-3">
            <div style={{ fontFamily: theme.monoFont }} className="text-[10px] text-sky-400 uppercase tracking-widest">
              END OF SPECIFICATION
            </div>
            <h3 style={{ fontFamily: theme.headingFont }} className="text-xl font-bold text-white">
              {brandTitle}
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Verified flagship edition specs, continuous motion showcase, and direct checkout.
            </p>
            <SocialMediaFooterBar page={page} surface="dark" align="left" theme={theme} />
          </div>
          <div className="md:col-span-4 space-y-2">
            <div style={{ fontFamily: theme.monoFont }} className="text-[10px] text-slate-400 uppercase tracking-widest">
              MODULE JUMP
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              {navLinks.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollPageToSection(props, item.id)}
                  className="text-left text-slate-300 hover:text-sky-400 cursor-pointer"
                >
                  {String(idx + 1).padStart(2, '0')} {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="md:col-span-3 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => triggerBuyAction(props)}
              className="px-4 py-2 rounded-lg bg-[#0284C7] hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
            >
              Order Flagship
            </button>
            <button
              type="button"
              onClick={() => scrollPageToTop(props)}
              style={{ fontFamily: theme.monoFont }}
              className="px-4 py-2 rounded-lg border border-slate-700 text-slate-300 hover:border-sky-400 text-xs inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>TOP</span>
            </button>
          </div>
        </div>
      </footer>
    );
  }

  if (variant === 'bold_creative') {
    return (
      <footer
        data-layout-footer={variant}
        style={{ backgroundColor: '#09090B', color: '#FAFAFA' }}
        className="w-full border-t-4 border-[#C2410C] px-4 sm:px-8 py-12"
      >
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <div className="text-xs font-black uppercase tracking-widest text-[#FB923C] mb-1">
                Drop Archive
              </div>
              <div style={{ fontFamily: theme.headingFont }} className="text-3xl sm:text-5xl font-extrabold tracking-tighter break-words">
                {brandTitle}
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => triggerBuyAction(props)}
                className="px-5 py-2.5 bg-[#C2410C] text-white border-2 border-white text-xs font-black uppercase tracking-wider shadow-[4px_4px_0_#FFFFFF] cursor-pointer"
              >
                Shop Release
              </button>
              <button
                type="button"
                onClick={() => scrollPageToTop(props)}
                className="px-4 py-2.5 bg-white text-[#09090B] text-xs font-black uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>Top</span>
              </button>
            </div>
          </div>
          <div className="border-t border-zinc-800 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex flex-wrap gap-4 text-xs font-bold uppercase tracking-wider text-zinc-400">
              {navLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollPageToSection(props, item.id)}
                  className="hover:text-white cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <SocialMediaFooterBar page={page} surface="dark" align="left" theme={theme} />
          </div>
        </div>
      </footer>
    );
  }

  if (variant === 'clean_business') {
    return (
      <footer
        data-layout-footer={variant}
        style={{ backgroundColor: '#0F172A', color: '#F8FAFC' }}
        className="w-full border-t border-slate-800 px-4 sm:px-8 py-12"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2.5">
            <div className="w-8 h-1 bg-[#38BDF8]" />
            <div style={{ fontFamily: theme.headingFont }} className="text-lg font-extrabold">
              {brandTitle}
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Verified retail warranty, flagship support, and direct ordering through KING SHOP.
            </p>
            <SocialMediaFooterBar page={page} surface="dark" align="left" theme={theme} />
          </div>
          <div className="space-y-2 text-xs text-slate-300">
            <div className="font-bold uppercase tracking-wider text-white">Page Sections</div>
            <div className="flex flex-col items-start gap-1.5">
              {navLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollPageToSection(props, item.id)}
                  className="hover:text-white cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-3">
            <div className="font-bold uppercase tracking-wider text-xs text-white">Actions</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => triggerModelsAction(props)}
                className="px-4 py-2 rounded-lg bg-[#1E40AF] text-white text-xs font-bold cursor-pointer"
              >
                All Brand Models
              </button>
              <button
                type="button"
                onClick={() => scrollPageToTop(props)}
                className="px-4 py-2 rounded-lg border border-slate-600 text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>Top</span>
              </button>
            </div>
          </div>
        </div>
      </footer>
    );
  }

  if (variant === 'fashion_showcase') {
    return (
      <footer
        data-layout-footer={variant}
        style={{ backgroundColor: '#171717', color: '#F6F5F3' }}
        className="w-full px-4 sm:px-8 py-14"
      >
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-700 pb-6">
            <div>
              <div className="text-[10px] uppercase tracking-[0.3em] text-neutral-400">
                Atelier Archive
              </div>
              <div style={{ fontFamily: theme.headingFont }} className="text-3xl sm:text-5xl font-bold mt-1">
                {brandTitle}
              </div>
            </div>
            <button
              type="button"
              onClick={() => scrollPageToTop(props)}
              className="text-[10px] uppercase tracking-[0.24em] text-white border-b border-white pb-1 self-start sm:self-end inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Return to Cover</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 text-[11px] uppercase tracking-[0.2em] text-neutral-400">
            <div className="flex flex-wrap gap-5">
              {navLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollPageToSection(props, item.id)}
                  className="hover:text-white cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <SocialMediaFooterBar page={page} surface="dark" align="left" theme={theme} />
              <button
                type="button"
                onClick={() => triggerModelsAction(props)}
                className="text-white hover:underline cursor-pointer"
              >
                View Collection Lineup
              </button>
            </div>
          </div>
        </div>
      </footer>
    );
  }

  if (variant === 'product_showcase') {
    return (
      <footer
        data-layout-footer={variant}
        style={{ backgroundColor: '#0B0C14', color: '#FFFFFF' }}
        className="w-full border-t border-indigo-500/25 px-4 sm:px-8 py-12"
      >
        <div className="max-w-6xl mx-auto rounded-2xl bg-[#141627] border border-indigo-500/30 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-widest text-indigo-300">
              Cinematic Flagship Storefront
            </div>
            <h3 style={{ fontFamily: theme.headingFont }} className="text-2xl font-bold">
              {brandTitle}
            </h3>
            <div className="flex flex-wrap gap-4 text-xs text-indigo-200">
              {navLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollPageToSection(props, item.id)}
                  className="hover:text-white cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <SocialMediaFooterBar page={page} surface="dark" align="left" theme={theme} />
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => triggerBuyAction(props)}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold cursor-pointer"
            >
              Proceed to Purchase
            </button>
            <button
              type="button"
              onClick={() => scrollPageToTop(props)}
              className="px-4 py-2.5 rounded-xl border border-indigo-400/35 text-xs font-bold text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Top</span>
            </button>
          </div>
        </div>
      </footer>
    );
  }

  if (variant === 'modern_magazine') {
    return (
      <footer
        data-layout-footer={variant}
        style={{ backgroundColor: '#292524', color: '#FAFAF9' }}
        className="w-full border-t border-stone-700 px-4 sm:px-8 py-12"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-6 space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">
              Journal Directory
            </div>
            <div style={{ fontFamily: theme.headingFont }} className="text-2xl font-semibold">
              {brandTitle}
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-stone-300">
              {navLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollPageToSection(props, item.id)}
                  className="hover:text-amber-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronRight className="w-3 h-3" />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
            <SocialMediaFooterBar page={page} surface="dark" align="left" theme={theme} />
          </div>
          <div className="md:col-span-6 flex md:justify-end flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => triggerModelsAction(props)}
              className="px-4 py-2 rounded-lg bg-[#B45309] text-white text-xs font-bold cursor-pointer"
            >
              Explore Brand Editions
            </button>
            <button
              type="button"
              onClick={() => scrollPageToTop(props)}
              className="px-4 py-2 rounded-lg border border-stone-600 text-xs font-bold text-stone-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Back to Top</span>
            </button>
          </div>
        </div>
      </footer>
    );
  }

  // elegant_brand
  return (
    <footer
      data-layout-footer={variant}
      style={{ backgroundColor: '#132A2E', color: '#FDFCFB' }}
      className="w-full px-4 sm:px-8 py-14 text-center"
    >
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#5EEAD4]">
          Signature House
        </div>
        <h3 style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-bold">
          {brandTitle}
        </h3>
        <div className="w-12 h-px bg-[#0F766E] mx-auto" />
        <div className="flex flex-wrap justify-center gap-5 text-xs text-teal-100/80">
          {navLinks.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollPageToSection(props, item.id)}
              className="hover:text-white cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
        <SocialMediaFooterBar page={page} surface="dark" align="center" theme={theme} />
        <div className="pt-1 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => triggerModelsAction(props)}
            className="px-5 py-2.5 rounded-lg bg-[#0F766E] hover:bg-teal-600 text-white text-xs font-bold cursor-pointer"
          >
            View Complete Lineup
          </button>
          <button
            type="button"
            onClick={() => scrollPageToTop(props)}
            className="px-4 py-2.5 rounded-lg border border-teal-200/30 text-xs font-bold text-teal-50 inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>Top</span>
          </button>
        </div>
      </div>
    </footer>
  );
}

/* ============================================================================
 * 0. STANDARD KING SHOP LAYOUT (Original Default Storefront Flow — Preserved 100%)
 * ============================================================================ */
export function DefaultStandardLayout(props: WebPageLayoutRenderProps) {
  const { page, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  const coverHeightClass =
    cover.bannerHeight === 'compact'
      ? 'min-h-[260px] sm:min-h-[320px]'
      : cover.bannerHeight === 'tall'
      ? 'min-h-[420px] sm:min-h-[540px]'
      : cover.bannerHeight === 'hero'
      ? 'min-h-[500px] sm:min-h-[640px]'
      : 'min-h-[340px] sm:min-h-[430px]';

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

  return (
    <div data-layout-template="default" className="w-full">
      <section
        aria-label="Brand Cover Hero Banner"
        style={{
          backgroundColor: cover.backgroundColor || '#0F172A',
          color: cover.textColor || '#FFFFFF',
        }}
        className={`relative w-full overflow-hidden flex flex-col ${coverHeightClass} ${textPlacementClass}`}
      >
        <BrandCoverSlideshowLayers props={props} />
        <div
          aria-hidden="true"
          style={{
            backgroundColor: cover.overlayColor || '#0F172A',
            opacity: cover.overlayOpacity ?? 0.45,
          }}
          className="absolute inset-0 z-[2]"
        />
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
                <HeroCoverCtaButton props={props} />
              </div>
            )}
          </div>
        </div>
      </section>



      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section) => {
          const secBg = section.backgroundColor || '#FFFFFF';
          const secText = section.textColor || '#0F172A';

          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} />;
          }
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
                  props.sectionRefs.current[section.id] = el;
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
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: secBg, color: secText }}
                className={`w-full ${section.fullWidth ? 'py-2 sm:py-4' : 'py-5 sm:py-8'}`}
              >
                {section.fullWidth ? (
                  <>
                    <ImageSectionMedia section={section} />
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
                    <ImageSectionMedia section={section} />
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
          if (section.type === 'image_text') {
            const safeImg = sanitizeWebMediaUrl(section.imageUrl);
            const safeCta = sanitizeWebLinkUrl(section.ctaUrl);
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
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
                          <SectionCtaControl
                            href={safeCta}
                            label={section.ctaText}
                            onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            );
          }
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
                  <VideoPlayerViewport props={props} section={section} />
                ) : (
                  <div className="w-full max-w-5xl mx-auto px-4 sm:px-8">
                    <VideoPlayerViewport props={props} section={section} />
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
          if (section.type === 'video_text') {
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
                      <VideoPlayerViewport props={props} section={section} />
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
                  props.sectionRefs.current[section.id] = el;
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
                <PromoBannerInner props={props} section={section} />
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: secBg, color: secText }}
                className="w-full py-6 sm:py-9"
              >
                <div className="w-full max-w-5xl mx-auto px-4 sm:px-8">
                  <CollectionHighlightsInner props={props} section={section} />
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
                  props.sectionRefs.current[section.id] = el;
                }}
              >
                <CompactMiniPhotoGallery
                  title={gSec.title}
                  description={gSec.description}
                  images={gSec.images}
                  backgroundColor={secBg}
                  textColor={secText}
                  theme={props.theme}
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
                  props.sectionRefs.current[section.id] = el;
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
                        <SectionCtaControl
                          href={ctaLink}
                          label={section.ctaText}
                          onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }
          return null;
        })}

        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery
            title={page.miniGallery.title}
            description={page.miniGallery.description}
            images={page.miniGallery.images}
            backgroundColor={page.pageBackgroundColor || '#FFFFFF'}
            textColor="#0F172A"
            theme={props.theme}
          />
        )}
      </div>

      {Object.keys(sanitizeWebPageSocialLinks(page.socialLinks)).length > 0 && (
        <footer
          data-layout-footer="default"
          className="w-full border-t border-slate-200 bg-slate-50 px-4 sm:px-8 py-6"
        >
          <div className="w-full max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-600">
              {page.brandCover.companyName || page.brandName || page.title}
            </span>
            <SocialMediaFooterBar page={page} surface="light" align="center" theme={props.theme} />
          </div>
        </footer>
      )}
    </div>
  );
}

/* ============================================================================
 * 1. MODERN MINIMAL — Typographic Header Above Centered 16:9 Gallery Visual,
 *    Narrow Centered Column, Ultra-Generous Whitespace & Quiet Captions
 * ============================================================================ */
export function ModernMinimalLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  return (
    <div
      data-layout-template="modern_minimal"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="modern_minimal" />

      {/* HERO: Centered Pure White Typographic Masthead ABOVE Inset 16:9 Visual */}
      <header className="w-full pt-12 sm:pt-18 pb-10 sm:pb-14 px-4 sm:px-8 border-b border-zinc-200">
        <div className="max-w-3xl mx-auto text-center space-y-5">
          {cover.showCompanyName && cover.companyName && (
            <div
              style={{ color: theme.mutedInkColor, letterSpacing: theme.eyebrowTracking }}
              className="text-[11px] font-semibold uppercase"
            >
              {cover.companyName}
            </div>
          )}
          {cover.showHeading && cover.heading && (
            <h1
              style={{
                fontFamily: theme.headingFont,
                fontWeight: theme.headingWeight,
                letterSpacing: theme.headingTracking,
              }}
              className="text-3xl sm:text-5xl md:text-6xl leading-[1.06] text-balance break-words"
            >
              {cover.heading}
            </h1>
          )}
          {cover.showSubtitle && cover.subtitle && (
            <p
              style={{ color: theme.mutedInkColor }}
              className="text-sm sm:text-base max-w-xl mx-auto leading-relaxed"
            >
              {cover.subtitle}
            </p>
          )}
          <div className="pt-2 flex flex-col items-center gap-3">
            <HeroCoverCtaButton props={props} />
          </div>
        </div>

        {/* Centered Gallery Photography Frame (zero text clutter overlaid) */}
        <div className="max-w-4xl mx-auto mt-10 sm:mt-14">
          <div
            style={{ borderRadius: theme.radiusPx, borderColor: theme.borderColor }}
            className="relative aspect-[16/9] w-full overflow-hidden border bg-zinc-100"
          >
            <BrandCoverSlideshowLayers props={props} />
          </div>
        </div>
      </header>

      {/* SECTIONS: Centered Narrow Reading Column + Wide Quiet Gallery Media */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const dividerStyle = idx > 0 ? { borderTop: `1px solid ${theme.borderColor}` } : {};
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="modern_minimal" />;
          }
          if (section.type === 'heading_description') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={dividerStyle}
                className="w-full py-14 sm:py-20 px-4 sm:px-8"
              >
                <div className="max-w-2xl mx-auto text-center space-y-4">
                  {section.eyebrow && (
                    <div
                      style={{ color: theme.mutedInkColor, letterSpacing: theme.eyebrowTracking }}
                      className="text-[11px] font-semibold uppercase"
                    >
                      {section.eyebrow}
                    </div>
                  )}
                  {section.heading && (
                    <h2
                      style={{
                        fontFamily: theme.headingFont,
                        fontWeight: theme.headingWeight,
                        letterSpacing: theme.headingTracking,
                      }}
                      className="text-2xl sm:text-4xl leading-tight break-words"
                    >
                      {section.heading}
                    </h2>
                  )}
                  <div className="w-12 h-px bg-zinc-300 mx-auto" />
                  {section.description && (
                    <p
                      style={{ color: theme.mutedInkColor }}
                      className="text-sm sm:text-base leading-loose whitespace-pre-line"
                    >
                      {section.description}
                    </p>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            const isCompactFrame = idx % 2 === 1;
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={dividerStyle}
                className="w-full py-12 sm:py-16"
              >
                <div className={`${isCompactFrame ? 'max-w-3xl' : 'max-w-5xl'} mx-auto px-4 sm:px-8 space-y-4`}>
                  <ImageSectionMedia
                    section={section}
                    radiusStyle={{ borderRadius: theme.radiusPx }}
                    borderStyle={{ border: `1px solid ${theme.borderColor}` }}
                    overrideAspectClass={
                      isCompactFrame ? 'aspect-[4/3] max-w-2xl mx-auto overflow-hidden' : 'aspect-[16/9] w-full overflow-hidden'
                    }
                  />
                  {section.caption && (
                    <p
                      style={{ color: theme.mutedInkColor }}
                      className="text-xs sm:text-sm text-center max-w-xl mx-auto"
                    >
                      {section.caption}
                    </p>
                  )}
                </div>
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
                  props.sectionRefs.current[section.id] = el;
                }}
                style={dividerStyle}
                className="w-full py-14 sm:py-20 px-4 sm:px-8"
              >
                <div className="max-w-3xl mx-auto space-y-7 text-center">
                  {safeImg && (
                    <div
                      style={{ borderRadius: theme.radiusPx, borderColor: theme.borderColor }}
                      className="aspect-[16/10] w-full overflow-hidden border"
                    >
                      <img
                        src={safeImg}
                        alt={section.heading || 'Minimal feature'}
                        loading="lazy"
                        className="w-full h-full object-cover block"
                      />
                    </div>
                  )}
                  <div className="max-w-xl mx-auto space-y-3">
                    {section.heading && (
                      <h3
                        style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }}
                        className="text-2xl sm:text-3xl leading-snug"
                      >
                        {section.heading}
                      </h3>
                    )}
                    {section.body && (
                      <p
                        style={{ color: theme.mutedInkColor }}
                        className="text-sm sm:text-base leading-relaxed whitespace-pre-line"
                      >
                        {section.body}
                      </p>
                    )}
                    {section.ctaText && (
                      <div className="pt-2">
                        <SectionCtaControl
                          href={safeCta}
                          label={section.ctaText}
                          onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                          style={{
                            borderColor: theme.inkColor,
                            color: theme.inkColor,
                            borderRadius: theme.buttonRadiusPx,
                          }}
                          className="min-h-[40px] px-5 py-2 border text-xs font-bold inline-flex items-center gap-1.5 hover:bg-zinc-900 hover:text-white transition cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video' || section.type === 'video_text') {
            const titleText = section.type === 'video' ? section.title : section.heading;
            const descText = section.type === 'video' ? section.caption : section.body;
            const useCompactVideo = section.type === 'video' && section.aspectMode === 'compact';
            return (
              <section
                key={section.id}
                style={dividerStyle}
                className="w-full py-12 sm:py-16 px-4 sm:px-8"
              >
                <div className="max-w-4xl mx-auto space-y-5 text-center">
                  {titleText && (
                    <h3
                      style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }}
                      className="text-xl sm:text-2xl"
                    >
                      {titleText}
                    </h3>
                  )}
                  <VideoPlayerViewport
                    props={props}
                    section={section}
                    variant="modern_minimal"
                    radiusStyle={{ borderRadius: theme.radiusPx }}
                    borderStyle={{ border: `1px solid ${theme.borderColor}` }}
                    aspectOverrideClass={
                      useCompactVideo ? 'max-w-xl mx-auto aspect-video' : 'w-full aspect-video'
                    }
                  />
                  {descText && (
                    <p
                      style={{ color: theme.mutedInkColor }}
                      className="text-xs sm:text-sm max-w-xl mx-auto"
                    >
                      {descText}
                    </p>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return (
              <CollectionHighlightsBand
                key={section.id}
                props={props}
                section={section}
                variant="modern_minimal"
                bandStyle={dividerStyle}
                index={idx}
              />
            );
          }
          if (section.type === 'promo_banner') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: theme.bannerBg, color: theme.bannerText }}
                className="w-full py-14 sm:py-20"
              >
                <PromoBannerInner props={props} section={section} centered variant="modern_minimal" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={dividerStyle}>
                <CompactMiniPhotoGallery
                  title={gSec.title}
                  description={gSec.description}
                  images={gSec.images}
                  backgroundColor={theme.canvasBg}
                  textColor={theme.inkColor}
                  theme={theme}
                />
              </section>
            );
          }
          if (section.type === 'custom_content') {
            const ctaLink = sanitizeWebLinkUrl(section.ctaUrl);
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={dividerStyle}
                className="w-full py-12 sm:py-16 px-4 sm:px-8"
              >
                <div className="max-w-2xl mx-auto text-center space-y-3">
                  {section.eyebrow && (
                    <div style={{ color: theme.mutedInkColor }} className="text-[11px] font-semibold uppercase tracking-[0.2em]">
                      {section.eyebrow}
                    </div>
                  )}
                  {section.heading && (
                    <h3 style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }} className="text-2xl sm:text-3xl">
                      {section.heading}
                    </h3>
                  )}
                  {section.body && (
                    <p style={{ color: theme.mutedInkColor }} className="text-sm sm:text-base leading-relaxed whitespace-pre-line">
                      {section.body}
                    </p>
                  )}
                  {section.ctaText && (
                    <div className="pt-2">
                      <SectionCtaControl
                        href={ctaLink}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: theme.accentColor, color: theme.accentTextOnAccent, borderRadius: theme.buttonRadiusPx }}
                        className="min-h-[40px] px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              </section>
            );
          }
          return null;
        })}

        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <div style={{ borderTop: `1px solid ${theme.borderColor}` }}>
            <CompactMiniPhotoGallery
              title={page.miniGallery.title}
              description={page.miniGallery.description}
              images={page.miniGallery.images}
              backgroundColor={theme.canvasBg}
              textColor={theme.inkColor}
              theme={theme}
            />
          </div>
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="modern_minimal" />
    </div>
  );
}

/* ============================================================================
 * 2. PREMIUM LUXURY — Dark Obsidian Left Atelier + 7-Col Tall Visual Right,
 *    Alternating Obsidian / Travertine Couture Bands, 2-Column Editorial Prose
 * ============================================================================ */
export function PremiumLuxuryLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  return (
    <div
      data-layout-template="premium_luxury"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="premium_luxury" />

      {/* HERO: Deep Obsidian 5/7 Asymmetric Atelier Split */}
      <section
        aria-label="Luxury Atelier Split Hero"
        style={{ backgroundColor: '#161310', color: '#FAF7F2' }}
        className="w-full border-b border-[#8C6226]/30"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 px-6 sm:px-10 py-12 sm:py-16 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              {cover.showCompanyName && cover.companyName && (
                <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.22em] text-[#D4A762] font-semibold">
                  <span className="w-6 h-px bg-[#D4A762]" />
                  <span>{cover.companyName}</span>
                </div>
              )}
              {cover.showHeading && cover.heading && (
                <h1
                  style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }}
                  className="text-3xl sm:text-4xl lg:text-5xl leading-[1.08] tracking-tight break-words"
                >
                  {cover.heading}
                </h1>
              )}
              {cover.showSubtitle && cover.subtitle && (
                <p className="text-sm text-[#D6CFC2] leading-relaxed">{cover.subtitle}</p>
              )}
              <HeroCoverCtaButton props={props} />
            </div>


          </div>

          <div className="lg:col-span-7 relative min-h-[320px] sm:min-h-[480px] lg:min-h-[560px] overflow-hidden bg-black">
            <BrandCoverSlideshowLayers props={props} />
            <div
              aria-hidden="true"
              className="absolute inset-0 z-[2] bg-gradient-to-r from-[#161310]/45 via-transparent to-transparent pointer-events-none"
            />
          </div>
        </div>
      </section>

      {/* SECTIONS: Alternating Travertine Ivory & Deep Obsidian Contrast Bands */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const isDarkBand = idx % 2 === 1;
          const bandBg = isDarkBand ? '#161310' : '#FAF7F2';
          const bandInk = isDarkBand ? '#FAF7F2' : '#1C1917';
          const bandMuted = isDarkBand ? '#C9BFA9' : '#57534E';
          const bandBorder = isDarkBand ? 'rgba(212,167,98,0.22)' : '#E2D9C8';

          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="premium_luxury" />;
          }
          if (section.type === 'heading_description') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: bandBg, color: bandInk, borderTop: `1px solid ${bandBorder}` }}
                className="w-full py-12 sm:py-18 px-4 sm:px-8"
              >
                <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-10 items-start">
                  <div className="md:col-span-5 space-y-2.5">
                    {section.eyebrow && (
                      <div className="text-[11px] uppercase tracking-[0.22em] text-[#B88946] font-semibold">
                        {section.eyebrow}
                      </div>
                    )}
                    {section.heading && (
                      <h2
                        style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }}
                        className="text-2xl sm:text-4xl leading-tight break-words"
                      >
                        {section.heading}
                      </h2>
                    )}
                  </div>
                  <div className="md:col-span-7 md:pt-4">
                    {section.description && (
                      <p style={{ color: bandMuted }} className="text-sm sm:text-base leading-loose whitespace-pre-line">
                        {section.description}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: bandBg, color: bandInk, borderTop: `1px solid ${bandBorder}` }}
                className="w-full py-12 sm:py-16 px-4 sm:px-8"
              >
                <div className="max-w-5xl mx-auto p-3 sm:p-6 border" style={{ borderColor: bandBorder }}>
                  <ImageSectionMedia section={section} radiusStyle={{ borderRadius: '2px' }} />
                  {section.caption && (
                    <p style={{ color: bandMuted }} className="text-xs italic mt-3 text-right">
                      {section.caption}
                    </p>
                  )}
                </div>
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
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: bandBg, color: bandInk, borderTop: `1px solid ${bandBorder}` }}
                className="w-full py-12 sm:py-16 px-4 sm:px-8"
              >
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className={`lg:col-span-7 ${section.layout === 'image_right' ? 'lg:order-2' : ''}`}>
                    {safeImg && (
                      <div style={{ borderColor: bandBorder }} className="aspect-[16/10] w-full overflow-hidden border">
                        <img src={safeImg} alt={section.heading || 'Luxury detail'} loading="lazy" className="w-full h-full object-cover block" />
                      </div>
                    )}
                  </div>
                  <div className="lg:col-span-5 space-y-4">
                    <div className="w-10 h-px bg-[#B88946]" />
                    {section.heading && (
                      <h3 style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }} className="text-2xl sm:text-3xl leading-snug">
                        {section.heading}
                      </h3>
                    )}
                    {section.body && (
                      <p style={{ color: bandMuted }} className="text-sm sm:text-base leading-relaxed whitespace-pre-line">
                        {section.body}
                      </p>
                    )}
                    {section.ctaText && (
                      <SectionCtaControl
                        href={safeCta}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: theme.buttonRadiusPx }}
                        className="min-h-[42px] px-5 py-2 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video' || section.type === 'video_text') {
            const vTitle = section.type === 'video' ? section.title : section.heading;
            const vBody = section.type === 'video' ? section.caption : section.body;
            const reverseOrder = section.type === 'video_text' && section.layout === 'video_right';
            return (
              <section
                key={section.id}
                style={{ backgroundColor: bandBg, color: bandInk, borderTop: `1px solid ${bandBorder}` }}
                className="w-full py-12 sm:py-16 px-4 sm:px-8"
              >
                <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className={`lg:col-span-8 ${reverseOrder ? 'lg:order-2' : ''}`}>
                    <VideoPlayerViewport
                      props={props}
                      section={section}
                      variant="premium_luxury"
                      borderStyle={{ border: `1px solid ${bandBorder}` }}
                      aspectOverrideClass="w-full aspect-video"
                    />
                  </div>
                  <div className="lg:col-span-4 space-y-3">
                    <div className="w-8 h-px bg-[#B88946]" />
                    {vTitle && (
                      <h3 style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }} className="text-xl sm:text-2xl">
                        {vTitle}
                      </h3>
                    )}
                    {vBody && (
                      <p style={{ color: bandMuted }} className="text-xs sm:text-sm leading-relaxed">
                        {vBody}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return (
              <CollectionHighlightsBand
                key={section.id}
                props={props}
                section={section}
                variant="premium_luxury"
                bandStyle={{ backgroundColor: bandBg, color: bandInk, borderTop: `1px solid ${bandBorder}` }}
                index={idx}
              />
            );
          }
          if (section.type === 'promo_banner') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: '#161310', color: '#FAF7F2', borderTop: `1px solid rgba(212,167,98,0.35)` }}
                className="w-full py-14 sm:py-20"
              >
                <PromoBannerInner props={props} section={section} variant="premium_luxury" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery
                  title={gSec.title}
                  description={gSec.description}
                  images={gSec.images}
                  backgroundColor={theme.canvasBg}
                  textColor={theme.inkColor}
                  theme={theme}
                />
              </section>
            );
          }
          if (section.type === 'custom_content') {
            const ctaLink = sanitizeWebLinkUrl(section.ctaUrl);
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: bandBg, color: bandInk, borderTop: `1px solid ${bandBorder}` }}
                className="w-full py-12 sm:py-16 px-4 sm:px-8"
              >
                <div className="max-w-4xl mx-auto text-center space-y-3">
                  {section.eyebrow && (
                    <div className="text-[11px] uppercase tracking-[0.22em] text-[#B88946] font-semibold">
                      {section.eyebrow}
                    </div>
                  )}
                  {section.heading && (
                    <h3 style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }} className="text-2xl sm:text-4xl">
                      {section.heading}
                    </h3>
                  )}
                  {section.body && (
                    <p style={{ color: bandMuted }} className="text-sm sm:text-base max-w-2xl mx-auto leading-loose">
                      {section.body}
                    </p>
                  )}
                  {section.ctaText && (
                    <div className="pt-2">
                      <SectionCtaControl
                        href={ctaLink}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: theme.buttonRadiusPx }}
                        className="min-h-[42px] px-6 py-2 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              </section>
            );
          }
          return null;
        })}

        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery
            title={page.miniGallery.title}
            description={page.miniGallery.description}
            images={page.miniGallery.images}
            backgroundColor={theme.canvasBg}
            textColor={theme.inkColor}
            theme={theme}
          />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="premium_luxury" />
    </div>
  );
}

/* ============================================================================
 * 3. EDITORIAL MAGAZINE — Broadsheet Masthead + Asymmetric 4/8 Cover +
 *    Left Margin Headline Rail with Multi-Column Editorial Copy
 * ============================================================================ */
export function EditorialMagazineLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  return (
    <div
      data-layout-template="editorial_magazine"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="editorial_magazine" />

      {/* HERO: Asymmetric 4/8 Broadsheet Feature Spread */}
      <header className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-12 border-b border-[#D6CFC2]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-4 flex flex-col justify-between gap-6 border-b lg:border-b-0 lg:border-r border-[#D6CFC2] pb-6 lg:pb-0 lg:pr-8">
            <div className="space-y-4">
              {cover.showCompanyName && cover.companyName && (
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#991B1B]">
                  {cover.companyName}
                </div>
              )}
              {cover.showHeading && cover.heading && (
                <h1
                  style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }}
                  className="text-3xl sm:text-4xl lg:text-5xl leading-[1.04] tracking-tight break-words"
                >
                  {cover.heading}
                </h1>
              )}
              <div className="w-16 border-t-2 border-[#991B1B]" />
              {cover.showSubtitle && cover.subtitle && (
                <p style={{ color: theme.mutedInkColor }} className="text-sm leading-relaxed">
                  {cover.subtitle}
                </p>
              )}
              <HeroCoverCtaButton props={props} />
            </div>


          </div>

          <div className="lg:col-span-8">
            <div className="relative aspect-[16/10] w-full overflow-hidden border border-[#D6CFC2] bg-stone-200">
              <BrandCoverSlideshowLayers props={props} />
            </div>
          </div>
        </div>
      </header>

      {/* SECTIONS: Asymmetric 12-Col Editorial Rail + Multi-Column Prose */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="editorial_magazine" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const eyebrow = section.eyebrow;
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                className="w-full py-10 sm:py-14 border-b border-[#D6CFC2]"
              >
                <div className="max-w-6xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10">
                  <div className="lg:col-span-4 space-y-2 border-t-2 border-[#111827] pt-3">
                    {eyebrow && (
                      <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#991B1B]">
                        {String(idx + 1).padStart(2, '0')} · {eyebrow}
                      </div>
                    )}
                    {title && (
                      <h2 style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-3xl font-bold leading-tight break-words">
                        {title}
                      </h2>
                    )}
                  </div>
                  <div className="lg:col-span-8 space-y-4">
                    {body && (
                      <p
                        style={{ color: theme.mutedInkColor }}
                        className="text-sm sm:text-base leading-relaxed md:columns-2 md:gap-8 whitespace-pre-line"
                      >
                        {body}
                      </p>
                    )}
                    {ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: '2px' }}
                        className="min-h-[40px] px-4 py-2 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                className="w-full py-10 border-b border-[#D6CFC2]"
              >
                <div className="max-w-6xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
                  <div className="lg:col-span-9">
                    <ImageSectionMedia section={section} borderStyle={{ border: '1px solid #D6CFC2' }} />
                  </div>
                  <div className="lg:col-span-3 border-t border-[#111827] pt-3">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-[#991B1B]">
                      Plate {String(idx + 1).padStart(2, '0')}
                    </div>
                    {section.caption && (
                      <p style={{ color: theme.mutedInkColor }} className="text-xs italic mt-1 leading-relaxed">
                        {section.caption}
                      </p>
                    )}
                  </div>
                </div>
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
                  props.sectionRefs.current[section.id] = el;
                }}
                className="w-full py-10 sm:py-14 border-b border-[#D6CFC2]"
              >
                <div className="max-w-6xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  <div className={`lg:col-span-7 ${section.layout === 'image_right' ? 'lg:order-2' : ''}`}>
                    {safeImg && (
                      <div className="aspect-[16/10] w-full overflow-hidden border border-[#D6CFC2]">
                        <img src={safeImg} alt={section.heading || 'Editorial photo'} loading="lazy" className="w-full h-full object-cover block" />
                      </div>
                    )}
                  </div>
                  <div className="lg:col-span-5 border-t-2 border-[#111827] pt-4 space-y-3">
                    {section.heading && (
                      <h3 style={{ fontFamily: theme.headingFont }} className="text-2xl font-bold leading-snug">
                        {section.heading}
                      </h3>
                    )}
                    {section.body && (
                      <p style={{ color: theme.mutedInkColor }} className="text-sm leading-relaxed whitespace-pre-line">
                        {section.body}
                      </p>
                    )}
                    {section.ctaText && (
                      <SectionCtaControl
                        href={safeCta}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: '2px' }}
                        className="min-h-[40px] px-4 py-2 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video' || section.type === 'video_text') {
            const vTitle = section.type === 'video' ? section.title : section.heading;
            const vDesc = section.type === 'video' ? section.caption : section.body;
            return (
              <section key={section.id} className="w-full py-10 border-b border-[#D6CFC2]">
                <div className="max-w-6xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-4 border-t-2 border-[#111827] pt-3 space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-[#991B1B]">Motion Feature</div>
                    {vTitle && <h3 style={{ fontFamily: theme.headingFont }} className="text-xl font-bold">{vTitle}</h3>}
                    {vDesc && <p style={{ color: theme.mutedInkColor }} className="text-xs leading-relaxed">{vDesc}</p>}
                  </div>
                  <div className="lg:col-span-8">
                    <VideoPlayerViewport
                      props={props}
                      section={section}
                      variant="editorial_magazine"
                      borderStyle={{ border: '1px solid #D6CFC2' }}
                      aspectOverrideClass="w-full aspect-video"
                    />
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return (
              <CollectionHighlightsBand
                key={section.id}
                props={props}
                section={section}
                variant="editorial_magazine"
                index={idx}
              />
            );
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: theme.bannerBg, color: theme.bannerText }} className="w-full py-12">
                <PromoBannerInner props={props} section={section} variant="editorial_magazine" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} className="border-b border-[#D6CFC2]">
                <CompactMiniPhotoGallery
                  title={gSec.title}
                  description={gSec.description}
                  images={gSec.images}
                  backgroundColor={theme.canvasBg}
                  textColor={theme.inkColor}
                  theme={theme}
                />
              </section>
            );
          }
          return null;
        })}

        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery
            title={page.miniGallery.title}
            description={page.miniGallery.description}
            images={page.miniGallery.images}
            backgroundColor={theme.canvasBg}
            textColor={theme.inkColor}
            theme={theme}
          />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="editorial_magazine" />
    </div>
  );
}

/* ============================================================================
 * 4. MODERN TECHNOLOGY — Dark Command Hero With Layered Right Bezel Viewport +
 *    Precision Hairline Modular Bento Grid & Monospace Section Indexing
 * ============================================================================ */
export function ModernTechnologyLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  const groupedBlocks: Array<{ kind: 'single'; section: WebPageSection; index: number } | { kind: 'bento_pair'; left: WebPageSection; right: WebPageSection; index: number }> = [];
  let i = 0;
  while (i < visibleSections.length) {
    const cur = visibleSections[i];
    const next = visibleSections[i + 1];
    const pairable = (t: WebPageSection['type']) => t === 'image' || t === 'custom_content' || t === 'video';
    if (next && pairable(cur.type) && pairable(next.type)) {
      groupedBlocks.push({ kind: 'bento_pair', left: cur, right: next, index: i });
      i += 2;
    } else {
      groupedBlocks.push({ kind: 'single', section: cur, index: i });
      i += 1;
    }
  }

  return (
    <div
      data-layout-template="modern_technology"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="modern_technology" />

      {/* HERO: Full-Width Technical Horizon With Layered Right-Side Viewport Bezel */}
      <header className="relative w-full overflow-hidden border-b border-slate-800 bg-[#090D16] py-10 sm:py-16">
        <div
          aria-hidden="true"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148,163,184,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.06) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
          className="absolute inset-0 pointer-events-none"
        />
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-5">
            {cover.showCompanyName && cover.companyName && (
              <span
                style={{ fontFamily: theme.monoFont }}
                className="inline-flex items-center gap-2 px-3 py-1 rounded bg-sky-500/10 border border-sky-400/30 text-[11px] font-bold uppercase tracking-widest text-sky-300"
              >
                {cover.companyName}
              </span>
            )}
            {cover.showHeading && cover.heading && (
              <h1
                style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }}
                className="text-3xl sm:text-5xl leading-[1.06] tracking-tight text-white break-words"
              >
                {cover.heading}
              </h1>
            )}
            {cover.showSubtitle && cover.subtitle && (
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                {cover.subtitle}
              </p>
            )}
            <div className="pt-2 space-y-3">
              <HeroCoverCtaButton props={props} />
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-2 sm:p-3">
              <div className="flex items-center justify-between px-2 pb-2 text-[10px] text-slate-400 font-mono">
                <span>LIVE SHOWCASE VIEWPORT</span>
                <span>{String(props.activeBannerIdx + 1).padStart(2, '0')} · {String(Math.max(1, props.bannerSlides.length)).padStart(2, '0')}</span>
              </div>
              <div className="relative aspect-[16/10] w-full rounded-lg overflow-hidden bg-slate-950 border border-slate-800">
                <BrandCoverSlideshowLayers props={props} />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* SECTIONS: Paired Bento Modules & Technical Rails */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {groupedBlocks.map((block) => {
          if (block.kind === 'bento_pair') {
            const renderBentoTile = (sec: WebPageSection, tileIdx: number, spanClass: string) => {
              if (sec.type === 'image') {
                return (
                  <div
                    key={sec.id}
                    ref={(el) => {
                      props.sectionRefs.current[sec.id] = el;
                    }}
                    className={`${spanClass} rounded-xl border border-slate-800 bg-[#0F172A] p-4 flex flex-col justify-between gap-3`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono text-sky-400">
                      <span>MODULE {String(tileIdx + 1).padStart(2, '0')}</span>
                      <span className="text-slate-400">VISUAL</span>
                    </div>
                    <ImageSectionMedia section={sec} radiusStyle={{ borderRadius: '8px' }} overrideAspectClass="aspect-[16/10] w-full overflow-hidden" />
                    {sec.caption && <p className="text-xs text-slate-300">{sec.caption}</p>}
                  </div>
                );
              }
              if (sec.type === 'video') {
                return (
                  <div
                    key={sec.id}
                    className={`${spanClass} rounded-xl border border-slate-800 bg-[#0F172A] p-4 flex flex-col justify-between gap-3`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono text-sky-400">
                      <span>MODULE {String(tileIdx + 1).padStart(2, '0')}</span>
                      <span className="text-slate-400">MOTION</span>
                    </div>
                    <VideoPlayerViewport props={props} section={sec} variant="modern_technology" radiusStyle={{ borderRadius: '8px' }} aspectOverrideClass="w-full aspect-video" />
                    {(sec.title || sec.caption) && (
                      <div>
                        {sec.title && <h3 className="text-sm font-bold text-white">{sec.title}</h3>}
                        {sec.caption && <p className="text-xs text-slate-400 mt-0.5">{sec.caption}</p>}
                      </div>
                    )}
                  </div>
                );
              }
              if (sec.type === 'custom_content') {
                const ctaUrl = sanitizeWebLinkUrl(sec.ctaUrl);
                return (
                  <div
                    key={sec.id}
                    ref={(el) => {
                      props.sectionRefs.current[sec.id] = el;
                    }}
                    className={`${spanClass} rounded-xl border border-slate-800 bg-[#111827] p-6 flex flex-col justify-between gap-4`}
                  >
                    <div className="space-y-3">
                      <div className="text-[10px] font-mono text-sky-400 uppercase tracking-widest">
                        {String(tileIdx + 1).padStart(2, '0')} · {sec.eyebrow || 'SPECIFICATION'}
                      </div>
                      {sec.heading && (
                        <h3 style={{ fontFamily: theme.headingFont }} className="text-xl sm:text-2xl font-bold text-white">
                          {sec.heading}
                        </h3>
                      )}
                      {sec.body && (
                        <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">{sec.body}</p>
                      )}
                    </div>
                    {sec.ctaText && (
                      <div>
                        <SectionCtaControl
                          href={ctaUrl}
                          label={sec.ctaText}
                          onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                          style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: theme.buttonRadiusPx }}
                          className="min-h-[40px] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        />
                      </div>
                    )}
                  </div>
                );
              }
              return null;
            };

            const swapSpan = (block.index / 2) % 2 === 1;
            return (
              <section key={`${block.left.id}_${block.right.id}`} className="w-full py-6 sm:py-8">
                <div className="max-w-6xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                  {renderBentoTile(block.left, block.index, swapSpan ? 'lg:col-span-5' : 'lg:col-span-7')}
                  {renderBentoTile(block.right, block.index + 1, swapSpan ? 'lg:col-span-7' : 'lg:col-span-5')}
                </div>
              </section>
            );
          }

          const { section, index } = block;
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="modern_technology" />;
          }
          if (section.type === 'heading_description') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                className="w-full py-10 sm:py-12 border-t border-slate-800/80"
              >
                <div className="max-w-6xl mx-auto px-4 sm:px-8 grid grid-cols-1 md:grid-cols-12 gap-4 items-baseline">
                  <div className="md:col-span-4 text-xs font-mono text-sky-400">
                    {String(index + 1).padStart(2, '0')} · {section.eyebrow || 'ARCHITECTURE'}
                  </div>
                  <div className="md:col-span-8 space-y-2">
                    {section.heading && (
                      <h2 style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-3xl font-bold text-white break-words">
                        {section.heading}
                      </h2>
                    )}
                    {section.description && (
                      <p className="text-sm sm:text-base text-slate-300 leading-relaxed whitespace-pre-line">
                        {section.description}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} className="w-full py-6">
                <div className="max-w-6xl mx-auto px-4 sm:px-8 space-y-2">
                  <div className="rounded-xl border border-slate-800 p-2 bg-[#0F172A]">
                    <ImageSectionMedia section={section} radiusStyle={{ borderRadius: '8px' }} />
                  </div>
                  {section.caption && <p className="text-xs text-slate-400 font-mono">{section.caption}</p>}
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaLink = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            const mediaFirst = isVideo
              ? (section as WebVideoTextSection).layout !== 'video_right'
              : section.layout !== 'image_right';
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                className="w-full py-8"
              >
                <div className="max-w-6xl mx-auto px-4 sm:px-8">
                  <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    <div className={`lg:col-span-7 ${!mediaFirst ? 'lg:order-2' : ''}`}>
                      {isVideo ? (
                        <VideoPlayerViewport props={props} section={section} variant="modern_technology" radiusStyle={{ borderRadius: '8px' }} aspectOverrideClass="w-full aspect-video" />
                      ) : (
                        safeImg && (
                          <div className="aspect-[16/10] w-full rounded-lg overflow-hidden border border-slate-800">
                            <img src={safeImg} alt={section.heading || 'Tech visual'} loading="lazy" className="w-full h-full object-cover block" />
                          </div>
                        )
                      )}
                    </div>
                    <div className="lg:col-span-5 space-y-3">
                      <div className="text-[11px] font-mono text-sky-400">SYSTEM {String(index + 1).padStart(2, '0')}</div>
                      {section.heading && <h3 style={{ fontFamily: theme.headingFont }} className="text-xl sm:text-2xl font-bold text-white">{section.heading}</h3>}
                      {section.body && <p className="text-sm text-slate-300 leading-relaxed">{section.body}</p>}
                      {!isVideo && section.ctaText && (
                        <SectionCtaControl
                          href={ctaLink}
                          label={section.ctaText}
                          onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                          style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: theme.buttonRadiusPx }}
                          className="min-h-[40px] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section key={section.id} className="w-full py-6">
                <div className="max-w-6xl mx-auto px-4 sm:px-8 space-y-2">
                  {section.title && <h3 className="text-base font-mono text-sky-300">{section.title}</h3>}
                  <VideoPlayerViewport
                    props={props}
                    section={section}
                    variant="modern_technology"
                    radiusStyle={{ borderRadius: '10px' }}
                    borderStyle={{ border: '1px solid #1E293B' }}
                    aspectOverrideClass="w-full aspect-[21/9] min-h-[220px]"
                  />
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return (
              <CollectionHighlightsBand
                key={section.id}
                props={props}
                section={section}
                variant="modern_technology"
                index={index}
              />
            );
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: '#111827', borderTop: '1px solid #1E293B' }} className="w-full py-12">
                <PromoBannerInner props={props} section={section} variant="modern_technology" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} className="border-t border-slate-800">
                <CompactMiniPhotoGallery
                  title={gSec.title}
                  description={gSec.description}
                  images={gSec.images}
                  backgroundColor={theme.canvasBg}
                  textColor={theme.inkColor}
                  theme={theme}
                />
              </section>
            );
          }
          if (section.type === 'custom_content') {
            const ctaUrl = sanitizeWebLinkUrl(section.ctaUrl);
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} className="w-full py-8">
                <div className="max-w-6xl mx-auto px-4 sm:px-8 rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-3">
                  {section.eyebrow && <div className="text-[11px] font-mono text-sky-400">{section.eyebrow}</div>}
                  {section.heading && <h3 style={{ fontFamily: theme.headingFont }} className="text-xl sm:text-2xl font-bold text-white">{section.heading}</h3>}
                  {section.body && <p className="text-sm text-slate-300 max-w-3xl">{section.body}</p>}
                  {section.ctaText && (
                    <SectionCtaControl
                      href={ctaUrl}
                      label={section.ctaText}
                      onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                      style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: theme.buttonRadiusPx }}
                      className="min-h-[40px] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    />
                  )}
                </div>
              </section>
            );
          }
          return null;
        })}

        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <div className="border-t border-slate-800">
            <CompactMiniPhotoGallery
              title={page.miniGallery.title}
              description={page.miniGallery.description}
              images={page.miniGallery.images}
              backgroundColor={theme.canvasBg}
              textColor={theme.inkColor}
              theme={theme}
            />
          </div>
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="modern_technology" />
    </div>
  );
}

/* ============================================================================
 * 5. BOLD CREATIVE — Oversized Top Poster Typography + Brutalist Staggered
 *    Hero Frame + Diagonal Left/Right Offset Creative Blocks
 * ============================================================================ */
export function BoldCreativeLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  return (
    <div
      data-layout-template="bold_creative"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="bold_creative" />

      {/* HERO: Full-Width Poster Type + Staggered Burnt-Orange Callout & Hard-Framed Photo */}
      <header className="max-w-6xl mx-auto px-4 sm:px-8 pt-8 sm:pt-12 pb-12 border-b-2 border-zinc-900">
        {cover.showCompanyName && cover.companyName && (
          <div className="inline-block bg-[#09090B] text-white px-3 py-1 text-[11px] font-black uppercase tracking-widest mb-4">
            {cover.companyName}
          </div>
        )}
        {cover.showHeading && cover.heading && (
          <h1
            style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }}
            className="text-4xl sm:text-6xl lg:text-7xl leading-[0.95] tracking-tighter mb-8 break-words"
          >
            {cover.heading}
          </h1>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[#C2410C] text-white p-5 sm:p-6 border-2 border-zinc-900 shadow-[5px_5px_0_#09090B] space-y-3">
              {cover.showSubtitle && cover.subtitle && (
                <p className="text-sm sm:text-base font-medium leading-relaxed">{cover.subtitle}</p>
              )}
              <HeroCoverCtaButton props={props} darkInvert />
            </div>


          </div>

          <div className="lg:col-span-7">
            <div className="relative aspect-[16/10] w-full border-2 border-zinc-900 shadow-[8px_8px_0_#09090B] overflow-hidden bg-zinc-200">
              <BrandCoverSlideshowLayers props={props} />
            </div>
          </div>
        </div>
      </header>

      {/* SECTIONS: Alternating Left / Right Staggered Creative Offsets */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const pushRight = idx % 2 === 1;
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="bold_creative" />;
          }
          if (section.type === 'heading_description') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                className="w-full py-10 sm:py-14 px-4 sm:px-8 border-b border-zinc-300"
              >
                <div className={`max-w-4xl ${pushRight ? 'ml-auto text-right' : 'mr-auto text-left'} space-y-2.5`}>
                  <div className="text-xs font-black uppercase tracking-widest text-[#C2410C]">
                    {String(idx + 1).padStart(2, '0')} · {section.eyebrow || 'STATEMENT'}
                  </div>
                  {section.heading && (
                    <h2 style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-extrabold leading-none break-words">
                      {section.heading}
                    </h2>
                  )}
                  {section.description && (
                    <p style={{ color: theme.mutedInkColor }} className="text-sm sm:text-base max-w-2xl inline-block leading-relaxed whitespace-pre-line">
                      {section.description}
                    </p>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                className="w-full py-8 sm:py-12 px-4 sm:px-8"
              >
                <div className={`max-w-4xl ${pushRight ? 'lg:ml-auto' : 'lg:mr-auto'} space-y-2.5`}>
                  <div className="border-2 border-zinc-900 shadow-[6px_6px_0_#09090B] overflow-hidden bg-white">
                    <ImageSectionMedia section={section} />
                  </div>
                  {section.caption && (
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-700">
                      — {section.caption}
                    </p>
                  )}
                </div>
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
                  props.sectionRefs.current[section.id] = el;
                }}
                className="w-full py-10 px-4 sm:px-8"
              >
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className={`lg:col-span-6 ${section.layout === 'image_right' ? 'lg:order-2' : ''}`}>
                    {safeImg && (
                      <div className="aspect-[4/3] w-full border-2 border-zinc-900 shadow-[6px_6px_0_#C2410C] overflow-hidden">
                        <img src={safeImg} alt={section.heading || 'Creative drop'} loading="lazy" className="w-full h-full object-cover block" />
                      </div>
                    )}
                  </div>
                  <div className="lg:col-span-6 bg-white border-2 border-zinc-900 p-6 sm:p-8 space-y-3">
                    {section.heading && (
                      <h3 style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-3xl font-extrabold leading-tight">
                        {section.heading}
                      </h3>
                    )}
                    {section.body && (
                      <p style={{ color: theme.mutedInkColor }} className="text-sm sm:text-base leading-relaxed whitespace-pre-line">
                        {section.body}
                      </p>
                    )}
                    {section.ctaText && (
                      <SectionCtaControl
                        href={safeCta}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: theme.accentColor, color: '#FFFFFF' }}
                        className="min-h-[42px] px-5 py-2 text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 border border-zinc-900 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video' || section.type === 'video_text') {
            const vTitle = section.type === 'video' ? section.title : section.heading;
            const vBody = section.type === 'video' ? section.caption : section.body;
            return (
              <section key={section.id} className="w-full py-10 px-4 sm:px-8">
                <div className="max-w-6xl mx-auto border-2 border-zinc-900 bg-[#09090B] text-white p-4 sm:p-6 shadow-[6px_6px_0_#C2410C] grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-7">
                    <VideoPlayerViewport props={props} section={section} variant="bold_creative" aspectOverrideClass="w-full aspect-video" />
                  </div>
                  <div className="lg:col-span-5 space-y-2.5">
                    <div className="text-[11px] font-black uppercase tracking-widest text-[#FB923C]">
                      Reel {String(idx + 1).padStart(2, '0')}
                    </div>
                    {vTitle && <h3 style={{ fontFamily: theme.headingFont }} className="text-xl sm:text-2xl font-extrabold">{vTitle}</h3>}
                    {vBody && <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">{vBody}</p>}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'custom_content') {
            const ctaUrl = sanitizeWebLinkUrl(section.ctaUrl);
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: '#09090B', color: '#FAFAFA' }}
                className="w-full py-12 sm:py-16 px-4 sm:px-8 my-4"
              >
                <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                  <div className="md:col-span-7 space-y-2">
                    {section.eyebrow && <div className="text-xs font-black uppercase tracking-widest text-[#FB923C]">{section.eyebrow}</div>}
                    {section.heading && <h3 style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-extrabold">{section.heading}</h3>}
                  </div>
                  <div className="md:col-span-5 space-y-3">
                    {section.body && <p className="text-sm text-zinc-300 leading-relaxed">{section.body}</p>}
                    {section.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: theme.accentColor, color: '#FFFFFF' }}
                        className="min-h-[40px] px-4 py-2 text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return (
              <CollectionHighlightsBand
                key={section.id}
                props={props}
                section={section}
                variant="bold_creative"
                index={idx}
              />
            );
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: '#09090B', color: '#FAFAFA' }} className="w-full py-12 border-y-2 border-zinc-900">
                <PromoBannerInner props={props} section={section} variant="bold_creative" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={theme.canvasBg} textColor={theme.inkColor} theme={theme} />
              </section>
            );
          }
          return null;
        })}

        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor={theme.canvasBg} textColor={theme.inkColor} theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="bold_creative" />
    </div>
  );
}

/* ============================================================================
 * 6. CLEAN BUSINESS — Balanced 50/50 Corporate Split Hero + Clean Structured
 *    Enterprise Two-Column Grids & Crisp Navy Accent Rules
 * ============================================================================ */
export function CleanBusinessLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  return (
    <div
      data-layout-template="clean_business"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="clean_business" />

      {/* HERO: Clean 50/50 Corporate Split on Mist Surface */}
      <header style={{ backgroundColor: '#F1F5F9', borderBottom: `1px solid ${theme.borderColor}` }} className="w-full py-10 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-2 gap-8 sm:gap-12 items-center">
          <div className="space-y-4">
            {cover.showCompanyName && cover.companyName && (
              <div style={{ color: theme.accentInkColor }} className="text-xs font-extrabold uppercase tracking-wider">
                {cover.companyName}
              </div>
            )}
            {cover.showHeading && cover.heading && (
              <h1 style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }} className="text-3xl sm:text-4xl lg:text-5xl leading-[1.1] tracking-tight text-slate-900 break-words">
                {cover.heading}
              </h1>
            )}
            {cover.showSubtitle && cover.subtitle && (
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                {cover.subtitle}
              </p>
            )}
            <div className="pt-2 space-y-3">
              <HeroCoverCtaButton props={props} />
            </div>
          </div>

          <div>
            <div style={{ borderRadius: theme.radiusPx, borderColor: theme.borderColor }} className="relative aspect-[16/10] w-full overflow-hidden border bg-white shadow-sm">
              <BrandCoverSlideshowLayers props={props} />
            </div>
          </div>
        </div>
      </header>

      {/* SECTIONS: Structured Alternating Clean White / Mist Slate Rows */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const isAlt = idx % 2 === 1;
          const bg = isAlt ? '#F8FAFC' : '#FFFFFF';
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="clean_business" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: bg, borderTop: `1px solid ${theme.borderColor}` }}
                className="w-full py-10 sm:py-14 px-4 sm:px-8"
              >
                <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  <div className="md:col-span-5 space-y-2">
                    <div style={{ backgroundColor: theme.accentColor }} className="w-10 h-1 rounded-full" />
                    {section.eyebrow && <div style={{ color: theme.accentInkColor }} className="text-[11px] font-bold uppercase tracking-wider">{section.eyebrow}</div>}
                    {title && <h2 style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }} className="text-2xl sm:text-3xl text-slate-900 break-words">{title}</h2>}
                  </div>
                  <div className="md:col-span-7 space-y-3">
                    {body && <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">{body}</p>}
                    {ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: theme.buttonRadiusPx }}
                        className="min-h-[40px] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bg, borderTop: `1px solid ${theme.borderColor}` }} className="w-full py-10 sm:py-14 px-4 sm:px-8">
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-8">
                    <ImageSectionMedia section={section} radiusStyle={{ borderRadius: theme.radiusPx }} borderStyle={{ border: `1px solid ${theme.borderColor}` }} overrideAspectClass="aspect-[16/9] w-full overflow-hidden" />
                  </div>
                  <div className="lg:col-span-4 space-y-2 border-t-2 border-[#1E40AF] pt-3">
                    <div style={{ color: theme.accentInkColor }} className="text-[11px] font-bold uppercase tracking-wider">
                      Specification Plate
                    </div>
                    {section.caption ? (
                      <p className="text-sm text-slate-600 leading-relaxed">{section.caption}</p>
                    ) : (
                      <p className="text-sm text-slate-600 leading-relaxed">
                        Verified hardware build detail and balanced studio inspection view.
                      </p>
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            const mediaFirst = isVideo ? (section as WebVideoTextSection).layout !== 'video_right' : section.layout !== 'image_right';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: bg, borderTop: `1px solid ${theme.borderColor}` }} className="w-full py-10 sm:py-14 px-4 sm:px-8">
                <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-12 items-center">
                  <div className={!mediaFirst ? 'md:order-2' : ''}>
                    {isVideo ? (
                      <VideoPlayerViewport props={props} section={section} variant="clean_business" radiusStyle={{ borderRadius: theme.radiusPx }} borderStyle={{ border: `1px solid ${theme.borderColor}` }} aspectOverrideClass="w-full aspect-[16/10]" />
                    ) : (
                      safeImg && (
                        <div style={{ borderRadius: theme.radiusPx, borderColor: theme.borderColor }} className="aspect-[16/10] w-full overflow-hidden border bg-white">
                          <img src={safeImg} alt={section.heading || 'Feature visual'} loading="lazy" className="w-full h-full object-cover block" />
                        </div>
                      )
                    )}
                  </div>
                  <div className="space-y-3">
                    <div style={{ backgroundColor: theme.accentColor }} className="w-8 h-0.5" />
                    {section.heading && <h3 style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }} className="text-xl sm:text-2xl text-slate-900">{section.heading}</h3>}
                    {section.body && <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">{section.body}</p>}
                    {!isVideo && section.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: theme.buttonRadiusPx }}
                        className="min-h-[40px] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section key={section.id} style={{ backgroundColor: bg, borderTop: `1px solid ${theme.borderColor}` }} className="w-full py-10 sm:py-14 px-4 sm:px-8">
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-8">
                    <VideoPlayerViewport props={props} section={section} variant="clean_business" radiusStyle={{ borderRadius: theme.radiusPx }} borderStyle={{ border: `1px solid ${theme.borderColor}` }} />
                  </div>
                  <div className="lg:col-span-4 space-y-2.5">
                    <div style={{ color: theme.accentInkColor }} className="text-[11px] font-bold uppercase tracking-wider">
                      Product Briefing
                    </div>
                    {section.title && <h3 style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }} className="text-xl text-slate-900">{section.title}</h3>}
                    {section.caption && <p className="text-sm text-slate-600 leading-relaxed">{section.caption}</p>}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return (
              <CollectionHighlightsBand
                key={section.id}
                props={props}
                section={section}
                variant="clean_business"
                bandStyle={{ backgroundColor: bg, borderTop: `1px solid ${theme.borderColor}` }}
              />
            );
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: theme.bannerBg, color: theme.bannerText }} className="w-full py-12">
                <PromoBannerInner props={props} section={section} variant="clean_business" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={bg} textColor={theme.inkColor} theme={theme} />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor={theme.canvasBg} textColor={theme.inkColor} theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="clean_business" />
    </div>
  );
}

/* ============================================================================
 * 7. FASHION SHOWCASE — Towering Full-Bleed Runway Cover + Two-Corner Editorial
 *    Typography & Left 3-Col Lookbook Annotation Rail / Right 9-Col Imagery
 * ============================================================================ */
export function FashionShowcaseLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  return (
    <div
      data-layout-template="fashion_showcase"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="fashion_showcase" />

      {/* HERO: Edge-to-Edge Towering Runway Hero with Top Spaced Wordmark + Corner Editorial Anchors */}
      <header className="relative w-full min-h-[72vh] sm:min-h-[80vh] overflow-hidden bg-neutral-900 text-white flex flex-col justify-between">
        <BrandCoverSlideshowLayers props={props} />
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[2] bg-gradient-to-t from-black/75 via-black/15 to-black/35 pointer-events-none"
        />

        <div className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-8 pt-6 text-center">
          {cover.showCompanyName && cover.companyName && (
            <span className="text-[11px] uppercase tracking-[0.32em] font-semibold text-white/90">
              {cover.companyName}
            </span>
          )}
        </div>

        <div className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-8 pb-8 sm:pb-12 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-7">
            {cover.showHeading && cover.heading && (
              <h1 style={{ fontFamily: theme.headingFont }} className="text-4xl sm:text-6xl lg:text-7xl font-bold leading-[0.98] tracking-tight break-words">
                {cover.heading}
              </h1>
            )}
          </div>
          <div className="md:col-span-5 md:text-right space-y-3">
            {cover.showSubtitle && cover.subtitle && (
              <p className="text-xs sm:text-sm text-neutral-200 leading-relaxed">{cover.subtitle}</p>
            )}
            <HeroCoverCtaButton props={props} darkInvert />
          </div>
        </div>
      </header>



      {/* SECTIONS: Asymmetric 3/9 Lookbook Editorial Spreads */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="fashion_showcase" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} className="w-full py-12 sm:py-18 px-4 sm:px-8">
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-baseline">
                  <div className="lg:col-span-3 text-[11px] uppercase tracking-[0.24em] text-neutral-500">
                    Look {String(idx + 1).padStart(2, '0')}
                  </div>
                  <div className="lg:col-span-7 space-y-3">
                    {title && <h2 style={{ fontFamily: theme.headingFont }} className="text-3xl sm:text-5xl font-bold leading-tight break-words">{title}</h2>}
                    {body && <p style={{ color: theme.mutedInkColor }} className="text-sm sm:text-base leading-loose whitespace-pre-line">{body}</p>}
                    {ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        className="min-h-[40px] px-5 py-2 bg-neutral-900 text-white text-xs uppercase tracking-[0.2em] font-semibold inline-flex items-center gap-2 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} className="w-full py-10 sm:py-14 px-4 sm:px-8">
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-3 space-y-1 pt-2 border-t border-neutral-300">
                    <div className="text-[10px] uppercase tracking-[0.25em] text-neutral-500">
                      Look {String(idx + 1).padStart(2, '0')}
                    </div>
                    {section.caption && <p style={{ color: theme.mutedInkColor }} className="text-xs leading-relaxed">{section.caption}</p>}
                  </div>
                  <div className="lg:col-span-9">
                    <ImageSectionMedia section={section} overrideAspectClass="aspect-[16/10] w-full overflow-hidden" />
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            const mediaFirst = isVideo ? (section as WebVideoTextSection).layout !== 'video_right' : section.layout !== 'image_right';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} className="w-full py-10 sm:py-14 px-4 sm:px-8">
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
                  <div className={`lg:col-span-8 ${!mediaFirst ? 'lg:order-2' : ''}`}>
                    {isVideo ? (
                      <VideoPlayerViewport props={props} section={section} variant="fashion_showcase" aspectOverrideClass="aspect-[4/3] w-full" />
                    ) : (
                      safeImg && (
                        <div className="aspect-[4/3] w-full overflow-hidden">
                          <img src={safeImg} alt={section.heading || 'Lookbook shot'} loading="lazy" className="w-full h-full object-cover block" />
                        </div>
                      )
                    )}
                  </div>
                  <div className="lg:col-span-4 space-y-3 border-t border-neutral-300 pt-4">
                    <div className="text-[10px] uppercase tracking-[0.24em] text-neutral-500">Editorial {String(idx + 1).padStart(2, '0')}</div>
                    {section.heading && <h3 style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-3xl font-bold leading-snug">{section.heading}</h3>}
                    {section.body && <p style={{ color: theme.mutedInkColor }} className="text-sm leading-relaxed whitespace-pre-line">{section.body}</p>}
                    {!isVideo && section.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        className="min-h-[40px] px-5 py-2 bg-neutral-900 text-white text-xs uppercase tracking-widest font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section key={section.id} className="w-full py-10 px-4 sm:px-8">
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-3 pt-2 border-t border-neutral-300 space-y-1">
                    <div className="text-[10px] uppercase tracking-[0.24em] text-neutral-500">Runway Film</div>
                    {section.title && <h3 style={{ fontFamily: theme.headingFont }} className="text-xl font-bold">{section.title}</h3>}
                    {section.caption && <p style={{ color: theme.mutedInkColor }} className="text-xs">{section.caption}</p>}
                  </div>
                  <div className="lg:col-span-9">
                    <VideoPlayerViewport props={props} section={section} variant="fashion_showcase" aspectOverrideClass="w-full aspect-[16/10]" />
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return (
              <CollectionHighlightsBand
                key={section.id}
                props={props}
                section={section}
                variant="fashion_showcase"
              />
            );
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: '#171717', color: '#F6F5F3' }} className="w-full py-14">
                <PromoBannerInner props={props} section={section} variant="fashion_showcase" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={theme.canvasBg} textColor={theme.inkColor} theme={theme} />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor={theme.canvasBg} textColor={theme.inkColor} theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="fashion_showcase" />
    </div>
  );
}

/* ============================================================================
 * 8. PRODUCT SHOWCASE — Cinematic Video-Led & Widescreen Dark Theater Flagship
 *    Full-Stage Theater Projection, Alternating Hardware Screening Rooms & Dark Dock
 * ============================================================================ */
export function ProductShowcaseLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  return (
    <div
      data-layout-template="product_showcase"
      style={{ backgroundColor: '#0B0C14', color: '#F8FAFC' }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="product_showcase" />

      {/* HERO: Widescreen Dark Cinema Flagship Projection + Integrated Bottom Action Dock */}
      <header className="w-full bg-[#0B0C14]">
        <div className="relative w-full min-h-[64vh] sm:min-h-[76vh] overflow-hidden flex items-end">
          <BrandCoverSlideshowLayers props={props} />
          <div
            aria-hidden="true"
            className="absolute inset-0 z-[2] bg-gradient-to-t from-[#0B0C14] via-[#0B0C14]/35 to-black/30 pointer-events-none"
          />

          <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-8 pb-10 sm:pb-14 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-8 space-y-3">
              {cover.showCompanyName && cover.companyName && (
                <div className="text-[11px] font-bold uppercase tracking-[0.26em] text-indigo-300">
                  {cover.companyName}
                </div>
              )}
              {cover.showHeading && cover.heading && (
                <h1
                  style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }}
                  className="text-3xl sm:text-5xl lg:text-6xl leading-[1.03] tracking-tight text-white break-words"
                >
                  {cover.heading}
                </h1>
              )}
              {cover.showSubtitle && cover.subtitle && (
                <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                  {cover.subtitle}
                </p>
              )}
            </div>
            <div className="lg:col-span-4 lg:flex lg:justify-end">
              <HeroCoverCtaButton props={props} darkInvert />
            </div>
          </div>
        </div>


      </header>

      {/* SECTIONS: Cinematic Dark Screening Stages & Inspection Plates */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const isAltRoom = idx % 2 === 1;
          const roomBg = isAltRoom ? '#111322' : '#0B0C14';

          if (section.type === 'full_image_screen') {
            return (
              <FullImageScreenSection
                key={section.id}
                props={props}
                section={section}
                variant="product_showcase"
              />
            );
          }
          if (section.type === 'horizontal_carousel') {
            return (
              <CollectionHighlightsBand
                key={section.id}
                props={props}
                section={section}
                variant="product_showcase"
                index={idx}
              />
            );
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: roomBg }}
                className="w-full py-12 sm:py-18 px-4 sm:px-8 border-t border-indigo-500/20"
              >
                <div className="max-w-4xl mx-auto text-center space-y-3.5">
                  {section.eyebrow && (
                    <div className="text-[11px] font-bold uppercase tracking-[0.26em] text-indigo-300">
                      {section.eyebrow}
                    </div>
                  )}
                  {title && (
                    <h2
                      style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }}
                      className="text-2xl sm:text-4xl text-white leading-tight break-words"
                    >
                      {title}
                    </h2>
                  )}
                  {body && (
                    <p className="text-sm sm:text-base text-slate-300 leading-relaxed whitespace-pre-line max-w-2xl mx-auto">
                      {body}
                    </p>
                  )}
                  {ctaText && (
                    <div className="pt-2">
                      <SectionCtaControl
                        href={ctaUrl}
                        label={ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{
                          backgroundColor: theme.accentColor,
                          color: '#FFFFFF',
                          borderRadius: theme.buttonRadiusPx,
                        }}
                        className="min-h-[42px] px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: roomBg }}
                className="w-full py-10 px-4 sm:px-8 border-t border-indigo-500/20"
              >
                <div className="max-w-6xl mx-auto rounded-2xl border border-indigo-500/30 bg-[#141627] p-3 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.22em] text-indigo-300">
                    <span>Cinema Frame {String(idx + 1).padStart(2, '0')}</span>
                    <span className="text-slate-400">Studio Exposure</span>
                  </div>
                  <ImageSectionMedia
                    section={section}
                    radiusStyle={{ borderRadius: '10px' }}
                    overrideAspectClass="aspect-[16/9] w-full overflow-hidden"
                  />
                  {section.caption && (
                    <p className="text-xs sm:text-sm text-slate-300">{section.caption}</p>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            const mediaFirst = isVideo
              ? (section as WebVideoTextSection).layout !== 'video_right'
              : section.layout !== 'image_right';
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: roomBg }}
                className="w-full py-10 sm:py-14 px-4 sm:px-8 border-t border-indigo-500/20"
              >
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className={`lg:col-span-7 ${!mediaFirst ? 'lg:order-2' : ''}`}>
                    {isVideo ? (
                      <VideoPlayerViewport
                        props={props}
                        section={section}
                        variant="product_showcase"
                        radiusStyle={{ borderRadius: '12px' }}
                        aspectOverrideClass="aspect-video w-full"
                      />
                    ) : (
                      safeImg && (
                        <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-black border border-indigo-500/30">
                          <img
                            src={safeImg}
                            alt={section.heading || 'Product flagship highlight'}
                            loading="lazy"
                            className="w-full h-full object-cover block"
                          />
                        </div>
                      )
                    )}
                  </div>
                  <div className="lg:col-span-5 space-y-3.5 rounded-2xl bg-[#141627] border border-indigo-500/25 p-6 sm:p-8">
                    <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-indigo-300">
                      Flagship Stage {String(idx + 1).padStart(2, '0')}
                    </div>
                    {section.heading && (
                      <h3
                        style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }}
                        className="text-2xl sm:text-3xl font-bold text-white leading-tight break-words"
                      >
                        {section.heading}
                      </h3>
                    )}
                    {section.body && (
                      <p className="text-sm sm:text-base text-slate-300 leading-relaxed whitespace-pre-line">
                        {section.body}
                      </p>
                    )}
                    {!isVideo && section.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{
                          backgroundColor: theme.accentColor,
                          color: '#FFFFFF',
                          borderRadius: theme.buttonRadiusPx,
                        }}
                        className="min-h-[42px] px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section
                key={section.id}
                style={{ backgroundColor: roomBg }}
                className="w-full py-10 sm:py-14 px-4 sm:px-8 border-t border-indigo-500/20"
              >
                <div className="max-w-6xl mx-auto space-y-3">
                  <VideoPlayerViewport
                    props={props}
                    section={section}
                    variant="product_showcase"
                    radiusStyle={{ borderRadius: '12px' }}
                    aspectOverrideClass="w-full aspect-[21/9] min-h-[220px]"
                  />
                  {(section.title || section.caption) && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                      {section.title && (
                        <h3
                          style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }}
                          className="text-lg sm:text-xl text-white"
                        >
                          {section.title}
                        </h3>
                      )}
                      {section.caption && (
                        <p className="text-xs sm:text-sm text-slate-400">{section.caption}</p>
                      )}
                    </div>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'promo_banner') {
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                style={{ backgroundColor: '#141627', color: '#FFFFFF' }}
                className="w-full py-12 border-y border-indigo-500/30"
              >
                <PromoBannerInner props={props} section={section} variant="product_showcase" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section
                key={section.id}
                ref={(el) => {
                  props.sectionRefs.current[section.id] = el;
                }}
                className="border-t border-indigo-500/20"
              >
                <CompactMiniPhotoGallery
                  title={gSec.title}
                  description={gSec.description}
                  images={gSec.images}
                  backgroundColor="#0B0C14"
                  textColor="#FFFFFF"
                  theme={theme}
                />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <div className="border-t border-indigo-500/20">
            <CompactMiniPhotoGallery
              title={page.miniGallery.title}
              description={page.miniGallery.description}
              images={page.miniGallery.images}
              backgroundColor="#0B0C14"
              textColor="#FFFFFF"
              theme={theme}
            />
          </div>
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="product_showcase" />
    </div>
  );
}

/* ============================================================================
 * 9. MODERN MAGAZINE — 3-Tile Magazine Cover Mosaic + Mixed-Size Editorial
 *    Image & Feature Grids (8/4 & 5/7 Collage Rhythm)
 * ============================================================================ */
export function ModernMagazineLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, bannerSlides, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;
  const sideThumbUrl =
    bannerSlides[1]?.imageUrl ||
    bannerSlides[0]?.imageUrl ||
    theme.sampleSecondaryImage;

  const mosaicRows: Array<
    | { kind: 'single'; section: WebPageSection; index: number }
    | { kind: 'mosaic_pair'; first: WebPageSection; second: WebPageSection; index: number }
  > = [];
  let idxPtr = 0;
  while (idxPtr < visibleSections.length) {
    const first = visibleSections[idxPtr];
    const second = visibleSections[idxPtr + 1];
    const isGridFriendly = (s: WebPageSection) =>
      s.type === 'image' || s.type === 'custom_content' || s.type === 'video';
    if (second && isGridFriendly(first) && isGridFriendly(second)) {
      mosaicRows.push({ kind: 'mosaic_pair', first, second, index: idxPtr });
      idxPtr += 2;
    } else {
      mosaicRows.push({ kind: 'single', section: first, index: idxPtr });
      idxPtr += 1;
    }
  }

  return (
    <div
      data-layout-template="modern_magazine"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="modern_magazine" />

      {/* HERO: 3-Tile Asymmetric Magazine Cover Mosaic */}
      <header className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 sm:pt-10 pb-10 border-b border-stone-300">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7 relative min-h-[300px] sm:min-h-[460px] rounded-lg overflow-hidden border border-stone-300 bg-stone-200">
            <BrandCoverSlideshowLayers props={props} />
            {cover.showCompanyName && cover.companyName && (
              <div className="relative z-10 m-4 inline-block px-3 py-1 rounded bg-[#F9F8F6]/95 text-[#1C1917] text-[10px] font-bold uppercase tracking-widest">
                {cover.companyName}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 flex flex-col gap-4">
            <div style={{ backgroundColor: '#292524', color: '#FAFAF9' }} className="flex-1 rounded-lg p-6 sm:p-7 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">
                  Journal Cover Story
                </span>
                {cover.showHeading && cover.heading && (
                  <h1 style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-semibold leading-tight break-words">
                    {cover.heading}
                  </h1>
                )}
                {cover.showSubtitle && cover.subtitle && (
                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">{cover.subtitle}</p>
                )}
              </div>
              <HeroCoverCtaButton props={props} />
            </div>


          </div>
        </div>
      </header>

      {/* SECTIONS: Mixed-Scale Magazine Mosaic Grids */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {mosaicRows.map((row) => {
          if (row.kind === 'mosaic_pair') {
            const renderCell = (sec: WebPageSection, colSpan: string) => {
              if (sec.type === 'image') {
                return (
                  <div key={sec.id} ref={(el) => { props.sectionRefs.current[sec.id] = el; }} className={`${colSpan} space-y-2`}>
                    <ImageSectionMedia section={sec} radiusStyle={{ borderRadius: theme.radiusPx }} overrideAspectClass="aspect-[16/10] w-full overflow-hidden" />
                    {sec.caption && <p style={{ color: theme.mutedInkColor }} className="text-xs italic">{sec.caption}</p>}
                  </div>
                );
              }
              if (sec.type === 'video') {
                return (
                  <div key={sec.id} className={`${colSpan} space-y-2`}>
                    <VideoPlayerViewport props={props} section={sec} variant="modern_magazine" radiusStyle={{ borderRadius: theme.radiusPx }} aspectOverrideClass="w-full aspect-[16/10]" />
                    {sec.title && <h3 style={{ fontFamily: theme.headingFont }} className="text-base font-semibold">{sec.title}</h3>}
                  </div>
                );
              }
              if (sec.type === 'custom_content') {
                const ctaUrl = sanitizeWebLinkUrl(sec.ctaUrl);
                return (
                  <div key={sec.id} ref={(el) => { props.sectionRefs.current[sec.id] = el; }} className={`${colSpan} rounded-lg bg-[#F1EFEA] border border-stone-300 p-6 flex flex-col justify-between gap-3`}>
                    <div className="space-y-2">
                      {sec.eyebrow && <div className="text-[10px] font-bold uppercase tracking-widest text-[#92400E]">{sec.eyebrow}</div>}
                      {sec.heading && <h3 style={{ fontFamily: theme.headingFont }} className="text-xl sm:text-2xl font-semibold">{sec.heading}</h3>}
                      {sec.body && <p style={{ color: theme.mutedInkColor }} className="text-sm leading-relaxed">{sec.body}</p>}
                    </div>
                    {sec.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={sec.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: theme.buttonRadiusPx }}
                        className="min-h-[38px] px-4 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 self-start cursor-pointer"
                      />
                    )}
                  </div>
                );
              }
              return null;
            };
            const flipCols = (row.index / 2) % 2 === 1;
            return (
              <section key={`${row.first.id}_${row.second.id}`} className="w-full py-8 px-4 sm:px-8 border-b border-stone-200">
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                  {renderCell(row.first, flipCols ? 'lg:col-span-5' : 'lg:col-span-7')}
                  {renderCell(row.second, flipCols ? 'lg:col-span-7' : 'lg:col-span-5')}
                </div>
              </section>
            );
          }

          const { section, index } = row;
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="modern_magazine" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} className="w-full py-10 px-4 sm:px-8 border-b border-stone-200">
                <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  <div className="md:col-span-4 space-y-1">
                    <span className="text-xs font-bold uppercase tracking-widest text-[#B45309]">
                      Issue Note {String(index + 1).padStart(2, '0')}
                    </span>
                    {section.eyebrow && <div className="text-[11px] text-stone-500 uppercase">{section.eyebrow}</div>}
                  </div>
                  <div className="md:col-span-8 space-y-3">
                    {title && <h2 style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-4xl font-semibold leading-tight break-words">{title}</h2>}
                    {body && <p style={{ color: theme.mutedInkColor }} className="text-sm sm:text-base leading-relaxed whitespace-pre-line">{body}</p>}
                    {ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: theme.buttonRadiusPx }}
                        className="min-h-[40px] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} className="w-full py-8 px-4 sm:px-8 border-b border-stone-200">
                <div className="max-w-6xl mx-auto space-y-2.5">
                  <ImageSectionMedia section={section} radiusStyle={{ borderRadius: theme.radiusPx }} />
                  {section.caption && <p style={{ color: theme.mutedInkColor }} className="text-xs italic">{section.caption}</p>}
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            const mediaFirst = isVideo ? (section as WebVideoTextSection).layout !== 'video_right' : section.layout !== 'image_right';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} className="w-full py-10 px-4 sm:px-8 border-b border-stone-200">
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className={`lg:col-span-7 ${!mediaFirst ? 'lg:order-2' : ''}`}>
                    {isVideo ? (
                      <VideoPlayerViewport props={props} section={section} variant="modern_magazine" radiusStyle={{ borderRadius: theme.radiusPx }} aspectOverrideClass="w-full aspect-[16/10]" />
                    ) : (
                      safeImg && (
                        <div className="aspect-[16/10] w-full rounded-lg overflow-hidden border border-stone-300">
                          <img src={safeImg} alt={section.heading || 'Journal story'} loading="lazy" className="w-full h-full object-cover block" />
                        </div>
                      )
                    )}
                  </div>
                  <div className="lg:col-span-5 space-y-3">
                    {section.heading && <h3 style={{ fontFamily: theme.headingFont }} className="text-2xl sm:text-3xl font-semibold">{section.heading}</h3>}
                    {section.body && <p style={{ color: theme.mutedInkColor }} className="text-sm sm:text-base leading-relaxed whitespace-pre-line">{section.body}</p>}
                    {!isVideo && section.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: theme.buttonRadiusPx }}
                        className="min-h-[40px] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section key={section.id} className="w-full py-8 px-4 sm:px-8 border-b border-stone-200">
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-8">
                    <VideoPlayerViewport props={props} section={section} variant="modern_magazine" radiusStyle={{ borderRadius: theme.radiusPx }} aspectOverrideClass="w-full aspect-video" />
                  </div>
                  <div className="lg:col-span-4 space-y-2 border-t-2 border-[#B45309] pt-3">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-[#B45309]">Journal Reel</div>
                    {section.title && <h3 style={{ fontFamily: theme.headingFont }} className="text-xl font-semibold">{section.title}</h3>}
                    {section.caption && <p style={{ color: theme.mutedInkColor }} className="text-xs italic">{section.caption}</p>}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return (
              <CollectionHighlightsBand
                key={section.id}
                props={props}
                section={section}
                variant="modern_magazine"
              />
            );
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: theme.bannerBg, color: theme.bannerText }} className="w-full py-12">
                <PromoBannerInner props={props} section={section} variant="modern_magazine" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={theme.canvasBg} textColor={theme.inkColor} theme={theme} />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor={theme.canvasBg} textColor={theme.inkColor} theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="modern_magazine" />
    </div>
  );
}

/* ============================================================================
 * 10. ELEGANT BRAND WEBSITE — Framed Wide Banner With Floating Overlapping Pearl
 *     Signature Nameplate, Deep Emerald Actions & Spacious 60/40 Atelier Flow
 * ============================================================================ */
export function ElegantBrandLayout(props: WebPageLayoutRenderProps) {
  const { page, theme, visibleSections, CompactMiniPhotoGallery } = props;
  const cover = page.brandCover;

  return (
    <div
      data-layout-template="elegant_brand"
      style={{ backgroundColor: theme.canvasBg, color: theme.inkColor }}
      className="w-full"
    >
      <WebsiteTopNavigation props={props} variant="elegant_brand" />

      {/* HERO: Architectural Banner With Overlapping Bottom Pearl Nameplate */}
      <header className="w-full pt-4 sm:pt-8 pb-12 px-4 sm:px-8 border-b border-[#DDE3E0]">
        <div className="max-w-6xl mx-auto">
          <div className="relative aspect-[16/8] min-h-[260px] w-full rounded-xl overflow-hidden border border-[#DDE3E0] bg-[#132A2E]">
            <BrandCoverSlideshowLayers props={props} />
          </div>

          <div
            style={{ backgroundColor: '#FDFCFB', borderColor: '#DDE3E0' }}
            className="relative z-10 -mt-10 sm:-mt-16 max-w-2xl mx-auto rounded-xl border px-6 sm:px-10 py-6 sm:py-8 text-center space-y-3"
          >
            {cover.showCompanyName && cover.companyName && (
              <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#0F766E]">
                {cover.companyName}
              </div>
            )}
            {cover.showHeading && cover.heading && (
              <h1 style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }} className="text-2xl sm:text-4xl lg:text-5xl leading-tight text-slate-900 break-words">
                {cover.heading}
              </h1>
            )}
            <div className="w-12 h-px bg-[#0F766E] mx-auto" />
            {cover.showSubtitle && cover.subtitle && (
              <p className="text-xs sm:text-base text-slate-600 leading-relaxed max-w-xl mx-auto">
                {cover.subtitle}
              </p>
            )}
            <div className="pt-2 flex flex-col items-center gap-3">
              <HeroCoverCtaButton props={props} />
            </div>
          </div>
        </div>
      </header>

      {/* SECTIONS: Spacious Signature Atelier Storytelling */}
      <div ref={props.sectionsContainerRef} className="w-full">
        {visibleSections.map((section, idx) => {
          const isPearlTint = idx % 2 === 1;
          const secBg = isPearlTint ? theme.altSurfaceBg : theme.canvasBg;
          if (section.type === 'full_image_screen') {
            return <FullImageScreenSection key={section.id} props={props} section={section} variant="elegant_brand" />;
          }
          if (section.type === 'heading_description' || section.type === 'custom_content') {
            const title = section.heading;
            const body = section.type === 'heading_description' ? section.description : section.body;
            const ctaText = section.type === 'custom_content' ? section.ctaText : '';
            const ctaUrl = section.type === 'custom_content' ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: secBg, borderTop: `1px solid ${theme.borderColor}` }} className="w-full py-12 sm:py-18 px-4 sm:px-8">
                <div className="max-w-3xl mx-auto text-center space-y-3.5">
                  {section.eyebrow && <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#0F766E]">{section.eyebrow}</div>}
                  {title && <h2 style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }} className="text-2xl sm:text-4xl text-slate-900 break-words">{title}</h2>}
                  {body && <p style={{ color: theme.mutedInkColor }} className="text-sm sm:text-base leading-loose whitespace-pre-line">{body}</p>}
                  {ctaText && (
                    <div className="pt-2">
                      <SectionCtaControl
                        href={ctaUrl}
                        label={ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: theme.buttonRadiusPx }}
                        className="min-h-[42px] px-6 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              </section>
            );
          }
          if (section.type === 'image') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: secBg, borderTop: `1px solid ${theme.borderColor}` }} className="w-full py-12 sm:py-16 px-4 sm:px-8">
                <div className="max-w-5xl mx-auto space-y-3 text-center">
                  <ImageSectionMedia section={section} radiusStyle={{ borderRadius: theme.radiusPx }} borderStyle={{ border: `1px solid ${theme.borderColor}` }} overrideAspectClass="aspect-[16/9] w-full overflow-hidden" />
                  <div className="w-10 h-px bg-[#0F766E] mx-auto" />
                  {section.caption && <p style={{ color: theme.mutedInkColor }} className="text-xs italic">{section.caption}</p>}
                </div>
              </section>
            );
          }
          if (section.type === 'image_text' || section.type === 'video_text') {
            const isVideo = section.type === 'video_text';
            const ctaUrl = !isVideo ? sanitizeWebLinkUrl(section.ctaUrl) : '';
            const safeImg = !isVideo ? sanitizeWebMediaUrl(section.imageUrl) : '';
            const mediaRight = isVideo
              ? (section as WebVideoTextSection).layout === 'video_right'
              : section.layout !== 'image_left';
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: secBg, borderTop: `1px solid ${theme.borderColor}` }} className="w-full py-12 sm:py-18 px-4 sm:px-8">
                {/* Signature 60/40 Atelier Split */}
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                  <div className={`lg:col-span-7 ${mediaRight ? 'lg:order-2' : ''}`}>
                    {isVideo ? (
                      <VideoPlayerViewport props={props} section={section} variant="elegant_brand" radiusStyle={{ borderRadius: theme.radiusPx }} borderStyle={{ border: `1px solid ${theme.borderColor}` }} aspectOverrideClass="w-full aspect-[16/10]" />
                    ) : (
                      safeImg && (
                        <div style={{ borderRadius: theme.radiusPx, borderColor: theme.borderColor }} className="aspect-[16/10] w-full overflow-hidden border">
                          <img src={safeImg} alt={section.heading || 'Signature frame'} loading="lazy" className="w-full h-full object-cover block" />
                        </div>
                      )
                    )}
                  </div>
                  <div className="lg:col-span-5 space-y-3">
                    <div className="w-8 h-px bg-[#0F766E]" />
                    {section.heading && <h3 style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }} className="text-2xl sm:text-3xl text-slate-900">{section.heading}</h3>}
                    {section.body && <p style={{ color: theme.mutedInkColor }} className="text-sm sm:text-base leading-relaxed whitespace-pre-line">{section.body}</p>}
                    {!isVideo && section.ctaText && (
                      <SectionCtaControl
                        href={ctaUrl}
                        label={section.ctaText}
                        onCatalogFallback={() => props.onCtaAction('open_catalog', '')}
                        style={{ backgroundColor: theme.accentColor, color: '#FFFFFF', borderRadius: theme.buttonRadiusPx }}
                        className="min-h-[42px] px-5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      />
                    )}
                  </div>
                </div>
              </section>
            );
          }
          if (section.type === 'video') {
            return (
              <section key={section.id} style={{ backgroundColor: secBg, borderTop: `1px solid ${theme.borderColor}` }} className="w-full py-12 px-4 sm:px-8">
                <div className="max-w-5xl mx-auto space-y-3 text-center">
                  {section.title && <h3 style={{ fontFamily: theme.headingFont, fontWeight: theme.headingWeight }} className="text-xl sm:text-2xl">{section.title}</h3>}
                  <VideoPlayerViewport props={props} section={section} variant="elegant_brand" radiusStyle={{ borderRadius: theme.radiusPx }} borderStyle={{ border: `1px solid ${theme.borderColor}` }} aspectOverrideClass="w-full aspect-[21/9]" />
                  {section.caption && <p style={{ color: theme.mutedInkColor }} className="text-xs italic">{section.caption}</p>}
                </div>
              </section>
            );
          }
          if (section.type === 'horizontal_carousel') {
            return (
              <CollectionHighlightsBand
                key={section.id}
                props={props}
                section={section}
                variant="elegant_brand"
                bandStyle={{ backgroundColor: secBg, borderTop: `1px solid ${theme.borderColor}` }}
              />
            );
          }
          if (section.type === 'promo_banner') {
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ backgroundColor: '#132A2E', color: '#FDFCFB' }} className="w-full py-14">
                <PromoBannerInner props={props} section={section} centered variant="elegant_brand" />
              </section>
            );
          }
          if (section.type === 'photo_gallery') {
            const gSec = section as WebPhotoGallerySection;
            return (
              <section key={section.id} ref={(el) => { props.sectionRefs.current[section.id] = el; }} style={{ borderTop: `1px solid ${theme.borderColor}` }}>
                <CompactMiniPhotoGallery title={gSec.title} description={gSec.description} images={gSec.images} backgroundColor={secBg} textColor={theme.inkColor} theme={theme} />
              </section>
            );
          }
          return null;
        })}
        {page.miniGallery?.enabled && page.miniGallery.images.length > 0 && (
          <CompactMiniPhotoGallery title={page.miniGallery.title} description={page.miniGallery.description} images={page.miniGallery.images} backgroundColor={theme.canvasBg} textColor={theme.inkColor} theme={theme} />
        )}
      </div>

      <WebsiteBottomFooter props={props} variant="elegant_brand" />
    </div>
  );
}

/* ============================================================================
 * LAYOUT ROUTER MAP — Independent Component Dispatch for Every Style ID
 * ============================================================================ */
const LAYOUT_COMPONENTS: Record<WebPageDesignStyleId, React.ComponentType<WebPageLayoutRenderProps>> = {
  default: DefaultStandardLayout,
  modern_minimal: ModernMinimalLayout,
  premium_luxury: PremiumLuxuryLayout,
  editorial_magazine: EditorialMagazineLayout,
  modern_technology: ModernTechnologyLayout,
  bold_creative: BoldCreativeLayout,
  clean_business: CleanBusinessLayout,
  fashion_showcase: FashionShowcaseLayout,
  product_showcase: ProductShowcaseLayout,
  modern_magazine: ModernMagazineLayout,
  elegant_brand: ElegantBrandLayout,
};

export function WebPageStructuredRenderer({
  styleId,
  layoutProps,
}: {
  styleId: WebPageDesignStyleId;
  layoutProps: WebPageLayoutRenderProps;
}) {
  const LayoutComponent = LAYOUT_COMPONENTS[styleId] || DefaultStandardLayout;
  return <LayoutComponent {...layoutProps} />;
}
