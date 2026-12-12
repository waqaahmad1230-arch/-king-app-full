import type {
  BrandBannerHeight,
  BrandCoverConfig,
  BrandCoverCtaActionType,
  BrandCoverImageFit,
  BrandCoverImagePosition,
  BrandCoverTextAlign,
  BrandCoverTextPlacement,
  CompanyBrandBannerPhoto,
  HorizontalCarouselCardItem,
  MiniGalleryPhotoItem,
  MiniPlayerConfig,
  MiniPlayerSize,
  PageMiniGalleryConfig,
  VideoAspectMode,
  WebCarousel,
  WebCarouselItem,
  WebCarouselPage,
  WebCarouselSystemState,
  WebPageSection,
  WebPageSectionType,
} from '../types/webCarousel.ts';

export const MAX_COMPANY_BRAND_BANNER_PHOTOS = 5;
export const MAX_FULL_IMAGE_SCREEN_ITEMS = 4;

const VALID_BANNER_HEIGHTS = new Set<BrandBannerHeight>(['compact', 'medium', 'tall', 'hero']);
const VALID_IMAGE_POSITIONS = new Set<BrandCoverImagePosition>([
  'center',
  'top',
  'bottom',
  'left',
  'right',
]);
const VALID_IMAGE_FITS = new Set<BrandCoverImageFit>(['cover', 'contain']);
const VALID_TEXT_ALIGNS = new Set<BrandCoverTextAlign>(['left', 'center', 'right']);
const VALID_TEXT_PLACEMENTS = new Set<BrandCoverTextPlacement>(['top', 'center', 'bottom']);
const VALID_CTA_ACTIONS = new Set<BrandCoverCtaActionType>([
  'none',
  'scroll_to_sections',
  'open_catalog',
  'external_url',
  'whatsapp',
  'scroll_to_section',
]);
const VALID_SECTION_TYPES = new Set<WebPageSectionType>([
  'image',
  'full_image_screen',
  'video',
  'image_text',
  'video_text',
  'heading_description',
  'promo_banner',
  'horizontal_carousel',
  'photo_gallery',
  'custom_content',
]);
const VALID_MINI_PLAYER_SIZES = new Set<MiniPlayerSize>(['compact', 'medium', 'large']);
const VALID_VIDEO_ASPECT_MODES = new Set<VideoAspectMode>(['compact', 'standard', 'immersive']);

export function sanitizeWebMediaUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('blob:') ||
    lower.startsWith('data:') ||
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return '';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export function sanitizeWebLinkUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('blob:') ||
    lower.startsWith('file:')
  ) {
    return '';
  }
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) {
    return trimmed.slice(0, 500);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
      return parsed.toString().slice(0, 1000);
    }
    return '';
  } catch {
    return '';
  }
}

function cleanText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, maxLen);
}

function cleanColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) {
    return trimmed;
  }
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\)$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export function sanitizeCompanyBrandBannerPhoto(
  raw: unknown,
  idx: number
): CompanyBrandBannerPhoto | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<CompanyBrandBannerPhoto>;
  const imageUrl = sanitizeWebMediaUrl(item.imageUrl);
  if (!imageUrl) return null;
  return {
    id: cleanText(item.id, 80, `cb_banner_${idx + 1}`),
    imageUrl,
    order: Number.isFinite(Number(item.order)) ? Number(item.order) : idx + 1,
    enabled: item.enabled !== false,
    alt: cleanText(item.alt, 140, ''),
    ...(VALID_IMAGE_POSITIONS.has(item.objectPosition as BrandCoverImagePosition)
      ? { objectPosition: item.objectPosition as BrandCoverImagePosition }
      : {}),
  };
}

export function resolveActiveBrandBannerSlides(
  cover: Pick<BrandCoverConfig, 'bannerPhotos' | 'imageUrl' | 'heading' | 'imagePosition'>,
  fallbackTitle = 'Brand Showcase'
): Array<{
  id: string;
  imageUrl: string;
  alt: string;
  objectPosition: BrandCoverImagePosition;
}> {
  const photos = Array.isArray(cover.bannerPhotos) ? cover.bannerPhotos : [];
  const enabledSlides = photos
    .filter((item) => item && item.enabled !== false && Boolean(sanitizeWebMediaUrl(item.imageUrl)))
    .slice()
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0))
    .slice(0, MAX_COMPANY_BRAND_BANNER_PHOTOS)
    .map((item) => ({
      id: item.id,
      imageUrl: sanitizeWebMediaUrl(item.imageUrl),
      alt: item.alt || cover.heading || fallbackTitle,
      objectPosition: VALID_IMAGE_POSITIONS.has(item.objectPosition as BrandCoverImagePosition)
        ? (item.objectPosition as BrandCoverImagePosition)
        : cover.imagePosition || 'center',
    }));

  if (enabledSlides.length > 0) {
    return enabledSlides;
  }

  const legacyUrl = sanitizeWebMediaUrl(cover.imageUrl);
  if (legacyUrl) {
    return [
      {
        id: 'brand_cover_primary',
        imageUrl: legacyUrl,
        alt: cover.heading || fallbackTitle,
        objectPosition: cover.imagePosition || 'center',
      },
    ];
  }

  return [];
}

export function createDefaultBrandCover(overrides?: Partial<BrandCoverConfig>): BrandCoverConfig {
  return {
    companyName: 'KING FEATURED BRAND',
    heading: 'Designed to Stand Out',
    subtitle: 'Discover curated collections, motion stories, and special showcases inside KING SHOP.',
    imageUrl: '',
    bannerPhotos: [],
    ctaText: 'Explore Story',
    ctaActionType: 'scroll_to_sections',
    ctaDestination: '',
    bannerHeight: 'medium',
    imagePosition: 'center',
    imageFit: 'cover',
    textAlign: 'left',
    textPlacement: 'bottom',
    showCompanyName: true,
    showHeading: true,
    showSubtitle: true,
    overlayColor: '#0F172A',
    overlayOpacity: 0.45,
    backgroundColor: '#0F172A',
    textColor: '#FFFFFF',
    ...overrides,
  };
}

export function sanitizeBrandCover(raw: unknown): BrandCoverConfig {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<BrandCoverConfig>;
  const defaults = createDefaultBrandCover();
  const opacity = Number(input.overlayOpacity);
  const rawBannerPhotos = Array.isArray(input.bannerPhotos) ? input.bannerPhotos : [];
  const bannerPhotos = rawBannerPhotos
    .map((item, idx) => sanitizeCompanyBrandBannerPhoto(item, idx))
    .filter((item): item is CompanyBrandBannerPhoto => item !== null)
    .sort((a, b) => a.order - b.order)
    .slice(0, MAX_COMPANY_BRAND_BANNER_PHOTOS)
    .map((item, idx) => ({ ...item, order: idx + 1 }));

  return {
    companyName: cleanText(input.companyName, 80, defaults.companyName),
    heading: cleanText(input.heading, 140, defaults.heading),
    subtitle: cleanText(input.subtitle, 280, defaults.subtitle),
    imageUrl: sanitizeWebMediaUrl(input.imageUrl),
    bannerPhotos,
    ctaText: cleanText(input.ctaText, 48, ''),
    ctaActionType: VALID_CTA_ACTIONS.has(input.ctaActionType as BrandCoverCtaActionType)
      ? (input.ctaActionType as BrandCoverCtaActionType)
      : defaults.ctaActionType,
    ctaDestination: sanitizeWebLinkUrl(input.ctaDestination),
    bannerHeight: VALID_BANNER_HEIGHTS.has(input.bannerHeight as BrandBannerHeight)
      ? (input.bannerHeight as BrandBannerHeight)
      : defaults.bannerHeight,
    imagePosition: VALID_IMAGE_POSITIONS.has(input.imagePosition as BrandCoverImagePosition)
      ? (input.imagePosition as BrandCoverImagePosition)
      : defaults.imagePosition,
    imageFit: VALID_IMAGE_FITS.has(input.imageFit as BrandCoverImageFit)
      ? (input.imageFit as BrandCoverImageFit)
      : defaults.imageFit,
    textAlign: VALID_TEXT_ALIGNS.has(input.textAlign as BrandCoverTextAlign)
      ? (input.textAlign as BrandCoverTextAlign)
      : defaults.textAlign,
    textPlacement: VALID_TEXT_PLACEMENTS.has(input.textPlacement as BrandCoverTextPlacement)
      ? (input.textPlacement as BrandCoverTextPlacement)
      : defaults.textPlacement,
    showCompanyName: input.showCompanyName !== false,
    showHeading: input.showHeading !== false,
    showSubtitle: input.showSubtitle !== false,
    overlayColor: cleanColor(input.overlayColor, defaults.overlayColor),
    overlayOpacity: Number.isFinite(opacity) ? Math.min(0.9, Math.max(0, opacity)) : defaults.overlayOpacity,
    backgroundColor: cleanColor(input.backgroundColor, defaults.backgroundColor),
    textColor: cleanColor(input.textColor, defaults.textColor),
  };
}

export function createSectionTemplate(type: WebPageSectionType, order = 1): WebPageSection {
  const id = `sec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const common = {
    id,
    order,
    isVisible: true,
    isPublished: true,
    backgroundColor: '#FFFFFF',
    textColor: '#0F172A',
  };

  switch (type) {
    case 'image':
      return {
        ...common,
        type: 'image',
        imageUrl: '',
        caption: 'Editorial visual highlight',
        alt: 'Featured showcase visual',
        aspectRatio: 'wide',
        fullWidth: false,
      };
    case 'full_image_screen':
      return {
        ...common,
        type: 'full_image_screen',
        imageUrl: '',
        alt: 'Full screen showcase visual',
        objectFit: 'cover',
        objectPosition: 'center',
      };
    case 'video':
      return {
        ...common,
        type: 'video',
        videoUrl: '',
        posterUrl: '',
        title: 'Featured Brand Film',
        caption: 'Scroll down while playing to dock into the draggable mini-player.',
        autoplayMuted: true,
        aspectMode: 'standard',
      };
    case 'image_text':
      return {
        ...common,
        type: 'image_text',
        heading: 'Crafted Detail & Performance',
        body: 'Tell the full brand or product story with clean side-by-side photography and narrative copy.',
        imageUrl: '',
        layout: 'image_left',
        ctaText: '',
        ctaUrl: '',
      };
    case 'video_text':
      return {
        ...common,
        type: 'video_text',
        heading: 'See It in Motion',
        body: 'Pair vertical or widescreen motion storytelling beside clear editorial copy.',
        videoUrl: '',
        posterUrl: '',
        layout: 'video_left',
        autoplayMuted: true,
        aspectMode: 'standard',
      };
    case 'heading_description':
      return {
        ...common,
        type: 'heading_description',
        eyebrow: 'OVERVIEW',
        heading: 'Key Highlights',
        description: 'Introduce a collection, seasonal drop, campaign promise, or craftsmanship overview.',
        align: 'center',
      };
    case 'promo_banner':
      return {
        ...common,
        type: 'promo_banner',
        backgroundColor: '#1D4ED8',
        textColor: '#FFFFFF',
        eyebrow: 'LIMITED FEATURE',
        heading: 'Shop the Featured Release on KING SHOP',
        body: 'Tap below to explore available products, bundle deals, or direct order assistance.',
        imageUrl: '',
        ctaText: 'Browse KING SHOP',
        ctaActionType: 'open_catalog',
        ctaDestination: '',
        accentColor: '#FACC15',
      };
    case 'horizontal_carousel':
      return {
        ...common,
        type: 'horizontal_carousel',
        title: 'Collection Highlights',
        subtitle: 'Swipe horizontally through curated picks',
        items: [],
      };
    case 'photo_gallery':
      return {
        ...common,
        type: 'photo_gallery',
        title: 'Mini Photo Gallery',
        description: 'Tap any thumbnail below to switch the active preview photo or save the image.',
        images: [],
      };
    case 'custom_content':
    default:
      return {
        ...common,
        type: 'custom_content',
        backgroundColor: '#EFF6FF',
        textColor: '#0F172A',
        eyebrow: 'SPOTLIGHT',
        heading: 'Custom Brand Block',
        body: 'Use this flexible block with custom background color or backdrop photo for announcements and brand narratives.',
        backgroundImageUrl: '',
        accentColor: '#1D4ED8',
        padding: 'comfortable',
        ctaText: '',
        ctaUrl: '',
      };
  }
}

export function sanitizeGalleryPhotoItem(raw: unknown, idx: number): MiniGalleryPhotoItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<MiniGalleryPhotoItem>;
  const url = sanitizeWebMediaUrl(item.url);
  if (!url) return null;
  return {
    id: cleanText(item.id, 80, `gal_${idx + 1}`),
    url,
    title: cleanText(item.title, 100, ''),
    description: cleanText(item.description, 260, ''),
  };
}

export function sanitizeHorizontalCardItem(
  raw: unknown,
  idx: number
): HorizontalCarouselCardItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<HorizontalCarouselCardItem>;
  const imageUrl = sanitizeWebMediaUrl(item.imageUrl);
  const title = cleanText(item.title, 100, '');
  if (!title && !imageUrl) return null;
  return {
    id: cleanText(item.id, 80, `hcard_${idx + 1}`),
    title: title || `Highlight ${idx + 1}`,
    subtitle: cleanText(item.subtitle, 180, ''),
    badge: cleanText(item.badge, 36, ''),
    imageUrl,
    ctaText: cleanText(item.ctaText, 40, ''),
    ctaUrl: sanitizeWebLinkUrl(item.ctaUrl),
  };
}

export function sanitizePageSection(raw: unknown, idx: number): WebPageSection | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Record<string, any>;
  const type = input.type as WebPageSectionType;
  if (!VALID_SECTION_TYPES.has(type)) return null;

  const base = {
    id: cleanText(input.id, 80, `sec_${idx + 1}`),
    order: idx + 1,
    isVisible: input.isVisible !== false,
    isPublished: input.isPublished !== false,
    backgroundColor: cleanColor(input.backgroundColor, type === 'promo_banner' ? '#1D4ED8' : '#FFFFFF'),
    textColor: cleanColor(input.textColor, type === 'promo_banner' ? '#FFFFFF' : '#0F172A'),
  };

  switch (type) {
    case 'image':
      return {
        ...base,
        type: 'image',
        imageUrl: sanitizeWebMediaUrl(input.imageUrl),
        caption: cleanText(input.caption, 280, ''),
        alt: cleanText(input.alt, 140, ''),
        aspectRatio:
          input.aspectRatio === 'square' || input.aspectRatio === 'portrait' || input.aspectRatio === 'auto'
            ? input.aspectRatio
            : 'wide',
        fullWidth: Boolean(input.fullWidth),
      };
    case 'full_image_screen':
      return {
        ...base,
        type: 'full_image_screen',
        imageUrl: sanitizeWebMediaUrl(input.imageUrl),
        alt: cleanText(input.alt, 140, ''),
        objectFit: input.objectFit === 'contain' ? 'contain' : 'cover',
        objectPosition: VALID_IMAGE_POSITIONS.has(input.objectPosition)
          ? (input.objectPosition as BrandCoverImagePosition)
          : 'center',
      };
    case 'video':
      return {
        ...base,
        type: 'video',
        videoUrl: sanitizeWebMediaUrl(input.videoUrl),
        posterUrl: sanitizeWebMediaUrl(input.posterUrl),
        title: cleanText(input.title, 120, ''),
        caption: cleanText(input.caption, 280, ''),
        autoplayMuted: input.autoplayMuted !== false,
        aspectMode: VALID_VIDEO_ASPECT_MODES.has(input.aspectMode) ? input.aspectMode : 'standard',
      };
    case 'image_text':
      return {
        ...base,
        type: 'image_text',
        heading: cleanText(input.heading, 140, ''),
        body: cleanText(input.body, 1500, ''),
        imageUrl: sanitizeWebMediaUrl(input.imageUrl),
        layout: input.layout === 'image_right' ? 'image_right' : 'image_left',
        ctaText: cleanText(input.ctaText, 48, ''),
        ctaUrl: sanitizeWebLinkUrl(input.ctaUrl),
      };
    case 'video_text':
      return {
        ...base,
        type: 'video_text',
        heading: cleanText(input.heading, 140, ''),
        body: cleanText(input.body, 1500, ''),
        videoUrl: sanitizeWebMediaUrl(input.videoUrl),
        posterUrl: sanitizeWebMediaUrl(input.posterUrl),
        layout: input.layout === 'video_right' ? 'video_right' : 'video_left',
        autoplayMuted: input.autoplayMuted !== false,
        aspectMode: VALID_VIDEO_ASPECT_MODES.has(input.aspectMode) ? input.aspectMode : 'standard',
      };
    case 'heading_description':
      return {
        ...base,
        type: 'heading_description',
        eyebrow: cleanText(input.eyebrow, 60, ''),
        heading: cleanText(input.heading, 160, ''),
        description: cleanText(input.description, 1500, ''),
        align: VALID_TEXT_ALIGNS.has(input.align) ? input.align : 'center',
      };
    case 'promo_banner':
      return {
        ...base,
        type: 'promo_banner',
        eyebrow: cleanText(input.eyebrow, 60, ''),
        heading: cleanText(input.heading, 140, ''),
        body: cleanText(input.body, 400, ''),
        imageUrl: sanitizeWebMediaUrl(input.imageUrl),
        ctaText: cleanText(input.ctaText, 48, ''),
        ctaActionType:
          input.ctaActionType === 'open_catalog' ||
          input.ctaActionType === 'external_url' ||
          input.ctaActionType === 'whatsapp'
            ? input.ctaActionType
            : 'none',
        ctaDestination: sanitizeWebLinkUrl(input.ctaDestination),
        accentColor: cleanColor(input.accentColor, '#FACC15'),
      };
    case 'horizontal_carousel':
      return {
        ...base,
        type: 'horizontal_carousel',
        title: cleanText(input.title, 120, ''),
        subtitle: cleanText(input.subtitle, 200, ''),
        items: (Array.isArray(input.items) ? input.items : [])
          .map((item, i) => sanitizeHorizontalCardItem(item, i))
          .filter((item): item is HorizontalCarouselCardItem => item !== null)
          .slice(0, 20),
      };
    case 'photo_gallery':
      return {
        ...base,
        type: 'photo_gallery',
        title: cleanText(input.title, 120, ''),
        description: cleanText(input.description, 300, ''),
        images: (Array.isArray(input.images) ? input.images : [])
          .map((img, i) => sanitizeGalleryPhotoItem(img, i))
          .filter((img): img is MiniGalleryPhotoItem => img !== null)
          .slice(0, 24),
      };
    case 'custom_content':
      return {
        ...base,
        type: 'custom_content',
        eyebrow: cleanText(input.eyebrow, 60, ''),
        heading: cleanText(input.heading, 140, ''),
        body: cleanText(input.body, 2000, ''),
        backgroundImageUrl: sanitizeWebMediaUrl(input.backgroundImageUrl),
        accentColor: cleanColor(input.accentColor, '#1D4ED8'),
        padding:
          input.padding === 'compact' || input.padding === 'spacious' ? input.padding : 'comfortable',
        ctaText: cleanText(input.ctaText, 48, ''),
        ctaUrl: sanitizeWebLinkUrl(input.ctaUrl),
      };
  }
}

export function sanitizeMiniPlayerConfig(raw: unknown): MiniPlayerConfig {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<MiniPlayerConfig>;
  return {
    enabled: input.enabled !== false,
    defaultSize: VALID_MINI_PLAYER_SIZES.has(input.defaultSize as MiniPlayerSize)
      ? (input.defaultSize as MiniPlayerSize)
      : 'medium',
    autoplayMutedWhenVisible: input.autoplayMutedWhenVisible !== false,
  };
}

export function sanitizePageMiniGalleryConfig(raw: unknown): PageMiniGalleryConfig {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<PageMiniGalleryConfig>;
  const images = (Array.isArray(input.images) ? input.images : [])
    .map((img, i) => sanitizeGalleryPhotoItem(img, i))
    .filter((img): img is MiniGalleryPhotoItem => img !== null)
    .slice(0, 24);
  return {
    enabled: input.enabled !== false && images.length > 0,
    title: cleanText(input.title, 120, 'Quick Look Mini Gallery'),
    description: cleanText(input.description, 260, 'Tap any thumbnail to switch preview or save.'),
    images,
  };
}

export function sanitizeWebCarouselPage(raw: unknown, idx = 0): WebCarouselPage | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Record<string, any>;
  const id = cleanText(input.id, 80, '');
  if (!id) return null;
  const nowIso = new Date().toISOString();
  const title = cleanText(input.title, 120, `Web Page ${idx + 1}`);
  const sectionsRaw = Array.isArray(input.sections) ? input.sections : [];
  const sortedRaw = [...sectionsRaw].sort(
    (a, b) => Number(a?.order || 0) - Number(b?.order || 0)
  );
  let fullImageScreenCount = 0;
  const sections = sortedRaw
    .map((sec, i) => sanitizePageSection(sec, i))
    .filter((sec): sec is WebPageSection => {
      if (!sec) return false;
      if (sec.type === 'full_image_screen') {
        fullImageScreenCount += 1;
        return fullImageScreenCount <= MAX_FULL_IMAGE_SCREEN_ITEMS;
      }
      return true;
    })
    .map((sec, i) => ({ ...sec, order: i + 1 }))
    .slice(0, 40);

  return {
    id,
    slug: cleanText(input.slug, 100, id.toLowerCase().replace(/[^a-z0-9-]+/g, '-')),
    title,
    brandCover: sanitizeBrandCover(input.brandCover),
    sections,
    miniPlayer: sanitizeMiniPlayerConfig(input.miniPlayer),
    miniGallery: sanitizePageMiniGalleryConfig(input.miniGallery),
    pageBackgroundColor: cleanColor(input.pageBackgroundColor, '#F8FAFC'),
    isPublished: input.isPublished !== false,
    createdAt: cleanText(input.createdAt, 64, nowIso),
    updatedAt: cleanText(input.updatedAt, 64, nowIso),
  };
}

export function sanitizeWebCarouselItem(
  raw: unknown,
  carouselId: string,
  idx: number
): WebCarouselItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Record<string, any>;
  const id = cleanText(input.id, 80, '');
  if (!id) return null;
  return {
    id,
    carouselId,
    title: cleanText(input.title, 100, `Item ${idx + 1}`),
    subtitle: cleanText(input.subtitle, 160, ''),
    badgeText: cleanText(input.badgeText, 36, ''),
    thumbnailUrl: sanitizeWebMediaUrl(input.thumbnailUrl),
    order: Number.isFinite(Number(input.order)) ? Number(input.order) : idx + 1,
    isVisible: input.isVisible !== false,
    isPublished: input.isPublished !== false,
    pageId: cleanText(input.pageId, 80, ''),
  };
}

export function sanitizeWebCarousel(raw: unknown, idx = 0): WebCarousel | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Record<string, any>;
  const id = cleanText(input.id, 80, '');
  if (!id) return null;
  const nowIso = new Date().toISOString();
  const itemsRaw = Array.isArray(input.items) ? input.items : [];
  const items = itemsRaw
    .map((item, i) => sanitizeWebCarouselItem(item, id, i))
    .filter((item): item is WebCarouselItem => item !== null)
    .sort((a, b) => a.order - b.order)
    .map((item, i) => ({ ...item, order: i + 1 }))
    .slice(0, 30);

  return {
    id,
    title: cleanText(input.title, 100, `Carousel ${idx + 1}`),
    subtitle: cleanText(input.subtitle, 200, ''),
    displayOrder: Number.isFinite(Number(input.displayOrder)) ? Number(input.displayOrder) : idx + 1,
    isVisible: input.isVisible !== false,
    isPublished: input.isPublished !== false,
    autoSlide: Boolean(input.autoSlide),
    items,
    createdAt: cleanText(input.createdAt, 64, nowIso),
    updatedAt: cleanText(input.updatedAt, 64, nowIso),
  };
}

export function sanitizeWebCarouselSystemState(raw: unknown): WebCarouselSystemState {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, any>;
  const pages = (Array.isArray(input.pages) ? input.pages : [])
    .map((page, i) => sanitizeWebCarouselPage(page, i))
    .filter((page): page is WebCarouselPage => page !== null)
    .slice(0, 80);

  const carousels = (Array.isArray(input.carousels) ? input.carousels : [])
    .map((c, i) => sanitizeWebCarousel(c, i))
    .filter((c): c is WebCarousel => c !== null)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((c, i) => ({ ...c, displayOrder: i + 1 }))
    .slice(0, 25);

  return {
    carousels,
    pages,
    updatedAt: cleanText(input.updatedAt, 64, new Date().toISOString()),
  };
}

export function filterPublishedWebCarouselState(state: WebCarouselSystemState): WebCarouselSystemState {
  const publishedPages = state.pages
    .filter((page) => page.isPublished)
    .map((page) => ({
      ...page,
      brandCover: {
        ...page.brandCover,
        bannerPhotos: (page.brandCover.bannerPhotos || [])
          .filter((photo) => photo.enabled !== false && Boolean(sanitizeWebMediaUrl(photo.imageUrl)))
          .slice()
          .sort((a, b) => a.order - b.order)
          .slice(0, MAX_COMPANY_BRAND_BANNER_PHOTOS),
      },
      sections: page.sections
        .filter((section) => section.isVisible && section.isPublished)
        .sort((a, b) => a.order - b.order),
    }));
  const publishedPageIds = new Set(publishedPages.map((p) => p.id));

  const visibleCarousels = state.carousels
    .filter((c) => c.isVisible && c.isPublished)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((carousel) => ({
      ...carousel,
      items: carousel.items
        .filter((item) => item.isVisible && item.isPublished && publishedPageIds.has(item.pageId))
        .sort((a, b) => a.order - b.order),
    }))
    .filter((carousel) => carousel.items.length > 0);

  const referencedPageIds = new Set<string>();
  for (const carousel of visibleCarousels) {
    for (const item of carousel.items) {
      referencedPageIds.add(item.pageId);
    }
  }

  return {
    carousels: visibleCarousels,
    pages: publishedPages.filter((page) => referencedPageIds.has(page.id)),
    updatedAt: state.updatedAt,
  };
}

export function clampMiniPlayerPosition(params: {
  x: number;
  y: number;
  playerWidth: number;
  playerHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  margin?: number;
  topSafeMargin?: number;
  bottomSafeMargin?: number;
}): { x: number; y: number } {
  const margin = params.margin ?? 12;
  const topSafe = params.topSafeMargin ?? 68;
  const bottomSafe = params.bottomSafeMargin ?? 84;
  const maxX = Math.max(margin, params.viewportWidth - params.playerWidth - margin);
  const maxY = Math.max(topSafe, params.viewportHeight - params.playerHeight - bottomSafe);
  return {
    x: Math.round(Math.min(maxX, Math.max(margin, params.x))),
    y: Math.round(Math.min(maxY, Math.max(topSafe, params.y))),
  };
}

export function createDefaultWebCarouselSystemState(): WebCarouselSystemState {
  const now = '2026-06-01T12:00:00.000Z';

  const pages: WebCarouselPage[] = [
    {
      id: 'page_flagship_editorial',
      slug: 'aura-flagship-collection',
      title: 'Aura Tech & Audio Studio',
      pageBackgroundColor: '#F8FAFC',
      isPublished: true,
      createdAt: now,
      updatedAt: now,
      brandCover: {
        companyName: 'AURA STUDIO BY KING SHOP',
        heading: 'Precision Sound & Everyday Tech',
        subtitle: 'Explore studio-grade headphones, clean minimalism, and real motion previews built directly into KING SHOP.',
        imageUrl:
          'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1600&q=85',
        ctaText: 'Explore Collection',
        ctaActionType: 'scroll_to_sections',
        ctaDestination: '',
        bannerHeight: 'tall',
        imagePosition: 'center',
        imageFit: 'cover',
        textAlign: 'left',
        textPlacement: 'bottom',
        showCompanyName: true,
        showHeading: true,
        showSubtitle: true,
        overlayColor: '#0F172A',
        overlayOpacity: 0.52,
        backgroundColor: '#0F172A',
        textColor: '#FFFFFF',
      },
      miniPlayer: {
        enabled: true,
        defaultSize: 'medium',
        autoplayMutedWhenVisible: true,
      },
      miniGallery: {
        enabled: true,
        title: 'Studio Lookbook Gallery',
        description: 'Tap any thumbnail below to switch the main studio photo or save the high-res image.',
        images: [
          {
            id: 'mg_aura_1',
            url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1200&q=85',
            title: 'Acoustic Gold Edition',
            description: 'Brushed aluminum acoustic chambers engineered for clean spatial sound.',
          },
          {
            id: 'mg_aura_2',
            url: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=1200&q=85',
            title: 'Studio Matte Black',
            description: 'Memory-foam ear cushions built for all-day focus and travel comfort.',
          },
          {
            id: 'mg_aura_3',
            url: 'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=1200&q=85',
            title: 'Wireless Carry Setup',
            description: '48-hour rapid USB-C endurance paired with multi-device low-latency pairing.',
          },
        ],
      },
      sections: [
        {
          id: 'sec_aura_intro',
          type: 'heading_description',
          order: 1,
          isVisible: true,
          isPublished: true,
          backgroundColor: '#FFFFFF',
          textColor: '#0F172A',
          eyebrow: 'DESIGN PHILOSOPHY',
          heading: 'Engineered for Clarity Across Every Setting',
          description:
            'From bustling commutes to late-night deep work, every piece in this curated showcase pairs tactile durability with clean wireless performance.',
          align: 'center',
        },
        {
          id: 'sec_aura_video',
          type: 'video',
          order: 2,
          isVisible: true,
          isPublished: true,
          backgroundColor: '#FFFFFF',
          textColor: '#0F172A',
          videoUrl:
            'https://assets.mixkit.co/videos/preview/mixkit-woman-using-a-smartphone-in-a-neon-lit-room-41584-large.mp4',
          posterUrl:
            'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1200&q=80',
          title: 'Inside the Studio Film',
          caption: 'Scroll past while playing to continue watching in the draggable floating mini-player.',
          autoplayMuted: true,
          aspectMode: 'standard',
        },
        {
          id: 'sec_aura_split',
          type: 'image_text',
          order: 3,
          isVisible: true,
          isPublished: true,
          backgroundColor: '#F1F5F9',
          textColor: '#0F172A',
          heading: 'Adaptive Noise Control Meets Effortless Comfort',
          body: 'Dual-microphone beamforming isolates your voice during calls while active acoustic sealing lowers ambient city noise up to 42dB—delivered fast across Pakistan via KING SHOP Cash on Delivery.',
          imageUrl:
            'https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=1200&q=85',
          layout: 'image_left',
          ctaText: 'Shop Audio in KING SHOP',
          ctaUrl: '',
        },
        {
          id: 'sec_aura_highlights',
          type: 'horizontal_carousel',
          order: 4,
          isVisible: true,
          isPublished: true,
          backgroundColor: '#FFFFFF',
          textColor: '#0F172A',
          title: 'Featured Editions',
          subtitle: 'Swipe through flagship finishes & kits',
          items: [
            {
              id: 'hc_1',
              title: 'Studio Monitor Pro',
              subtitle: 'Lossless wired + Bluetooth 5.4 wireless',
              badge: 'Flagship',
              imageUrl:
                'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
              ctaText: '',
              ctaUrl: '',
            },
            {
              id: 'hc_2',
              title: 'Everyday Travel Case',
              subtitle: 'Crushproof shell with woven cable pocket',
              badge: 'Accessory',
              imageUrl:
                'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=900&q=80',
              ctaText: '',
              ctaUrl: '',
            },
            {
              id: 'hc_3',
              title: 'Minimalist Desk Dock',
              subtitle: 'Weighted aluminum stand for headsets',
              badge: 'New Drop',
              imageUrl:
                'https://images.unsplash.com/photo-1524678606370-a47ad25cb82a?auto=format&fit=crop&w=900&q=80',
              ctaText: '',
              ctaUrl: '',
            },
          ],
        },
        {
          id: 'sec_aura_promo',
          type: 'promo_banner',
          order: 5,
          isVisible: true,
          isPublished: true,
          backgroundColor: '#1D4ED8',
          textColor: '#FFFFFF',
          eyebrow: 'OFFICIAL KING SHOP GUARANTEE',
          heading: 'Cash on Delivery & Verified Warranty Across Pakistan',
          body: 'Return smoothly to the KING SHOP storefront anytime to add accessories, smartphones, or gadgets directly to your cart.',
          imageUrl: '',
          ctaText: 'Return to Storefront',
          ctaActionType: 'open_catalog',
          ctaDestination: '',
          accentColor: '#FACC15',
        },
      ],
    },
    {
      id: 'page_smart_workspace',
      slug: 'modern-workspace-essentials',
      title: 'Modern Workspace Drop',
      pageBackgroundColor: '#F8FAFC',
      isPublished: true,
      createdAt: now,
      updatedAt: now,
      brandCover: {
        companyName: 'KING WORKSPACE SERIES',
        heading: 'Clean Desk. Clear Mind.',
        subtitle: 'Precision keyboards, high-wattage GaN chargers, and minimalist desk setups curated for creators.',
        imageUrl:
          'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=1600&q=85',
        ctaText: 'View Setup Guide',
        ctaActionType: 'scroll_to_sections',
        ctaDestination: '',
        bannerHeight: 'medium',
        imagePosition: 'center',
        imageFit: 'cover',
        textAlign: 'left',
        textPlacement: 'bottom',
        showCompanyName: true,
        showHeading: true,
        showSubtitle: true,
        overlayColor: '#0F172A',
        overlayOpacity: 0.48,
        backgroundColor: '#0F172A',
        textColor: '#FFFFFF',
      },
      miniPlayer: {
        enabled: true,
        defaultSize: 'medium',
        autoplayMutedWhenVisible: true,
      },
      miniGallery: {
        enabled: true,
        title: 'Workspace Lookbook',
        description: 'Inspect close-up details by selecting a thumbnail below.',
        images: [
          {
            id: 'mg_ws_1',
            url: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=1200&q=85',
            title: 'Full Desk Perspective',
            description: 'Balanced warm-cool workspace layout with zero cable clutter.',
          },
          {
            id: 'mg_ws_2',
            url: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=1200&q=85',
            title: 'Creator Monitor Clarity',
            description: 'Crisp display calibration and compact keyboard footprint.',
          },
        ],
      },
      sections: [
        {
          id: 'sec_ws_video_text',
          type: 'video_text',
          order: 1,
          isVisible: true,
          isPublished: true,
          backgroundColor: '#FFFFFF',
          textColor: '#0F172A',
          heading: 'Built for Everyday Productivity',
          body: 'Every charger, hub, and peripheral in the Workspace Drop is tested for reliable thermal performance and fast charging across phones, tablets, and laptops.',
          videoUrl:
            'https://assets.mixkit.co/videos/preview/mixkit-close-up-of-hands-typing-on-a-smartphone-42998-large.mp4',
          posterUrl:
            'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=1200&q=80',
          layout: 'video_left',
          autoplayMuted: true,
          aspectMode: 'standard',
        },
        {
          id: 'sec_ws_custom',
          type: 'custom_content',
          order: 2,
          isVisible: true,
          isPublished: true,
          backgroundColor: '#EFF6FF',
          textColor: '#0F172A',
          eyebrow: 'CURATED BY KING SHOP',
          heading: 'Flexible Power & Connectivity',
          body: 'Upgrade your mobile and workstation gear in one place with verified stock availability and responsive customer support.',
          backgroundImageUrl: '',
          accentColor: '#1D4ED8',
          padding: 'comfortable',
          ctaText: 'Explore Electronics',
          ctaUrl: '',
        },
      ],
    },
    {
      id: 'page_seasonal_showcase',
      slug: 'weekend-featured-showcase',
      title: 'Weekend Brand Spotlight',
      pageBackgroundColor: '#F8FAFC',
      isPublished: true,
      createdAt: now,
      updatedAt: now,
      brandCover: {
        companyName: 'KING SHOP SPOTLIGHT',
        heading: 'Weekend Curated Essentials',
        subtitle: 'Limited seasonal picks, visual previews, and fast doorstep delivery across Pakistan.',
        imageUrl:
          'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1600&q=85',
        ctaText: 'View Highlights',
        ctaActionType: 'scroll_to_sections',
        ctaDestination: '',
        bannerHeight: 'medium',
        imagePosition: 'center',
        imageFit: 'cover',
        textAlign: 'center',
        textPlacement: 'center',
        showCompanyName: true,
        showHeading: true,
        showSubtitle: true,
        overlayColor: '#1E293B',
        overlayOpacity: 0.48,
        backgroundColor: '#0F172A',
        textColor: '#FFFFFF',
      },
      miniPlayer: {
        enabled: true,
        defaultSize: 'compact',
        autoplayMutedWhenVisible: true,
      },
      miniGallery: {
        enabled: false,
        title: 'Mini Photo Gallery',
        description: 'Tap a thumbnail to preview.',
        images: [],
      },
      sections: [
        {
          id: 'sec_wk_gallery',
          type: 'photo_gallery',
          order: 1,
          isVisible: true,
          isPublished: true,
          backgroundColor: '#FFFFFF',
          textColor: '#0F172A',
          title: 'Signature Watch & Gear Gallery',
          description: 'Select any thumbnail to inspect finish details right here on the page.',
          images: [
            {
              id: 'wk_img_1',
              url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1200&q=85',
              title: 'Minimalist White Dial',
              description: 'Satin brushed bezel paired with soft silicone sport strap.',
            },
            {
              id: 'wk_img_2',
              url: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=1200&q=85',
              title: 'AMOLED Smart Companion',
              description: 'All-day fitness tracking and crisp sunlight visibility.',
            },
            {
              id: 'wk_img_3',
              url: 'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=1200&q=85',
              title: 'Midnight Edition',
              description: 'Sapphire-grade cover glass designed for active lifestyles.',
            },
          ],
        },
        {
          id: 'sec_wk_banner',
          type: 'promo_banner',
          order: 2,
          isVisible: true,
          isPublished: true,
          backgroundColor: '#0F172A',
          textColor: '#FFFFFF',
          eyebrow: 'READY TO ORDER?',
          heading: 'Back to KING SHOP Anytime',
          body: 'Explore full pricing, stock counts, and KING Coins rewards back in the storefront.',
          imageUrl: '',
          ctaText: 'Back to Storefront',
          ctaActionType: 'open_catalog',
          ctaDestination: '',
          accentColor: '#38BDF8',
        },
      ],
    },
  ];

  const carousels: WebCarousel[] = [
    {
      id: 'wc_brand_experiences',
      title: 'Featured Brand Pages',
      subtitle: 'Tap any story card to open an immersive web showcase page',
      displayOrder: 1,
      isVisible: true,
      isPublished: true,
      autoSlide: false,
      createdAt: now,
      updatedAt: now,
      items: [
        {
          id: 'wci_aura_studio',
          carouselId: 'wc_brand_experiences',
          title: 'Aura Tech & Audio Studio',
          subtitle: 'Immersive sound lookbook, film & gallery',
          badgeText: 'Featured',
          thumbnailUrl:
            'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
          order: 1,
          isVisible: true,
          isPublished: true,
          pageId: 'page_flagship_editorial',
        },
        {
          id: 'wci_workspace_drop',
          carouselId: 'wc_brand_experiences',
          title: 'Modern Workspace Drop',
          subtitle: 'GaN power, clean desk & productivity',
          badgeText: 'Collection',
          thumbnailUrl:
            'https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=900&q=80',
          order: 2,
          isVisible: true,
          isPublished: true,
          pageId: 'page_smart_workspace',
        },
        {
          id: 'wci_weekend_spotlight',
          carouselId: 'wc_brand_experiences',
          title: 'Weekend Brand Spotlight',
          subtitle: 'Wearables & interactive mini gallery',
          badgeText: 'Spotlight',
          thumbnailUrl:
            'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80',
          order: 3,
          isVisible: true,
          isPublished: true,
          pageId: 'page_seasonal_showcase',
        },
      ],
    },
  ];

  return {
    carousels,
    pages,
    updatedAt: now,
  };
}
