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

function stripStackTracesAndInternalNoise(text: string): string {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^at\s+.+\(.+\)$/.test(line) && !/^at\s+\S+:\d+:\d+/.test(line));
  return lines.join(' ').replace(/\s+/g, ' ').trim();
}

function isOpaquePlatformOrParserError(text: string): boolean {
  const lower = String(text || '').toLowerCase();
  return (
    /unexpected token .+ is not valid json/i.test(text) ||
    /unexpected end of json input/i.test(text) ||
    lower.includes('an error occurred with your application') ||
    lower.includes('a server error has occurred') ||
    lower.includes('function_invocation_failed') ||
    lower.includes('function_payload_too_large') ||
    lower.includes('request entity too large')
  );
}

function buildStatusErrorMessage(status: number): string {
  if (status === 401) {
    return 'Authentication required. Please sign in as Super Admin and try again.';
  }
  if (status === 403) {
    return 'Access denied. Verified Super Admin privileges are required for AI Product Scanner.';
  }
  if (status === 413) {
    return 'Image payload exceeds server limit (HTTP 413). Please select a smaller photo.';
  }
  if (status === 429) {
    return 'AI scanner rate limit exceeded (HTTP 429). Please wait a moment and try again.';
  }
  if (status === 502 || status === 503 || status === 504) {
    return `AI Product Scanner service is temporarily unavailable (HTTP ${status}). Please try again shortly.`;
  }
  if (status === 500) {
    return 'AI Product Scanner encountered a server error (HTTP 500). Please try again shortly.';
  }
  if (status === 200) {
    return 'AI Product Scanner returned an unexpected response format. Please try again shortly.';
  }
  if (status >= 400) {
    return `AI Product Scanner failed (HTTP ${status}).`;
  }
  return 'AI Product Scanner failed. Please try again.';
}

function appendHttpStatusIfUseful(message: string, status: number): string {
  if (!status || status < 400) return message;
  if (new RegExp(`\\b${status}\\b`).test(message)) return message;
  return `${message} (HTTP ${status})`;
}

export function isServerWarmupHtml(rawHtml: unknown): boolean {
  if (typeof rawHtml !== 'string') return false;
  const lower = rawHtml.toLowerCase();
  if (!isHtmlResponseText(rawHtml)) return false;
  return (
    lower.includes('starting server') ||
    lower.includes('please wait while your application starts') ||
    lower.includes('warmup_start_time') ||
    lower.includes('warmup')
  );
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
    return 'AI scanner rate limit exceeded (HTTP 429). Please wait a moment and try again.';
  }
  if (lower.includes('application failed to start') || lower.includes('build process')) {
    const statusSuffix = status >= 400 ? ` (HTTP ${status})` : '';
    return `AI Product Scanner is temporarily unavailable due to a server startup issue${statusSuffix}. Please try again shortly.`;
  }
  if (isServerWarmupHtml(rawHtml)) {
    const statusSuffix = status >= 400 ? ` (HTTP ${status})` : '';
    return `AI Product Scanner is temporarily unavailable while the server finishes starting or processing${statusSuffix}. Please try again shortly.`;
  }
  if (status === 502 || status === 503 || status === 504 || lower.includes('reload now')) {
    const statusSuffix = status >= 400 ? ` (HTTP ${status})` : '';
    return `AI Product Scanner is temporarily unavailable${statusSuffix}. Please try again shortly.`;
  }
  return appendHttpStatusIfUseful(
    'AI Product Scanner received an unexpected server page instead of JSON. Please try again shortly.',
    status
  );
}

function classifyPlainTextErrorResponse(rawText: string, status: number): string {
  const cleaned = stripStackTracesAndInternalNoise(rawText);
  if (!cleaned || isOpaquePlatformOrParserError(cleaned)) {
    if (cleaned.toLowerCase().includes('payload') || cleaned.toLowerCase().includes('entity too large')) {
      return buildStatusErrorMessage(status || 413);
    }
    return buildStatusErrorMessage(status || 502);
  }
  return appendHttpStatusIfUseful(cleaned.slice(0, 240), status);
}

function tryExtractNestedMessage(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'string') {
    const trimmed = stripStackTracesAndInternalNoise(raw);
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
    if (isOpaquePlatformOrParserError(trimmed)) return '';
    return trimmed.slice(0, 240);
  }
  if (raw instanceof Error) {
    if (raw.name === 'AbortError' || raw.name === 'TimeoutError') {
      return 'AI Product Scanner request timed out. Please try again shortly.';
    }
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
      const cleanDetails = stripStackTracesAndInternalNoise(obj.details);
      if (cleanDetails && !isOpaquePlatformOrParserError(cleanDetails)) {
        return cleanDetails.slice(0, 240);
      }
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
  const normalizedCt = String(contentType || '').split(';')[0].trim().toLowerCase();
  const isHtmlContentType = normalizedCt === 'text/html';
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

  if (normalizedCt && normalizedCt !== 'application/json' && !normalizedCt.endsWith('+json') && typeof payload === 'string') {
    return scrubAiScannerSecrets(classifyPlainTextErrorResponse(payload, status));
  }

  const extracted = tryExtractNestedMessage(payload);
  let resolved = extracted;

  if (!resolved) {
    if (status > 0) {
      resolved = buildStatusErrorMessage(status);
    } else if (
      fallbackMessage &&
      fallbackMessage.trim() &&
      !isHtmlResponseText(fallbackMessage) &&
      !isOpaquePlatformOrParserError(fallbackMessage)
    ) {
      resolved = stripStackTracesAndInternalNoise(fallbackMessage).slice(0, 240);
    } else {
      resolved = buildStatusErrorMessage(status);
    }
  }

  return scrubAiScannerSecrets(resolved);
}

export function parseAiScanHttpResponse(params: {
  status: number;
  contentType?: string | null;
  rawText: string;
}):
  | { ok: true; data: ScannedProductData }
  | { ok: false; status: number; error: string; retryableWarmup?: boolean } {
  const status = Number(params.status) || 0;
  const normalizedCt = String(params.contentType || '').split(';')[0].trim().toLowerCase();
  const rawText = typeof params.rawText === 'string' ? params.rawText : '';
  const trimmed = rawText.trim();

  const isHtml = normalizedCt === 'text/html' || isHtmlResponseText(rawText);
  if (isHtml) {
    const isBuildFailure =
      rawText.toLowerCase().includes('application failed to start') ||
      rawText.toLowerCase().includes('build process');
    const retryableWarmup =
      !isBuildFailure &&
      (isServerWarmupHtml(rawText) || status === 502 || status === 503 || status === 504);
    return {
      ok: false,
      status,
      error: scrubAiScannerSecrets(classifyHtmlErrorResponse(rawText, status)),
      ...(retryableWarmup ? { retryableWarmup: true } : {}),
    };
  }

  const isJsonContentType = normalizedCt === 'application/json' || normalizedCt.endsWith('+json');
  const looksLikeJsonWithoutHeader =
    !normalizedCt && (trimmed.startsWith('{') || trimmed.startsWith('['));

  if (!isJsonContentType && !looksLikeJsonWithoutHeader) {
    // Never call JSON.parse on plain-text or non-JSON responses (e.g., "An error occurred...")
    return {
      ok: false,
      status,
      error: scrubAiScannerSecrets(classifyPlainTextErrorResponse(rawText, status)),
    };
  }

  let payload: { success?: boolean; data?: ScannedProductData; error?: unknown; message?: string } | null = null;
  if (trimmed) {
    try {
      payload = JSON.parse(trimmed);
    } catch {
      return {
        ok: false,
        status,
        error: scrubAiScannerSecrets(buildStatusErrorMessage(status || 502)),
      };
    }
  }

  if (status < 200 || status >= 300 || !payload?.success || !payload?.data) {
    const extracted = extractAiScanApiErrorMessage(payload ?? rawText, status, undefined, normalizedCt);
    return {
      ok: false,
      status,
      error: appendHttpStatusIfUseful(extracted, status),
    };
  }

  return {
    ok: true,
    data: payload.data,
  };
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

export const NOT_VERIFIED_LABEL = 'Not Verified';

export interface ScannedCatalogDuplicateStatus {
  isDuplicate: boolean;
  isInLocal55: boolean;
  isInPermanentMaster: boolean;
  isInKingShop: boolean;
  isInPreviouslyScanned: boolean;
  matchedSeedId?: string;
  matchedMasterId?: string;
  matchedShopProductId?: string;
  matchedScannedId?: string;
  matchedLabel?: string;
}

export interface ScannedCatalogModelRecord {
  tempId: string;
  savedId?: string;
  brand: string;
  model: string;
  modelNumber: string;
  variant: string;
  ram: string;
  storage: string;
  ramVariants: string[];
  storageVariants: string[];
  color: string;
  display: string;
  camera: string;
  battery: string;
  processor: string;
  os: string;
  network: string;
  ptaStatus: 'official_pta_approved' | 'non_pta' | 'needs_verification';
  condition: 'new' | 'used' | 'needs_verification';
  warranty: string;
  notes: string;
  sourceConfidence: 'high' | 'medium' | 'low';
  fieldsNeedingVerification: string[];
  duplicateStatus: ScannedCatalogDuplicateStatus;
  createdAt?: string;
  createdByEmail?: string;
}

export function cleanMultiModelField(value: unknown, maxLen = 120): string {
  const verified = cleanVerifiedString(value, maxLen);
  return verified || NOT_VERIFIED_LABEL;
}

function splitVariantTokenList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return Array.from(
      new Set(
        value
          .map((v) => cleanVerifiedString(v, 40))
          .filter((v): v is string => Boolean(v))
      )
    );
  }
  if (typeof value === 'string') {
    const parts = value
      .split(/[,/|]+/)
      .map((p) => cleanVerifiedString(p, 40))
      .filter((v): v is string => Boolean(v));
    return Array.from(new Set(parts));
  }
  return [];
}

function normalizeMultiPtaStatus(raw: unknown): 'official_pta_approved' | 'non_pta' | 'needs_verification' {
  const lower = String(raw || '').trim().toLowerCase();
  if (lower === 'official_pta_approved' || lower === 'pta_approved') return 'official_pta_approved';
  if (lower === 'non_pta' || lower === 'non-pta') return 'non_pta';
  return 'needs_verification';
}

function normalizeMultiCondition(raw: unknown): 'new' | 'used' | 'needs_verification' {
  const lower = String(raw || '').trim().toLowerCase();
  if (lower === 'new' || lower === 'brand_new' || lower === 'sealed') return 'new';
  if (lower === 'used' || lower === 'pre_owned' || lower === 'pre-owned') return 'used';
  return 'needs_verification';
}

export function computeMultiModelVerificationFields(
  record: Pick<
    ScannedCatalogModelRecord,
    'modelNumber' | 'ram' | 'storage' | 'color' | 'display' | 'camera' | 'battery' | 'processor' | 'os' | 'network' | 'ptaStatus' | 'condition' | 'warranty'
  >
): string[] {
  const missing: string[] = [];
  if (record.modelNumber === NOT_VERIFIED_LABEL) missing.push('Model Number');
  if (record.ram === NOT_VERIFIED_LABEL) missing.push('RAM');
  if (record.storage === NOT_VERIFIED_LABEL) missing.push('Storage');
  if (record.color === NOT_VERIFIED_LABEL) missing.push('Color');
  if (record.display === NOT_VERIFIED_LABEL) missing.push('Display');
  if (record.camera === NOT_VERIFIED_LABEL) missing.push('Camera');
  if (record.battery === NOT_VERIFIED_LABEL) missing.push('Battery');
  if (record.processor === NOT_VERIFIED_LABEL) missing.push('Processor');
  if (record.os === NOT_VERIFIED_LABEL) missing.push('OS');
  if (record.network === NOT_VERIFIED_LABEL) missing.push('Network');
  if (record.ptaStatus === 'needs_verification') missing.push('PTA Status');
  if (record.condition === 'needs_verification') missing.push('Condition');
  if (record.warranty === NOT_VERIFIED_LABEL) missing.push('Warranty');
  missing.push('Price', 'Stock');
  return Array.from(new Set(missing));
}

export function expandScannedModelsAndVariants(rawModels: any[]): ScannedCatalogModelRecord[] {
  if (!Array.isArray(rawModels)) return [];
  const results: ScannedCatalogModelRecord[] = [];
  const seenKeys = new Set<string>();

  for (let i = 0; i < rawModels.length; i++) {
    const item = rawModels[i];
    if (!item || typeof item !== 'object') continue;

    const brand = cleanMultiModelField(item.brand, 80);
    const model = cleanMultiModelField(item.model || item.name, 120);
    if (brand === NOT_VERIFIED_LABEL && model === NOT_VERIFIED_LABEL) {
      continue;
    }

    const baseModelNumber = cleanMultiModelField(item.modelNumber, 60);
    const baseColor = cleanMultiModelField(item.color, 60);
    const display = cleanMultiModelField(item.display, 140);
    const camera = cleanMultiModelField(item.camera || item.rearCamera, 140);
    const battery = cleanMultiModelField(item.battery, 100);
    const processor = cleanMultiModelField(item.processor, 120);
    const os = cleanMultiModelField(item.os, 80);
    const network = cleanMultiModelField(item.network, 80);
    const ptaStatus = normalizeMultiPtaStatus(item.ptaStatus);
    const condition = normalizeMultiCondition(item.condition);
    const warranty = cleanMultiModelField(item.warranty, 100);
    const notes = cleanVerifiedString(item.notes || item.confidenceNote, 300) || '';
    const confRaw = String(item.sourceConfidence || '').trim().toLowerCase();
    const sourceConfidence: 'high' | 'medium' | 'low' =
      confRaw === 'high' ? 'high' : confRaw === 'low' ? 'low' : 'medium';

    const variantRows: Array<{ ram: string; storage: string; variant: string; color: string }> = [];

    if (Array.isArray(item.variants) && item.variants.length > 0) {
      for (const v of item.variants) {
        if (!v || typeof v !== 'object') continue;
        const vRam = cleanMultiModelField(v.ram ?? item.ram, 40);
        const vStorage = cleanMultiModelField(v.storage ?? item.storage, 40);
        const vColor = cleanMultiModelField(v.color ?? baseColor, 60);
        const composedVariant =
          cleanVerifiedString(v.variant || v.label, 80) ||
          [vRam !== NOT_VERIFIED_LABEL ? vRam : '', vStorage !== NOT_VERIFIED_LABEL ? vStorage : '']
            .filter(Boolean)
            .join(' / ') ||
          NOT_VERIFIED_LABEL;
        variantRows.push({ ram: vRam, storage: vStorage, variant: composedVariant, color: vColor });
      }
    }

    if (variantRows.length === 0) {
      const rams = splitVariantTokenList(item.ramVariants ?? item.ram);
      const storages = splitVariantTokenList(item.storageVariants ?? item.storage);
      const effectiveRams = rams.length > 0 ? rams : [NOT_VERIFIED_LABEL];
      const effectiveStorages = storages.length > 0 ? storages : [NOT_VERIFIED_LABEL];

      if (effectiveRams.length > 1 && effectiveRams.length === effectiveStorages.length) {
        for (let idx = 0; idx < effectiveRams.length; idx++) {
          const r = effectiveRams[idx];
          const s = effectiveStorages[idx];
          const composed = [r !== NOT_VERIFIED_LABEL ? r : '', s !== NOT_VERIFIED_LABEL ? s : '']
            .filter(Boolean)
            .join(' / ') || NOT_VERIFIED_LABEL;
          variantRows.push({ ram: r, storage: s, variant: composed, color: baseColor });
        }
      } else {
        for (const r of effectiveRams) {
          for (const s of effectiveStorages) {
            const composed =
              cleanVerifiedString(item.variant, 80) && effectiveRams.length === 1 && effectiveStorages.length === 1
                ? String(cleanVerifiedString(item.variant, 80))
                : [r !== NOT_VERIFIED_LABEL ? r : '', s !== NOT_VERIFIED_LABEL ? s : '']
                    .filter(Boolean)
                    .join(' / ') || NOT_VERIFIED_LABEL;
            variantRows.push({ ram: r, storage: s, variant: composed, color: baseColor });
          }
        }
      }
    }

    for (let vIdx = 0; vIdx < variantRows.length; vIdx++) {
      const row = variantRows[vIdx];
      const dedupeKey = `${brand.toLowerCase()}::${model.toLowerCase()}::${row.ram.toLowerCase()}::${row.storage.toLowerCase()}::${baseModelNumber.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const recordBase = {
        modelNumber: baseModelNumber,
        ram: row.ram,
        storage: row.storage,
        color: row.color,
        display,
        camera,
        battery,
        processor,
        os,
        network,
        ptaStatus,
        condition,
        warranty,
      };

      results.push({
        tempId: `scan-${i}-${vIdx}-${brand.toLowerCase().replace(/[^a-z0-9]/g, '')}-${model.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24)}`,
        brand,
        model,
        modelNumber: baseModelNumber,
        variant: row.variant,
        ram: row.ram,
        storage: row.storage,
        ramVariants: row.ram !== NOT_VERIFIED_LABEL ? [row.ram] : [NOT_VERIFIED_LABEL],
        storageVariants: row.storage !== NOT_VERIFIED_LABEL ? [row.storage] : [NOT_VERIFIED_LABEL],
        color: row.color,
        display,
        camera,
        battery,
        processor,
        os,
        network,
        ptaStatus,
        condition,
        warranty,
        notes,
        sourceConfidence,
        fieldsNeedingVerification: computeMultiModelVerificationFields(recordBase),
        duplicateStatus: {
          isDuplicate: false,
          isInLocal55: false,
          isInPermanentMaster: false,
          isInKingShop: false,
          isInPreviouslyScanned: false,
        },
      });
    }
  }

  return results;
}

export function parseMultiModelScanHttpResponse(params: {
  status: number;
  contentType?: string | null;
  rawText: string;
}):
  | { ok: true; models: ScannedCatalogModelRecord[]; detectedCount: number; message?: string; model?: string }
  | { ok: false; status: number; error: string; retryableWarmup?: boolean } {
  const status = Number(params.status) || 0;
  const normalizedCt = String(params.contentType || '').split(';')[0].trim().toLowerCase();
  const rawText = typeof params.rawText === 'string' ? params.rawText : '';
  const trimmed = rawText.trim();

  const isHtml = normalizedCt === 'text/html' || isHtmlResponseText(rawText);
  if (isHtml) {
    const isBuildFailure =
      rawText.toLowerCase().includes('application failed to start') ||
      rawText.toLowerCase().includes('build process');
    const retryableWarmup =
      !isBuildFailure &&
      (isServerWarmupHtml(rawText) || status === 502 || status === 503 || status === 504);
    return {
      ok: false,
      status,
      error: scrubAiScannerSecrets(classifyHtmlErrorResponse(rawText, status)),
      ...(retryableWarmup ? { retryableWarmup: true } : {}),
    };
  }

  const isJsonContentType = normalizedCt === 'application/json' || normalizedCt.endsWith('+json');
  const looksLikeJsonWithoutHeader =
    !normalizedCt && (trimmed.startsWith('{') || trimmed.startsWith('['));

  if (!isJsonContentType && !looksLikeJsonWithoutHeader) {
    return {
      ok: false,
      status,
      error: scrubAiScannerSecrets(classifyPlainTextErrorResponse(rawText, status)),
    };
  }

  let payload: any = null;
  if (trimmed) {
    try {
      payload = JSON.parse(trimmed);
    } catch {
      return {
        ok: false,
        status,
        error: scrubAiScannerSecrets(buildStatusErrorMessage(status || 502)),
      };
    }
  }

  if (status < 200 || status >= 300 || !payload?.success || !Array.isArray(payload?.models)) {
    const extracted = extractAiScanApiErrorMessage(payload ?? rawText, status, undefined, normalizedCt);
    return {
      ok: false,
      status,
      error: appendHttpStatusIfUseful(extracted, status),
    };
  }

  return {
    ok: true,
    models: payload.models,
    detectedCount: Number(payload.detectedCount ?? payload.models.length),
    message: typeof payload.message === 'string' ? payload.message : undefined,
    model: typeof payload.model === 'string' ? payload.model : undefined,
  };
}

