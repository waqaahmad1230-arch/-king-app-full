import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildSpecialOfferWhatsAppMessage,
  computeSavingsPercent,
  deriveOfferVideoPosterUrl,
  formatOfferValidityRange,
  generateSpecialOfferWhatsAppUrl,
  getOfferAdminDisplayStatus,
  getOfferScheduleStatus,
  getVisibleSpecialOffers,
  isOfferCurrentlyVisible,
  parseOfferBoundaryMs,
  resolveOfferPrimaryMedia,
  resolveOfferProducts,
  sanitizeImageUrl,
  sanitizeOfferMediaUrl,
  sortSpecialOffers,
  validateSpecialOfferDraft,
} from '../src/utils/specialOffers';
import type { CatalogProduct, SpecialOffer } from '../src/types/catalog';

function makeOffer(overrides: Partial<SpecialOffer> = {}): SpecialOffer {
  return {
    id: overrides.id || 'offer-1',
    title: overrides.title || 'Cyber Gaming Bundle',
    shortDescription: overrides.shortDescription || 'Limited deal on top gear',
    description: overrides.description || 'Full offer terms and bundle details.',
    imageUrl: overrides.imageUrl || 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
    badgeText: overrides.badgeText || '30% OFF',
    originalPrice: 'originalPrice' in overrides ? overrides.originalPrice : 12000,
    discountedPrice: 'discountedPrice' in overrides ? overrides.discountedPrice : 8400,
    isLimitedOffer: overrides.isLimitedOffer ?? false,
    productIds: overrides.productIds || ['prod-1', 'prod-2'],
    startAt: overrides.startAt ?? null,
    endAt: overrides.endAt ?? null,
    isActive: overrides.isActive ?? true,
    displayOrder: overrides.displayOrder ?? 1,
    createdAt: overrides.createdAt || '2026-11-01T00:00:00.000Z',
    updatedAt: overrides.updatedAt || '2026-11-01T00:00:00.000Z',
  };
}

function makeProduct(overrides: Partial<CatalogProduct> = {}): CatalogProduct {
  return {
    id: overrides.id || 'prod-1',
    name: overrides.name || 'KING Headset',
    description: overrides.description || '7.1 RGB Headset',
    originalPrice: overrides.originalPrice ?? 10000,
    discountPrice: overrides.discountPrice ?? 7500,
    stock: overrides.stock ?? 5,
    category: overrides.category || 'Gaming',
    imageUrls: overrides.imageUrls || ['https://example.com/p1.jpg'],
    videoUrls: [],
    isActive: overrides.isActive ?? true,
    createdAt: overrides.createdAt || '2026-11-01T00:00:00.000Z',
    updatedAt: overrides.updatedAt || '2026-11-01T00:00:00.000Z',
  };
}

test('offer visibility respects isActive and optional startAt/endAt windows', () => {
  const nowMs = Date.parse('2026-11-15T12:00:00.000Z');

  assert.equal(isOfferCurrentlyVisible(makeOffer({ isActive: true }), nowMs), true);
  assert.equal(isOfferCurrentlyVisible(makeOffer({ isActive: false }), nowMs), false);
  assert.equal(getOfferScheduleStatus(makeOffer({ isActive: false }), nowMs), 'disabled');

  const futureOffer = makeOffer({ startAt: '2026-11-20T00:00:00.000Z' });
  assert.equal(isOfferCurrentlyVisible(futureOffer, nowMs), false);
  assert.equal(getOfferScheduleStatus(futureOffer, nowMs), 'scheduled');

  const expiredOffer = makeOffer({ endAt: '2026-11-10T23:59:59.000Z' });
  assert.equal(isOfferCurrentlyVisible(expiredOffer, nowMs), false);
  assert.equal(getOfferScheduleStatus(expiredOffer, nowMs), 'expired');

  const liveWindowOffer = makeOffer({
    startAt: '2026-11-01T00:00:00.000Z',
    endAt: '2026-11-30T23:59:59.000Z',
  });
  assert.equal(isOfferCurrentlyVisible(liveWindowOffer, nowMs), true);
  assert.equal(getOfferScheduleStatus(liveWindowOffer, nowMs), 'active');
});

test('date-only boundaries include full local end day', () => {
  const startMs = parseOfferBoundaryMs('2026-11-15', 'start');
  const endMs = parseOfferBoundaryMs('2026-11-15', 'end');
  assert.ok(startMs !== null && endMs !== null);
  assert.ok(endMs > startMs);
  assert.equal(isOfferCurrentlyVisible(makeOffer({ startAt: '2026-11-15', endAt: '2026-11-15' }), startMs + 3600_000), true);
  assert.equal(isOfferCurrentlyVisible(makeOffer({ startAt: '2026-11-15', endAt: '2026-11-15' }), endMs + 1000), false);
});

test('getVisibleSpecialOffers filters hidden offers and sorts by displayOrder then createdAt', () => {
  const nowMs = Date.parse('2026-11-15T12:00:00.000Z');
  const offers = [
    makeOffer({ id: 'o-3', title: 'Third', displayOrder: 3, isActive: true }),
    makeOffer({ id: 'o-disabled', title: 'Hidden', displayOrder: 0, isActive: false }),
    makeOffer({ id: 'o-expired', title: 'Expired', displayOrder: 0, isActive: true, endAt: '2026-11-01' }),
    makeOffer({ id: 'o-1-old', title: 'First Old', displayOrder: 1, createdAt: '2026-10-01T00:00:00.000Z' }),
    makeOffer({ id: 'o-1-new', title: 'First New', displayOrder: 1, createdAt: '2026-11-10T00:00:00.000Z' }),
  ];

  const sortedAll = sortSpecialOffers(offers);
  assert.deepEqual(
    sortedAll.map((o) => o.id),
    ['o-expired', 'o-disabled', 'o-1-new', 'o-1-old', 'o-3']
  );

  const visible = getVisibleSpecialOffers(offers, nowMs);
  assert.deepEqual(
    visible.map((o) => o.id),
    ['o-1-new', 'o-1-old', 'o-3']
  );
});

test('resolveOfferProducts resolves active catalog products and safely flags deleted or inactive IDs', () => {
  const catalog = [
    makeProduct({ id: 'p1', name: 'Active Mouse', isActive: true }),
    makeProduct({ id: 'p2', name: 'Inactive Pad', isActive: false }),
    makeProduct({ id: 'p3', name: 'Active Monitor', isActive: true }),
  ];

  const customerResolved = resolveOfferProducts(['p3', 'deleted-99', 'p1', 'p2', 'p1'], catalog, false);
  assert.deepEqual(
    customerResolved.availableProducts.map((p) => p.id),
    ['p3', 'p1']
  );
  assert.deepEqual(customerResolved.unavailableProductIds, ['deleted-99', 'p2']);

  const adminResolved = resolveOfferProducts(['p2', 'deleted-99'], catalog, true);
  assert.deepEqual(
    adminResolved.availableProducts.map((p) => p.id),
    ['p2']
  );
  assert.deepEqual(adminResolved.unavailableProductIds, ['deleted-99']);
});

test('validateSpecialOfferDraft, sanitizeImageUrl, savings, and date range formatting work cleanly', () => {
  assert.equal(validateSpecialOfferDraft({ title: '' }).valid, false);
  assert.equal(
    validateSpecialOfferDraft({
      title: 'Flash Promo',
      originalPrice: 5000,
      discountedPrice: 6000,
    }).valid,
    false
  );
  assert.equal(
    validateSpecialOfferDraft({
      title: 'Flash Promo',
      startAt: '2026-12-10',
      endAt: '2026-12-01',
    }).valid,
    false
  );
  assert.equal(
    validateSpecialOfferDraft({
      title: 'Flash Promo',
      productIds: Array.from({ length: 31 }, (_, i) => `p-${i}`),
    }).valid,
    false
  );
  assert.equal(
    validateSpecialOfferDraft({
      title: 'Valid Promo',
      shortDescription: 'Best deal this week',
      originalPrice: 10000,
      discountedPrice: 7500,
      startAt: '2026-11-01',
      endAt: '2026-12-01',
      productIds: ['p1', 'p2'],
    }).valid,
    true
  );

  assert.equal(sanitizeImageUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeImageUrl('https://res.cloudinary.com/demo/image/upload/x.png'), 'https://res.cloudinary.com/demo/image/upload/x.png');
  assert.equal(computeSavingsPercent(10000, 7500), 25);
  assert.equal(computeSavingsPercent(10000, 12000), null);
  assert.ok(formatOfferValidityRange('2026-11-01', '2026-11-30')?.includes('–'));
});

test('firestore rules and blueprint cover king_shop_special_offers securely', () => {
  const rulesText = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  assert.match(rulesText, /match \/king_shop_special_offers\/\{offerId\}/);
  assert.match(rulesText, /allow get: if isAdmin\(\) \|\| isPubliclyValidSpecialOffer\(resource\.data\);/);
  assert.match(rulesText, /allow list: if isAdmin\(\);/);
  assert.match(rulesText, /allow create: if isAdmin\(\) && isValidId\(offerId\) && isValidSpecialOffer\(request\.resource\.data\);/);
  assert.match(rulesText, /allow delete: if isAdmin\(\) && isValidId\(offerId\);/);
  assert.match(rulesText, /'mediaType'/);
  assert.match(rulesText, /'videoUrl'/);
  assert.match(rulesText, /'videoThumbnailUrl'/);

  const blueprint = JSON.parse(fs.readFileSync(path.resolve('firebase-blueprint.json'), 'utf8'));
  assert.ok(blueprint.entities?.SpecialOffer, 'SpecialOffer schema missing in firebase-blueprint.json');
  assert.ok(blueprint.entities?.SpecialOffer?.properties?.videoUrl, 'SpecialOffer videoUrl missing in firebase-blueprint.json');
  assert.ok(blueprint.entities?.SpecialOffer?.properties?.mediaType, 'SpecialOffer mediaType missing in firebase-blueprint.json');
  assert.ok(blueprint.firestore?.['/king_shop_special_offers/{offerId}'], 'king_shop_special_offers collection missing in firebase-blueprint.json');
});

test('CatalogView places KING SPECIAL OFFERS directly below KingShopRewardsSection and preserves existing WhatsApp checkout', () => {
  const catalogViewSrc = fs.readFileSync(path.resolve('src/components/CatalogView.tsx'), 'utf8');
  const rewardsIdx = catalogViewSrc.indexOf('<KingShopRewardsSection');
  const offersIdx = catalogViewSrc.indexOf('<KingSpecialOffersCarousel');
  const categoryStickyIdx = catalogViewSrc.indexOf('Sticky Category Filters Row');

  assert.ok(rewardsIdx !== -1, 'KingShopRewardsSection must remain in CatalogView.tsx');
  assert.ok(offersIdx !== -1, 'KingSpecialOffersCarousel must be mounted in CatalogView.tsx');
  assert.ok(categoryStickyIdx !== -1, 'Sticky Category Filters Row must remain in CatalogView.tsx');
  assert.ok(
    rewardsIdx < offersIdx && offersIdx < categoryStickyIdx,
    'KingSpecialOffersCarousel must render directly below KingShopRewardsSection and above Category Filters'
  );
  assert.match(catalogViewSrc, /<SpecialOfferDetailsModal[\s\S]*onSelectProduct=\{handleSelectProduct\}/);
  assert.match(catalogViewSrc, /onOrderOffer=\{handleOrderOfferFromCard\}/);

  const carouselSrc = fs.readFileSync(path.resolve('src/components/KingSpecialOffersCarousel.tsx'), 'utf8');
  assert.match(carouselSrc, /KING SPECIAL OFFERS/);
  assert.match(carouselSrc, /Exclusive deals &amp; limited offers|Exclusive deals & limited offers/);
  assert.match(carouselSrc, /onOrderOffer=\{onOrderOffer\}/);

  const adminPanelSrc = fs.readFileSync(path.resolve('src/components/SecretAdminPanel.tsx'), 'utf8');
  assert.match(adminPanelSrc, /id: 'special_offers', label: 'Special Offers'/);
  assert.match(adminPanelSrc, /<SpecialOffersAdminSection/);

  const offersAdminSrc = fs.readFileSync(path.resolve('src/components/SpecialOffersAdminSection.tsx'), 'utf8');
  assert.match(offersAdminSrc, /uploadFileToCloudinary/);
  assert.match(offersAdminSrc, /<KingSpecialOfferCard offer=\{livePreviewOffer\} isFeatured \/>/);
  assert.doesNotMatch(offersAdminSrc, /window\.confirm|window\.alert/);
});

test('WhatsApp offer message and URL generation include configured number, offer/product details, price, quantity, and URL encoding', () => {
  const catalogServiceSrc = fs.readFileSync(path.resolve('src/services/catalogService.ts'), 'utf8');
  assert.match(catalogServiceSrc, /export const OWNER_WHATSAPP = '923258448284';/);
  assert.match(catalogServiceSrc, /export const KING_SHOP_WHATSAPP_NUMBER = '923258448284';/);
  assert.match(catalogServiceSrc, /export function orderSpecialOfferOnWhatsApp/);

  const offer = makeOffer({
    title: 'Weekend Mega Gaming Deal & Save',
    badgeText: '25% OFF',
    originalPrice: 12000,
    discountedPrice: 8400,
  });
  const product = makeProduct({
    name: 'KING Elite Mouse',
    originalPrice: 6000,
    discountPrice: 4500,
    category: 'Gaming',
  });

  // 1. Standalone offer with offer price & quantity
  const offerUrl = generateSpecialOfferWhatsAppUrl(offer, '923258448284', { quantity: 2 });
  assert.ok(offerUrl.startsWith('https://wa.me/923258448284?text='));
  const decodedOfferMsg = decodeURIComponent(offerUrl.split('?text=')[1]);
  assert.match(decodedOfferMsg, /Weekend Mega Gaming Deal & Save/);
  assert.match(decodedOfferMsg, /Quantity: 2/);
  assert.match(decodedOfferMsg, /Rs\. 8,400/);
  assert.match(decodedOfferMsg, /Rs\. 16,800/);

  // 2. Offer with specific product
  const productOfferMsg = buildSpecialOfferWhatsAppMessage(offer, { product, quantity: 3 });
  assert.match(productOfferMsg, /Offer: Weekend Mega Gaming Deal & Save/);
  assert.match(productOfferMsg, /Product: KING Elite Mouse/);
  assert.match(productOfferMsg, /Quantity: 3/);
  assert.match(productOfferMsg, /Rs\. 4,500/);
  assert.match(productOfferMsg, /Rs\. 13,500/);

  // 3. Offer without price must NEVER invent a price
  const noPriceOffer = makeOffer({
    title: 'Flash Promo',
    originalPrice: null,
    discountedPrice: null,
  });
  const noPriceMsg = buildSpecialOfferWhatsAppMessage(noPriceOffer, { quantity: 1 });
  assert.match(noPriceMsg, /Offer: Flash Promo/);
  assert.match(noPriceMsg, /Quantity: 1/);
  assert.doesNotMatch(noPriceMsg, /Rs\./);
});

test('KingSpecialOfferCard and SpecialOfferDetailsModal use uncropped object-contain images, independent Order buttons, and safe Admin Preview', () => {
  const cardSrc = fs.readFileSync(path.resolve('src/components/KingSpecialOfferCard.tsx'), 'utf8');
  assert.match(cardSrc, /referrerPolicy="no-referrer"/);
  assert.match(cardSrc, /object-contain/);
  assert.doesNotMatch(cardSrc, /object-cover/);
  assert.doesNotMatch(cardSrc, /group-hover:scale-105/);
  assert.match(cardSrc, /role=\{onClick \? 'button' : undefined\}/);
  assert.match(cardSrc, /e\.key === 'Enter' \|\| e\.key === ' '/);
  // Admin preview omits onOrderOffer, so Order button stays hidden/inert unless handler provided
  assert.match(cardSrc, /\{onOrderOffer && \(/);
  assert.match(cardSrc, /e\.stopPropagation\(\);\s*onOrderOffer\(offer\);/);

  const modalSrc = fs.readFileSync(path.resolve('src/components/SpecialOfferDetailsModal.tsx'), 'utf8');
  assert.match(modalSrc, /object-contain mx-auto/);
  assert.match(modalSrc, /object-contain bg-slate-950/);
  assert.doesNotMatch(modalSrc, /object-cover/);
  assert.match(modalSrc, /orderOnWhatsApp/);
  assert.match(modalSrc, /orderSpecialOfferOnWhatsApp/);
  // Per-row Order button stops propagation and respects stock while row click keeps onSelectProduct
  assert.match(modalSrc, /onClose\(\);\s*onSelectProduct\(product\);/);
  assert.match(modalSrc, /disabled=\{outOfStock\}[\s\S]*e\.stopPropagation\(\);\s*triggerProductWhatsAppOrder\(product, 1\);/);
  // Prominent footer Order via WhatsApp CTA
  assert.match(modalSrc, /Order via WhatsApp/);
});

test('Feature 1: Photo + Video upload, Cloudinary poster derivation, and unchanged card dimensions', () => {
  assert.equal(sanitizeOfferMediaUrl('javascript:alert(1)'), '');
  const sampleVideo = 'https://res.cloudinary.com/xb0o3xwi/video/upload/v1700000000/promo.mp4';
  assert.equal(sanitizeOfferMediaUrl(sampleVideo), sampleVideo);

  const derivedPoster = deriveOfferVideoPosterUrl(sampleVideo);
  assert.equal(
    derivedPoster,
    'https://res.cloudinary.com/xb0o3xwi/video/upload/so_0,q_auto:good,f_auto/v1700000000/promo.jpg'
  );

  // Explicit image poster takes precedence over auto-derived poster
  assert.equal(
    deriveOfferVideoPosterUrl(sampleVideo, 'https://res.cloudinary.com/xb0o3xwi/image/upload/banner.jpg'),
    'https://res.cloudinary.com/xb0o3xwi/image/upload/banner.jpg'
  );

  const videoOnlyMedia = resolveOfferPrimaryMedia({
    imageUrl: '',
    mediaType: 'video',
    videoUrl: sampleVideo,
  });
  assert.equal(videoOnlyMedia.primaryType, 'video');
  assert.equal(videoOnlyMedia.hasVideo, true);
  assert.equal(videoOnlyMedia.posterUrl, derivedPoster);

  assert.equal(
    validateSpecialOfferDraft({
      title: 'Video Deal',
      videoUrl: 'ftp://invalid.example.com/v.mp4',
    }).valid,
    false
  );
  assert.equal(
    validateSpecialOfferDraft({
      title: 'Video Deal',
      videoUrl: sampleVideo,
      mediaType: 'video',
    }).valid,
    true
  );

  const offersAdminSrc = fs.readFileSync(path.resolve('src/components/SpecialOffersAdminSection.tsx'), 'utf8');
  assert.match(offersAdminSrc, /accept="video\/\*"/);
  assert.match(offersAdminSrc, /validateProductFile\(file,\s*'video'\)/);
  assert.match(offersAdminSrc, /readMediaDurationSeconds\(file,\s*'video'\)/);
  assert.match(offersAdminSrc, /uploadFileToCloudinary\(selectedVideoFile,\s*'video'/);

  // Exact card dimensions remain untouched
  const cardSrc = fs.readFileSync(path.resolve('src/components/KingSpecialOfferCard.tsx'), 'utf8');
  assert.match(cardSrc, /relative h-40 sm:h-44 w-full overflow-hidden bg-\[#070b14\]/);
  const carouselSrc = fs.readFileSync(path.resolve('src/components/KingSpecialOffersCarousel.tsx'), 'utf8');
  assert.match(carouselSrc, /w-\[83%\] sm:w-\[80%\] shrink-0 snap-center/);
});

test('Feature 2: Touch opens offer inline in KING SHOP with More Special Offers carousel and back preservation', () => {
  const catalogViewSrc = fs.readFileSync(path.resolve('src/components/CatalogView.tsx'), 'utf8');
  assert.match(catalogViewSrc, /variant="section"/);
  assert.match(catalogViewSrc, /otherOffers=\{specialOffers\.filter\(\(item\) => item\.id !== selectedOffer\.id\)\}/);
  assert.match(catalogViewSrc, /returnOfferAfterProduct/);
  assert.match(catalogViewSrc, /handleBackFromOffer/);

  const modalSrc = fs.readFileSync(path.resolve('src/components/SpecialOfferDetailsModal.tsx'), 'utf8');
  assert.match(modalSrc, /<KingSpecialOffersCarousel[\s\S]*offers=\{otherOffers\}/);
  assert.match(modalSrc, /<video[\s\S]*controls[\s\S]*playsInline/);
});

test('Feature 3 & 4: Server-time Pending/Active scheduling transitions, republishing, and 4s carousel auto-slide', () => {
  const scheduledOffer = makeOffer({
    isActive: true,
    startAt: '2026-12-01',
    endAt: '2026-12-10',
  });

  const beforeStartMs = Date.parse('2026-11-25T12:00:00.000Z');
  const duringWindowMs = Date.parse('2026-12-05T12:00:00.000Z');
  const afterExpiryMs = Date.parse('2026-12-15T12:00:00.000Z');

  // Before start date -> Pending (hidden from customer carousel)
  assert.equal(getOfferAdminDisplayStatus(scheduledOffer, beforeStartMs).label, 'Pending (Scheduled)');
  assert.equal(isOfferCurrentlyVisible(scheduledOffer, beforeStartMs), false);

  // Between start and expiry -> Active (visible in customer carousel)
  assert.equal(getOfferAdminDisplayStatus(scheduledOffer, duringWindowMs).label, 'Active');
  assert.equal(isOfferCurrentlyVisible(scheduledOffer, duringWindowMs), true);

  // After expiry -> automatically Pending (hidden from customer carousel, preserved in admin)
  assert.equal(getOfferAdminDisplayStatus(scheduledOffer, afterExpiryMs).label, 'Pending (Expired)');
  assert.equal(isOfferCurrentlyVisible(scheduledOffer, afterExpiryMs), false);

  // Republish by updating expiry date into the future -> Active again
  const republishedOffer = makeOffer({
    ...scheduledOffer,
    endAt: '2026-12-25',
  });
  assert.equal(getOfferAdminDisplayStatus(republishedOffer, afterExpiryMs).label, 'Active');
  assert.equal(isOfferCurrentlyVisible(republishedOffer, afterExpiryMs), true);

  // Backend & service expose authoritative server clock + periodic refresh
  const backendSrc = fs.readFileSync(path.resolve('server/kingShopBackend.ts'), 'utf8');
  assert.match(backendSrc, /serverNow:\s*new Date\(nowMs\)\.toISOString\(\)/);

  const serviceSrc = fs.readFileSync(path.resolve('src/services/specialOffersService.ts'), 'utf8');
  assert.match(serviceSrc, /export async function fetchServerClockNowMs/);
  assert.match(serviceSrc, /setInterval\([\s\S]*60_000/);

  const carouselSrc = fs.readFileSync(path.resolve('src/components/KingSpecialOffersCarousel.tsx'), 'utf8');
  assert.match(carouselSrc, /DEFAULT_CAROUSEL_AUTO_SLIDE_MS = 4000/);
  assert.match(carouselSrc, /window\.setInterval\(/);
});


