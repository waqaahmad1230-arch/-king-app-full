export const AI_SCANNER_ALLOWED_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AiScannerAllowedMime = (typeof AI_SCANNER_ALLOWED_MIMES)[number];

export const AI_SCANNER_MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB binary
export const AI_SCANNER_MAX_BASE64_CHARS = 5.5 * 1024 * 1024; // ~4 MB binary in base64

export type ExtractedVerificationStatus = 'verified' | 'needs_verification' | 'not_found';

export interface ScannedSpecificationItem {
  label: string;
  value: string;
  status: ExtractedVerificationStatus;
}

export interface ScannedProductData {
  name: string;
  category: string;
  description: string;
  suggestedOriginalPrice?: number;
  brand?: string;
  model?: string;
  variant?: string;
  ram?: string;
  storage?: string;
  color?: string;
  condition?: 'new' | 'used' | 'needs_verification';
  ptaStatus?: 'official_pta_approved' | 'non_pta' | 'needs_verification';
  warranty?: string;
  specifications?: ScannedSpecificationItem[];
  fieldsNeedingVerification?: string[];
  confidenceNote?: string;
}

const UNVERIFIED_SENTINELS = new Set([
  'unknown',
  'not found',
  'not_found',
  'not visible',
  'not specified',
  'not shown',
  'not available',
  'unavailable',
  'needs verification',
  'needs_verification',
  'unverified',
  'verify',
  'n/a',
  'na',
  'none',
  'null',
  'undefined',
  'cannot determine',
  'unclear',
  'tbd',
]);

export function isUnverifiedScannerValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  const text = String(value).trim().toLowerCase();
  if (!text) return true;
  if (UNVERIFIED_SENTINELS.has(text)) return true;
  if (text.startsWith('needs verification') || text.startsWith('not visible') || text.startsWith('not found')) {
    return true;
  }
  return false;
}

export function cleanVerifiedString(value: unknown, maxLen = 200): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (!trimmed || isUnverifiedScannerValue(trimmed)) return undefined;
  return trimmed.slice(0, maxLen);
}

export function scrubAiScannerSecrets(text: string): string {
  return String(text || '')
    .replace(/AIza[0-9A-Za-z_-]{16,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]{12,}/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/sk-[A-Za-z0-9_-]{12,}/g, '[REDACTED_SECRET]')
    .replace(/(x-goog-api-key|api_?key|GEMINI_API_KEY)\s*[:=]\s*["']?[^\s"',;}]+["']?/gi, '$1=[REDACTED]');
}

export function isHtmlResponseText(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('<!doctype') ||
    lower.startsWith('<html') ||
    lower.startsWith('<?xml') ||
    /<(html|head|body|title|script|style|meta|link|div|h1|h2|p|iframe)\b[^>]*>/i.test(trimmed)
  ) {
    return true;
  }
  return false;
}

function classifyHtmlErrorResponse(rawHtml: string, status: number): string {
  const lower = String(rawHtml || '').toLowerCase();
  if (status === 403 || /403\s*forbidden/.test(lower)) {
    return 'Access denied. Verified Super Admin privileges are required for AI Product Scanner.';
  }
  if (status === 401) {
    return 'Authentication required. Please sign in as Super Admin and try again.';
  }
  if (status === 429) {
    return 'AI scanner rate limit exceeded. Please wait a moment and try again.';
  }
  if (
    status === 502 ||
    status === 503 ||
    status === 504 ||
    lower.includes('starting server') ||
    lower.includes('application failed to start') ||
    lower.includes('build process') ||
    lower.includes('warmup') ||
    lower.includes('reload now')
  ) {
    return 'AI Product Scanner is temporarily unavailable (rate-limit service or server unavailable). Please try again shortly.';
  }
  return 'AI Product Scanner received an unexpected server page instead of JSON. Please try again shortly.';
}

function tryExtractNestedMessage(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === '[object Object]' || isHtmlResponseText(trimmed)) return '';
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed);
        const nested = tryExtractNestedMessage(parsed);
        if (nested) return nested;
      } catch {
        // Keep trimmed string
      }
    }
    return trimmed.replace(/\s+/g, ' ').slice(0, 280);
  }
  if (raw instanceof Error) {
    return tryExtractNestedMessage(raw.message);
  }
  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if ('error' in obj && obj.error !== undefined) {
      const fromError = tryExtractNestedMessage(obj.error);
      if (fromError) return fromError;
    }
    if ('message' in obj && obj.message !== undefined) {
      const fromMsg = tryExtractNestedMessage(obj.message);
      if (fromMsg) return fromMsg;
    }
    if ('details' in obj && typeof obj.details === 'string' && obj.details.trim() && !isHtmlResponseText(obj.details)) {
      return obj.details.trim().replace(/\s+/g, ' ').slice(0, 280);
    }
  }
  return '';
}

export function extractAiScanApiErrorMessage(
  payload: unknown,
  status = 0,
  fallbackMessage?: string,
  contentType?: string | null
): string {
  const isHtmlContentType = String(contentType || '').toLowerCase().includes('text/html');
  const rawString =
    typeof payload === 'string'
      ? payload
      : payload instanceof Error
      ? payload.message
      : '';
  const looksLikeHtml = isHtmlContentType || isHtmlResponseText(rawString);

  if (looksLikeHtml) {
    return scrubAiScannerSecrets(classifyHtmlErrorResponse(rawString, status));
  }

  const extracted = tryExtractNestedMessage(payload);
  let resolved = extracted;

  if (!resolved) {
    if (status === 401) {
      resolved = 'Authentication required. Please sign in as Super Admin and try again.';
    } else if (status === 403) {
      resolved = 'Access denied. Verified Super Admin privileges are required for AI Product Scanner.';
    } else if (status === 413) {
      resolved = 'Image payload exceeds server limit (max 4MB). Please select a smaller photo.';
    } else if (status === 429) {
      resolved = 'AI scanner rate limit exceeded. Please wait a moment and try again.';
    } else if (status === 502 || status === 503 || status === 504) {
      resolved = 'AI scanner service is temporarily unavailable. Please try again in a moment.';
    } else if (status === 200) {
      resolved = 'AI Product Scanner returned an unexpected response format. Please try again shortly.';
    } else if (fallbackMessage && fallbackMessage.trim() && !isHtmlResponseText(fallbackMessage)) {
      resolved = fallbackMessage.trim();
    } else if (status >= 400) {
      resolved = `AI Product Scanner failed (HTTP ${status}).`;
    } else {
      resolved = 'AI Product Scanner failed. Please try again.';
    }
  }

  return scrubAiScannerSecrets(resolved);
}

export function resolveImageMimeFromFile(file: { type?: string; name?: string }): string {
  const rawType = String(file?.type || '').split(';')[0].trim().toLowerCase();
  if (rawType === 'image/jpg') return 'image/jpeg';
  if ((AI_SCANNER_ALLOWED_MIMES as readonly string[]).includes(rawType)) {
    return rawType;
  }
  const lowerName = String(file?.name || '').trim().toLowerCase();
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  return rawType || 'unknown';
}

export function normalizeCategoryLabel(rawCategory: unknown, categoryHint?: string): string {
  const candidate = cleanVerifiedString(rawCategory, 60) || cleanVerifiedString(categoryHint, 60) || 'General';
  const lower = candidate.toLowerCase();
  if (
    lower === 'mobile' ||
    lower === 'mobiles' ||
    lower === 'smartphone' ||
    lower === 'smartphones' ||
    lower === 'phone' ||
    lower === 'phones' ||
    lower.includes('mobile') ||
    lower.includes('smartphone')
  ) {
    return 'Mobiles';
  }
  if (lower === 'gaming' || lower.includes('console') || lower.includes('controller')) return 'Gaming';
  if (lower === 'audio' || lower.includes('earbud') || lower.includes('headphone') || lower.includes('speaker')) {
    return 'Audio';
  }
  if (lower === 'wearables' || lower === 'wearable' || lower.includes('smartwatch') || lower.includes('watch')) {
    return 'Wearables';
  }
  if (lower === 'accessories' || lower === 'accessory' || lower.includes('charger') || lower.includes('cable')) {
    return 'Accessories';
  }
  return candidate;
}

export function normalizeScannedProductData(raw: any, categoryHint?: string): ScannedProductData {
  const category = normalizeCategoryLabel(raw?.category, categoryHint);
  const isMobile = category.toLowerCase() === 'mobiles';

  const brand = cleanVerifiedString(raw?.brand, 80);
  const model = cleanVerifiedString(raw?.model, 120);
  const variant = cleanVerifiedString(raw?.variant, 80);
  const ram = cleanVerifiedString(raw?.ram, 40);
  const storage = cleanVerifiedString(raw?.storage, 40);
  const color = cleanVerifiedString(raw?.color, 60);
  const warranty = cleanVerifiedString(raw?.warranty, 140);
  const confidenceNote = cleanVerifiedString(raw?.confidenceNote, 400);

  const rawPrice = Number(raw?.suggestedOriginalPrice ?? raw?.suggestedPrice);
  const suggestedOriginalPrice =
    Number.isFinite(rawPrice) && rawPrice > 0 ? Math.round(rawPrice) : undefined;

  const rawCond = typeof raw?.condition === 'string' ? raw.condition.trim().toLowerCase() : '';
  const condition: 'new' | 'used' | 'needs_verification' =
    rawCond === 'new' || rawCond === 'brand_new' || rawCond === 'sealed'
      ? 'new'
      : rawCond === 'used' || rawCond === 'pre_owned' || rawCond === 'pre-owned'
      ? 'used'
      : 'needs_verification';

  const rawPta = typeof raw?.ptaStatus === 'string' ? raw.ptaStatus.trim().toLowerCase() : '';
  const ptaStatus: 'official_pta_approved' | 'non_pta' | 'needs_verification' =
    rawPta === 'official_pta_approved' || rawPta === 'pta_approved'
      ? 'official_pta_approved'
      : rawPta === 'non_pta' || rawPta === 'non-pta'
      ? 'non_pta'
      : 'needs_verification';

  let name = cleanVerifiedString(raw?.name, 200);
  if (!name) {
    const composed = [brand, model, variant].filter(Boolean).join(' ').trim();
    name = (composed || 'Scanned Product (Needs Verification)').slice(0, 200);
  }

  let description =
    typeof raw?.description === 'string' ? raw.description.replace(/\s+\n/g, '\n').trim().slice(0, 1500) : '';
  if (!description || isUnverifiedScannerValue(description)) {
    description = 'Visual scan extracted limited details. Please verify full product description before publishing.';
  }

  const specifications: ScannedSpecificationItem[] = [];
  if (Array.isArray(raw?.specifications)) {
    for (const item of raw.specifications.slice(0, 16)) {
      const label = cleanVerifiedString(item?.label, 60);
      if (!label) continue;
      const rawVal = typeof item?.value === 'string' ? item.value.trim() : '';
      const rawStatus = typeof item?.status === 'string' ? item.status.trim().toLowerCase() : '';
      if (!rawVal || isUnverifiedScannerValue(rawVal) || rawStatus === 'not_found') {
        specifications.push({
          label,
          value: rawStatus === 'not_found' ? 'Not Found' : 'Needs Verification',
          status: rawStatus === 'not_found' ? 'not_found' : 'needs_verification',
        });
      } else {
        specifications.push({
          label,
          value: rawVal.slice(0, 160),
          status: rawStatus === 'needs_verification' ? 'needs_verification' : 'verified',
        });
      }
    }
  }

  const FIELD_LABEL_MAP: Record<string, string> = {
    price: 'Price',
    suggestedprice: 'Price',
    suggestedoriginalprice: 'Price',
    brand: 'Brand',
    model: 'Model',
    variant: 'Variant',
    ram: 'RAM',
    storage: 'Storage',
    color: 'Color',
    condition: 'Condition',
    ptastatus: 'PTA Status',
    'pta status': 'PTA Status',
    warranty: 'Warranty',
    stock: 'Stock',
    description: 'Description',
  };

  const verificationSet = new Set<string>();
  const addVerificationField = (rawField: unknown) => {
    const cleaned = cleanVerifiedString(rawField, 60);
    if (!cleaned) return;
    const mapped = FIELD_LABEL_MAP[cleaned.toLowerCase()] || cleaned;
    verificationSet.add(mapped);
  };

  if (Array.isArray(raw?.fieldsNeedingVerification)) {
    for (const field of raw.fieldsNeedingVerification) {
      addVerificationField(field);
    }
  }

  if (!suggestedOriginalPrice) addVerificationField('Price');
  if (!brand) addVerificationField('Brand');
  if (!model) addVerificationField('Model');
  if (isMobile) {
    if (!ram) addVerificationField('RAM');
    if (!storage) addVerificationField('Storage');
    if (condition === 'needs_verification') addVerificationField('Condition');
    if (ptaStatus === 'needs_verification') addVerificationField('PTA Status');
    if (!warranty) addVerificationField('Warranty');
  } else {
    if (condition === 'needs_verification') addVerificationField('Condition');
    if (!warranty) addVerificationField('Warranty');
  }

  return {
    name,
    category,
    description,
    ...(suggestedOriginalPrice !== undefined ? { suggestedOriginalPrice } : {}),
    ...(brand ? { brand } : {}),
    ...(model ? { model } : {}),
    ...(variant ? { variant } : {}),
    ...(ram ? { ram } : {}),
    ...(storage ? { storage } : {}),
    ...(color ? { color } : {}),
    condition,
    ...(isMobile ? { ptaStatus } : {}),
    ...(warranty ? { warranty } : {}),
    ...(specifications.length > 0 ? { specifications } : {}),
    fieldsNeedingVerification: Array.from(verificationSet),
    ...(confidenceNote ? { confidenceNote } : {}),
  };
}
