import type { CatalogProduct, SpecialOffer } from '../types/catalog';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses an offer boundary timestamp string into epoch milliseconds.
 * Date-only values (YYYY-MM-DD) are treated as inclusive start-of-day (00:00:00.000)
 * or end-of-day (23:59:59.999) in local time.
 */
export function parseOfferBoundaryMs(
  value: string | null | undefined,
  boundary: 'start' | 'end'
): number | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (DATE_ONLY_REGEX.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    if (!y || !m || !d) return null;
    const dt =
      boundary === 'start'
        ? new Date(y, m - 1, d, 0, 0, 0, 0)
        : new Date(y, m - 1, d, 23, 59, 59, 999);
    const ms = dt.getTime();
    return Number.isNaN(ms) ? null : ms;
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

export type OfferScheduleStatus = 'active' | 'disabled' | 'scheduled' | 'expired';
export type OfferAdminDisplayStatus = 'active' | 'pending_scheduled' | 'pending_expired' | 'pending_disabled';

export function getOfferScheduleStatus(
  offer: Pick<SpecialOffer, 'isActive' | 'startAt' | 'endAt'>,
  nowMs: number = Date.now()
): OfferScheduleStatus {
  if (!offer.isActive) return 'disabled';

  const startMs = parseOfferBoundaryMs(offer.startAt, 'start');
  if (startMs !== null && nowMs < startMs) {
    return 'scheduled';
  }

  const endMs = parseOfferBoundaryMs(offer.endAt, 'end');
  if (endMs !== null && nowMs > endMs) {
    return 'expired';
  }

  return 'active';
}

export function getOfferAdminDisplayStatus(
  offer: Pick<SpecialOffer, 'isActive' | 'startAt' | 'endAt'>,
  nowMs: number = Date.now()
): {
  status: OfferAdminDisplayStatus;
  scheduleStatus: OfferScheduleStatus;
  isPending: boolean;
  label: string;
} {
  const scheduleStatus = getOfferScheduleStatus(offer, nowMs);
  if (scheduleStatus === 'active') {
    return {
      status: 'active',
      scheduleStatus,
      isPending: false,
      label: 'Active',
    };
  }
  if (scheduleStatus === 'scheduled') {
    return {
      status: 'pending_scheduled',
      scheduleStatus,
      isPending: true,
      label: 'Pending (Scheduled)',
    };
  }
  if (scheduleStatus === 'expired') {
    return {
      status: 'pending_expired',
      scheduleStatus,
      isPending: true,
      label: 'Pending (Expired)',
    };
  }
  return {
    status: 'pending_disabled',
    scheduleStatus,
    isPending: true,
    label: 'Pending (Paused)',
  };
}

/**
 * Customer visibility check: offer must be active and within optional [startAt, endAt].
 */
export function isOfferCurrentlyVisible(
  offer: Pick<SpecialOffer, 'isActive' | 'startAt' | 'endAt'>,
  nowMs: number = Date.now()
): boolean {
  return getOfferScheduleStatus(offer, nowMs) === 'active';
}

/**
 * Deterministic ordering by displayOrder ascending, then newest createdAt descending.
 */
export function sortSpecialOffers<T extends Pick<SpecialOffer, 'displayOrder' | 'createdAt' | 'title'>>(
  offers: T[]
): T[] {
  return [...offers].sort((a, b) => {
    const orderDiff = (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0);
    if (orderDiff !== 0) return orderDiff;
    const timeA = Date.parse(a.createdAt || '') || 0;
    const timeB = Date.parse(b.createdAt || '') || 0;
    if (timeB !== timeA) return timeB - timeA;
    return (a.title || '').localeCompare(b.title || '');
  });
}

export function getVisibleSpecialOffers(
  offers: SpecialOffer[],
  nowMs: number = Date.now()
): SpecialOffer[] {
  return sortSpecialOffers(offers.filter((offer) => isOfferCurrentlyVisible(offer, nowMs)));
}

export interface ResolvedOfferProducts {
  availableProducts: CatalogProduct[];
  unavailableProductIds: string[];
}

/**
 * Resolves linked catalog products in offer order while safely separating missing/inactive items.
 */
export function resolveOfferProducts(
  productIds: string[] | undefined,
  catalogProducts: CatalogProduct[],
  includeInactiveProducts: boolean = false
): ResolvedOfferProducts {
  const uniqueIds = Array.from(
    new Set((Array.isArray(productIds) ? productIds : []).filter((id) => typeof id === 'string' && id.trim().length > 0))
  );
  const byId = new Map<string, CatalogProduct>();
  for (const product of catalogProducts) {
    if (product?.id) {
      byId.set(product.id, product);
    }
  }

  const availableProducts: CatalogProduct[] = [];
  const unavailableProductIds: string[] = [];

  for (const id of uniqueIds) {
    const found = byId.get(id);
    if (found && (includeInactiveProducts || found.isActive !== false)) {
      availableProducts.push(found);
    } else {
      unavailableProductIds.push(id);
    }
  }

  return { availableProducts, unavailableProductIds };
}

export function computeSavingsPercent(
  originalPrice?: number | null,
  discountedPrice?: number | null
): number | null {
  if (
    typeof originalPrice !== 'number' ||
    typeof discountedPrice !== 'number' ||
    !Number.isFinite(originalPrice) ||
    !Number.isFinite(discountedPrice) ||
    originalPrice <= 0 ||
    discountedPrice <= 0 ||
    discountedPrice >= originalPrice
  ) {
    return null;
  }
  const pct = Math.round(((originalPrice - discountedPrice) / originalPrice) * 100);
  return pct > 0 ? pct : null;
}

export function formatOfferDateLabel(value?: string | null): string | null {
  if (!value || typeof value !== 'string' || !value.trim()) return null;
  const trimmed = value.trim();
  if (DATE_ONLY_REGEX.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (Number.isNaN(dt.getTime())) return null;
    return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatOfferValidityRange(startAt?: string | null, endAt?: string | null): string | null {
  const startLabel = formatOfferDateLabel(startAt);
  const endLabel = formatOfferDateLabel(endAt);
  if (startLabel && endLabel) return `${startLabel} – ${endLabel}`;
  if (endLabel) return `Valid until ${endLabel}`;
  if (startLabel) return `Starts ${startLabel}`;
  return null;
}

export function sanitizeImageUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '';
}

export function sanitizeOfferMediaUrl(url?: string | null): string {
  return sanitizeImageUrl(url);
}

/**
 * Derives a poster/thumbnail image URL for an uploaded Cloudinary video URL
 * when no explicit custom thumbnail/banner image is provided.
 */
export function deriveOfferVideoPosterUrl(
  videoUrl?: string | null,
  explicitPosterUrl?: string | null
): string {
  const cleanExplicit = sanitizeImageUrl(explicitPosterUrl);
  if (cleanExplicit) return cleanExplicit;

  const cleanVideo = sanitizeOfferMediaUrl(videoUrl);
  if (!cleanVideo) return '';

  if (cleanVideo.includes('res.cloudinary.com') && cleanVideo.includes('/video/upload/')) {
    const baseNoQuery = cleanVideo.split('?')[0];
    return baseNoQuery
      .replace(/\.[^/.]+$/, '.jpg')
      .replace('/video/upload/', '/video/upload/so_0,q_auto:good,f_auto/');
  }

  return '';
}

export function resolveOfferPrimaryMedia(offer: Pick<SpecialOffer, 'imageUrl' | 'mediaType' | 'videoUrl' | 'videoThumbnailUrl'>): {
  hasImage: boolean;
  hasVideo: boolean;
  primaryType: 'image' | 'video';
  imageUrl: string;
  videoUrl: string;
  posterUrl: string;
} {
  const imageUrl = sanitizeImageUrl(offer.imageUrl);
  const videoUrl = sanitizeOfferMediaUrl(offer.videoUrl);
  const posterUrl = deriveOfferVideoPosterUrl(videoUrl, offer.videoThumbnailUrl || imageUrl);
  const hasVideo = Boolean(videoUrl);
  const hasImage = Boolean(imageUrl);
  const primaryType: 'image' | 'video' =
    offer.mediaType === 'video' && hasVideo
      ? 'video'
      : !hasImage && hasVideo
        ? 'video'
        : 'image';

  return {
    hasImage,
    hasVideo,
    primaryType,
    imageUrl,
    videoUrl,
    posterUrl,
  };
}

export interface SpecialOfferValidationResult {
  valid: boolean;
  error?: string;
}

export function validateSpecialOfferDraft(draft: {
  title: string;
  shortDescription?: string;
  description?: string;
  imageUrl?: string;
  videoUrl?: string;
  videoThumbnailUrl?: string;
  mediaType?: 'image' | 'video';
  originalPrice?: number | null;
  discountedPrice?: number | null;
  startAt?: string | null;
  endAt?: string | null;
  productIds?: string[];
}): SpecialOfferValidationResult {
  const title = (draft.title || '').trim();
  if (!title) {
    return { valid: false, error: 'Offer title is required.' };
  }
  if (title.length > 100) {
    return { valid: false, error: 'Offer title must be 100 characters or fewer.' };
  }
  if ((draft.shortDescription || '').trim().length > 180) {
    return { valid: false, error: 'Short description must be 180 characters or fewer.' };
  }
  if ((draft.description || '').trim().length > 2000) {
    return { valid: false, error: 'Full description must be 2000 characters or fewer.' };
  }

  if (draft.imageUrl && draft.imageUrl.trim() && !sanitizeImageUrl(draft.imageUrl)) {
    return { valid: false, error: 'Offer image URL must be a valid HTTP/HTTPS link.' };
  }
  if (draft.videoUrl && draft.videoUrl.trim() && !sanitizeOfferMediaUrl(draft.videoUrl)) {
    return { valid: false, error: 'Offer video URL must be a valid HTTP/HTTPS link.' };
  }
  if (draft.videoThumbnailUrl && draft.videoThumbnailUrl.trim() && !sanitizeImageUrl(draft.videoThumbnailUrl)) {
    return { valid: false, error: 'Video thumbnail URL must be a valid HTTP/HTTPS link.' };
  }

  if (draft.originalPrice !== undefined && draft.originalPrice !== null) {
    if (!Number.isFinite(draft.originalPrice) || draft.originalPrice < 0) {
      return { valid: false, error: 'Original price must be 0 or greater.' };
    }
  }
  if (draft.discountedPrice !== undefined && draft.discountedPrice !== null) {
    if (!Number.isFinite(draft.discountedPrice) || draft.discountedPrice < 0) {
      return { valid: false, error: 'Discounted price must be 0 or greater.' };
    }
    if (
      typeof draft.originalPrice === 'number' &&
      draft.originalPrice > 0 &&
      draft.discountedPrice > draft.originalPrice
    ) {
      return { valid: false, error: 'Discounted price cannot exceed original price.' };
    }
  }

  const startMs = parseOfferBoundaryMs(draft.startAt, 'start');
  const endMs = parseOfferBoundaryMs(draft.endAt, 'end');
  if (startMs !== null && endMs !== null && endMs < startMs) {
    return { valid: false, error: 'Expiry date must be on or after the start date.' };
  }

  if (Array.isArray(draft.productIds) && draft.productIds.length > 30) {
    return { valid: false, error: 'You can link up to 30 products per special offer.' };
  }

  return { valid: true };
}

export interface SpecialOfferWhatsAppOptions {
  product?: CatalogProduct | null;
  products?: CatalogProduct[];
  quantity?: number;
  useAppIntent?: boolean;
}

export function buildSpecialOfferWhatsAppMessage(
  offer: SpecialOffer,
  options: SpecialOfferWhatsAppOptions = {}
): string {
  const qty = Math.max(1, Math.min(20, Math.floor(options.quantity || 1)));
  const lines: string[] = [
    'Hello KING SHOP! 👑',
    'I want to order this Special Offer:',
    `🔥 Offer: ${offer.title}`,
  ];

  if (offer.badgeText && offer.badgeText.trim()) {
    lines.push(`🏷️ Promo: ${offer.badgeText.trim()}`);
  }

  if (options.product) {
    const product = options.product;
    const effectivePrice =
      typeof product.discountPrice === 'number' &&
      product.discountPrice > 0 &&
      product.discountPrice < product.originalPrice
        ? product.discountPrice
        : product.originalPrice;

    lines.push(`🛍️ Product: ${product.name}`);
    lines.push(`📦 Quantity: ${qty}`);
    if (typeof effectivePrice === 'number' && Number.isFinite(effectivePrice) && effectivePrice > 0) {
      const subtotal = effectivePrice * qty;
      lines.push(`💰 Price: Rs. ${effectivePrice.toLocaleString()}`);
      lines.push(`💵 Subtotal: Rs. ${subtotal.toLocaleString()}`);
    }
    if (product.category) {
      lines.push(`📂 Category: ${product.category}`);
    }
  } else {
    if (Array.isArray(options.products) && options.products.length > 0) {
      const names = options.products.map((p) => p.name).filter(Boolean).slice(0, 10);
      if (names.length > 0) {
        lines.push(`🛍️ Products: ${names.join(', ')}`);
      }
    }

    lines.push(`📦 Quantity: ${qty}`);

    const offerUnitPrice =
      typeof offer.discountedPrice === 'number' &&
      Number.isFinite(offer.discountedPrice) &&
      offer.discountedPrice > 0
        ? offer.discountedPrice
        : typeof offer.originalPrice === 'number' &&
            Number.isFinite(offer.originalPrice) &&
            offer.originalPrice > 0
          ? offer.originalPrice
          : null;

    if (offerUnitPrice !== null) {
      const subtotal = offerUnitPrice * qty;
      lines.push(`💰 Offer Price: Rs. ${offerUnitPrice.toLocaleString()}`);
      if (qty > 1) {
        lines.push(`💵 Subtotal: Rs. ${subtotal.toLocaleString()}`);
      }
    }
  }

  lines.push('Please confirm my order!');
  return lines.join('\n');
}

export function generateSpecialOfferWhatsAppUrl(
  offer: SpecialOffer,
  phoneNumber: string,
  options: SpecialOfferWhatsAppOptions = {}
): string {
  const phone = (phoneNumber || '').replace(/[^0-9]/g, '');
  const message = buildSpecialOfferWhatsAppMessage(offer, options);
  const encoded = encodeURIComponent(message);
  if (options.useAppIntent) {
    return `whatsapp://send?phone=${phone}&text=${encoded}`;
  }
  return `https://wa.me/${phone}?text=${encoded}`;
}

