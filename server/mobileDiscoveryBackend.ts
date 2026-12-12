import { isIP } from 'node:net';
import dns from 'node:dns/promises';
import express from 'express';
import type { Express, Request, RequestHandler, Response } from 'express';
import type { Firestore } from 'firebase-admin/firestore';
import { GoogleGenAI } from '@google/genai';
import {
  PAKISTAN_MOBILE_MASTER_SEED,
  type PakistanAvailabilityCategory,
  type PakistanMobileSeedRecord,
} from './pakistanMobileSeed.ts';
import {
  listResolvedKeys,
  recordKeyHealthResult,
  scrubSecretText,
  syncVaultFromRemote,
} from './aiVault.ts';
import type {
  ApproveDiscoveredModelResponse,
  GroundingSourceLink,
  LiveDiscoveryProviderStatus,
  MobileDiscoveryResult,
  MobileDiscoverySearchResponse,
  MobileDuplicateStatus,
  MobileImageAttribution,
  MobileSpecVerificationStatus,
  PermanentMasterCatalogResponse,
} from '../src/types/mobileDiscovery.ts';

export const MOBILE_MASTER_COLLECTION = 'king_shop_mobile_master';
export const CATALOG_PRODUCTS_COLLECTION = 'catalog_products';
export const ADMIN_AUDIT_COLLECTION = 'king_shop_admin_audit';

export const MOBILE_DISCOVERY_MODEL_CASCADE = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
] as const;

const FORBIDDEN_IMAGE_HOST_PATTERNS = [
  'unsplash.com',
  'images.unsplash.com',
  'pexels.com',
  'images.pexels.com',
  'pixabay.com',
  'shutterstock.com',
  'istockphoto.com',
  'gettyimages.com',
  'depositphotos.com',
  '123rf.com',
  'dreamstime.com',
  'freepik.com',
  'fal.ai',
  'fal.media',
  'oaidalleapiprodscus',
  'replicate.delivery',
  'midjourney.com',
  'stability.ai',
];

const ALLOWED_CLOUDINARY_PREFIX = 'https://res.cloudinary.com/xb0o3xwi/image/';

export interface RawGroundedMobileCandidate {
  brand: string;
  model: string;
  series?: string;
  modelNumber?: string;
  aliases?: string[];
  ramVariants?: string[];
  storageVariants?: string[];
  display?: {
    size?: string;
    type?: string;
    resolution?: string;
  };
  processor?: string;
  gpu?: string;
  rearCamera?: string;
  frontCamera?: string;
  battery?: string;
  charging?: string;
  os?: string;
  network?: string;
  dimensions?: string;
  weight?: string;
  colors?: string[];
  launchYear?: number;
  pakistanAvailability?: PakistanAvailabilityCategory;
  warranty?: string;
  officialImageUrl?: string;
  imageSourcePageUrl?: string;
  officialSourceUrl?: string;
  specsVerification?: Record<string, MobileSpecVerificationStatus>;
}

export interface GroundedSearchAdapterResponse {
  found: boolean;
  models: RawGroundedMobileCandidate[];
  hasMore: boolean;
  groundingModel: string;
  sources: GroundingSourceLink[];
  webSearchQueries: string[];
}

export type MobileDiscoveryAdapter = (params: {
  query: string;
  page: number;
  excludeModels: string[];
}) => Promise<GroundedSearchAdapterResponse>;

export type PhotoDiscoveryAdapter = (params: {
  brand: string;
  model: string;
  modelNumber: string;
  candidateImageUrl?: string;
  candidateSourcePageUrl?: string;
}) => Promise<MobileImageAttribution>;

export interface RegisterMobileDiscoveryOptions {
  getDb: () => Firestore;
  getNow: () => Date;
  authenticateFirebaseToken: RequestHandler;
  requireSuperAdmin: RequestHandler;
  generalApiRateLimiter: RequestHandler;
  mobileDiscoveryAdapter?: MobileDiscoveryAdapter;
  photoDiscoveryAdapter?: PhotoDiscoveryAdapter;
}

export function slugifyToken(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeMatchText(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeCompactModelNumber(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function computeMasterCatalogId(brand: string, modelNumber: string, model: string): string {
  const brandSlug = slugifyToken(brand).slice(0, 24) || 'mobile';
  const modelSlug = slugifyToken(modelNumber || model).slice(0, 48) || slugifyToken(model).slice(0, 48) || 'unknown';
  return `pk-${brandSlug}-${modelSlug}`;
}

export function computeLocalSeedCatalogId(record: Pick<PakistanMobileSeedRecord, 'brand' | 'model'>): string {
  return `ref-pk-${record.brand.toLowerCase().replace(/[^a-z0-9]/g, '')}-${record.model.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
}

export function isForbiddenStockOrAiImageUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('data:') || lower.startsWith('javascript:') || lower.startsWith('blob:')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    return FORBIDDEN_IMAGE_HOST_PATTERNS.some((pattern) => host === pattern || host.endsWith(`.${pattern}`));
  } catch {
    return true;
  }
}

export function isCloudinaryAdminUploadUrl(rawUrl: string): boolean {
  return String(rawUrl || '').trim().startsWith(ALLOWED_CLOUDINARY_PREFIX);
}

function isPrivateOrDisallowedIp(ip: string): boolean {
  if (!ip) return true;
  const lower = ip.toLowerCase();
  if (lower === '::1' || lower === '::') return true;
  if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) return true;
  if (lower.startsWith('::ffff:')) {
    return isPrivateOrDisallowedIp(lower.slice(7));
  }
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return isIP(ip) === 0;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

async function assertSafePublicHttpsUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS image URLs are allowed.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Disallowed local or internal hostname.');
  }
  if (isIP(hostname) !== 0) {
    if (isPrivateOrDisallowedIp(hostname)) {
      throw new Error('Disallowed private IP address.');
    }
    return parsed;
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error('DNS lookup returned no public addresses.');
  }
  for (const rec of records) {
    if (isPrivateOrDisallowedIp(rec.address)) {
      throw new Error('Hostname resolved to a private IP address.');
    }
  }
  return parsed;
}

function getLicenseClassification(licenseShortName: string): {
  allowed: boolean;
  licenseStatus: MobileImageAttribution['licenseStatus'];
} {
  const lower = String(licenseShortName || '').trim().toLowerCase();
  if (!lower) return { allowed: false, licenseStatus: 'unverified' };
  if (
    lower.includes('noncommercial') ||
    lower.includes('-nc') ||
    lower.includes('fair use') ||
    lower.includes('copyrighted') ||
    lower.includes('all rights reserved')
  ) {
    return { allowed: false, licenseStatus: 'unverified' };
  }
  if (lower.includes('public domain') || lower === 'pd' || lower.startsWith('pd-') || lower.includes('cc0')) {
    return { allowed: true, licenseStatus: 'public_domain' };
  }
  if (lower.includes('cc by') || lower.includes('cc-by') || lower.includes('gfdl') || lower.includes('free art')) {
    return { allowed: true, licenseStatus: 'creative_commons' };
  }
  return { allowed: false, licenseStatus: 'unverified' };
}

function scoreModelTokenMatch(titleOrDesc: string, brand: string, model: string, modelNumber: string): 'exact_match' | 'likely_match' | 'unmatched' {
  const hay = normalizeMatchText(titleOrDesc);
  if (!hay) return 'unmatched';
  const brandNorm = normalizeMatchText(brand);
  const compactNum = normalizeCompactModelNumber(modelNumber);
  const stopWords = new Set(['phone', 'smartphone', 'mobile', '5g', '4g', 'lte', 'dual', 'sim', 'edition', 'the']);
  const modelTokens = normalizeMatchText(model)
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopWords.has(t));

  if (compactNum && compactNum.length >= 4 && normalizeCompactModelNumber(titleOrDesc).includes(compactNum)) {
    return 'exact_match';
  }
  const hasBrand = !brandNorm || hay.includes(brandNorm) || brandNorm.split(/\s+/).some((b) => b.length >= 3 && hay.includes(b));
  if (!hasBrand) return 'unmatched';

  if (modelTokens.length === 0) return 'unmatched';
  const matchedTokens = modelTokens.filter((tok) => hay.includes(tok));
  if (matchedTokens.length === modelTokens.length) {
    return 'exact_match';
  }
  if (matchedTokens.length >= Math.max(1, Math.ceil(modelTokens.length * 0.7))) {
    return 'likely_match';
  }
  return 'unmatched';
}

export async function searchWikimediaCommonsPhoto(
  brand: string,
  model: string,
  modelNumber: string
): Promise<MobileImageAttribution | null> {
  const searchTerm = `${brand} ${model}`.replace(/\s+/g, ' ').trim();
  if (!searchTerm) return null;

  const endpoint =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6` +
    `&gsrsearch=${encodeURIComponent(searchTerm)}&gsrlimit=6&prop=imageinfo&iiprop=url|extmetadata|mime&format=json&origin=*`;

  try {
    const res = await fetch(endpoint, {
      headers: {
        'User-Agent': 'KingShopMobileCatalog/1.0 (https://king-5f52e.web.app)',
      },
      signal: AbortSignal.timeout(4_500),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as any;
    const pages = Object.values(json?.query?.pages || {}) as any[];
    if (pages.length === 0) return null;

    let bestCandidate: {
      score: number;
      attribution: MobileImageAttribution;
    } | null = null;

    for (const page of pages) {
      const info = Array.isArray(page?.imageinfo) ? page.imageinfo[0] : null;
      if (!info) continue;
      const url = String(info.url || '').trim();
      const descriptionUrl = String(info.descriptionurl || '').trim();
      const mime = String(info.mime || '').toLowerCase();
      if (!url.startsWith('https://commons.wikimedia.org/') && !url.startsWith('https://upload.wikimedia.org/')) {
        continue;
      }
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) {
        continue;
      }

      const meta = info.extmetadata || {};
      const licenseName = String(meta?.LicenseShortName?.value || meta?.UsageTerms?.value || '').replace(/<[^>]+>/g, '').trim();
      const licenseCheck = getLicenseClassification(licenseName);
      if (!licenseCheck.allowed) continue;

      const artist = String(meta?.Artist?.value || '').replace(/<[^>]+>/g, '').trim().slice(0, 120);
      const objName = String(meta?.ObjectName?.value || page?.title || '').replace(/<[^>]+>/g, '').trim();
      const imageDesc = String(meta?.ImageDescription?.value || '').replace(/<[^>]+>/g, '').trim();
      const matchLevel = scoreModelTokenMatch(`${objName} ${page?.title || ''} ${imageDesc}`, brand, model, modelNumber);
      if (matchLevel === 'unmatched') continue;

      const score = matchLevel === 'exact_match' ? 2 : 1;
      if (!bestCandidate || score > bestCandidate.score) {
        bestCandidate = {
          score,
          attribution: {
            status: 'verified',
            imageUrl: url,
            galleryUrls: [url],
            sourcePageUrl: descriptionUrl || url,
            sourceDomain: 'commons.wikimedia.org',
            licenseStatus: licenseCheck.licenseStatus,
            licenseName: licenseName || 'Wikimedia Open License',
            modelMatchStatus: matchLevel,
            attributionText: artist
              ? `Wikimedia Commons (${licenseName || 'Open License'}) — ${artist}`
              : `Wikimedia Commons (${licenseName || 'Open License'})`,
          },
        };
      }
    }

    return bestCandidate?.attribution || null;
  } catch {
    return null;
  }
}

export async function verifyOfficialImageUrl(
  candidateImageUrl: string,
  sourcePageUrl = ''
): Promise<MobileImageAttribution | null> {
  const cleanUrl = String(candidateImageUrl || '').trim();
  if (!cleanUrl || isForbiddenStockOrAiImageUrl(cleanUrl)) return null;

  try {
    const parsedUrl = await assertSafePublicHttpsUrl(cleanUrl);
    if (isCloudinaryAdminUploadUrl(cleanUrl)) {
      return {
        status: 'verified',
        imageUrl: cleanUrl,
        galleryUrls: [cleanUrl],
        sourcePageUrl: sourcePageUrl || cleanUrl,
        sourceDomain: parsedUrl.hostname,
        licenseStatus: 'admin_uploaded',
        licenseName: 'Super Admin Uploaded Official Asset',
        modelMatchStatus: 'admin_verified',
        attributionText: 'Verified Super Admin Cloudinary upload',
      };
    }

    let response = await fetch(parsedUrl.toString(), {
      method: 'HEAD',
      redirect: 'error',
      signal: AbortSignal.timeout(4_000),
      headers: {
        'User-Agent': 'KingShopMobileCatalog/1.0 (https://king-5f52e.web.app)',
      },
    });

    if (response.status === 405 || response.status === 501) {
      response = await fetch(parsedUrl.toString(), {
        method: 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(4_000),
        headers: {
          Range: 'bytes=0-1023',
          'User-Agent': 'KingShopMobileCatalog/1.0 (https://king-5f52e.web.app)',
        },
      });
    }

    if (!response.ok) return null;
    const contentType = String(response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/') || contentType.includes('svg')) {
      return null;
    }

    const host = parsedUrl.hostname.toLowerCase();
    const isWikimedia = host.includes('wikimedia.org');

    return {
      status: 'verified',
      imageUrl: cleanUrl,
      galleryUrls: [cleanUrl],
      sourcePageUrl: sourcePageUrl || cleanUrl,
      sourceDomain: host,
      licenseStatus: isWikimedia ? 'creative_commons' : 'official_oem',
      licenseName: isWikimedia ? 'Wikimedia Open License' : `Verified Source (${host})`,
      modelMatchStatus: 'likely_match',
      attributionText: `Verified product image from ${host}`,
    };
  } catch {
    return null;
  }
}

export async function resolveVerifiedMobilePhoto(params: {
  brand: string;
  model: string;
  modelNumber: string;
  candidateImageUrl?: string;
  candidateSourcePageUrl?: string;
}): Promise<MobileImageAttribution> {
  const wikimedia = await searchWikimediaCommonsPhoto(params.brand, params.model, params.modelNumber);
  if (wikimedia) {
    return wikimedia;
  }

  if (params.candidateImageUrl) {
    const oem = await verifyOfficialImageUrl(params.candidateImageUrl, params.candidateSourcePageUrl);
    if (oem) {
      return oem;
    }
  }

  return {
    status: 'image_missing',
    imageUrl: '',
    galleryUrls: [],
    sourcePageUrl: params.candidateSourcePageUrl || '',
    sourceDomain: '',
    licenseStatus: 'none',
    licenseName: 'None',
    modelMatchStatus: 'unmatched',
    attributionText: 'Original Product Photo Not Available — Super Admin may upload an official verified photo.',
  };
}

function buildEmptyDuplicateStatus(): MobileDuplicateStatus {
  return {
    isInLocal55: false,
    isInPermanentMaster: false,
    isInKingShop: false,
  };
}

export function doesModelMatchIdentifiers(
  target: { brand: string; model: string; modelNumber: string; aliases?: string[] },
  candidate: { brand?: string; model?: string; modelNumber?: string; aliases?: string[] }
): boolean {
  const tBrand = normalizeMatchText(target.brand);
  const tModel = normalizeMatchText(target.model);
  const tNum = normalizeCompactModelNumber(target.modelNumber);
  const tAliases = (target.aliases || []).map(normalizeMatchText).filter(Boolean);

  const cBrand = normalizeMatchText(candidate.brand || '');
  const cModel = normalizeMatchText(candidate.model || '');
  const cNum = normalizeCompactModelNumber(candidate.modelNumber || '');
  const cAliases = (candidate.aliases || []).map(normalizeMatchText).filter(Boolean);

  if (tNum && cNum && tNum.length >= 4 && tNum === cNum) {
    return true;
  }
  if (tBrand && cBrand && tBrand === cBrand && tModel && cModel && tModel === cModel) {
    return true;
  }
  if (tBrand && cBrand && tBrand === cBrand) {
    if (tAliases.some((a) => a === cModel || cAliases.includes(a))) {
      return true;
    }
    if (cAliases.some((a) => a === tModel)) {
      return true;
    }
  }
  return false;
}

export function computeDuplicateStatus(
  target: { brand: string; model: string; modelNumber: string; masterId?: string; aliases?: string[] },
  permanentMasters: Array<{ masterId: string; brand: string; model: string; modelNumber: string; aliases?: string[] }>,
  shopProducts: Array<{ id: string; name: string; brand?: string; model?: string; referenceCatalogId?: string }>
): MobileDuplicateStatus {
  const localMatch = PAKISTAN_MOBILE_MASTER_SEED.find((seed) =>
    doesModelMatchIdentifiers(target, {
      brand: seed.brand,
      model: seed.model,
      modelNumber: seed.modelNumber,
    })
  );

  const permMatch = permanentMasters.find(
    (m) =>
      (target.masterId && m.masterId === target.masterId) ||
      doesModelMatchIdentifiers(target, {
        brand: m.brand,
        model: m.model,
        modelNumber: m.modelNumber,
        aliases: m.aliases,
      })
  );

  const targetMasterId = target.masterId || permMatch?.masterId || (localMatch ? computeLocalSeedCatalogId(localMatch) : '');
  const tBrand = normalizeMatchText(target.brand);
  const tModel = normalizeMatchText(target.model);

  const shopMatch = shopProducts.find((prod) => {
    if (targetMasterId && prod.referenceCatalogId && prod.referenceCatalogId === targetMasterId) {
      return true;
    }
    const pBrand = normalizeMatchText(prod.brand || '');
    const pModel = normalizeMatchText(prod.model || '');
    if (tBrand && pBrand && tBrand === pBrand && tModel && pModel && pModel === tModel) {
      return true;
    }
    const fullName = normalizeMatchText(prod.name || '');
    return Boolean(tBrand && tModel && fullName.includes(tBrand) && fullName.includes(tModel));
  });

  return {
    isInLocal55: Boolean(localMatch),
    isInPermanentMaster: Boolean(permMatch),
    isInKingShop: Boolean(shopMatch),
    existingMasterId: permMatch?.masterId || (localMatch ? computeLocalSeedCatalogId(localMatch) : undefined),
    existingShopProductId: shopMatch?.id,
    existingShopProductName: shopMatch?.name,
  };
}

export function mapSeedRecordToDiscoveryResult(
  seed: PakistanMobileSeedRecord,
  duplicateStatus: MobileDuplicateStatus = buildEmptyDuplicateStatus()
): MobileDiscoveryResult {
  const masterId = computeLocalSeedCatalogId(seed);
  const hasPhoto = Boolean(seed.imageUrl) && seed.imageStatus === 'verified';
  return {
    tempId: masterId,
    catalogOrigin: 'local_seed_55',
    masterId,
    brand: seed.brand,
    model: seed.model,
    series: seed.series,
    modelNumber: seed.modelNumber,
    aliases: [],
    ramVariants: seed.ramVariants,
    storageVariants: seed.storageVariants,
    display: seed.display,
    processor: seed.processor,
    gpu: seed.gpu,
    rearCamera: seed.rearCamera,
    frontCamera: seed.frontCamera,
    battery: seed.battery,
    charging: seed.charging,
    os: seed.os,
    network: seed.network,
    dimensions: seed.dimensions,
    weight: seed.weight,
    colors: seed.colors,
    launchYear: seed.launchYear,
    pakistanAvailability: seed.pakistanAvailability,
    warranty: seed.warranty,
    ptaStatus: 'needs_verification',
    imageUrl: hasPhoto ? seed.imageUrl : '',
    galleryUrls: hasPhoto ? (seed.galleryUrls?.length ? seed.galleryUrls : [seed.imageUrl]) : [],
    imageSource: seed.imageSource,
    imageStatus: hasPhoto ? 'verified' : 'image_missing',
    imageAttribution: {
      status: hasPhoto ? 'verified' : 'image_missing',
      imageUrl: hasPhoto ? seed.imageUrl : '',
      galleryUrls: hasPhoto ? (seed.galleryUrls?.length ? seed.galleryUrls : [seed.imageUrl]) : [],
      sourcePageUrl: seed.sourceUrl,
      sourceDomain: hasPhoto ? 'commons.wikimedia.org' : '',
      licenseStatus: hasPhoto ? 'creative_commons' : 'none',
      licenseName: hasPhoto ? seed.imageSource : 'None',
      modelMatchStatus: hasPhoto ? 'exact_match' : 'unmatched',
      attributionText: hasPhoto
        ? seed.imageSource
        : 'Original Product Photo Not Available — Super Admin may upload an official verified photo.',
    },
    sourceUrl: seed.sourceUrl,
    sources: seed.sourceUrl
      ? [
          {
            title: `${seed.brand} ${seed.model} Specifications`,
            uri: seed.sourceUrl,
            domain: (() => {
              try {
                return new URL(seed.sourceUrl).hostname;
              } catch {
                return 'seed-catalog';
              }
            })(),
          },
        ]
      : [],
    webSearchQueries: [],
    dataProvider: 'KING SHOP Local Seed Catalog (55 Models)',
    retrievalDate: seed.verificationDate,
    verificationDate: seed.verificationDate,
    verificationStatus: 'verified',
    specsVerification: {
      display: 'verified',
      processor: 'verified',
      rearCamera: 'verified',
      frontCamera: 'verified',
      battery: 'verified',
      os: 'verified',
      network: 'verified',
      ramVariants: 'verified',
      storageVariants: 'verified',
    },
    duplicateStatus: {
      ...duplicateStatus,
      isInLocal55: true,
      existingMasterId: duplicateStatus.existingMasterId || masterId,
    },
    syncedShopProductId: duplicateStatus.existingShopProductId,
  };
}

export function mapStoredMasterDocToDiscoveryResult(
  docId: string,
  data: Record<string, any>,
  duplicateStatus: MobileDuplicateStatus = buildEmptyDuplicateStatus()
): MobileDiscoveryResult {
  const brand = String(data.brand || 'Unknown');
  const model = String(data.model || 'Mobile Device');
  const modelNumber = String(data.modelNumber || 'Needs Verification');
  const imageUrl = !isForbiddenStockOrAiImageUrl(data.imageUrl) ? String(data.imageUrl || '').trim() : '';
  const imageStatus: 'verified' | 'image_missing' = imageUrl ? 'verified' : 'image_missing';
  const rawAttr = data.imageAttribution && typeof data.imageAttribution === 'object' ? data.imageAttribution : {};

  return {
    tempId: docId,
    catalogOrigin: 'permanent_master',
    masterId: docId,
    brand,
    model,
    series: String(data.series || `${brand} Series`),
    modelNumber,
    aliases: Array.isArray(data.aliases) ? data.aliases.map(String).filter(Boolean) : [],
    ramVariants: Array.isArray(data.ramVariants) && data.ramVariants.length ? data.ramVariants.map(String) : ['Needs Verification'],
    storageVariants:
      Array.isArray(data.storageVariants) && data.storageVariants.length ? data.storageVariants.map(String) : ['Needs Verification'],
    display: {
      size: String(data.display?.size || 'Needs Verification'),
      type: String(data.display?.type || 'Needs Verification'),
      resolution: String(data.display?.resolution || 'Needs Verification'),
    },
    processor: String(data.processor || 'Needs Verification'),
    gpu: String(data.gpu || 'Needs Verification'),
    rearCamera: String(data.rearCamera || 'Needs Verification'),
    frontCamera: String(data.frontCamera || 'Needs Verification'),
    battery: String(data.battery || 'Needs Verification'),
    charging: String(data.charging || 'Needs Verification'),
    os: String(data.os || 'Needs Verification'),
    network: String(data.network || 'Needs Verification'),
    dimensions: String(data.dimensions || 'Needs Verification'),
    weight: String(data.weight || 'Needs Verification'),
    colors: Array.isArray(data.colors) && data.colors.length ? data.colors.map(String) : ['Default'],
    launchYear: Number(data.launchYear) || new Date().getFullYear(),
    pakistanAvailability: normalizeAvailability(data.pakistanAvailability),
    warranty: String(data.warranty || 'Needs Verification'),
    ptaStatus: 'needs_verification',
    imageUrl,
    galleryUrls: imageUrl ? [imageUrl] : [],
    imageSource: String(data.imageSource || rawAttr.licenseName || (imageUrl ? 'Verified Photo' : 'Image Missing')),
    imageStatus,
    imageAttribution: {
      status: imageStatus,
      imageUrl,
      galleryUrls: imageUrl ? [imageUrl] : [],
      sourcePageUrl: String(rawAttr.sourcePageUrl || data.sourceUrl || ''),
      sourceDomain: String(rawAttr.sourceDomain || ''),
      licenseStatus: (rawAttr.licenseStatus as MobileImageAttribution['licenseStatus']) || (imageUrl ? 'official_oem' : 'none'),
      licenseName: String(rawAttr.licenseName || (imageUrl ? 'Verified Photo' : 'None')),
      modelMatchStatus: (rawAttr.modelMatchStatus as MobileImageAttribution['modelMatchStatus']) || (imageUrl ? 'likely_match' : 'unmatched'),
      attributionText: String(
        rawAttr.attributionText ||
          (imageUrl
            ? 'Verified Permanent Master Catalog image'
            : 'Original Product Photo Not Available — Super Admin may upload an official verified photo.')
      ),
    },
    sourceUrl: String(data.sourceUrl || ''),
    sources: Array.isArray(data.sources) ? data.sources : [],
    webSearchQueries: Array.isArray(data.webSearchQueries) ? data.webSearchQueries : [],
    dataProvider: String(data.dataProvider || 'Gemini Google Search Grounding'),
    retrievalDate: String(data.retrievalDate || data.verificationDate || ''),
    verificationDate: String(data.verificationDate || ''),
    verificationStatus:
      data.verificationStatus === 'verified' || data.verificationStatus === 'partially_verified'
        ? data.verificationStatus
        : 'partially_verified',
    specsVerification: data.specsVerification && typeof data.specsVerification === 'object' ? data.specsVerification : {},
    duplicateStatus: {
      ...duplicateStatus,
      isInPermanentMaster: true,
      existingMasterId: docId,
    },
    approvedAt: typeof data.approvedAt === 'string' ? data.approvedAt : undefined,
    approvedBy: typeof data.approvedBy === 'string' ? data.approvedBy : undefined,
    syncedShopProductId:
      typeof data.syncedShopProductId === 'string' ? data.syncedShopProductId : duplicateStatus.existingShopProductId,
  };
}

function normalizeAvailability(raw: unknown): PakistanAvailabilityCategory {
  if (
    raw === 'official_launch' ||
    raw === 'common_import' ||
    raw === 'discontinued_older' ||
    raw === 'feature_phone'
  ) {
    return raw;
  }
  return 'common_import';
}

function matchesSearchQuery(
  record: Pick<MobileDiscoveryResult, 'brand' | 'model' | 'modelNumber' | 'series' | 'aliases' | 'processor'>,
  rawQuery: string
): boolean {
  const q = normalizeMatchText(rawQuery);
  if (!q) return true;
  const hay = normalizeMatchText(
    [record.brand, record.model, record.modelNumber, record.series, ...(record.aliases || [])].join(' ')
  );
  if (hay.includes(q)) return true;
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.length > 0 && tokens.every((tok) => hay.includes(tok));
}

function parseJsonFromGroundedText(text: string): {
  found: boolean;
  models: RawGroundedMobileCandidate[];
  hasMore: boolean;
} {
  const clean = String(text || '').trim();
  if (!clean) {
    throw new Error('MALFORMED_PROVIDER_RESPONSE: Empty response from Gemini Search Grounding.');
  }

  let candidateJson = '';
  const fenced = clean.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) {
    candidateJson = fenced[1].trim();
  } else {
    const startIdx = clean.indexOf('{');
    const endIdx = clean.lastIndexOf('}');
    if (startIdx !== -1 && endIdx > startIdx) {
      candidateJson = clean.slice(startIdx, endIdx + 1);
    }
  }

  if (!candidateJson) {
    throw new Error('MALFORMED_PROVIDER_RESPONSE: Grounded search response did not include structured JSON.');
  }

  let parsed: any;
  try {
    parsed = JSON.parse(candidateJson);
  } catch {
    throw new Error('MALFORMED_PROVIDER_RESPONSE: Failed to parse grounded search JSON payload.');
  }

  const rawModels = Array.isArray(parsed?.models) ? parsed.models : [];
  const cleanModels: RawGroundedMobileCandidate[] = rawModels
    .filter((m: any) => m && typeof m === 'object' && String(m.brand || '').trim() && String(m.model || '').trim())
    .map((m: any) => ({
      brand: String(m.brand).trim(),
      model: String(m.model).trim(),
      series: typeof m.series === 'string' && m.series.trim() ? m.series.trim() : undefined,
      modelNumber: typeof m.modelNumber === 'string' && m.modelNumber.trim() ? m.modelNumber.trim() : undefined,
      aliases: Array.isArray(m.aliases) ? m.aliases.map(String).map((s: string) => s.trim()).filter(Boolean) : [],
      ramVariants: Array.isArray(m.ramVariants)
        ? m.ramVariants.map(String).map((s: string) => s.trim()).filter(Boolean)
        : [],
      storageVariants: Array.isArray(m.storageVariants)
        ? m.storageVariants.map(String).map((s: string) => s.trim()).filter(Boolean)
        : [],
      display:
        m.display && typeof m.display === 'object'
          ? {
              size: typeof m.display.size === 'string' ? m.display.size.trim() : undefined,
              type: typeof m.display.type === 'string' ? m.display.type.trim() : undefined,
              resolution: typeof m.display.resolution === 'string' ? m.display.resolution.trim() : undefined,
            }
          : undefined,
      processor: typeof m.processor === 'string' ? m.processor.trim() : undefined,
      gpu: typeof m.gpu === 'string' ? m.gpu.trim() : undefined,
      rearCamera: typeof m.rearCamera === 'string' ? m.rearCamera.trim() : undefined,
      frontCamera: typeof m.frontCamera === 'string' ? m.frontCamera.trim() : undefined,
      battery: typeof m.battery === 'string' ? m.battery.trim() : undefined,
      charging: typeof m.charging === 'string' ? m.charging.trim() : undefined,
      os: typeof m.os === 'string' ? m.os.trim() : undefined,
      network: typeof m.network === 'string' ? m.network.trim() : undefined,
      dimensions: typeof m.dimensions === 'string' ? m.dimensions.trim() : undefined,
      weight: typeof m.weight === 'string' ? m.weight.trim() : undefined,
      colors: Array.isArray(m.colors) ? m.colors.map(String).map((s: string) => s.trim()).filter(Boolean) : [],
      launchYear: Number.isFinite(Number(m.launchYear)) ? Number(m.launchYear) : undefined,
      pakistanAvailability: normalizeAvailability(m.pakistanAvailability),
      warranty: typeof m.warranty === 'string' ? m.warranty.trim() : undefined,
      officialImageUrl:
        typeof m.officialImageUrl === 'string' && !isForbiddenStockOrAiImageUrl(m.officialImageUrl)
          ? m.officialImageUrl.trim()
          : undefined,
      imageSourcePageUrl: typeof m.imageSourcePageUrl === 'string' ? m.imageSourcePageUrl.trim() : undefined,
      officialSourceUrl: typeof m.officialSourceUrl === 'string' ? m.officialSourceUrl.trim() : undefined,
      specsVerification:
        m.specsVerification && typeof m.specsVerification === 'object' ? m.specsVerification : undefined,
    }));

  return {
    found: Boolean(parsed?.found) && cleanModels.length > 0,
    models: cleanModels,
    hasMore: Boolean(parsed?.hasMore),
  };
}

function classifyProviderError(err: any): {
  status: LiveDiscoveryProviderStatus;
  httpStatus: number;
  message: string;
  isQuota: boolean;
  isTimeout: boolean;
  isInvalidKey: boolean;
} {
  const code = Number(err?.status || err?.code || 0);
  const raw = scrubSecretText(String(err?.message || err || ''));
  const lower = raw.toLowerCase();

  if (err?.name === 'AbortError' || err?.name === 'TimeoutError' || code === 504 || lower.includes('timed out')) {
    return {
      status: 'timeout',
      httpStatus: 504,
      message: 'Live Google Search Grounding timed out. Please retry.',
      isQuota: false,
      isTimeout: true,
      isInvalidKey: false,
    };
  }
  if (code === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 'quota_exceeded',
      httpStatus: 429,
      message:
        'Gemini Google Search Grounding quota exceeded on configured API key(s). Wait briefly or add an active key with available quota in Admin AI Vault.',
      isQuota: true,
      isTimeout: false,
      isInvalidKey: false,
    };
  }
  if (code === 400 || code === 401 || code === 403 || lower.includes('api_key_invalid')) {
    return {
      status: 'provider_error',
      httpStatus: 502,
      message: 'Gemini API key authentication/permission failed for Search Grounding. Check Admin AI Vault.',
      isQuota: false,
      isTimeout: false,
      isInvalidKey: true,
    };
  }
  return {
    status: 'provider_error',
    httpStatus: 502,
    message: raw || 'Live Gemini Search Grounding returned an error.',
    isQuota: false,
    isTimeout: false,
    isInvalidKey: false,
  };
}

export async function runGeminiGroundedMobileSearch(params: {
  query: string;
  page: number;
  excludeModels: string[];
  adapter?: MobileDiscoveryAdapter;
}): Promise<
  | ({ ok: true } & GroundedSearchAdapterResponse)
  | {
      ok: false;
      providerStatus: LiveDiscoveryProviderStatus;
      httpStatus: number;
      providerMessage: string;
    }
> {
  if (params.adapter) {
    try {
      const res = await params.adapter({
        query: params.query,
        page: params.page,
        excludeModels: params.excludeModels,
      });
      return { ok: true, ...res };
    } catch (err: any) {
      const classified = classifyProviderError(err);
      return {
        ok: false,
        providerStatus: classified.status,
        httpStatus: classified.httpStatus,
        providerMessage: classified.message,
      };
    }
  }

  await syncVaultFromRemote();
  const resolvedKeys = listResolvedKeys().filter((k) => k.enabled && k.status !== 'invalid');
  if (resolvedKeys.length === 0) {
    return {
      ok: false,
      providerStatus: 'api_not_configured',
      httpStatus: 503,
      providerMessage:
        'No active Gemini API key configured in Admin AI Vault or server GEMINI_API_KEY environment.',
    };
  }

  const now = Date.now();
  const readyKeys = resolvedKeys.filter((k) => k.status === 'ready' && (!k.cooldownUntil || k.cooldownUntil <= now));
  const candidateKeys = readyKeys.length > 0 ? readyKeys : resolvedKeys;

  const excludeListText =
    params.excludeModels.length > 0
      ? `Exclude these already-listed models (do not return them again): ${params.excludeModels.slice(0, 80).join(', ')}.`
      : 'None.';

  const prompt = `You are a mobile phone hardware specification verification engine for KING SHOP Pakistan.
Search the live web with Google Search for mobile phones matching this query: "${params.query}".
Pagination page: ${params.page} (return up to 6 distinct real models per page).
${excludeListText}

RULES:
1. Search any real smartphone, discontinued phone, imported flagship, local Pakistani brand (Dcode, Sparx, VGO TEL / Vgotel, QMobile, Jazz Digit, Calme, etc.), or keypad feature phone matching the query, brand, model number, or alias.
2. NEVER invent or fabricate nonexistent models, model numbers, RAM/storage variants, specs, or URLs.
3. If the queried model does NOT exist in live search results, return: {"found": false, "models": [], "hasMore": false}.
4. If specs for a field are unknown or ambiguous, set that field to "Needs Verification" and mark it "needs_verification" (or "not_found") inside "specsVerification".
5. NEVER return Unsplash, Pexels, Pixabay, AI-generated URLs, or guessed URLs for "officialImageUrl". Only provide "officialImageUrl" if the live web result includes a direct OEM/authorized HTTPS image URL, otherwise leave "officialImageUrl" empty "".
6. Return ONLY ONE JSON code block inside \`\`\`json ... \`\`\` matching:
\`\`\`json
{
  "found": true,
  "hasMore": false,
  "models": [
    {
      "brand": "Samsung",
      "model": "Galaxy S25 Ultra",
      "series": "Galaxy S Series",
      "modelNumber": "SM-S938B",
      "aliases": ["S25 Ultra"],
      "ramVariants": ["12GB", "16GB"],
      "storageVariants": ["256GB", "512GB", "1TB"],
      "display": { "size": "6.9 inches", "type": "Dynamic LTPO AMOLED 2X, 120Hz", "resolution": "1440 x 3120" },
      "processor": "Snapdragon 8 Elite (3 nm)",
      "gpu": "Adreno 830",
      "rearCamera": "200MP + 50MP + 50MP + 10MP",
      "frontCamera": "12MP",
      "battery": "5000 mAh",
      "charging": "45W wired, 15W wireless",
      "os": "Android 15, One UI 7",
      "network": "5G / 4G LTE / Dual SIM / eSIM",
      "dimensions": "162.8 x 77.6 x 8.2 mm",
      "weight": "218 g",
      "colors": ["Titanium Black", "Titanium Gray"],
      "launchYear": 2025,
      "pakistanAvailability": "official_launch",
      "warranty": "Needs Verification",
      "officialSourceUrl": "https://...",
      "officialImageUrl": "",
      "imageSourcePageUrl": "",
      "specsVerification": {
        "display": "verified",
        "processor": "verified",
        "rearCamera": "verified",
        "frontCamera": "verified",
        "battery": "verified",
        "os": "verified",
        "network": "verified"
      }
    }
  ]
}
\`\`\``;

  let lastFailure: {
    status: LiveDiscoveryProviderStatus;
    httpStatus: number;
    message: string;
  } = {
    status: 'provider_error',
    httpStatus: 502,
    message: 'Live Gemini Search Grounding did not succeed.',
  };

  for (const key of candidateKeys) {
    const ai = new GoogleGenAI({
      apiKey: key.rawKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    for (const modelName of MOBILE_DISCOVERY_MODEL_CASCADE) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: [
            {
              role: 'user',
              parts: [{ text: prompt }],
            },
          ],
          config: {
            tools: [{ googleSearch: {} }],
            abortSignal: AbortSignal.timeout(25_000),
          },
        });

        const parsed = parseJsonFromGroundedText(response?.text || '');
        const groundingMeta = response?.candidates?.[0]?.groundingMetadata;
        const rawChunks = Array.isArray(groundingMeta?.groundingChunks) ? groundingMeta.groundingChunks : [];
        const sources: GroundingSourceLink[] = [];
        const seenUris = new Set<string>();
        for (const chunk of rawChunks) {
          const uri = String(chunk?.web?.uri || '').trim();
          const title = String(chunk?.web?.title || '').trim() || 'Web Source';
          if (!uri || !uri.startsWith('http') || seenUris.has(uri)) continue;
          seenUris.add(uri);
          let domain = '';
          try {
            domain = new URL(uri).hostname;
          } catch {
            domain = '';
          }
          sources.push({ title, uri, domain });
        }
        const webSearchQueries = Array.isArray(groundingMeta?.webSearchQueries)
          ? groundingMeta.webSearchQueries.map(String).filter(Boolean)
          : [];

        try {
          recordKeyHealthResult(key.id, { status: 'ready' });
        } catch {
          // Non-fatal telemetry update
        }

        return {
          ok: true,
          found: parsed.found,
          models: parsed.models,
          hasMore: parsed.hasMore,
          groundingModel: modelName,
          sources,
          webSearchQueries,
        };
      } catch (err: any) {
        const classified = classifyProviderError(err);
        lastFailure = {
          status: classified.status,
          httpStatus: classified.httpStatus,
          message: classified.message,
        };

        if (classified.isQuota) {
          try {
            recordKeyHealthResult(key.id, {
              status: 'quota_exhausted',
              error: classified.message,
              cooldownMs: 60_000,
              quotaScope: 'rpm_throttle',
            });
          } catch {
            // Non-fatal
          }
          break; // rotate to next key instead of burning models on an exhausted key
        }
        if (classified.isInvalidKey) {
          try {
            recordKeyHealthResult(key.id, {
              status: 'invalid',
              error: classified.message,
            });
          } catch {
            // Non-fatal
          }
          break;
        }
        if (classified.isTimeout) {
          return {
            ok: false,
            providerStatus: 'timeout',
            httpStatus: 504,
            providerMessage: classified.message,
          };
        }
        // Otherwise try next model in cascade
      }
    }
  }

  return {
    ok: false,
    providerStatus: lastFailure.status,
    httpStatus: lastFailure.httpStatus,
    providerMessage: lastFailure.message,
  };
}

function buildSpecsVerificationMap(raw: RawGroundedMobileCandidate): Record<string, MobileSpecVerificationStatus> {
  const check = (val?: string): MobileSpecVerificationStatus => {
    const clean = String(val || '').trim().toLowerCase();
    if (!clean || clean === 'not found') return 'not_found';
    if (clean.includes('needs verification') || clean === 'unknown' || clean === 'tbd') {
      return 'needs_verification';
    }
    return 'verified';
  };
  return {
    display: raw.specsVerification?.display || check(raw.display?.size),
    processor: raw.specsVerification?.processor || check(raw.processor),
    rearCamera: raw.specsVerification?.rearCamera || check(raw.rearCamera),
    frontCamera: raw.specsVerification?.frontCamera || check(raw.frontCamera),
    battery: raw.specsVerification?.battery || check(raw.battery),
    os: raw.specsVerification?.os || check(raw.os),
    network: raw.specsVerification?.network || check(raw.network),
    ramVariants: raw.ramVariants && raw.ramVariants.length > 0 ? 'verified' : 'needs_verification',
    storageVariants: raw.storageVariants && raw.storageVariants.length > 0 ? 'verified' : 'needs_verification',
  };
}

function sanitizeApproveBody(body: any): {
  valid: boolean;
  error?: string;
  record?: MobileDiscoveryResult;
} {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Missing request payload.' };
  }
  const brand = String(body.brand || '').trim().slice(0, 64);
  const model = String(body.model || '').trim().slice(0, 120);
  const modelNumber = String(body.modelNumber || '').trim().slice(0, 80) || 'Needs Verification';

  if (!brand || !model) {
    return { valid: false, error: 'Brand and model name are required for approval.' };
  }

  const rawImageUrl = String(body.imageUrl || '').trim();
  if (rawImageUrl && isForbiddenStockOrAiImageUrl(rawImageUrl)) {
    return {
      valid: false,
      error: 'Generic stock or AI-generated image URLs cannot be approved into the Mobile Master Catalog.',
    };
  }
  if (rawImageUrl && !rawImageUrl.startsWith('https://')) {
    return {
      valid: false,
      error: 'Approved product photo must be a valid HTTPS URL or empty (image_missing).',
    };
  }

  const cleanImageStatus: 'verified' | 'image_missing' = rawImageUrl ? 'verified' : 'image_missing';
  const masterId = computeMasterCatalogId(brand, modelNumber === 'Needs Verification' ? model : modelNumber, model);
  const nowIso = new Date().toISOString();

  const rawAttr = body.imageAttribution && typeof body.imageAttribution === 'object' ? body.imageAttribution : {};
  const isAdminCloudinary = isCloudinaryAdminUploadUrl(rawImageUrl);
  const imageAttribution: MobileImageAttribution = {
    status: cleanImageStatus,
    imageUrl: rawImageUrl,
    galleryUrls: rawImageUrl ? [rawImageUrl] : [],
    sourcePageUrl: String(rawAttr.sourcePageUrl || body.sourceUrl || '').trim(),
    sourceDomain: isAdminCloudinary
      ? 'res.cloudinary.com'
      : String(rawAttr.sourceDomain || '').trim() ||
        (() => {
          try {
            return rawImageUrl ? new URL(rawImageUrl).hostname : '';
          } catch {
            return '';
          }
        })(),
    licenseStatus: isAdminCloudinary
      ? 'admin_uploaded'
      : (rawAttr.licenseStatus as MobileImageAttribution['licenseStatus']) ||
        (cleanImageStatus === 'verified' ? 'official_oem' : 'none'),
    licenseName: isAdminCloudinary
      ? 'Super Admin Uploaded Official Asset'
      : String(rawAttr.licenseName || (cleanImageStatus === 'verified' ? 'Verified Source' : 'None')),
    modelMatchStatus: isAdminCloudinary
      ? 'admin_verified'
      : (rawAttr.modelMatchStatus as MobileImageAttribution['modelMatchStatus']) ||
        (cleanImageStatus === 'verified' ? 'likely_match' : 'unmatched'),
    attributionText: isAdminCloudinary
      ? 'Verified Super Admin Cloudinary upload'
      : String(
          rawAttr.attributionText ||
            (cleanImageStatus === 'verified'
              ? 'Verified product photo'
              : 'Original Product Photo Not Available')
        ),
  };

  const sources: GroundingSourceLink[] = Array.isArray(body.sources)
    ? body.sources
        .filter((s: any) => s && typeof s.uri === 'string' && s.uri.startsWith('http'))
        .slice(0, 12)
        .map((s: any) => ({
          title: String(s.title || 'Verified Source').slice(0, 160),
          uri: String(s.uri),
          domain: String(s.domain || ''),
        }))
    : [];

  const sourceUrl = String(body.sourceUrl || sources[0]?.uri || '').trim();
  const ramVariants = Array.isArray(body.ramVariants) && body.ramVariants.length
    ? body.ramVariants.map((r: unknown) => String(r).trim()).filter(Boolean).slice(0, 10)
    : ['Needs Verification'];
  const storageVariants = Array.isArray(body.storageVariants) && body.storageVariants.length
    ? body.storageVariants.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 10)
    : ['Needs Verification'];

  const specsVerification =
    body.specsVerification && typeof body.specsVerification === 'object'
      ? body.specsVerification
      : {};

  const record: MobileDiscoveryResult = {
    tempId: masterId,
    catalogOrigin: 'permanent_master',
    masterId,
    brand,
    model,
    series: String(body.series || `${brand} Series`).trim().slice(0, 100),
    modelNumber,
    aliases: Array.isArray(body.aliases)
      ? body.aliases.map((a: unknown) => String(a).trim()).filter(Boolean).slice(0, 16)
      : [],
    ramVariants,
    storageVariants,
    display: {
      size: String(body.display?.size || 'Needs Verification').trim().slice(0, 80),
      type: String(body.display?.type || 'Needs Verification').trim().slice(0, 120),
      resolution: String(body.display?.resolution || 'Needs Verification').trim().slice(0, 80),
    },
    processor: String(body.processor || 'Needs Verification').trim().slice(0, 140),
    gpu: String(body.gpu || 'Needs Verification').trim().slice(0, 100),
    rearCamera: String(body.rearCamera || 'Needs Verification').trim().slice(0, 200),
    frontCamera: String(body.frontCamera || 'Needs Verification').trim().slice(0, 140),
    battery: String(body.battery || 'Needs Verification').trim().slice(0, 100),
    charging: String(body.charging || 'Needs Verification').trim().slice(0, 120),
    os: String(body.os || 'Needs Verification').trim().slice(0, 120),
    network: String(body.network || 'Needs Verification').trim().slice(0, 140),
    dimensions: String(body.dimensions || 'Needs Verification').trim().slice(0, 100),
    weight: String(body.weight || 'Needs Verification').trim().slice(0, 60),
    colors: Array.isArray(body.colors) && body.colors.length
      ? body.colors.map((c: unknown) => String(c).trim()).filter(Boolean).slice(0, 12)
      : ['Default'],
    launchYear: Math.max(1995, Math.min(2035, Math.round(Number(body.launchYear) || new Date().getFullYear()))),
    pakistanAvailability: normalizeAvailability(body.pakistanAvailability),
    warranty: String(body.warranty || 'Needs Verification').trim().slice(0, 100),
    ptaStatus: 'needs_verification',
    imageUrl: rawImageUrl,
    galleryUrls: rawImageUrl ? [rawImageUrl] : [],
    imageSource: imageAttribution.licenseName,
    imageStatus: cleanImageStatus,
    imageAttribution,
    sourceUrl,
    sources,
    webSearchQueries: Array.isArray(body.webSearchQueries)
      ? body.webSearchQueries.map(String).filter(Boolean).slice(0, 10)
      : [],
    dataProvider: String(body.dataProvider || 'Gemini Google Search Grounding').trim().slice(0, 120),
    retrievalDate: String(body.retrievalDate || nowIso),
    verificationDate: nowIso,
    verificationStatus:
      body.verificationStatus === 'verified' || body.verificationStatus === 'partially_verified'
        ? body.verificationStatus
        : 'verified',
    specsVerification,
    duplicateStatus: buildEmptyDuplicateStatus(),
  };

  return { valid: true, record };
}

export function registerMobileDiscoveryRoutes(options: RegisterMobileDiscoveryOptions & { app: Express }) {
  const {
    app,
    getDb,
    getNow,
    authenticateFirebaseToken,
    requireSuperAdmin,
    generalApiRateLimiter,
    mobileDiscoveryAdapter,
    photoDiscoveryAdapter,
  } = options;

  const discoveryJsonParser = express.json({ limit: '256kb' });

  async function loadMasterAndShopContext(db: Firestore) {
    const [masterSnap, shopSnap] = await Promise.all([
      db.collection(MOBILE_MASTER_COLLECTION).get(),
      db.collection(CATALOG_PRODUCTS_COLLECTION).get(),
    ]);

    const shopProducts = shopSnap.docs.map((d) => {
      const data = d.data() || {};
      return {
        id: d.id,
        name: String(data.name || ''),
        brand: typeof data.brand === 'string' ? data.brand : undefined,
        model: typeof data.model === 'string' ? data.model : undefined,
        referenceCatalogId:
          typeof data.referenceCatalogId === 'string' ? data.referenceCatalogId : undefined,
      };
    });

    const rawMasters = masterSnap.docs.map((d) => {
      const data = d.data() || {};
      return {
        masterId: d.id,
        brand: String(data.brand || ''),
        model: String(data.model || ''),
        modelNumber: String(data.modelNumber || ''),
        aliases: Array.isArray(data.aliases) ? data.aliases.map(String) : [],
        data,
      };
    });

    const permanentModels = rawMasters.map((m) =>
      mapStoredMasterDocToDiscoveryResult(
        m.masterId,
        m.data,
        computeDuplicateStatus(
          {
            masterId: m.masterId,
            brand: m.brand,
            model: m.model,
            modelNumber: m.modelNumber,
            aliases: m.aliases,
          },
          rawMasters,
          shopProducts
        )
      )
    );

    const localModels = PAKISTAN_MOBILE_MASTER_SEED.map((seed) => {
      const masterId = computeLocalSeedCatalogId(seed);
      return mapSeedRecordToDiscoveryResult(
        seed,
        computeDuplicateStatus(
          {
            masterId,
            brand: seed.brand,
            model: seed.model,
            modelNumber: seed.modelNumber,
          },
          rawMasters,
          shopProducts
        )
      );
    });

    return {
      rawMasters,
      shopProducts,
      permanentModels,
      localModels,
    };
  }

  // 1. GET /api/shop/admin/mobile-master/catalog
  app.get(
    '/api/shop/admin/mobile-master/catalog',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    async (_req: Request, res: Response) => {
      try {
        const db = getDb();
        const { localModels, permanentModels } = await loadMasterAndShopContext(db);
        const allModels = [...permanentModels, ...localModels];
        const response: PermanentMasterCatalogResponse = {
          ok: true,
          localSeedCount: localModels.length,
          permanentMasterCount: permanentModels.length,
          totalMasterCount: localModels.length + permanentModels.length,
          models: allModels,
        };
        return res.json(response);
      } catch (err: any) {
        return res.status(500).json({
          error: { message: scrubSecretText(err?.message || 'Failed to load Master Catalog.') },
        });
      }
    }
  );

  // 2. POST /api/shop/admin/mobile-discovery/search
  app.post(
    '/api/shop/admin/mobile-discovery/search',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    discoveryJsonParser,
    async (req: Request, res: Response) => {
      try {
        const query = String(req.body?.query || '').trim();
        const page = Math.max(1, Math.min(20, Math.round(Number(req.body?.page) || 1)));
        const clientExclude = Array.isArray(req.body?.excludeModels)
          ? req.body.excludeModels.map((v: unknown) => String(v).trim()).filter(Boolean).slice(0, 120)
          : [];

        if (query.length < 2) {
          return res.status(400).json({
            error: { message: 'Enter at least 2 characters to search mobile models worldwide.' },
          });
        }

        const db = getDb();
        const { localModels, permanentModels, rawMasters, shopProducts } = await loadMasterAndShopContext(db);

        const localMatches = page === 1 ? localModels.filter((m) => matchesSearchQuery(m, query)) : [];
        const permanentMasterMatches =
          page === 1 ? permanentModels.filter((m) => matchesSearchQuery(m, query)) : [];

        const excludeModels = Array.from(
          new Set([
            ...localMatches.map((m) => `${m.brand} ${m.model}`.trim()),
            ...permanentMasterMatches.map((m) => `${m.brand} ${m.model}`.trim()),
            ...clientExclude,
          ])
        );

        const grounded = await runGeminiGroundedMobileSearch({
          query,
          page,
          excludeModels,
          adapter: mobileDiscoveryAdapter,
        });

        if (!grounded.ok) {
          const hasLocalOrPermanentMatches = localMatches.length > 0 || permanentMasterMatches.length > 0;
          const payload: MobileDiscoverySearchResponse = {
            ok: hasLocalOrPermanentMatches,
            query,
            page,
            localMatches,
            permanentMasterMatches,
            liveDiscoveryResults: [],
            providerStatus: grounded.providerStatus,
            providerMessage: grounded.providerMessage,
            hasMore: false,
            error: {
              code: grounded.providerStatus,
              message: grounded.providerMessage,
            },
          };
          if (!hasLocalOrPermanentMatches) {
            return res.status(grounded.httpStatus).json(payload);
          }
          return res.json(payload);
        }

        const nowIso = getNow().toISOString();
        const excludeNormSet = new Set(clientExclude.map(normalizeMatchText));

        const filteredCandidates = grounded.models.filter((cand) => {
          const dupStatus = computeDuplicateStatus(
            {
              brand: cand.brand,
              model: cand.model,
              modelNumber: cand.modelNumber || '',
              aliases: cand.aliases,
            },
            rawMasters,
            shopProducts
          );
          if (dupStatus.isInLocal55 || dupStatus.isInPermanentMaster) {
            return false;
          }
          const candKey = normalizeMatchText(`${cand.brand} ${cand.model}`);
          if (excludeNormSet.has(candKey)) {
            return false;
          }
          return true;
        });

        const photoResolver = photoDiscoveryAdapter || resolveVerifiedMobilePhoto;
        const liveDiscoveryResults: MobileDiscoveryResult[] = await Promise.all(
          filteredCandidates.map(async (cand) => {
            const masterId = computeMasterCatalogId(
              cand.brand,
              cand.modelNumber || cand.model,
              cand.model
            );
            const photoAttr = await photoResolver({
              brand: cand.brand,
              model: cand.model,
              modelNumber: cand.modelNumber || '',
              candidateImageUrl: cand.officialImageUrl,
              candidateSourcePageUrl: cand.imageSourcePageUrl || cand.officialSourceUrl,
            });
            const duplicateStatus = computeDuplicateStatus(
              {
                masterId,
                brand: cand.brand,
                model: cand.model,
                modelNumber: cand.modelNumber || '',
                aliases: cand.aliases,
              },
              rawMasters,
              shopProducts
            );
            const specsVerification = buildSpecsVerificationMap(cand);
            const verifiedCount = Object.values(specsVerification).filter((s) => s === 'verified').length;
            const verificationStatus: MobileDiscoveryResult['verificationStatus'] =
              verifiedCount >= 6 ? 'verified' : verifiedCount >= 3 ? 'partially_verified' : 'unverified';

            const sourceUrl = cand.officialSourceUrl || grounded.sources[0]?.uri || '';

            return {
              tempId: `live-${masterId}`,
              catalogOrigin: 'live_web_discovery',
              masterId,
              brand: cand.brand,
              model: cand.model,
              series: cand.series || `${cand.brand} Series`,
              modelNumber: cand.modelNumber || 'Needs Verification',
              aliases: cand.aliases || [],
              ramVariants:
                cand.ramVariants && cand.ramVariants.length ? cand.ramVariants : ['Needs Verification'],
              storageVariants:
                cand.storageVariants && cand.storageVariants.length ? cand.storageVariants : ['Needs Verification'],
              display: {
                size: cand.display?.size || 'Needs Verification',
                type: cand.display?.type || 'Needs Verification',
                resolution: cand.display?.resolution || 'Needs Verification',
              },
              processor: cand.processor || 'Needs Verification',
              gpu: cand.gpu || 'Needs Verification',
              rearCamera: cand.rearCamera || 'Needs Verification',
              frontCamera: cand.frontCamera || 'Needs Verification',
              battery: cand.battery || 'Needs Verification',
              charging: cand.charging || 'Needs Verification',
              os: cand.os || 'Needs Verification',
              network: cand.network || 'Needs Verification',
              dimensions: cand.dimensions || 'Needs Verification',
              weight: cand.weight || 'Needs Verification',
              colors: cand.colors && cand.colors.length ? cand.colors : ['Default'],
              launchYear: cand.launchYear || getNow().getFullYear(),
              pakistanAvailability: cand.pakistanAvailability || 'common_import',
              warranty: cand.warranty || 'Needs Verification',
              ptaStatus: 'needs_verification',
              imageUrl: photoAttr.status === 'verified' ? photoAttr.imageUrl : '',
              galleryUrls: photoAttr.status === 'verified' ? photoAttr.galleryUrls : [],
              imageSource: photoAttr.licenseName,
              imageStatus: photoAttr.status,
              imageAttribution: photoAttr,
              sourceUrl,
              sources: grounded.sources,
              webSearchQueries: grounded.webSearchQueries,
              dataProvider: `Google Search Grounding (${grounded.groundingModel})`,
              retrievalDate: nowIso,
              verificationDate: nowIso,
              verificationStatus,
              specsVerification,
              duplicateStatus,
            };
          })
        );

        const totalHits = localMatches.length + permanentMasterMatches.length + liveDiscoveryResults.length;
        const providerStatus: LiveDiscoveryProviderStatus =
          liveDiscoveryResults.length > 0
            ? 'ok'
            : totalHits > 0
            ? 'local_only'
            : 'no_results';

        const providerMessage =
          liveDiscoveryResults.length > 0
            ? `Found ${liveDiscoveryResults.length} verified live web model(s) beyond local catalog via Google Search Grounding (${grounded.groundingModel}).`
            : totalHits > 0
            ? `Matched existing Master Catalog records for "${query}". No additional external models returned on page ${page}.`
            : `No genuine mobile model matching "${query}" found via live Google Search Grounding.`;

        const payload: MobileDiscoverySearchResponse = {
          ok: true,
          query,
          page,
          localMatches,
          permanentMasterMatches,
          liveDiscoveryResults,
          providerStatus,
          providerMessage,
          hasMore: grounded.hasMore && liveDiscoveryResults.length > 0,
          groundingModel: grounded.groundingModel,
          webSearchQueries: grounded.webSearchQueries,
        };

        return res.json(payload);
      } catch (err: any) {
        return res.status(500).json({
          error: { message: scrubSecretText(err?.message || 'Live mobile discovery failed.') },
        });
      }
    }
  );

  // 3. POST /api/shop/admin/mobile-discovery/approve
  app.post(
    '/api/shop/admin/mobile-discovery/approve',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    discoveryJsonParser,
    async (req: Request, res: Response) => {
      try {
        const sanitized = sanitizeApproveBody(req.body);
        if (!sanitized.valid || !sanitized.record) {
          return res.status(400).json({ error: { message: sanitized.error || 'Invalid payload.' } });
        }

        const db = getDb();
        const adminUser = (req as any).user as { uid?: string; email?: string } | undefined;
        const nowIso = getNow().toISOString();
        const incoming = sanitized.record;

        // Pre-transaction read of existing master + shop collections for alias/duplicate resolution
        const [masterSnap, shopSnap] = await Promise.all([
          db.collection(MOBILE_MASTER_COLLECTION).get(),
          db.collection(CATALOG_PRODUCTS_COLLECTION).get(),
        ]);

        const matchingSeed = PAKISTAN_MOBILE_MASTER_SEED.find((seed) =>
          doesModelMatchIdentifiers(
            {
              brand: incoming.brand,
              model: incoming.model,
              modelNumber: incoming.modelNumber,
              aliases: incoming.aliases,
            },
            {
              brand: seed.brand,
              model: seed.model,
              modelNumber: seed.modelNumber,
            }
          )
        );

        const existingMasterDoc = masterSnap.docs.find((d) => {
          const data = d.data() || {};
          return (
            d.id === incoming.masterId ||
            doesModelMatchIdentifiers(
              {
                brand: incoming.brand,
                model: incoming.model,
                modelNumber: incoming.modelNumber,
                aliases: incoming.aliases,
              },
              {
                brand: String(data.brand || ''),
                model: String(data.model || ''),
                modelNumber: String(data.modelNumber || ''),
                aliases: Array.isArray(data.aliases) ? data.aliases.map(String) : [],
              }
            )
          );
        });

        const effectiveMasterId = matchingSeed
          ? computeLocalSeedCatalogId(matchingSeed)
          : existingMasterDoc?.id || incoming.masterId;

        const existingShopDoc = shopSnap.docs.find((d) => {
          const data = d.data() || {};
          if (data.referenceCatalogId && data.referenceCatalogId === effectiveMasterId) {
            return true;
          }
          const pBrand = normalizeMatchText(String(data.brand || ''));
          const pModel = normalizeMatchText(String(data.model || ''));
          const iBrand = normalizeMatchText(incoming.brand);
          const iModel = normalizeMatchText(incoming.model);
          return Boolean(pBrand && pModel && pBrand === iBrand && pModel === iModel);
        });

        const draftShopId =
          existingShopDoc?.id || `mob_draft_${slugifyToken(effectiveMasterId).slice(0, 48)}`;

        const txResult = await db.runTransaction(async (tx) => {
          const masterRef = db.collection(MOBILE_MASTER_COLLECTION).doc(effectiveMasterId);
          const shopRef = db.collection(CATALOG_PRODUCTS_COLLECTION).doc(draftShopId);

          // Reads BEFORE writes
          const [masterTxSnap, shopTxSnap] = await Promise.all([
            matchingSeed ? Promise.resolve(null) : tx.get(masterRef),
            tx.get(shopRef),
          ]);

          const alreadyInMaster = Boolean(matchingSeed) || Boolean(masterTxSnap?.exists);
          const alreadySyncedToShop = shopTxSnap.exists;

          const primaryRam = incoming.ramVariants[0] || 'Needs Verification';
          const primaryStorage = incoming.storageVariants[0] || 'Needs Verification';

          let finalMasterRecord: MobileDiscoveryResult = {
            ...incoming,
            masterId: effectiveMasterId,
            tempId: effectiveMasterId,
            catalogOrigin: matchingSeed ? 'local_seed_55' : 'permanent_master',
            approvedAt: nowIso,
            approvedBy: adminUser?.email || 'Super Admin',
            syncedShopProductId: draftShopId,
            verificationDate: nowIso,
            duplicateStatus: {
              isInLocal55: Boolean(matchingSeed),
              isInPermanentMaster: !matchingSeed,
              isInKingShop: true,
              existingMasterId: effectiveMasterId,
              existingShopProductId: draftShopId,
            },
          };

          if (!matchingSeed) {
            if (!masterTxSnap?.exists) {
              tx.set(masterRef, {
                brand: finalMasterRecord.brand,
                model: finalMasterRecord.model,
                series: finalMasterRecord.series,
                modelNumber: finalMasterRecord.modelNumber,
                aliases: finalMasterRecord.aliases,
                ramVariants: finalMasterRecord.ramVariants,
                storageVariants: finalMasterRecord.storageVariants,
                display: finalMasterRecord.display,
                processor: finalMasterRecord.processor,
                gpu: finalMasterRecord.gpu,
                rearCamera: finalMasterRecord.rearCamera,
                frontCamera: finalMasterRecord.frontCamera,
                battery: finalMasterRecord.battery,
                charging: finalMasterRecord.charging,
                os: finalMasterRecord.os,
                network: finalMasterRecord.network,
                dimensions: finalMasterRecord.dimensions,
                weight: finalMasterRecord.weight,
                colors: finalMasterRecord.colors,
                launchYear: finalMasterRecord.launchYear,
                pakistanAvailability: finalMasterRecord.pakistanAvailability,
                warranty: finalMasterRecord.warranty,
                ptaStatus: 'needs_verification',
                imageUrl: finalMasterRecord.imageUrl,
                galleryUrls: finalMasterRecord.galleryUrls,
                imageSource: finalMasterRecord.imageSource,
                imageStatus: finalMasterRecord.imageStatus,
                imageAttribution: finalMasterRecord.imageAttribution,
                sourceUrl: finalMasterRecord.sourceUrl,
                sources: finalMasterRecord.sources,
                webSearchQueries: finalMasterRecord.webSearchQueries,
                dataProvider: finalMasterRecord.dataProvider,
                retrievalDate: finalMasterRecord.retrievalDate,
                verificationDate: nowIso,
                verificationStatus: finalMasterRecord.verificationStatus,
                specsVerification: finalMasterRecord.specsVerification,
                approvedAt: nowIso,
                approvedBy: adminUser?.email || 'Super Admin',
                approvedByUid: adminUser?.uid || '',
                syncedShopProductId: draftShopId,
              });
            } else {
              const existingData = masterTxSnap.data() || {};
              const shouldEnrichPhoto =
                !String(existingData.imageUrl || '').trim() &&
                Boolean(incoming.imageUrl) &&
                incoming.imageStatus === 'verified';
              if (shouldEnrichPhoto) {
                tx.update(masterRef, {
                  imageUrl: finalMasterRecord.imageUrl,
                  galleryUrls: finalMasterRecord.galleryUrls,
                  imageSource: finalMasterRecord.imageSource,
                  imageStatus: finalMasterRecord.imageStatus,
                  imageAttribution: finalMasterRecord.imageAttribution,
                  verificationDate: nowIso,
                });
              }
              finalMasterRecord = mapStoredMasterDocToDiscoveryResult(
                effectiveMasterId,
                shouldEnrichPhoto
                  ? {
                      ...existingData,
                      imageUrl: finalMasterRecord.imageUrl,
                      galleryUrls: finalMasterRecord.galleryUrls,
                      imageSource: finalMasterRecord.imageSource,
                      imageStatus: finalMasterRecord.imageStatus,
                      imageAttribution: finalMasterRecord.imageAttribution,
                    }
                  : existingData,
                finalMasterRecord.duplicateStatus
              );
            }
          }

          if (!alreadySyncedToShop) {
            const productName = [
              incoming.brand,
              incoming.model,
              primaryRam !== 'Needs Verification' ? primaryRam : '',
              primaryStorage !== 'Needs Verification' ? primaryStorage : '',
            ]
              .filter(Boolean)
              .join(' ')
              .trim();

            const descriptionParts = [
              `[Master Catalog: ${effectiveMasterId}]`,
              `${incoming.series} (${incoming.modelNumber}).`,
              `Display: ${incoming.display.size} ${incoming.display.type}.`,
              `Processor: ${incoming.processor}.`,
              `Cameras: Rear ${incoming.rearCamera} | Front ${incoming.frontCamera}.`,
              `Battery: ${incoming.battery} (${incoming.charging}).`,
              `OS: ${incoming.os}.`,
              `Network: ${incoming.network}.`,
              `Photo Status: ${incoming.imageStatus}.`,
              incoming.sourceUrl ? `Source: ${incoming.sourceUrl} (${nowIso}).` : '',
            ].filter(Boolean);

            tx.set(shopRef, {
              name: productName,
              category: 'Mobiles',
              brand: incoming.brand,
              model: incoming.model,
              ram: primaryRam,
              storage: primaryStorage,
              color: incoming.colors[0] || 'Default',
              ptaStatus: 'needs_verification',
              condition: 'needs_verification',
              warranty: incoming.warranty || 'Needs Verification',
              originalPrice: 0,
              stock: 0,
              imageUrls: incoming.imageUrl ? [incoming.imageUrl] : [],
              videoUrls: [],
              description: descriptionParts.join(' '),
              isActive: false,
              referenceCatalogId: effectiveMasterId,
              dataProvider: incoming.dataProvider,
              retrievalDate: incoming.retrievalDate,
              createdAt: nowIso,
              updatedAt: nowIso,
            });
          }

          const auditRef = db
            .collection(ADMIN_AUDIT_COLLECTION)
            .doc(`mob_approve_${Date.now()}_${slugifyToken(effectiveMasterId).slice(0, 24)}`);
          tx.set(auditRef, {
            action: 'mobile_discovery_approved',
            masterId: effectiveMasterId,
            shopProductId: draftShopId,
            brand: incoming.brand,
            model: incoming.model,
            modelNumber: incoming.modelNumber,
            alreadyInMaster,
            shopSyncAction: alreadySyncedToShop ? 'already_synced' : 'created_draft',
            adminEmail: adminUser?.email || '',
            adminUid: adminUser?.uid || '',
            createdAt: nowIso,
          });

          return {
            alreadyInMaster,
            masterSaved: !alreadyInMaster,
            alreadySyncedToShop,
            finalMasterRecord,
          };
        });

        const updatedMasterSnap = await db.collection(MOBILE_MASTER_COLLECTION).get();
        const updatedTotalMasterCount =
          PAKISTAN_MOBILE_MASTER_SEED.length + updatedMasterSnap.size;

        const response: ApproveDiscoveredModelResponse = {
          ok: true,
          masterId: effectiveMasterId,
          masterSaved: txResult.masterSaved,
          alreadyInMaster: txResult.alreadyInMaster,
          shopProductId: draftShopId,
          shopSyncAction: txResult.alreadySyncedToShop ? 'already_synced' : 'created_draft',
          updatedTotalMasterCount,
          approvedRecord: txResult.finalMasterRecord,
        };

        return res.json(response);
      } catch (err: any) {
        return res.status(500).json({
          error: {
            message: scrubSecretText(err?.message || 'Failed to approve and sync mobile model.'),
          },
        });
      }
    }
  );
}
