var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// server/kingShopBackend.ts
var kingShopBackend_exports = {};
__export(kingShopBackend_exports, {
  AI_SCAN_RATE_LIMIT_MAX_SCANS: () => AI_SCAN_RATE_LIMIT_MAX_SCANS,
  AI_SCAN_RATE_LIMIT_REDIS_KEY_PREFIX: () => AI_SCAN_RATE_LIMIT_REDIS_KEY_PREFIX,
  AI_SCAN_RATE_LIMIT_WINDOW_MS: () => AI_SCAN_RATE_LIMIT_WINDOW_MS,
  AI_SCAN_SLIDING_WINDOW_LUA: () => AI_SCAN_SLIDING_WINDOW_LUA,
  DEFAULT_KING_SHOP_SETTINGS: () => DEFAULT_KING_SHOP_SETTINGS,
  KING_MEMORY_SYMBOLS: () => KING_MEMORY_SYMBOLS,
  KING_QUIZ_BANK: () => KING_QUIZ_BANK,
  KING_SHOP_OWNER_WHATSAPP: () => KING_SHOP_OWNER_WHATSAPP,
  RESERVATION_TTL_MS: () => RESERVATION_TTL_MS,
  addCalendarDays: () => addCalendarDays,
  calendarDaysBetween: () => calendarDaysBetween,
  computeScratchSegments: () => computeScratchSegments,
  computeSpinSegments: () => computeSpinSegments,
  generateMemoryDeck: () => generateMemoryDeck,
  generateScratchGrid: () => generateScratchGrid,
  generateSolvablePuzzleBoard: () => generateSolvablePuzzleBoard,
  getIsoWeekKey: () => getIsoWeekKey,
  getNextUtcMidnightIso: () => getNextUtcMidnightIso,
  getPreviousServerDateKey: () => getPreviousServerDateKey,
  getServerDateKey: () => getServerDateKey,
  isValidTimeZone: () => isValidTimeZone,
  normalizeCouponView: () => normalizeCouponView,
  registerKingShopRoutes: () => registerKingShopRoutes,
  resolveCouponDiscountAmount: () => resolveCouponDiscountAmount,
  shuffleQuizOptions: () => shuffleQuizOptions,
  verifyPuzzleMoves: () => verifyPuzzleMoves
});
module.exports = __toCommonJS(kingShopBackend_exports);
var import_node_crypto2 = require("node:crypto");
var import_express2 = __toESM(require("express"), 1);
var import_firestore = require("firebase-admin/firestore");
var import_genai2 = require("@google/genai");

// src/utils/specialOffers.ts
var DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
function parseOfferBoundaryMs(value, boundary) {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (DATE_ONLY_REGEX.test(trimmed)) {
    const [y, m, d] = trimmed.split("-").map(Number);
    if (!y || !m || !d) return null;
    const dt = boundary === "start" ? new Date(y, m - 1, d, 0, 0, 0, 0) : new Date(y, m - 1, d, 23, 59, 59, 999);
    const ms = dt.getTime();
    return Number.isNaN(ms) ? null : ms;
  }
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}
function getOfferScheduleStatus(offer, nowMs = Date.now()) {
  if (!offer.isActive) return "disabled";
  const startMs = parseOfferBoundaryMs(offer.startAt, "start");
  if (startMs !== null && nowMs < startMs) {
    return "scheduled";
  }
  const endMs = parseOfferBoundaryMs(offer.endAt, "end");
  if (endMs !== null && nowMs > endMs) {
    return "expired";
  }
  return "active";
}
function isOfferCurrentlyVisible(offer, nowMs = Date.now()) {
  return getOfferScheduleStatus(offer, nowMs) === "active";
}
function sortSpecialOffers(offers) {
  return [...offers].sort((a, b) => {
    const orderDiff = (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0);
    if (orderDiff !== 0) return orderDiff;
    const timeA = Date.parse(a.createdAt || "") || 0;
    const timeB = Date.parse(b.createdAt || "") || 0;
    if (timeB !== timeA) return timeB - timeA;
    return (a.title || "").localeCompare(b.title || "");
  });
}
function sanitizeImageUrl(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return "";
}
function sanitizeOfferMediaUrl(url) {
  return sanitizeImageUrl(url);
}
function deriveOfferVideoPosterUrl(videoUrl, explicitPosterUrl) {
  const cleanExplicit = sanitizeImageUrl(explicitPosterUrl);
  if (cleanExplicit) return cleanExplicit;
  const cleanVideo = sanitizeOfferMediaUrl(videoUrl);
  if (!cleanVideo) return "";
  if (cleanVideo.includes("res.cloudinary.com") && cleanVideo.includes("/video/upload/")) {
    const baseNoQuery = cleanVideo.split("?")[0];
    return baseNoQuery.replace(/\.[^/.]+$/, ".jpg").replace("/video/upload/", "/video/upload/so_0,q_auto:good,f_auto/");
  }
  return "";
}

// src/utils/aiProductScanner.ts
var AI_SCANNER_ALLOWED_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp"
];
var AI_SCANNER_MAX_FILE_BYTES = 4 * 1024 * 1024;
var AI_SCANNER_MAX_BASE64_CHARS = 5.5 * 1024 * 1024;
var UNVERIFIED_SENTINELS = /* @__PURE__ */ new Set([
  "unknown",
  "not found",
  "not_found",
  "not visible",
  "not specified",
  "not shown",
  "not available",
  "unavailable",
  "needs verification",
  "needs_verification",
  "unverified",
  "verify",
  "n/a",
  "na",
  "none",
  "null",
  "undefined",
  "cannot determine",
  "unclear",
  "tbd"
]);
function isUnverifiedScannerValue(value) {
  if (value === null || value === void 0) return true;
  const text = String(value).trim().toLowerCase();
  if (!text) return true;
  if (UNVERIFIED_SENTINELS.has(text)) return true;
  if (text.startsWith("needs verification") || text.startsWith("not visible") || text.startsWith("not found")) {
    return true;
  }
  return false;
}
function cleanVerifiedString(value, maxLen = 200) {
  if (typeof value !== "string") return void 0;
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed || isUnverifiedScannerValue(trimmed)) return void 0;
  return trimmed.slice(0, maxLen);
}
function scrubAiScannerSecrets(text) {
  return String(text || "").replace(/AIza[0-9A-Za-z_-]{16,}/g, "[REDACTED_KEY]").replace(/Bearer\s+[A-Za-z0-9._~+/=-]{12,}/gi, "Bearer [REDACTED_TOKEN]").replace(/sk-[A-Za-z0-9_-]{12,}/g, "[REDACTED_SECRET]").replace(/(x-goog-api-key|api_?key|GEMINI_API_KEY)\s*[:=]\s*["']?[^\s"',;}]+["']?/gi, "$1=[REDACTED]");
}
function isHtmlResponseText(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("<!doctype") || lower.startsWith("<html") || lower.startsWith("<?xml") || /<(html|head|body|title|script|style|meta|link|div|h1|h2|p|iframe)\b[^>]*>/i.test(trimmed)) {
    return true;
  }
  return false;
}
function stripStackTracesAndInternalNoise(text) {
  const lines = String(text || "").split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !/^at\s+.+\(.+\)$/.test(line) && !/^at\s+\S+:\d+:\d+/.test(line));
  return lines.join(" ").replace(/\s+/g, " ").trim();
}
function isOpaquePlatformOrParserError(text) {
  const lower = String(text || "").toLowerCase();
  return /unexpected token .+ is not valid json/i.test(text) || /unexpected end of json input/i.test(text) || lower.includes("an error occurred with your application") || lower.includes("a server error has occurred") || lower.includes("function_invocation_failed") || lower.includes("function_payload_too_large") || lower.includes("request entity too large");
}
function buildStatusErrorMessage(status) {
  if (status === 401) {
    return "Authentication required. Please sign in as Super Admin and try again.";
  }
  if (status === 403) {
    return "Access denied. Verified Super Admin privileges are required for AI Product Scanner.";
  }
  if (status === 413) {
    return "Image payload exceeds server limit (HTTP 413). Please select a smaller photo.";
  }
  if (status === 429) {
    return "AI scanner rate limit exceeded (HTTP 429). Please wait a moment and try again.";
  }
  if (status === 502 || status === 503 || status === 504) {
    return `AI Product Scanner service is temporarily unavailable (HTTP ${status}). Please try again shortly.`;
  }
  if (status === 500) {
    return "AI Product Scanner encountered a server error (HTTP 500). Please try again shortly.";
  }
  if (status === 200) {
    return "AI Product Scanner returned an unexpected response format. Please try again shortly.";
  }
  if (status >= 400) {
    return `AI Product Scanner failed (HTTP ${status}).`;
  }
  return "AI Product Scanner failed. Please try again.";
}
function appendHttpStatusIfUseful(message, status) {
  if (!status || status < 400) return message;
  if (new RegExp(`\\b${status}\\b`).test(message)) return message;
  return `${message} (HTTP ${status})`;
}
function isServerWarmupHtml(rawHtml) {
  if (typeof rawHtml !== "string") return false;
  const lower = rawHtml.toLowerCase();
  if (!isHtmlResponseText(rawHtml)) return false;
  return lower.includes("starting server") || lower.includes("please wait while your application starts") || lower.includes("warmup_start_time") || lower.includes("warmup");
}
function classifyHtmlErrorResponse(rawHtml, status) {
  const lower = String(rawHtml || "").toLowerCase();
  if (status === 403 || /403\s*forbidden/.test(lower)) {
    return "Access denied. Verified Super Admin privileges are required for AI Product Scanner.";
  }
  if (status === 401) {
    return "Authentication required. Please sign in as Super Admin and try again.";
  }
  if (status === 429) {
    return "AI scanner rate limit exceeded (HTTP 429). Please wait a moment and try again.";
  }
  if (lower.includes("application failed to start") || lower.includes("build process")) {
    const statusSuffix = status >= 400 ? ` (HTTP ${status})` : "";
    return `AI Product Scanner is temporarily unavailable due to a server startup issue${statusSuffix}. Please try again shortly.`;
  }
  if (isServerWarmupHtml(rawHtml)) {
    const statusSuffix = status >= 400 ? ` (HTTP ${status})` : "";
    return `AI Product Scanner is temporarily unavailable while the server finishes starting or processing${statusSuffix}. Please try again shortly.`;
  }
  if (status === 502 || status === 503 || status === 504 || lower.includes("reload now")) {
    const statusSuffix = status >= 400 ? ` (HTTP ${status})` : "";
    return `AI Product Scanner is temporarily unavailable${statusSuffix}. Please try again shortly.`;
  }
  return appendHttpStatusIfUseful(
    "AI Product Scanner received an unexpected server page instead of JSON. Please try again shortly.",
    status
  );
}
function classifyPlainTextErrorResponse(rawText, status) {
  const cleaned = stripStackTracesAndInternalNoise(rawText);
  if (!cleaned || isOpaquePlatformOrParserError(cleaned)) {
    if (cleaned.toLowerCase().includes("payload") || cleaned.toLowerCase().includes("entity too large")) {
      return buildStatusErrorMessage(status || 413);
    }
    return buildStatusErrorMessage(status || 502);
  }
  return appendHttpStatusIfUseful(cleaned.slice(0, 240), status);
}
function tryExtractNestedMessage(raw) {
  if (raw === null || raw === void 0) return "";
  if (typeof raw === "string") {
    const trimmed = stripStackTracesAndInternalNoise(raw);
    if (!trimmed || trimmed === "[object Object]" || isHtmlResponseText(trimmed)) return "";
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      try {
        const parsed = JSON.parse(trimmed);
        const nested = tryExtractNestedMessage(parsed);
        if (nested) return nested;
      } catch {
      }
    }
    if (isOpaquePlatformOrParserError(trimmed)) return "";
    return trimmed.slice(0, 240);
  }
  if (raw instanceof Error) {
    if (raw.name === "AbortError" || raw.name === "TimeoutError") {
      return "AI Product Scanner request timed out. Please try again shortly.";
    }
    return tryExtractNestedMessage(raw.message);
  }
  if (typeof raw === "object") {
    const obj = raw;
    if ("error" in obj && obj.error !== void 0) {
      const fromError = tryExtractNestedMessage(obj.error);
      if (fromError) return fromError;
    }
    if ("message" in obj && obj.message !== void 0) {
      const fromMsg = tryExtractNestedMessage(obj.message);
      if (fromMsg) return fromMsg;
    }
    if ("details" in obj && typeof obj.details === "string" && obj.details.trim() && !isHtmlResponseText(obj.details)) {
      const cleanDetails = stripStackTracesAndInternalNoise(obj.details);
      if (cleanDetails && !isOpaquePlatformOrParserError(cleanDetails)) {
        return cleanDetails.slice(0, 240);
      }
    }
  }
  return "";
}
function extractAiScanApiErrorMessage(payload, status = 0, fallbackMessage, contentType) {
  const normalizedCt = String(contentType || "").split(";")[0].trim().toLowerCase();
  const isHtmlContentType = normalizedCt === "text/html";
  const rawString = typeof payload === "string" ? payload : payload instanceof Error ? payload.message : "";
  const looksLikeHtml = isHtmlContentType || isHtmlResponseText(rawString);
  if (looksLikeHtml) {
    return scrubAiScannerSecrets(classifyHtmlErrorResponse(rawString, status));
  }
  if (normalizedCt && normalizedCt !== "application/json" && !normalizedCt.endsWith("+json") && typeof payload === "string") {
    return scrubAiScannerSecrets(classifyPlainTextErrorResponse(payload, status));
  }
  const extracted = tryExtractNestedMessage(payload);
  let resolved = extracted;
  if (!resolved) {
    if (status > 0) {
      resolved = buildStatusErrorMessage(status);
    } else if (fallbackMessage && fallbackMessage.trim() && !isHtmlResponseText(fallbackMessage) && !isOpaquePlatformOrParserError(fallbackMessage)) {
      resolved = stripStackTracesAndInternalNoise(fallbackMessage).slice(0, 240);
    } else {
      resolved = buildStatusErrorMessage(status);
    }
  }
  return scrubAiScannerSecrets(resolved);
}
function normalizeCategoryLabel(rawCategory, categoryHint) {
  const candidate = cleanVerifiedString(rawCategory, 60) || cleanVerifiedString(categoryHint, 60) || "General";
  const lower = candidate.toLowerCase();
  if (lower === "mobile" || lower === "mobiles" || lower === "smartphone" || lower === "smartphones" || lower === "phone" || lower === "phones" || lower.includes("mobile") || lower.includes("smartphone")) {
    return "Mobiles";
  }
  if (lower === "gaming" || lower.includes("console") || lower.includes("controller")) return "Gaming";
  if (lower === "audio" || lower.includes("earbud") || lower.includes("headphone") || lower.includes("speaker")) {
    return "Audio";
  }
  if (lower === "wearables" || lower === "wearable" || lower.includes("smartwatch") || lower.includes("watch")) {
    return "Wearables";
  }
  if (lower === "accessories" || lower === "accessory" || lower.includes("charger") || lower.includes("cable")) {
    return "Accessories";
  }
  return candidate;
}
function normalizeScannedProductData(raw, categoryHint) {
  const category = normalizeCategoryLabel(raw?.category, categoryHint);
  const isMobile = category.toLowerCase() === "mobiles";
  const brand = cleanVerifiedString(raw?.brand, 80);
  const model = cleanVerifiedString(raw?.model, 120);
  const variant = cleanVerifiedString(raw?.variant, 80);
  const ram = cleanVerifiedString(raw?.ram, 40);
  const storage = cleanVerifiedString(raw?.storage, 40);
  const color = cleanVerifiedString(raw?.color, 60);
  const warranty = cleanVerifiedString(raw?.warranty, 140);
  const confidenceNote = cleanVerifiedString(raw?.confidenceNote, 400);
  const rawPrice = Number(raw?.suggestedOriginalPrice ?? raw?.suggestedPrice);
  const suggestedOriginalPrice = Number.isFinite(rawPrice) && rawPrice > 0 ? Math.round(rawPrice) : void 0;
  const rawCond = typeof raw?.condition === "string" ? raw.condition.trim().toLowerCase() : "";
  const condition = rawCond === "new" || rawCond === "brand_new" || rawCond === "sealed" ? "new" : rawCond === "used" || rawCond === "pre_owned" || rawCond === "pre-owned" ? "used" : "needs_verification";
  const rawPta = typeof raw?.ptaStatus === "string" ? raw.ptaStatus.trim().toLowerCase() : "";
  const ptaStatus = rawPta === "official_pta_approved" || rawPta === "pta_approved" ? "official_pta_approved" : rawPta === "non_pta" || rawPta === "non-pta" ? "non_pta" : "needs_verification";
  let name = cleanVerifiedString(raw?.name, 200);
  if (!name) {
    const composed = [brand, model, variant].filter(Boolean).join(" ").trim();
    name = (composed || "Scanned Product (Needs Verification)").slice(0, 200);
  }
  let description = typeof raw?.description === "string" ? raw.description.replace(/\s+\n/g, "\n").trim().slice(0, 1500) : "";
  if (!description || isUnverifiedScannerValue(description)) {
    description = "Visual scan extracted limited details. Please verify full product description before publishing.";
  }
  const specifications = [];
  if (Array.isArray(raw?.specifications)) {
    for (const item of raw.specifications.slice(0, 16)) {
      const label = cleanVerifiedString(item?.label, 60);
      if (!label) continue;
      const rawVal = typeof item?.value === "string" ? item.value.trim() : "";
      const rawStatus = typeof item?.status === "string" ? item.status.trim().toLowerCase() : "";
      if (!rawVal || isUnverifiedScannerValue(rawVal) || rawStatus === "not_found") {
        specifications.push({
          label,
          value: rawStatus === "not_found" ? "Not Found" : "Needs Verification",
          status: rawStatus === "not_found" ? "not_found" : "needs_verification"
        });
      } else {
        specifications.push({
          label,
          value: rawVal.slice(0, 160),
          status: rawStatus === "needs_verification" ? "needs_verification" : "verified"
        });
      }
    }
  }
  const FIELD_LABEL_MAP = {
    price: "Price",
    suggestedprice: "Price",
    suggestedoriginalprice: "Price",
    brand: "Brand",
    model: "Model",
    variant: "Variant",
    ram: "RAM",
    storage: "Storage",
    color: "Color",
    condition: "Condition",
    ptastatus: "PTA Status",
    "pta status": "PTA Status",
    warranty: "Warranty",
    stock: "Stock",
    description: "Description"
  };
  const verificationSet = /* @__PURE__ */ new Set();
  const addVerificationField = (rawField) => {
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
  if (!suggestedOriginalPrice) addVerificationField("Price");
  if (!brand) addVerificationField("Brand");
  if (!model) addVerificationField("Model");
  if (isMobile) {
    if (!ram) addVerificationField("RAM");
    if (!storage) addVerificationField("Storage");
    if (condition === "needs_verification") addVerificationField("Condition");
    if (ptaStatus === "needs_verification") addVerificationField("PTA Status");
    if (!warranty) addVerificationField("Warranty");
  } else {
    if (condition === "needs_verification") addVerificationField("Condition");
    if (!warranty) addVerificationField("Warranty");
  }
  return {
    name,
    category,
    description,
    ...suggestedOriginalPrice !== void 0 ? { suggestedOriginalPrice } : {},
    ...brand ? { brand } : {},
    ...model ? { model } : {},
    ...variant ? { variant } : {},
    ...ram ? { ram } : {},
    ...storage ? { storage } : {},
    ...color ? { color } : {},
    condition,
    ...isMobile ? { ptaStatus } : {},
    ...warranty ? { warranty } : {},
    ...specifications.length > 0 ? { specifications } : {},
    fieldsNeedingVerification: Array.from(verificationSet),
    ...confidenceNote ? { confidenceNote } : {}
  };
}
var NOT_VERIFIED_LABEL = "Not Verified";
function cleanMultiModelField(value, maxLen = 120) {
  const verified = cleanVerifiedString(value, maxLen);
  return verified || NOT_VERIFIED_LABEL;
}
function splitVariantTokenList(value) {
  if (Array.isArray(value)) {
    return Array.from(
      new Set(
        value.map((v) => cleanVerifiedString(v, 40)).filter((v) => Boolean(v))
      )
    );
  }
  if (typeof value === "string") {
    const parts = value.split(/[,/|]+/).map((p) => cleanVerifiedString(p, 40)).filter((v) => Boolean(v));
    return Array.from(new Set(parts));
  }
  return [];
}
function normalizeMultiPtaStatus(raw) {
  const lower = String(raw || "").trim().toLowerCase();
  if (lower === "official_pta_approved" || lower === "pta_approved") return "official_pta_approved";
  if (lower === "non_pta" || lower === "non-pta") return "non_pta";
  return "needs_verification";
}
function normalizeMultiCondition(raw) {
  const lower = String(raw || "").trim().toLowerCase();
  if (lower === "new" || lower === "brand_new" || lower === "sealed") return "new";
  if (lower === "used" || lower === "pre_owned" || lower === "pre-owned") return "used";
  return "needs_verification";
}
function computeMultiModelVerificationFields(record) {
  const missing = [];
  if (record.modelNumber === NOT_VERIFIED_LABEL) missing.push("Model Number");
  if (record.ram === NOT_VERIFIED_LABEL) missing.push("RAM");
  if (record.storage === NOT_VERIFIED_LABEL) missing.push("Storage");
  if (record.color === NOT_VERIFIED_LABEL) missing.push("Color");
  if (record.display === NOT_VERIFIED_LABEL) missing.push("Display");
  if (record.camera === NOT_VERIFIED_LABEL) missing.push("Camera");
  if (record.battery === NOT_VERIFIED_LABEL) missing.push("Battery");
  if (record.processor === NOT_VERIFIED_LABEL) missing.push("Processor");
  if (record.os === NOT_VERIFIED_LABEL) missing.push("OS");
  if (record.network === NOT_VERIFIED_LABEL) missing.push("Network");
  if (record.ptaStatus === "needs_verification") missing.push("PTA Status");
  if (record.condition === "needs_verification") missing.push("Condition");
  if (record.warranty === NOT_VERIFIED_LABEL) missing.push("Warranty");
  missing.push("Price", "Stock");
  return Array.from(new Set(missing));
}
function expandScannedModelsAndVariants(rawModels) {
  if (!Array.isArray(rawModels)) return [];
  const results = [];
  const seenKeys = /* @__PURE__ */ new Set();
  for (let i = 0; i < rawModels.length; i++) {
    const item = rawModels[i];
    if (!item || typeof item !== "object") continue;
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
    const os2 = cleanMultiModelField(item.os, 80);
    const network = cleanMultiModelField(item.network, 80);
    const ptaStatus = normalizeMultiPtaStatus(item.ptaStatus);
    const condition = normalizeMultiCondition(item.condition);
    const warranty = cleanMultiModelField(item.warranty, 100);
    const notes = cleanVerifiedString(item.notes || item.confidenceNote, 300) || "";
    const confRaw = String(item.sourceConfidence || "").trim().toLowerCase();
    const sourceConfidence = confRaw === "high" ? "high" : confRaw === "low" ? "low" : "medium";
    const variantRows = [];
    if (Array.isArray(item.variants) && item.variants.length > 0) {
      for (const v of item.variants) {
        if (!v || typeof v !== "object") continue;
        const vRam = cleanMultiModelField(v.ram ?? item.ram, 40);
        const vStorage = cleanMultiModelField(v.storage ?? item.storage, 40);
        const vColor = cleanMultiModelField(v.color ?? baseColor, 60);
        const composedVariant = cleanVerifiedString(v.variant || v.label, 80) || [vRam !== NOT_VERIFIED_LABEL ? vRam : "", vStorage !== NOT_VERIFIED_LABEL ? vStorage : ""].filter(Boolean).join(" / ") || NOT_VERIFIED_LABEL;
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
          const composed = [r !== NOT_VERIFIED_LABEL ? r : "", s !== NOT_VERIFIED_LABEL ? s : ""].filter(Boolean).join(" / ") || NOT_VERIFIED_LABEL;
          variantRows.push({ ram: r, storage: s, variant: composed, color: baseColor });
        }
      } else {
        for (const r of effectiveRams) {
          for (const s of effectiveStorages) {
            const composed = cleanVerifiedString(item.variant, 80) && effectiveRams.length === 1 && effectiveStorages.length === 1 ? String(cleanVerifiedString(item.variant, 80)) : [r !== NOT_VERIFIED_LABEL ? r : "", s !== NOT_VERIFIED_LABEL ? s : ""].filter(Boolean).join(" / ") || NOT_VERIFIED_LABEL;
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
        os: os2,
        network,
        ptaStatus,
        condition,
        warranty
      };
      results.push({
        tempId: `scan-${i}-${vIdx}-${brand.toLowerCase().replace(/[^a-z0-9]/g, "")}-${model.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 24)}`,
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
        os: os2,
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
          isInPreviouslyScanned: false
        }
      });
    }
  }
  return results;
}

// src/utils/webDesignStyles.ts
var GALLERY_SAMPLE_ASSETS = {
  minimal: "/assets/web-gallery/minimal.jpg",
  luxury: "/assets/web-gallery/luxury.jpg",
  tech: "/assets/web-gallery/tech.jpg",
  fashion: "/assets/web-gallery/fashion.jpg"
};
var DEFAULT_WEB_DESIGN_THEME = {
  id: "default",
  group: "original",
  layoutArchetype: "default",
  name: "Standard KING SHOP",
  tagline: "Original Showcase Style",
  category: "Default Storefront",
  heroArrangement: "Full-Width Cover + Top Action Strip",
  sectionComposition: "Sequential continuous band flow",
  previewSummary: "Preserves your original section colors and KING SHOP royal blue accents.",
  sampleHeroImage: GALLERY_SAMPLE_ASSETS.tech,
  sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.minimal,
  samplePortraitImage: GALLERY_SAMPLE_ASSETS.fashion,
  isDark: false,
  isCustomThemed: false,
  canvasBg: "#F8FAFC",
  altSurfaceBg: "#FFFFFF",
  cardSurfaceBg: "#F1F5F9",
  borderColor: "#E2E8F0",
  inkColor: "#0F172A",
  mutedInkColor: "#475569",
  accentColor: "#1D4ED8",
  accentInkColor: "#1D4ED8",
  accentTextOnAccent: "#FFFFFF",
  secondaryBtnBg: "#F1F5F9",
  secondaryBtnText: "#0F172A",
  secondaryBtnBorder: "#E2E8F0",
  bannerBg: "#1D4ED8",
  bannerText: "#FFFFFF",
  bannerMutedText: "#DBEAFE",
  headingFont: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
  bodyFont: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
  monoFont: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
  headingTracking: "-0.025em",
  headingWeight: 800,
  eyebrowTransform: "uppercase",
  eyebrowTracking: "0.12em",
  radiusPx: "16px",
  buttonRadiusPx: "12px",
  sectionPaddingClass: "py-6 sm:py-9",
  sectionDivider: "none",
  heroKickerStyle: "subtle-glass",
  collectionFrameClass: "rounded-2xl border border-slate-200 bg-slate-100",
  swatches: ["#FFFFFF", "#0F172A", "#1D4ED8"]
};
var ORIGINAL_WEB_PAGE_DESIGN_STYLES = [
  {
    id: "modern_minimal",
    group: "original",
    layoutArchetype: "centered_minimal",
    name: "Modern Minimal",
    tagline: "Clean whitespace, centered typography & inset 16:9 canvas",
    category: "Minimalist",
    heroArrangement: "Centered Heading Above Inset Media",
    sectionComposition: "Narrow centered editorial column with wide breathing margins",
    previewSummary: "Places centered headline and actions above a framed 16:9 gallery visual, followed by serene single-column typography.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.minimal,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.luxury,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.fashion,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#FFFFFF",
    altSurfaceBg: "#FAFAFA",
    cardSurfaceBg: "#F4F4F5",
    borderColor: "#E4E4E7",
    inkColor: "#18181B",
    mutedInkColor: "#52525B",
    accentColor: "#18181B",
    accentInkColor: "#18181B",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#FFFFFF",
    secondaryBtnText: "#18181B",
    secondaryBtnBorder: "#D4D4D8",
    bannerBg: "#18181B",
    bannerText: "#FAFAFA",
    bannerMutedText: "#D4D4D8",
    headingFont: "'Outfit', 'Plus Jakarta Sans', sans-serif",
    bodyFont: "'DM Sans', 'Plus Jakarta Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.03em",
    headingWeight: 600,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.16em",
    radiusPx: "6px",
    buttonRadiusPx: "6px",
    sectionPaddingClass: "py-12 sm:py-16",
    sectionDivider: "hairline",
    heroKickerStyle: "hairline-box",
    collectionFrameClass: "rounded-md border border-zinc-200 bg-zinc-50",
    swatches: ["#FFFFFF", "#18181B", "#71717A"]
  },
  {
    id: "premium_luxury",
    group: "original",
    layoutArchetype: "obsidian_atelier_split",
    name: "Premium Luxury",
    tagline: "Obsidian & travertine contrast, 5/7 split atelier stage",
    category: "Luxury Atelier",
    heroArrangement: "Asymmetric 5/7 Obsidian Split Hero",
    sectionComposition: "Alternating obsidian/ivory couture bands with 2-column prose splits",
    previewSummary: "Pairs a dark obsidian editorial panel on the left with full-height photography on the right and contrasting couture bands below.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.luxury,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.minimal,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.fashion,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#FAF7F2",
    altSurfaceBg: "#161310",
    cardSurfaceBg: "#EFE7DA",
    borderColor: "#D6C9B3",
    inkColor: "#1C1917",
    mutedInkColor: "#57534E",
    accentColor: "#8C6226",
    accentInkColor: "#7C531B",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#FAF7F2",
    secondaryBtnText: "#1C1917",
    secondaryBtnBorder: "#C7B89E",
    bannerBg: "#161310",
    bannerText: "#FAF7F2",
    bannerMutedText: "#E7DEC8",
    headingFont: "'Playfair Display', Georgia, 'Times New Roman', serif",
    bodyFont: "'Plus Jakarta Sans', -apple-system, sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.015em",
    headingWeight: 700,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.2em",
    radiusPx: "4px",
    buttonRadiusPx: "4px",
    sectionPaddingClass: "py-10 sm:py-16",
    sectionDivider: "editorial-rule",
    heroKickerStyle: "editorial-line",
    collectionFrameClass: "rounded border border-[#DDD2BF] bg-[#F5EFE5]",
    swatches: ["#FAF7F2", "#161310", "#8C6226"]
  },
  {
    id: "editorial_magazine",
    group: "original",
    layoutArchetype: "editorial_broadsheet",
    name: "Editorial Magazine",
    tagline: "Broadsheet masthead, margin gutter & 2-column typography",
    category: "Editorial",
    heroArrangement: "Top Masthead + 4/8 Asymmetric Spread",
    sectionComposition: "Left margin headline rail paired with multi-column broadsheet copy",
    previewSummary: "Full newspaper-grade masthead leading into an asymmetric 4/8 cover spread and two-column editorial margin layout.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.fashion,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.minimal,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.fashion,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#FBF9F5",
    altSurfaceBg: "#F4EFE6",
    cardSurfaceBg: "#EDE7DC",
    borderColor: "#D6CFC2",
    inkColor: "#111827",
    mutedInkColor: "#4B5563",
    accentColor: "#991B1B",
    accentInkColor: "#991B1B",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#FBF9F5",
    secondaryBtnText: "#111827",
    secondaryBtnBorder: "#9CA3AF",
    bannerBg: "#111827",
    bannerText: "#FBF9F5",
    bannerMutedText: "#E5E7EB",
    headingFont: "'Fraunces', Georgia, serif",
    bodyFont: "'Lora', Georgia, serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.02em",
    headingWeight: 700,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.16em",
    radiusPx: "0px",
    buttonRadiusPx: "2px",
    sectionPaddingClass: "py-8 sm:py-12",
    sectionDivider: "editorial-rule",
    heroKickerStyle: "editorial-line",
    collectionFrameClass: "rounded-none border border-[#D6CFC2] bg-[#F4EFE6]",
    swatches: ["#FBF9F5", "#111827", "#991B1B"]
  },
  {
    id: "modern_technology",
    group: "original",
    layoutArchetype: "tech_command_bento",
    name: "Modern Technology",
    tagline: "Dark command hero, layered bezel & asymmetric Bento grid",
    category: "Tech & Hardware",
    heroArrangement: "Wide Dark Horizon + Layered Viewport Bezel",
    sectionComposition: "Numbered technical modules & paired 7/5 Bento hardware grids",
    previewSummary: "Obsidian engineering canvas pairing a layered hero preview frame with monospace section indexing and modular Bento rows.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.tech,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.minimal,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.tech,
    isDark: true,
    isCustomThemed: true,
    canvasBg: "#090D16",
    altSurfaceBg: "#111827",
    cardSurfaceBg: "#0F172A",
    borderColor: "#1E293B",
    inkColor: "#F8FAFC",
    mutedInkColor: "#94A3B8",
    accentColor: "#0284C7",
    accentInkColor: "#38BDF8",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#111827",
    secondaryBtnText: "#E2E8F0",
    secondaryBtnBorder: "#334155",
    bannerBg: "#0F172A",
    bannerText: "#F8FAFC",
    bannerMutedText: "#CBD5E1",
    headingFont: "'Outfit', 'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Manrope', 'Plus Jakarta Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.03em",
    headingWeight: 700,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.14em",
    radiusPx: "10px",
    buttonRadiusPx: "8px",
    sectionPaddingClass: "py-7 sm:py-11",
    sectionDivider: "hairline",
    heroKickerStyle: "mono-tag",
    collectionFrameClass: "rounded-xl border border-slate-800 bg-slate-900",
    swatches: ["#090D16", "#0284C7", "#F8FAFC"]
  },
  {
    id: "bold_creative",
    group: "original",
    layoutArchetype: "brutalist_offset",
    name: "Bold Creative",
    tagline: "Oversized display poster, offset frames & staggered flow",
    category: "Studio & Drop",
    heroArrangement: "Full-Width Poster Type + Offset Graphic Frame",
    sectionComposition: "Alternating left/right staggered offsets & high-contrast ink bands",
    previewSummary: "Stacks oversized display typography above a hard-framed visual block, then zig-zags staggered creative bands down the page.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.tech,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.fashion,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.fashion,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#FAFAFA",
    altSurfaceBg: "#F4F4F5",
    cardSurfaceBg: "#FFFFFF",
    borderColor: "#18181B",
    inkColor: "#09090B",
    mutedInkColor: "#3F3F46",
    accentColor: "#C2410C",
    accentInkColor: "#C2410C",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#FFFFFF",
    secondaryBtnText: "#09090B",
    secondaryBtnBorder: "#09090B",
    bannerBg: "#09090B",
    bannerText: "#FAFAFA",
    bannerMutedText: "#D4D4D8",
    headingFont: "'Bricolage Grotesque', 'Outfit', sans-serif",
    bodyFont: "'DM Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.035em",
    headingWeight: 800,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.14em",
    radiusPx: "2px",
    buttonRadiusPx: "4px",
    sectionPaddingClass: "py-8 sm:py-12",
    sectionDivider: "hairline",
    heroKickerStyle: "hairline-box",
    collectionFrameClass: "rounded-sm border border-zinc-900 bg-white",
    swatches: ["#FAFAFA", "#09090B", "#C2410C"]
  },
  {
    id: "clean_business",
    group: "original",
    layoutArchetype: "corporate_split",
    name: "Clean Business",
    tagline: "Balanced 50/50 executive hero & structured 2-column grid",
    category: "Corporate Retail",
    heroArrangement: "Balanced 50/50 Left-Copy / Right-Media Split",
    sectionComposition: "Structured executive grid with symmetric two-column rows",
    previewSummary: "Frames a clean 50/50 corporate split hero with integrated action controls above balanced structured content columns.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.minimal,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.tech,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.minimal,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#FFFFFF",
    altSurfaceBg: "#F1F5F9",
    cardSurfaceBg: "#F8FAFC",
    borderColor: "#CBD5E1",
    inkColor: "#0F172A",
    mutedInkColor: "#475569",
    accentColor: "#1E40AF",
    accentInkColor: "#1E40AF",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#F8FAFC",
    secondaryBtnText: "#0F172A",
    secondaryBtnBorder: "#CBD5E1",
    bannerBg: "#0F172A",
    bannerText: "#FFFFFF",
    bannerMutedText: "#CBD5E1",
    headingFont: "'Manrope', 'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Plus Jakarta Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.025em",
    headingWeight: 800,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.12em",
    radiusPx: "12px",
    buttonRadiusPx: "10px",
    sectionPaddingClass: "py-8 sm:py-12",
    sectionDivider: "hairline",
    heroKickerStyle: "subtle-glass",
    collectionFrameClass: "rounded-xl border border-slate-200 bg-slate-50",
    swatches: ["#FFFFFF", "#0F172A", "#1E40AF"]
  },
  {
    id: "fashion_showcase",
    group: "original",
    layoutArchetype: "runway_lookbook",
    name: "Fashion Showcase",
    tagline: "Tall edge-to-edge runway cover & left-rail lookbook frames",
    category: "Fashion & Lookbook",
    heroArrangement: "Full-Bleed Tall Runway + Corner Anchors",
    sectionComposition: "Left 3-col lookbook annotation rail beside 9-col photography",
    previewSummary: "Towering full-width runway imagery anchored by corner editorial serif titles and asymmetric 3/9 lookbook spreads.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.fashion,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.luxury,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.fashion,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#F6F5F3",
    altSurfaceBg: "#ECEAE5",
    cardSurfaceBg: "#FFFFFF",
    borderColor: "#D6D3CD",
    inkColor: "#171717",
    mutedInkColor: "#525252",
    accentColor: "#171717",
    accentInkColor: "#171717",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#F6F5F3",
    secondaryBtnText: "#171717",
    secondaryBtnBorder: "#A3A3A3",
    bannerBg: "#171717",
    bannerText: "#F6F5F3",
    bannerMutedText: "#D4D4D4",
    headingFont: "'Cormorant Garamond', Georgia, serif",
    bodyFont: "'DM Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.01em",
    headingWeight: 700,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.22em",
    radiusPx: "0px",
    buttonRadiusPx: "0px",
    sectionPaddingClass: "py-10 sm:py-16",
    sectionDivider: "none",
    heroKickerStyle: "editorial-line",
    collectionFrameClass: "rounded-none border border-neutral-300 bg-white",
    swatches: ["#F6F5F3", "#171717", "#A3A3A3"]
  },
  {
    id: "product_showcase",
    group: "original",
    layoutArchetype: "product_spotlight",
    name: "Product Showcase",
    tagline: "Cinematic widescreen stage, theater motion reel & focal buy deck",
    category: "Cinematic Flagship",
    heroArrangement: "Widescreen Dark Stage Above Pedestal Deck",
    sectionComposition: "Cinematic video & widescreen showcase frames paired with feature specs",
    previewSummary: "Opens with a full-width dark theater showcase and bottom purchase dock, flowing into widescreen video chapters and studio plates.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.tech,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.minimal,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.luxury,
    isDark: true,
    isCustomThemed: true,
    canvasBg: "#0B0C14",
    altSurfaceBg: "#111322",
    cardSurfaceBg: "#141627",
    borderColor: "#312E81",
    inkColor: "#F8FAFC",
    mutedInkColor: "#CBD5E1",
    accentColor: "#4F46E5",
    accentInkColor: "#A5B4FC",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#1E2238",
    secondaryBtnText: "#F8FAFC",
    secondaryBtnBorder: "#4338CA",
    bannerBg: "#141627",
    bannerText: "#FFFFFF",
    bannerMutedText: "#C7D2FE",
    headingFont: "'Outfit', 'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Plus Jakarta Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.025em",
    headingWeight: 700,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.13em",
    radiusPx: "14px",
    buttonRadiusPx: "10px",
    sectionPaddingClass: "py-7 sm:py-11",
    sectionDivider: "hairline",
    heroKickerStyle: "hairline-box",
    collectionFrameClass: "rounded-2xl border border-indigo-500/30 bg-[#141627]",
    swatches: ["#0B0C14", "#141627", "#6366F1"]
  },
  {
    id: "modern_magazine",
    group: "original",
    layoutArchetype: "magazine_mosaic",
    name: "Modern Magazine",
    tagline: "3-tile mosaic cover hero & mixed-size editorial collage",
    category: "Lifestyle Journal",
    heroArrangement: "3-Tile Asymmetric Magazine Cover Mosaic",
    sectionComposition: "Mixed 8/4 & 5/7 collage grids with journal index headers",
    previewSummary: "Opens with a three-tile magazine cover mosaic and arranges photos, stories, and media into mixed-scale editorial grids.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.minimal,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.fashion,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.luxury,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#F9F8F6",
    altSurfaceBg: "#F1EFEA",
    cardSurfaceBg: "#FFFFFF",
    borderColor: "#E5E0D8",
    inkColor: "#1C1917",
    mutedInkColor: "#57534E",
    accentColor: "#B45309",
    accentInkColor: "#92400E",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#F9F8F6",
    secondaryBtnText: "#1C1917",
    secondaryBtnBorder: "#D6D3CD",
    bannerBg: "#292524",
    bannerText: "#FAFAF9",
    bannerMutedText: "#E7E5E4",
    headingFont: "'Fraunces', Georgia, serif",
    bodyFont: "'DM Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.02em",
    headingWeight: 600,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.15em",
    radiusPx: "8px",
    buttonRadiusPx: "8px",
    sectionPaddingClass: "py-8 sm:py-12",
    sectionDivider: "editorial-rule",
    heroKickerStyle: "editorial-line",
    collectionFrameClass: "rounded-lg border border-stone-200 bg-white",
    swatches: ["#F9F8F6", "#292524", "#B45309"]
  },
  {
    id: "elegant_brand",
    group: "original",
    layoutArchetype: "pearl_arch_atelier",
    name: "Elegant Brand Website",
    tagline: "Overlapping pearl signature nameplate & spacious 60/40 atelier",
    category: "Signature Brand",
    heroArrangement: "Framed Banner + Overlapping Signature Nameplate",
    sectionComposition: "Spacious alternating 60/40 atelier stories & centered statements",
    previewSummary: "Frames an architectural banner crowned below by a floating pearl nameplate, spacious margins, and deep-emerald actions.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.luxury,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.fashion,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.minimal,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#FDFCFB",
    altSurfaceBg: "#F3F5F4",
    cardSurfaceBg: "#FFFFFF",
    borderColor: "#DDE3E0",
    inkColor: "#1E293B",
    mutedInkColor: "#475569",
    accentColor: "#0F766E",
    accentInkColor: "#0F766E",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#FFFFFF",
    secondaryBtnText: "#1E293B",
    secondaryBtnBorder: "#CBD5E1",
    bannerBg: "#132A2E",
    bannerText: "#FDFCFB",
    bannerMutedText: "#CCFBF1",
    headingFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Manrope', 'Plus Jakarta Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.015em",
    headingWeight: 700,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.16em",
    radiusPx: "12px",
    buttonRadiusPx: "10px",
    sectionPaddingClass: "py-10 sm:py-16",
    sectionDivider: "hairline",
    heroKickerStyle: "subtle-glass",
    collectionFrameClass: "rounded-xl border border-slate-200 bg-white",
    swatches: ["#FDFCFB", "#132A2E", "#0F766E"]
  }
];
var PRO_WEB_PAGE_DESIGN_STYLES = [
  {
    id: "royal_atelier",
    group: "pro",
    layoutArchetype: "royal_crest_atelier",
    name: "Royal Atelier",
    tagline: "Arched jewel-box velvet stage, flanking pillars & gilded crest footer",
    category: "Pro \xB7 Royal Couture",
    heroArrangement: "Centered Crest Header + Arched Velvet Stage Hero",
    sectionComposition: "Stepped burgundy-velvet & warm alabaster atelier chapters",
    previewSummary: "Frames photography inside a tall arched atelier centerpiece flanked by vertical typography pillars and champagne gold framing.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.luxury,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.fashion,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.minimal,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#FAF6F0",
    altSurfaceBg: "#1D0F14",
    cardSurfaceBg: "#F3EAE0",
    borderColor: "#D4B896",
    inkColor: "#231419",
    mutedInkColor: "#665056",
    accentColor: "#9A6B27",
    accentInkColor: "#8B5E1A",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#FAF6F0",
    secondaryBtnText: "#231419",
    secondaryBtnBorder: "#C7A97F",
    bannerBg: "#1D0F14",
    bannerText: "#FAF6F0",
    bannerMutedText: "#E8D8C3",
    headingFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Plus Jakarta Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.01em",
    headingWeight: 700,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.24em",
    radiusPx: "8px",
    buttonRadiusPx: "6px",
    sectionPaddingClass: "py-12 sm:py-16",
    sectionDivider: "editorial-rule",
    heroKickerStyle: "editorial-line",
    collectionFrameClass: "rounded-lg border border-[#D4B896] bg-[#F3EAE0]",
    swatches: ["#FAF6F0", "#1D0F14", "#C8A252"]
  },
  {
    id: "vogue_studio",
    group: "pro",
    layoutArchetype: "vogue_runway_spread",
    name: "Vogue Studio",
    tagline: "3/6/3 asymmetric runway triptych, high-fashion index & crimson accents",
    category: "Pro \xB7 High Fashion",
    heroArrangement: "3/6/3 Runway Triptych Cover Spread",
    sectionComposition: "Diagonal folio bands pairing narrow lookbook sidebars with wide spreads",
    previewSummary: "Delivers an international runway masthead with a centered portrait triptych, side collection notes, and crisp monochrome-crimson contrast.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.fashion,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.luxury,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.fashion,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#FFFFFF",
    altSurfaceBg: "#F5F4F2",
    cardSurfaceBg: "#F9F8F6",
    borderColor: "#D4D4D4",
    inkColor: "#0A0A0A",
    mutedInkColor: "#525252",
    accentColor: "#BE123C",
    accentInkColor: "#BE123C",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#FFFFFF",
    secondaryBtnText: "#0A0A0A",
    secondaryBtnBorder: "#0A0A0A",
    bannerBg: "#0A0A0A",
    bannerText: "#FFFFFF",
    bannerMutedText: "#E5E5E5",
    headingFont: "'Cormorant Garamond', Georgia, serif",
    bodyFont: "'DM Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.02em",
    headingWeight: 700,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.26em",
    radiusPx: "0px",
    buttonRadiusPx: "0px",
    sectionPaddingClass: "py-10 sm:py-16",
    sectionDivider: "hairline",
    heroKickerStyle: "editorial-line",
    collectionFrameClass: "rounded-none border border-neutral-300 bg-[#F9F8F6]",
    swatches: ["#FFFFFF", "#0A0A0A", "#BE123C"]
  },
  {
    id: "cinema_pro",
    group: "pro",
    layoutArchetype: "cinema_widescreen_reel",
    name: "Cinema Pro",
    tagline: "21:9 anamorphic projection frame, dark auditorium & amber timeline rail",
    category: "Pro \xB7 Cinema & Video",
    heroArrangement: "Anamorphic 21:9 Projection Frame + Chapter Dock",
    sectionComposition: "Numbered cinema reel scenes with amber director notes",
    previewSummary: "Built around widescreen 21:9 film proportions, deep carbon screening rooms, amber projection accents, and chaptered video timelines.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.tech,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.luxury,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.fashion,
    isDark: true,
    isCustomThemed: true,
    canvasBg: "#070709",
    altSurfaceBg: "#101014",
    cardSurfaceBg: "#141419",
    borderColor: "#27272F",
    inkColor: "#F4F4F5",
    mutedInkColor: "#A1A1AA",
    accentColor: "#D97706",
    accentInkColor: "#FBBF24",
    accentTextOnAccent: "#09090B",
    secondaryBtnBg: "#141419",
    secondaryBtnText: "#F4F4F5",
    secondaryBtnBorder: "#3F3F46",
    bannerBg: "#141419",
    bannerText: "#FAFAFA",
    bannerMutedText: "#FDE68A",
    headingFont: "'Outfit', 'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Manrope', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.025em",
    headingWeight: 700,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.18em",
    radiusPx: "6px",
    buttonRadiusPx: "6px",
    sectionPaddingClass: "py-10 sm:py-14",
    sectionDivider: "hairline",
    heroKickerStyle: "mono-tag",
    collectionFrameClass: "rounded-md border border-zinc-800 bg-[#141419]",
    swatches: ["#070709", "#141419", "#F59E0B"]
  },
  {
    id: "editorial_pro",
    group: "pro",
    layoutArchetype: "editorial_swiss_monograph",
    name: "Editorial Pro",
    tagline: "Swiss twin-rule monograph, forest green ink & 3-column reading grid",
    category: "Pro \xB7 Monograph",
    heroArrangement: "Twin-Rule Swiss Monograph Split + Reading Index",
    sectionComposition: "Multi-column Swiss broadsheet prose paired with framed photography plates",
    previewSummary: "Pairs crisp Swiss editorial rules, warm archival stone paper, deep forest green ink, and disciplined 3/5/4 multi-column layouts.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.minimal,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.fashion,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.minimal,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#F4F2ED",
    altSurfaceBg: "#EAE6DD",
    cardSurfaceBg: "#FAF8F4",
    borderColor: "#C9C2B4",
    inkColor: "#14261C",
    mutedInkColor: "#48594F",
    accentColor: "#1B4332",
    accentInkColor: "#1B4332",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#FAF8F4",
    secondaryBtnText: "#14261C",
    secondaryBtnBorder: "#8E9992",
    bannerBg: "#14261C",
    bannerText: "#F4F2ED",
    bannerMutedText: "#D8E2DC",
    headingFont: "'Fraunces', Georgia, serif",
    bodyFont: "'Lora', Georgia, serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.02em",
    headingWeight: 700,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.16em",
    radiusPx: "2px",
    buttonRadiusPx: "2px",
    sectionPaddingClass: "py-9 sm:py-14",
    sectionDivider: "editorial-rule",
    heroKickerStyle: "editorial-line",
    collectionFrameClass: "rounded-sm border border-[#C9C2B4] bg-[#FAF8F4]",
    swatches: ["#F4F2ED", "#14261C", "#1B4332"]
  },
  {
    id: "tech_vision",
    group: "pro",
    layoutArchetype: "tech_vision_schematic",
    name: "Tech Vision",
    tagline: "Optical blueprint split hero, cyan-slate bezel & modular hardware grid",
    category: "Pro \xB7 Future Hardware",
    heroArrangement: "Floating Schematic Rail + Cyan Optical Viewport",
    sectionComposition: "High-precision architectural schematics with 4/8 optical inspection cards",
    previewSummary: "Showcases flagship hardware inside crisp cyan-accented optical schematic frames with clean modular grids and deep navy surfaces.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.tech,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.minimal,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.tech,
    isDark: true,
    isCustomThemed: true,
    canvasBg: "#050A14",
    altSurfaceBg: "#0B1324",
    cardSurfaceBg: "#0E172A",
    borderColor: "#1E293B",
    inkColor: "#E2E8F0",
    mutedInkColor: "#94A3B8",
    accentColor: "#06B6D4",
    accentInkColor: "#22D3EE",
    accentTextOnAccent: "#04121A",
    secondaryBtnBg: "#0E172A",
    secondaryBtnText: "#E2E8F0",
    secondaryBtnBorder: "#334155",
    bannerBg: "#0B1324",
    bannerText: "#F8FAFC",
    bannerMutedText: "#A5F3FC",
    headingFont: "'Manrope', 'Outfit', sans-serif",
    bodyFont: "'Plus Jakarta Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.03em",
    headingWeight: 700,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.15em",
    radiusPx: "12px",
    buttonRadiusPx: "8px",
    sectionPaddingClass: "py-8 sm:py-12",
    sectionDivider: "hairline",
    heroKickerStyle: "mono-tag",
    collectionFrameClass: "rounded-xl border border-cyan-500/30 bg-[#0E172A]",
    swatches: ["#050A14", "#0E172A", "#06B6D4"]
  },
  {
    id: "signature",
    group: "pro",
    layoutArchetype: "signature_monogram_salon",
    name: "Signature",
    tagline: "Monogram salon header, curved arch hero & warm espresso-champagne flow",
    category: "Pro \xB7 Personal Maison",
    heroArrangement: "Curved Arch Portrait Hero + Twin-Column Manifesto Card",
    sectionComposition: "Graceful arched photography, espresso hairline dividers & centered prose",
    previewSummary: "Centres a delicate brand monogram above curved arch photography, layered champagne manifesto cards, and warm salon proportions.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.luxury,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.minimal,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.fashion,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#FCFBF9",
    altSurfaceBg: "#F4EFEA",
    cardSurfaceBg: "#FFFFFF",
    borderColor: "#E5DDD5",
    inkColor: "#2C221E",
    mutedInkColor: "#6E5D55",
    accentColor: "#A67C52",
    accentInkColor: "#8B6239",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#FCFBF9",
    secondaryBtnText: "#2C221E",
    secondaryBtnBorder: "#D5C7BA",
    bannerBg: "#2C221E",
    bannerText: "#FCFBF9",
    bannerMutedText: "#EADFD5",
    headingFont: "'Cormorant Garamond', Georgia, serif",
    bodyFont: "'DM Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.015em",
    headingWeight: 700,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.2em",
    radiusPx: "16px",
    buttonRadiusPx: "10px",
    sectionPaddingClass: "py-12 sm:py-16",
    sectionDivider: "hairline",
    heroKickerStyle: "subtle-glass",
    collectionFrameClass: "rounded-2xl border border-[#E5DDD5] bg-white",
    swatches: ["#FCFBF9", "#2C221E", "#A67C52"]
  },
  {
    id: "creative_flow",
    group: "pro",
    layoutArchetype: "creative_flow_cascade",
    name: "Creative Flow",
    tagline: "Kinetic split-rail hero, cobalt studio ribbons & staggered cascade grid",
    category: "Pro \xB7 Design Studio",
    heroArrangement: "Diagonal Top Rail + Staggered Studio Cascade Hero",
    sectionComposition: "Dynamic alternating 5/7 & 7/5 staggered cards with studio cobalt accents",
    previewSummary: "Arranges storytelling into rhythmic staggered cascades, bold studio cobalt markers, and kinetic asymmetrical visual spreads.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.fashion,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.tech,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.minimal,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#F8F7F4",
    altSurfaceBg: "#ECEEF6",
    cardSurfaceBg: "#FFFFFF",
    borderColor: "#CBD5E1",
    inkColor: "#0F172A",
    mutedInkColor: "#475569",
    accentColor: "#1D4ED8",
    accentInkColor: "#1D4ED8",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#FFFFFF",
    secondaryBtnText: "#0F172A",
    secondaryBtnBorder: "#94A3B8",
    bannerBg: "#0F172A",
    bannerText: "#F8FAFC",
    bannerMutedText: "#BFDBFE",
    headingFont: "'Bricolage Grotesque', 'Outfit', sans-serif",
    bodyFont: "'Plus Jakarta Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.03em",
    headingWeight: 800,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.14em",
    radiusPx: "10px",
    buttonRadiusPx: "8px",
    sectionPaddingClass: "py-9 sm:py-14",
    sectionDivider: "hairline",
    heroKickerStyle: "hairline-box",
    collectionFrameClass: "rounded-xl border border-slate-300 bg-white",
    swatches: ["#F8F7F4", "#0F172A", "#1D4ED8"]
  },
  {
    id: "gallery_master",
    group: "pro",
    layoutArchetype: "gallery_master_exhibition",
    name: "Gallery Master",
    tagline: "Curated museum exhibition wall, artwork placards & pure gallery framing",
    category: "Pro \xB7 Exhibition",
    heroArrangement: "Museum Exhibition Wall + Curator Placard Split",
    sectionComposition: "Generous museum wall mats, catalog plate numbers & curated placard notes",
    previewSummary: "Transforms each showcase into a quiet museum exhibition with generous matte borders, curator wall placards, and archival lighting.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.minimal,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.luxury,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.fashion,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#F3F3F1",
    altSurfaceBg: "#FFFFFF",
    cardSurfaceBg: "#FFFFFF",
    borderColor: "#D4D4D0",
    inkColor: "#111111",
    mutedInkColor: "#575754",
    accentColor: "#111111",
    accentInkColor: "#111111",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#FFFFFF",
    secondaryBtnText: "#111111",
    secondaryBtnBorder: "#A8A8A3",
    bannerBg: "#111111",
    bannerText: "#FFFFFF",
    bannerMutedText: "#D4D4D0",
    headingFont: "'Outfit', 'DM Sans', sans-serif",
    bodyFont: "'DM Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.02em",
    headingWeight: 600,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.22em",
    radiusPx: "2px",
    buttonRadiusPx: "2px",
    sectionPaddingClass: "py-12 sm:py-18",
    sectionDivider: "hairline",
    heroKickerStyle: "editorial-line",
    collectionFrameClass: "rounded-sm border border-[#D4D4D0] bg-white",
    swatches: ["#F3F3F1", "#FFFFFF", "#111111"]
  },
  {
    id: "immersive_pro",
    group: "pro",
    layoutArchetype: "immersive_pro_parallax",
    name: "Immersive Pro",
    tagline: "Edge-to-edge full-screen backdrop, floating chapter cards & sky steel accents",
    category: "Pro \xB7 Spatial Experience",
    heroArrangement: "Full-Viewport Spatial Canvas + Floating Chapter Index",
    sectionComposition: "Edge-to-edge panoramic visual stages alternating with glass-slate panels",
    previewSummary: "Maximizes viewport scale with full-bleed edge-to-edge visual chapters, floating glass chapter plates, and luminous sky highlights.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.luxury,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.tech,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.fashion,
    isDark: true,
    isCustomThemed: true,
    canvasBg: "#090B10",
    altSurfaceBg: "#111520",
    cardSurfaceBg: "#131826",
    borderColor: "#232B3E",
    inkColor: "#F1F5F9",
    mutedInkColor: "#94A3B8",
    accentColor: "#38BDF8",
    accentInkColor: "#38BDF8",
    accentTextOnAccent: "#07131D",
    secondaryBtnBg: "#131826",
    secondaryBtnText: "#F1F5F9",
    secondaryBtnBorder: "#334155",
    bannerBg: "#111520",
    bannerText: "#FFFFFF",
    bannerMutedText: "#BAE6FD",
    headingFont: "'Outfit', 'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Plus Jakarta Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.03em",
    headingWeight: 700,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.18em",
    radiusPx: "14px",
    buttonRadiusPx: "10px",
    sectionPaddingClass: "py-10 sm:py-16",
    sectionDivider: "none",
    heroKickerStyle: "subtle-glass",
    collectionFrameClass: "rounded-2xl border border-slate-800 bg-[#131826]",
    swatches: ["#090B10", "#131826", "#38BDF8"]
  },
  {
    id: "prestige",
    group: "pro",
    layoutArchetype: "prestige_obsidian_pedestal",
    name: "Prestige",
    tagline: "Executive obsidian pedestal hero, satin gold rule & architectural grid",
    category: "Pro \xB7 Executive Suite",
    heroArrangement: "Executive Split Pedestal + Flanking Metadata Strip",
    sectionComposition: "Measured obsidian-and-alabaster architectural bands with satin gold rules",
    previewSummary: "Balances dark obsidian executive pedestals against crisp alabaster narrative panels, satin gold trim, and a 3-column architectural footer.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.tech,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.luxury,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.minimal,
    isDark: true,
    isCustomThemed: true,
    canvasBg: "#0D1117",
    altSurfaceBg: "#161B22",
    cardSurfaceBg: "#141920",
    borderColor: "#30363D",
    inkColor: "#F8FAFC",
    mutedInkColor: "#9CA3AF",
    accentColor: "#D4AF37",
    accentInkColor: "#E6C65C",
    accentTextOnAccent: "#0D1117",
    secondaryBtnBg: "#161B22",
    secondaryBtnText: "#F8FAFC",
    secondaryBtnBorder: "#4B5563",
    bannerBg: "#161B22",
    bannerText: "#F8FAFC",
    bannerMutedText: "#F3E5AB",
    headingFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Manrope', 'Plus Jakarta Sans', sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.015em",
    headingWeight: 700,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.2em",
    radiusPx: "6px",
    buttonRadiusPx: "6px",
    sectionPaddingClass: "py-10 sm:py-14",
    sectionDivider: "editorial-rule",
    heroKickerStyle: "editorial-line",
    collectionFrameClass: "rounded-md border border-[#30363D] bg-[#141920]",
    swatches: ["#0D1117", "#161B22", "#D4AF37"]
  },
  {
    id: "airborne_reveal",
    group: "pro",
    layoutArchetype: "airborne_floating_canvas",
    name: "Airborne Reveal",
    tagline: "Floating Aerial Depth & 3D Lift",
    category: "Spatial Editorial Motion",
    heroArrangement: "Buoyant Split Hero + Floating Media Planes",
    sectionComposition: "Elevated Aerial Galleries + Responsive Depth Parallax",
    previewSummary: "Photos and videos emerge smoothly from below as if floating upward through the air with subtle 3D elevation, layered shadows, and responsive depth.",
    sampleHeroImage: GALLERY_SAMPLE_ASSETS.minimal,
    sampleSecondaryImage: GALLERY_SAMPLE_ASSETS.tech,
    samplePortraitImage: GALLERY_SAMPLE_ASSETS.fashion,
    isDark: false,
    isCustomThemed: true,
    canvasBg: "#F4F7FB",
    altSurfaceBg: "#E9EFF8",
    cardSurfaceBg: "#FFFFFF",
    borderColor: "#D6E0EE",
    inkColor: "#0F172A",
    mutedInkColor: "#475569",
    accentColor: "#0284C7",
    accentInkColor: "#0369A1",
    accentTextOnAccent: "#FFFFFF",
    secondaryBtnBg: "#FFFFFF",
    secondaryBtnText: "#0F172A",
    secondaryBtnBorder: "#CBD5E1",
    bannerBg: "#0B172A",
    bannerText: "#F8FAFC",
    bannerMutedText: "#BAE6FD",
    headingFont: "'Plus Jakarta Sans', 'Inter', sans-serif",
    bodyFont: "'Plus Jakarta Sans', -apple-system, sans-serif",
    monoFont: "'JetBrains Mono', ui-monospace, monospace",
    headingTracking: "-0.03em",
    headingWeight: 800,
    eyebrowTransform: "uppercase",
    eyebrowTracking: "0.2em",
    radiusPx: "18px",
    buttonRadiusPx: "12px",
    sectionPaddingClass: "py-12 sm:py-16",
    sectionDivider: "none",
    heroKickerStyle: "subtle-glass",
    collectionFrameClass: "rounded-2xl border border-[#CBD5E1] bg-white shadow-sm",
    swatches: ["#F4F7FB", "#0B172A", "#0284C7"]
  }
];
var WEB_PAGE_DESIGN_STYLES = [
  ...ORIGINAL_WEB_PAGE_DESIGN_STYLES,
  ...PRO_WEB_PAGE_DESIGN_STYLES
];
var STYLE_MAP = new Map([
  [DEFAULT_WEB_DESIGN_THEME.id, DEFAULT_WEB_DESIGN_THEME],
  ...WEB_PAGE_DESIGN_STYLES.map((style) => [style.id, style])
]);
function sanitizeWebPageDesignStyleId(raw) {
  if (typeof raw !== "string") return "default";
  const trimmed = raw.trim();
  return STYLE_MAP.has(trimmed) ? trimmed : "default";
}
var UNIFIED_SAMPLE_SHOWCASE_MEDIA = {
  heroMain: GALLERY_SAMPLE_ASSETS.luxury,
  heroAlt: GALLERY_SAMPLE_ASSETS.minimal,
  detailTech: GALLERY_SAMPLE_ASSETS.tech,
  editorialPortrait: GALLERY_SAMPLE_ASSETS.fashion
};

// src/utils/webCarousel.ts
var MAX_COMPANY_BRAND_BANNER_PHOTOS = 5;
var MAX_FULL_IMAGE_SCREEN_ITEMS = 4;
var VALID_BANNER_HEIGHTS = /* @__PURE__ */ new Set(["compact", "medium", "tall", "hero"]);
var VALID_IMAGE_POSITIONS = /* @__PURE__ */ new Set([
  "center",
  "top",
  "bottom",
  "left",
  "right"
]);
var VALID_IMAGE_FITS = /* @__PURE__ */ new Set(["cover", "contain"]);
var VALID_TEXT_ALIGNS = /* @__PURE__ */ new Set(["left", "center", "right"]);
var VALID_TEXT_PLACEMENTS = /* @__PURE__ */ new Set(["top", "center", "bottom"]);
var VALID_CTA_ACTIONS = /* @__PURE__ */ new Set([
  "none",
  "scroll_to_sections",
  "open_catalog",
  "external_url",
  "whatsapp",
  "scroll_to_section"
]);
var VALID_SECTION_TYPES = /* @__PURE__ */ new Set([
  "image",
  "full_image_screen",
  "video",
  "image_text",
  "video_text",
  "heading_description",
  "promo_banner",
  "horizontal_carousel",
  "photo_gallery",
  "custom_content"
]);
var VALID_MINI_PLAYER_SIZES = /* @__PURE__ */ new Set(["compact", "medium", "large"]);
var VALID_VIDEO_ASPECT_MODES = /* @__PURE__ */ new Set(["compact", "standard", "immersive"]);
function sanitizeWebMediaUrl(rawUrl) {
  if (typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("blob:") || lower.startsWith("data:") || lower.startsWith("javascript:") || lower.startsWith("vbscript:") || lower.startsWith("file:")) {
    return "";
  }
  if (/^\/assets\/[a-zA-Z0-9._\-\/]+$/.test(trimmed) && !trimmed.includes("..")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "";
    }
    return parsed.toString();
  } catch {
    return "";
  }
}
function sanitizeWebLinkUrl(rawUrl) {
  if (typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:") || lower.startsWith("blob:") || lower.startsWith("file:")) {
    return "";
  }
  if (trimmed.startsWith("#") || trimmed.startsWith("/")) {
    return trimmed.slice(0, 500);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:") {
      return parsed.toString().slice(0, 1e3);
    }
    return "";
  } catch {
    return "";
  }
}
function sanitizeWebSocialUrl(rawUrl) {
  if (typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:") || lower.startsWith("blob:") || lower.startsWith("file:") || trimmed.startsWith("/") || trimmed.startsWith("#")) {
    return "";
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/|$)/.test(trimmed) ? `https://${trimmed}` : "";
  if (!candidate) return "";
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString().slice(0, 1e3);
    }
    return "";
  } catch {
    return "";
  }
}
function sanitizeWebPageSocialLinks(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  const facebook = sanitizeWebSocialUrl(input.facebook);
  const instagram = sanitizeWebSocialUrl(input.instagram);
  const youtube = sanitizeWebSocialUrl(input.youtube);
  const tiktok = sanitizeWebSocialUrl(input.tiktok);
  return {
    ...facebook ? { facebook } : {},
    ...instagram ? { instagram } : {},
    ...youtube ? { youtube } : {},
    ...tiktok ? { tiktok } : {}
  };
}
function cleanText(raw, maxLen, fallback = "") {
  if (typeof raw !== "string") return fallback;
  return raw.trim().slice(0, maxLen);
}
function cleanColor(raw, fallback) {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) {
    return trimmed;
  }
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\)$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}
function sanitizeCompanyBrandBannerPhoto(raw, idx) {
  if (!raw || typeof raw !== "object") return null;
  const item = raw;
  const imageUrl = sanitizeWebMediaUrl(item.imageUrl);
  if (!imageUrl) return null;
  return {
    id: cleanText(item.id, 80, `cb_banner_${idx + 1}`),
    imageUrl,
    order: Number.isFinite(Number(item.order)) ? Number(item.order) : idx + 1,
    enabled: item.enabled !== false,
    alt: cleanText(item.alt, 140, ""),
    ...VALID_IMAGE_POSITIONS.has(item.objectPosition) ? { objectPosition: item.objectPosition } : {}
  };
}
function createDefaultBrandCover(overrides) {
  return {
    companyName: "KING FEATURED BRAND",
    heading: "Designed to Stand Out",
    subtitle: "Discover curated collections, motion stories, and special showcases inside KING SHOP.",
    imageUrl: "",
    bannerPhotos: [],
    ctaText: "Explore Story",
    ctaActionType: "scroll_to_sections",
    ctaDestination: "",
    bannerHeight: "medium",
    imagePosition: "center",
    imageFit: "cover",
    textAlign: "left",
    textPlacement: "bottom",
    showCompanyName: true,
    showHeading: true,
    showSubtitle: true,
    overlayColor: "#0F172A",
    overlayOpacity: 0.45,
    backgroundColor: "#0F172A",
    textColor: "#FFFFFF",
    ...overrides
  };
}
function sanitizeBrandCover(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  const defaults = createDefaultBrandCover();
  const opacity = Number(input.overlayOpacity);
  const rawBannerPhotos = Array.isArray(input.bannerPhotos) ? input.bannerPhotos : [];
  const bannerPhotos = rawBannerPhotos.map((item, idx) => sanitizeCompanyBrandBannerPhoto(item, idx)).filter((item) => item !== null).sort((a, b) => a.order - b.order).slice(0, MAX_COMPANY_BRAND_BANNER_PHOTOS).map((item, idx) => ({ ...item, order: idx + 1 }));
  return {
    companyName: cleanText(input.companyName, 80, defaults.companyName),
    heading: cleanText(input.heading, 140, defaults.heading),
    subtitle: cleanText(input.subtitle, 280, defaults.subtitle),
    imageUrl: sanitizeWebMediaUrl(input.imageUrl),
    bannerPhotos,
    ctaText: cleanText(input.ctaText, 48, ""),
    ctaActionType: VALID_CTA_ACTIONS.has(input.ctaActionType) ? input.ctaActionType : defaults.ctaActionType,
    ctaDestination: sanitizeWebLinkUrl(input.ctaDestination),
    bannerHeight: VALID_BANNER_HEIGHTS.has(input.bannerHeight) ? input.bannerHeight : defaults.bannerHeight,
    imagePosition: VALID_IMAGE_POSITIONS.has(input.imagePosition) ? input.imagePosition : defaults.imagePosition,
    imageFit: VALID_IMAGE_FITS.has(input.imageFit) ? input.imageFit : defaults.imageFit,
    textAlign: VALID_TEXT_ALIGNS.has(input.textAlign) ? input.textAlign : defaults.textAlign,
    textPlacement: VALID_TEXT_PLACEMENTS.has(input.textPlacement) ? input.textPlacement : defaults.textPlacement,
    showCompanyName: input.showCompanyName !== false,
    showHeading: input.showHeading !== false,
    showSubtitle: input.showSubtitle !== false,
    overlayColor: cleanColor(input.overlayColor, defaults.overlayColor),
    overlayOpacity: Number.isFinite(opacity) ? Math.min(0.9, Math.max(0, opacity)) : defaults.overlayOpacity,
    backgroundColor: cleanColor(input.backgroundColor, defaults.backgroundColor),
    textColor: cleanColor(input.textColor, defaults.textColor)
  };
}
function sanitizeGalleryPhotoItem(raw, idx) {
  if (!raw || typeof raw !== "object") return null;
  const item = raw;
  const url = sanitizeWebMediaUrl(item.url);
  if (!url) return null;
  return {
    id: cleanText(item.id, 80, `gal_${idx + 1}`),
    url,
    title: cleanText(item.title, 100, ""),
    description: cleanText(item.description, 260, "")
  };
}
function sanitizeHorizontalCardItem(raw, idx) {
  if (!raw || typeof raw !== "object") return null;
  const item = raw;
  const imageUrl = sanitizeWebMediaUrl(item.imageUrl);
  const title = cleanText(item.title, 100, "");
  if (!title && !imageUrl) return null;
  return {
    id: cleanText(item.id, 80, `hcard_${idx + 1}`),
    title: title || `Highlight ${idx + 1}`,
    subtitle: cleanText(item.subtitle, 180, ""),
    badge: cleanText(item.badge, 36, ""),
    imageUrl,
    ctaText: cleanText(item.ctaText, 40, ""),
    ctaUrl: sanitizeWebLinkUrl(item.ctaUrl)
  };
}
function sanitizePageSection(raw, idx) {
  if (!raw || typeof raw !== "object") return null;
  const input = raw;
  const type = input.type;
  if (!VALID_SECTION_TYPES.has(type)) return null;
  const base = {
    id: cleanText(input.id, 80, `sec_${idx + 1}`),
    order: idx + 1,
    isVisible: input.isVisible !== false,
    isPublished: input.isPublished !== false,
    backgroundColor: cleanColor(input.backgroundColor, type === "promo_banner" ? "#1D4ED8" : "#FFFFFF"),
    textColor: cleanColor(input.textColor, type === "promo_banner" ? "#FFFFFF" : "#0F172A")
  };
  switch (type) {
    case "image":
      return {
        ...base,
        type: "image",
        imageUrl: sanitizeWebMediaUrl(input.imageUrl),
        caption: cleanText(input.caption, 280, ""),
        alt: cleanText(input.alt, 140, ""),
        aspectRatio: input.aspectRatio === "square" || input.aspectRatio === "portrait" || input.aspectRatio === "auto" ? input.aspectRatio : "wide",
        fullWidth: Boolean(input.fullWidth)
      };
    case "full_image_screen":
      return {
        ...base,
        type: "full_image_screen",
        imageUrl: sanitizeWebMediaUrl(input.imageUrl),
        alt: cleanText(input.alt, 140, ""),
        objectFit: input.objectFit === "contain" ? "contain" : "cover",
        objectPosition: VALID_IMAGE_POSITIONS.has(input.objectPosition) ? input.objectPosition : "center"
      };
    case "video":
      return {
        ...base,
        type: "video",
        videoUrl: sanitizeWebMediaUrl(input.videoUrl),
        posterUrl: sanitizeWebMediaUrl(input.posterUrl),
        title: cleanText(input.title, 120, ""),
        caption: cleanText(input.caption, 280, ""),
        autoplayMuted: input.autoplayMuted !== false,
        aspectMode: VALID_VIDEO_ASPECT_MODES.has(input.aspectMode) ? input.aspectMode : "standard"
      };
    case "image_text":
      return {
        ...base,
        type: "image_text",
        heading: cleanText(input.heading, 140, ""),
        body: cleanText(input.body, 1500, ""),
        imageUrl: sanitizeWebMediaUrl(input.imageUrl),
        layout: input.layout === "image_right" ? "image_right" : "image_left",
        ctaText: cleanText(input.ctaText, 48, ""),
        ctaUrl: sanitizeWebLinkUrl(input.ctaUrl)
      };
    case "video_text":
      return {
        ...base,
        type: "video_text",
        heading: cleanText(input.heading, 140, ""),
        body: cleanText(input.body, 1500, ""),
        videoUrl: sanitizeWebMediaUrl(input.videoUrl),
        posterUrl: sanitizeWebMediaUrl(input.posterUrl),
        layout: input.layout === "video_right" ? "video_right" : "video_left",
        autoplayMuted: input.autoplayMuted !== false,
        aspectMode: VALID_VIDEO_ASPECT_MODES.has(input.aspectMode) ? input.aspectMode : "standard"
      };
    case "heading_description":
      return {
        ...base,
        type: "heading_description",
        eyebrow: cleanText(input.eyebrow, 60, ""),
        heading: cleanText(input.heading, 160, ""),
        description: cleanText(input.description, 1500, ""),
        align: VALID_TEXT_ALIGNS.has(input.align) ? input.align : "center"
      };
    case "promo_banner":
      return {
        ...base,
        type: "promo_banner",
        eyebrow: cleanText(input.eyebrow, 60, ""),
        heading: cleanText(input.heading, 140, ""),
        body: cleanText(input.body, 400, ""),
        imageUrl: sanitizeWebMediaUrl(input.imageUrl),
        ctaText: cleanText(input.ctaText, 48, ""),
        ctaActionType: input.ctaActionType === "open_catalog" || input.ctaActionType === "external_url" || input.ctaActionType === "whatsapp" ? input.ctaActionType : "none",
        ctaDestination: sanitizeWebLinkUrl(input.ctaDestination),
        accentColor: cleanColor(input.accentColor, "#FACC15")
      };
    case "horizontal_carousel":
      return {
        ...base,
        type: "horizontal_carousel",
        title: cleanText(input.title, 120, ""),
        subtitle: cleanText(input.subtitle, 200, ""),
        items: (Array.isArray(input.items) ? input.items : []).map((item, i) => sanitizeHorizontalCardItem(item, i)).filter((item) => item !== null).slice(0, 20)
      };
    case "photo_gallery":
      return {
        ...base,
        type: "photo_gallery",
        title: cleanText(input.title, 120, ""),
        description: cleanText(input.description, 300, ""),
        images: (Array.isArray(input.images) ? input.images : []).map((img, i) => sanitizeGalleryPhotoItem(img, i)).filter((img) => img !== null).slice(0, 24)
      };
    case "custom_content":
      return {
        ...base,
        type: "custom_content",
        eyebrow: cleanText(input.eyebrow, 60, ""),
        heading: cleanText(input.heading, 140, ""),
        body: cleanText(input.body, 2e3, ""),
        backgroundImageUrl: sanitizeWebMediaUrl(input.backgroundImageUrl),
        accentColor: cleanColor(input.accentColor, "#1D4ED8"),
        padding: input.padding === "compact" || input.padding === "spacious" ? input.padding : "comfortable",
        ctaText: cleanText(input.ctaText, 48, ""),
        ctaUrl: sanitizeWebLinkUrl(input.ctaUrl)
      };
  }
}
function sanitizeMiniPlayerConfig(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  return {
    enabled: input.enabled !== false,
    defaultSize: VALID_MINI_PLAYER_SIZES.has(input.defaultSize) ? input.defaultSize : "medium",
    autoplayMutedWhenVisible: input.autoplayMutedWhenVisible !== false
  };
}
function sanitizePageMiniGalleryConfig(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  const images = (Array.isArray(input.images) ? input.images : []).map((img, i) => sanitizeGalleryPhotoItem(img, i)).filter((img) => img !== null).slice(0, 24);
  return {
    enabled: input.enabled !== false && images.length > 0,
    title: cleanText(input.title, 120, "Quick Look Mini Gallery"),
    description: cleanText(input.description, 260, "Tap any thumbnail to switch preview or save."),
    images
  };
}
function sanitizeWebCarouselPage(raw, idx = 0) {
  if (!raw || typeof raw !== "object") return null;
  const input = raw;
  const id = cleanText(input.id, 80, "");
  if (!id) return null;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const title = cleanText(input.title, 120, `Web Page ${idx + 1}`);
  const sectionsRaw = Array.isArray(input.sections) ? input.sections : [];
  const sortedRaw = [...sectionsRaw].sort(
    (a, b) => Number(a?.order || 0) - Number(b?.order || 0)
  );
  let fullImageScreenCount = 0;
  const sections = sortedRaw.map((sec, i) => sanitizePageSection(sec, i)).filter((sec) => {
    if (!sec) return false;
    if (sec.type === "full_image_screen") {
      fullImageScreenCount += 1;
      return fullImageScreenCount <= MAX_FULL_IMAGE_SCREEN_ITEMS;
    }
    return true;
  }).map((sec, i) => ({ ...sec, order: i + 1 })).slice(0, 40);
  const sanitizedSocial = sanitizeWebPageSocialLinks(input.socialLinks);
  const hasSocial = Object.keys(sanitizedSocial).length > 0;
  return {
    id,
    slug: cleanText(input.slug, 100, id.toLowerCase().replace(/[^a-z0-9-]+/g, "-")),
    title,
    linkedProductId: cleanText(input.linkedProductId, 120, ""),
    orderLink: cleanText(input.orderLink || input.orderUrl || input.buyNowUrl, 500, ""),
    brandName: cleanText(input.brandName, 80, ""),
    designStyle: sanitizeWebPageDesignStyleId(input.designStyle),
    ...input.previousDesignStyle ? { previousDesignStyle: sanitizeWebPageDesignStyleId(input.previousDesignStyle) } : {},
    ...input.animationStyle ? { animationStyle: sanitizeWebPageAnimationStyleId(input.animationStyle) } : {},
    brandCover: sanitizeBrandCover(input.brandCover),
    sections,
    miniPlayer: sanitizeMiniPlayerConfig(input.miniPlayer),
    miniGallery: sanitizePageMiniGalleryConfig(input.miniGallery),
    ...hasSocial ? { socialLinks: sanitizedSocial } : {},
    pageBackgroundColor: cleanColor(input.pageBackgroundColor, "#F8FAFC"),
    isPublished: input.isPublished !== false,
    createdAt: cleanText(input.createdAt, 64, nowIso),
    updatedAt: cleanText(input.updatedAt, 64, nowIso)
  };
}
function sanitizeWebPageAnimationStyleId(raw) {
  if (raw === "airborne_reveal") return "airborne_reveal";
  return "premium_scroll_reveal";
}
function sanitizeWebCarouselItem(raw, carouselId, idx) {
  if (!raw || typeof raw !== "object") return null;
  const input = raw;
  const id = cleanText(input.id, 80, "");
  if (!id) return null;
  return {
    id,
    carouselId,
    title: cleanText(input.title, 100, `Item ${idx + 1}`),
    subtitle: cleanText(input.subtitle, 160, ""),
    badgeText: cleanText(input.badgeText, 36, ""),
    thumbnailUrl: sanitizeWebMediaUrl(input.thumbnailUrl),
    order: Number.isFinite(Number(input.order)) ? Number(input.order) : idx + 1,
    isVisible: input.isVisible !== false,
    isPublished: input.isPublished !== false,
    pageId: cleanText(input.pageId, 80, "")
  };
}
function sanitizeWebCarousel(raw, idx = 0) {
  if (!raw || typeof raw !== "object") return null;
  const input = raw;
  const id = cleanText(input.id, 80, "");
  if (!id) return null;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const itemsRaw = Array.isArray(input.items) ? input.items : [];
  const items = itemsRaw.map((item, i) => sanitizeWebCarouselItem(item, id, i)).filter((item) => item !== null).sort((a, b) => a.order - b.order).map((item, i) => ({ ...item, order: i + 1 })).slice(0, 30);
  return {
    id,
    title: cleanText(input.title, 100, `Carousel ${idx + 1}`),
    subtitle: cleanText(input.subtitle, 200, ""),
    displayOrder: Number.isFinite(Number(input.displayOrder)) ? Number(input.displayOrder) : idx + 1,
    isVisible: input.isVisible !== false,
    isPublished: input.isPublished !== false,
    autoSlide: Boolean(input.autoSlide),
    items,
    createdAt: cleanText(input.createdAt, 64, nowIso),
    updatedAt: cleanText(input.updatedAt, 64, nowIso)
  };
}
function sanitizeWebCarouselSystemState(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  const pages = (Array.isArray(input.pages) ? input.pages : []).map((page, i) => sanitizeWebCarouselPage(page, i)).filter((page) => page !== null).slice(0, 80);
  const carousels = (Array.isArray(input.carousels) ? input.carousels : []).map((c, i) => sanitizeWebCarousel(c, i)).filter((c) => c !== null).sort((a, b) => a.displayOrder - b.displayOrder).map((c, i) => ({ ...c, displayOrder: i + 1 })).slice(0, 25);
  return {
    carousels,
    pages,
    updatedAt: cleanText(input.updatedAt, 64, (/* @__PURE__ */ new Date()).toISOString())
  };
}
function filterPublishedWebCarouselState(state) {
  const publishedPages = state.pages.filter((page) => page.isPublished).map((page) => ({
    ...page,
    brandCover: {
      ...page.brandCover,
      bannerPhotos: (page.brandCover.bannerPhotos || []).filter((photo) => photo.enabled !== false && Boolean(sanitizeWebMediaUrl(photo.imageUrl))).slice().sort((a, b) => a.order - b.order).slice(0, MAX_COMPANY_BRAND_BANNER_PHOTOS)
    },
    sections: page.sections.filter((section) => section.isVisible && section.isPublished).sort((a, b) => a.order - b.order)
  }));
  const publishedPageIds = new Set(publishedPages.map((p) => p.id));
  const visibleCarousels = state.carousels.filter((c) => c.isVisible && c.isPublished).sort((a, b) => a.displayOrder - b.displayOrder).map((carousel) => ({
    ...carousel,
    items: carousel.items.filter((item) => item.isVisible && item.isPublished && publishedPageIds.has(item.pageId)).sort((a, b) => a.order - b.order)
  })).filter((carousel) => carousel.items.length > 0);
  const referencedPageIds = /* @__PURE__ */ new Set();
  for (const carousel of visibleCarousels) {
    for (const item of carousel.items) {
      referencedPageIds.add(item.pageId);
    }
  }
  return {
    carousels: visibleCarousels,
    pages: publishedPages.filter((page) => referencedPageIds.has(page.id)),
    updatedAt: state.updatedAt
  };
}
function createDefaultWebCarouselSystemState() {
  const now = "2026-06-01T12:00:00.000Z";
  const pages = [
    {
      id: "page_flagship_editorial",
      slug: "aura-flagship-collection",
      title: "Aura Tech & Audio Studio",
      pageBackgroundColor: "#F8FAFC",
      isPublished: true,
      createdAt: now,
      updatedAt: now,
      brandCover: {
        companyName: "AURA STUDIO BY KING SHOP",
        heading: "Precision Sound & Everyday Tech",
        subtitle: "Explore studio-grade headphones, clean minimalism, and real motion previews built directly into KING SHOP.",
        imageUrl: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1600&q=85",
        ctaText: "Explore Collection",
        ctaActionType: "scroll_to_sections",
        ctaDestination: "",
        bannerHeight: "tall",
        imagePosition: "center",
        imageFit: "cover",
        textAlign: "left",
        textPlacement: "bottom",
        showCompanyName: true,
        showHeading: true,
        showSubtitle: true,
        overlayColor: "#0F172A",
        overlayOpacity: 0.52,
        backgroundColor: "#0F172A",
        textColor: "#FFFFFF"
      },
      miniPlayer: {
        enabled: true,
        defaultSize: "medium",
        autoplayMutedWhenVisible: true
      },
      miniGallery: {
        enabled: true,
        title: "Studio Lookbook Gallery",
        description: "Tap any thumbnail below to switch the main studio photo or save the high-res image.",
        images: [
          {
            id: "mg_aura_1",
            url: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1200&q=85",
            title: "Acoustic Gold Edition",
            description: "Brushed aluminum acoustic chambers engineered for clean spatial sound."
          },
          {
            id: "mg_aura_2",
            url: "https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=1200&q=85",
            title: "Studio Matte Black",
            description: "Memory-foam ear cushions built for all-day focus and travel comfort."
          },
          {
            id: "mg_aura_3",
            url: "https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=1200&q=85",
            title: "Wireless Carry Setup",
            description: "48-hour rapid USB-C endurance paired with multi-device low-latency pairing."
          }
        ]
      },
      sections: [
        {
          id: "sec_aura_intro",
          type: "heading_description",
          order: 1,
          isVisible: true,
          isPublished: true,
          backgroundColor: "#FFFFFF",
          textColor: "#0F172A",
          eyebrow: "DESIGN PHILOSOPHY",
          heading: "Engineered for Clarity Across Every Setting",
          description: "From bustling commutes to late-night deep work, every piece in this curated showcase pairs tactile durability with clean wireless performance.",
          align: "center"
        },
        {
          id: "sec_aura_video",
          type: "video",
          order: 2,
          isVisible: true,
          isPublished: true,
          backgroundColor: "#FFFFFF",
          textColor: "#0F172A",
          videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-woman-using-a-smartphone-in-a-neon-lit-room-41584-large.mp4",
          posterUrl: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1200&q=80",
          title: "Inside the Studio Film",
          caption: "Scroll past while playing to continue watching in the draggable floating mini-player.",
          autoplayMuted: true,
          aspectMode: "standard"
        },
        {
          id: "sec_aura_split",
          type: "image_text",
          order: 3,
          isVisible: true,
          isPublished: true,
          backgroundColor: "#F1F5F9",
          textColor: "#0F172A",
          heading: "Adaptive Noise Control Meets Effortless Comfort",
          body: "Dual-microphone beamforming isolates your voice during calls while active acoustic sealing lowers ambient city noise up to 42dB\u2014delivered fast across Pakistan via KING SHOP Cash on Delivery.",
          imageUrl: "https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=1200&q=85",
          layout: "image_left",
          ctaText: "Shop Audio in KING SHOP",
          ctaUrl: ""
        },
        {
          id: "sec_aura_highlights",
          type: "horizontal_carousel",
          order: 4,
          isVisible: true,
          isPublished: true,
          backgroundColor: "#FFFFFF",
          textColor: "#0F172A",
          title: "Featured Editions",
          subtitle: "Swipe through flagship finishes & kits",
          items: [
            {
              id: "hc_1",
              title: "Studio Monitor Pro",
              subtitle: "Lossless wired + Bluetooth 5.4 wireless",
              badge: "Flagship",
              imageUrl: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80",
              ctaText: "",
              ctaUrl: ""
            },
            {
              id: "hc_2",
              title: "Everyday Travel Case",
              subtitle: "Crushproof shell with woven cable pocket",
              badge: "Accessory",
              imageUrl: "https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=900&q=80",
              ctaText: "",
              ctaUrl: ""
            },
            {
              id: "hc_3",
              title: "Minimalist Desk Dock",
              subtitle: "Weighted aluminum stand for headsets",
              badge: "New Drop",
              imageUrl: "https://images.unsplash.com/photo-1524678606370-a47ad25cb82a?auto=format&fit=crop&w=900&q=80",
              ctaText: "",
              ctaUrl: ""
            }
          ]
        },
        {
          id: "sec_aura_promo",
          type: "promo_banner",
          order: 5,
          isVisible: true,
          isPublished: true,
          backgroundColor: "#1D4ED8",
          textColor: "#FFFFFF",
          eyebrow: "OFFICIAL KING SHOP GUARANTEE",
          heading: "Cash on Delivery & Verified Warranty Across Pakistan",
          body: "Return smoothly to the KING SHOP storefront anytime to add accessories, smartphones, or gadgets directly to your cart.",
          imageUrl: "",
          ctaText: "Return to Storefront",
          ctaActionType: "open_catalog",
          ctaDestination: "",
          accentColor: "#FACC15"
        }
      ]
    },
    {
      id: "page_smart_workspace",
      slug: "modern-workspace-essentials",
      title: "Modern Workspace Drop",
      pageBackgroundColor: "#F8FAFC",
      isPublished: true,
      createdAt: now,
      updatedAt: now,
      brandCover: {
        companyName: "KING WORKSPACE SERIES",
        heading: "Clean Desk. Clear Mind.",
        subtitle: "Precision keyboards, high-wattage GaN chargers, and minimalist desk setups curated for creators.",
        imageUrl: "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=1600&q=85",
        ctaText: "View Setup Guide",
        ctaActionType: "scroll_to_sections",
        ctaDestination: "",
        bannerHeight: "medium",
        imagePosition: "center",
        imageFit: "cover",
        textAlign: "left",
        textPlacement: "bottom",
        showCompanyName: true,
        showHeading: true,
        showSubtitle: true,
        overlayColor: "#0F172A",
        overlayOpacity: 0.48,
        backgroundColor: "#0F172A",
        textColor: "#FFFFFF"
      },
      miniPlayer: {
        enabled: true,
        defaultSize: "medium",
        autoplayMutedWhenVisible: true
      },
      miniGallery: {
        enabled: true,
        title: "Workspace Lookbook",
        description: "Inspect close-up details by selecting a thumbnail below.",
        images: [
          {
            id: "mg_ws_1",
            url: "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=1200&q=85",
            title: "Full Desk Perspective",
            description: "Balanced warm-cool workspace layout with zero cable clutter."
          },
          {
            id: "mg_ws_2",
            url: "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=1200&q=85",
            title: "Creator Monitor Clarity",
            description: "Crisp display calibration and compact keyboard footprint."
          }
        ]
      },
      sections: [
        {
          id: "sec_ws_video_text",
          type: "video_text",
          order: 1,
          isVisible: true,
          isPublished: true,
          backgroundColor: "#FFFFFF",
          textColor: "#0F172A",
          heading: "Built for Everyday Productivity",
          body: "Every charger, hub, and peripheral in the Workspace Drop is tested for reliable thermal performance and fast charging across phones, tablets, and laptops.",
          videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-close-up-of-hands-typing-on-a-smartphone-42998-large.mp4",
          posterUrl: "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=1200&q=80",
          layout: "video_left",
          autoplayMuted: true,
          aspectMode: "standard"
        },
        {
          id: "sec_ws_custom",
          type: "custom_content",
          order: 2,
          isVisible: true,
          isPublished: true,
          backgroundColor: "#EFF6FF",
          textColor: "#0F172A",
          eyebrow: "CURATED BY KING SHOP",
          heading: "Flexible Power & Connectivity",
          body: "Upgrade your mobile and workstation gear in one place with verified stock availability and responsive customer support.",
          backgroundImageUrl: "",
          accentColor: "#1D4ED8",
          padding: "comfortable",
          ctaText: "Explore Electronics",
          ctaUrl: ""
        }
      ]
    },
    {
      id: "page_seasonal_showcase",
      slug: "weekend-featured-showcase",
      title: "Weekend Brand Spotlight",
      pageBackgroundColor: "#F8FAFC",
      isPublished: true,
      createdAt: now,
      updatedAt: now,
      brandCover: {
        companyName: "KING SHOP SPOTLIGHT",
        heading: "Weekend Curated Essentials",
        subtitle: "Limited seasonal picks, visual previews, and fast doorstep delivery across Pakistan.",
        imageUrl: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1600&q=85",
        ctaText: "View Highlights",
        ctaActionType: "scroll_to_sections",
        ctaDestination: "",
        bannerHeight: "medium",
        imagePosition: "center",
        imageFit: "cover",
        textAlign: "center",
        textPlacement: "center",
        showCompanyName: true,
        showHeading: true,
        showSubtitle: true,
        overlayColor: "#1E293B",
        overlayOpacity: 0.48,
        backgroundColor: "#0F172A",
        textColor: "#FFFFFF"
      },
      miniPlayer: {
        enabled: true,
        defaultSize: "compact",
        autoplayMutedWhenVisible: true
      },
      miniGallery: {
        enabled: false,
        title: "Mini Photo Gallery",
        description: "Tap a thumbnail to preview.",
        images: []
      },
      sections: [
        {
          id: "sec_wk_gallery",
          type: "photo_gallery",
          order: 1,
          isVisible: true,
          isPublished: true,
          backgroundColor: "#FFFFFF",
          textColor: "#0F172A",
          title: "Signature Watch & Gear Gallery",
          description: "Select any thumbnail to inspect finish details right here on the page.",
          images: [
            {
              id: "wk_img_1",
              url: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1200&q=85",
              title: "Minimalist White Dial",
              description: "Satin brushed bezel paired with soft silicone sport strap."
            },
            {
              id: "wk_img_2",
              url: "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=1200&q=85",
              title: "AMOLED Smart Companion",
              description: "All-day fitness tracking and crisp sunlight visibility."
            },
            {
              id: "wk_img_3",
              url: "https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=1200&q=85",
              title: "Midnight Edition",
              description: "Sapphire-grade cover glass designed for active lifestyles."
            }
          ]
        },
        {
          id: "sec_wk_banner",
          type: "promo_banner",
          order: 2,
          isVisible: true,
          isPublished: true,
          backgroundColor: "#0F172A",
          textColor: "#FFFFFF",
          eyebrow: "READY TO ORDER?",
          heading: "Back to KING SHOP Anytime",
          body: "Explore full pricing, stock counts, and KING Coins rewards back in the storefront.",
          imageUrl: "",
          ctaText: "Back to Storefront",
          ctaActionType: "open_catalog",
          ctaDestination: "",
          accentColor: "#38BDF8"
        }
      ]
    }
  ];
  const carousels = [
    {
      id: "wc_brand_experiences",
      title: "Featured Brand Pages",
      subtitle: "Tap any story card to open an immersive web showcase page",
      displayOrder: 1,
      isVisible: true,
      isPublished: true,
      autoSlide: false,
      createdAt: now,
      updatedAt: now,
      items: [
        {
          id: "wci_aura_studio",
          carouselId: "wc_brand_experiences",
          title: "Aura Tech & Audio Studio",
          subtitle: "Immersive sound lookbook, film & gallery",
          badgeText: "Featured",
          thumbnailUrl: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80",
          order: 1,
          isVisible: true,
          isPublished: true,
          pageId: "page_flagship_editorial"
        },
        {
          id: "wci_workspace_drop",
          carouselId: "wc_brand_experiences",
          title: "Modern Workspace Drop",
          subtitle: "GaN power, clean desk & productivity",
          badgeText: "Collection",
          thumbnailUrl: "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=900&q=80",
          order: 2,
          isVisible: true,
          isPublished: true,
          pageId: "page_smart_workspace"
        },
        {
          id: "wci_weekend_spotlight",
          carouselId: "wc_brand_experiences",
          title: "Weekend Brand Spotlight",
          subtitle: "Wearables & interactive mini gallery",
          badgeText: "Spotlight",
          thumbnailUrl: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80",
          order: 3,
          isVisible: true,
          isPublished: true,
          pageId: "page_seasonal_showcase"
        }
      ]
    }
  ];
  return {
    carousels,
    pages,
    updatedAt: now
  };
}

// server/upstashRedis.ts
var DEFAULT_UPSTASH_TIMEOUT_MS = 4e3;
function getUpstashConfig() {
  const url = (process.env.UPSTASH_REDIS_REST_URL || "").trim().replace(/\/+$/, "");
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();
  return {
    url,
    token,
    configured: Boolean(url && token)
  };
}
function scrubUpstashErrorText(text) {
  return String(text || "").replace(/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, "Bearer [REDACTED]").replace(/https?:\/\/[^\s/$.?#].[^\s]*/gi, "[REDACTED_URL]");
}
async function executeUpstashCommand(command, options = {}) {
  const upstash = getUpstashConfig();
  if (!upstash.configured) {
    throw new Error("Upstash Redis credentials (UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN) are not configured.");
  }
  const timeoutMs = Math.max(500, Math.min(15e3, Number(options.timeoutMs) || DEFAULT_UPSTASH_TIMEOUT_MS));
  const resp = await fetch(upstash.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${upstash.token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!resp.ok) {
    throw new Error(`Upstash Redis REST request failed with HTTP ${resp.status}.`);
  }
  const body = await resp.json().catch(() => null);
  if (!body || typeof body !== "object") {
    throw new Error("Malformed JSON response from Upstash Redis.");
  }
  if (body.error) {
    throw new Error(`Upstash Redis error: ${scrubUpstashErrorText(String(body.error))}`);
  }
  return body.result;
}

// server/whatsappCloudApi.ts
async function sendWhatsAppCloudOrderNotification(payload, recipientPhone = "923258448284") {
  const token = process.env.WHATSAPP_CLOUD_API_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneId) {
    return {
      sent: false,
      inactiveReason: "Meta WhatsApp Cloud API credentials (WHATSAPP_CLOUD_API_TOKEN / WHATSAPP_PHONE_NUMBER_ID) not configured."
    };
  }
  try {
    const itemsSummary = payload.items.map((i) => `\u2022 ${i.name} (x${i.quantity}) - Rs. ${i.price * i.quantity}`).join("\n");
    const textBody = `\u{1F6A8} *NEW KING SHOP ORDER* \u{1F6A8}

*Order ID:* ${payload.orderRef}
*Customer:* ${payload.customerName || "Valued Customer"}
*Phone:* ${payload.customerPhone || "N/A"}
*Address:* ${payload.deliveryAddress || "N/A"}
*Payment:* ${payload.paymentMethod}

*Items:*
${itemsSummary}

*Subtotal:* Rs. ${payload.subtotal}
*Discount:* Rs. ${payload.discountAmount}
*Total:* Rs. ${payload.finalTotal}

_Automated notification via KING SHOP Cloud API_`;
    const url = `https://graph.facebook.com/v19.0/${phoneId}/messages`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: recipientPhone.replace(/\D/g, ""),
        type: "text",
        text: { body: textBody }
      })
    });
    const data = await response.json();
    if (!response.ok) {
      return {
        sent: false,
        error: data?.error?.message || `HTTP ${response.status} error from WhatsApp API`
      };
    }
    const messageId = data?.messages?.[0]?.id;
    return {
      sent: true,
      messageId
    };
  } catch (err) {
    return {
      sent: false,
      error: err?.message || "Network exception during WhatsApp Cloud API dispatch"
    };
  }
}

// server/pakistanMobileSeed.ts
var PAKISTAN_MOBILE_MASTER_SEED = [
  {
    "brand": "Samsung",
    "model": "Galaxy S24 Ultra",
    "series": "Galaxy S Series",
    "modelNumber": "SM-S928B",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB",
      "1TB"
    ],
    "display": {
      "size": "6.8 inch",
      "type": "Dynamic AMOLED 2X, 120Hz",
      "resolution": "3120 x 1440 pixels"
    },
    "processor": "Snapdragon 8 Gen 3 for Galaxy",
    "gpu": "Adreno 750",
    "rearCamera": "200 MP + 50 MP + 10 MP + 12 MP Quad",
    "frontCamera": "12 MP",
    "battery": "5000 mAh",
    "charging": "45W wired, 15W wireless",
    "os": "Android 14 (One UI 6.1)",
    "network": "5G / 4G LTE / Dual SIM",
    "dimensions": "162.3 x 79.0 x 8.6 mm",
    "weight": "232 g",
    "colors": [
      "Titanium Gray",
      "Titanium Black",
      "Titanium Violet",
      "Titanium Yellow"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-s24-ultra-5g-sm-s928.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-s24-ultra-5g-sm-s928.jpg",
      "https://fdn.gsmarena.com/imgroot/reviews/24/samsung-galaxy-s24-ultra/lifestyle/-1024w2/gsmarena_001.jpg",
      "https://fdn.gsmarena.com/imgroot/reviews/24/samsung-galaxy-s24-ultra/lifestyle/-1024w2/gsmarena_002.jpg"
    ],
    "imageSource": "Samsung Official Press Render / GSMArena Studio",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Brand Warranty (PTA Approved units)",
    "sourceUrl": "https://www.gsmarena.com/samsung_galaxy_s24_ultra-12771.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Samsung",
    "model": "Galaxy S23 Ultra",
    "series": "Galaxy S Series",
    "modelNumber": "SM-S918B",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB",
      "1TB"
    ],
    "display": {
      "size": "6.8 inch",
      "type": "Dynamic AMOLED 2X, 120Hz",
      "resolution": "1440 x 3088 pixels"
    },
    "processor": "Snapdragon 8 Gen 2 for Galaxy",
    "gpu": "Adreno 740",
    "rearCamera": "200 MP + 10 MP + 10 MP + 12 MP Quad",
    "frontCamera": "12 MP",
    "battery": "5000 mAh",
    "charging": "45W wired, 15W wireless",
    "os": "Android 13 (upgradable to Android 14)",
    "network": "5G / 4G LTE",
    "dimensions": "163.4 x 78.1 x 8.9 mm",
    "weight": "234 g",
    "colors": [
      "Phantom Black",
      "Green",
      "Cream",
      "Lavender"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-s23-ultra-5g.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-s23-ultra-5g.jpg"
    ],
    "imageSource": "Samsung Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/samsung_galaxy_s23_ultra-12024.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Samsung",
    "model": "Galaxy A55 5G",
    "series": "Galaxy A Series",
    "modelNumber": "SM-A556E",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.6 inch",
      "type": "Super AMOLED, 120Hz",
      "resolution": "1080 x 2340 pixels"
    },
    "processor": "Exynos 1480 (4 nm)",
    "gpu": "Xclipse 530",
    "rearCamera": "50 MP + 12 MP + 5 MP Triple",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "25W wired",
    "os": "Android 14 (One UI 6.1)",
    "network": "5G / 4G LTE",
    "dimensions": "161.1 x 77.4 x 8.2 mm",
    "weight": "213 g",
    "colors": [
      "Awesome Iceblue",
      "Awesome Navy",
      "Awesome Lilac",
      "Awesome Lemon"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-a55.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-a55.jpg"
    ],
    "imageSource": "Samsung Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Samsung Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/samsung_galaxy_a55-12824.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Samsung",
    "model": "Galaxy A15",
    "series": "Galaxy A Series",
    "modelNumber": "SM-A155F",
    "ramVariants": [
      "4GB",
      "6GB",
      "8GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.5 inch",
      "type": "Super AMOLED, 90Hz",
      "resolution": "1080 x 2340 pixels"
    },
    "processor": "MediaTek Helio G99 (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "50 MP + 5 MP + 2 MP Triple",
    "frontCamera": "13 MP",
    "battery": "5000 mAh",
    "charging": "25W wired",
    "os": "Android 14 (One UI 6)",
    "network": "4G LTE / Dual SIM",
    "dimensions": "160.1 x 76.8 x 8.4 mm",
    "weight": "200 g",
    "colors": [
      "Brave Black",
      "Optimistic Blue",
      "Light Blue",
      "Yellow"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-a15-5g.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-a15-5g.jpg"
    ],
    "imageSource": "Samsung Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Samsung Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/samsung_galaxy_a15-12637.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Samsung",
    "model": "Galaxy Z Fold 5",
    "series": "Galaxy Z Series",
    "modelNumber": "SM-F946B",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB",
      "1TB"
    ],
    "display": {
      "size": "7.6 inch Foldable / 6.2 inch Cover",
      "type": "Dynamic AMOLED 2X, 120Hz",
      "resolution": "1812 x 2176 pixels"
    },
    "processor": "Snapdragon 8 Gen 2 for Galaxy (4 nm)",
    "gpu": "Adreno 740",
    "rearCamera": "50 MP + 10 MP + 12 MP Triple",
    "frontCamera": "4 MP under-display + 10 MP cover",
    "battery": "4400 mAh",
    "charging": "25W wired, 15W wireless",
    "os": "Android 13 (upgradable to One UI 6.1)",
    "network": "5G / 4G LTE",
    "dimensions": "Unfolded: 154.9 x 129.9 x 6.1 mm, Folded: 154.9 x 67.1 x 13.4 mm",
    "weight": "253 g",
    "colors": [
      "Icy Blue",
      "Phantom Black",
      "Cream"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-z-fold5-5g.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-z-fold5-5g.jpg"
    ],
    "imageSource": "Samsung Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Samsung Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/samsung_galaxy_z_fold5-12418.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Samsung",
    "model": "Galaxy S22 Ultra",
    "series": "Galaxy S Series",
    "modelNumber": "SM-S908E",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.8 inch",
      "type": "Dynamic AMOLED 2X, 120Hz",
      "resolution": "1440 x 3088 pixels"
    },
    "processor": "Snapdragon 8 Gen 1 (4 nm)",
    "gpu": "Adreno 730",
    "rearCamera": "108 MP + 10 MP + 10 MP + 12 MP Quad",
    "frontCamera": "40 MP",
    "battery": "5000 mAh",
    "charging": "45W wired, 15W wireless",
    "os": "Android 12 (upgradable to Android 14)",
    "network": "5G / 4G LTE",
    "dimensions": "163.3 x 77.9 x 8.9 mm",
    "weight": "228 g",
    "colors": [
      "Phantom Black",
      "Phantom White",
      "Burgundy",
      "Green"
    ],
    "launchYear": 2022,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-s22-ultra-5g.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-s22-ultra-5g.jpg"
    ],
    "imageSource": "Samsung Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Expired / Pre-owned Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/samsung_galaxy_s22_ultra_5g-11251.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Apple",
    "model": "iPhone 15 Pro Max",
    "series": "iPhone 15 Series",
    "modelNumber": "A3106",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB",
      "1TB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "LTPO Super Retina XDR OLED, 120Hz",
      "resolution": "2796 x 1290 pixels"
    },
    "processor": "Apple A17 Pro (3 nm)",
    "gpu": "Apple GPU (6-core graphics)",
    "rearCamera": "48 MP + 12 MP + 12 MP Triple + TOF 3D LiDAR",
    "frontCamera": "12 MP TrueDepth",
    "battery": "4441 mAh",
    "charging": "25W wired, 15W MagSafe wireless",
    "os": "iOS 17 (upgradable to iOS 18)",
    "network": "5G / 4G LTE / Dual eSIM / Nano-SIM",
    "dimensions": "159.9 x 76.7 x 8.25 mm",
    "weight": "221 g",
    "colors": [
      "Natural Titanium",
      "Blue Titanium",
      "White Titanium",
      "Black Titanium"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-15-pro-max.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-15-pro-max.jpg",
      "https://fdn.gsmarena.com/imgroot/reviews/23/apple-iphone-15-pro-max/lifestyle/-1024w2/gsmarena_001.jpg",
      "https://fdn.gsmarena.com/imgroot/reviews/23/apple-iphone-15-pro-max/lifestyle/-1024w2/gsmarena_002.jpg"
    ],
    "imageSource": "Apple Newsroom / GSMArena Studio",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Apple International / Mercantile Warranty",
    "sourceUrl": "https://www.gsmarena.com/apple_iphone_15_pro_max-12548.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Apple",
    "model": "iPhone 15",
    "series": "iPhone 15 Series",
    "modelNumber": "A3090",
    "ramVariants": [
      "6GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.1 inch",
      "type": "Super Retina XDR OLED, 60Hz",
      "resolution": "1179 x 2556 pixels"
    },
    "processor": "Apple A16 Bionic (4 nm)",
    "gpu": "Apple GPU (5-core graphics)",
    "rearCamera": "48 MP + 12 MP Dual",
    "frontCamera": "12 MP TrueDepth",
    "battery": "3349 mAh",
    "charging": "20W wired, 15W MagSafe wireless",
    "os": "iOS 17 (upgradable to iOS 18)",
    "network": "5G / 4G LTE",
    "dimensions": "147.6 x 71.6 x 7.8 mm",
    "weight": "171 g",
    "colors": [
      "Black",
      "Blue",
      "Green",
      "Yellow",
      "Pink"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-15.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-15.jpg"
    ],
    "imageSource": "Apple Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Apple Official Warranty",
    "sourceUrl": "https://www.gsmarena.com/apple_iphone_15-12559.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Apple",
    "model": "iPhone 14 Pro Max",
    "series": "iPhone 14 Series",
    "modelNumber": "A2894",
    "ramVariants": [
      "6GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB",
      "512GB",
      "1TB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "LTPO Super Retina XDR OLED, 120Hz",
      "resolution": "1290 x 2796 pixels"
    },
    "processor": "Apple A16 Bionic (4 nm)",
    "gpu": "Apple GPU (5-core graphics)",
    "rearCamera": "48 MP + 12 MP + 12 MP Triple + LiDAR",
    "frontCamera": "12 MP TrueDepth",
    "battery": "4323 mAh",
    "charging": "20W wired, 15W MagSafe wireless",
    "os": "iOS 16 (upgradable to iOS 18)",
    "network": "5G / 4G LTE",
    "dimensions": "160.7 x 77.6 x 7.85 mm",
    "weight": "240 g",
    "colors": [
      "Space Black",
      "Silver",
      "Gold",
      "Deep Purple"
    ],
    "launchYear": 2022,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-14-pro-max-.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-14-pro-max-.jpg"
    ],
    "imageSource": "Apple Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Warranty",
    "sourceUrl": "https://www.gsmarena.com/apple_iphone_14_pro_max-11773.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Apple",
    "model": "iPhone 13",
    "series": "iPhone 13 Series",
    "modelNumber": "A2633",
    "ramVariants": [
      "4GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.1 inch",
      "type": "Super Retina XDR OLED, 60Hz",
      "resolution": "1170 x 2532 pixels"
    },
    "processor": "Apple A15 Bionic (5 nm)",
    "gpu": "Apple GPU (4-core graphics)",
    "rearCamera": "12 MP + 12 MP Dual",
    "frontCamera": "12 MP TrueDepth",
    "battery": "3240 mAh",
    "charging": "20W wired, 15W MagSafe wireless",
    "os": "iOS 15 (upgradable to iOS 18)",
    "network": "5G / 4G LTE",
    "dimensions": "146.7 x 71.5 x 7.65 mm",
    "weight": "174 g",
    "colors": [
      "Starlight",
      "Midnight",
      "Blue",
      "Pink",
      "Red",
      "Green"
    ],
    "launchYear": 2021,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-13.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-13.jpg"
    ],
    "imageSource": "Apple Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Apple International Warranty",
    "sourceUrl": "https://www.gsmarena.com/apple_iphone_13-11103.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Apple",
    "model": "iPhone 11",
    "series": "iPhone 11 Series",
    "modelNumber": "A2221",
    "ramVariants": [
      "4GB"
    ],
    "storageVariants": [
      "64GB",
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.1 inch",
      "type": "Liquid Retina IPS LCD",
      "resolution": "828 x 1792 pixels"
    },
    "processor": "Apple A13 Bionic (7 nm+)",
    "gpu": "Apple GPU (4-core graphics)",
    "rearCamera": "12 MP + 12 MP Dual",
    "frontCamera": "12 MP TrueDepth",
    "battery": "3110 mAh",
    "charging": "18W wired, Qi wireless",
    "os": "iOS 13 (upgradable to iOS 17)",
    "network": "4G LTE / Dual SIM (nano + eSIM)",
    "dimensions": "150.9 x 75.7 x 8.3 mm",
    "weight": "194 g",
    "colors": [
      "Black",
      "Green",
      "Yellow",
      "Purple",
      "Red",
      "White"
    ],
    "launchYear": 2019,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-11.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-11.jpg"
    ],
    "imageSource": "Apple Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Seller Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/apple_iphone_11-9844.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Xiaomi",
    "model": "Xiaomi 14 Ultra",
    "series": "Xiaomi Flagship Series",
    "modelNumber": "24030PN60G",
    "ramVariants": [
      "16GB"
    ],
    "storageVariants": [
      "512GB"
    ],
    "display": {
      "size": "6.73 inch",
      "type": "LTPO AMOLED, 120Hz, Dolby Vision",
      "resolution": "1440 x 3200 pixels"
    },
    "processor": "Snapdragon 8 Gen 3 (4 nm)",
    "gpu": "Adreno 750",
    "rearCamera": "50 MP 1-inch sensor + 50 MP + 50 MP + 50 MP Quad Leica",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "90W wired, 80W wireless",
    "os": "Android 14 (HyperOS)",
    "network": "5G / 4G LTE",
    "dimensions": "161.4 x 75.3 x 9.2 mm",
    "weight": "224 g",
    "colors": [
      "Black",
      "White"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-14-ultra-new.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-14-ultra-new.jpg"
    ],
    "imageSource": "Xiaomi Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported / International Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/xiaomi_14_ultra-12827.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Xiaomi",
    "model": "Redmi Note 13 Pro+",
    "series": "Redmi Note Series",
    "modelNumber": "23090RA98C",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.67 inch",
      "type": "Curved AMOLED, 120Hz, Dolby Vision",
      "resolution": "1220 x 2712 pixels"
    },
    "processor": "MediaTek Dimensity 7200 Ultra (4 nm)",
    "gpu": "Mali-G610 MC4",
    "rearCamera": "200 MP + 8 MP + 2 MP Triple (OIS)",
    "frontCamera": "16 MP",
    "battery": "5000 mAh",
    "charging": "120W HyperCharge (100% in 19 min)",
    "os": "Android 13 (HyperOS update)",
    "network": "5G / 4G LTE",
    "dimensions": "161.4 x 74.2 x 8.9 mm",
    "weight": "204 g",
    "colors": [
      "Midnight Black",
      "Moonlight White",
      "Aurora Purple"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-redmi-note-13-pro-plus.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-redmi-note-13-pro-plus.jpg"
    ],
    "imageSource": "Xiaomi Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Xiaomi Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/xiaomi_redmi_note_13_pro+-12572.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Xiaomi",
    "model": "POCO X6 Pro",
    "series": "POCO Series",
    "modelNumber": "2311DRK48G",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.67 inch",
      "type": "CrystalRes AMOLED, 120Hz",
      "resolution": "1220 x 2712 pixels"
    },
    "processor": "MediaTek Dimensity 8300 Ultra (4 nm)",
    "gpu": "Mali-G615-MC6",
    "rearCamera": "64 MP (OIS) + 8 MP + 2 MP Triple",
    "frontCamera": "16 MP",
    "battery": "5000 mAh",
    "charging": "67W Turbo Charge",
    "os": "Android 14 (HyperOS)",
    "network": "5G / 4G LTE",
    "dimensions": "160.45 x 74.34 x 8.25 mm",
    "weight": "186 g",
    "colors": [
      "Black",
      "Yellow",
      "Grey"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-poco-x6-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-poco-x6-pro.jpg"
    ],
    "imageSource": "POCO Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/xiaomi_poco_x6_pro-12717.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Xiaomi",
    "model": "Redmi Note 10 Pro",
    "series": "Redmi Note Series",
    "modelNumber": "M2101K6G",
    "ramVariants": [
      "6GB",
      "8GB"
    ],
    "storageVariants": [
      "64GB",
      "128GB"
    ],
    "display": {
      "size": "6.67 inch",
      "type": "AMOLED, 120Hz, HDR10",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "Qualcomm Snapdragon 732G (8 nm)",
    "gpu": "Adreno 618",
    "rearCamera": "108 MP + 8 MP + 5 MP + 2 MP Quad",
    "frontCamera": "16 MP",
    "battery": "5020 mAh",
    "charging": "33W wired",
    "os": "Android 11 (upgradable to Android 13 / MIUI 14)",
    "network": "4G LTE / Dual SIM",
    "dimensions": "164.5 x 76.5 x 8.1 mm",
    "weight": "193 g",
    "colors": [
      "Onyx Gray",
      "Glacier Blue",
      "Gradient Bronze"
    ],
    "launchYear": 2021,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-redmi-note10-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-redmi-note10-pro.jpg"
    ],
    "imageSource": "Xiaomi Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Seller Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/xiaomi_redmi_note_10_pro-10662.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Infinix",
    "model": "Note 40 Pro",
    "series": "Note Series",
    "modelNumber": "X6851",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "256GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "Curved AMOLED, 120Hz",
      "resolution": "1080 x 2436 pixels"
    },
    "processor": "MediaTek Helio G99 Ultimate (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "108 MP (OIS) + 2 MP + 2 MP Triple",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "70W All-Round FastCharge 2.0 + 20W Wireless MagCharge",
    "os": "Android 14 (XOS 14)",
    "network": "4G LTE / Dual SIM",
    "dimensions": "164.35 x 74.6 x 7.75 mm",
    "weight": "190 g",
    "colors": [
      "Vintage Green",
      "Titan Gold"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/infinix-note-30-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/infinix-note-30-pro.jpg"
    ],
    "imageSource": "Infinix Official Specs / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Carlcare Official Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/infinix_note_40_pro-12874.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Infinix",
    "model": "Hot 40 Pro",
    "series": "Hot Series",
    "modelNumber": "X6836",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "IPS LCD, 120Hz",
      "resolution": "1080 x 2460 pixels"
    },
    "processor": "MediaTek Helio G99 (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "108 MP + 2 MP + 0.08 MP Triple",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "33W wired",
    "os": "Android 13 (XOS 13.5)",
    "network": "4G LTE",
    "dimensions": "168.6 x 76.6 x 8.3 mm",
    "weight": "199 g",
    "colors": [
      "Palm Blue",
      "Horizon Gold",
      "Starlit Black",
      "Starfall Green"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/infinix-hot-40-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/infinix-hot-40-pro.jpg"
    ],
    "imageSource": "Infinix Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Carlcare Warranty",
    "sourceUrl": "https://www.gsmarena.com/infinix_hot_40_pro-12726.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Infinix",
    "model": "Zero 30 5G",
    "series": "Zero Series",
    "modelNumber": "X6731",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "256GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "Curved AMOLED, 144Hz, HDR10",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "MediaTek Dimensity 8020 (6 nm)",
    "gpu": "Mali-G77 MC9",
    "rearCamera": "108 MP (OIS) + 13 MP + 2 MP Triple",
    "frontCamera": "50 MP (4K 60fps recording)",
    "battery": "5000 mAh",
    "charging": "68W Super Charge",
    "os": "Android 13 (XOS 13)",
    "network": "5G / 4G LTE",
    "dimensions": "164.5 x 75.0 x 7.9 mm",
    "weight": "185 g",
    "colors": [
      "Rome Green",
      "Golden Hour",
      "Fantasy Purple"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/infinix-zero30-5g.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/infinix-zero30-5g.jpg"
    ],
    "imageSource": "Infinix Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Carlcare Warranty",
    "sourceUrl": "https://www.gsmarena.com/infinix_zero_30_5g-12513.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Infinix",
    "model": "Hot 10",
    "series": "Hot Series",
    "modelNumber": "X682B",
    "ramVariants": [
      "4GB",
      "6GB"
    ],
    "storageVariants": [
      "64GB",
      "128GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "IPS LCD",
      "resolution": "720 x 1640 pixels"
    },
    "processor": "MediaTek Helio G70 (12 nm)",
    "gpu": "Mali-G52 2EEMC2",
    "rearCamera": "16 MP + 2 MP + 2 MP + QVGA Quad",
    "frontCamera": "8 MP",
    "battery": "5200 mAh",
    "charging": "10W standard",
    "os": "Android 10 (XOS 7.0)",
    "network": "4G LTE / Dual SIM",
    "dimensions": "171.1 x 77.6 x 8.85 mm",
    "weight": "204 g",
    "colors": [
      "Obsidian Black",
      "Amber Red",
      "Moonlight Jade",
      "Ocean Wave"
    ],
    "launchYear": 2020,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/infinix-hot10.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/infinix-hot10.jpg"
    ],
    "imageSource": "Infinix Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Seller Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/infinix_hot_10-10495.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Tecno",
    "model": "Spark 20 Pro+",
    "series": "Spark Series",
    "modelNumber": "KL7n",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "256GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "Curved AMOLED, 120Hz",
      "resolution": "1080 x 2436 pixels"
    },
    "processor": "MediaTek Helio G99 Ultimate (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "108 MP + 0.08 MP Dual",
    "frontCamera": "32 MP with Dual Flash",
    "battery": "5000 mAh",
    "charging": "33W wired",
    "os": "Android 14 (HiOS 14)",
    "network": "4G LTE / Dual SIM",
    "dimensions": "164.65 x 75.04 x 7.55 mm",
    "weight": "179 g",
    "colors": [
      "Temporal Orbits",
      "Lunar Frost",
      "Radiant Starstream",
      "Magic Skin 2.0 Green"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/tecno-spark-20-pro-plus.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/tecno-spark-20-pro-plus.jpg"
    ],
    "imageSource": "Tecno Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Carlcare Official Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/tecno_spark_20_pro+-12762.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Tecno",
    "model": "Camon 20 Pro",
    "series": "Camon Series",
    "modelNumber": "CK7n",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "256GB"
    ],
    "display": {
      "size": "6.67 inch",
      "type": "AMOLED, 120Hz",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "MediaTek Helio G99 (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "64 MP RGBW + 2 MP + 2 MP Triple",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "33W Flash Charge",
    "os": "Android 13 (HiOS 13)",
    "network": "4G LTE",
    "dimensions": "163.4 x 76.7 x 7.8 mm",
    "weight": "185 g",
    "colors": [
      "Predawn Black",
      "Serenity Blue"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/tecno-camon20-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/tecno-camon20-pro.jpg"
    ],
    "imageSource": "Tecno Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Carlcare Warranty",
    "sourceUrl": "https://www.gsmarena.com/tecno_camon_20_pro-12297.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Tecno",
    "model": "Pova 5 Pro",
    "series": "Pova Series",
    "modelNumber": "LH8n",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "IPS LCD, 120Hz",
      "resolution": "1080 x 2460 pixels"
    },
    "processor": "MediaTek Dimensity 6080 5G (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "50 MP + 0.08 MP Dual",
    "frontCamera": "16 MP",
    "battery": "5000 mAh",
    "charging": "68W Ultra Charge",
    "os": "Android 13 (HiOS 13)",
    "network": "5G / 4G LTE",
    "dimensions": "168.5 x 76.5 x 9.0 mm",
    "weight": "212 g",
    "colors": [
      "Dark Illusion",
      "Silver Fantasy"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/tecno-pova-5-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/tecno-pova-5-pro.jpg"
    ],
    "imageSource": "Tecno Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Carlcare Warranty",
    "sourceUrl": "https://www.gsmarena.com/tecno_pova_5_pro-12455.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Vivo",
    "model": "Vivo V30 Pro",
    "series": "V Series",
    "modelNumber": "V2319",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "512GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "Curved AMOLED, 120Hz, HDR10+",
      "resolution": "1260 x 2800 pixels"
    },
    "processor": "MediaTek Dimensity 8200 (4 nm)",
    "gpu": "Mali-G610 MC6",
    "rearCamera": "50 MP Sony IMX920 + 50 MP Portrait + 50 MP Ultrawide (ZEISS optics)",
    "frontCamera": "50 MP Eye AF Group Selfie",
    "battery": "5000 mAh",
    "charging": "80W FlashCharge (100% in 46 min)",
    "os": "Android 14 (Funtouch OS 14)",
    "network": "5G / 4G LTE / Dual SIM",
    "dimensions": "164.36 x 75.1 x 7.45 mm",
    "weight": "188 g",
    "colors": [
      "Bloom White",
      "Waving Aqua",
      "Lush Green",
      "Noble Black"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/vivo-v30-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/vivo-v30-pro.jpg"
    ],
    "imageSource": "Vivo Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Vivo Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/vivo_v30_pro-12844.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Vivo",
    "model": "Vivo V30",
    "series": "V Series",
    "modelNumber": "V2318",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "Curved AMOLED, 120Hz, HDR10+",
      "resolution": "1260 x 2800 pixels"
    },
    "processor": "Qualcomm Snapdragon 7 Gen 3 (4 nm)",
    "gpu": "Adreno 720",
    "rearCamera": "50 MP (OIS) + 50 MP Ultrawide Dual with Studio Quality Aura Light",
    "frontCamera": "50 MP AF",
    "battery": "5000 mAh",
    "charging": "80W FlashCharge",
    "os": "Android 14 (Funtouch 14)",
    "network": "5G / 4G LTE",
    "dimensions": "164.4 x 75.1 x 7.45 mm",
    "weight": "186 g",
    "colors": [
      "Bloom White",
      "Waving Aqua",
      "Lush Green",
      "Noble Black"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/vivo-v30-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/vivo-v30-pro.jpg"
    ],
    "imageSource": "Vivo Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Vivo Warranty",
    "sourceUrl": "https://www.gsmarena.com/vivo_v30-12781.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Vivo",
    "model": "Vivo Y36",
    "series": "Y Series",
    "modelNumber": "V2278",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.64 inch",
      "type": "IPS LCD, 90Hz",
      "resolution": "1080 x 2388 pixels"
    },
    "processor": "Snapdragon 680 4G (6 nm)",
    "gpu": "Adreno 610",
    "rearCamera": "50 MP + 2 MP Dual",
    "frontCamera": "16 MP",
    "battery": "5000 mAh",
    "charging": "44W FlashCharge",
    "os": "Android 13 (Funtouch 13)",
    "network": "4G LTE",
    "dimensions": "164.06 x 76.17 x 8.07 mm",
    "weight": "202 g",
    "colors": [
      "Glitter Aqua",
      "Meteor Black"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/vivo-y36.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/vivo-y36.jpg"
    ],
    "imageSource": "Vivo Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Vivo Warranty",
    "sourceUrl": "https://www.gsmarena.com/vivo_y36-12301.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Oppo",
    "model": "Reno 11 Pro 5G",
    "series": "Reno Series",
    "modelNumber": "CPH2603",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "512GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "3D Curved OLED, 120Hz, HDR10+",
      "resolution": "1080 x 2412 pixels"
    },
    "processor": "MediaTek Dimensity 8200 (4 nm)",
    "gpu": "Mali-G610 MC6",
    "rearCamera": "50 MP Sony IMX890 (OIS) + 32 MP Telephoto + 8 MP Ultrawide",
    "frontCamera": "32 MP Sony IMX709",
    "battery": "4600 mAh",
    "charging": "80W SUPERVOOC (100% in 28 min)",
    "os": "Android 14 (ColorOS 14)",
    "network": "5G / 4G LTE / Dual SIM",
    "dimensions": "162.4 x 74.1 x 7.59 mm",
    "weight": "181 g",
    "colors": [
      "Pearl White",
      "Rock Grey"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/oppo-reno11-pro-china.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/oppo-reno11-pro-china.jpg"
    ],
    "imageSource": "OPPO Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Oppo Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/oppo_reno11_pro-12702.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Oppo",
    "model": "Reno 11",
    "series": "Reno Series",
    "modelNumber": "CPH2599",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "OLED, 120Hz, HDR10+",
      "resolution": "1080 x 2412 pixels"
    },
    "processor": "MediaTek Dimensity 7050 (6 nm)",
    "gpu": "Mali-G68 MC4",
    "rearCamera": "50 MP (OIS) + 32 MP Telephoto + 8 MP Ultrawide",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "67W SUPERVOOC",
    "os": "Android 14 (ColorOS 14)",
    "network": "5G / 4G LTE",
    "dimensions": "162.4 x 74.3 x 7.9 mm",
    "weight": "182 g",
    "colors": [
      "Wave Green",
      "Rock Grey"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/oppo-reno11-china.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/oppo-reno11-china.jpg"
    ],
    "imageSource": "OPPO Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Oppo Warranty",
    "sourceUrl": "https://www.gsmarena.com/oppo_reno11-12744.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Oppo",
    "model": "A58",
    "series": "A Series",
    "modelNumber": "CPH2577",
    "ramVariants": [
      "6GB",
      "8GB"
    ],
    "storageVariants": [
      "128GB"
    ],
    "display": {
      "size": "6.72 inch",
      "type": "FHD+ Sunlight Display, IPS LCD",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "MediaTek Helio G85 (12 nm)",
    "gpu": "Mali-G52 MC2",
    "rearCamera": "50 MP + 2 MP Dual",
    "frontCamera": "8 MP",
    "battery": "5000 mAh",
    "charging": "33W SUPERVOOC",
    "os": "Android 13 (ColorOS 13.1)",
    "network": "4G LTE",
    "dimensions": "165.65 x 75.98 x 7.99 mm",
    "weight": "192 g",
    "colors": [
      "Glowing Black",
      "Dazzling Green"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/oppo-a58-4g.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/oppo-a58-4g.jpg"
    ],
    "imageSource": "OPPO Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Oppo Warranty",
    "sourceUrl": "https://www.gsmarena.com/oppo_a58-12437.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Realme",
    "model": "Realme 12 Pro+ 5G",
    "series": "Number Pro Series",
    "modelNumber": "RMX3840",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "Curved AMOLED, 120Hz",
      "resolution": "1080 x 2412 pixels"
    },
    "processor": "Snapdragon 7s Gen 2 (4 nm)",
    "gpu": "Adreno 710",
    "rearCamera": "50 MP Sony IMX890 (OIS) + 64 MP Periscope Telephoto + 8 MP Ultrawide",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "67W SUPERVOOC",
    "os": "Android 14 (Realme UI 5.0)",
    "network": "5G / 4G LTE / Dual SIM",
    "dimensions": "161.47 x 74.02 x 8.75 mm",
    "weight": "196 g",
    "colors": [
      "Submarine Blue",
      "Navigator Beige",
      "Explorer Red"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/realme-12-pro-plus.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/realme-12-pro-plus.jpg"
    ],
    "imageSource": "Realme Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/realme_12_pro+-12784.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Realme",
    "model": "Realme C67",
    "series": "C Series",
    "modelNumber": "RMX3890",
    "ramVariants": [
      "6GB",
      "8GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.72 inch",
      "type": "IPS LCD, 90Hz",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "Qualcomm Snapdragon 685 (6 nm)",
    "gpu": "Adreno 610",
    "rearCamera": "108 MP 3X In-sensor Zoom + 2 MP Depth",
    "frontCamera": "8 MP",
    "battery": "5000 mAh",
    "charging": "33W SUPERVOOC",
    "os": "Android 14 (Realme UI)",
    "network": "4G LTE / Dual SIM",
    "dimensions": "164.6 x 75.4 x 7.59 mm",
    "weight": "185 g",
    "colors": [
      "Sunny Oasis",
      "Black Rock"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/realme-c67-5g.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/realme-c67-5g.jpg"
    ],
    "imageSource": "Realme Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Realme Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/realme_c67_4g-12739.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Google",
    "model": "Pixel 8 Pro",
    "series": "Pixel Pro Series",
    "modelNumber": "GC3VE",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB",
      "512GB",
      "1TB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "LTPO OLED, 120Hz (Super Actua)",
      "resolution": "1344 x 2992 pixels"
    },
    "processor": "Google Tensor G3 (4 nm)",
    "gpu": "Immortalis-G715s MC10",
    "rearCamera": "50 MP + 48 MP 5x Telephoto + 48 MP Ultrawide Triple",
    "frontCamera": "10.5 MP Ultrawide with AF",
    "battery": "5050 mAh",
    "charging": "30W wired, 23W wireless",
    "os": "Android 14 (7 years OS updates)",
    "network": "5G / 4G LTE / eSIM",
    "dimensions": "162.6 x 76.5 x 8.8 mm",
    "weight": "213 g",
    "colors": [
      "Bay Blue",
      "Porcelain",
      "Obsidian",
      "Mint"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/google-pixel-8-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/google-pixel-8-pro.jpg"
    ],
    "imageSource": "Google Store Official / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "US / International Imported Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/google_pixel_8_pro-12545.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Google",
    "model": "Pixel 7a",
    "series": "Pixel A Series",
    "modelNumber": "G82U8",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "128GB"
    ],
    "display": {
      "size": "6.1 inch",
      "type": "OLED, 90Hz, HDR",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "Google Tensor G2 (5 nm)",
    "gpu": "Mali-G710 MP7",
    "rearCamera": "64 MP (OIS) + 13 MP Ultrawide Dual",
    "frontCamera": "13 MP",
    "battery": "4385 mAh",
    "charging": "18W wired, 7.5W wireless",
    "os": "Android 13 (upgradable to Android 15)",
    "network": "5G / 4G LTE",
    "dimensions": "152.0 x 72.9 x 9.0 mm",
    "weight": "193.5 g",
    "colors": [
      "Charcoal",
      "Snow",
      "Sea",
      "Coral"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/google-pixel-7a.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/google-pixel-7a.jpg"
    ],
    "imageSource": "Google Store Official / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/google_pixel_7a-12170.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "OnePlus",
    "model": "OnePlus 12",
    "series": "OnePlus Flagship",
    "modelNumber": "CPH2581",
    "ramVariants": [
      "12GB",
      "16GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.82 inch",
      "type": "LTPO AMOLED, 120Hz, Dolby Vision",
      "resolution": "1440 x 3168 pixels"
    },
    "processor": "Snapdragon 8 Gen 3 (4 nm)",
    "gpu": "Adreno 750",
    "rearCamera": "50 MP Sony LYT-808 + 64 MP 3x Periscope + 48 MP Ultrawide (Hasselblad)",
    "frontCamera": "32 MP",
    "battery": "5400 mAh",
    "charging": "100W SUPERVOOC wired, 50W AIRVOOC wireless",
    "os": "Android 14 (OxygenOS 14)",
    "network": "5G / 4G LTE / Dual SIM",
    "dimensions": "164.3 x 75.8 x 9.15 mm",
    "weight": "220 g",
    "colors": [
      "Silky Black",
      "Flowy Emerald"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/oneplus-12.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/oneplus-12.jpg"
    ],
    "imageSource": "OnePlus Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/oneplus_12-12725.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "OnePlus",
    "model": "OnePlus 11",
    "series": "OnePlus Flagship",
    "modelNumber": "CPH2451",
    "ramVariants": [
      "8GB",
      "16GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "LTPO3 Fluid AMOLED, 120Hz, Dolby Vision",
      "resolution": "1440 x 3216 pixels"
    },
    "processor": "Qualcomm Snapdragon 8 Gen 2 (4 nm)",
    "gpu": "Adreno 740",
    "rearCamera": "50 MP Sony IMX890 + 32 MP Telephoto + 48 MP Ultrawide (Hasselblad)",
    "frontCamera": "16 MP",
    "battery": "5000 mAh",
    "charging": "100W wired",
    "os": "Android 13 (upgradable to Android 14)",
    "network": "5G / 4G LTE",
    "dimensions": "163.1 x 74.1 x 8.5 mm",
    "weight": "205 g",
    "colors": [
      "Titan Black",
      "Eternal Green"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/oneplus-11.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/oneplus-11.jpg"
    ],
    "imageSource": "OnePlus Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/oneplus_11-11893.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Nothing",
    "model": "Nothing Phone (2)",
    "series": "Nothing Flagship",
    "modelNumber": "A065",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "LTPO OLED, 120Hz, Glyph Interface",
      "resolution": "1080 x 2412 pixels"
    },
    "processor": "Qualcomm Snapdragon 8+ Gen 1 (4 nm)",
    "gpu": "Adreno 730",
    "rearCamera": "50 MP Sony IMX890 (OIS) + 50 MP Samsung JN1 Ultrawide",
    "frontCamera": "32 MP Sony IMX615",
    "battery": "4700 mAh",
    "charging": "45W wired, 15W Qi wireless, 5W reverse",
    "os": "Android 13 (Nothing OS 2.5 on Android 14)",
    "network": "5G / 4G LTE / Dual SIM",
    "dimensions": "162.1 x 76.4 x 8.6 mm",
    "weight": "201.2 g",
    "colors": [
      "White",
      "Dark Grey"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/nothing-phone2.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/nothing-phone2.jpg"
    ],
    "imageSource": "Nothing Tech Official / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Brand Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/nothing_phone_(2)-12386.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Nothing",
    "model": "Nothing Phone (2a)",
    "series": "Nothing Mid-range",
    "modelNumber": "A142",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "Flexible AMOLED, 120Hz",
      "resolution": "1080 x 2412 pixels"
    },
    "processor": "MediaTek Dimensity 7200 Pro (4 nm)",
    "gpu": "Mali-G610 MC4",
    "rearCamera": "50 MP (OIS) + 50 MP Ultrawide Dual",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "45W wired",
    "os": "Android 14 (Nothing OS 2.5)",
    "network": "5G / 4G LTE",
    "dimensions": "161.74 x 76.32 x 8.55 mm",
    "weight": "190 g",
    "colors": [
      "Black",
      "White",
      "Milk",
      "Special Edition"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/nothing-phone-2a.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/nothing-phone-2a.jpg"
    ],
    "imageSource": "Nothing Tech Official / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Warranty",
    "sourceUrl": "https://www.gsmarena.com/nothing_phone_(2a)-12760.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Honor",
    "model": "Honor 90 5G",
    "series": "Honor Number Series",
    "modelNumber": "REA-NX9",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "Quad-Curved AMOLED, 120Hz, 3840Hz PWM Dimming",
      "resolution": "1200 x 2664 pixels"
    },
    "processor": "Snapdragon 7 Gen 1 Accelerated Edition (4 nm)",
    "gpu": "Adreno 644",
    "rearCamera": "200 MP + 12 MP Ultrawide + 2 MP Depth Triple",
    "frontCamera": "50 MP 4K Selfie",
    "battery": "5000 mAh",
    "charging": "66W SuperCharge",
    "os": "Android 13 (MagicOS 7.1, upgradable)",
    "network": "5G / 4G LTE / Dual SIM (Google Services Supported)",
    "dimensions": "161.9 x 74.1 x 7.8 mm",
    "weight": "183 g",
    "colors": [
      "Diamond Silver",
      "Emerald Green",
      "Midnight Black",
      "Peacock Blue"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/honor-90.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/honor-90.jpg"
    ],
    "imageSource": "Honor Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Honor Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/honor_90-12293.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Honor",
    "model": "Honor X9b",
    "series": "Honor X Series",
    "modelNumber": "ALI-NX1",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "256GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "Curved AMOLED, 120Hz (Ultra-Bounce Anti-Drop)",
      "resolution": "1220 x 2652 pixels"
    },
    "processor": "Qualcomm Snapdragon 6 Gen 1 (4 nm)",
    "gpu": "Adreno 710",
    "rearCamera": "108 MP + 5 MP + 2 MP Triple",
    "frontCamera": "16 MP",
    "battery": "5800 mAh",
    "charging": "35W wired",
    "os": "Android 13 (MagicOS 7.2)",
    "network": "5G / 4G LTE",
    "dimensions": "163.6 x 75.5 x 7.98 mm",
    "weight": "185 g",
    "colors": [
      "Sunrise Orange (Vegan Leather)",
      "Midnight Black",
      "Emerald Green"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/honor-x9b.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/honor-x9b.jpg"
    ],
    "imageSource": "Honor Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Honor Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/honor_x9b-12638.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Motorola",
    "model": "Edge 50 Pro",
    "series": "Edge Series",
    "modelNumber": "XT2403-2",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "pOLED, 144Hz, HDR10+, Pantone Validated",
      "resolution": "1220 x 2712 pixels"
    },
    "processor": "Snapdragon 7 Gen 3 (4 nm)",
    "gpu": "Adreno 720",
    "rearCamera": "50 MP (OIS) + 10 MP 3x Telephoto + 13 MP Ultrawide Macro",
    "frontCamera": "50 MP AF with f/1.9",
    "battery": "4500 mAh",
    "charging": "125W TurboPower wired, 50W wireless",
    "os": "Android 14 (Hello UI)",
    "network": "5G / 4G LTE / Dual SIM",
    "dimensions": "161.23 x 72.4 x 8.19 mm",
    "weight": "186 g",
    "colors": [
      "Black Beauty",
      "Luxe Lavender",
      "Moonlight Pearl"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/motorola-edge-50-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/motorola-edge-50-pro.jpg"
    ],
    "imageSource": "Motorola Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Brand Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/motorola_edge_50_pro-12909.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Huawei",
    "model": "Huawei P60 Pro",
    "series": "P Series",
    "modelNumber": "MNA-LX9",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.67 inch",
      "type": "LTPO OLED, 120Hz, Kunlun Glass",
      "resolution": "1220 x 2700 pixels"
    },
    "processor": "Snapdragon 8+ Gen 1 4G (4 nm)",
    "gpu": "Adreno 730",
    "rearCamera": "48 MP Ultra Lighting (variable f/1.4-f/4.0, OIS) + 48 MP Telephoto + 13 MP Ultrawide",
    "frontCamera": "13 MP",
    "battery": "4815 mAh",
    "charging": "88W SuperCharge, 50W wireless",
    "os": "EMUI 13.1 (HMS, no Google Mobile Services)",
    "network": "4G LTE / Dual SIM",
    "dimensions": "161.0 x 74.5 x 8.3 mm",
    "weight": "200 g",
    "colors": [
      "Rococo Pearl",
      "Black"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/huawei-p60-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/huawei-p60-pro.jpg"
    ],
    "imageSource": "Huawei Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/huawei_p60_pro-12184.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "ZTE",
    "model": "Nubia Z60 Ultra",
    "series": "Nubia Series",
    "modelNumber": "NX721J",
    "ramVariants": [
      "12GB",
      "16GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.8 inch",
      "type": "AMOLED, 120Hz, Under-Display Camera",
      "resolution": "1116 x 2480 pixels"
    },
    "processor": "Snapdragon 8 Gen 3 (4 nm)",
    "gpu": "Adreno 750",
    "rearCamera": "50 MP 35mm + 64 MP 85mm Periscope + 50 MP 18mm Ultrawide (Triple OIS)",
    "frontCamera": "12 MP Under-Display Camera",
    "battery": "6000 mAh",
    "charging": "80W wired",
    "os": "Android 14 (MyOS 14)",
    "network": "5G / 4G LTE",
    "dimensions": "164.0 x 76.4 x 8.8 mm",
    "weight": "246 g",
    "colors": [
      "Black",
      "Silver",
      "Starry Night"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/zte-nubia-z60-ultra.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/zte-nubia-z60-ultra.jpg"
    ],
    "imageSource": "Nubia ZTE Official / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/zte_nubia_z60_ultra-12741.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "itel",
    "model": "itel P55 5G",
    "series": "P Series",
    "modelNumber": "P661N",
    "ramVariants": [
      "4GB",
      "6GB"
    ],
    "storageVariants": [
      "64GB",
      "128GB"
    ],
    "display": {
      "size": "6.6 inch",
      "type": "IPS LCD, 90Hz",
      "resolution": "720 x 1612 pixels"
    },
    "processor": "MediaTek Dimensity 6080 (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "50 MP Dual AI Camera",
    "frontCamera": "8 MP",
    "battery": "5000 mAh",
    "charging": "18W fast charging",
    "os": "Android 13 (itel OS 13)",
    "network": "5G / 4G LTE",
    "dimensions": "164.0 x 75.1 x 8.4 mm",
    "weight": "190 g",
    "colors": [
      "Galaxy Blue",
      "Mint Green"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/itel-p55.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/itel-p55.jpg"
    ],
    "imageSource": "itel Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "100 Days Free Replacement + 1 Year Carlcare Warranty",
    "sourceUrl": "https://www.gsmarena.com/itel_p55_5g-12586.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Nokia",
    "model": "Nokia 105 (2023)",
    "series": "Classic Feature Phone",
    "modelNumber": "TA-1533",
    "ramVariants": [
      "4MB"
    ],
    "storageVariants": [
      "4MB internal"
    ],
    "display": {
      "size": "1.8 inch",
      "type": "TFT LCD, QQVGA",
      "resolution": "120 x 160 pixels"
    },
    "processor": "Single Core Feature Phone SoC",
    "gpu": "Embedded",
    "rearCamera": "None (Pure Keypad Feature Phone)",
    "frontCamera": "None",
    "battery": "1000 mAh removable",
    "charging": "Micro-USB standard charging",
    "os": "Series 30+",
    "network": "2G GSM (900/1800 MHz) Dual SIM",
    "dimensions": "115.07 x 49.4 x 14.45 mm",
    "weight": "78.7 g",
    "colors": [
      "Charcoal",
      "Cyan",
      "Red Terracotta"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "feature_phone",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/nokia-105-2023.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/nokia-105-2023.jpg"
    ],
    "imageSource": "HMD / Nokia Official / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Advance Telecom / Official Nokia Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/nokia_105_(2023)-12275.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Nokia",
    "model": "Nokia 3310 (2017)",
    "series": "Reborn Classic Feature Phone",
    "modelNumber": "TA-1030",
    "ramVariants": [
      "16MB"
    ],
    "storageVariants": [
      "16MB (microSD up to 32GB)"
    ],
    "display": {
      "size": "2.4 inch",
      "type": "TFT LCD, Curved window with polarized layer",
      "resolution": "240 x 320 pixels"
    },
    "processor": "Single Core Feature Phone Processor",
    "gpu": "Embedded",
    "rearCamera": "2 MP with LED flash",
    "frontCamera": "None",
    "battery": "1200 mAh removable",
    "charging": "Micro-USB",
    "os": "Nokia Series 30+",
    "network": "2G GSM Dual SIM",
    "dimensions": "115.6 x 51.0 x 12.8 mm",
    "weight": "79.6 g",
    "colors": [
      "Warm Red",
      "Yellow",
      "Dark Blue",
      "Grey"
    ],
    "launchYear": 2017,
    "pakistanAvailability": "feature_phone",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/nokia-3310-2017.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/nokia-3310-2017.jpg"
    ],
    "imageSource": "HMD / Nokia Official / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Seller Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/nokia_3310_(2017)-8597.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Sparx",
    "model": "Note 20 Pro",
    "series": "Note Series",
    "modelNumber": "SPX-N20P",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "256GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "AMOLED, 120Hz",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "MediaTek Helio G99 (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "108 MP + 5 MP + 2 MP Triple",
    "frontCamera": "24 MP",
    "battery": "5000 mAh",
    "charging": "33W Super Charge",
    "os": "Android 13",
    "network": "4G LTE / Dual SIM (Local Pakistan Assembly)",
    "dimensions": "164.5 x 75.8 x 8.0 mm",
    "weight": "194 g",
    "colors": [
      "Titanium Blue",
      "Gold Glow"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Deployers Pakistan Warranty",
    "sourceUrl": "https://sparx.pk/products/note-20-pro",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Sparx",
    "model": "Neo 7 Ultra",
    "series": "Neo Series",
    "modelNumber": "SPX-N7U",
    "ramVariants": [
      "6GB",
      "8GB"
    ],
    "storageVariants": [
      "128GB"
    ],
    "display": {
      "size": "6.52 inch",
      "type": "IPS LCD",
      "resolution": "720 x 1600 pixels"
    },
    "processor": "Unisoc T616 (12 nm)",
    "gpu": "Mali-G57 MP1",
    "rearCamera": "50 MP + 2 MP Dual AI",
    "frontCamera": "13 MP",
    "battery": "5000 mAh",
    "charging": "18W Fast Charge",
    "os": "Android 12",
    "network": "4G LTE / Dual SIM",
    "dimensions": "164.2 x 75.8 x 8.5 mm",
    "weight": "190 g",
    "colors": [
      "Starlight Gold",
      "Midnight Blue"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Deployers Pakistan Warranty",
    "sourceUrl": "https://sparx.pk/products/neo-7-ultra",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Dcode",
    "model": "Cyber 8 Pro",
    "series": "Cyber Series",
    "modelNumber": "CYB-8P",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "128GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "IPS LCD, 90Hz",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "MediaTek Helio G99 (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "64 MP + 2 MP + AI Triple",
    "frontCamera": "16 MP",
    "battery": "5000 mAh",
    "charging": "33W wired",
    "os": "Android 13",
    "network": "4G LTE / Dual SIM (Pakistan Assembled)",
    "dimensions": "168.0 x 76.5 x 8.4 mm",
    "weight": "196 g",
    "colors": [
      "Space Silver",
      "Cyber Blue"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Premier Code Pakistan Warranty",
    "sourceUrl": "https://dcode.com.pk/products/cyber-8-pro",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Dcode",
    "model": "Bold",
    "series": "Bold Series",
    "modelNumber": "DC-BOLD",
    "ramVariants": [
      "4GB",
      "6GB"
    ],
    "storageVariants": [
      "64GB",
      "128GB"
    ],
    "display": {
      "size": "6.52 inch",
      "type": "HD+ Waterdrop Display",
      "resolution": "720 x 1600 pixels"
    },
    "processor": "MediaTek Helio G35 (12 nm)",
    "gpu": "PowerVR GE8320",
    "rearCamera": "16 MP + AI Dual",
    "frontCamera": "8 MP",
    "battery": "5000 mAh",
    "charging": "10W standard",
    "os": "Android 12",
    "network": "4G LTE",
    "dimensions": "164.8 x 76.0 x 8.9 mm",
    "weight": "192 g",
    "colors": [
      "Carbon Black",
      "Forest Green"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Premier Code Pakistan Warranty",
    "sourceUrl": "https://dcode.com.pk/products/bold",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "QMobile",
    "model": "Noir LT650",
    "series": "Noir Series",
    "modelNumber": "LT650",
    "ramVariants": [
      "1GB"
    ],
    "storageVariants": [
      "8GB (microSD up to 32GB)"
    ],
    "display": {
      "size": "5.0 inch",
      "type": "IPS LCD",
      "resolution": "720 x 1280 pixels"
    },
    "processor": "MediaTek Quad-core 1.3 GHz",
    "gpu": "Mali-400 MP2",
    "rearCamera": "8 MP with LED flash",
    "frontCamera": "2 MP",
    "battery": "2300 mAh removable",
    "charging": "Micro-USB 5W",
    "os": "Android 5.1 (Lollipop)",
    "network": "4G LTE (Band 3 / Band 5) / Dual SIM",
    "dimensions": "143.0 x 71.0 x 8.3 mm",
    "weight": "142 g",
    "colors": [
      "White",
      "Black"
    ],
    "launchYear": 2016,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Historic Pakistan Model",
    "sourceUrl": "https://www.whatmobile.com.pk/Qmobile_Noir-LT650",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "QMobile",
    "model": "Noir Z14",
    "series": "Noir Z Series",
    "modelNumber": "Z14",
    "ramVariants": [
      "4GB"
    ],
    "storageVariants": [
      "32GB"
    ],
    "display": {
      "size": "5.5 inch",
      "type": "IPS LCD",
      "resolution": "1080 x 1920 pixels"
    },
    "processor": "MediaTek Helio P10 Octa-core 1.8 GHz",
    "gpu": "Mali-T860 MP2",
    "rearCamera": "13 MP with Phase Detection AF",
    "frontCamera": "8 MP with screen flash",
    "battery": "3130 mAh",
    "charging": "USB Type-C Fast Charging",
    "os": "Android 6.0 (Marshmallow) / Amigo OS",
    "network": "4G LTE Dual SIM",
    "dimensions": "153.0 x 75.3 x 7.6 mm",
    "weight": "170 g",
    "colors": [
      "Gold",
      "Silver"
    ],
    "launchYear": 2016,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Historic Pakistan Model",
    "sourceUrl": "https://www.whatmobile.com.pk/Qmobile_Noir-Z14",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "VGO TEL",
    "model": "Smart 8",
    "series": "Smart Series",
    "modelNumber": "VT-SMART8",
    "ramVariants": [
      "3GB",
      "4GB"
    ],
    "storageVariants": [
      "64GB"
    ],
    "display": {
      "size": "6.52 inch",
      "type": "IPS LCD HD+ Waterdrop",
      "resolution": "720 x 1600 pixels"
    },
    "processor": "Quad-core 1.6 GHz Cortex-A53",
    "gpu": "IMG GE8300",
    "rearCamera": "13 MP + VGA Dual",
    "frontCamera": "5 MP",
    "battery": "5000 mAh",
    "charging": "10W standard",
    "os": "Android 12 (Go edition)",
    "network": "4G LTE / Dual SIM (Pakistan Assembled)",
    "dimensions": "165.2 x 76.4 x 9.1 mm",
    "weight": "198 g",
    "colors": [
      "Black",
      "Blue"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Digicom Official Warranty",
    "sourceUrl": "https://vgotel.com/products/smart-8",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "GFive",
    "model": "President G6",
    "series": "President Series",
    "modelNumber": "G6",
    "ramVariants": [
      "1GB"
    ],
    "storageVariants": [
      "4GB (microSD up to 32GB)"
    ],
    "display": {
      "size": "5.0 inch",
      "type": "IPS LCD",
      "resolution": "540 x 960 pixels (qHD)"
    },
    "processor": "MediaTek MT6582 Quad-core 1.3 GHz",
    "gpu": "Mali-400 MP2",
    "rearCamera": "8 MP with LED Flash",
    "frontCamera": "2 MP",
    "battery": "2000 mAh removable",
    "charging": "Micro-USB 5W",
    "os": "Android 4.2.2 (Jelly Bean)",
    "network": "3G HSPA+ / 2G Dual SIM",
    "dimensions": "144.0 x 72.0 x 8.8 mm",
    "weight": "150 g",
    "colors": [
      "Black",
      "White"
    ],
    "launchYear": 2014,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Historic Pakistan Model",
    "sourceUrl": "https://www.whatmobile.com.pk/GFive_President-G6",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Voice",
    "model": "Voice V20",
    "series": "V Series",
    "modelNumber": "V-20",
    "ramVariants": [
      "512MB"
    ],
    "storageVariants": [
      "4GB (microSD up to 32GB)"
    ],
    "display": {
      "size": "4.0 inch",
      "type": "TFT Capacitive Touchscreen",
      "resolution": "480 x 800 pixels"
    },
    "processor": "Dual-core 1.0 GHz",
    "gpu": "Mali-400",
    "rearCamera": "3.2 MP with LED flash",
    "frontCamera": "VGA 0.3 MP",
    "battery": "1400 mAh removable",
    "charging": "Micro-USB 5W",
    "os": "Android 4.2 (Jelly Bean)",
    "network": "3G HSDPA / 2G Dual SIM",
    "dimensions": "124.0 x 64.0 x 10.5 mm",
    "weight": "125 g",
    "colors": [
      "Black",
      "White"
    ],
    "launchYear": 2014,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Historic Pakistan Model",
    "sourceUrl": "https://www.whatmobile.com.pk/Voice_V20",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Rivo",
    "model": "Rhythm RX40",
    "series": "Rhythm Series",
    "modelNumber": "RX40",
    "ramVariants": [
      "512MB"
    ],
    "storageVariants": [
      "4GB (microSD up to 32GB)"
    ],
    "display": {
      "size": "4.0 inch",
      "type": "IPS LCD",
      "resolution": "480 x 800 pixels"
    },
    "processor": "Quad-core 1.3 GHz Cortex-A7",
    "gpu": "Mali-400",
    "rearCamera": "5 MP with LED Flash",
    "frontCamera": "VGA",
    "battery": "1450 mAh removable",
    "charging": "Micro-USB",
    "os": "Android 4.4.2 (KitKat)",
    "network": "3G / 2G Dual SIM",
    "dimensions": "125.0 x 64.5 x 10.2 mm",
    "weight": "128 g",
    "colors": [
      "Black",
      "White"
    ],
    "launchYear": 2015,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Historic Pakistan Model",
    "sourceUrl": "https://www.whatmobile.com.pk/Rivo_Rhythm-RX40",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Haier",
    "model": "Esteem L50",
    "series": "Esteem 4G Series",
    "modelNumber": "L50",
    "ramVariants": [
      "1GB"
    ],
    "storageVariants": [
      "8GB (microSD up to 32GB)"
    ],
    "display": {
      "size": "5.0 inch",
      "type": "IPS LCD HD",
      "resolution": "720 x 1280 pixels"
    },
    "processor": "Qualcomm Snapdragon 410 Quad-core 1.2 GHz",
    "gpu": "Adreno 306",
    "rearCamera": "8 MP with LED flash",
    "frontCamera": "2 MP",
    "battery": "2000 mAh removable",
    "charging": "Micro-USB",
    "os": "Android 4.4 (KitKat)",
    "network": "4G LTE / Dual SIM (Haier Pakistan Mobile Division)",
    "dimensions": "142.5 x 71.5 x 8.6 mm",
    "weight": "145 g",
    "colors": [
      "Black",
      "White",
      "Gold"
    ],
    "launchYear": 2015,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Historic Pakistan Model",
    "sourceUrl": "https://www.whatmobile.com.pk/Haier_Esteem-L50",
    "verificationDate": "2026-12-08"
  }
];

// server/mobileDiscoveryBackend.ts
var import_node_net = require("node:net");
var import_promises = __toESM(require("node:dns/promises"), 1);
var import_express = __toESM(require("express"), 1);
var import_genai = require("@google/genai");

// server/aiVault.ts
var import_node_crypto = __toESM(require("node:crypto"), 1);
var import_node_fs = __toESM(require("node:fs"), 1);
var import_node_os = __toESM(require("node:os"), 1);
var import_node_path = __toESM(require("node:path"), 1);
var VERIFIED_GEMINI_MODELS = [
  {
    id: "gemini-3.1-flash-lite-image",
    displayName: "Nano Banana 2 Lite",
    aliasLabel: "Nano Banana 2 Lite (Default Primary \xB7 Fast & Economical)",
    capability: "image",
    qualityTier: "lite",
    description: "Safest verified general text-to-image generation & quick photo editing (1:1, 3:4, 4:3, 9:16, 16:9).",
    paidKeyRequired: true,
    defaultEnabled: true,
    priority: 1
  },
  {
    id: "gemini-nano-banana-2.1",
    displayName: "Nano Banana 2.1",
    aliasLabel: "Nano Banana 2.1 (1K\u20134K & Search)",
    capability: "image",
    qualityTier: "standard",
    description: "High-resolution 1K\u20134K image generation, extended ratios & Search grounding.",
    paidKeyRequired: true,
    defaultEnabled: true,
    priority: 2
  },
  {
    id: "gemini-3-pro-image",
    displayName: "Nano Banana Pro",
    aliasLabel: "Nano Banana Pro (Premium 1K\u20134K Studio)",
    capability: "image",
    qualityTier: "pro",
    description: "Premium studio photography, accurate text rendering & multi-reference edits.",
    paidKeyRequired: true,
    defaultEnabled: true,
    priority: 3
  },
  {
    id: "gemini-3.1-flash-image",
    displayName: "Nano Banana 2",
    aliasLabel: "Nano Banana 2 (Optional \xB7 Unverified Pending Live Check)",
    capability: "image",
    qualityTier: "standard",
    description: "Optional unverified alias; disabled by default until confirmed active via live Google models API.",
    paidKeyRequired: true,
    defaultEnabled: false,
    priority: 4
  },
  {
    id: "gemini-2.5-flash-image",
    displayName: "Nano Banana (2.5)",
    aliasLabel: "Nano Banana Classic (2.5 Flash Image)",
    capability: "image",
    qualityTier: "lite",
    description: "Classic Gemini 2.5 Flash native image generation & editing fallback.",
    paidKeyRequired: true,
    defaultEnabled: false,
    priority: 5
  },
  {
    id: "gemini-3.1-pro-preview",
    displayName: "Gemini 3.1 Pro",
    aliasLabel: "Gemini 3.1 Pro (Preferred AI Assistant)",
    capability: "text",
    description: "Preferred model for AI chat, Q&A, reasoning, text generation & voice-transcribed text requests (v1beta).",
    paidKeyRequired: true,
    defaultEnabled: true,
    priority: 1,
    apiVersion: "v1beta"
  },
  {
    id: "gemini-3.8-flash",
    displayName: "Gemini 3.8 Flash",
    aliasLabel: "Gemini 3.8 Flash (Assistant Fallback)",
    capability: "text",
    description: "Balanced high-speed multimodal & general assistant fallback.",
    paidKeyRequired: false,
    defaultEnabled: true,
    priority: 2
  },
  {
    id: "gemini-3.5-flash",
    displayName: "Gemini 3.5 Flash",
    aliasLabel: "Gemini 3.5 Flash (Assistant Fallback)",
    capability: "text",
    description: "Reliable Flash-class text generation fallback.",
    paidKeyRequired: false,
    defaultEnabled: true,
    priority: 3
  },
  {
    id: "gemini-3.1-flash-lite",
    displayName: "Gemini 3.1 Flash Lite",
    aliasLabel: "Flash Lite (Fast Text & Diagnostics)",
    capability: "text",
    description: "Ultra-fast text generation fallback & live API key diagnostics.",
    paidKeyRequired: false,
    defaultEnabled: true,
    priority: 4
  },
  {
    id: "gemini-omni-1.2-flash",
    displayName: "Gemini Omni 1.2 Flash",
    aliasLabel: "Gemini Omni 1.2 Flash (Video AI Only)",
    capability: "omni",
    supportsVideoGeneration: true,
    supportsImageToVideo: true,
    supportsVideoEditing: true,
    description: "Exclusive Video AI for text-to-video, image-to-video & video editing via v1beta Interactions API. Never used for photos.",
    paidKeyRequired: true,
    defaultEnabled: true,
    priority: 1,
    apiVersion: "v1beta"
  },
  {
    id: "gemini-omni-1.1-flash",
    displayName: "Gemini Omni 1.1 Flash",
    aliasLabel: "Gemini Omni 1.1 Flash (Legacy Video Fallback)",
    capability: "omni",
    supportsVideoGeneration: true,
    supportsImageToVideo: true,
    supportsVideoEditing: true,
    description: "Optional legacy Omni Video fallback if enabled and verified on project key (v1beta).",
    paidKeyRequired: true,
    defaultEnabled: false,
    priority: 2,
    apiVersion: "v1beta"
  }
];
var VERIFIED_FAL_MODELS = [
  {
    id: "fal-ai/flux/schnell",
    displayName: "FLUX.1 Schnell (Fast Image)",
    capability: "image",
    description: "Ultra-fast 4-step text-to-image generation on fal.ai.",
    defaultEnabled: true,
    supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4"]
  },
  {
    id: "fal-ai/flux/dev",
    displayName: "FLUX.1 Dev (High Quality)",
    capability: "image",
    description: "High-detail image generation fallback on fal.ai.",
    defaultEnabled: true,
    supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4"]
  },
  {
    id: "fal-ai/flux/dev/image-to-image",
    displayName: "FLUX.1 Dev (Image-to-Image Edit)",
    capability: "image_edit",
    description: "Restyle & image-to-image editing with uploaded source photos.",
    defaultEnabled: true,
    maxInputImageMb: 10,
    requiresSourceImage: true,
    supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4"]
  },
  {
    id: "fal-ai/flux-kontext/pro",
    displayName: "FLUX Kontext Pro (Instruction Edit)",
    capability: "image_edit",
    description: "Instruction-guided precision photo editing on fal.ai.",
    defaultEnabled: true,
    maxInputImageMb: 10,
    requiresSourceImage: true,
    supportedAspectRatios: ["1:1", "16:9", "9:16", "4:3", "3:4"]
  },
  {
    id: "fal-ai/wan/v2.1/1.3b/text-to-video",
    displayName: "Wan 2.1 Fast Text-to-Video",
    capability: "video",
    description: "Fast text-to-video generation on fal.ai queue.",
    defaultEnabled: true,
    supportedAspectRatios: ["16:9", "9:16"],
    supportedDurations: ["5s"]
  },
  {
    id: "fal-ai/kling-video/v2.1/standard/text-to-video",
    displayName: "Kling 2.1 Text-to-Video",
    capability: "video",
    description: "Cinematic text-to-video fallback on fal.ai.",
    defaultEnabled: true,
    supportedAspectRatios: ["16:9", "9:16"],
    supportedDurations: ["5s", "10s"]
  },
  {
    id: "fal-ai/kling-video/v2.1/standard/image-to-video",
    displayName: "Kling 2.1 Image-to-Video",
    capability: "image_to_video",
    description: "Animate a source still photo into video via fal.ai.",
    defaultEnabled: true,
    maxInputImageMb: 10,
    requiresSourceImage: true,
    supportedAspectRatios: ["16:9", "9:16"],
    supportedDurations: ["5s", "10s"]
  }
];
var VAULT_BASE_DIR = import_node_path.default.resolve(
  process.env.AI_VAULT_DIR?.trim() || (process.env.VERCEL ? import_node_os.default.tmpdir() : process.cwd())
);
var VAULT_FILE_PATH = import_node_path.default.join(VAULT_BASE_DIR, ".king-ai-vault.enc.json");
var VAULT_KEY_PATH = import_node_path.default.join(VAULT_BASE_DIR, ".king-ai-vault.key");
var CURRENT_MODEL_CONFIG_VERSION = 3;
var DEFAULT_MODEL_CONFIG = {
  configVersion: CURRENT_MODEL_CONFIG_VERSION,
  enabledModels: Object.fromEntries(
    VERIFIED_GEMINI_MODELS.map((m) => [m.id, m.defaultEnabled])
  ),
  primaryImageModel: "gemini-3.1-flash-lite-image",
  primaryTextModel: "gemini-3.1-pro-preview",
  primaryVideoModel: "gemini-omni-1.2-flash",
  imageSelectionPolicy: "balanced",
  enableAutoRouting: true,
  enableKeyFallback: true,
  enableModelFallback: true
};
var DEFAULT_FAL_CONFIG = {
  enableFalKeyFallback: true,
  enableFalImageFallback: true,
  enableFalVideoFallback: true,
  preferFalForVideo: false,
  maxConcurrentPerKey: 2,
  requestTimeoutSec: 45,
  maxQueueWaitSec: 45,
  primaryFalImageModel: "fal-ai/flux/schnell",
  primaryFalImageEditModel: "fal-ai/flux/dev/image-to-image",
  primaryFalVideoModel: "fal-ai/wan/v2.1/1.3b/text-to-video",
  primaryFalImageToVideoModel: "fal-ai/kling-video/v2.1/standard/image-to-video"
};
var UPSTASH_VAULT_REDIS_KEY = "king:ai_vault:v1";
var REMOTE_SYNC_TTL_MS = 2e3;
var memoryKeyBuffer = null;
function getVaultEncryptionKey() {
  const envSecret = (process.env.AI_VAULT_SECRET || process.env.SESSION_SECRET || "").trim();
  if (envSecret) {
    return import_node_crypto.default.createHash("sha256").update(`king-ai-vault:${envSecret}`).digest();
  }
  try {
    if (import_node_fs.default.existsSync(VAULT_KEY_PATH)) {
      const hex = import_node_fs.default.readFileSync(VAULT_KEY_PATH, "utf8").trim();
      if (/^[0-9a-f]{64}$/i.test(hex)) {
        return Buffer.from(hex, "hex");
      }
    }
    import_node_fs.default.mkdirSync(VAULT_BASE_DIR, { recursive: true });
    const generated = import_node_crypto.default.randomBytes(32);
    import_node_fs.default.writeFileSync(VAULT_KEY_PATH, generated.toString("hex"), { mode: 384 });
    return generated;
  } catch {
    if (!memoryKeyBuffer) {
      memoryKeyBuffer = import_node_crypto.default.randomBytes(32);
    }
    return memoryKeyBuffer;
  }
}
function decryptText(serialized) {
  const parsed = JSON.parse(serialized);
  const key = getVaultEncryptionKey();
  const decipher = import_node_crypto.default.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(parsed.iv, "base64")
  );
  decipher.setAuthTag(Buffer.from(parsed.tag, "base64"));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(parsed.d, "base64")),
    decipher.final()
  ]);
  return plain.toString("utf8");
}
function normalizeProjectId(raw) {
  if (typeof raw !== "string") return void 0;
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
  return cleaned || void 0;
}
function createDefaultVaultData() {
  return {
    keys: [],
    envOverrides: {},
    projectHealth: {},
    modelConfig: {
      ...DEFAULT_MODEL_CONFIG,
      enabledModels: { ...DEFAULT_MODEL_CONFIG.enabledModels }
    },
    falKeys: [],
    falEnvOverrides: {},
    falModelHealth: {},
    falConfig: { ...DEFAULT_FAL_CONFIG }
  };
}
var inMemoryFallbackVault = null;
var lastRemoteSyncAt = 0;
var lastSuccessfulRemoteSyncAt;
var lastRemoteSyncError;
var lastDecryptionError;
var inFlightRemoteSync = null;
var pendingRemoteWrites = [];
function normalizePlainVaultData(parsed) {
  const defaults = createDefaultVaultData();
  const rawCfg = parsed.modelConfig || {};
  const rawVersion = Number(rawCfg.configVersion || 0);
  const isLegacyConfigVersion = rawVersion < CURRENT_MODEL_CONFIG_VERSION;
  const mergedEnabledModels = {
    ...defaults.modelConfig.enabledModels,
    ...rawCfg.enabledModels || {}
  };
  if (rawVersion < 2) {
    mergedEnabledModels["gemini-3.1-pro-preview"] = true;
    mergedEnabledModels["gemini-omni-1.2-flash"] = true;
  }
  if (isLegacyConfigVersion) {
    mergedEnabledModels["gemini-3.1-flash-lite-image"] = true;
    mergedEnabledModels["gemini-nano-banana-2.1"] = true;
    mergedEnabledModels["gemini-3.1-flash-image"] = false;
  }
  const resolvedPrimaryImage = rawCfg.primaryImageModel && VERIFIED_GEMINI_MODELS.some((m) => m.id === rawCfg.primaryImageModel && m.capability === "image") ? rawVersion < 3 && rawCfg.primaryImageModel === "gemini-3.1-flash-image" ? defaults.modelConfig.primaryImageModel : rawCfg.primaryImageModel : defaults.modelConfig.primaryImageModel;
  const resolvedPrimaryText = rawCfg.primaryTextModel && VERIFIED_GEMINI_MODELS.some((m) => m.id === rawCfg.primaryTextModel && m.capability === "text") ? rawVersion < 2 && rawCfg.primaryTextModel === "gemini-3.1-flash-lite" ? defaults.modelConfig.primaryTextModel : rawCfg.primaryTextModel : defaults.modelConfig.primaryTextModel;
  const resolvedPrimaryVideo = rawCfg.primaryVideoModel && VERIFIED_GEMINI_MODELS.some((m) => m.id === rawCfg.primaryVideoModel && m.capability === "omni") ? rawCfg.primaryVideoModel : defaults.modelConfig.primaryVideoModel;
  const validPolicies = /* @__PURE__ */ new Set([
    "balanced",
    "economy_first",
    "quality_first",
    "manual_primary"
  ]);
  const resolvedPolicy = rawCfg.imageSelectionPolicy && validPolicies.has(rawCfg.imageSelectionPolicy) ? rawCfg.imageSelectionPolicy : defaults.modelConfig.imageSelectionPolicy;
  const rawFalCfg = parsed.falConfig || {};
  const validFalIds = new Set(VERIFIED_FAL_MODELS.map((m) => m.id));
  return {
    keys: Array.isArray(parsed.keys) ? parsed.keys : [],
    envOverrides: parsed.envOverrides && typeof parsed.envOverrides === "object" ? parsed.envOverrides : {},
    projectHealth: parsed.projectHealth && typeof parsed.projectHealth === "object" ? parsed.projectHealth : {},
    modelConfig: {
      configVersion: CURRENT_MODEL_CONFIG_VERSION,
      enabledModels: mergedEnabledModels,
      primaryImageModel: resolvedPrimaryImage,
      primaryTextModel: resolvedPrimaryText,
      primaryVideoModel: resolvedPrimaryVideo,
      imageSelectionPolicy: resolvedPolicy,
      enableAutoRouting: typeof rawCfg.enableAutoRouting === "boolean" ? rawCfg.enableAutoRouting : defaults.modelConfig.enableAutoRouting,
      enableKeyFallback: typeof rawCfg.enableKeyFallback === "boolean" ? rawCfg.enableKeyFallback : defaults.modelConfig.enableKeyFallback,
      enableModelFallback: typeof rawCfg.enableModelFallback === "boolean" ? rawCfg.enableModelFallback : defaults.modelConfig.enableModelFallback
    },
    falKeys: Array.isArray(parsed.falKeys) ? parsed.falKeys : [],
    falEnvOverrides: parsed.falEnvOverrides && typeof parsed.falEnvOverrides === "object" ? parsed.falEnvOverrides : {},
    falModelHealth: parsed.falModelHealth && typeof parsed.falModelHealth === "object" ? parsed.falModelHealth : {},
    falConfig: {
      enableFalKeyFallback: typeof rawFalCfg.enableFalKeyFallback === "boolean" ? rawFalCfg.enableFalKeyFallback : DEFAULT_FAL_CONFIG.enableFalKeyFallback,
      enableFalImageFallback: typeof rawFalCfg.enableFalImageFallback === "boolean" ? rawFalCfg.enableFalImageFallback : DEFAULT_FAL_CONFIG.enableFalImageFallback,
      enableFalVideoFallback: typeof rawFalCfg.enableFalVideoFallback === "boolean" ? rawFalCfg.enableFalVideoFallback : DEFAULT_FAL_CONFIG.enableFalVideoFallback,
      preferFalForVideo: typeof rawFalCfg.preferFalForVideo === "boolean" ? rawFalCfg.preferFalForVideo : DEFAULT_FAL_CONFIG.preferFalForVideo,
      maxConcurrentPerKey: typeof rawFalCfg.maxConcurrentPerKey === "number" && Number.isFinite(rawFalCfg.maxConcurrentPerKey) ? Math.max(1, Math.min(10, Math.round(rawFalCfg.maxConcurrentPerKey))) : DEFAULT_FAL_CONFIG.maxConcurrentPerKey,
      requestTimeoutSec: typeof rawFalCfg.requestTimeoutSec === "number" && Number.isFinite(rawFalCfg.requestTimeoutSec) ? Math.max(10, Math.min(180, Math.round(rawFalCfg.requestTimeoutSec))) : DEFAULT_FAL_CONFIG.requestTimeoutSec,
      maxQueueWaitSec: typeof rawFalCfg.maxQueueWaitSec === "number" && Number.isFinite(rawFalCfg.maxQueueWaitSec) ? Math.max(15, Math.min(240, Math.round(rawFalCfg.maxQueueWaitSec))) : DEFAULT_FAL_CONFIG.maxQueueWaitSec,
      primaryFalImageModel: rawFalCfg.primaryFalImageModel && validFalIds.has(rawFalCfg.primaryFalImageModel) ? rawFalCfg.primaryFalImageModel : DEFAULT_FAL_CONFIG.primaryFalImageModel,
      primaryFalImageEditModel: rawFalCfg.primaryFalImageEditModel && validFalIds.has(rawFalCfg.primaryFalImageEditModel) ? rawFalCfg.primaryFalImageEditModel : DEFAULT_FAL_CONFIG.primaryFalImageEditModel,
      primaryFalVideoModel: rawFalCfg.primaryFalVideoModel && validFalIds.has(rawFalCfg.primaryFalVideoModel) ? rawFalCfg.primaryFalVideoModel : DEFAULT_FAL_CONFIG.primaryFalVideoModel,
      primaryFalImageToVideoModel: rawFalCfg.primaryFalImageToVideoModel && validFalIds.has(rawFalCfg.primaryFalImageToVideoModel) ? rawFalCfg.primaryFalImageToVideoModel : DEFAULT_FAL_CONFIG.primaryFalImageToVideoModel
    }
  };
}
function decryptVaultWrapper(wrapper) {
  const key = getVaultEncryptionKey();
  const decipher = import_node_crypto.default.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(wrapper.iv, "base64")
  );
  decipher.setAuthTag(Buffer.from(wrapper.tag, "base64"));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(wrapper.ciphertext, "base64")),
    decipher.final()
  ]).toString("utf8");
  return normalizePlainVaultData(JSON.parse(plain));
}
function encryptVaultWrapper(data) {
  const key = getVaultEncryptionKey();
  const iv = import_node_crypto.default.randomBytes(12);
  const cipher = import_node_crypto.default.createCipheriv("aes-256-gcm", key, iv);
  const plain = JSON.stringify(data);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    version: 1,
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    ciphertext: ciphertext.toString("base64")
  };
}
async function fetchRemoteUpstashVault(upstash) {
  const resp = await fetch(
    `${upstash.url}/get/${encodeURIComponent(UPSTASH_VAULT_REDIS_KEY)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${upstash.token}`
      }
    }
  );
  if (!resp.ok) {
    throw new Error(`Upstash Redis GET failed with HTTP ${resp.status}.`);
  }
  const body = await resp.json();
  if (body?.error) {
    throw new Error(`Upstash Redis error: ${body.error}`);
  }
  if (!body?.result || typeof body.result !== "string") {
    return { found: false };
  }
  const wrapper = JSON.parse(body.result);
  if (!wrapper?.iv || !wrapper?.tag || !wrapper?.ciphertext) {
    throw new Error("Malformed encrypted vault payload in Upstash Redis.");
  }
  const decrypted = decryptVaultWrapper(wrapper);
  return { found: true, vault: decrypted };
}
async function syncVaultFromRemote(force = false) {
  const upstash = getUpstashConfig();
  if (!upstash.configured) return;
  if (pendingRemoteWrites.length > 0) {
    await flushRemoteVaultWrites();
  }
  const now = Date.now();
  if (!force && inMemoryFallbackVault && now - lastRemoteSyncAt < REMOTE_SYNC_TTL_MS) {
    return;
  }
  if (!force && inFlightRemoteSync) {
    return inFlightRemoteSync;
  }
  const run = (async () => {
    try {
      const remote = await fetchRemoteUpstashVault(upstash);
      if (!remote.found) {
        if (!inMemoryFallbackVault) {
          inMemoryFallbackVault = createDefaultVaultData();
        }
        lastRemoteSyncError = void 0;
        lastDecryptionError = void 0;
        lastRemoteSyncAt = Date.now();
        lastSuccessfulRemoteSyncAt = Date.now();
        return;
      }
      if (remote.vault) {
        inMemoryFallbackVault = remote.vault;
        lastRemoteSyncError = void 0;
        lastDecryptionError = void 0;
        lastRemoteSyncAt = Date.now();
        lastSuccessfulRemoteSyncAt = Date.now();
      }
    } catch (err) {
      const msg = scrubSecretText(String(err?.message || "Failed to sync encrypted AI Vault from Upstash Redis."));
      if (msg.toLowerCase().includes("authenticate") || msg.toLowerCase().includes("unsupported state") || msg.toLowerCase().includes("malformed encrypted vault") || msg.toLowerCase().includes("json")) {
        lastDecryptionError = "Encrypted Upstash vault could not be decrypted with current AI_VAULT_SECRET.";
        lastRemoteSyncError = void 0;
      } else {
        lastRemoteSyncError = msg;
      }
    } finally {
      inFlightRemoteSync = null;
    }
  })();
  inFlightRemoteSync = run;
  return run;
}
async function flushRemoteVaultWrites(options) {
  if (pendingRemoteWrites.length === 0) return;
  const batch = pendingRemoteWrites.splice(0, pendingRemoteWrites.length);
  const results = await Promise.allSettled(batch.map((w) => w.promise));
  if (options?.throwOnError) {
    const firstRejected = results.find((r) => r.status === "rejected");
    if (firstRejected) {
      throw firstRejected.reason instanceof Error ? firstRejected.reason : new Error(String(firstRejected.reason || "Failed to persist AI Vault to Upstash Redis."));
    }
  }
}
function mergeHealthDeltaIntoRemoteVault(remote, local, delta) {
  const merged = {
    keys: remote.keys.map((k) => ({ ...k })),
    envOverrides: { ...remote.envOverrides },
    projectHealth: { ...remote.projectHealth },
    modelConfig: remote.modelConfig,
    falKeys: remote.falKeys.map((k) => ({ ...k })),
    falEnvOverrides: { ...remote.falEnvOverrides },
    falModelHealth: { ...remote.falModelHealth },
    falConfig: remote.falConfig
  };
  if (delta.provider === "fal") {
    if (delta.keyId) {
      if (delta.keyId.startsWith("env_")) {
        const localOv = local.falEnvOverrides[delta.keyId];
        if (localOv) {
          const remoteOv = merged.falEnvOverrides[delta.keyId];
          merged.falEnvOverrides[delta.keyId] = {
            ...remoteOv || localOv,
            status: localOv.status,
            quotaScope: localOv.quotaScope,
            failureCount: localOv.failureCount,
            consecutiveFailures: localOv.consecutiveFailures,
            lastError: localOv.lastError,
            lastTestedAt: localOv.lastTestedAt,
            cooldownUntil: localOv.cooldownUntil
          };
        }
      } else {
        const localRec = local.falKeys.find((k) => k.id === delta.keyId);
        const remoteIdx = merged.falKeys.findIndex((k) => k.id === delta.keyId);
        if (localRec && remoteIdx !== -1) {
          const remoteRec = merged.falKeys[remoteIdx];
          merged.falKeys[remoteIdx] = {
            ...remoteRec,
            status: localRec.status,
            quotaScope: localRec.quotaScope,
            failureCount: localRec.failureCount,
            consecutiveFailures: localRec.consecutiveFailures,
            lastError: localRec.lastError,
            lastTestedAt: localRec.lastTestedAt,
            cooldownUntil: localRec.cooldownUntil,
            updatedAt: localRec.updatedAt
          };
        }
      }
    }
    if (delta.falModelId && local.falModelHealth[delta.falModelId]) {
      merged.falModelHealth[delta.falModelId] = { ...local.falModelHealth[delta.falModelId] };
    }
    return merged;
  }
  if (delta.keyId) {
    if (delta.keyId.startsWith("env_")) {
      const localOv = local.envOverrides[delta.keyId];
      if (localOv) {
        const remoteOv = merged.envOverrides[delta.keyId];
        merged.envOverrides[delta.keyId] = {
          ...remoteOv || localOv,
          status: localOv.status,
          quotaScope: localOv.quotaScope,
          lastError: localOv.lastError,
          lastTestedAt: localOv.lastTestedAt,
          cooldownUntil: localOv.cooldownUntil
        };
      }
    } else {
      const localRec = local.keys.find((k) => k.id === delta.keyId);
      const remoteIdx = merged.keys.findIndex((k) => k.id === delta.keyId);
      if (localRec && remoteIdx !== -1) {
        const remoteRec = merged.keys[remoteIdx];
        merged.keys[remoteIdx] = {
          ...remoteRec,
          status: localRec.status,
          quotaScope: localRec.quotaScope,
          lastError: localRec.lastError,
          lastTestedAt: localRec.lastTestedAt,
          cooldownUntil: localRec.cooldownUntil,
          updatedAt: localRec.updatedAt
        };
      }
    }
  }
  if (delta.projectId && local.projectHealth[delta.projectId]) {
    merged.projectHealth[delta.projectId] = { ...local.projectHealth[delta.projectId] };
  }
  return merged;
}
async function writeUpstashSet(upstash, serialized) {
  const res = await fetch(upstash.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${upstash.token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(["SET", UPSTASH_VAULT_REDIS_KEY, serialized])
  });
  if (!res.ok) {
    throw new Error(`Upstash Redis SET failed with HTTP ${res.status}.`);
  }
  const data = await res.json().catch(() => ({}));
  if (data?.error) {
    throw new Error(`Upstash Redis SET error: ${data.error}`);
  }
  lastRemoteSyncAt = Date.now();
  lastSuccessfulRemoteSyncAt = Date.now();
  lastRemoteSyncError = void 0;
}
function readVaultData() {
  const upstash = getUpstashConfig();
  if (upstash.configured && inMemoryFallbackVault) {
    return inMemoryFallbackVault;
  }
  try {
    if (!import_node_fs.default.existsSync(VAULT_FILE_PATH)) {
      return inMemoryFallbackVault || createDefaultVaultData();
    }
    const rawFile = import_node_fs.default.readFileSync(VAULT_FILE_PATH, "utf8");
    const wrapper = JSON.parse(rawFile);
    const normalized = decryptVaultWrapper(wrapper);
    inMemoryFallbackVault = normalized;
    return normalized;
  } catch {
    return inMemoryFallbackVault || createDefaultVaultData();
  }
}
function writeVaultData(data, options) {
  const upstash = getUpstashConfig();
  const hasEnvSecret = Boolean((process.env.AI_VAULT_SECRET || process.env.SESSION_SECRET || "").trim());
  const isVercel = Boolean(process.env.VERCEL);
  if (options?.strictRemoteSecret) {
    if (isVercel && !upstash.configured) {
      throw new Error(
        "Persistent serverless vault storage is not configured on Vercel. Add UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, and AI_VAULT_SECRET in Vercel Environment Variables once so Admin Panel keys persist across instances."
      );
    }
    if (upstash.configured && !hasEnvSecret) {
      throw new Error("AI_VAULT_SECRET environment variable is required to encrypt keys into Upstash Redis.");
    }
    if (upstash.configured && lastDecryptionError) {
      throw new Error(
        "Remote encrypted vault could not be decrypted with current AI_VAULT_SECRET. Restore the original AI_VAULT_SECRET before modifying keys so existing vault data is not overwritten."
      );
    }
  }
  inMemoryFallbackVault = data;
  const payload = encryptVaultWrapper(data);
  const serialized = JSON.stringify(payload);
  try {
    import_node_fs.default.mkdirSync(VAULT_BASE_DIR, { recursive: true });
    import_node_fs.default.writeFileSync(VAULT_FILE_PATH, serialized, { mode: 384 });
  } catch {
  }
  if (upstash.configured && hasEnvSecret) {
    const strict = Boolean(options?.strictRemoteSecret);
    const writePromise = (async () => {
      try {
        if (!strict && options?.healthDelta) {
          if (lastDecryptionError) return;
          try {
            const remote = await fetchRemoteUpstashVault(upstash);
            if (remote.found && remote.vault) {
              const merged = mergeHealthDeltaIntoRemoteVault(remote.vault, data, options.healthDelta);
              inMemoryFallbackVault = merged;
              const mergedSerialized = JSON.stringify(encryptVaultWrapper(merged));
              await writeUpstashSet(upstash, mergedSerialized);
              return;
            }
          } catch {
          }
        }
        await writeUpstashSet(upstash, serialized);
      } catch (err) {
        const msg = scrubSecretText(String(err?.message || "Failed to persist AI Vault to Upstash Redis."));
        lastRemoteSyncError = msg;
        if (strict) {
          throw new Error(msg);
        }
      }
    })();
    pendingRemoteWrites.push({ promise: writePromise, strict });
  }
}
var ENV_KEY_SLOT_NAMES = [
  { id: "env_GEMINI_API_KEY", envVarName: "GEMINI_API_KEY", label: "Server Runtime Secret (GEMINI_API_KEY)", defaultPriority: 10, slotIndex: 0 },
  { id: "env_GEMINI_API_KEY_1", envVarName: "GEMINI_API_KEY_1", label: "Server Secret Slot 1 (GEMINI_API_KEY_1)", defaultPriority: 11, slotIndex: 1 },
  { id: "env_GEMINI_API_KEY_2", envVarName: "GEMINI_API_KEY_2", label: "Server Secret Slot 2 (GEMINI_API_KEY_2)", defaultPriority: 12, slotIndex: 2 },
  { id: "env_GEMINI_API_KEY_3", envVarName: "GEMINI_API_KEY_3", label: "Server Secret Slot 3 (GEMINI_API_KEY_3)", defaultPriority: 13, slotIndex: 3 },
  { id: "env_GEMINI_API_KEY_4", envVarName: "GEMINI_API_KEY_4", label: "Server Secret Slot 4 (GEMINI_API_KEY_4)", defaultPriority: 14, slotIndex: 4 },
  { id: "env_GEMINI_API_KEY_5", envVarName: "GEMINI_API_KEY_5", label: "Server Secret Slot 5 (GEMINI_API_KEY_5)", defaultPriority: 15, slotIndex: 5 },
  { id: "env_GEMINI_API_KEY_6", envVarName: "GEMINI_API_KEY_6", label: "Server Secret Slot 6 (GEMINI_API_KEY_6)", defaultPriority: 16, slotIndex: 6 },
  { id: "env_GEMINI_API_KEY_7", envVarName: "GEMINI_API_KEY_7", label: "Server Secret Slot 7 (GEMINI_API_KEY_7)", defaultPriority: 17, slotIndex: 7 },
  { id: "env_GEMINI_API_KEY_8", envVarName: "GEMINI_API_KEY_8", label: "Server Secret Slot 8 (GEMINI_API_KEY_8)", defaultPriority: 18, slotIndex: 8 }
];
var FAL_ENV_KEY_SLOT_NAMES = [
  { id: "env_FAL_KEY", envVarName: "FAL_KEY", label: "Server Runtime Secret (FAL_KEY)", defaultPriority: 10 },
  { id: "env_FAL_KEY_1", envVarName: "FAL_KEY_1", label: "Server fal.ai Slot 1 (FAL_KEY_1)", defaultPriority: 11 },
  { id: "env_FAL_KEY_2", envVarName: "FAL_KEY_2", label: "Server fal.ai Slot 2 (FAL_KEY_2)", defaultPriority: 12 },
  { id: "env_FAL_KEY_3", envVarName: "FAL_KEY_3", label: "Server fal.ai Slot 3 (FAL_KEY_3)", defaultPriority: 13 }
];
function scrubSecretText(text) {
  let sanitized = String(text || "");
  sanitized = sanitized.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_API_KEY]");
  sanitized = sanitized.replace(/\bfal_[0-9A-Za-z_-]{16,}/g, "[REDACTED_FAL_KEY]");
  sanitized = sanitized.replace(/(Authorization:\s*Key\s+)[^\s"']+/gi, "$1[REDACTED_FAL_KEY]");
  const vault = readVaultData();
  const rawKeys = [
    ...ENV_KEY_SLOT_NAMES.map((slot) => process.env[slot.envVarName]),
    ...FAL_ENV_KEY_SLOT_NAMES.map((slot) => process.env[slot.envVarName]),
    ...vault.keys.map((k) => {
      try {
        return decryptText(k.encryptedKey);
      } catch {
        return "";
      }
    }),
    ...vault.falKeys.map((k) => {
      try {
        return decryptText(k.encryptedKey);
      } catch {
        return "";
      }
    })
  ];
  for (const raw of rawKeys) {
    const trimmed = (raw || "").trim();
    if (trimmed && trimmed.length >= 8) {
      sanitized = sanitized.split(trimmed).join("[REDACTED_API_KEY]");
    }
  }
  return sanitized;
}
function getRuntimeEnvKeys() {
  const projectList = (process.env.GEMINI_API_KEY_PROJECTS || "").split(",").map((p) => normalizeProjectId(p));
  const seenValues = /* @__PURE__ */ new Set();
  const active = [];
  for (const item of ENV_KEY_SLOT_NAMES) {
    const val = (process.env[item.envVarName] || "").trim();
    if (!val || seenValues.has(val)) continue;
    seenValues.add(val);
    const explicitPerSlotProject = normalizeProjectId(process.env[`${item.envVarName}_PROJECT`]);
    const listProject = item.slotIndex >= 1 ? projectList[item.slotIndex - 1] : void 0;
    active.push({
      id: item.id,
      envVarName: item.envVarName,
      label: item.label,
      rawKey: val,
      defaultPriority: item.defaultPriority,
      envProjectId: explicitPerSlotProject || listProject
    });
  }
  return active;
}
function resolveEffectiveProjectHealth(vault, projectId, now) {
  if (!projectId) return void 0;
  const rec = vault.projectHealth?.[projectId];
  if (!rec) return void 0;
  const isExpired = rec.cooldownUntil && rec.cooldownUntil <= now;
  if (rec.status === "quota_exhausted" && isExpired) {
    return {
      ...rec,
      status: "ready",
      cooldownUntil: void 0,
      quotaScope: void 0
    };
  }
  return rec;
}
function listResolvedKeys() {
  const vault = readVaultData();
  const now = Date.now();
  const resolved = [];
  for (const rec of vault.keys) {
    let rawKey = "";
    try {
      rawKey = decryptText(rec.encryptedKey).trim();
    } catch {
      rawKey = "";
    }
    if (!rawKey) continue;
    const projectId = normalizeProjectId(rec.projectId);
    const projHealth = resolveEffectiveProjectHealth(vault, projectId, now);
    const isCooldownExpired = rec.cooldownUntil && rec.cooldownUntil <= now;
    const keyStatus = !rec.enabled ? "disabled" : rec.status === "quota_exhausted" && isCooldownExpired ? "ready" : rec.status;
    const effectiveStatus = keyStatus === "ready" && projHealth?.status === "quota_exhausted" ? "quota_exhausted" : keyStatus;
    resolved.push({
      id: rec.id,
      label: rec.label,
      projectId,
      rawKey,
      source: "admin_vault",
      enabled: rec.enabled,
      priority: rec.priority,
      status: effectiveStatus,
      quotaScope: projHealth?.status === "quota_exhausted" ? projHealth.quotaScope : rec.quotaScope,
      cooldownUntil: isCooldownExpired ? void 0 : rec.cooldownUntil,
      projectCooldownUntil: projHealth?.status === "quota_exhausted" ? projHealth.cooldownUntil : void 0
    });
  }
  const envKeys = getRuntimeEnvKeys();
  for (const envItem of envKeys) {
    const ov = vault.envOverrides[envItem.id];
    const enabled = ov ? ov.enabled : true;
    const projectId = normalizeProjectId(ov?.projectId) || envItem.envProjectId;
    const projHealth = resolveEffectiveProjectHealth(vault, projectId, now);
    const isCooldownExpired = ov?.cooldownUntil && ov.cooldownUntil <= now;
    const rawStatus = ov?.status || "ready";
    const keyStatus = !enabled ? "disabled" : rawStatus === "quota_exhausted" && isCooldownExpired ? "ready" : rawStatus;
    const effectiveStatus = keyStatus === "ready" && projHealth?.status === "quota_exhausted" ? "quota_exhausted" : keyStatus;
    resolved.push({
      id: envItem.id,
      label: envItem.label,
      projectId,
      rawKey: envItem.rawKey,
      source: "runtime_env",
      enabled,
      priority: ov?.priority ?? envItem.defaultPriority,
      status: effectiveStatus,
      quotaScope: projHealth?.status === "quota_exhausted" ? projHealth.quotaScope : ov?.quotaScope,
      cooldownUntil: isCooldownExpired ? void 0 : ov?.cooldownUntil,
      projectCooldownUntil: projHealth?.status === "quota_exhausted" ? projHealth.cooldownUntil : void 0
    });
  }
  return resolved.sort((a, b) => a.priority - b.priority);
}
function recordKeyHealthResult(keyId, result) {
  const vault = readVaultData();
  const now = Date.now();
  const safeError = result.error ? scrubSecretText(result.error).slice(0, 240) : void 0;
  const cooldownUntil = result.cooldownMs ? now + result.cooldownMs : void 0;
  const testedAt = result.testedAt || new Date(now).toISOString();
  let resolvedProjectId = normalizeProjectId(result.projectId);
  if (keyId.startsWith("env_")) {
    const envItem = getRuntimeEnvKeys().find((e) => e.id === keyId);
    const prev = vault.envOverrides[keyId] || {
      enabled: true,
      priority: envItem?.defaultPriority ?? 10,
      status: "ready"
    };
    if (!resolvedProjectId) {
      resolvedProjectId = normalizeProjectId(prev.projectId) || envItem?.envProjectId;
    }
    vault.envOverrides[keyId] = {
      ...prev,
      status: prev.enabled ? result.status : "disabled",
      quotaScope: result.status === "ready" ? void 0 : result.quotaScope,
      lastError: safeError,
      lastTestedAt: testedAt,
      cooldownUntil
    };
  } else {
    const idx = vault.keys.findIndex((k) => k.id === keyId);
    if (idx === -1) return;
    const cur = vault.keys[idx];
    if (!resolvedProjectId) {
      resolvedProjectId = normalizeProjectId(cur.projectId);
    }
    vault.keys[idx] = {
      ...cur,
      status: cur.enabled ? result.status : "disabled",
      quotaScope: result.status === "ready" ? void 0 : result.quotaScope,
      lastError: safeError,
      lastTestedAt: testedAt,
      cooldownUntil,
      updatedAt: testedAt
    };
  }
  if (resolvedProjectId) {
    if (result.status === "ready") {
      vault.projectHealth[resolvedProjectId] = {
        projectId: resolvedProjectId,
        status: "ready",
        updatedAt: testedAt
      };
    } else if (result.status === "quota_exhausted" && result.projectCooldownMs && result.projectCooldownMs > 0) {
      vault.projectHealth[resolvedProjectId] = {
        projectId: resolvedProjectId,
        status: "quota_exhausted",
        quotaScope: result.quotaScope,
        cooldownUntil: now + result.projectCooldownMs,
        lastError: safeError,
        updatedAt: testedAt
      };
    }
  }
  writeVaultData(vault, {
    healthDelta: {
      provider: "gemini",
      keyId,
      projectId: resolvedProjectId
    }
  });
}

// server/mobileDiscoveryBackend.ts
var MOBILE_MASTER_COLLECTION = "king_shop_mobile_master";
var CATALOG_PRODUCTS_COLLECTION = "catalog_products";
var ADMIN_AUDIT_COLLECTION = "king_shop_admin_audit";
var MOBILE_DISCOVERY_MODEL_CASCADE = [
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite"
];
var FORBIDDEN_IMAGE_HOST_PATTERNS = [
  "unsplash.com",
  "images.unsplash.com",
  "pexels.com",
  "images.pexels.com",
  "pixabay.com",
  "shutterstock.com",
  "istockphoto.com",
  "gettyimages.com",
  "depositphotos.com",
  "123rf.com",
  "dreamstime.com",
  "freepik.com",
  "fal.ai",
  "fal.media",
  "oaidalleapiprodscus",
  "replicate.delivery",
  "midjourney.com",
  "stability.ai"
];
var ALLOWED_CLOUDINARY_PREFIX = "https://res.cloudinary.com/xb0o3xwi/image/";
function slugifyToken(raw) {
  return String(raw || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function normalizeMatchText(raw) {
  return String(raw || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function normalizeCompactModelNumber(raw) {
  return String(raw || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}
function computeMasterCatalogId(brand, modelNumber, model) {
  const brandSlug = slugifyToken(brand).slice(0, 24) || "mobile";
  const modelSlug = slugifyToken(modelNumber || model).slice(0, 48) || slugifyToken(model).slice(0, 48) || "unknown";
  return `pk-${brandSlug}-${modelSlug}`;
}
function computeLocalSeedCatalogId(record) {
  return `ref-pk-${record.brand.toLowerCase().replace(/[^a-z0-9]/g, "")}-${record.model.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
}
function isForbiddenStockOrAiImageUrl(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith("data:") || lower.startsWith("javascript:") || lower.startsWith("blob:")) {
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
function isCloudinaryAdminUploadUrl(rawUrl) {
  return String(rawUrl || "").trim().startsWith(ALLOWED_CLOUDINARY_PREFIX);
}
function isPrivateOrDisallowedIp(ip) {
  if (!ip) return true;
  const lower = ip.toLowerCase();
  if (lower === "::1" || lower === "::") return true;
  if (lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd")) return true;
  if (lower.startsWith("::ffff:")) {
    return isPrivateOrDisallowedIp(lower.slice(7));
  }
  const parts = ip.split(".").map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return (0, import_node_net.isIP)(ip) === 0;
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
async function assertSafePublicHttpsUrl(rawUrl) {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== "https:") {
    throw new Error("Only HTTPS image URLs are allowed.");
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname === "localhost" || hostname.endsWith(".local") || hostname.endsWith(".internal")) {
    throw new Error("Disallowed local or internal hostname.");
  }
  if ((0, import_node_net.isIP)(hostname) !== 0) {
    if (isPrivateOrDisallowedIp(hostname)) {
      throw new Error("Disallowed private IP address.");
    }
    return parsed;
  }
  const records = await import_promises.default.lookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new Error("DNS lookup returned no public addresses.");
  }
  for (const rec of records) {
    if (isPrivateOrDisallowedIp(rec.address)) {
      throw new Error("Hostname resolved to a private IP address.");
    }
  }
  return parsed;
}
function getLicenseClassification(licenseShortName) {
  const lower = String(licenseShortName || "").trim().toLowerCase();
  if (!lower) return { allowed: false, licenseStatus: "unverified" };
  if (lower.includes("noncommercial") || lower.includes("-nc") || lower.includes("fair use") || lower.includes("copyrighted") || lower.includes("all rights reserved")) {
    return { allowed: false, licenseStatus: "unverified" };
  }
  if (lower.includes("public domain") || lower === "pd" || lower.startsWith("pd-") || lower.includes("cc0")) {
    return { allowed: true, licenseStatus: "public_domain" };
  }
  if (lower.includes("cc by") || lower.includes("cc-by") || lower.includes("gfdl") || lower.includes("free art")) {
    return { allowed: true, licenseStatus: "creative_commons" };
  }
  return { allowed: false, licenseStatus: "unverified" };
}
function scoreModelTokenMatch(titleOrDesc, brand, model, modelNumber) {
  const hay = normalizeMatchText(titleOrDesc);
  if (!hay) return "unmatched";
  const brandNorm = normalizeMatchText(brand);
  const compactNum = normalizeCompactModelNumber(modelNumber);
  const stopWords = /* @__PURE__ */ new Set(["phone", "smartphone", "mobile", "5g", "4g", "lte", "dual", "sim", "edition", "the"]);
  const modelTokens = normalizeMatchText(model).split(/\s+/).filter((t) => t.length >= 2 && !stopWords.has(t));
  if (compactNum && compactNum.length >= 4 && normalizeCompactModelNumber(titleOrDesc).includes(compactNum)) {
    return "exact_match";
  }
  const hasBrand = !brandNorm || hay.includes(brandNorm) || brandNorm.split(/\s+/).some((b) => b.length >= 3 && hay.includes(b));
  if (!hasBrand) return "unmatched";
  if (modelTokens.length === 0) return "unmatched";
  const matchedTokens = modelTokens.filter((tok) => hay.includes(tok));
  if (matchedTokens.length === modelTokens.length) {
    return "exact_match";
  }
  if (matchedTokens.length >= Math.max(1, Math.ceil(modelTokens.length * 0.7))) {
    return "likely_match";
  }
  return "unmatched";
}
async function searchWikimediaCommonsPhoto(brand, model, modelNumber) {
  const searchTerm = `${brand} ${model}`.replace(/\s+/g, " ").trim();
  if (!searchTerm) return null;
  const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(searchTerm)}&gsrlimit=6&prop=imageinfo&iiprop=url|extmetadata|mime&format=json&origin=*`;
  try {
    const res = await fetch(endpoint, {
      headers: {
        "User-Agent": "KingShopMobileCatalog/1.0 (https://king-5f52e.web.app)"
      },
      signal: AbortSignal.timeout(4500)
    });
    if (!res.ok) return null;
    const json = await res.json();
    const pages = Object.values(json?.query?.pages || {});
    if (pages.length === 0) return null;
    let bestCandidate = null;
    for (const page of pages) {
      const info = Array.isArray(page?.imageinfo) ? page.imageinfo[0] : null;
      if (!info) continue;
      const url = String(info.url || "").trim();
      const descriptionUrl = String(info.descriptionurl || "").trim();
      const mime = String(info.mime || "").toLowerCase();
      if (!url.startsWith("https://commons.wikimedia.org/") && !url.startsWith("https://upload.wikimedia.org/")) {
        continue;
      }
      if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) {
        continue;
      }
      const meta = info.extmetadata || {};
      const licenseName = String(meta?.LicenseShortName?.value || meta?.UsageTerms?.value || "").replace(/<[^>]+>/g, "").trim();
      const licenseCheck = getLicenseClassification(licenseName);
      if (!licenseCheck.allowed) continue;
      const artist = String(meta?.Artist?.value || "").replace(/<[^>]+>/g, "").trim().slice(0, 120);
      const objName = String(meta?.ObjectName?.value || page?.title || "").replace(/<[^>]+>/g, "").trim();
      const imageDesc = String(meta?.ImageDescription?.value || "").replace(/<[^>]+>/g, "").trim();
      const matchLevel = scoreModelTokenMatch(`${objName} ${page?.title || ""} ${imageDesc}`, brand, model, modelNumber);
      if (matchLevel === "unmatched") continue;
      const score = matchLevel === "exact_match" ? 2 : 1;
      if (!bestCandidate || score > bestCandidate.score) {
        bestCandidate = {
          score,
          attribution: {
            status: "verified",
            imageUrl: url,
            galleryUrls: [url],
            sourcePageUrl: descriptionUrl || url,
            sourceDomain: "commons.wikimedia.org",
            licenseStatus: licenseCheck.licenseStatus,
            licenseName: licenseName || "Wikimedia Open License",
            modelMatchStatus: matchLevel,
            attributionText: artist ? `Wikimedia Commons (${licenseName || "Open License"}) \u2014 ${artist}` : `Wikimedia Commons (${licenseName || "Open License"})`
          }
        };
      }
    }
    return bestCandidate?.attribution || null;
  } catch {
    return null;
  }
}
async function verifyOfficialImageUrl(candidateImageUrl, sourcePageUrl = "") {
  const cleanUrl = String(candidateImageUrl || "").trim();
  if (!cleanUrl || isForbiddenStockOrAiImageUrl(cleanUrl)) return null;
  try {
    const parsedUrl = await assertSafePublicHttpsUrl(cleanUrl);
    if (isCloudinaryAdminUploadUrl(cleanUrl)) {
      return {
        status: "verified",
        imageUrl: cleanUrl,
        galleryUrls: [cleanUrl],
        sourcePageUrl: sourcePageUrl || cleanUrl,
        sourceDomain: parsedUrl.hostname,
        licenseStatus: "admin_uploaded",
        licenseName: "Super Admin Uploaded Official Asset",
        modelMatchStatus: "admin_verified",
        attributionText: "Verified Super Admin Cloudinary upload"
      };
    }
    let response = await fetch(parsedUrl.toString(), {
      method: "HEAD",
      redirect: "error",
      signal: AbortSignal.timeout(4e3),
      headers: {
        "User-Agent": "KingShopMobileCatalog/1.0 (https://king-5f52e.web.app)"
      }
    });
    if (response.status === 405 || response.status === 501) {
      response = await fetch(parsedUrl.toString(), {
        method: "GET",
        redirect: "error",
        signal: AbortSignal.timeout(4e3),
        headers: {
          Range: "bytes=0-1023",
          "User-Agent": "KingShopMobileCatalog/1.0 (https://king-5f52e.web.app)"
        }
      });
    }
    if (!response.ok) return null;
    const contentType = String(response.headers.get("content-type") || "").toLowerCase();
    if (!contentType.startsWith("image/") || contentType.includes("svg")) {
      return null;
    }
    const host = parsedUrl.hostname.toLowerCase();
    const isWikimedia = host.includes("wikimedia.org");
    return {
      status: "verified",
      imageUrl: cleanUrl,
      galleryUrls: [cleanUrl],
      sourcePageUrl: sourcePageUrl || cleanUrl,
      sourceDomain: host,
      licenseStatus: isWikimedia ? "creative_commons" : "official_oem",
      licenseName: isWikimedia ? "Wikimedia Open License" : `Verified Source (${host})`,
      modelMatchStatus: "likely_match",
      attributionText: `Verified product image from ${host}`
    };
  } catch {
    return null;
  }
}
async function resolveVerifiedMobilePhoto(params) {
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
    status: "image_missing",
    imageUrl: "",
    galleryUrls: [],
    sourcePageUrl: params.candidateSourcePageUrl || "",
    sourceDomain: "",
    licenseStatus: "none",
    licenseName: "None",
    modelMatchStatus: "unmatched",
    attributionText: "Original Product Photo Not Available \u2014 Super Admin may upload an official verified photo."
  };
}
function buildEmptyDuplicateStatus() {
  return {
    isInLocal55: false,
    isInPermanentMaster: false,
    isInKingShop: false
  };
}
function doesModelMatchIdentifiers(target, candidate) {
  const tBrand = normalizeMatchText(target.brand);
  const tModel = normalizeMatchText(target.model);
  const tNum = normalizeCompactModelNumber(target.modelNumber);
  const tAliases = (target.aliases || []).map(normalizeMatchText).filter(Boolean);
  const cBrand = normalizeMatchText(candidate.brand || "");
  const cModel = normalizeMatchText(candidate.model || "");
  const cNum = normalizeCompactModelNumber(candidate.modelNumber || "");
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
function computeDuplicateStatus(target, permanentMasters, shopProducts) {
  const localMatch = PAKISTAN_MOBILE_MASTER_SEED.find(
    (seed) => doesModelMatchIdentifiers(target, {
      brand: seed.brand,
      model: seed.model,
      modelNumber: seed.modelNumber
    })
  );
  const permMatch = permanentMasters.find(
    (m) => target.masterId && m.masterId === target.masterId || doesModelMatchIdentifiers(target, {
      brand: m.brand,
      model: m.model,
      modelNumber: m.modelNumber,
      aliases: m.aliases
    })
  );
  const targetMasterId = target.masterId || permMatch?.masterId || (localMatch ? computeLocalSeedCatalogId(localMatch) : "");
  const tBrand = normalizeMatchText(target.brand);
  const tModel = normalizeMatchText(target.model);
  const shopMatch = shopProducts.find((prod) => {
    if (targetMasterId && prod.referenceCatalogId && prod.referenceCatalogId === targetMasterId) {
      return true;
    }
    const pBrand = normalizeMatchText(prod.brand || "");
    const pModel = normalizeMatchText(prod.model || "");
    if (tBrand && pBrand && tBrand === pBrand && tModel && pModel && pModel === tModel) {
      return true;
    }
    const fullName = normalizeMatchText(prod.name || "");
    return Boolean(tBrand && tModel && fullName.includes(tBrand) && fullName.includes(tModel));
  });
  return {
    isInLocal55: Boolean(localMatch),
    isInPermanentMaster: Boolean(permMatch),
    isInKingShop: Boolean(shopMatch),
    existingMasterId: permMatch?.masterId || (localMatch ? computeLocalSeedCatalogId(localMatch) : void 0),
    existingShopProductId: shopMatch?.id,
    existingShopProductName: shopMatch?.name
  };
}
function mapSeedRecordToDiscoveryResult(seed, duplicateStatus = buildEmptyDuplicateStatus()) {
  const masterId = computeLocalSeedCatalogId(seed);
  const hasPhoto = Boolean(seed.imageUrl) && seed.imageStatus === "verified";
  return {
    tempId: masterId,
    catalogOrigin: "local_seed_55",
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
    ptaStatus: "needs_verification",
    imageUrl: hasPhoto ? seed.imageUrl : "",
    galleryUrls: hasPhoto ? seed.galleryUrls?.length ? seed.galleryUrls : [seed.imageUrl] : [],
    imageSource: seed.imageSource,
    imageStatus: hasPhoto ? "verified" : "image_missing",
    imageAttribution: {
      status: hasPhoto ? "verified" : "image_missing",
      imageUrl: hasPhoto ? seed.imageUrl : "",
      galleryUrls: hasPhoto ? seed.galleryUrls?.length ? seed.galleryUrls : [seed.imageUrl] : [],
      sourcePageUrl: seed.sourceUrl,
      sourceDomain: hasPhoto ? "commons.wikimedia.org" : "",
      licenseStatus: hasPhoto ? "creative_commons" : "none",
      licenseName: hasPhoto ? seed.imageSource : "None",
      modelMatchStatus: hasPhoto ? "exact_match" : "unmatched",
      attributionText: hasPhoto ? seed.imageSource : "Original Product Photo Not Available \u2014 Super Admin may upload an official verified photo."
    },
    sourceUrl: seed.sourceUrl,
    sources: seed.sourceUrl ? [
      {
        title: `${seed.brand} ${seed.model} Specifications`,
        uri: seed.sourceUrl,
        domain: (() => {
          try {
            return new URL(seed.sourceUrl).hostname;
          } catch {
            return "seed-catalog";
          }
        })()
      }
    ] : [],
    webSearchQueries: [],
    dataProvider: "KING SHOP Local Seed Catalog (55 Models)",
    retrievalDate: seed.verificationDate,
    verificationDate: seed.verificationDate,
    verificationStatus: "verified",
    specsVerification: {
      display: "verified",
      processor: "verified",
      rearCamera: "verified",
      frontCamera: "verified",
      battery: "verified",
      os: "verified",
      network: "verified",
      ramVariants: "verified",
      storageVariants: "verified"
    },
    duplicateStatus: {
      ...duplicateStatus,
      isInLocal55: true,
      existingMasterId: duplicateStatus.existingMasterId || masterId
    },
    syncedShopProductId: duplicateStatus.existingShopProductId
  };
}
function mapStoredMasterDocToDiscoveryResult(docId, data, duplicateStatus = buildEmptyDuplicateStatus()) {
  const brand = String(data.brand || "Unknown");
  const model = String(data.model || "Mobile Device");
  const modelNumber = String(data.modelNumber || "Needs Verification");
  const imageUrl = !isForbiddenStockOrAiImageUrl(data.imageUrl) ? String(data.imageUrl || "").trim() : "";
  const imageStatus = imageUrl ? "verified" : "image_missing";
  const rawAttr = data.imageAttribution && typeof data.imageAttribution === "object" ? data.imageAttribution : {};
  return {
    tempId: docId,
    catalogOrigin: "permanent_master",
    masterId: docId,
    brand,
    model,
    series: String(data.series || `${brand} Series`),
    modelNumber,
    aliases: Array.isArray(data.aliases) ? data.aliases.map(String).filter(Boolean) : [],
    ramVariants: Array.isArray(data.ramVariants) && data.ramVariants.length ? data.ramVariants.map(String) : ["Needs Verification"],
    storageVariants: Array.isArray(data.storageVariants) && data.storageVariants.length ? data.storageVariants.map(String) : ["Needs Verification"],
    display: {
      size: String(data.display?.size || "Needs Verification"),
      type: String(data.display?.type || "Needs Verification"),
      resolution: String(data.display?.resolution || "Needs Verification")
    },
    processor: String(data.processor || "Needs Verification"),
    gpu: String(data.gpu || "Needs Verification"),
    rearCamera: String(data.rearCamera || "Needs Verification"),
    frontCamera: String(data.frontCamera || "Needs Verification"),
    battery: String(data.battery || "Needs Verification"),
    charging: String(data.charging || "Needs Verification"),
    os: String(data.os || "Needs Verification"),
    network: String(data.network || "Needs Verification"),
    dimensions: String(data.dimensions || "Needs Verification"),
    weight: String(data.weight || "Needs Verification"),
    colors: Array.isArray(data.colors) && data.colors.length ? data.colors.map(String) : ["Default"],
    launchYear: Number(data.launchYear) || (/* @__PURE__ */ new Date()).getFullYear(),
    pakistanAvailability: normalizeAvailability(data.pakistanAvailability),
    warranty: String(data.warranty || "Needs Verification"),
    ptaStatus: "needs_verification",
    imageUrl,
    galleryUrls: imageUrl ? [imageUrl] : [],
    imageSource: String(data.imageSource || rawAttr.licenseName || (imageUrl ? "Verified Photo" : "Image Missing")),
    imageStatus,
    imageAttribution: {
      status: imageStatus,
      imageUrl,
      galleryUrls: imageUrl ? [imageUrl] : [],
      sourcePageUrl: String(rawAttr.sourcePageUrl || data.sourceUrl || ""),
      sourceDomain: String(rawAttr.sourceDomain || ""),
      licenseStatus: rawAttr.licenseStatus || (imageUrl ? "official_oem" : "none"),
      licenseName: String(rawAttr.licenseName || (imageUrl ? "Verified Photo" : "None")),
      modelMatchStatus: rawAttr.modelMatchStatus || (imageUrl ? "likely_match" : "unmatched"),
      attributionText: String(
        rawAttr.attributionText || (imageUrl ? "Verified Permanent Master Catalog image" : "Original Product Photo Not Available \u2014 Super Admin may upload an official verified photo.")
      )
    },
    sourceUrl: String(data.sourceUrl || ""),
    sources: Array.isArray(data.sources) ? data.sources : [],
    webSearchQueries: Array.isArray(data.webSearchQueries) ? data.webSearchQueries : [],
    dataProvider: String(data.dataProvider || "Gemini Google Search Grounding"),
    retrievalDate: String(data.retrievalDate || data.verificationDate || ""),
    verificationDate: String(data.verificationDate || ""),
    verificationStatus: data.verificationStatus === "verified" || data.verificationStatus === "partially_verified" ? data.verificationStatus : "partially_verified",
    specsVerification: data.specsVerification && typeof data.specsVerification === "object" ? data.specsVerification : {},
    duplicateStatus: {
      ...duplicateStatus,
      isInPermanentMaster: true,
      existingMasterId: docId
    },
    approvedAt: typeof data.approvedAt === "string" ? data.approvedAt : void 0,
    approvedBy: typeof data.approvedBy === "string" ? data.approvedBy : void 0,
    syncedShopProductId: typeof data.syncedShopProductId === "string" ? data.syncedShopProductId : duplicateStatus.existingShopProductId
  };
}
function normalizeAvailability(raw) {
  if (raw === "official_launch" || raw === "common_import" || raw === "discontinued_older" || raw === "feature_phone") {
    return raw;
  }
  return "common_import";
}
function matchesSearchQuery(record, rawQuery) {
  const q = normalizeMatchText(rawQuery);
  if (!q) return true;
  const hay = normalizeMatchText(
    [record.brand, record.model, record.modelNumber, record.series, ...record.aliases || []].join(" ")
  );
  if (hay.includes(q)) return true;
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.length > 0 && tokens.every((tok) => hay.includes(tok));
}
function parseJsonFromGroundedText(text) {
  const clean = String(text || "").trim();
  if (!clean) {
    throw new Error("MALFORMED_PROVIDER_RESPONSE: Empty response from Gemini Search Grounding.");
  }
  let candidateJson = "";
  const fenced = clean.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) {
    candidateJson = fenced[1].trim();
  } else {
    const startIdx = clean.indexOf("{");
    const endIdx = clean.lastIndexOf("}");
    if (startIdx !== -1 && endIdx > startIdx) {
      candidateJson = clean.slice(startIdx, endIdx + 1);
    }
  }
  if (!candidateJson) {
    throw new Error("MALFORMED_PROVIDER_RESPONSE: Grounded search response did not include structured JSON.");
  }
  let parsed;
  try {
    parsed = JSON.parse(candidateJson);
  } catch {
    throw new Error("MALFORMED_PROVIDER_RESPONSE: Failed to parse grounded search JSON payload.");
  }
  const rawModels = Array.isArray(parsed?.models) ? parsed.models : [];
  const cleanModels = rawModels.filter((m) => m && typeof m === "object" && String(m.brand || "").trim() && String(m.model || "").trim()).map((m) => ({
    brand: String(m.brand).trim(),
    model: String(m.model).trim(),
    series: typeof m.series === "string" && m.series.trim() ? m.series.trim() : void 0,
    modelNumber: typeof m.modelNumber === "string" && m.modelNumber.trim() ? m.modelNumber.trim() : void 0,
    aliases: Array.isArray(m.aliases) ? m.aliases.map(String).map((s) => s.trim()).filter(Boolean) : [],
    ramVariants: Array.isArray(m.ramVariants) ? m.ramVariants.map(String).map((s) => s.trim()).filter(Boolean) : [],
    storageVariants: Array.isArray(m.storageVariants) ? m.storageVariants.map(String).map((s) => s.trim()).filter(Boolean) : [],
    display: m.display && typeof m.display === "object" ? {
      size: typeof m.display.size === "string" ? m.display.size.trim() : void 0,
      type: typeof m.display.type === "string" ? m.display.type.trim() : void 0,
      resolution: typeof m.display.resolution === "string" ? m.display.resolution.trim() : void 0
    } : void 0,
    processor: typeof m.processor === "string" ? m.processor.trim() : void 0,
    gpu: typeof m.gpu === "string" ? m.gpu.trim() : void 0,
    rearCamera: typeof m.rearCamera === "string" ? m.rearCamera.trim() : void 0,
    frontCamera: typeof m.frontCamera === "string" ? m.frontCamera.trim() : void 0,
    battery: typeof m.battery === "string" ? m.battery.trim() : void 0,
    charging: typeof m.charging === "string" ? m.charging.trim() : void 0,
    os: typeof m.os === "string" ? m.os.trim() : void 0,
    network: typeof m.network === "string" ? m.network.trim() : void 0,
    dimensions: typeof m.dimensions === "string" ? m.dimensions.trim() : void 0,
    weight: typeof m.weight === "string" ? m.weight.trim() : void 0,
    colors: Array.isArray(m.colors) ? m.colors.map(String).map((s) => s.trim()).filter(Boolean) : [],
    launchYear: Number.isFinite(Number(m.launchYear)) ? Number(m.launchYear) : void 0,
    pakistanAvailability: normalizeAvailability(m.pakistanAvailability),
    warranty: typeof m.warranty === "string" ? m.warranty.trim() : void 0,
    officialImageUrl: typeof m.officialImageUrl === "string" && !isForbiddenStockOrAiImageUrl(m.officialImageUrl) ? m.officialImageUrl.trim() : void 0,
    imageSourcePageUrl: typeof m.imageSourcePageUrl === "string" ? m.imageSourcePageUrl.trim() : void 0,
    officialSourceUrl: typeof m.officialSourceUrl === "string" ? m.officialSourceUrl.trim() : void 0,
    specsVerification: m.specsVerification && typeof m.specsVerification === "object" ? m.specsVerification : void 0
  }));
  return {
    found: Boolean(parsed?.found) && cleanModels.length > 0,
    models: cleanModels,
    hasMore: Boolean(parsed?.hasMore)
  };
}
function classifyProviderError(err) {
  const code = Number(err?.status || err?.code || 0);
  const raw = scrubSecretText(String(err?.message || err || ""));
  const lower = raw.toLowerCase();
  if (err?.name === "AbortError" || err?.name === "TimeoutError" || code === 504 || lower.includes("timed out")) {
    return {
      status: "timeout",
      httpStatus: 504,
      message: "Live Google Search Grounding timed out. Please retry.",
      isQuota: false,
      isTimeout: true,
      isInvalidKey: false
    };
  }
  if (code === 429 || lower.includes("resource_exhausted") || lower.includes("quota")) {
    return {
      status: "quota_exceeded",
      httpStatus: 429,
      message: "Gemini Google Search Grounding quota exceeded on configured API key(s). Wait briefly or add an active key with available quota in Admin AI Vault.",
      isQuota: true,
      isTimeout: false,
      isInvalidKey: false
    };
  }
  if (code === 400 || code === 401 || code === 403 || lower.includes("api_key_invalid")) {
    return {
      status: "provider_error",
      httpStatus: 502,
      message: "Gemini API key authentication/permission failed for Search Grounding. Check Admin AI Vault.",
      isQuota: false,
      isTimeout: false,
      isInvalidKey: true
    };
  }
  return {
    status: "provider_error",
    httpStatus: 502,
    message: raw || "Live Gemini Search Grounding returned an error.",
    isQuota: false,
    isTimeout: false,
    isInvalidKey: false
  };
}
async function runGeminiGroundedMobileSearch(params) {
  if (params.adapter) {
    try {
      const res = await params.adapter({
        query: params.query,
        page: params.page,
        excludeModels: params.excludeModels
      });
      return { ok: true, ...res };
    } catch (err) {
      const classified = classifyProviderError(err);
      return {
        ok: false,
        providerStatus: classified.status,
        httpStatus: classified.httpStatus,
        providerMessage: classified.message
      };
    }
  }
  await syncVaultFromRemote();
  const resolvedKeys = listResolvedKeys().filter((k) => k.enabled && k.status !== "invalid");
  if (resolvedKeys.length === 0) {
    return {
      ok: false,
      providerStatus: "api_not_configured",
      httpStatus: 503,
      providerMessage: "No active Gemini API key configured in Admin AI Vault or server GEMINI_API_KEY environment."
    };
  }
  const now = Date.now();
  const readyKeys = resolvedKeys.filter((k) => k.status === "ready" && (!k.cooldownUntil || k.cooldownUntil <= now));
  const candidateKeys = readyKeys.length > 0 ? readyKeys : resolvedKeys;
  const excludeListText = params.excludeModels.length > 0 ? `Exclude these already-listed models (do not return them again): ${params.excludeModels.slice(0, 80).join(", ")}.` : "None.";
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
  let lastFailure = {
    status: "provider_error",
    httpStatus: 502,
    message: "Live Gemini Search Grounding did not succeed."
  };
  for (const key of candidateKeys) {
    const ai = new import_genai.GoogleGenAI({
      apiKey: key.rawKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build"
        }
      }
    });
    for (const modelName of MOBILE_DISCOVERY_MODEL_CASCADE) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: [
            {
              role: "user",
              parts: [{ text: prompt }]
            }
          ],
          config: {
            tools: [{ googleSearch: {} }],
            abortSignal: AbortSignal.timeout(25e3)
          }
        });
        const parsed = parseJsonFromGroundedText(response?.text || "");
        const groundingMeta = response?.candidates?.[0]?.groundingMetadata;
        const rawChunks = Array.isArray(groundingMeta?.groundingChunks) ? groundingMeta.groundingChunks : [];
        const sources = [];
        const seenUris = /* @__PURE__ */ new Set();
        for (const chunk of rawChunks) {
          const uri = String(chunk?.web?.uri || "").trim();
          const title = String(chunk?.web?.title || "").trim() || "Web Source";
          if (!uri || !uri.startsWith("http") || seenUris.has(uri)) continue;
          seenUris.add(uri);
          let domain = "";
          try {
            domain = new URL(uri).hostname;
          } catch {
            domain = "";
          }
          sources.push({ title, uri, domain });
        }
        const webSearchQueries = Array.isArray(groundingMeta?.webSearchQueries) ? groundingMeta.webSearchQueries.map(String).filter(Boolean) : [];
        try {
          recordKeyHealthResult(key.id, { status: "ready" });
        } catch {
        }
        return {
          ok: true,
          found: parsed.found,
          models: parsed.models,
          hasMore: parsed.hasMore,
          groundingModel: modelName,
          sources,
          webSearchQueries
        };
      } catch (err) {
        const classified = classifyProviderError(err);
        lastFailure = {
          status: classified.status,
          httpStatus: classified.httpStatus,
          message: classified.message
        };
        if (classified.isQuota) {
          try {
            recordKeyHealthResult(key.id, {
              status: "quota_exhausted",
              error: classified.message,
              cooldownMs: 6e4,
              quotaScope: "rpm_throttle"
            });
          } catch {
          }
          break;
        }
        if (classified.isInvalidKey) {
          try {
            recordKeyHealthResult(key.id, {
              status: "invalid",
              error: classified.message
            });
          } catch {
          }
          break;
        }
        if (classified.isTimeout) {
          return {
            ok: false,
            providerStatus: "timeout",
            httpStatus: 504,
            providerMessage: classified.message
          };
        }
      }
    }
  }
  return {
    ok: false,
    providerStatus: lastFailure.status,
    httpStatus: lastFailure.httpStatus,
    providerMessage: lastFailure.message
  };
}
function buildSpecsVerificationMap(raw) {
  const check = (val) => {
    const clean = String(val || "").trim().toLowerCase();
    if (!clean || clean === "not found") return "not_found";
    if (clean.includes("needs verification") || clean === "unknown" || clean === "tbd") {
      return "needs_verification";
    }
    return "verified";
  };
  return {
    display: raw.specsVerification?.display || check(raw.display?.size),
    processor: raw.specsVerification?.processor || check(raw.processor),
    rearCamera: raw.specsVerification?.rearCamera || check(raw.rearCamera),
    frontCamera: raw.specsVerification?.frontCamera || check(raw.frontCamera),
    battery: raw.specsVerification?.battery || check(raw.battery),
    os: raw.specsVerification?.os || check(raw.os),
    network: raw.specsVerification?.network || check(raw.network),
    ramVariants: raw.ramVariants && raw.ramVariants.length > 0 ? "verified" : "needs_verification",
    storageVariants: raw.storageVariants && raw.storageVariants.length > 0 ? "verified" : "needs_verification"
  };
}
function sanitizeApproveBody(body) {
  if (!body || typeof body !== "object") {
    return { valid: false, error: "Missing request payload." };
  }
  const brand = String(body.brand || "").trim().slice(0, 64);
  const model = String(body.model || "").trim().slice(0, 120);
  const modelNumber = String(body.modelNumber || "").trim().slice(0, 80) || "Needs Verification";
  if (!brand || !model) {
    return { valid: false, error: "Brand and model name are required for approval." };
  }
  const rawImageUrl = String(body.imageUrl || "").trim();
  if (rawImageUrl && isForbiddenStockOrAiImageUrl(rawImageUrl)) {
    return {
      valid: false,
      error: "Generic stock or AI-generated image URLs cannot be approved into the Mobile Master Catalog."
    };
  }
  if (rawImageUrl && !rawImageUrl.startsWith("https://")) {
    return {
      valid: false,
      error: "Approved product photo must be a valid HTTPS URL or empty (image_missing)."
    };
  }
  const cleanImageStatus = rawImageUrl ? "verified" : "image_missing";
  const masterId = computeMasterCatalogId(brand, modelNumber === "Needs Verification" ? model : modelNumber, model);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const rawAttr = body.imageAttribution && typeof body.imageAttribution === "object" ? body.imageAttribution : {};
  const isAdminCloudinary = isCloudinaryAdminUploadUrl(rawImageUrl);
  const imageAttribution = {
    status: cleanImageStatus,
    imageUrl: rawImageUrl,
    galleryUrls: rawImageUrl ? [rawImageUrl] : [],
    sourcePageUrl: String(rawAttr.sourcePageUrl || body.sourceUrl || "").trim(),
    sourceDomain: isAdminCloudinary ? "res.cloudinary.com" : String(rawAttr.sourceDomain || "").trim() || (() => {
      try {
        return rawImageUrl ? new URL(rawImageUrl).hostname : "";
      } catch {
        return "";
      }
    })(),
    licenseStatus: isAdminCloudinary ? "admin_uploaded" : rawAttr.licenseStatus || (cleanImageStatus === "verified" ? "official_oem" : "none"),
    licenseName: isAdminCloudinary ? "Super Admin Uploaded Official Asset" : String(rawAttr.licenseName || (cleanImageStatus === "verified" ? "Verified Source" : "None")),
    modelMatchStatus: isAdminCloudinary ? "admin_verified" : rawAttr.modelMatchStatus || (cleanImageStatus === "verified" ? "likely_match" : "unmatched"),
    attributionText: isAdminCloudinary ? "Verified Super Admin Cloudinary upload" : String(
      rawAttr.attributionText || (cleanImageStatus === "verified" ? "Verified product photo" : "Original Product Photo Not Available")
    )
  };
  const sources = Array.isArray(body.sources) ? body.sources.filter((s) => s && typeof s.uri === "string" && s.uri.startsWith("http")).slice(0, 12).map((s) => ({
    title: String(s.title || "Verified Source").slice(0, 160),
    uri: String(s.uri),
    domain: String(s.domain || "")
  })) : [];
  const sourceUrl = String(body.sourceUrl || sources[0]?.uri || "").trim();
  const ramVariants = Array.isArray(body.ramVariants) && body.ramVariants.length ? body.ramVariants.map((r) => String(r).trim()).filter(Boolean).slice(0, 10) : ["Needs Verification"];
  const storageVariants = Array.isArray(body.storageVariants) && body.storageVariants.length ? body.storageVariants.map((s) => String(s).trim()).filter(Boolean).slice(0, 10) : ["Needs Verification"];
  const specsVerification = body.specsVerification && typeof body.specsVerification === "object" ? body.specsVerification : {};
  const record = {
    tempId: masterId,
    catalogOrigin: "permanent_master",
    masterId,
    brand,
    model,
    series: String(body.series || `${brand} Series`).trim().slice(0, 100),
    modelNumber,
    aliases: Array.isArray(body.aliases) ? body.aliases.map((a) => String(a).trim()).filter(Boolean).slice(0, 16) : [],
    ramVariants,
    storageVariants,
    display: {
      size: String(body.display?.size || "Needs Verification").trim().slice(0, 80),
      type: String(body.display?.type || "Needs Verification").trim().slice(0, 120),
      resolution: String(body.display?.resolution || "Needs Verification").trim().slice(0, 80)
    },
    processor: String(body.processor || "Needs Verification").trim().slice(0, 140),
    gpu: String(body.gpu || "Needs Verification").trim().slice(0, 100),
    rearCamera: String(body.rearCamera || "Needs Verification").trim().slice(0, 200),
    frontCamera: String(body.frontCamera || "Needs Verification").trim().slice(0, 140),
    battery: String(body.battery || "Needs Verification").trim().slice(0, 100),
    charging: String(body.charging || "Needs Verification").trim().slice(0, 120),
    os: String(body.os || "Needs Verification").trim().slice(0, 120),
    network: String(body.network || "Needs Verification").trim().slice(0, 140),
    dimensions: String(body.dimensions || "Needs Verification").trim().slice(0, 100),
    weight: String(body.weight || "Needs Verification").trim().slice(0, 60),
    colors: Array.isArray(body.colors) && body.colors.length ? body.colors.map((c) => String(c).trim()).filter(Boolean).slice(0, 12) : ["Default"],
    launchYear: Math.max(1995, Math.min(2035, Math.round(Number(body.launchYear) || (/* @__PURE__ */ new Date()).getFullYear()))),
    pakistanAvailability: normalizeAvailability(body.pakistanAvailability),
    warranty: String(body.warranty || "Needs Verification").trim().slice(0, 100),
    ptaStatus: "needs_verification",
    imageUrl: rawImageUrl,
    galleryUrls: rawImageUrl ? [rawImageUrl] : [],
    imageSource: imageAttribution.licenseName,
    imageStatus: cleanImageStatus,
    imageAttribution,
    sourceUrl,
    sources,
    webSearchQueries: Array.isArray(body.webSearchQueries) ? body.webSearchQueries.map(String).filter(Boolean).slice(0, 10) : [],
    dataProvider: String(body.dataProvider || "Gemini Google Search Grounding").trim().slice(0, 120),
    retrievalDate: String(body.retrievalDate || nowIso),
    verificationDate: nowIso,
    verificationStatus: body.verificationStatus === "verified" || body.verificationStatus === "partially_verified" ? body.verificationStatus : "verified",
    specsVerification,
    duplicateStatus: buildEmptyDuplicateStatus()
  };
  return { valid: true, record };
}
function registerMobileDiscoveryRoutes(options) {
  const {
    app,
    getDb,
    getNow,
    authenticateFirebaseToken,
    requireSuperAdmin,
    generalApiRateLimiter,
    mobileDiscoveryAdapter,
    photoDiscoveryAdapter
  } = options;
  const discoveryJsonParser = import_express.default.json({ limit: "256kb" });
  async function loadMasterAndShopContext(db) {
    const [masterSnap, shopSnap] = await Promise.all([
      db.collection(MOBILE_MASTER_COLLECTION).get(),
      db.collection(CATALOG_PRODUCTS_COLLECTION).get()
    ]);
    const shopProducts = shopSnap.docs.map((d) => {
      const data = d.data() || {};
      return {
        id: d.id,
        name: String(data.name || ""),
        brand: typeof data.brand === "string" ? data.brand : void 0,
        model: typeof data.model === "string" ? data.model : void 0,
        referenceCatalogId: typeof data.referenceCatalogId === "string" ? data.referenceCatalogId : void 0
      };
    });
    const rawMasters = masterSnap.docs.map((d) => {
      const data = d.data() || {};
      return {
        masterId: d.id,
        brand: String(data.brand || ""),
        model: String(data.model || ""),
        modelNumber: String(data.modelNumber || ""),
        aliases: Array.isArray(data.aliases) ? data.aliases.map(String) : [],
        data
      };
    });
    const permanentModels = rawMasters.map(
      (m) => mapStoredMasterDocToDiscoveryResult(
        m.masterId,
        m.data,
        computeDuplicateStatus(
          {
            masterId: m.masterId,
            brand: m.brand,
            model: m.model,
            modelNumber: m.modelNumber,
            aliases: m.aliases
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
            modelNumber: seed.modelNumber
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
      localModels
    };
  }
  app.get(
    "/api/shop/admin/mobile-master/catalog",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    async (_req, res) => {
      try {
        const db = getDb();
        const { localModels, permanentModels } = await loadMasterAndShopContext(db);
        const allModels = [...permanentModels, ...localModels];
        const response = {
          ok: true,
          localSeedCount: localModels.length,
          permanentMasterCount: permanentModels.length,
          totalMasterCount: localModels.length + permanentModels.length,
          models: allModels
        };
        return res.json(response);
      } catch (err) {
        return res.status(500).json({
          error: { message: scrubSecretText(err?.message || "Failed to load Master Catalog.") }
        });
      }
    }
  );
  app.post(
    "/api/shop/admin/mobile-discovery/search",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    discoveryJsonParser,
    async (req, res) => {
      try {
        const query = String(req.body?.query || "").trim();
        const page = Math.max(1, Math.min(20, Math.round(Number(req.body?.page) || 1)));
        const clientExclude = Array.isArray(req.body?.excludeModels) ? req.body.excludeModels.map((v) => String(v).trim()).filter(Boolean).slice(0, 120) : [];
        if (query.length < 2) {
          return res.status(400).json({
            error: { message: "Enter at least 2 characters to search mobile models worldwide." }
          });
        }
        const db = getDb();
        const { localModels, permanentModels, rawMasters, shopProducts } = await loadMasterAndShopContext(db);
        const localMatches = page === 1 ? localModels.filter((m) => matchesSearchQuery(m, query)) : [];
        const permanentMasterMatches = page === 1 ? permanentModels.filter((m) => matchesSearchQuery(m, query)) : [];
        const excludeModels = Array.from(
          /* @__PURE__ */ new Set([
            ...localMatches.map((m) => `${m.brand} ${m.model}`.trim()),
            ...permanentMasterMatches.map((m) => `${m.brand} ${m.model}`.trim()),
            ...clientExclude
          ])
        );
        const grounded = await runGeminiGroundedMobileSearch({
          query,
          page,
          excludeModels,
          adapter: mobileDiscoveryAdapter
        });
        if (!grounded.ok) {
          const hasLocalOrPermanentMatches = localMatches.length > 0 || permanentMasterMatches.length > 0;
          const payload2 = {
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
              message: grounded.providerMessage
            }
          };
          if (!hasLocalOrPermanentMatches) {
            return res.status(grounded.httpStatus).json(payload2);
          }
          return res.json(payload2);
        }
        const nowIso = getNow().toISOString();
        const excludeNormSet = new Set(clientExclude.map(normalizeMatchText));
        const filteredCandidates = grounded.models.filter((cand) => {
          const dupStatus = computeDuplicateStatus(
            {
              brand: cand.brand,
              model: cand.model,
              modelNumber: cand.modelNumber || "",
              aliases: cand.aliases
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
        const liveDiscoveryResults = await Promise.all(
          filteredCandidates.map(async (cand) => {
            const masterId = computeMasterCatalogId(
              cand.brand,
              cand.modelNumber || cand.model,
              cand.model
            );
            const photoAttr = await photoResolver({
              brand: cand.brand,
              model: cand.model,
              modelNumber: cand.modelNumber || "",
              candidateImageUrl: cand.officialImageUrl,
              candidateSourcePageUrl: cand.imageSourcePageUrl || cand.officialSourceUrl
            });
            const duplicateStatus = computeDuplicateStatus(
              {
                masterId,
                brand: cand.brand,
                model: cand.model,
                modelNumber: cand.modelNumber || "",
                aliases: cand.aliases
              },
              rawMasters,
              shopProducts
            );
            const specsVerification = buildSpecsVerificationMap(cand);
            const verifiedCount = Object.values(specsVerification).filter((s) => s === "verified").length;
            const verificationStatus = verifiedCount >= 6 ? "verified" : verifiedCount >= 3 ? "partially_verified" : "unverified";
            const sourceUrl = cand.officialSourceUrl || grounded.sources[0]?.uri || "";
            return {
              tempId: `live-${masterId}`,
              catalogOrigin: "live_web_discovery",
              masterId,
              brand: cand.brand,
              model: cand.model,
              series: cand.series || `${cand.brand} Series`,
              modelNumber: cand.modelNumber || "Needs Verification",
              aliases: cand.aliases || [],
              ramVariants: cand.ramVariants && cand.ramVariants.length ? cand.ramVariants : ["Needs Verification"],
              storageVariants: cand.storageVariants && cand.storageVariants.length ? cand.storageVariants : ["Needs Verification"],
              display: {
                size: cand.display?.size || "Needs Verification",
                type: cand.display?.type || "Needs Verification",
                resolution: cand.display?.resolution || "Needs Verification"
              },
              processor: cand.processor || "Needs Verification",
              gpu: cand.gpu || "Needs Verification",
              rearCamera: cand.rearCamera || "Needs Verification",
              frontCamera: cand.frontCamera || "Needs Verification",
              battery: cand.battery || "Needs Verification",
              charging: cand.charging || "Needs Verification",
              os: cand.os || "Needs Verification",
              network: cand.network || "Needs Verification",
              dimensions: cand.dimensions || "Needs Verification",
              weight: cand.weight || "Needs Verification",
              colors: cand.colors && cand.colors.length ? cand.colors : ["Default"],
              launchYear: cand.launchYear || getNow().getFullYear(),
              pakistanAvailability: cand.pakistanAvailability || "common_import",
              warranty: cand.warranty || "Needs Verification",
              ptaStatus: "needs_verification",
              imageUrl: photoAttr.status === "verified" ? photoAttr.imageUrl : "",
              galleryUrls: photoAttr.status === "verified" ? photoAttr.galleryUrls : [],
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
              duplicateStatus
            };
          })
        );
        const totalHits = localMatches.length + permanentMasterMatches.length + liveDiscoveryResults.length;
        const providerStatus = liveDiscoveryResults.length > 0 ? "ok" : totalHits > 0 ? "local_only" : "no_results";
        const providerMessage = liveDiscoveryResults.length > 0 ? `Found ${liveDiscoveryResults.length} verified live web model(s) beyond local catalog via Google Search Grounding (${grounded.groundingModel}).` : totalHits > 0 ? `Matched existing Master Catalog records for "${query}". No additional external models returned on page ${page}.` : `No genuine mobile model matching "${query}" found via live Google Search Grounding.`;
        const payload = {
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
          webSearchQueries: grounded.webSearchQueries
        };
        return res.json(payload);
      } catch (err) {
        return res.status(500).json({
          error: { message: scrubSecretText(err?.message || "Live mobile discovery failed.") }
        });
      }
    }
  );
  app.post(
    "/api/shop/admin/mobile-discovery/approve",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    discoveryJsonParser,
    async (req, res) => {
      try {
        const sanitized = sanitizeApproveBody(req.body);
        if (!sanitized.valid || !sanitized.record) {
          return res.status(400).json({ error: { message: sanitized.error || "Invalid payload." } });
        }
        const db = getDb();
        const adminUser = req.user;
        const nowIso = getNow().toISOString();
        const incoming = sanitized.record;
        const [masterSnap, shopSnap] = await Promise.all([
          db.collection(MOBILE_MASTER_COLLECTION).get(),
          db.collection(CATALOG_PRODUCTS_COLLECTION).get()
        ]);
        const matchingSeed = PAKISTAN_MOBILE_MASTER_SEED.find(
          (seed) => doesModelMatchIdentifiers(
            {
              brand: incoming.brand,
              model: incoming.model,
              modelNumber: incoming.modelNumber,
              aliases: incoming.aliases
            },
            {
              brand: seed.brand,
              model: seed.model,
              modelNumber: seed.modelNumber
            }
          )
        );
        const existingMasterDoc = masterSnap.docs.find((d) => {
          const data = d.data() || {};
          return d.id === incoming.masterId || doesModelMatchIdentifiers(
            {
              brand: incoming.brand,
              model: incoming.model,
              modelNumber: incoming.modelNumber,
              aliases: incoming.aliases
            },
            {
              brand: String(data.brand || ""),
              model: String(data.model || ""),
              modelNumber: String(data.modelNumber || ""),
              aliases: Array.isArray(data.aliases) ? data.aliases.map(String) : []
            }
          );
        });
        const effectiveMasterId = matchingSeed ? computeLocalSeedCatalogId(matchingSeed) : existingMasterDoc?.id || incoming.masterId;
        const existingShopDoc = shopSnap.docs.find((d) => {
          const data = d.data() || {};
          if (data.referenceCatalogId && data.referenceCatalogId === effectiveMasterId) {
            return true;
          }
          const pBrand = normalizeMatchText(String(data.brand || ""));
          const pModel = normalizeMatchText(String(data.model || ""));
          const iBrand = normalizeMatchText(incoming.brand);
          const iModel = normalizeMatchText(incoming.model);
          return Boolean(pBrand && pModel && pBrand === iBrand && pModel === iModel);
        });
        const draftShopId = existingShopDoc?.id || `mob_draft_${slugifyToken(effectiveMasterId).slice(0, 48)}`;
        const txResult = await db.runTransaction(async (tx) => {
          const masterRef = db.collection(MOBILE_MASTER_COLLECTION).doc(effectiveMasterId);
          const shopRef = db.collection(CATALOG_PRODUCTS_COLLECTION).doc(draftShopId);
          const [masterTxSnap, shopTxSnap] = await Promise.all([
            matchingSeed ? Promise.resolve(null) : tx.get(masterRef),
            tx.get(shopRef)
          ]);
          const alreadyInMaster = Boolean(matchingSeed) || Boolean(masterTxSnap?.exists);
          const alreadySyncedToShop = shopTxSnap.exists;
          const primaryRam = incoming.ramVariants[0] || "Needs Verification";
          const primaryStorage = incoming.storageVariants[0] || "Needs Verification";
          let finalMasterRecord = {
            ...incoming,
            masterId: effectiveMasterId,
            tempId: effectiveMasterId,
            catalogOrigin: matchingSeed ? "local_seed_55" : "permanent_master",
            approvedAt: nowIso,
            approvedBy: adminUser?.email || "Super Admin",
            syncedShopProductId: draftShopId,
            verificationDate: nowIso,
            duplicateStatus: {
              isInLocal55: Boolean(matchingSeed),
              isInPermanentMaster: !matchingSeed,
              isInKingShop: true,
              existingMasterId: effectiveMasterId,
              existingShopProductId: draftShopId
            }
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
                ptaStatus: "needs_verification",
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
                approvedBy: adminUser?.email || "Super Admin",
                approvedByUid: adminUser?.uid || "",
                syncedShopProductId: draftShopId
              });
            } else {
              const existingData = masterTxSnap.data() || {};
              const shouldEnrichPhoto = !String(existingData.imageUrl || "").trim() && Boolean(incoming.imageUrl) && incoming.imageStatus === "verified";
              if (shouldEnrichPhoto) {
                tx.update(masterRef, {
                  imageUrl: finalMasterRecord.imageUrl,
                  galleryUrls: finalMasterRecord.galleryUrls,
                  imageSource: finalMasterRecord.imageSource,
                  imageStatus: finalMasterRecord.imageStatus,
                  imageAttribution: finalMasterRecord.imageAttribution,
                  verificationDate: nowIso
                });
              }
              finalMasterRecord = mapStoredMasterDocToDiscoveryResult(
                effectiveMasterId,
                shouldEnrichPhoto ? {
                  ...existingData,
                  imageUrl: finalMasterRecord.imageUrl,
                  galleryUrls: finalMasterRecord.galleryUrls,
                  imageSource: finalMasterRecord.imageSource,
                  imageStatus: finalMasterRecord.imageStatus,
                  imageAttribution: finalMasterRecord.imageAttribution
                } : existingData,
                finalMasterRecord.duplicateStatus
              );
            }
          }
          if (!alreadySyncedToShop) {
            const productName = [
              incoming.brand,
              incoming.model,
              primaryRam !== "Needs Verification" ? primaryRam : "",
              primaryStorage !== "Needs Verification" ? primaryStorage : ""
            ].filter(Boolean).join(" ").trim();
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
              incoming.sourceUrl ? `Source: ${incoming.sourceUrl} (${nowIso}).` : ""
            ].filter(Boolean);
            tx.set(shopRef, {
              name: productName,
              category: "Mobiles",
              brand: incoming.brand,
              model: incoming.model,
              ram: primaryRam,
              storage: primaryStorage,
              color: incoming.colors[0] || "Default",
              ptaStatus: "needs_verification",
              condition: "needs_verification",
              warranty: incoming.warranty || "Needs Verification",
              originalPrice: 0,
              stock: 0,
              imageUrls: incoming.imageUrl ? [incoming.imageUrl] : [],
              videoUrls: [],
              description: descriptionParts.join(" "),
              isActive: false,
              referenceCatalogId: effectiveMasterId,
              dataProvider: incoming.dataProvider,
              retrievalDate: incoming.retrievalDate,
              createdAt: nowIso,
              updatedAt: nowIso
            });
          }
          const auditRef = db.collection(ADMIN_AUDIT_COLLECTION).doc(`mob_approve_${Date.now()}_${slugifyToken(effectiveMasterId).slice(0, 24)}`);
          tx.set(auditRef, {
            action: "mobile_discovery_approved",
            masterId: effectiveMasterId,
            shopProductId: draftShopId,
            brand: incoming.brand,
            model: incoming.model,
            modelNumber: incoming.modelNumber,
            alreadyInMaster,
            shopSyncAction: alreadySyncedToShop ? "already_synced" : "created_draft",
            adminEmail: adminUser?.email || "",
            adminUid: adminUser?.uid || "",
            createdAt: nowIso
          });
          return {
            alreadyInMaster,
            masterSaved: !alreadyInMaster,
            alreadySyncedToShop,
            finalMasterRecord
          };
        });
        const updatedMasterSnap = await db.collection(MOBILE_MASTER_COLLECTION).get();
        const updatedTotalMasterCount = PAKISTAN_MOBILE_MASTER_SEED.length + updatedMasterSnap.size;
        const response = {
          ok: true,
          masterId: effectiveMasterId,
          masterSaved: txResult.masterSaved,
          alreadyInMaster: txResult.alreadyInMaster,
          shopProductId: draftShopId,
          shopSyncAction: txResult.alreadySyncedToShop ? "already_synced" : "created_draft",
          updatedTotalMasterCount,
          approvedRecord: txResult.finalMasterRecord
        };
        return res.json(response);
      } catch (err) {
        return res.status(500).json({
          error: {
            message: scrubSecretText(err?.message || "Failed to approve and sync mobile model.")
          }
        });
      }
    }
  );
}

// server/kingShopBackend.ts
var FIRESTORE_DB_ID = "ai-studio-king-4e115b8f-6ca5-4501-8ff0-73c2c7c21a47";
var DEFAULT_KING_SHOP_SETTINGS = {
  rewardsEnabled: true,
  welcomeBonusCoins: 50,
  dailyCheckinCoins: 25,
  streakConfig: {
    timezone: "Asia/Karachi",
    useProgressiveSchedule: false,
    schedule: [20, 25, 35, 40, 50, 60, 100],
    day7BonusCoins: 0,
    graceDays: 0,
    missedDayResetPolicy: "reset_to_day_1"
  },
  economyConfig: {
    globalDailyEarnCap: 600,
    sourceDailyCaps: {
      checkin: 150,
      game: 450,
      mission: 250,
      achievement: 1e3
    }
  },
  vipConfig: {
    enabled: true,
    maxMultiplierPercent: 25,
    maxBonusCoinsPerAction: 50,
    downgradePolicy: "never",
    tiers: {
      bronze: {
        id: "bronze",
        label: "Bronze",
        minSpend: 0,
        multiplierPercent: 0,
        perkLabel: "Standard KING SHOP Member",
        enabled: true
      },
      silver: {
        id: "silver",
        label: "Silver",
        minSpend: 5e3,
        multiplierPercent: 5,
        perkLabel: "+5% Coins on Daily Check-In & Games",
        enabled: true
      },
      gold: {
        id: "gold",
        label: "Gold",
        minSpend: 15e3,
        multiplierPercent: 10,
        perkLabel: "+10% Coins + Priority WhatsApp Care",
        enabled: true
      },
      platinum: {
        id: "platinum",
        label: "Platinum",
        minSpend: 35e3,
        multiplierPercent: 15,
        perkLabel: "+15% Coins + Elite Drops Access",
        enabled: true
      },
      diamond: {
        id: "diamond",
        label: "Diamond",
        minSpend: 75e3,
        multiplierPercent: 20,
        perkLabel: "+20% Coins + Crown Concierge Service",
        enabled: true
      }
    }
  },
  achievements: {
    first_checkin: {
      id: "first_checkin",
      title: "First Steps",
      desc: "Complete your first Daily Check-In",
      icon: "sparkles",
      metric: "totalCheckins",
      target: 1,
      rewardCoins: 25,
      enabled: true
    },
    warrior_7d: {
      id: "warrior_7d",
      title: "7-Day Warrior",
      desc: "Reach a 7-day Daily Check-In streak",
      icon: "flame",
      metric: "bestStreak",
      target: 7,
      rewardCoins: 75,
      enabled: true
    },
    streak_30d: {
      id: "streak_30d",
      title: "Streak Legend",
      desc: "Reach a 30-day best streak record",
      icon: "crown",
      metric: "bestStreak",
      target: 30,
      rewardCoins: 200,
      enabled: true
    },
    quiz_master: {
      id: "quiz_master",
      title: "Quiz Master",
      desc: "Answer 10 KING Trivia Quiz questions correctly",
      icon: "brain",
      metric: "totalQuizWins",
      target: 10,
      rewardCoins: 60,
      enabled: true
    },
    puzzle_king: {
      id: "puzzle_king",
      title: "Puzzle King",
      desc: "Solve 10 KING 3x3 Puzzle challenges",
      icon: "grid",
      metric: "totalPuzzleWins",
      target: 10,
      rewardCoins: 80,
      enabled: true
    },
    coin_collector: {
      id: "coin_collector",
      title: "Coin Collector",
      desc: "Earn 2,000 lifetime KING Coins",
      icon: "coins",
      metric: "totalEarned",
      target: 2e3,
      rewardCoins: 100,
      enabled: true
    },
    arcade_champion: {
      id: "arcade_champion",
      title: "Arcade Champion",
      desc: "Complete 25 KING Arcade mini-games",
      icon: "gamepad",
      metric: "totalGamesPlayed",
      target: 25,
      rewardCoins: 90,
      enabled: true
    },
    silver_member: {
      id: "silver_member",
      title: "Silver Royalty",
      desc: "Unlock Silver VIP Loyalty status",
      icon: "shield",
      metric: "vipTierRank",
      target: 1,
      rewardCoins: 50,
      enabled: true
    },
    gold_king: {
      id: "gold_king",
      title: "Gold Crown",
      desc: "Unlock Gold VIP Loyalty status",
      icon: "award",
      metric: "vipTierRank",
      target: 2,
      rewardCoins: 125,
      enabled: true
    },
    diamond_legend: {
      id: "diamond_legend",
      title: "Diamond Emperor",
      desc: "Unlock Diamond VIP Loyalty status",
      icon: "gem",
      metric: "vipTierRank",
      target: 4,
      rewardCoins: 300,
      enabled: true
    }
  },
  missions: {
    browse_products: {
      id: "browse_products",
      title: "Product Explorer",
      desc: "Open & view any product in KING Shop",
      coins: 15,
      enabled: true,
      period: "daily"
    },
    watch_video: {
      id: "watch_video",
      title: "Watch Product Video",
      desc: "Watch a product video or reel clip",
      coins: 20,
      enabled: true,
      period: "daily"
    },
    share_shop: {
      id: "share_shop",
      title: "Share KING Shop",
      desc: "Share KING Shop link with friends",
      coins: 25,
      enabled: true,
      period: "daily"
    },
    daily_quiz: {
      id: "daily_quiz",
      title: "Daily Trivia Master",
      desc: "Answer today\u2019s KING Quiz correctly",
      coins: 30,
      enabled: true,
      period: "daily"
    },
    daily_checkin_mission: {
      id: "daily_checkin_mission",
      title: "Daily Attendance Bonus",
      desc: "Claim today\u2019s Daily Check-In streak reward",
      coins: 10,
      enabled: true,
      period: "daily"
    },
    play_games_2: {
      id: "play_games_2",
      title: "Arcade Challenger",
      desc: "Complete 2 KING Arcade mini-games today",
      coins: 20,
      enabled: true,
      period: "daily"
    },
    arcade_variety_2: {
      id: "arcade_variety_2",
      title: "Multi-Game Explorer",
      desc: "Play 2 different KING Arcade games today",
      coins: 25,
      enabled: true,
      period: "daily"
    },
    weekly_streak_5: {
      id: "weekly_streak_5",
      title: "Weekly Check-In Champion",
      desc: "Check in 5 days or maintain a 5+ day active streak this week",
      coins: 60,
      enabled: true,
      period: "weekly"
    },
    weekly_quiz_5: {
      id: "weekly_quiz_5",
      title: "Weekly Scholar",
      desc: "Win 5 KING Trivia Quiz challenges this week",
      coins: 50,
      enabled: true,
      period: "weekly"
    }
  },
  games: {
    spin: { enabled: true, maxDailyPlays: 3, minCoins: 10, maxCoins: 45 },
    quiz: { enabled: true, maxDailyPlays: 5, rewardCoins: 25 },
    puzzle: { enabled: true, maxDailyPlays: 5, rewardCoins: 40 },
    scratch: { enabled: true, maxDailyPlays: 1, minCoins: 10, maxCoins: 50, winSegments: [10, 15, 20, 30, 50] },
    memory: { enabled: true, maxDailyPlays: 2, rewardCoins: 30 }
  },
  rewardsCatalog: {
    coupon_500: {
      id: "coupon_500",
      title: "Rs. 500 OFF Discount Coupon",
      desc: "Use on any KING Shop order",
      cost: 250,
      type: "coupon",
      value: "KING500OFF",
      discountAmount: 500,
      minOrderAmount: 2e3,
      expiryDays: 30,
      eligibleCategories: [],
      enabled: true
    },
    coupon_1000: {
      id: "coupon_1000",
      title: "Rs. 1,000 OFF Discount Coupon",
      desc: "Save big on elite items",
      cost: 450,
      type: "coupon",
      value: "KING1000OFF",
      discountAmount: 1e3,
      minOrderAmount: 4500,
      expiryDays: 30,
      eligibleCategories: [],
      enabled: true
    },
    free_delivery: {
      id: "free_delivery",
      title: "Free Delivery Voucher",
      desc: "Zero shipping charges",
      cost: 150,
      type: "delivery",
      value: "FREEDEL2025",
      discountAmount: 0,
      minOrderAmount: 1e3,
      expiryDays: 30,
      eligibleCategories: [],
      enabled: true
    }
  }
};
var KING_QUIZ_BANK = [
  {
    id: "q1",
    question: "What is the official mixed-items luxury store inside KING App?",
    options: [
      "Random Marketplace",
      "KING Gaming Arena Only",
      "KING SHOP (Verified Mixed Collection)",
      "Offline Catalog Only"
    ],
    correctIndex: 2
  },
  {
    id: "q2",
    question: "How do customers place orders directly from KING SHOP?",
    options: [
      "Direct Verified WhatsApp Checkout",
      "Postal Mail Only",
      "Bank Wire Only",
      "In-person Coupon Drop"
    ],
    correctIndex: 0
  },
  {
    id: "q3",
    question: "What currency do you earn from Daily Check-in, Missions, and Mini-Games in KING SHOP?",
    options: ["Star Tokens", "KING Coins", "Silver Gems", "Arcade Credits"],
    correctIndex: 1
  },
  {
    id: "q4",
    question: "What can you redeem KING Coins for in the Rewards Hub?",
    options: [
      "Discount Coupons & Free Delivery Vouchers",
      "Stock Shares",
      "Hardware Repairs",
      "Extra Passwords"
    ],
    correctIndex: 0
  },
  {
    id: "q5",
    question: "When does your Daily Check-In streak reset if you miss claiming for more than a day?",
    options: [
      "After 14 days only",
      "Never resets automatically",
      "Back to Day 1 on the next claim",
      "Only at the start of a new year"
    ],
    correctIndex: 2
  },
  {
    id: "q6",
    question: "At what daily server boundary do KING SHOP Daily Bonuses and Missions reset?",
    options: [
      "Midnight UTC (00:00 UTC)",
      "Every 12 hours locally",
      "Every Sunday noon",
      "Only when manually refreshed by the user"
    ],
    correctIndex: 0
  },
  {
    id: "q7",
    question: "Which ranking metric determines your position on the KING SHOP Leaderboard?",
    options: [
      "Total products favorited",
      "Weekly Coins earned in the current ISO week",
      "Account age in months",
      "Number of comments posted"
    ],
    correctIndex: 1
  },
  {
    id: "q8",
    question: "What happens to your lifetime Coin Balance when the Weekly Leaderboard resets on Monday?",
    options: [
      "It drops to zero every Monday",
      "Half of your coins expire automatically",
      "Your lifetime Coin Balance is preserved safely",
      "Coins convert into profile likes"
    ],
    correctIndex: 2
  },
  {
    id: "q9",
    question: "Which of these actions unlocks the Product Explorer daily mission in KING SHOP?",
    options: [
      "Changing your theme color",
      "Opening and viewing an active product in KING SHOP",
      "Closing the browser tab quickly",
      "Refreshing the leaderboard three times"
    ],
    correctIndex: 1
  },
  {
    id: "q10",
    question: "How do you complete the Watch Product Video daily mission?",
    options: [
      "Watch or play a verified product video reel inside KING SHOP",
      "Download a PDF catalog",
      "Send an empty support message",
      "Switch to offline mode"
    ],
    correctIndex: 0
  },
  {
    id: "q11",
    question: "What happens if you try to redeem a reward voucher without enough KING Coins?",
    options: [
      "Your wallet goes into negative balance",
      "The server blocks redemption until you earn enough Coins",
      "A partial half-coupon is generated",
      "Your streak is deducted instead"
    ],
    correctIndex: 1
  },
  {
    id: "q12",
    question: "How does KING SHOP protect your privacy on the public Weekly Leaderboard?",
    options: [
      "Shows your full email address",
      "Publishes your home city and phone number",
      "Displays only masked nicknames and weekly Coins earned",
      "Shares your private transaction IDs"
    ],
    correctIndex: 2
  },
  {
    id: "q13",
    question: "What goal order solves the 3x3 KING Puzzle Challenge?",
    options: [
      "Tiles 8 down to 1 with empty slot first",
      "Tiles 1 through 8 in order with the empty slot bottom-right",
      "All even numbers in the top row",
      "Any 5 tiles aligned diagonally"
    ],
    correctIndex: 1
  },
  {
    id: "q14",
    question: "Where should you paste a redeemed KING SHOP discount code during checkout?",
    options: [
      "Inside the Direct WhatsApp Order message",
      "In your profile bio",
      "As your account display name",
      "Inside the puzzle board grid"
    ],
    correctIndex: 0
  },
  {
    id: "q15",
    question: "Which product spec on gaming headphones improves positional audio accuracy for footsteps?",
    options: [
      "Cable sleeve color",
      "Packaging box weight",
      "Surround spatial sound & low-latency wireless tuning",
      "Sticker sheet count"
    ],
    correctIndex: 2
  },
  {
    id: "q16",
    question: "What does hot-swappable mean on a mechanical gaming keyboard in KING SHOP?",
    options: [
      "You can replace key switches without soldering",
      "The keyboard charges phones wirelessly",
      "Keycaps melt under heat",
      "Only works with tablets"
    ],
    correctIndex: 0
  },
  {
    id: "q17",
    question: "Why are AMOLED screens popular on smartwatches like the CyberWatch GT?",
    options: [
      "They require bulky external projectors",
      "Deep blacks, crisp contrast, and efficient battery usage",
      "They only display black and white text",
      "They disable Bluetooth connectivity"
    ],
    correctIndex: 1
  },
  {
    id: "q18",
    question: "What does an IPX5 water-resistance rating protect TWS gaming earbuds against?",
    options: [
      "Permanent deep-sea diving",
      "High-heat oven exposure",
      "Sweat and light water splashes",
      "Crushing under heavy weights"
    ],
    correctIndex: 2
  },
  {
    id: "q19",
    question: "Which action unlocks the Daily Trivia Master mission claim button?",
    options: [
      "Answering a KING Trivia Quiz question correctly today",
      "Spinning the Lucky Spin wheel once",
      "Resetting the puzzle board 5 times",
      "Copying a voucher code"
    ],
    correctIndex: 0
  },
  {
    id: "q20",
    question: "What verifies every Coin reward before your KING SHOP wallet balance updates?",
    options: [
      "Client-side browser cookies only",
      "Server-side validation and atomic Firestore transactions",
      "Random browser timer intervals",
      "Manual screenshot uploads for every spin"
    ],
    correctIndex: 1
  }
];
var SPIN_MULTIPLIERS = [10, 15, 20, 25, 30, 45];
var SOLVED_PUZZLE_BOARD = [1, 2, 3, 4, 5, 6, 7, 8, 0];
var VALID_DEMO_PRODUCT_IDS = /* @__PURE__ */ new Set(["demo-prod-1", "demo-prod-2", "demo-prod-3", "demo-prod-4"]);
var MAX_DAILY_REDEMPTIONS_PER_USER = 3;
var RESERVATION_TTL_MS = 15 * 60 * 1e3;
var KING_SHOP_OWNER_WHATSAPP = "923258448284";
function mapServerSpecialOfferRecord(id, data) {
  const imageUrl = sanitizeImageUrl(data.imageUrl);
  const videoUrl = sanitizeOfferMediaUrl(data.videoUrl);
  const videoThumbnailUrl = deriveOfferVideoPosterUrl(videoUrl, data.videoThumbnailUrl);
  const mediaType = data.mediaType === "video" && videoUrl ? "video" : !imageUrl && videoUrl ? "video" : "image";
  return {
    id,
    title: typeof data.title === "string" ? data.title : "Special Offer",
    shortDescription: typeof data.shortDescription === "string" ? data.shortDescription : "",
    description: typeof data.description === "string" ? data.description : "",
    imageUrl,
    mediaType,
    videoUrl: videoUrl || void 0,
    videoThumbnailUrl: videoThumbnailUrl || void 0,
    badgeText: typeof data.badgeText === "string" ? data.badgeText : "",
    originalPrice: typeof data.originalPrice === "number" && Number.isFinite(data.originalPrice) ? data.originalPrice : null,
    discountedPrice: typeof data.discountedPrice === "number" && Number.isFinite(data.discountedPrice) ? data.discountedPrice : null,
    isLimitedOffer: Boolean(data.isLimitedOffer),
    productIds: Array.isArray(data.productIds) ? data.productIds.filter((pid) => typeof pid === "string" && pid.trim().length > 0) : [],
    startAt: typeof data.startAt === "string" && data.startAt.trim() ? data.startAt.trim() : null,
    endAt: typeof data.endAt === "string" && data.endAt.trim() ? data.endAt.trim() : null,
    isActive: data.isActive === true,
    displayOrder: typeof data.displayOrder === "number" && Number.isFinite(data.displayOrder) ? data.displayOrder : 0,
    createdAt: typeof data.createdAt === "string" ? data.createdAt : (/* @__PURE__ */ new Date()).toISOString(),
    updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : (/* @__PURE__ */ new Date()).toISOString()
  };
}
function shuffleQuizOptions(q) {
  const indexed = q.options.map((text, idx) => ({ text, isCorrect: idx === q.correctIndex }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = (0, import_node_crypto2.randomInt)(0, i + 1);
    const tmp = indexed[i];
    indexed[i] = indexed[j];
    indexed[j] = tmp;
  }
  return {
    options: indexed.map((entry) => entry.text),
    correctIndex: indexed.findIndex((entry) => entry.isCorrect)
  };
}
function resolveCouponDiscountAmount(coupon, settings) {
  if (!coupon || coupon.type === "delivery") return 0;
  const explicit = Number(coupon.discountAmount);
  if (Number.isFinite(explicit) && explicit > 0) return Math.round(explicit);
  const rewardId = typeof coupon.rewardId === "string" ? coupon.rewardId : "";
  if (settings?.rewardsCatalog?.[rewardId]?.discountAmount) {
    return Math.max(0, Math.round(Number(settings.rewardsCatalog[rewardId].discountAmount) || 0));
  }
  if (rewardId === "coupon_500") return 500;
  if (rewardId === "coupon_1000") return 1e3;
  const code = String(coupon.code || "");
  const codeMatch = code.match(/KING(\d+)OFF/i) || rewardId.match(/coupon_(\d+)/i);
  if (codeMatch && codeMatch[1]) {
    const parsed = Number(codeMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0) return Math.round(parsed);
  }
  return 0;
}
function normalizeCouponView(coupon, nowMs, settings) {
  const expiresAtMs = Number(coupon?.expiresAtMs) || 0;
  const reservedUntilMs = Number(coupon?.reservedUntilMs) || 0;
  const rawStatus = String(coupon?.status || "active");
  const isCouponExpired = expiresAtMs > 0 && nowMs > expiresAtMs;
  const isReservationActive = rawStatus === "reserved" && reservedUntilMs > nowMs;
  let effectiveStatus = rawStatus;
  if (rawStatus === "used" || rawStatus === "revoked") {
    effectiveStatus = rawStatus;
  } else if (isCouponExpired) {
    effectiveStatus = "expired";
  } else if (rawStatus === "reserved") {
    effectiveStatus = isReservationActive ? "reserved" : "active";
  }
  return {
    ...coupon,
    status: effectiveStatus,
    discountAmount: resolveCouponDiscountAmount(coupon, settings),
    minOrderAmount: Math.max(0, Number(coupon?.minOrderAmount) || 0),
    maxUses: Math.max(1, Number(coupon?.maxUses) || 1),
    usesCount: Math.max(0, Number(coupon?.usesCount) || 0),
    eligibleCategories: Array.isArray(coupon?.eligibleCategories) ? coupon.eligibleCategories.filter((c) => typeof c === "string" && c.trim().length > 0) : [],
    reservedOrderRef: isReservationActive ? String(coupon?.reservedOrderRef || "") : "",
    reservedUntil: isReservationActive ? String(coupon?.reservedUntil || "") : "",
    usedOrderRef: typeof coupon?.usedOrderRef === "string" ? coupon.usedOrderRef : "",
    orderRef: typeof coupon?.usedOrderRef === "string" && coupon.usedOrderRef ? coupon.usedOrderRef : isReservationActive ? String(coupon?.reservedOrderRef || "") : ""
  };
}
function computeSpinSegments(minCoins, maxCoins) {
  const min = Math.max(1, Math.round(minCoins));
  const max = Math.max(min, Math.round(maxCoins));
  if (min === 10 && max === 45) {
    return [...SPIN_MULTIPLIERS];
  }
  return Array.from({ length: 6 }, (_, idx) => Math.round(min + (max - min) * idx / 5));
}
function computeScratchSegments(minCoins, maxCoins) {
  const min = Math.max(1, Math.round(minCoins));
  const max = Math.max(min, Math.round(maxCoins));
  if (min === 10 && max === 50) {
    return [10, 15, 20, 30, 50];
  }
  return Array.from({ length: 5 }, (_, idx) => Math.round(min + (max - min) * idx / 4));
}
function generateScratchGrid(winCoins) {
  const decoys = ["GOLD_STAR", "ROYAL_GEM", "ELITE_WATCH", "BLUE_BOLT", "VELVET_BAG", "VIP_SHIELD"];
  const pool = [
    `CROWN_${winCoins}`,
    `CROWN_${winCoins}`,
    `CROWN_${winCoins}`,
    ...decoys
  ];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = (0, import_node_crypto2.randomInt)(0, i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool;
}
var KING_MEMORY_SYMBOLS = ["CROWN", "WATCH", "GEM", "BOLT", "SHIELD", "STAR"];
function generateMemoryDeck() {
  const deck = [...KING_MEMORY_SYMBOLS, ...KING_MEMORY_SYMBOLS];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = (0, import_node_crypto2.randomInt)(0, i + 1);
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}
function isValidTimeZone(tz) {
  if (!tz || typeof tz !== "string") return false;
  try {
    Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(/* @__PURE__ */ new Date());
    return true;
  } catch {
    return false;
  }
}
function getServerDateKey(now = /* @__PURE__ */ new Date(), timeZone = "Asia/Karachi") {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : "Asia/Karachi";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value || "1970";
  const m = parts.find((p) => p.type === "month")?.value || "01";
  const d = parts.find((p) => p.type === "day")?.value || "01";
  return `${y}-${m}-${d}`;
}
function addCalendarDays(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y || 1970, (m || 1) - 1, (d || 1) + deltaDays));
  return utc.toISOString().split("T")[0];
}
function calendarDaysBetween(olderDateKey, newerDateKey) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(olderDateKey) || !/^\d{4}-\d{2}-\d{2}$/.test(newerDateKey)) {
    return 9999;
  }
  const [y1, m1, d1] = olderDateKey.split("-").map(Number);
  const [y2, m2, d2] = newerDateKey.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5);
}
function getPreviousServerDateKey(now = /* @__PURE__ */ new Date(), timeZone = "Asia/Karachi") {
  return addCalendarDays(getServerDateKey(now, timeZone), -1);
}
function getNextUtcMidnightIso(now = /* @__PURE__ */ new Date(), timeZone = "Asia/Karachi") {
  const todayKey = getServerDateKey(now, timeZone);
  let lo = now.getTime();
  let hi = lo + 26 * 60 * 60 * 1e3;
  while (hi - lo > 1e3) {
    const mid = Math.floor((lo + hi) / 2);
    if (getServerDateKey(new Date(mid), timeZone) === todayKey) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return new Date(Math.ceil(hi / 1e3) * 1e3).toISOString();
}
function getIsoWeekKey(now = /* @__PURE__ */ new Date(), timeZone = "Asia/Karachi") {
  const localKey = getServerDateKey(now, timeZone);
  const [y, m, dNum] = localKey.split("-").map(Number);
  const d = new Date(Date.UTC(y, (m || 1) - 1, dNum || 1));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 864e5 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}
function generateSolvablePuzzleBoard(shuffleSteps = 14) {
  const board = [...SOLVED_PUZZLE_BOARD];
  let emptyIdx = 8;
  let lastEmptyIdx = -1;
  for (let i = 0; i < shuffleSteps; i++) {
    const row = Math.floor(emptyIdx / 3);
    const col = emptyIdx % 3;
    const neighbors = [];
    if (row > 0) neighbors.push(emptyIdx - 3);
    if (row < 2) neighbors.push(emptyIdx + 3);
    if (col > 0) neighbors.push(emptyIdx - 1);
    if (col < 2) neighbors.push(emptyIdx + 1);
    const candidates = neighbors.filter((n) => n !== lastEmptyIdx);
    const pickList = candidates.length > 0 ? candidates : neighbors;
    const nextIdx = pickList[(0, import_node_crypto2.randomInt)(0, pickList.length)];
    board[emptyIdx] = board[nextIdx];
    board[nextIdx] = 0;
    lastEmptyIdx = emptyIdx;
    emptyIdx = nextIdx;
  }
  const isSolved = board.every((val, idx) => val === SOLVED_PUZZLE_BOARD[idx]);
  if (isSolved) {
    board[8] = board[7];
    board[7] = 0;
  }
  return board;
}
function verifyPuzzleMoves(initialBoard, moves) {
  if (!Array.isArray(initialBoard) || initialBoard.length !== 9) return false;
  if (!Array.isArray(moves) || moves.length === 0 || moves.length > 500) return false;
  const board = initialBoard.map((n) => Number(n));
  let emptyIdx = board.indexOf(0);
  if (emptyIdx < 0) return false;
  for (const rawTileIdx of moves) {
    if (typeof rawTileIdx !== "number" || !Number.isInteger(rawTileIdx) || rawTileIdx < 0 || rawTileIdx > 8) {
      return false;
    }
    const row = Math.floor(rawTileIdx / 3);
    const col = rawTileIdx % 3;
    const emptyRow = Math.floor(emptyIdx / 3);
    const emptyCol = emptyIdx % 3;
    const manhattan = Math.abs(row - emptyRow) + Math.abs(col - emptyCol);
    if (manhattan !== 1) {
      return false;
    }
    board[emptyIdx] = board[rawTileIdx];
    board[rawTileIdx] = 0;
    emptyIdx = rawTileIdx;
  }
  return board.every((val, idx) => val === SOLVED_PUZZLE_BOARD[idx]);
}
function clampInt(val, fallback, min, max) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}
function sanitizeSafeId(raw, maxLen = 64) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLen) return "";
  if (!/^[a-zA-Z0-9_.-]+$/.test(trimmed)) return "";
  return trimmed;
}
function maskNickname(raw, uid) {
  const clean = String(raw || "").trim();
  if (!clean) {
    return `King_${uid.slice(0, 4)}`;
  }
  if (clean.length <= 2) {
    return `${clean[0]}***`;
  }
  return `${clean.slice(0, 3)}***`;
}
function createPerUserMutationLimiter(windowMs, maxRequests) {
  const hits = /* @__PURE__ */ new Map();
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits.entries()) {
      if (now > v.resetTime) hits.delete(k);
    }
  }, windowMs);
  if (typeof timer.unref === "function") timer.unref();
  const handler = Object.assign(
    (req, res, next) => {
      const uid = req.user?.uid || req.ip || "anon";
      const key = `${uid}:${req.path}`;
      const now = Date.now();
      let rec = hits.get(key);
      if (!rec || now > rec.resetTime) {
        rec = { count: 1, resetTime: now + windowMs };
        hits.set(key, rec);
        return next();
      }
      rec.count += 1;
      if (rec.count > maxRequests) {
        return res.status(429).json({
          error: { message: "Too many reward actions. Please wait a moment and try again." }
        });
      }
      next();
    },
    {
      reset: () => hits.clear()
    }
  );
  return handler;
}
function mergeSettings(raw) {
  const base = structuredClone(DEFAULT_KING_SHOP_SETTINGS);
  if (!raw || typeof raw !== "object") return base;
  if (typeof raw.rewardsEnabled === "boolean") base.rewardsEnabled = raw.rewardsEnabled;
  if (raw.welcomeBonusCoins !== void 0) {
    base.welcomeBonusCoins = clampInt(raw.welcomeBonusCoins, base.welcomeBonusCoins, 0, 500);
  }
  if (raw.dailyCheckinCoins !== void 0) {
    base.dailyCheckinCoins = clampInt(raw.dailyCheckinCoins, base.dailyCheckinCoins, 1, 500);
  }
  if (raw.streakConfig && typeof raw.streakConfig === "object") {
    if (typeof raw.streakConfig.timezone === "string" && isValidTimeZone(raw.streakConfig.timezone.trim())) {
      base.streakConfig.timezone = raw.streakConfig.timezone.trim();
    }
    if (typeof raw.streakConfig.useProgressiveSchedule === "boolean") {
      base.streakConfig.useProgressiveSchedule = raw.streakConfig.useProgressiveSchedule;
    }
    if (Array.isArray(raw.streakConfig.schedule) && raw.streakConfig.schedule.length === 7) {
      base.streakConfig.schedule = raw.streakConfig.schedule.map(
        (val, idx) => clampInt(val, base.streakConfig.schedule[idx], 1, 1e3)
      );
    }
    if (raw.streakConfig.day7BonusCoins !== void 0) {
      base.streakConfig.day7BonusCoins = clampInt(
        raw.streakConfig.day7BonusCoins,
        base.streakConfig.day7BonusCoins,
        0,
        500
      );
    }
    if (raw.streakConfig.graceDays !== void 0) {
      base.streakConfig.graceDays = clampInt(raw.streakConfig.graceDays, base.streakConfig.graceDays, 0, 3);
    }
    if (raw.streakConfig.missedDayResetPolicy === "reset_to_day_1" || raw.streakConfig.missedDayResetPolicy === "reset_to_1" || raw.streakConfig.missedDayResetPolicy === "decrement_by_one") {
      base.streakConfig.missedDayResetPolicy = raw.streakConfig.missedDayResetPolicy === "reset_to_1" ? "reset_to_day_1" : raw.streakConfig.missedDayResetPolicy;
    }
  }
  if (raw.economyConfig && typeof raw.economyConfig === "object") {
    if (raw.economyConfig.globalDailyEarnCap !== void 0) {
      base.economyConfig.globalDailyEarnCap = clampInt(
        raw.economyConfig.globalDailyEarnCap,
        base.economyConfig.globalDailyEarnCap,
        25,
        5e3
      );
    }
    if (raw.economyConfig.sourceDailyCaps && typeof raw.economyConfig.sourceDailyCaps === "object") {
      const sc = raw.economyConfig.sourceDailyCaps;
      base.economyConfig.sourceDailyCaps.checkin = clampInt(
        sc.checkin,
        base.economyConfig.sourceDailyCaps.checkin,
        10,
        2e3
      );
      base.economyConfig.sourceDailyCaps.game = clampInt(
        sc.game,
        base.economyConfig.sourceDailyCaps.game,
        10,
        2e3
      );
      base.economyConfig.sourceDailyCaps.mission = clampInt(
        sc.mission,
        base.economyConfig.sourceDailyCaps.mission,
        10,
        2e3
      );
      base.economyConfig.sourceDailyCaps.achievement = clampInt(
        sc.achievement,
        base.economyConfig.sourceDailyCaps.achievement,
        10,
        3e3
      );
    }
  }
  if (raw.vipConfig && typeof raw.vipConfig === "object") {
    if (typeof raw.vipConfig.enabled === "boolean") base.vipConfig.enabled = raw.vipConfig.enabled;
    if (raw.vipConfig.maxMultiplierPercent !== void 0) {
      base.vipConfig.maxMultiplierPercent = clampInt(
        raw.vipConfig.maxMultiplierPercent,
        base.vipConfig.maxMultiplierPercent,
        0,
        25
      );
    }
    if (raw.vipConfig.maxBonusCoinsPerAction !== void 0) {
      base.vipConfig.maxBonusCoinsPerAction = clampInt(
        raw.vipConfig.maxBonusCoinsPerAction,
        base.vipConfig.maxBonusCoinsPerAction,
        0,
        200
      );
    }
    if (raw.vipConfig.downgradePolicy === "never" || raw.vipConfig.downgradePolicy === "recalculate_on_refund") {
      base.vipConfig.downgradePolicy = raw.vipConfig.downgradePolicy;
    }
    if (raw.vipConfig.tiers && typeof raw.vipConfig.tiers === "object") {
      for (const tierKey of ["bronze", "silver", "gold", "platinum", "diamond"]) {
        const t = raw.vipConfig.tiers[tierKey];
        if (t && typeof t === "object") {
          if (typeof t.label === "string" && t.label.trim()) base.vipConfig.tiers[tierKey].label = t.label.trim().slice(0, 32);
          if (t.minSpend !== void 0) {
            base.vipConfig.tiers[tierKey].minSpend = tierKey === "bronze" ? 0 : clampInt(t.minSpend, base.vipConfig.tiers[tierKey].minSpend, 100, 1e7);
          }
          if (t.multiplierPercent !== void 0) {
            base.vipConfig.tiers[tierKey].multiplierPercent = clampInt(
              t.multiplierPercent,
              base.vipConfig.tiers[tierKey].multiplierPercent,
              0,
              base.vipConfig.maxMultiplierPercent
            );
          }
          if (typeof t.perkLabel === "string" && t.perkLabel.trim()) {
            base.vipConfig.tiers[tierKey].perkLabel = t.perkLabel.trim().slice(0, 120);
          }
          if (typeof t.enabled === "boolean") {
            base.vipConfig.tiers[tierKey].enabled = tierKey === "bronze" ? true : t.enabled;
          }
        }
      }
    }
  }
  if (raw.achievements && typeof raw.achievements === "object") {
    for (const key of Object.keys(base.achievements)) {
      const a = raw.achievements[key];
      if (a && typeof a === "object") {
        if (typeof a.title === "string" && a.title.trim()) base.achievements[key].title = a.title.trim().slice(0, 80);
        if (typeof a.desc === "string" && a.desc.trim()) base.achievements[key].desc = a.desc.trim().slice(0, 140);
        if (a.rewardCoins !== void 0) {
          base.achievements[key].rewardCoins = clampInt(a.rewardCoins, base.achievements[key].rewardCoins, 1, 2e3);
        }
        if (a.target !== void 0) {
          base.achievements[key].target = clampInt(a.target, base.achievements[key].target, 1, 1e6);
        }
        if (typeof a.enabled === "boolean") base.achievements[key].enabled = a.enabled;
      }
    }
  }
  if (raw.missions && typeof raw.missions === "object") {
    for (const key of Object.keys(base.missions)) {
      const m = raw.missions[key];
      if (m && typeof m === "object") {
        if (typeof m.title === "string" && m.title.trim()) base.missions[key].title = m.title.trim().slice(0, 80);
        if (typeof m.desc === "string" && m.desc.trim()) base.missions[key].desc = m.desc.trim().slice(0, 140);
        if (m.coins !== void 0) base.missions[key].coins = clampInt(m.coins, base.missions[key].coins, 1, 500);
        if (typeof m.enabled === "boolean") base.missions[key].enabled = m.enabled;
      }
    }
  }
  if (raw.games && typeof raw.games === "object") {
    if (raw.games.spin && typeof raw.games.spin === "object") {
      if (typeof raw.games.spin.enabled === "boolean") base.games.spin.enabled = raw.games.spin.enabled;
      base.games.spin.maxDailyPlays = clampInt(raw.games.spin.maxDailyPlays, base.games.spin.maxDailyPlays, 1, 25);
      base.games.spin.minCoins = clampInt(raw.games.spin.minCoins, base.games.spin.minCoins, 1, 200);
      base.games.spin.maxCoins = clampInt(raw.games.spin.maxCoins, base.games.spin.maxCoins, base.games.spin.minCoins, 500);
    }
    if (raw.games.quiz && typeof raw.games.quiz === "object") {
      if (typeof raw.games.quiz.enabled === "boolean") base.games.quiz.enabled = raw.games.quiz.enabled;
      base.games.quiz.maxDailyPlays = clampInt(raw.games.quiz.maxDailyPlays, base.games.quiz.maxDailyPlays, 1, 25);
      base.games.quiz.rewardCoins = clampInt(raw.games.quiz.rewardCoins, base.games.quiz.rewardCoins, 1, 500);
    }
    if (raw.games.puzzle && typeof raw.games.puzzle === "object") {
      if (typeof raw.games.puzzle.enabled === "boolean") base.games.puzzle.enabled = raw.games.puzzle.enabled;
      base.games.puzzle.maxDailyPlays = clampInt(raw.games.puzzle.maxDailyPlays, base.games.puzzle.maxDailyPlays, 1, 25);
      base.games.puzzle.rewardCoins = clampInt(raw.games.puzzle.rewardCoins, base.games.puzzle.rewardCoins, 1, 500);
    }
    if (raw.games.scratch && typeof raw.games.scratch === "object") {
      if (typeof raw.games.scratch.enabled === "boolean") base.games.scratch.enabled = raw.games.scratch.enabled;
      base.games.scratch.maxDailyPlays = clampInt(raw.games.scratch.maxDailyPlays, base.games.scratch.maxDailyPlays, 1, 25);
      base.games.scratch.minCoins = clampInt(raw.games.scratch.minCoins, base.games.scratch.minCoins, 1, 200);
      base.games.scratch.maxCoins = clampInt(
        raw.games.scratch.maxCoins,
        base.games.scratch.maxCoins,
        base.games.scratch.minCoins,
        500
      );
      if (Array.isArray(raw.games.scratch.winSegments) && raw.games.scratch.winSegments.length === 5) {
        base.games.scratch.winSegments = raw.games.scratch.winSegments.map(
          (seg, idx) => clampInt(
            seg,
            computeScratchSegments(base.games.scratch.minCoins, base.games.scratch.maxCoins)[idx],
            base.games.scratch.minCoins,
            base.games.scratch.maxCoins
          )
        );
      } else {
        base.games.scratch.winSegments = computeScratchSegments(base.games.scratch.minCoins, base.games.scratch.maxCoins);
      }
    }
    if (raw.games.memory && typeof raw.games.memory === "object") {
      if (typeof raw.games.memory.enabled === "boolean") base.games.memory.enabled = raw.games.memory.enabled;
      base.games.memory.maxDailyPlays = clampInt(raw.games.memory.maxDailyPlays, base.games.memory.maxDailyPlays, 1, 25);
      base.games.memory.rewardCoins = clampInt(raw.games.memory.rewardCoins, base.games.memory.rewardCoins, 1, 500);
    }
  }
  if (raw.rewardsCatalog && typeof raw.rewardsCatalog === "object") {
    for (const key of Object.keys(raw.rewardsCatalog)) {
      const r = raw.rewardsCatalog[key];
      const safeKey = sanitizeSafeId(key, 48);
      if (!safeKey || !r || typeof r !== "object") continue;
      const existing = base.rewardsCatalog[safeKey];
      base.rewardsCatalog[safeKey] = {
        id: safeKey,
        title: typeof r.title === "string" && r.title.trim() ? r.title.trim().slice(0, 80) : existing?.title || "Reward",
        desc: typeof r.desc === "string" && r.desc.trim() ? r.desc.trim().slice(0, 140) : existing?.desc || "KING Shop Reward",
        cost: clampInt(r.cost, existing?.cost ?? 200, 10, 1e5),
        type: r.type === "delivery" ? "delivery" : "coupon",
        value: typeof r.value === "string" && /^[A-Z0-9_-]{3,24}$/i.test(r.value.trim()) ? r.value.trim().toUpperCase() : existing?.value || "KINGREWARD",
        discountAmount: r.type === "delivery" ? 0 : clampInt(r.discountAmount, existing?.discountAmount ?? 0, 0, 1e6),
        minOrderAmount: clampInt(r.minOrderAmount, existing?.minOrderAmount ?? 0, 0, 1e6),
        expiryDays: clampInt(r.expiryDays, existing?.expiryDays ?? 30, 1, 365),
        eligibleCategories: Array.isArray(r.eligibleCategories) ? r.eligibleCategories.map((cat) => typeof cat === "string" ? cat.trim().slice(0, 48) : "").filter(Boolean).slice(0, 12) : existing?.eligibleCategories || [],
        enabled: typeof r.enabled === "boolean" ? r.enabled : existing?.enabled ?? true
      };
    }
  }
  return base;
}
var AI_SCAN_RATE_LIMIT_MAX_SCANS = 10;
var AI_SCAN_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1e3;
var AI_SCAN_RATE_LIMIT_REDIS_KEY_PREFIX = "king:ratelimit:ai_scan:v1:";
var AI_SCAN_SLIDING_WINDOW_LUA = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]
local cutoff = now - window

redis.call('ZREMRANGEBYSCORE', key, '-inf', cutoff)
local current = tonumber(redis.call('ZCARD', key))

if current >= limit then
  local oldest = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
  local oldestScore = now
  if oldest[2] then
    oldestScore = tonumber(oldest[2])
  end
  local retryAfterMs = (oldestScore + window) - now
  if retryAfterMs < 1000 then
    retryAfterMs = 1000
  end
  local ttlSec = math.ceil(window / 1000) + 60
  redis.call('EXPIRE', key, ttlSec)
  return {0, current, retryAfterMs}
end

redis.call('ZADD', key, now, member)
local ttlSec = math.ceil(window / 1000) + 60
redis.call('EXPIRE', key, ttlSec)
return {1, current + 1, 0}
`.trim();
function registerKingShopRoutes(app, adminApp, authenticateFirebaseToken, requireSuperAdmin, generalApiRateLimiter, options = {}) {
  const getDb = () => options.dbOverride || (0, import_firestore.getFirestore)(adminApp, FIRESTORE_DB_ID);
  const getNow = () => options.nowProvider ? options.nowProvider() : /* @__PURE__ */ new Date();
  const jsonParser = import_express2.default.json({ limit: "16kb" });
  const mutationRateLimiter = createPerUserMutationLimiter(6e4, 25);
  const arcadeFlipRateLimiter = createPerUserMutationLimiter(6e4, 120);
  async function loadSettings(db) {
    try {
      const snap = await db.collection("king_shop_settings").doc("config").get();
      if (!snap.exists) return structuredClone(DEFAULT_KING_SHOP_SETTINGS);
      return mergeSettings(snap.data());
    } catch {
      return structuredClone(DEFAULT_KING_SHOP_SETTINGS);
    }
  }
  function resolveWalletStateForTx(walletSnap, uid, settings, now, tx, db) {
    const tz = settings.streakConfig.timezone;
    const currentWeekKey = getIsoWeekKey(now, tz);
    const todayStr = getServerDateKey(now, tz);
    const nowIso = now.toISOString();
    if (!walletSnap.exists) {
      const initial = Math.max(0, settings.welcomeBonusCoins);
      const walletRef = db.collection("king_shop_wallets").doc(uid);
      const emptySources = {
        checkin: 0,
        game: 0,
        mission: 0,
        achievement: 0
      };
      tx.set(walletRef, {
        uid,
        balance: initial,
        totalEarned: initial,
        totalSpent: 0,
        weeklyEarned: initial,
        weekKey: currentWeekKey,
        dailyEarned: 0,
        dailyKey: todayStr,
        dailySourceEarned: emptySources,
        lastCheckinDate: "",
        streak: 0,
        bestStreak: 0,
        graceUsedCount: 0,
        milestone7Count: 0,
        has7DayBadge: false,
        totalCheckins: 0,
        totalQuizWins: 0,
        totalPuzzleWins: 0,
        totalGamesPlayed: 0,
        weeklyCheckinDates: [],
        weeklyCheckinWeekKey: currentWeekKey,
        weeklyQuizWins: 0,
        weeklyQuizWeekKey: currentWeekKey,
        leaderboardOptOut: false,
        createdAt: nowIso,
        updatedAt: nowIso
      });
      if (initial > 0) {
        const txRef = db.collection("king_shop_transactions").doc();
        tx.set(txRef, {
          id: txRef.id,
          uid,
          type: "welcome_bonus",
          title: "KING Shop Welcome Bonus",
          coins: initial,
          createdAt: nowIso
        });
      }
      return {
        balance: initial,
        totalEarned: initial,
        totalSpent: 0,
        weeklyEarned: initial,
        weekKey: currentWeekKey,
        dailyEarned: 0,
        dailyKey: todayStr,
        dailySourceEarned: emptySources,
        lastCheckinDate: "",
        streak: 0,
        bestStreak: 0,
        graceUsedCount: 0,
        milestone7Count: 0,
        has7DayBadge: false,
        totalCheckins: 0,
        totalQuizWins: 0,
        totalPuzzleWins: 0,
        totalGamesPlayed: 0,
        weeklyCheckinDates: [],
        weeklyQuizWins: 0,
        leaderboardOptOut: false
      };
    }
    const data = walletSnap.data() || {};
    const totalEarned = Math.max(0, Number(data.totalEarned) || 0);
    const totalSpent = Math.max(0, Number(data.totalSpent) || 0);
    const computedBalance = Math.max(0, totalEarned - totalSpent);
    const storedWeekKey = typeof data.weekKey === "string" ? data.weekKey : "";
    const weeklyEarned = storedWeekKey === currentWeekKey ? Math.max(0, Number(data.weeklyEarned) || 0) : 0;
    const isSameDay = typeof data.dailyKey === "string" && data.dailyKey === todayStr;
    const rawSources = isSameDay && data.dailySourceEarned && typeof data.dailySourceEarned === "object" ? data.dailySourceEarned : {};
    const dailySourceEarned = {
      checkin: Math.max(0, Number(rawSources.checkin) || 0),
      game: Math.max(0, Number(rawSources.game) || 0),
      mission: Math.max(0, Number(rawSources.mission) || 0),
      achievement: Math.max(0, Number(rawSources.achievement) || 0)
    };
    const dailyEarned = isSameDay ? Math.max(0, Number(data.dailyEarned) || 0) : 0;
    const streak = Math.max(0, Number(data.streak) || 0);
    const bestStreak = Math.max(streak, Number(data.bestStreak) || 0);
    const weeklyCheckinDates = data.weeklyCheckinWeekKey === currentWeekKey && Array.isArray(data.weeklyCheckinDates) ? data.weeklyCheckinDates.map(String) : [];
    const weeklyQuizWins = data.weeklyQuizWeekKey === currentWeekKey ? Math.max(0, Number(data.weeklyQuizWins) || 0) : 0;
    return {
      balance: computedBalance,
      totalEarned,
      totalSpent,
      weeklyEarned,
      weekKey: currentWeekKey,
      dailyEarned,
      dailyKey: todayStr,
      dailySourceEarned,
      lastCheckinDate: typeof data.lastCheckinDate === "string" ? data.lastCheckinDate : "",
      streak,
      bestStreak,
      graceUsedCount: Math.max(0, Number(data.graceUsedCount) || 0),
      milestone7Count: Math.max(0, Number(data.milestone7Count) || 0),
      has7DayBadge: Boolean(data.has7DayBadge),
      totalCheckins: Math.max(0, Number(data.totalCheckins) || 0),
      totalQuizWins: Math.max(0, Number(data.totalQuizWins) || 0),
      totalPuzzleWins: Math.max(0, Number(data.totalPuzzleWins) || 0),
      totalGamesPlayed: Math.max(0, Number(data.totalGamesPlayed) || 0),
      weeklyCheckinDates,
      weeklyQuizWins,
      leaderboardOptOut: Boolean(data.leaderboardOptOut)
    };
  }
  function applyDailyCapCheck(state, requestedCoins, source, settings) {
    const globalCap = settings.economyConfig.globalDailyEarnCap;
    const sourceCap = settings.economyConfig.sourceDailyCaps[source];
    const currentSourceEarned = state.dailySourceEarned[source] || 0;
    const globalRemaining = Math.max(0, globalCap - state.dailyEarned);
    const sourceRemaining = Math.max(0, sourceCap - currentSourceEarned);
    const allowedRemaining = Math.min(globalRemaining, sourceRemaining);
    if (allowedRemaining <= 0) {
      throw Object.assign(
        new Error(
          globalRemaining <= 0 ? `Daily earning limit reached (${state.dailyEarned}/${globalCap} Coins today). Come back after midnight reset!` : `Daily ${source} earning cap reached (${currentSourceEarned}/${sourceCap} Coins today). Try another activity!`
        ),
        { statusCode: 429 }
      );
    }
    const creditedCoins = Math.min(Math.max(0, Math.round(requestedCoins)), allowedRemaining);
    return {
      creditedCoins,
      nextDailyEarned: state.dailyEarned + creditedCoins,
      nextDailySourceEarned: {
        ...state.dailySourceEarned,
        [source]: currentSourceEarned + creditedCoins
      }
    };
  }
  const VIP_TIER_ORDER = ["bronze", "silver", "gold", "platinum", "diamond"];
  function getVipTierRank(tier) {
    const idx = VIP_TIER_ORDER.indexOf(tier);
    return idx >= 0 ? idx : 0;
  }
  function resolveTierFromSpend(spendTotal, settings) {
    let resolved = "bronze";
    for (const tierId of VIP_TIER_ORDER) {
      const cfg = settings.vipConfig.tiers[tierId];
      if (cfg && cfg.enabled && spendTotal >= cfg.minSpend) {
        resolved = tierId;
      }
    }
    return resolved;
  }
  function resolveEffectiveVipProfile(rawVipData, settings) {
    const data = rawVipData && typeof rawVipData === "object" ? rawVipData : {};
    const verifiedSpendTotal = Math.max(0, Math.round(Number(data.verifiedSpendTotal) || 0));
    const verifiedOrderCount = Math.max(0, Math.round(Number(data.verifiedOrderCount) || 0));
    const spendTier = resolveTierFromSpend(verifiedSpendTotal, settings);
    const lifetimePeakTierRaw = typeof data.lifetimePeakTier === "string" ? data.lifetimePeakTier : "bronze";
    const lifetimePeakRank = Math.max(getVipTierRank(spendTier), getVipTierRank(lifetimePeakTierRaw));
    const lifetimePeakTier = VIP_TIER_ORDER[lifetimePeakRank] || "bronze";
    const overrideRaw = typeof data.manualOverrideTier === "string" ? data.manualOverrideTier : "";
    const hasOverride = VIP_TIER_ORDER.includes(overrideRaw);
    const effectiveTier = hasOverride ? overrideRaw : settings.vipConfig.downgradePolicy === "never" ? lifetimePeakTier : spendTier;
    const effectiveRank = getVipTierRank(effectiveTier);
    const tierCfg = settings.vipConfig.tiers[effectiveTier] || settings.vipConfig.tiers.bronze;
    const multiplierPercent = settings.vipConfig.enabled ? Math.min(settings.vipConfig.maxMultiplierPercent, Math.max(0, tierCfg.multiplierPercent)) : 0;
    let nextTier = null;
    let nextTierMinSpend = 0;
    let amountToNextTier = 0;
    for (let i = effectiveRank + 1; i < VIP_TIER_ORDER.length; i++) {
      const candidateId = VIP_TIER_ORDER[i];
      const candidate = settings.vipConfig.tiers[candidateId];
      if (candidate && candidate.enabled) {
        nextTier = candidateId;
        nextTierMinSpend = candidate.minSpend;
        amountToNextTier = Math.max(0, candidate.minSpend - verifiedSpendTotal);
        break;
      }
    }
    const vipScore = effectiveRank * 1e6 + Math.min(999999, verifiedSpendTotal);
    return {
      tier: effectiveTier,
      tierLabel: tierCfg.label,
      tierRank: effectiveRank,
      perkLabel: tierCfg.perkLabel,
      multiplierPercent,
      verifiedSpendTotal,
      verifiedOrderCount,
      lifetimePeakTier,
      manualOverrideTier: hasOverride ? overrideRaw : "",
      manualOverrideReason: typeof data.manualOverrideReason === "string" ? data.manualOverrideReason : "",
      nextTier,
      nextTierLabel: nextTier ? settings.vipConfig.tiers[nextTier]?.label || nextTier : null,
      nextTierMinSpend,
      amountToNextTier,
      vipScore,
      countedOrderRefs: Array.isArray(data.countedOrderRefs) ? data.countedOrderRefs.map(String) : []
    };
  }
  function computeVipBonusCoins(baseCoins, sourceType, vipProfile, settings) {
    if (!settings.vipConfig.enabled || sourceType !== "daily_checkin" && sourceType !== "game" || vipProfile.multiplierPercent <= 0 || baseCoins <= 0) {
      return { baseCoins, vipBonusCoins: 0, totalRequested: baseCoins };
    }
    const rawBonus = Math.round(baseCoins * vipProfile.multiplierPercent / 100);
    const vipBonusCoins = Math.min(settings.vipConfig.maxBonusCoinsPerAction, Math.max(0, rawBonus));
    return {
      baseCoins,
      vipBonusCoins,
      totalRequested: baseCoins + vipBonusCoins
    };
  }
  function getAchievementMetricValue(metric, walletState, vipRank) {
    switch (metric) {
      case "totalCheckins":
        return walletState.totalCheckins;
      case "bestStreak":
        return walletState.bestStreak;
      case "totalQuizWins":
        return walletState.totalQuizWins;
      case "totalPuzzleWins":
        return walletState.totalPuzzleWins;
      case "totalEarned":
        return walletState.totalEarned;
      case "totalGamesPlayed":
        return walletState.totalGamesPlayed;
      case "vipTierRank":
        return vipRank;
      default:
        return 0;
    }
  }
  function computeStreakOutcome(lastCheckinDate, todayStr, currentStreak, settings) {
    let nextStreak = 1;
    let usedGrace = false;
    if (lastCheckinDate) {
      const diff = calendarDaysBetween(lastCheckinDate, todayStr);
      if (diff === 1) {
        nextStreak = currentStreak + 1;
      } else if (diff > 1 && diff - 1 <= settings.streakConfig.graceDays) {
        nextStreak = currentStreak + 1;
        usedGrace = true;
      } else if (diff > 1 && settings.streakConfig.missedDayResetPolicy === "decrement_by_one") {
        nextStreak = Math.max(1, currentStreak - 1);
      } else {
        nextStreak = 1;
      }
    }
    const cycleDay = (nextStreak - 1) % 7 + 1;
    const baseScheduled = settings.streakConfig.useProgressiveSchedule ? settings.streakConfig.schedule[cycleDay - 1] ?? settings.dailyCheckinCoins : settings.dailyCheckinCoins;
    const isDay7Milestone = cycleDay === 7;
    const bonus = isDay7Milestone ? settings.streakConfig.day7BonusCoins : 0;
    return {
      nextStreak,
      usedGrace,
      cycleDay,
      rewardCoins: Math.max(1, baseScheduled + bonus),
      isDay7Milestone
    };
  }
  async function queryUserDocsSorted(db, collectionName, uid, limitCount) {
    try {
      const snap = await db.collection(collectionName).where("uid", "==", uid).orderBy("createdAt", "desc").limit(limitCount).get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (err) {
      const msg = String(err?.message || "").toLowerCase();
      if (err?.code === 9 || err?.code === "failed-precondition" || msg.includes("index")) {
        const fallbackSnap = await db.collection(collectionName).where("uid", "==", uid).limit(Math.max(limitCount, 50)).get();
        return fallbackSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(
          (a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
        ).slice(0, limitCount);
      }
      throw err;
    }
  }
  app.get("/api/shop/special-offers", generalApiRateLimiter, async (_req, res) => {
    try {
      const db = getDb();
      const nowMs = getNow().getTime();
      const snap = await db.collection("king_shop_special_offers").where("isActive", "==", true).get();
      const visibleOffers = sortSpecialOffers(
        snap.docs.map((d) => mapServerSpecialOfferRecord(d.id, d.data() || {})).filter((offer) => isOfferCurrentlyVisible(offer, nowMs))
      );
      res.setHeader("Cache-Control", "no-store");
      return res.json({ offers: visibleOffers, serverNow: new Date(nowMs).toISOString() });
    } catch (err) {
      return res.status(500).json({ error: { message: "Failed to load active special offers" } });
    }
  });
  app.get("/api/shop/wallet", generalApiRateLimiter, authenticateFirebaseToken, async (req, res) => {
    try {
      const user = req.user;
      const db = getDb();
      const now = getNow();
      const settings = await loadSettings(db);
      const tz = settings.streakConfig.timezone;
      const todayStr = getServerDateKey(now, tz);
      const walletRef = db.collection("king_shop_wallets").doc(user.uid);
      const walletState = await db.runTransaction(async (tx) => {
        const walletSnap = await tx.get(walletRef);
        const state = resolveWalletStateForTx(walletSnap, user.uid, settings, now, tx, db);
        if (walletSnap.exists && (walletSnap.data()?.weekKey !== state.weekKey || walletSnap.data()?.dailyKey !== state.dailyKey)) {
          tx.set(
            walletRef,
            {
              weekKey: state.weekKey,
              weeklyEarned: state.weeklyEarned,
              dailyKey: state.dailyKey,
              dailyEarned: state.dailyEarned,
              dailySourceEarned: state.dailySourceEarned,
              weeklyCheckinDates: state.weeklyCheckinDates,
              weeklyCheckinWeekKey: state.weekKey,
              weeklyQuizWins: state.weeklyQuizWins,
              weeklyQuizWeekKey: state.weekKey,
              updatedAt: now.toISOString()
            },
            { merge: true }
          );
        }
        return state;
      });
      const missionKeys = Object.keys(settings.missions);
      const achievementKeys = Object.keys(settings.achievements);
      const missionRefs = missionKeys.map((mId) => {
        const periodKey = settings.missions[mId]?.period === "weekly" ? walletState.weekKey : todayStr;
        return db.collection("king_shop_missions").doc(`${user.uid}_${mId}_${periodKey}`);
      });
      const achievementRefs = achievementKeys.map(
        (aId) => db.collection("king_shop_achievements").doc(`${user.uid}_${aId}`)
      );
      const progressRef = db.collection("king_shop_mission_progress").doc(`${user.uid}_${todayStr}`);
      const checkinRef = db.collection("king_shop_checkins").doc(`${user.uid}_${todayStr}`);
      const vipProfileRef = db.collection("king_shop_vip_profiles").doc(user.uid);
      const spinLimitRef = db.collection("king_shop_game_limits").doc(`${user.uid}_spin_${todayStr}`);
      const quizLimitRef = db.collection("king_shop_game_limits").doc(`${user.uid}_quiz_${todayStr}`);
      const puzzleLimitRef = db.collection("king_shop_game_limits").doc(`${user.uid}_puzzle_${todayStr}`);
      const scratchLimitRef = db.collection("king_shop_game_limits").doc(`${user.uid}_scratch_${todayStr}`);
      const memoryLimitRef = db.collection("king_shop_game_limits").doc(`${user.uid}_memory_${todayStr}`);
      const [
        transactions,
        coupons,
        ordersRaw,
        progressSnap,
        checkinSnap,
        vipSnap,
        spinSnap,
        quizSnap,
        puzzleSnap,
        scratchSnap,
        memorySnap,
        ...restSnaps
      ] = await Promise.all([
        queryUserDocsSorted(db, "king_shop_transactions", user.uid, 30),
        queryUserDocsSorted(db, "king_shop_coupons", user.uid, 20),
        queryUserDocsSorted(db, "king_shop_orders", user.uid, 20),
        progressRef.get(),
        checkinRef.get(),
        vipProfileRef.get(),
        spinLimitRef.get(),
        quizLimitRef.get(),
        puzzleLimitRef.get(),
        scratchLimitRef.get(),
        memoryLimitRef.get(),
        ...missionRefs.map((ref) => ref.get()),
        ...achievementRefs.map((ref) => ref.get())
      ]);
      const missionSnaps = restSnaps.slice(0, missionRefs.length);
      const achievementSnaps = restSnaps.slice(missionRefs.length);
      const completedMissionsToday = [];
      const completedMissionsWeekly = [];
      missionSnaps.forEach((snap, idx) => {
        if (snap.exists) {
          const mId = missionKeys[idx];
          if (settings.missions[mId]?.period === "weekly") {
            completedMissionsWeekly.push(mId);
          } else {
            completedMissionsToday.push(mId);
          }
        }
      });
      const spinPlaysToday = spinSnap.exists ? Number(spinSnap.data()?.plays) || 0 : 0;
      const quizPlaysToday = quizSnap.exists ? Number(quizSnap.data()?.plays) || 0 : 0;
      const quizWinsToday = quizSnap.exists ? Number(quizSnap.data()?.wins) || 0 : 0;
      const puzzlePlaysToday = puzzleSnap.exists ? Number(puzzleSnap.data()?.plays) || 0 : 0;
      const scratchPlaysToday = scratchSnap.exists ? Number(scratchSnap.data()?.plays) || 0 : 0;
      const memoryPlaysToday = memorySnap.exists ? Number(memorySnap.data()?.plays) || 0 : 0;
      const totalGamePlaysToday = spinPlaysToday + quizPlaysToday + puzzlePlaysToday + scratchPlaysToday + memoryPlaysToday;
      const distinctGamesPlayedToday = [
        spinPlaysToday > 0,
        quizPlaysToday > 0,
        puzzlePlaysToday > 0,
        scratchPlaysToday > 0,
        memoryPlaysToday > 0
      ].filter(Boolean).length;
      const progressData = progressSnap.exists ? progressSnap.data() || {} : {};
      const verifiedMissionsToday = ["browse_products", "watch_video", "share_shop"].filter(
        (key) => progressData[key] === true
      );
      if (quizWinsToday > 0) verifiedMissionsToday.push("daily_quiz");
      if (checkinSnap.exists || walletState.lastCheckinDate === todayStr) {
        verifiedMissionsToday.push("daily_checkin_mission");
      }
      if (totalGamePlaysToday >= 2) verifiedMissionsToday.push("play_games_2");
      if (distinctGamesPlayedToday >= 2) verifiedMissionsToday.push("arcade_variety_2");
      const verifiedMissionsWeekly = [];
      if (walletState.weeklyCheckinDates.length >= 5 || walletState.streak >= 5 && walletState.weeklyCheckinDates.length >= 1) {
        verifiedMissionsWeekly.push("weekly_streak_5");
      }
      if (walletState.weeklyQuizWins >= 5) {
        verifiedMissionsWeekly.push("weekly_quiz_5");
      }
      const vipProfile = resolveEffectiveVipProfile(vipSnap.exists ? vipSnap.data() : null, settings);
      const achievements = achievementKeys.map((aId, idx) => {
        const cfg = settings.achievements[aId];
        if (!cfg || !cfg.enabled) return null;
        const claimedSnap = achievementSnaps[idx];
        const claimed = Boolean(claimedSnap?.exists);
        const progress = getAchievementMetricValue(cfg.metric, walletState, vipProfile.tierRank);
        const unlocked = progress >= cfg.target;
        return {
          id: cfg.id,
          title: cfg.title,
          desc: cfg.desc,
          icon: cfg.icon,
          rewardCoins: cfg.rewardCoins,
          progress: Math.min(progress, cfg.target),
          rawProgress: progress,
          target: cfg.target,
          unlocked,
          claimed,
          claimedAt: claimed ? claimedSnap.data()?.claimedAt || "" : ""
        };
      }).filter(Boolean);
      const normalizedCoupons = coupons.map((c) => normalizeCouponView(c, now.getTime(), settings));
      const sanitizedUserOrders = ordersRaw.map((o) => ({
        orderRef: o.orderRef || o.id,
        subtotal: Number(o.subtotal) || 0,
        discountAmount: Number(o.discountAmount) || 0,
        finalTotal: Number(o.finalTotal) || 0,
        status: o.status || "pending_whatsapp",
        paymentStatus: o.paymentStatus || "unpaid",
        verificationMethod: o.verificationMethod || "unverified_whatsapp_pending",
        vipCounted: Boolean(o.vipCounted),
        couponCode: o.couponCode || "",
        createdAt: o.createdAt || ""
      }));
      const checkinClaimedToday = walletState.lastCheckinDate === todayStr;
      const previewOutcome = computeStreakOutcome(
        walletState.lastCheckinDate,
        checkinClaimedToday ? addCalendarDays(todayStr, 1) : todayStr,
        walletState.streak,
        settings
      );
      return res.json({
        ...walletState,
        todayEarned: walletState.dailyEarned,
        dailyCap: settings.economyConfig.globalDailyEarnCap,
        dailyRemaining: Math.max(0, settings.economyConfig.globalDailyEarnCap - walletState.dailyEarned),
        sourceDailyCaps: settings.economyConfig.sourceDailyCaps,
        timezone: tz,
        checkinClaimedToday,
        nextCheckinCoins: previewOutcome.rewardCoins,
        streakCycleDay: checkinClaimedToday ? (Math.max(1, walletState.streak) - 1) % 7 + 1 : previewOutcome.cycleDay,
        serverDate: todayStr,
        nextResetAt: getNextUtcMidnightIso(now, tz),
        transactions,
        coupons: normalizedCoupons,
        orders: sanitizedUserOrders,
        vip: vipProfile,
        achievements,
        completedMissionsToday,
        verifiedMissionsToday,
        completedMissionsWeekly,
        verifiedMissionsWeekly,
        gameLimitsToday: {
          spin: {
            plays: spinPlaysToday,
            max: settings.games.spin.maxDailyPlays
          },
          quiz: {
            plays: quizPlaysToday,
            wins: quizWinsToday,
            max: settings.games.quiz.maxDailyPlays
          },
          puzzle: {
            plays: puzzlePlaysToday,
            max: settings.games.puzzle.maxDailyPlays
          },
          scratch: {
            plays: scratchPlaysToday,
            max: settings.games.scratch.maxDailyPlays
          },
          memory: {
            plays: memoryPlaysToday,
            max: settings.games.memory.maxDailyPlays
          }
        },
        config: {
          rewardsEnabled: settings.rewardsEnabled,
          dailyCheckinCoins: settings.dailyCheckinCoins,
          streakConfig: settings.streakConfig,
          economyConfig: settings.economyConfig,
          vipConfig: settings.vipConfig,
          missions: Object.values(settings.missions).filter((m) => m.enabled),
          games: {
            spin: {
              ...settings.games.spin,
              spinSegments: computeSpinSegments(settings.games.spin.minCoins, settings.games.spin.maxCoins)
            },
            quiz: settings.games.quiz,
            puzzle: settings.games.puzzle,
            scratch: {
              ...settings.games.scratch,
              winSegments: computeScratchSegments(settings.games.scratch.minCoins, settings.games.scratch.maxCoins)
            },
            memory: settings.games.memory
          },
          rewardsCatalog: Object.values(settings.rewardsCatalog).filter((r) => r.enabled)
        }
      });
    } catch (err) {
      console.error("[KING SHOP] Get Wallet Error:", err);
      return res.status(500).json({ error: { message: "Failed to load KING Coins wallet." } });
    }
  });
  app.post(
    "/api/shop/checkin",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const db = getDb();
        const now = getNow();
        const settings = await loadSettings(db);
        const tz = settings.streakConfig.timezone;
        const todayStr = getServerDateKey(now, tz);
        if (!settings.rewardsEnabled) {
          return res.status(403).json({ error: { message: "Rewards program is currently paused." } });
        }
        const walletRef = db.collection("king_shop_wallets").doc(user.uid);
        const checkinRef = db.collection("king_shop_checkins").doc(`${user.uid}_${todayStr}`);
        const vipProfileRef = db.collection("king_shop_vip_profiles").doc(user.uid);
        const result = await db.runTransaction(async (tx) => {
          const [checkinSnap, walletSnap, vipSnap] = await Promise.all([
            tx.get(checkinRef),
            tx.get(walletRef),
            tx.get(vipProfileRef)
          ]);
          if (checkinSnap.exists) {
            throw Object.assign(
              new Error("You have already claimed your Daily Bonus today! Come back tomorrow."),
              { statusCode: 409 }
            );
          }
          const state = resolveWalletStateForTx(walletSnap, user.uid, settings, now, tx, db);
          if (state.lastCheckinDate === todayStr) {
            throw Object.assign(
              new Error("You have already claimed your Daily Bonus today! Come back tomorrow."),
              { statusCode: 409 }
            );
          }
          const outcome = computeStreakOutcome(state.lastCheckinDate, todayStr, state.streak, settings);
          const vipProfile = resolveEffectiveVipProfile(vipSnap.exists ? vipSnap.data() : null, settings);
          const vipCalc = computeVipBonusCoins(outcome.rewardCoins, "daily_checkin", vipProfile, settings);
          const cap = applyDailyCapCheck(state, vipCalc.totalRequested, "checkin", settings);
          const bonusCoins = cap.creditedCoins;
          const creditedVipBonus = Math.max(0, bonusCoins - Math.min(bonusCoins, vipCalc.baseCoins));
          const newEarned = state.totalEarned + bonusCoins;
          const newBalance = newEarned - state.totalSpent;
          const newWeeklyEarned = state.weeklyEarned + bonusCoins;
          const nextStreak = outcome.nextStreak;
          const nextBestStreak = Math.max(state.bestStreak, nextStreak);
          const nextMilestone7 = state.milestone7Count + (outcome.isDay7Milestone ? 1 : 0);
          const nextHasBadge = state.has7DayBadge || outcome.isDay7Milestone;
          const nextWeeklyCheckins = state.weeklyCheckinDates.includes(todayStr) ? state.weeklyCheckinDates : [...state.weeklyCheckinDates, todayStr];
          const nowIso = now.toISOString();
          tx.set(checkinRef, {
            uid: user.uid,
            date: todayStr,
            timezone: tz,
            coins: bonusCoins,
            vipBonusCoins: creditedVipBonus,
            streak: nextStreak,
            cycleDay: outcome.cycleDay,
            usedGrace: outcome.usedGrace,
            isDay7Milestone: outcome.isDay7Milestone,
            createdAt: import_firestore.Timestamp.fromDate(now)
          });
          tx.set(
            walletRef,
            {
              uid: user.uid,
              balance: newBalance,
              totalEarned: newEarned,
              totalSpent: state.totalSpent,
              weeklyEarned: newWeeklyEarned,
              weekKey: state.weekKey,
              dailyEarned: cap.nextDailyEarned,
              dailyKey: state.dailyKey,
              dailySourceEarned: cap.nextDailySourceEarned,
              lastCheckinDate: todayStr,
              streak: nextStreak,
              bestStreak: nextBestStreak,
              graceUsedCount: state.graceUsedCount + (outcome.usedGrace ? 1 : 0),
              milestone7Count: nextMilestone7,
              has7DayBadge: nextHasBadge,
              totalCheckins: state.totalCheckins + 1,
              weeklyCheckinDates: nextWeeklyCheckins,
              weeklyCheckinWeekKey: state.weekKey,
              updatedAt: nowIso
            },
            { merge: true }
          );
          const txRef = db.collection("king_shop_transactions").doc();
          tx.set(txRef, {
            id: txRef.id,
            uid: user.uid,
            type: "daily_checkin",
            title: outcome.isDay7Milestone ? `Daily Check-In Milestone (Day ${nextStreak} \u2022 Cycle Day 7!)` : creditedVipBonus > 0 ? `Daily Check-In Bonus (Day ${nextStreak} \u2022 +${creditedVipBonus} ${vipProfile.tierLabel} VIP)` : `Daily Check-In Bonus (Day ${nextStreak})`,
            coins: bonusCoins,
            vipBonusCoins: creditedVipBonus,
            createdAt: nowIso
          });
          return {
            balance: newBalance,
            added: bonusCoins,
            vipBonusCoins: creditedVipBonus,
            vipTier: vipProfile.tier,
            streak: nextStreak,
            bestStreak: nextBestStreak,
            cycleDay: outcome.cycleDay,
            usedGrace: outcome.usedGrace,
            isDay7Milestone: outcome.isDay7Milestone,
            has7DayBadge: nextHasBadge,
            timezone: tz,
            serverDate: todayStr,
            nextResetAt: getNextUtcMidnightIso(now, tz)
          };
        });
        return res.json({ success: true, ...result });
      } catch (err) {
        const status = err?.statusCode === 429 ? 429 : err?.statusCode === 409 ? 409 : 400;
        return res.status(status).json({ error: { message: err?.message || "Check-in failed" } });
      }
    }
  );
  app.post(
    "/api/shop/mission/track",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const missionId = sanitizeSafeId(req.body?.missionId, 48);
        const proofId = sanitizeSafeId(req.body?.proofId, 128);
        if (!missionId || !["browse_products", "watch_video", "share_shop"].includes(missionId)) {
          return res.status(400).json({ error: { message: "Valid trackable missionId is required." } });
        }
        if (!proofId) {
          return res.status(400).json({ error: { message: "Valid activity proof reference is required." } });
        }
        const db = getDb();
        const now = getNow();
        const settings = await loadSettings(db);
        const tz = settings.streakConfig.timezone;
        const todayStr = getServerDateKey(now, tz);
        if (!settings.rewardsEnabled) {
          return res.status(403).json({ error: { message: "Rewards program is currently paused." } });
        }
        if (!settings.missions[missionId]?.enabled) {
          return res.status(400).json({ error: { message: "This mission is currently disabled." } });
        }
        if (missionId === "browse_products") {
          if (!VALID_DEMO_PRODUCT_IDS.has(proofId)) {
            const prodSnap = await db.collection("catalog_products").doc(proofId).get();
            if (!prodSnap.exists || prodSnap.data()?.isActive === false) {
              return res.status(400).json({ error: { message: "Product exploration could not be verified." } });
            }
          }
        } else if (missionId === "watch_video") {
          let verifiedVideo = false;
          const prodVideoMatch = proofId.match(/^([a-zA-Z0-9_.-]+)_v(\d+)$/);
          if (prodVideoMatch) {
            const prodId = prodVideoMatch[1];
            const videoIdx = Number(prodVideoMatch[2]);
            const prodSnap = await db.collection("catalog_products").doc(prodId).get();
            const prodData = prodSnap.exists ? prodSnap.data() : void 0;
            if (prodSnap.exists && prodData?.isActive !== false && Array.isArray(prodData?.videoUrls) && typeof prodData.videoUrls[videoIdx] === "string" && prodData.videoUrls[videoIdx].trim().length > 0) {
              verifiedVideo = true;
            }
          }
          if (!verifiedVideo) {
            const videoSnap = await db.collection("videos").doc(proofId).get();
            const vData = videoSnap.exists ? videoSnap.data() : void 0;
            if (videoSnap.exists && vData?.status !== "rejected" && vData?.status !== "unpublished" && vData?.isPublished !== false) {
              verifiedVideo = true;
            }
          }
          if (!verifiedVideo) {
            return res.status(400).json({ error: { message: "Product or video watch activity could not be verified." } });
          }
        } else if (missionId === "share_shop") {
          if (proofId !== "shop_link_share") {
            return res.status(400).json({ error: { message: "Valid shop share confirmation is required." } });
          }
        }
        const progressRef = db.collection("king_shop_mission_progress").doc(`${user.uid}_${todayStr}`);
        await progressRef.set(
          {
            uid: user.uid,
            date: todayStr,
            [missionId]: true,
            [`${missionId}_proof`]: proofId,
            updatedAt: now.toISOString()
          },
          { merge: true }
        );
        return res.json({ success: true, missionId, verified: true });
      } catch (err) {
        return res.status(400).json({ error: { message: err?.message || "Mission tracking failed" } });
      }
    }
  );
  app.post(
    "/api/shop/mission/complete",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const missionId = sanitizeSafeId(req.body?.missionId, 48);
        if (!missionId) {
          return res.status(400).json({ error: { message: "Mission ID is required" } });
        }
        const db = getDb();
        const now = getNow();
        const settings = await loadSettings(db);
        const tz = settings.streakConfig.timezone;
        const todayStr = getServerDateKey(now, tz);
        const weekKey = getIsoWeekKey(now, tz);
        if (!settings.rewardsEnabled) {
          return res.status(403).json({ error: { message: "Rewards program is currently paused." } });
        }
        const missionInfo = settings.missions[missionId];
        if (!missionInfo || !missionInfo.enabled) {
          return res.status(400).json({ error: { message: "Invalid or disabled mission ID" } });
        }
        const isWeekly = missionInfo.period === "weekly";
        const periodKey = isWeekly ? weekKey : todayStr;
        const docKey = `${user.uid}_${missionId}_${periodKey}`;
        const missionLogRef = db.collection("king_shop_missions").doc(docKey);
        const progressRef = db.collection("king_shop_mission_progress").doc(`${user.uid}_${todayStr}`);
        const checkinRef = db.collection("king_shop_checkins").doc(`${user.uid}_${todayStr}`);
        const spinLimitRef = db.collection("king_shop_game_limits").doc(`${user.uid}_spin_${todayStr}`);
        const quizLimitRef = db.collection("king_shop_game_limits").doc(`${user.uid}_quiz_${todayStr}`);
        const puzzleLimitRef = db.collection("king_shop_game_limits").doc(`${user.uid}_puzzle_${todayStr}`);
        const scratchLimitRef = db.collection("king_shop_game_limits").doc(`${user.uid}_scratch_${todayStr}`);
        const memoryLimitRef = db.collection("king_shop_game_limits").doc(`${user.uid}_memory_${todayStr}`);
        const walletRef = db.collection("king_shop_wallets").doc(user.uid);
        const result = await db.runTransaction(async (tx) => {
          const [
            logSnap,
            progressSnap,
            checkinSnap,
            spinSnap,
            quizLimitSnap,
            puzzleSnap,
            scratchSnap,
            memorySnap,
            walletSnap
          ] = await Promise.all([
            tx.get(missionLogRef),
            tx.get(progressRef),
            tx.get(checkinRef),
            tx.get(spinLimitRef),
            tx.get(quizLimitRef),
            tx.get(puzzleLimitRef),
            tx.get(scratchLimitRef),
            tx.get(memoryLimitRef),
            tx.get(walletRef)
          ]);
          if (logSnap.exists) {
            throw Object.assign(
              new Error(
                isWeekly ? "You have already claimed this weekly mission this week." : "You have already completed this mission today."
              ),
              { statusCode: 409 }
            );
          }
          const state = resolveWalletStateForTx(walletSnap, user.uid, settings, now, tx, db);
          if (missionId === "daily_quiz") {
            const quizWins = quizLimitSnap.exists ? Number(quizLimitSnap.data()?.wins) || 0 : 0;
            if (quizWins < 1) {
              throw new Error("Complete and win today\u2019s KING Quiz first to claim this mission!");
            }
          } else if (missionId === "daily_checkin_mission") {
            if (!checkinSnap.exists && state.lastCheckinDate !== todayStr) {
              throw new Error("Claim today\u2019s Daily Check-In first to unlock this mission!");
            }
          } else if (missionId === "play_games_2") {
            const totalPlays = (spinSnap.exists ? Number(spinSnap.data()?.plays) || 0 : 0) + (quizLimitSnap.exists ? Number(quizLimitSnap.data()?.plays) || 0 : 0) + (puzzleSnap.exists ? Number(puzzleSnap.data()?.plays) || 0 : 0) + (scratchSnap.exists ? Number(scratchSnap.data()?.plays) || 0 : 0) + (memorySnap.exists ? Number(memorySnap.data()?.plays) || 0 : 0);
            if (totalPlays < 2) {
              throw new Error("Play at least 2 KING Arcade mini-games today first!");
            }
          } else if (missionId === "arcade_variety_2") {
            const distinctCount = [spinSnap, quizLimitSnap, puzzleSnap, scratchSnap, memorySnap].filter(
              (s) => s.exists && (Number(s.data()?.plays) || 0) > 0
            ).length;
            if (distinctCount < 2) {
              throw new Error("Play 2 different KING Arcade games today to unlock this mission!");
            }
          } else if (missionId === "weekly_streak_5") {
            const qualified = state.weeklyCheckinDates.length >= 5 || state.streak >= 5 && state.weeklyCheckinDates.length >= 1;
            if (!qualified) {
              throw new Error("Check in 5 days or maintain a 5+ day active streak this week first!");
            }
          } else if (missionId === "weekly_quiz_5") {
            if (state.weeklyQuizWins < 5) {
              throw new Error(`Win 5 KING Quiz games this week first (${state.weeklyQuizWins}/5).`);
            }
          } else {
            const progressData = progressSnap.exists ? progressSnap.data() || {} : {};
            if (progressData[missionId] !== true) {
              throw new Error("Please perform the mission action in KING Shop first before claiming.");
            }
          }
          const cap = applyDailyCapCheck(state, missionInfo.coins, "mission", settings);
          const rewardCoins = cap.creditedCoins;
          const newEarned = state.totalEarned + rewardCoins;
          const newBalance = newEarned - state.totalSpent;
          const newWeeklyEarned = state.weeklyEarned + rewardCoins;
          const nowIso = now.toISOString();
          tx.set(missionLogRef, {
            uid: user.uid,
            missionId,
            period: isWeekly ? "weekly" : "daily",
            date: periodKey,
            coins: rewardCoins,
            createdAt: import_firestore.Timestamp.fromDate(now)
          });
          tx.set(
            walletRef,
            {
              uid: user.uid,
              balance: newBalance,
              totalEarned: newEarned,
              totalSpent: state.totalSpent,
              weeklyEarned: newWeeklyEarned,
              weekKey: state.weekKey,
              dailyEarned: cap.nextDailyEarned,
              dailyKey: state.dailyKey,
              dailySourceEarned: cap.nextDailySourceEarned,
              updatedAt: nowIso
            },
            { merge: true }
          );
          const txRef = db.collection("king_shop_transactions").doc();
          tx.set(txRef, {
            id: txRef.id,
            uid: user.uid,
            type: "mission",
            title: missionInfo.title,
            coins: rewardCoins,
            createdAt: nowIso
          });
          return { balance: newBalance, added: rewardCoins, missionId, period: isWeekly ? "weekly" : "daily" };
        });
        return res.json({ success: true, ...result });
      } catch (err) {
        const status = err?.statusCode === 429 ? 429 : err?.statusCode === 409 ? 409 : 400;
        return res.status(status).json({ error: { message: err?.message || "Mission completion failed" } });
      }
    }
  );
  app.get("/api/shop/games/quiz-question", generalApiRateLimiter, authenticateFirebaseToken, async (req, res) => {
    try {
      const user = req.user;
      const db = getDb();
      const now = getNow();
      const settings = await loadSettings(db);
      const todayStr = getServerDateKey(now, settings.streakConfig.timezone);
      if (!settings.rewardsEnabled) {
        return res.status(403).json({ error: { message: "Rewards program is currently paused." } });
      }
      if (!settings.games.quiz.enabled) {
        return res.status(403).json({ error: { message: "The quiz game is currently disabled." } });
      }
      const limitRef = db.collection("king_shop_game_limits").doc(`${user.uid}_quiz_${todayStr}`);
      const historyRef = db.collection("king_shop_quiz_history").doc(`${user.uid}_${todayStr}`);
      const [limitSnap, historySnap] = await Promise.all([limitRef.get(), historyRef.get()]);
      const playCount = limitSnap.exists ? Number(limitSnap.data()?.plays) || 0 : 0;
      if (playCount >= settings.games.quiz.maxDailyPlays) {
        return res.status(429).json({
          error: {
            message: `Daily limit reached for quiz (${settings.games.quiz.maxDailyPlays} plays/day). Come back tomorrow!`
          }
        });
      }
      const recentIdsRaw = historySnap.exists ? historySnap.data()?.recentIds : [];
      const recentIds = new Set(Array.isArray(recentIdsRaw) ? recentIdsRaw.map(String) : []);
      const unseenPool = KING_QUIZ_BANK.filter((item) => !recentIds.has(item.id));
      const pool = unseenPool.length > 0 ? unseenPool : KING_QUIZ_BANK;
      const q = pool[(0, import_node_crypto2.randomInt)(0, pool.length)];
      const shuffled = shuffleQuizOptions(q);
      const challengeId = `quiz_${(0, import_node_crypto2.randomBytes)(12).toString("hex")}`;
      const nextRecentIds = unseenPool.length > 0 ? [...recentIds, q.id].slice(-KING_QUIZ_BANK.length) : [q.id];
      await Promise.all([
        db.collection("king_shop_game_sessions").doc(challengeId).set({
          id: challengeId,
          uid: user.uid,
          gameType: "quiz",
          questionId: q.id,
          correctIndex: shuffled.correctIndex,
          used: false,
          date: todayStr,
          expiresAtMs: now.getTime() + 15 * 60 * 1e3,
          createdAt: now.toISOString()
        }),
        historyRef.set(
          {
            uid: user.uid,
            date: todayStr,
            recentIds: nextRecentIds,
            updatedAt: now.toISOString()
          },
          { merge: true }
        )
      ]);
      return res.json({
        challengeId,
        question: q.question,
        options: shuffled.options
      });
    } catch (err) {
      return res.status(500).json({ error: { message: "Failed to prepare quiz question." } });
    }
  });
  app.post(
    "/api/shop/games/puzzle-start",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const db = getDb();
        const now = getNow();
        const settings = await loadSettings(db);
        const todayStr = getServerDateKey(now, settings.streakConfig.timezone);
        if (!settings.rewardsEnabled) {
          return res.status(403).json({ error: { message: "Rewards program is currently paused." } });
        }
        if (!settings.games.puzzle.enabled) {
          return res.status(403).json({ error: { message: "The puzzle game is currently disabled." } });
        }
        const limitSnap = await db.collection("king_shop_game_limits").doc(`${user.uid}_puzzle_${todayStr}`).get();
        const playCount = limitSnap.exists ? Number(limitSnap.data()?.plays) || 0 : 0;
        if (playCount >= settings.games.puzzle.maxDailyPlays) {
          return res.status(429).json({
            error: {
              message: `Daily limit reached for puzzle (${settings.games.puzzle.maxDailyPlays} plays/day). Come back tomorrow!`
            }
          });
        }
        const initialBoard = generateSolvablePuzzleBoard(14);
        const sessionId = `puz_${(0, import_node_crypto2.randomBytes)(12).toString("hex")}`;
        await db.collection("king_shop_game_sessions").doc(sessionId).set({
          id: sessionId,
          uid: user.uid,
          gameType: "puzzle",
          initialBoard,
          used: false,
          date: todayStr,
          expiresAtMs: now.getTime() + 30 * 60 * 1e3,
          createdAt: now.toISOString()
        });
        return res.json({ sessionId, board: initialBoard });
      } catch (err) {
        return res.status(500).json({ error: { message: "Failed to start puzzle session." } });
      }
    }
  );
  app.post(
    "/api/shop/games/scratch-start",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const db = getDb();
        const now = getNow();
        const settings = await loadSettings(db);
        const todayStr = getServerDateKey(now, settings.streakConfig.timezone);
        if (!settings.rewardsEnabled) {
          return res.status(403).json({ error: { message: "Rewards program is currently paused." } });
        }
        if (!settings.games.scratch.enabled) {
          return res.status(403).json({ error: { message: "Scratch & Win is currently disabled." } });
        }
        const limitSnap = await db.collection("king_shop_game_limits").doc(`${user.uid}_scratch_${todayStr}`).get();
        const playCount = limitSnap.exists ? Number(limitSnap.data()?.plays) || 0 : 0;
        if (playCount >= settings.games.scratch.maxDailyPlays) {
          return res.status(429).json({
            error: {
              message: `Daily limit reached for Scratch & Win (${settings.games.scratch.maxDailyPlays} plays/day). Come back tomorrow!`
            }
          });
        }
        const segments = settings.games.scratch.winSegments.length ? settings.games.scratch.winSegments : computeScratchSegments(settings.games.scratch.minCoins, settings.games.scratch.maxCoins);
        const rolled = segments[(0, import_node_crypto2.randomInt)(0, segments.length)];
        const prizeCoins = clampInt(rolled, settings.games.scratch.minCoins, settings.games.scratch.minCoins, settings.games.scratch.maxCoins);
        const gridSymbols = generateScratchGrid(prizeCoins);
        const sessionId = `scr_${(0, import_node_crypto2.randomBytes)(12).toString("hex")}`;
        await db.collection("king_shop_game_sessions").doc(sessionId).set({
          id: sessionId,
          uid: user.uid,
          gameType: "scratch",
          prizeCoins,
          gridSymbols,
          used: false,
          date: todayStr,
          expiresAtMs: now.getTime() + 15 * 60 * 1e3,
          createdAt: now.toISOString()
        });
        return res.json({
          sessionId,
          gridSize: 9,
          minReveal: 3,
          playsUsed: playCount,
          maxDailyPlays: settings.games.scratch.maxDailyPlays
        });
      } catch (err) {
        return res.status(500).json({ error: { message: "Failed to start Scratch & Win card." } });
      }
    }
  );
  app.post(
    "/api/shop/games/memory-start",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const db = getDb();
        const now = getNow();
        const settings = await loadSettings(db);
        const todayStr = getServerDateKey(now, settings.streakConfig.timezone);
        if (!settings.rewardsEnabled) {
          return res.status(403).json({ error: { message: "Rewards program is currently paused." } });
        }
        if (!settings.games.memory.enabled) {
          return res.status(403).json({ error: { message: "Memory Match is currently disabled." } });
        }
        const limitSnap = await db.collection("king_shop_game_limits").doc(`${user.uid}_memory_${todayStr}`).get();
        const playCount = limitSnap.exists ? Number(limitSnap.data()?.plays) || 0 : 0;
        if (playCount >= settings.games.memory.maxDailyPlays) {
          return res.status(429).json({
            error: {
              message: `Daily limit reached for Memory Match (${settings.games.memory.maxDailyPlays} plays/day). Come back tomorrow!`
            }
          });
        }
        const deck = generateMemoryDeck();
        const sessionId = `mem_${(0, import_node_crypto2.randomBytes)(12).toString("hex")}`;
        await db.collection("king_shop_game_sessions").doc(sessionId).set({
          id: sessionId,
          uid: user.uid,
          gameType: "memory",
          deck,
          matchedPairs: [],
          matchedIndices: [],
          moves: 0,
          used: false,
          date: todayStr,
          expiresAtMs: now.getTime() + 20 * 60 * 1e3,
          createdAt: now.toISOString()
        });
        return res.json({
          sessionId,
          cardCount: 12,
          pairCount: 6,
          playsUsed: playCount,
          maxDailyPlays: settings.games.memory.maxDailyPlays
        });
      } catch (err) {
        return res.status(500).json({ error: { message: "Failed to start Memory Match game." } });
      }
    }
  );
  app.post(
    "/api/shop/games/memory-flip",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    arcadeFlipRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const sessionId = sanitizeSafeId(req.body?.sessionId, 64);
        const rawIndices = req.body?.indices;
        if (!sessionId || !Array.isArray(rawIndices) || rawIndices.length !== 2 || !Number.isInteger(rawIndices[0]) || !Number.isInteger(rawIndices[1]) || rawIndices[0] < 0 || rawIndices[0] > 11 || rawIndices[1] < 0 || rawIndices[1] > 11 || rawIndices[0] === rawIndices[1]) {
          return res.status(400).json({ error: { message: "Valid sessionId and two distinct card indices (0\u201311) are required." } });
        }
        const [idxA, idxB] = rawIndices;
        const db = getDb();
        const now = getNow();
        const settings = await loadSettings(db);
        const todayStr = getServerDateKey(now, settings.streakConfig.timezone);
        if (!settings.rewardsEnabled) {
          return res.status(403).json({ error: { message: "Rewards program is currently paused." } });
        }
        const sessionRef = db.collection("king_shop_game_sessions").doc(sessionId);
        const outcome = await db.runTransaction(async (tx) => {
          const snap = await tx.get(sessionRef);
          if (!snap.exists) {
            throw Object.assign(new Error("Memory session not found. Please start a new game."), { statusCode: 404 });
          }
          const sData = snap.data() || {};
          if (sData.uid !== user.uid || sData.gameType !== "memory" || sData.date !== todayStr) {
            throw new Error("Memory session does not belong to your active session.");
          }
          if (sData.used === true) {
            throw Object.assign(new Error("This Memory Match game is already completed."), { statusCode: 409 });
          }
          if (Number(sData.expiresAtMs) < now.getTime()) {
            throw new Error("Memory Match session expired. Please start a fresh game.");
          }
          const deck = Array.isArray(sData.deck) ? sData.deck.map(String) : [];
          if (deck.length !== 12) {
            throw new Error("Corrupted Memory Match deck.");
          }
          const matchedIndices = Array.isArray(sData.matchedIndices) ? sData.matchedIndices.map(Number) : [];
          const matchedPairs = Array.isArray(sData.matchedPairs) ? sData.matchedPairs.map(String) : [];
          if (matchedIndices.includes(idxA) || matchedIndices.includes(idxB)) {
            throw new Error("One of those cards is already matched.");
          }
          const symA = deck[idxA];
          const symB = deck[idxB];
          const isMatch = symA === symB;
          const nextMoves = (Number(sData.moves) || 0) + 1;
          const nextMatchedPairs = isMatch && !matchedPairs.includes(symA) ? [...matchedPairs, symA] : matchedPairs;
          const nextMatchedIndices = isMatch ? [...matchedIndices, idxA, idxB] : matchedIndices;
          tx.update(sessionRef, {
            matchedPairs: nextMatchedPairs,
            matchedIndices: nextMatchedIndices,
            moves: nextMoves,
            updatedAt: now.toISOString()
          });
          return {
            matched: isMatch,
            cards: [symA, symB],
            matchedPairs: nextMatchedPairs,
            matchedIndices: nextMatchedIndices,
            moves: nextMoves,
            completed: nextMatchedPairs.length === KING_MEMORY_SYMBOLS.length
          };
        });
        return res.json({ success: true, ...outcome });
      } catch (err) {
        const status = err?.statusCode === 404 ? 404 : err?.statusCode === 409 ? 409 : 400;
        return res.status(status).json({ error: { message: err?.message || "Memory flip failed." } });
      }
    }
  );
  app.post(
    "/api/shop/game/reward",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const gameType = sanitizeSafeId(req.body?.gameType, 24);
        if (!gameType || !["spin", "quiz", "puzzle", "scratch", "memory"].includes(gameType)) {
          return res.status(400).json({
            error: { message: "Valid game type (spin, quiz, puzzle, scratch, memory) is required." }
          });
        }
        const db = getDb();
        const now = getNow();
        const settings = await loadSettings(db);
        const todayStr = getServerDateKey(now, settings.streakConfig.timezone);
        if (!settings.rewardsEnabled) {
          return res.status(403).json({ error: { message: "Rewards program is currently paused." } });
        }
        const gameConfig = settings.games[gameType];
        if (!gameConfig?.enabled) {
          return res.status(403).json({ error: { message: `The ${gameType} game is currently disabled.` } });
        }
        const limitRef = db.collection("king_shop_game_limits").doc(`${user.uid}_${gameType}_${todayStr}`);
        const walletRef = db.collection("king_shop_wallets").doc(user.uid);
        const vipProfileRef = db.collection("king_shop_vip_profiles").doc(user.uid);
        let sessionRef = null;
        let selectedOption = null;
        let puzzleMoves = null;
        let scratchCells = null;
        if (gameType === "quiz") {
          const challengeId = sanitizeSafeId(req.body?.challengeId, 64);
          selectedOption = req.body?.selectedOption;
          if (!challengeId || typeof selectedOption !== "number" || !Number.isInteger(selectedOption) || selectedOption < 0 || selectedOption > 3) {
            return res.status(400).json({ error: { message: "Valid quiz challengeId and selectedOption are required." } });
          }
          sessionRef = db.collection("king_shop_game_sessions").doc(challengeId);
        } else if (gameType === "puzzle") {
          const sessionId = sanitizeSafeId(req.body?.sessionId, 64);
          const moves = req.body?.moves;
          if (!sessionId || !Array.isArray(moves) || moves.length === 0 || moves.length > 500) {
            return res.status(400).json({ error: { message: "Valid puzzle sessionId and move sequence are required." } });
          }
          puzzleMoves = moves;
          sessionRef = db.collection("king_shop_game_sessions").doc(sessionId);
        } else if (gameType === "scratch") {
          const sessionId = sanitizeSafeId(req.body?.sessionId, 64);
          const rawCells = req.body?.scratchedCells;
          const uniqueCells = Array.isArray(rawCells) ? Array.from(
            new Set(
              rawCells.filter((n) => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 8)
            )
          ) : [];
          if (!sessionId || uniqueCells.length < 3) {
            return res.status(400).json({ error: { message: "Scratch at least 3 tiles cleanly to claim your card." } });
          }
          scratchCells = uniqueCells;
          sessionRef = db.collection("king_shop_game_sessions").doc(sessionId);
        } else if (gameType === "memory") {
          const sessionId = sanitizeSafeId(req.body?.sessionId, 64);
          if (!sessionId) {
            return res.status(400).json({ error: { message: "Valid memory sessionId is required." } });
          }
          sessionRef = db.collection("king_shop_game_sessions").doc(sessionId);
        }
        const result = await db.runTransaction(async (tx) => {
          const reads = [
            tx.get(limitRef),
            tx.get(walletRef),
            tx.get(vipProfileRef)
          ];
          if (sessionRef) reads.push(tx.get(sessionRef));
          const [limitSnap, walletSnap, vipSnap, sessionSnap] = await Promise.all(reads);
          const playCount = limitSnap.exists ? Number(limitSnap.data()?.plays) || 0 : 0;
          const prevWins = limitSnap.exists ? Number(limitSnap.data()?.wins) || 0 : 0;
          const maxDailyPlays = gameConfig.maxDailyPlays;
          if (sessionSnap && sessionSnap.exists) {
            const preData = sessionSnap.data() || {};
            if (preData.uid === user.uid && preData.gameType === gameType && preData.used === true) {
              throw Object.assign(new Error(`This ${gameType} session was already submitted or claimed.`), {
                statusCode: 409
              });
            }
          }
          if (playCount >= maxDailyPlays) {
            throw Object.assign(
              new Error(`Daily limit reached for ${gameType} (${maxDailyPlays} plays/day). Come back tomorrow!`),
              { statusCode: 429 }
            );
          }
          let rewardCoins = 0;
          let gameTitle = "Mini Game Reward";
          let segmentIndex;
          let gridSymbolsOut;
          let correct = true;
          let correctIndexOut;
          if (gameType === "spin") {
            const boundedOptions = computeSpinSegments(settings.games.spin.minCoins, settings.games.spin.maxCoins);
            segmentIndex = (0, import_node_crypto2.randomInt)(0, boundedOptions.length);
            rewardCoins = boundedOptions[segmentIndex];
            gameTitle = "Lucky Spin Reward";
          } else if (gameType === "quiz") {
            if (!sessionSnap || !sessionSnap.exists) {
              throw new Error("Quiz challenge not found or expired. Please start a new quiz.");
            }
            const sData = sessionSnap.data() || {};
            if (sData.uid !== user.uid || sData.gameType !== "quiz" || sData.date !== todayStr) {
              throw new Error("Quiz challenge does not belong to your current session.");
            }
            if (sData.used === true) {
              throw Object.assign(new Error("This quiz challenge was already submitted."), { statusCode: 409 });
            }
            if (Number(sData.expiresAtMs) < now.getTime()) {
              throw new Error("Quiz challenge expired. Please request a new question.");
            }
            correctIndexOut = Number(sData.correctIndex);
            correct = selectedOption === correctIndexOut;
            if (!correct) {
              tx.update(sessionRef, { used: true, answeredAt: now.toISOString(), selectedOption });
              tx.set(
                limitRef,
                {
                  uid: user.uid,
                  gameType: "quiz",
                  date: todayStr,
                  plays: playCount + 1,
                  wins: prevWins,
                  updatedAt: import_firestore.Timestamp.fromDate(now)
                },
                { merge: true }
              );
              const state2 = resolveWalletStateForTx(walletSnap, user.uid, settings, now, tx, db);
              tx.set(
                walletRef,
                {
                  totalGamesPlayed: state2.totalGamesPlayed + 1,
                  updatedAt: now.toISOString()
                },
                { merge: true }
              );
              return {
                won: false,
                correct: false,
                correctIndex: correctIndexOut,
                added: 0,
                balance: state2.balance,
                playsLeft: maxDailyPlays - (playCount + 1)
              };
            }
            rewardCoins = settings.games.quiz.rewardCoins;
            gameTitle = "KING Quiz Correct Answer";
          } else if (gameType === "puzzle") {
            if (!sessionSnap || !sessionSnap.exists) {
              throw new Error("Puzzle session not found or expired. Please start a new puzzle.");
            }
            const sData = sessionSnap.data() || {};
            if (sData.uid !== user.uid || sData.gameType !== "puzzle" || sData.date !== todayStr) {
              throw new Error("Puzzle session does not belong to your current session.");
            }
            if (sData.used === true) {
              throw Object.assign(new Error("This puzzle session was already claimed."), { statusCode: 409 });
            }
            if (Number(sData.expiresAtMs) < now.getTime()) {
              throw new Error("Puzzle session expired. Please start a fresh puzzle.");
            }
            if (!verifyPuzzleMoves(sData.initialBoard, puzzleMoves)) {
              throw new Error("Puzzle solution could not be verified. Solve all tiles 1\u20138 cleanly.");
            }
            rewardCoins = settings.games.puzzle.rewardCoins;
            gameTitle = "KING Puzzle Completion";
          } else if (gameType === "scratch") {
            if (!sessionSnap || !sessionSnap.exists) {
              throw new Error("Scratch card session not found or expired. Start a fresh card.");
            }
            const sData = sessionSnap.data() || {};
            if (sData.uid !== user.uid || sData.gameType !== "scratch" || sData.date !== todayStr) {
              throw new Error("Scratch card does not belong to your active session.");
            }
            if (sData.used === true) {
              throw Object.assign(new Error("This Scratch & Win card was already claimed."), { statusCode: 409 });
            }
            if (Number(sData.expiresAtMs) < now.getTime()) {
              throw new Error("Scratch card expired. Please request a fresh card.");
            }
            rewardCoins = clampInt(
              sData.prizeCoins,
              settings.games.scratch.minCoins,
              settings.games.scratch.minCoins,
              settings.games.scratch.maxCoins
            );
            gridSymbolsOut = Array.isArray(sData.gridSymbols) ? sData.gridSymbols.map(String) : [];
            gameTitle = "KING Scratch & Win Prize";
          } else if (gameType === "memory") {
            if (!sessionSnap || !sessionSnap.exists) {
              throw new Error("Memory Match session not found or expired. Start a fresh board.");
            }
            const sData = sessionSnap.data() || {};
            if (sData.uid !== user.uid || sData.gameType !== "memory" || sData.date !== todayStr) {
              throw new Error("Memory Match session does not belong to your active session.");
            }
            if (sData.used === true) {
              throw Object.assign(new Error("This Memory Match reward was already claimed."), { statusCode: 409 });
            }
            if (Number(sData.expiresAtMs) < now.getTime()) {
              throw new Error("Memory Match session expired. Please start a fresh board.");
            }
            const matchedPairs = Array.isArray(sData.matchedPairs) ? sData.matchedPairs : [];
            if (matchedPairs.length < KING_MEMORY_SYMBOLS.length) {
              throw new Error("Match all 6 card pairs before claiming your Memory Match reward.");
            }
            rewardCoins = settings.games.memory.rewardCoins;
            gameTitle = "KING Memory Match Victory";
          }
          const state = resolveWalletStateForTx(walletSnap, user.uid, settings, now, tx, db);
          const vipProfile = resolveEffectiveVipProfile(vipSnap.exists ? vipSnap.data() : null, settings);
          const vipCalc = computeVipBonusCoins(rewardCoins, "game", vipProfile, settings);
          const cap = applyDailyCapCheck(state, vipCalc.totalRequested, "game", settings);
          const creditedCoins = cap.creditedCoins;
          const creditedVipBonus = Math.max(0, creditedCoins - Math.min(creditedCoins, vipCalc.baseCoins));
          const newEarned = state.totalEarned + creditedCoins;
          const newBalance = newEarned - state.totalSpent;
          const newWeeklyEarned = state.weeklyEarned + creditedCoins;
          const nowIso = now.toISOString();
          if (gameType === "quiz") {
            tx.update(sessionRef, { used: true, answeredAt: nowIso, selectedOption });
          } else if (gameType === "puzzle") {
            tx.update(sessionRef, { used: true, completedAt: nowIso, movesCount: puzzleMoves.length });
          } else if (gameType === "scratch") {
            tx.update(sessionRef, { used: true, claimedAt: nowIso, scratchedCells: scratchCells });
          } else if (gameType === "memory") {
            tx.update(sessionRef, { used: true, claimedAt: nowIso });
          }
          tx.set(
            limitRef,
            {
              uid: user.uid,
              gameType,
              date: todayStr,
              plays: playCount + 1,
              wins: prevWins + 1,
              updatedAt: import_firestore.Timestamp.fromDate(now)
            },
            { merge: true }
          );
          tx.set(
            walletRef,
            {
              uid: user.uid,
              balance: newBalance,
              totalEarned: newEarned,
              totalSpent: state.totalSpent,
              weeklyEarned: newWeeklyEarned,
              weekKey: state.weekKey,
              dailyEarned: cap.nextDailyEarned,
              dailyKey: state.dailyKey,
              dailySourceEarned: cap.nextDailySourceEarned,
              totalGamesPlayed: state.totalGamesPlayed + 1,
              totalQuizWins: state.totalQuizWins + (gameType === "quiz" ? 1 : 0),
              weeklyQuizWins: state.weeklyQuizWins + (gameType === "quiz" ? 1 : 0),
              weeklyQuizWeekKey: state.weekKey,
              totalPuzzleWins: state.totalPuzzleWins + (gameType === "puzzle" ? 1 : 0),
              updatedAt: nowIso
            },
            { merge: true }
          );
          const txRef = db.collection("king_shop_transactions").doc();
          tx.set(txRef, {
            id: txRef.id,
            uid: user.uid,
            type: "game",
            title: creditedVipBonus > 0 ? `${gameTitle} (+${creditedVipBonus} ${vipProfile.tierLabel} VIP)` : gameTitle,
            coins: creditedCoins,
            vipBonusCoins: creditedVipBonus,
            createdAt: nowIso
          });
          return {
            won: true,
            correct: true,
            correctIndex: correctIndexOut,
            segmentIndex,
            gridSymbols: gridSymbolsOut,
            balance: newBalance,
            added: creditedCoins,
            vipBonusCoins: creditedVipBonus,
            vipTier: vipProfile.tier,
            playsLeft: maxDailyPlays - (playCount + 1)
          };
        });
        return res.json({ success: result.won, ...result });
      } catch (err) {
        const status = err?.statusCode === 429 ? 429 : err?.statusCode === 409 ? 409 : 400;
        return res.status(status).json({ error: { message: err?.message || "Game reward failed" } });
      }
    }
  );
  app.post(
    "/api/shop/achievements/claim",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const achievementId = sanitizeSafeId(req.body?.achievementId, 48);
        if (!achievementId) {
          return res.status(400).json({ error: { message: "Achievement ID is required." } });
        }
        const db = getDb();
        const now = getNow();
        const settings = await loadSettings(db);
        if (!settings.rewardsEnabled) {
          return res.status(403).json({ error: { message: "Rewards program is currently paused." } });
        }
        const achConfig = settings.achievements[achievementId];
        if (!achConfig || !achConfig.enabled) {
          return res.status(400).json({ error: { message: "Invalid or disabled achievement." } });
        }
        const achRef = db.collection("king_shop_achievements").doc(`${user.uid}_${achievementId}`);
        const walletRef = db.collection("king_shop_wallets").doc(user.uid);
        const vipRef = db.collection("king_shop_vip_profiles").doc(user.uid);
        const result = await db.runTransaction(async (tx) => {
          const [achSnap, walletSnap, vipSnap] = await Promise.all([
            tx.get(achRef),
            tx.get(walletRef),
            tx.get(vipRef)
          ]);
          if (achSnap.exists) {
            throw Object.assign(new Error("You have already claimed this achievement."), { statusCode: 409 });
          }
          const state = resolveWalletStateForTx(walletSnap, user.uid, settings, now, tx, db);
          const vipProfile = resolveEffectiveVipProfile(vipSnap.exists ? vipSnap.data() : null, settings);
          const currentVal = getAchievementMetricValue(achConfig.metric, state, vipProfile.tierRank);
          if (currentVal < achConfig.target) {
            throw new Error(`Unlock requirement not reached yet (${currentVal}/${achConfig.target}).`);
          }
          const globalRemaining = Math.max(0, settings.economyConfig.globalDailyEarnCap - state.dailyEarned);
          const sourceCap = settings.economyConfig.sourceDailyCaps.achievement;
          const currentSourceEarned = state.dailySourceEarned.achievement || 0;
          const sourceRemaining = Math.max(0, sourceCap - currentSourceEarned);
          const allowedRemaining = Math.min(globalRemaining, sourceRemaining);
          if (allowedRemaining < achConfig.rewardCoins) {
            throw Object.assign(
              new Error(
                `Daily achievement coin cap exceeded (${allowedRemaining}/${achConfig.rewardCoins} remaining today). Please claim tomorrow after midnight reset to receive your full reward without truncation!`
              ),
              { statusCode: 429 }
            );
          }
          const cap = applyDailyCapCheck(state, achConfig.rewardCoins, "achievement", settings);
          const rewardCoins = cap.creditedCoins;
          const newEarned = state.totalEarned + rewardCoins;
          const newBalance = newEarned - state.totalSpent;
          const newWeeklyEarned = state.weeklyEarned + rewardCoins;
          const nowIso = now.toISOString();
          tx.set(achRef, {
            uid: user.uid,
            achievementId,
            coins: rewardCoins,
            claimedAt: nowIso,
            createdAt: nowIso
          });
          tx.set(
            walletRef,
            {
              uid: user.uid,
              balance: newBalance,
              totalEarned: newEarned,
              totalSpent: state.totalSpent,
              weeklyEarned: newWeeklyEarned,
              weekKey: state.weekKey,
              dailyEarned: cap.nextDailyEarned,
              dailyKey: state.dailyKey,
              dailySourceEarned: cap.nextDailySourceEarned,
              updatedAt: nowIso
            },
            { merge: true }
          );
          const txRef = db.collection("king_shop_transactions").doc();
          tx.set(txRef, {
            id: txRef.id,
            uid: user.uid,
            type: "achievement",
            title: `Achievement Unlocked: ${achConfig.title}`,
            coins: rewardCoins,
            createdAt: nowIso
          });
          return {
            achievementId,
            added: rewardCoins,
            balance: newBalance
          };
        });
        return res.json({ success: true, ...result });
      } catch (err) {
        const status = err?.statusCode === 429 ? 429 : err?.statusCode === 409 ? 409 : 400;
        return res.status(status).json({ error: { message: err?.message || "Achievement claim failed." } });
      }
    }
  );
  app.post(
    "/api/shop/redeem",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const rewardId = sanitizeSafeId(req.body?.rewardId, 48);
        const idempotencyKey = sanitizeSafeId(req.body?.idempotencyKey, 64);
        if (!rewardId) {
          return res.status(400).json({ error: { message: "Reward ID is required" } });
        }
        const db = getDb();
        const now = getNow();
        const settings = await loadSettings(db);
        const todayStr = getServerDateKey(now, settings.streakConfig.timezone);
        if (!settings.rewardsEnabled) {
          return res.status(403).json({ error: { message: "Rewards program is currently paused." } });
        }
        const reward = settings.rewardsCatalog[rewardId];
        if (!reward || !reward.enabled) {
          return res.status(400).json({ error: { message: "Invalid or unavailable reward selection" } });
        }
        const walletRef = db.collection("king_shop_wallets").doc(user.uid);
        const redemptionLimitRef = db.collection("king_shop_redemption_limits").doc(`${user.uid}_${todayStr}`);
        const couponLockRef = db.collection("king_shop_coupon_locks").doc(`${user.uid}_${rewardId}`);
        const idempRef = idempotencyKey ? db.collection("king_shop_idempotency").doc(`${user.uid}_redeem_${idempotencyKey}`) : null;
        const couponCode = `KING-${(0, import_node_crypto2.randomBytes)(4).toString("hex").toUpperCase()}-${reward.value}`;
        const minOrderAmount = Math.max(0, Number(reward.minOrderAmount) || 0);
        const expiryDays = clampInt(reward.expiryDays, 30, 1, 365);
        const expiresAtMs = now.getTime() + expiryDays * 24 * 60 * 60 * 1e3;
        const expiresAtIso = new Date(expiresAtMs).toISOString();
        const result = await db.runTransaction(async (tx) => {
          const reads = [
            tx.get(walletRef),
            tx.get(redemptionLimitRef),
            tx.get(couponLockRef)
          ];
          if (idempRef) reads.push(tx.get(idempRef));
          const [walletSnap, limitSnap, lockSnap, idempSnap] = await Promise.all(reads);
          if (idempSnap && idempSnap.exists) {
            throw Object.assign(new Error("Duplicate redemption request detected."), { statusCode: 409 });
          }
          const state = resolveWalletStateForTx(walletSnap, user.uid, settings, now, tx, db);
          if (state.balance < reward.cost) {
            throw new Error(
              `Insufficient KING Coins! You need ${reward.cost} coins (Balance: ${state.balance}).`
            );
          }
          const dailyCount = limitSnap.exists ? Number(limitSnap.data()?.count) || 0 : 0;
          if (dailyCount >= MAX_DAILY_REDEMPTIONS_PER_USER) {
            throw Object.assign(
              new Error(`Daily redemption limit reached (${MAX_DAILY_REDEMPTIONS_PER_USER}/day). Come back tomorrow!`),
              { statusCode: 429 }
            );
          }
          if (lockSnap.exists) {
            const lockData = lockSnap.data() || {};
            const lockExpiresAtMs = Number(lockData.expiresAtMs) || 0;
            if (lockExpiresAtMs === 0 || lockExpiresAtMs > now.getTime()) {
              throw Object.assign(
                new Error(`You already have an active "${reward.title}" voucher. Use it before redeeming another.`),
                { statusCode: 409 }
              );
            }
          }
          const newSpent = state.totalSpent + reward.cost;
          const newBalance = state.totalEarned - newSpent;
          if (newBalance < 0 || newSpent > state.totalEarned) {
            throw new Error("Wallet balance invariant failed.");
          }
          const nowIso = now.toISOString();
          if (idempRef) {
            tx.set(idempRef, {
              uid: user.uid,
              rewardId,
              createdAt: nowIso
            });
          }
          tx.set(
            redemptionLimitRef,
            {
              uid: user.uid,
              date: todayStr,
              count: dailyCount + 1,
              updatedAt: nowIso
            },
            { merge: true }
          );
          tx.set(
            walletRef,
            {
              uid: user.uid,
              balance: newBalance,
              totalEarned: state.totalEarned,
              totalSpent: newSpent,
              weeklyEarned: state.weeklyEarned,
              weekKey: state.weekKey,
              updatedAt: nowIso
            },
            { merge: true }
          );
          const rewardDiscount = resolveCouponDiscountAmount(
            { type: reward.type, rewardId, code: couponCode, discountAmount: reward.discountAmount },
            settings
          );
          const eligibleCategories = Array.isArray(reward.eligibleCategories) ? reward.eligibleCategories : [];
          const couponRef = db.collection("king_shop_coupons").doc();
          tx.set(couponRef, {
            id: couponRef.id,
            uid: user.uid,
            rewardId,
            title: reward.title,
            code: couponCode,
            cost: reward.cost,
            type: reward.type,
            discountAmount: rewardDiscount,
            minOrderAmount,
            eligibleCategories,
            maxUses: 1,
            usesCount: 0,
            status: "active",
            expiresAt: expiresAtIso,
            expiresAtMs,
            createdAt: nowIso
          });
          tx.set(couponLockRef, {
            uid: user.uid,
            rewardId,
            activeCouponId: couponRef.id,
            expiresAtMs,
            updatedAt: nowIso
          });
          const txRef = db.collection("king_shop_transactions").doc();
          tx.set(txRef, {
            id: txRef.id,
            uid: user.uid,
            type: "redeem",
            title: `Redeemed: ${reward.title}`,
            coins: -reward.cost,
            createdAt: nowIso
          });
          return {
            balance: newBalance,
            code: couponCode,
            title: reward.title,
            couponId: couponRef.id,
            discountAmount: rewardDiscount,
            minOrderAmount,
            expiresAt: expiresAtIso
          };
        });
        return res.json({ success: true, ...result });
      } catch (err) {
        const status = err?.statusCode === 429 ? 429 : err?.statusCode === 409 ? 409 : 400;
        return res.status(status).json({ error: { message: err?.message || "Redemption failed" } });
      }
    }
  );
  app.get("/api/shop/leaderboard", generalApiRateLimiter, async (req, res) => {
    try {
      const rawType = typeof req.query?.type === "string" ? req.query.type.trim().toLowerCase() : "weekly";
      if (!["weekly", "daily", "vip"].includes(rawType)) {
        return res.status(400).json({ error: { message: "Valid leaderboard type (weekly|daily|vip) required." } });
      }
      const mode = rawType;
      const db = getDb();
      const now = getNow();
      const settings = await loadSettings(db);
      const tz = settings.streakConfig.timezone;
      const currentWeekKey = getIsoWeekKey(now, tz);
      const todayStr = getServerDateKey(now, tz);
      if (mode === "vip") {
        let vipRaw = [];
        try {
          const snap = await db.collection("king_shop_vip_profiles").orderBy("vipScore", "desc").limit(50).get();
          vipRaw = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
        } catch (err) {
          const msg = String(err?.message || "").toLowerCase();
          if (err?.code === 9 || err?.code === "failed-precondition" || msg.includes("index")) {
            const fallbackSnap = await db.collection("king_shop_vip_profiles").limit(500).get();
            vipRaw = fallbackSnap.docs.map((d) => ({ uid: d.id, ...d.data() })).sort((a, b) => (Number(b.vipScore) || 0) - (Number(a.vipScore) || 0)).slice(0, 50);
          } else {
            throw err;
          }
        }
        const eligibleVips = vipRaw.filter((vp) => {
          const spend = Number(vp?.verifiedSpendTotal) || 0;
          const override = typeof vp?.manualOverrideTier === "string" && vp.manualOverrideTier.length > 0;
          const score = Number(vp?.vipScore) || 0;
          return typeof vp?.uid === "string" && vp.uid.length > 0 && (spend > 0 || override || score > 0);
        }).sort((a, b) => {
          const diff = (Number(b.vipScore) || 0) - (Number(a.vipScore) || 0);
          if (diff !== 0) return diff;
          return String(a.uid || "").localeCompare(String(b.uid || ""));
        });
        const uids2 = eligibleVips.map((v) => String(v.uid));
        const profilesMap2 = {};
        const walletsMap = {};
        if (uids2.length > 0) {
          const profileRefs = uids2.map((uid) => db.collection("publicProfiles").doc(uid));
          const walletRefs = uids2.map((uid) => db.collection("king_shop_wallets").doc(uid));
          const [profileSnaps, walletSnaps] = await Promise.all([
            db.getAll(...profileRefs),
            db.getAll(...walletRefs)
          ]);
          profileSnaps.forEach((p) => {
            if (p.exists) profilesMap2[p.id] = p.data();
          });
          walletSnaps.forEach((w) => {
            if (w.exists) walletsMap[w.id] = w.data();
          });
        }
        const filteredVips = eligibleVips.filter((vp) => walletsMap[vp.uid]?.leaderboardOptOut !== true).slice(0, 20);
        const leaderboard2 = filteredVips.map((vp, index) => {
          const eff = resolveEffectiveVipProfile(vp, settings);
          const profile = profilesMap2[vp.uid] || {};
          const rawHandle = profile.username || profile.displayName || profile.name || "";
          return {
            rank: index + 1,
            nickname: maskNickname(rawHandle, vp.uid),
            photoURL: typeof profile.photoURL === "string" ? profile.photoURL : "",
            vipTier: eff.tier,
            vipTierLabel: eff.tierLabel,
            vipScore: eff.vipScore
          };
        });
        return res.json({
          type: "vip",
          key: "all_time_vip",
          weekKey: currentWeekKey,
          leaderboard: leaderboard2
        });
      }
      const keyField = mode === "daily" ? "dailyKey" : "weekKey";
      const keyVal = mode === "daily" ? todayStr : currentWeekKey;
      const metricField = mode === "daily" ? "dailyEarned" : "weeklyEarned";
      let wallets = [];
      try {
        const snap = await db.collection("king_shop_wallets").where(keyField, "==", keyVal).orderBy(metricField, "desc").limit(50).get();
        wallets = snap.docs.map((d) => d.data());
      } catch (err) {
        const msg = String(err?.message || "").toLowerCase();
        if (err?.code === 9 || err?.code === "failed-precondition" || msg.includes("index")) {
          const fallbackSnap = await db.collection("king_shop_wallets").where(keyField, "==", keyVal).limit(500).get();
          wallets = fallbackSnap.docs.map((d) => d.data()).sort((a, b) => {
            const diff = (Number(b[metricField]) || 0) - (Number(a[metricField]) || 0);
            if (diff !== 0) return diff;
            return String(a.uid || "").localeCompare(String(b.uid || ""));
          }).slice(0, 50);
        } else {
          throw err;
        }
      }
      const activeWallets = wallets.filter((w) => Number(w?.[metricField]) > 0 && typeof w?.uid === "string" && w?.leaderboardOptOut !== true).sort((a, b) => {
        const diff = (Number(b[metricField]) || 0) - (Number(a[metricField]) || 0);
        if (diff !== 0) return diff;
        return String(a.uid || "").localeCompare(String(b.uid || ""));
      }).slice(0, 20);
      const uids = activeWallets.map((w) => String(w.uid));
      const profilesMap = {};
      if (uids.length > 0) {
        const refs = uids.map((uid) => db.collection("publicProfiles").doc(uid));
        const profileSnaps = await db.getAll(...refs);
        profileSnaps.forEach((p) => {
          if (p.exists) {
            profilesMap[p.id] = p.data();
          }
        });
      }
      const leaderboard = activeWallets.map((w, index) => {
        const profile = profilesMap[w.uid] || {};
        const rawHandle = profile.username || profile.displayName || profile.name || "";
        const score = Math.max(0, Number(w[metricField]) || 0);
        return {
          rank: index + 1,
          nickname: maskNickname(rawHandle, w.uid),
          photoURL: typeof profile.photoURL === "string" ? profile.photoURL : "",
          weeklyCoins: mode === "weekly" ? score : void 0,
          dailyCoins: mode === "daily" ? score : void 0,
          coins: score
        };
      });
      return res.json({
        type: mode,
        key: keyVal,
        weekKey: currentWeekKey,
        dailyKey: todayStr,
        leaderboard
      });
    } catch (err) {
      return res.status(500).json({ error: { message: "Failed to load leaderboard." } });
    }
  });
  app.post(
    "/api/shop/leaderboard/privacy",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        if (typeof req.body?.optOut !== "boolean") {
          return res.status(400).json({ error: { message: "Boolean optOut field is required." } });
        }
        const optOut = req.body.optOut;
        const db = getDb();
        const now = getNow();
        const settings = await loadSettings(db);
        const walletRef = db.collection("king_shop_wallets").doc(user.uid);
        await db.runTransaction(async (tx) => {
          const walletSnap = await tx.get(walletRef);
          resolveWalletStateForTx(walletSnap, user.uid, settings, now, tx, db);
          tx.set(
            walletRef,
            {
              uid: user.uid,
              leaderboardOptOut: optOut,
              updatedAt: now.toISOString()
            },
            { merge: true }
          );
        });
        return res.json({ success: true, leaderboardOptOut: optOut });
      } catch (err) {
        return res.status(400).json({ error: { message: err?.message || "Failed to update privacy preference." } });
      }
    }
  );
  function findVariantForProduct(variants, opts) {
    const hasColorVariants = variants.some((v) => Boolean(String(v?.color || "").trim()));
    const normColor = (opts.color || "").trim().toLowerCase();
    const normRam = (opts.ram || "").trim().toLowerCase();
    const normStorage = (opts.storage || "").trim().toLowerCase();
    if (opts.variantId) {
      const byId = variants.find((v) => v?.id === opts.variantId);
      if (!byId) {
        return { variant: null, reason: "variant_not_found" };
      }
      if (normColor && byId.color && String(byId.color).trim().toLowerCase() !== normColor) {
        return { variant: null, reason: "variant_color_mismatch" };
      }
      if (normRam && String(byId.ram || "").trim().toLowerCase() !== normRam) {
        return { variant: null, reason: "variant_ram_mismatch" };
      }
      if (normStorage && String(byId.storage || "").trim().toLowerCase() !== normStorage) {
        return { variant: null, reason: "variant_storage_mismatch" };
      }
      return { variant: byId };
    }
    if (normRam || normStorage || hasColorVariants && normColor) {
      const matches = variants.filter((v) => {
        const vColor = String(v?.color || "").trim().toLowerCase();
        const vRam = String(v?.ram || "").trim().toLowerCase();
        const vStorage = String(v?.storage || "").trim().toLowerCase();
        const colorOk = !hasColorVariants || !normColor || vColor === normColor;
        const ramOk = !normRam || vRam === normRam;
        const storageOk = !normStorage || vStorage === normStorage;
        return colorOk && ramOk && storageOk;
      });
      if (matches.length === 0) {
        return { variant: null, reason: "combination_not_found" };
      }
      const preferred = matches.find((v) => v.isActive !== false && (Number(v.stock) || 0) > 0) || matches.find((v) => v.isActive !== false) || matches[0];
      return { variant: preferred };
    }
    const fallback = variants.find((v) => v.isActive !== false && (Number(v.stock) || 0) > 0) || variants.find((v) => v.isActive !== false) || variants[0] || null;
    return { variant: fallback };
  }
  async function resolveTrustedCheckoutItems(db, rawItems) {
    if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 20) {
      throw Object.assign(new Error("At least 1 valid catalog product item is required."), { statusCode: 400 });
    }
    const aggregated = /* @__PURE__ */ new Map();
    for (const entry of rawItems) {
      const productId = sanitizeSafeId(entry?.productId, 128);
      if (!productId) {
        throw Object.assign(new Error("Valid productId is required for every checkout item."), { statusCode: 400 });
      }
      const rawQty = entry?.quantity ?? 1;
      if (typeof rawQty !== "number" || !Number.isInteger(rawQty) || rawQty < 1 || rawQty > 20) {
        throw Object.assign(new Error("Item quantity must be a whole number between 1 and 20."), { statusCode: 400 });
      }
      const color = typeof entry?.color === "string" ? entry.color.trim().slice(0, 60) : void 0;
      const ram = typeof entry?.ram === "string" ? entry.ram.trim() : void 0;
      const storage = typeof entry?.storage === "string" ? entry.storage.trim() : void 0;
      const variantId = typeof entry?.variantId === "string" ? entry.variantId.trim() : void 0;
      const rawCond = typeof entry?.condition === "string" ? entry.condition.trim().toLowerCase() : "";
      let condition = void 0;
      if (rawCond) {
        if (rawCond !== "new" && rawCond !== "used") {
          throw Object.assign(new Error("Invalid product condition option."), { statusCode: 400 });
        }
        condition = rawCond;
      }
      const tradeInSelected = entry?.tradeInSelected === true ? true : void 0;
      const aggKey = `${productId}__${variantId || ""}__${(color || "").toLowerCase()}__${(ram || "").toLowerCase()}__${(storage || "").toLowerCase()}__${condition || ""}__${tradeInSelected ? "1" : "0"}`;
      const existing = aggregated.get(aggKey);
      const nextQty = (existing ? existing.quantity : 0) + rawQty;
      if (nextQty > 20) {
        throw Object.assign(new Error("Maximum 20 units per product per order."), { statusCode: 400 });
      }
      aggregated.set(aggKey, {
        productId,
        quantity: nextQty,
        ...color ? { color } : {},
        ...ram ? { ram } : {},
        ...storage ? { storage } : {},
        ...variantId ? { variantId } : {},
        ...condition ? { condition } : {},
        ...tradeInSelected ? { tradeInSelected } : {}
      });
    }
    const items = [];
    let subtotal = 0;
    for (const itemReq of aggregated.values()) {
      const { productId, quantity, color, ram, storage, variantId, condition, tradeInSelected } = itemReq;
      const snap = await db.collection("catalog_products").doc(productId).get();
      if (!snap.exists) {
        throw Object.assign(
          new Error(`Product "${productId}" was not found in the active Firestore catalog.`),
          { statusCode: 400 }
        );
      }
      const data = snap.data() || {};
      if (data.isActive === false) {
        throw Object.assign(new Error("One or more selected products are currently unavailable."), {
          statusCode: 400
        });
      }
      const name = String(data.name || "KING Product").trim();
      const category = String(data.category || "General").trim();
      const configuredColors = Array.isArray(data.colors) ? data.colors.map((c) => String(c || "").trim()).filter(Boolean) : [];
      const fallbackColor = typeof data.color === "string" ? data.color.trim() : "";
      const validColorsSet = Array.from(/* @__PURE__ */ new Set([...configuredColors, ...fallbackColor ? [fallbackColor] : []]));
      if (condition && Array.isArray(data.availableConditions) && data.availableConditions.length > 0) {
        const allowedConds = data.availableConditions.map((c) => String(c || "").trim().toLowerCase());
        if (!allowedConds.includes(condition)) {
          throw Object.assign(new Error(`Condition "${condition}" is not available for "${name}".`), {
            statusCode: 400
          });
        }
      }
      if (tradeInSelected && data.tradeInEligible !== true) {
        throw Object.assign(new Error(`Trade-in option is not available for "${name}".`), {
          statusCode: 400
        });
      }
      const variants = Array.isArray(data.variants) ? data.variants : [];
      let matchedVariant = null;
      if (variants.length > 0) {
        const resMatch = findVariantForProduct(variants, { variantId, color, ram, storage });
        matchedVariant = resMatch.variant;
        if (!matchedVariant) {
          throw Object.assign(
            new Error(
              `Variant combination ${[color, ram, storage].filter(Boolean).join("/") || variantId || "selected"} is not available for "${name}".`
            ),
            { statusCode: 400 }
          );
        }
        if (matchedVariant.isActive === false) {
          throw Object.assign(
            new Error(
              `The selected variant (${[matchedVariant.color, matchedVariant.ram, matchedVariant.storage].filter(Boolean).join("/")}) is currently unavailable.`
            ),
            { statusCode: 400 }
          );
        }
        const vStock = Math.max(0, Math.floor(Number(matchedVariant.stock) || 0));
        if (vStock <= 0 || quantity > vStock) {
          throw Object.assign(
            new Error(
              `The selected variant (${[matchedVariant.color, matchedVariant.ram, matchedVariant.storage].filter(Boolean).join("/")}) does not have enough stock (${vStock} available).`
            ),
            { statusCode: 400 }
          );
        }
      } else if (color && validColorsSet.length > 0) {
        const matchedClr = validColorsSet.find((c) => c.toLowerCase() === color.toLowerCase());
        if (!matchedClr) {
          throw Object.assign(new Error(`Color "${color}" is not available for "${name}".`), {
            statusCode: 400
          });
        }
      }
      let unitPrice = 0;
      let stock = 0;
      if (matchedVariant) {
        unitPrice = Math.round(Number(matchedVariant.price) || 0);
        stock = Math.max(0, Math.floor(Number(matchedVariant.stock) || 0));
      } else {
        const orig = Number(data.originalPrice) || 0;
        const disc = Number(data.discountPrice);
        unitPrice = Number.isFinite(disc) && disc > 0 && disc < orig ? Math.round(disc) : Math.round(orig);
        stock = Math.max(0, Math.floor(Number(data.stock) || 0));
      }
      if (unitPrice <= 0) {
        throw Object.assign(new Error(`Invalid catalog pricing for "${name}".`), { statusCode: 400 });
      }
      if (stock <= 0 || quantity > stock) {
        throw Object.assign(new Error(`"${name}" does not have enough stock (${stock} available).`), {
          statusCode: 400
        });
      }
      const canonicalColor = color ? validColorsSet.find((c) => c.toLowerCase() === color.toLowerCase()) || color : void 0;
      const variantColor = typeof matchedVariant?.color === "string" && matchedVariant.color.trim() ? matchedVariant.color.trim() : void 0;
      const explicitSelectedColor = variantColor || canonicalColor;
      const effectiveColor = explicitSelectedColor || (fallbackColor || void 0);
      const effectiveRam = typeof matchedVariant?.ram === "string" && matchedVariant.ram.trim() || (typeof data.ram === "string" ? data.ram.trim() : void 0);
      const effectiveStorage = typeof matchedVariant?.storage === "string" && matchedVariant.storage.trim() || (typeof data.storage === "string" ? data.storage.trim() : void 0);
      const effectiveCondition = condition || (data.condition === "used" ? "used" : data.condition === "new" ? "new" : void 0);
      const tradeInEstimate = tradeInSelected && typeof data.tradeInEstimate === "string" && data.tradeInEstimate.trim() ? data.tradeInEstimate.trim() : void 0;
      let mobileSpecs = void 0;
      if (category.toLowerCase() === "mobiles" || data.brand || data.model || effectiveRam || effectiveStorage || effectiveColor || effectiveCondition) {
        mobileSpecs = {
          brand: typeof data.brand === "string" ? data.brand.trim() : void 0,
          model: typeof data.model === "string" ? data.model.trim() : void 0,
          ram: effectiveRam,
          storage: effectiveStorage,
          color: effectiveColor,
          ptaStatus: typeof data.ptaStatus === "string" ? data.ptaStatus.trim() : void 0,
          condition: effectiveCondition,
          warranty: typeof data.warranty === "string" ? data.warranty.trim() : void 0
        };
      }
      const bracketParts = [];
      if (explicitSelectedColor) bracketParts.push(explicitSelectedColor);
      if (matchedVariant) bracketParts.push(`${matchedVariant.ram} + ${matchedVariant.storage}`);
      if (condition) bracketParts.push(condition === "used" ? "Used" : "Box Pack");
      if (tradeInSelected) bracketParts.push("Trade-in");
      const displayName = bracketParts.length > 0 ? `${name} (${bracketParts.join(" \u2022 ")})` : name;
      const lineTotal = unitPrice * quantity;
      subtotal += lineTotal;
      items.push({
        productId,
        name: displayName,
        category,
        unitPrice,
        quantity,
        lineTotal,
        ...matchedVariant?.id ? { variantId: matchedVariant.id } : {},
        ...explicitSelectedColor ? { color: explicitSelectedColor } : effectiveColor ? { color: effectiveColor } : {},
        ...effectiveRam ? { ram: effectiveRam } : {},
        ...effectiveStorage ? { storage: effectiveStorage } : {},
        ...effectiveCondition ? { condition: effectiveCondition } : {},
        ...tradeInSelected ? { tradeInSelected: true } : {},
        ...tradeInEstimate ? { tradeInEstimate } : {},
        ...mobileSpecs ? { mobileSpecs } : {}
      });
    }
    return { items, subtotal };
  }
  function evaluateCouponAgainstItems(rawCoupon, couponId, uid, items, subtotal, nowMs, settings, walletData) {
    const coupon = normalizeCouponView({ id: couponId, ...rawCoupon }, nowMs, settings);
    if (coupon.uid !== uid) {
      throw Object.assign(new Error("This voucher belongs to a different account."), { statusCode: 403 });
    }
    if (walletData) {
      const bal = Number(walletData.balance) || 0;
      const earned = Number(walletData.totalEarned) || 0;
      const spent = Number(walletData.totalSpent) || 0;
      if (bal < 0 || spent > earned) {
        throw Object.assign(new Error("Wallet balance integrity check failed for this voucher."), { statusCode: 400 });
      }
      if (typeof coupon.requiresMinBalance === "number" && coupon.requiresMinBalance > 0 && bal < coupon.requiresMinBalance) {
        throw Object.assign(
          new Error(`Minimum wallet balance of ${coupon.requiresMinBalance} KING Coins required.`),
          { statusCode: 400 }
        );
      }
    }
    if (coupon.status === "reserved") {
      throw Object.assign(
        new Error(
          `Voucher is currently reserved for pending order ${coupon.reservedOrderRef || ""}. Complete or release it first.`.trim()
        ),
        { statusCode: 409 }
      );
    }
    if (coupon.status === "used" || coupon.usesCount >= coupon.maxUses) {
      throw Object.assign(new Error("This voucher has already been used."), { statusCode: 409 });
    }
    if (coupon.status === "expired") {
      throw Object.assign(new Error("This voucher has expired."), { statusCode: 400 });
    }
    if (coupon.status !== "active") {
      throw Object.assign(new Error(`Voucher is ${coupon.status} and cannot be applied.`), { statusCode: 400 });
    }
    const eligibleCats = (coupon.eligibleCategories || []).map((c) => c.toLowerCase());
    const eligibleSubtotal = eligibleCats.length > 0 ? items.filter((item) => eligibleCats.includes(item.category.toLowerCase())).reduce((sum, item) => sum + item.lineTotal, 0) : subtotal;
    if (eligibleSubtotal <= 0) {
      throw Object.assign(
        new Error(`Voucher is only valid for: ${coupon.eligibleCategories.join(", ")}.`),
        { statusCode: 400 }
      );
    }
    if (coupon.minOrderAmount > 0 && subtotal < coupon.minOrderAmount) {
      throw Object.assign(
        new Error(`Minimum order of Rs. ${coupon.minOrderAmount.toLocaleString()} required for this voucher.`),
        { statusCode: 400 }
      );
    }
    const isFreeDelivery = coupon.type === "delivery";
    const rawDiscount = isFreeDelivery ? 0 : resolveCouponDiscountAmount(coupon, settings);
    const discountAmount = isFreeDelivery ? 0 : Math.min(eligibleSubtotal, Math.max(0, rawDiscount));
    const finalTotal = Math.max(0, subtotal - discountAmount);
    return {
      coupon,
      eligibleSubtotal,
      discountAmount,
      freeDelivery: isFreeDelivery,
      finalTotal
    };
  }
  function buildVerifiedWhatsAppPayload(params) {
    const itemsText = params.items.map((item) => {
      let text = `\u2022 ${item.name} x${item.quantity} \u2014 Rs. ${item.lineTotal.toLocaleString()}`;
      const specParts = [];
      if (item.mobileSpecs?.brand || item.mobileSpecs?.model) {
        specParts.push([item.mobileSpecs.brand, item.mobileSpecs.model].filter(Boolean).join(" "));
      }
      const ramVal = item.ram || item.mobileSpecs?.ram;
      const romVal = item.storage || item.mobileSpecs?.storage;
      if (ramVal || romVal) {
        specParts.push([ramVal, romVal].filter(Boolean).join("/"));
      }
      const colorVal = item.color || item.mobileSpecs?.color;
      if (colorVal) specParts.push(colorVal);
      if (item.mobileSpecs?.ptaStatus) {
        specParts.push(item.mobileSpecs.ptaStatus === "official_pta_approved" ? "PTA Approved" : "Non-PTA");
      }
      const condVal = item.condition || item.mobileSpecs?.condition;
      if (condVal) {
        specParts.push(condVal === "used" ? "Used" : "Brand New");
      }
      if (item.tradeInSelected) {
        specParts.push(item.tradeInEstimate ? `Trade-in: Yes (${item.tradeInEstimate})` : "Trade-in: Yes");
      }
      if (specParts.length > 0) {
        text += `
  \u{1F4F1} Specs: ${specParts.join(" | ")}`;
      }
      if (item.mobileSpecs?.warranty) {
        text += `
  \u{1F6E1}\uFE0F Warranty: ${item.mobileSpecs.warranty}`;
      }
      return text;
    }).join("\n");
    const lines = [
      "Hello KING SHOP! \u{1F451}",
      `Order Ref: ${params.orderRef}`,
      "I want to order:",
      itemsText,
      `Subtotal: Rs. ${params.subtotal.toLocaleString()}`
    ];
    if (params.couponCode) {
      lines.push(`Voucher Code: ${params.couponCode}`);
      if (params.freeDelivery) {
        lines.push("Voucher Benefit: Free Delivery");
      } else {
        lines.push(`Discount: - Rs. ${params.discountAmount.toLocaleString()}`);
      }
    }
    lines.push(`Final Payable: Rs. ${params.finalTotal.toLocaleString()}`);
    if (params.reservationExpiresAt) {
      lines.push(`Voucher Held Until: ${params.reservationExpiresAt}`);
    }
    lines.push("Please confirm my order!");
    const message = lines.join("\n");
    const encoded = encodeURIComponent(message);
    const whatsappUrl = `https://wa.me/${KING_SHOP_OWNER_WHATSAPP}?text=${encoded}`;
    const whatsappAppUrl = `whatsapp://send?phone=${KING_SHOP_OWNER_WHATSAPP}&text=${encoded}`;
    return { message, whatsappUrl, whatsappAppUrl };
  }
  app.post(
    "/api/shop/coupons/validate",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const rawCode = typeof req.body?.code === "string" ? req.body.code.trim().toUpperCase() : "";
        if (!rawCode || rawCode.length > 64 || !/^[A-Z0-9_-]+$/.test(rawCode)) {
          return res.status(400).json({ error: { message: "Valid coupon code is required." } });
        }
        const db = getDb();
        const now = getNow();
        const settings = await loadSettings(db);
        if (!settings.rewardsEnabled) {
          return res.status(403).json({ error: { message: "Rewards program is currently paused." } });
        }
        const { items, subtotal } = await resolveTrustedCheckoutItems(db, req.body?.items);
        const snap = await db.collection("king_shop_coupons").where("code", "==", rawCode).limit(1).get();
        if (snap.docs.length === 0) {
          return res.status(404).json({ error: { message: "Coupon code not found." } });
        }
        const walletSnap = await db.collection("king_shop_wallets").doc(user.uid).get();
        const docSnap = snap.docs[0];
        const evaluated = evaluateCouponAgainstItems(
          docSnap.data(),
          docSnap.id,
          user.uid,
          items,
          subtotal,
          now.getTime(),
          settings,
          walletSnap.exists ? walletSnap.data() : null
        );
        return res.json({
          valid: true,
          coupon: evaluated.coupon,
          items,
          subtotal,
          eligibleSubtotal: evaluated.eligibleSubtotal,
          discountAmount: evaluated.discountAmount,
          freeDelivery: evaluated.freeDelivery,
          finalTotal: evaluated.finalTotal
        });
      } catch (err) {
        const status = err?.statusCode || 400;
        return res.status(status).json({ error: { message: err?.message || "Coupon validation failed." } });
      }
    }
  );
  app.post(
    "/api/shop/checkout/whatsapp",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const rawCode = typeof req.body?.couponCode === "string" ? req.body.couponCode.trim().toUpperCase() : "";
        if (rawCode && (rawCode.length > 64 || !/^[A-Z0-9_-]+$/.test(rawCode))) {
          return res.status(400).json({ error: { message: "Invalid coupon code format." } });
        }
        const idempotencyKey = sanitizeSafeId(req.body?.idempotencyKey, 64);
        const db = getDb();
        const now = getNow();
        const nowMs = now.getTime();
        const nowIso = now.toISOString();
        const settings = await loadSettings(db);
        if (rawCode && !settings.rewardsEnabled) {
          return res.status(403).json({ error: { message: "Rewards program is currently paused." } });
        }
        const { items, subtotal } = await resolveTrustedCheckoutItems(db, req.body?.items);
        const itemsSignature = items.map(
          (i) => `${i.productId}:${i.variantId || ""}:${i.color || ""}:${i.ram || ""}:${i.storage || ""}:${i.condition || ""}:${i.tradeInSelected ? "1" : "0"}:${i.quantity}`
        ).sort().join("|");
        let preFoundCouponId = "";
        if (rawCode) {
          const snap = await db.collection("king_shop_coupons").where("code", "==", rawCode).limit(1).get();
          if (snap.docs.length === 0) {
            return res.status(404).json({ error: { message: "Coupon code not found." } });
          }
          preFoundCouponId = snap.docs[0].id;
        }
        const dateCompact = getServerDateKey(now, settings.streakConfig.timezone).replace(/-/g, "");
        const candidateOrderRef = `ORD-${dateCompact}-${(0, import_node_crypto2.randomBytes)(3).toString("hex").toUpperCase()}`;
        const reserveUntilMs = nowMs + RESERVATION_TTL_MS;
        const reserveUntilIso = new Date(reserveUntilMs).toISOString();
        const idempRef = idempotencyKey ? db.collection("king_shop_idempotency").doc(`${user.uid}_checkout_${idempotencyKey}`) : null;
        const couponRef = preFoundCouponId ? db.collection("king_shop_coupons").doc(preFoundCouponId) : null;
        const walletRef = db.collection("king_shop_wallets").doc(user.uid);
        const orderRefDoc = db.collection("king_shop_orders").doc(candidateOrderRef);
        const result = await db.runTransaction(async (tx) => {
          const [idempSnap, couponSnap, walletSnap, existingOrderSnap] = await Promise.all([
            idempRef ? tx.get(idempRef) : Promise.resolve(null),
            couponRef ? tx.get(couponRef) : Promise.resolve(null),
            tx.get(walletRef),
            tx.get(orderRefDoc)
          ]);
          if (existingOrderSnap.exists) {
            throw Object.assign(new Error("Order reference collision. Please retry checkout."), { statusCode: 409 });
          }
          if (idempSnap && idempSnap.exists) {
            const cached = idempSnap.data() || {};
            if (cached.couponCode !== rawCode || cached.itemsSignature !== itemsSignature) {
              throw Object.assign(
                new Error("Duplicate checkout key does not match original order items or voucher."),
                { statusCode: 409 }
              );
            }
            const cachedExpiresMs = Number(cached.reservationExpiresAtMs) || 0;
            if (!rawCode || cachedExpiresMs > nowMs) {
              return {
                ...cached.responseSnapshot || {},
                idempotentReplay: true
              };
            }
            throw Object.assign(
              new Error("Previous checkout reservation expired. Please start a fresh checkout."),
              { statusCode: 409 }
            );
          }
          let discountAmount = 0;
          let freeDelivery = false;
          let validatedCoupon = null;
          if (couponRef && couponSnap) {
            if (!couponSnap.exists) {
              throw Object.assign(new Error("Coupon code not found."), { statusCode: 404 });
            }
            const evaluated = evaluateCouponAgainstItems(
              couponSnap.data(),
              couponSnap.id,
              user.uid,
              items,
              subtotal,
              nowMs,
              settings,
              walletSnap.exists ? walletSnap.data() : null
            );
            discountAmount = evaluated.discountAmount;
            freeDelivery = evaluated.freeDelivery;
            validatedCoupon = {
              ...evaluated.coupon,
              status: "reserved",
              reservedOrderRef: candidateOrderRef,
              reservedUntil: reserveUntilIso
            };
            tx.update(couponRef, {
              status: "reserved",
              reservedOrderRef: candidateOrderRef,
              reservedAt: nowIso,
              reservedUntil: reserveUntilIso,
              reservedUntilMs: reserveUntilMs,
              reservedAmount: subtotal,
              reservedDiscount: discountAmount,
              updatedAt: nowIso
            });
          }
          const finalTotal = Math.max(0, subtotal - discountAmount);
          const { message, whatsappUrl, whatsappAppUrl } = buildVerifiedWhatsAppPayload({
            orderRef: candidateOrderRef,
            items,
            subtotal,
            couponCode: rawCode || void 0,
            discountAmount,
            freeDelivery,
            finalTotal,
            reservationExpiresAt: rawCode ? reserveUntilIso : void 0
          });
          tx.set(orderRefDoc, {
            orderRef: candidateOrderRef,
            uid: user.uid,
            items,
            subtotal,
            couponId: couponRef ? couponRef.id : "",
            couponCode: rawCode || "",
            discountAmount,
            freeDelivery,
            finalTotal,
            paymentMethod: "whatsapp",
            customerName: user.name || "",
            status: "pending_whatsapp",
            paymentStatus: "unpaid",
            verificationMethod: "unverified_whatsapp_pending",
            vipCounted: false,
            vipCountedAmount: 0,
            refundedAmount: 0,
            reservationExpiresAt: rawCode ? reserveUntilIso : "",
            reservationExpiresAtMs: rawCode ? reserveUntilMs : 0,
            auditLog: [
              {
                action: "whatsapp_checkout_initiated",
                actorUid: user.uid,
                at: nowIso,
                note: "Customer opened WhatsApp checkout; payment not yet manually verified."
              }
            ],
            createdAt: nowIso,
            updatedAt: nowIso
          });
          const adminNotifRef = db.collection("king_shop_admin_notifications").doc(candidateOrderRef);
          tx.set(adminNotifRef, {
            id: candidateOrderRef,
            orderRef: candidateOrderRef,
            type: "whatsapp_order",
            uid: user.uid,
            customerName: user.name || "",
            itemSummary: items.map((it) => `${it.name} x${it.quantity}`).join(", "),
            items,
            finalTotal,
            couponCode: rawCode || "",
            read: false,
            createdAt: nowIso
          });
          const responsePayload = {
            orderRef: candidateOrderRef,
            items,
            subtotal,
            couponCode: rawCode || "",
            coupon: validatedCoupon,
            discountAmount,
            freeDelivery,
            finalTotal,
            reservationExpiresAt: rawCode ? reserveUntilIso : "",
            whatsappMessage: message,
            whatsappUrl,
            whatsappAppUrl,
            idempotentReplay: false
          };
          if (idempRef) {
            tx.set(idempRef, {
              uid: user.uid,
              orderRef: candidateOrderRef,
              couponCode: rawCode,
              itemsSignature,
              reservationExpiresAtMs: rawCode ? reserveUntilMs : nowMs + RESERVATION_TTL_MS,
              responseSnapshot: responsePayload,
              createdAt: nowIso
            });
          }
          return responsePayload;
        });
        return res.json({ success: true, ...result });
      } catch (err) {
        const status = err?.statusCode || 400;
        return res.status(status).json({ error: { message: err?.message || "WhatsApp checkout failed." } });
      }
    }
  );
  app.post(
    "/api/shop/checkout/release",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const rawCode = typeof req.body?.couponCode === "string" ? req.body.couponCode.trim().toUpperCase() : "";
        const orderRefId = sanitizeSafeId(req.body?.orderRef, 64);
        if (!rawCode && !orderRefId) {
          return res.status(400).json({ error: { message: "couponCode or orderRef is required." } });
        }
        const db = getDb();
        const now = getNow();
        const nowMs = now.getTime();
        const nowIso = now.toISOString();
        let targetCouponId = "";
        if (rawCode) {
          const snap = await db.collection("king_shop_coupons").where("code", "==", rawCode).limit(1).get();
          if (snap.docs.length > 0) targetCouponId = snap.docs[0].id;
        }
        let targetOrderId = orderRefId;
        if (!targetCouponId && targetOrderId) {
          const oSnap = await db.collection("king_shop_orders").doc(targetOrderId).get();
          if (oSnap.exists) {
            const oData = oSnap.data() || {};
            if (oData.uid !== user.uid) {
              return res.status(403).json({ error: { message: "Order belongs to another user." } });
            }
            if (typeof oData.couponId === "string" && oData.couponId) {
              targetCouponId = oData.couponId;
            }
          }
        }
        if (!targetCouponId && !targetOrderId) {
          return res.status(404).json({ error: { message: "Reservation not found." } });
        }
        const out = await db.runTransaction(async (tx) => {
          const couponRef = targetCouponId ? db.collection("king_shop_coupons").doc(targetCouponId) : null;
          const couponSnap = couponRef ? await tx.get(couponRef) : null;
          if (couponSnap && !couponSnap.exists) {
            throw Object.assign(new Error("Coupon not found."), { statusCode: 404 });
          }
          let releasedStatus = "active";
          let resolvedOrderId = targetOrderId;
          let shouldUpdateCoupon = false;
          if (couponSnap && couponSnap.exists) {
            const cData = couponSnap.data() || {};
            if (cData.uid !== user.uid) {
              throw Object.assign(new Error("You do not own this voucher reservation."), { statusCode: 403 });
            }
            if (!resolvedOrderId && typeof cData.reservedOrderRef === "string") {
              resolvedOrderId = cData.reservedOrderRef;
            }
            if (cData.status === "used") {
              throw Object.assign(new Error("Used coupons cannot be released."), { statusCode: 409 });
            }
            const cExpiresMs = Number(cData.expiresAtMs) || 0;
            releasedStatus = cExpiresMs > 0 && nowMs > cExpiresMs ? "expired" : "active";
            shouldUpdateCoupon = cData.status === "reserved";
          }
          const oRef = resolvedOrderId ? db.collection("king_shop_orders").doc(resolvedOrderId) : null;
          const oSnap = oRef ? await tx.get(oRef) : null;
          if (oSnap && oSnap.exists) {
            const oData = oSnap.data() || {};
            if (oData.uid !== user.uid) {
              throw Object.assign(new Error("Order belongs to another user."), { statusCode: 403 });
            }
          }
          if (shouldUpdateCoupon && couponRef) {
            tx.update(couponRef, {
              status: releasedStatus === "expired" ? "expired" : "active",
              reservedOrderRef: "",
              reservedAt: "",
              reservedUntil: "",
              reservedUntilMs: 0,
              updatedAt: nowIso
            });
          }
          if (oRef && oSnap && oSnap.exists && oSnap.data()?.status === "pending_whatsapp") {
            tx.update(oRef, { status: "cancelled", updatedAt: nowIso });
          }
          return { released: true, status: releasedStatus, orderRef: resolvedOrderId };
        });
        return res.json({ success: true, ...out });
      } catch (err) {
        const status = err?.statusCode || 400;
        return res.status(status).json({ error: { message: err?.message || "Failed to release reservation." } });
      }
    }
  );
  app.post(
    "/api/shop/checkout/cod",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const customerName = typeof req.body?.customerName === "string" ? req.body.customerName.trim() : "";
        const rawPhone = typeof req.body?.customerPhone === "string" ? req.body.customerPhone.trim() : "";
        const deliveryAddress = typeof req.body?.deliveryAddress === "string" ? req.body.deliveryAddress.trim() : "";
        const city = typeof req.body?.city === "string" ? req.body.city.trim().slice(0, 60) : "";
        const deliveryNotes = typeof req.body?.deliveryNotes === "string" ? req.body.deliveryNotes.trim().slice(0, 240) : "";
        const rawCode = typeof req.body?.couponCode === "string" ? req.body.couponCode.trim().toUpperCase() : "";
        const idempotencyKey = sanitizeSafeId(req.body?.idempotencyKey, 64);
        if (customerName.length < 2 || customerName.length > 80) {
          return res.status(400).json({ error: { message: "Please enter your full name (2-80 characters)." } });
        }
        const phoneDigits = rawPhone.replace(/[^0-9]/g, "");
        if (phoneDigits.length < 10 || phoneDigits.length > 15) {
          return res.status(400).json({ error: { message: "Please enter a valid phone number (e.g. 03XX-XXXXXXX)." } });
        }
        if (deliveryAddress.length < 5 || deliveryAddress.length > 300) {
          return res.status(400).json({ error: { message: "Please enter a complete delivery address (min 5 characters)." } });
        }
        if (rawCode && (rawCode.length > 64 || !/^[A-Z0-9_-]+$/.test(rawCode))) {
          return res.status(400).json({ error: { message: "Invalid coupon code format." } });
        }
        const db = getDb();
        const now = getNow();
        const nowMs = now.getTime();
        const nowIso = now.toISOString();
        const settings = await loadSettings(db);
        if (rawCode && !settings.rewardsEnabled) {
          return res.status(403).json({ error: { message: "Rewards program is currently paused." } });
        }
        const { items, subtotal } = await resolveTrustedCheckoutItems(db, req.body?.items);
        const itemsSignature = items.map(
          (i) => `${i.productId}:${i.variantId || ""}:${i.color || ""}:${i.ram || ""}:${i.storage || ""}:${i.condition || ""}:${i.tradeInSelected ? "1" : "0"}:${i.quantity}`
        ).sort().join("|");
        let preFoundCouponId = "";
        if (rawCode) {
          const snap = await db.collection("king_shop_coupons").where("code", "==", rawCode).limit(1).get();
          if (snap.docs.length === 0) {
            return res.status(404).json({ error: { message: "Coupon code not found." } });
          }
          preFoundCouponId = snap.docs[0].id;
        }
        const codHoldMs = 14 * 24 * 60 * 60 * 1e3;
        const holdUntilMs = nowMs + codHoldMs;
        const holdUntilIso = new Date(holdUntilMs).toISOString();
        const candidateOrderRef = `KS-${(0, import_node_crypto2.randomBytes)(4).toString("hex").toUpperCase()}`;
        const savedOrder = await db.runTransaction(async (tx) => {
          const idempRef = idempotencyKey ? db.collection("king_shop_idempotency").doc(`${user.uid}_cod_${idempotencyKey}`) : null;
          const couponRef = preFoundCouponId ? db.collection("king_shop_coupons").doc(preFoundCouponId) : null;
          const walletRef = db.collection("king_shop_wallets").doc(user.uid);
          const orderDocRef = db.collection("king_shop_orders").doc(candidateOrderRef);
          const productRefs = items.map((item) => db.collection("catalog_products").doc(item.productId));
          const [idempSnap, couponSnap, walletSnap, ...productSnaps] = await Promise.all([
            idempRef ? tx.get(idempRef) : Promise.resolve(null),
            couponRef ? tx.get(couponRef) : Promise.resolve(null),
            tx.get(walletRef),
            ...productRefs.map((pRef) => tx.get(pRef))
          ]);
          if (idempSnap && idempSnap.exists) {
            const cached = idempSnap.data() || {};
            if (cached.uid === user.uid && cached.itemsSignature === itemsSignature && cached.couponCode === rawCode && cached.orderSnapshot) {
              return {
                order: cached.orderSnapshot,
                idempotentReplay: true
              };
            }
          }
          const stockUpdates = /* @__PURE__ */ new Map();
          for (let i = 0; i < items.length; i++) {
            const item = items[i];
            const pSnap = productSnaps[i];
            if (!pSnap || !pSnap.exists) {
              throw Object.assign(new Error(`Product "${item.name}" is no longer available.`), { statusCode: 404 });
            }
            const pData = pSnap.data() || {};
            if (pData.isActive === false) {
              throw Object.assign(new Error(`Product "${item.name}" is currently unavailable.`), { statusCode: 400 });
            }
            const existingUpdate = stockUpdates.get(item.productId);
            const rawVariants = existingUpdate?.nextVariants || (Array.isArray(pData.variants) ? [...pData.variants] : []);
            if (rawVariants.length > 0) {
              const resMatch = findVariantForProduct(rawVariants, {
                variantId: item.variantId,
                color: item.color,
                ram: item.ram,
                storage: item.storage
              });
              const matchedIdx = resMatch.variant ? rawVariants.findIndex((v2) => v2 === resMatch.variant || v2?.id && v2.id === resMatch.variant.id) : -1;
              if (matchedIdx < 0) {
                throw Object.assign(
                  new Error(`Selected variant for "${item.name}" is no longer available.`),
                  { statusCode: 409 }
                );
              }
              const v = rawVariants[matchedIdx];
              if (v.isActive === false) {
                throw Object.assign(
                  new Error(`Variant "${[v.color, v.ram, v.storage].filter(Boolean).join("/")}" is unavailable.`),
                  { statusCode: 400 }
                );
              }
              const vStock = Math.max(0, Math.floor(Number(v.stock) || 0));
              if (vStock < item.quantity) {
                throw Object.assign(
                  new Error(
                    `Insufficient stock for variant "${[v.color, v.ram, v.storage].filter(Boolean).join("/")}" (${vStock} left).`
                  ),
                  { statusCode: 409 }
                );
              }
              const nextVariants = [...rawVariants];
              nextVariants[matchedIdx] = { ...v, stock: vStock - item.quantity };
              const nextTotalStock = nextVariants.reduce(
                (sum, entry) => sum + Math.max(0, Math.floor(Number(entry?.stock) || 0)),
                0
              );
              stockUpdates.set(item.productId, {
                ref: existingUpdate?.ref || productRefs[i],
                nextStock: nextTotalStock,
                nextVariants
              });
            } else {
              const currentStock = existingUpdate ? existingUpdate.nextStock : Math.max(0, Math.floor(Number(pData.stock) || 0));
              if (currentStock < item.quantity) {
                throw Object.assign(
                  new Error(`Insufficient stock for "${item.name}" (${currentStock} left).`),
                  { statusCode: 409 }
                );
              }
              stockUpdates.set(item.productId, {
                ref: existingUpdate?.ref || productRefs[i],
                nextStock: currentStock - item.quantity
              });
            }
          }
          let discountAmount = 0;
          let freeDelivery = false;
          let validatedCoupon = null;
          if (couponRef && couponSnap) {
            if (!couponSnap.exists) {
              throw Object.assign(new Error("Coupon code not found."), { statusCode: 404 });
            }
            const evaluated = evaluateCouponAgainstItems(
              couponSnap.data(),
              couponSnap.id,
              user.uid,
              items,
              subtotal,
              nowMs,
              settings,
              walletSnap.exists ? walletSnap.data() : null
            );
            discountAmount = evaluated.discountAmount;
            freeDelivery = evaluated.freeDelivery;
            validatedCoupon = {
              ...evaluated.coupon,
              status: "reserved",
              reservedOrderRef: candidateOrderRef,
              reservedUntil: holdUntilIso
            };
          }
          const finalTotal = Math.max(0, subtotal - discountAmount);
          const orderPayload = {
            orderRef: candidateOrderRef,
            uid: user.uid,
            items,
            subtotal,
            couponId: couponRef ? couponRef.id : "",
            couponCode: rawCode || "",
            discountAmount,
            freeDelivery,
            finalTotal,
            paymentMethod: "cod",
            customerName,
            customerPhone: rawPhone,
            deliveryAddress,
            city,
            deliveryNotes,
            status: "pending_cod",
            paymentStatus: "unpaid",
            verificationMethod: "cod_pending_delivery",
            stockReserved: true,
            stockRestored: false,
            vipCounted: false,
            vipCountedAmount: 0,
            refundedAmount: 0,
            reservationExpiresAt: rawCode ? holdUntilIso : "",
            reservationExpiresAtMs: rawCode ? holdUntilMs : 0,
            auditLog: [
              {
                action: "cod_order_placed",
                actorUid: user.uid,
                at: nowIso,
                note: "Customer submitted Cash on Delivery order in KING SHOP."
              }
            ],
            createdAt: nowIso,
            updatedAt: nowIso
          };
          for (const upd of stockUpdates.values()) {
            tx.update(upd.ref, {
              stock: upd.nextStock,
              ...upd.nextVariants ? { variants: upd.nextVariants } : {},
              updatedAt: nowIso
            });
          }
          if (couponRef && validatedCoupon) {
            tx.update(couponRef, {
              status: "reserved",
              reservedOrderRef: candidateOrderRef,
              reservedAt: nowIso,
              reservedUntil: holdUntilIso,
              reservedUntilMs: holdUntilMs,
              reservedAmount: subtotal,
              reservedDiscount: discountAmount,
              updatedAt: nowIso
            });
          }
          tx.set(orderDocRef, orderPayload);
          const adminNotifRef = db.collection("king_shop_admin_notifications").doc(candidateOrderRef);
          tx.set(adminNotifRef, {
            id: candidateOrderRef,
            orderRef: candidateOrderRef,
            type: "cod_order",
            uid: user.uid,
            customerName,
            customerPhone: rawPhone,
            deliveryAddress: city ? `${deliveryAddress}, ${city}` : deliveryAddress,
            itemSummary: items.map((it) => `${it.name} x${it.quantity}`).join(", "),
            items,
            finalTotal,
            couponCode: rawCode || "",
            read: false,
            createdAt: nowIso
          });
          if (idempRef) {
            tx.set(idempRef, {
              uid: user.uid,
              orderRef: candidateOrderRef,
              couponCode: rawCode,
              itemsSignature,
              orderSnapshot: orderPayload,
              createdAt: nowIso
            });
          }
          return {
            order: orderPayload,
            idempotentReplay: false
          };
        });
        try {
          await db.collection("king_shop_customer_profiles").doc(user.uid).set(
            {
              uid: user.uid,
              fullName: customerName,
              phone: rawPhone,
              city,
              address: deliveryAddress,
              deliveryNotes,
              updatedAt: nowIso
            },
            { merge: true }
          );
        } catch {
        }
        let whatsappCloudNotified = false;
        if (!savedOrder.idempotentReplay) {
          try {
            const waRes = await sendWhatsAppCloudOrderNotification({
              orderRef: savedOrder.order.orderRef,
              customerName,
              customerPhone: rawPhone,
              deliveryAddress: city ? `${deliveryAddress}, ${city}` : deliveryAddress,
              items: savedOrder.order.items.map((it) => ({
                name: it.name,
                quantity: it.quantity,
                price: it.unitPrice
              })),
              subtotal: savedOrder.order.subtotal,
              discountAmount: savedOrder.order.discountAmount,
              finalTotal: savedOrder.order.finalTotal,
              paymentMethod: savedOrder.order.couponCode ? `Cash on Delivery (Voucher ${savedOrder.order.couponCode})` : "Cash on Delivery (COD)"
            });
            whatsappCloudNotified = waRes.sent;
          } catch {
            whatsappCloudNotified = false;
          }
        }
        return res.json({
          success: true,
          order: savedOrder.order,
          idempotentReplay: savedOrder.idempotentReplay,
          whatsappCloudNotified
        });
      } catch (err) {
        const status = err?.statusCode || 400;
        return res.status(status).json({ error: { message: err?.message || "COD checkout failed." } });
      }
    }
  );
  app.get(
    "/api/shop/orders",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    async (req, res) => {
      try {
        const user = req.user;
        const db = getDb();
        const snap = await db.collection("king_shop_orders").where("uid", "==", user.uid).limit(50).get();
        const orders = snap.docs.map((d) => {
          const o = d.data() || {};
          return {
            id: d.id,
            orderRef: o.orderRef || d.id,
            items: Array.isArray(o.items) ? o.items : [],
            subtotal: Number(o.subtotal) || 0,
            discountAmount: Number(o.discountAmount) || 0,
            freeDelivery: Boolean(o.freeDelivery),
            finalTotal: Number(o.finalTotal) || 0,
            couponCode: typeof o.couponCode === "string" ? o.couponCode : "",
            paymentMethod: o.paymentMethod === "cod" ? "cod" : "whatsapp",
            status: String(o.status || "pending_whatsapp"),
            paymentStatus: String(o.paymentStatus || "unpaid"),
            customerName: typeof o.customerName === "string" ? o.customerName : "",
            customerPhone: typeof o.customerPhone === "string" ? o.customerPhone : "",
            deliveryAddress: typeof o.deliveryAddress === "string" ? o.deliveryAddress : "",
            city: typeof o.city === "string" ? o.city : "",
            deliveryNotes: typeof o.deliveryNotes === "string" ? o.deliveryNotes : "",
            refundedAmount: Number(o.refundedAmount) || 0,
            createdAt: typeof o.createdAt === "string" ? o.createdAt : "",
            updatedAt: typeof o.updatedAt === "string" ? o.updatedAt : ""
          };
        }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return res.json({ orders });
      } catch (err) {
        return res.status(500).json({ error: { message: "Failed to load orders." } });
      }
    }
  );
  app.post(
    "/api/shop/orders/:orderRef/cancel",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const orderRef = sanitizeSafeId(req.params.orderRef, 64);
        if (!orderRef) {
          return res.status(400).json({ error: { message: "Valid orderRef is required." } });
        }
        const db = getDb();
        const now = getNow();
        const nowMs = now.getTime();
        const nowIso = now.toISOString();
        const orderDocRef = db.collection("king_shop_orders").doc(orderRef);
        const out = await db.runTransaction(async (tx) => {
          const orderSnap = await tx.get(orderDocRef);
          if (!orderSnap.exists) {
            throw Object.assign(new Error("Order not found."), { statusCode: 404 });
          }
          const oData = orderSnap.data() || {};
          if (oData.uid !== user.uid) {
            throw Object.assign(new Error("Order belongs to another account."), { statusCode: 403 });
          }
          const currentStatus = String(oData.status || "pending_whatsapp");
          if (currentStatus !== "pending_cod" && currentStatus !== "pending_whatsapp") {
            throw Object.assign(
              new Error(`Only pending orders can be cancelled (current status: ${currentStatus}).`),
              { statusCode: 409 }
            );
          }
          const couponId = typeof oData.couponId === "string" ? oData.couponId : "";
          const couponRef = couponId ? db.collection("king_shop_coupons").doc(couponId) : null;
          const items = Array.isArray(oData.items) ? oData.items : [];
          const shouldRestoreStock = oData.stockReserved === true && oData.stockRestored !== true;
          const productRefs = shouldRestoreStock ? items.map((it) => sanitizeSafeId(it?.productId, 128)).filter(Boolean).map((pid) => db.collection("catalog_products").doc(pid)) : [];
          const [couponSnap, ...productSnaps] = await Promise.all([
            couponRef ? tx.get(couponRef) : Promise.resolve(null),
            ...productRefs.map((pRef) => tx.get(pRef))
          ]);
          if (shouldRestoreStock) {
            const restoreUpdates = /* @__PURE__ */ new Map();
            for (let i = 0; i < productRefs.length; i++) {
              const pSnap = productSnaps[i];
              if (!pSnap || !pSnap.exists) continue;
              const pData = pSnap.data() || {};
              const it = items[i];
              const productId = sanitizeSafeId(it?.productId, 128);
              const qty = Math.max(0, Math.floor(Number(it?.quantity) || 0));
              if (!productId || qty <= 0) continue;
              const existing = restoreUpdates.get(productId);
              const rawVariants = existing?.nextVariants || (Array.isArray(pData.variants) && pData.variants.length > 0 ? [...pData.variants] : void 0);
              if (rawVariants && rawVariants.length > 0) {
                const resMatch = findVariantForProduct(rawVariants, {
                  variantId: typeof it?.variantId === "string" ? it.variantId : void 0,
                  color: typeof it?.color === "string" ? it.color : typeof it?.mobileSpecs?.color === "string" ? it.mobileSpecs.color : void 0,
                  ram: typeof it?.ram === "string" ? it.ram : void 0,
                  storage: typeof it?.storage === "string" ? it.storage : void 0
                });
                const matchedIdx = resMatch.variant ? rawVariants.findIndex((v) => v === resMatch.variant || v?.id && v.id === resMatch.variant.id) : -1;
                if (matchedIdx >= 0) {
                  const nextVariants = [...rawVariants];
                  const v = nextVariants[matchedIdx];
                  nextVariants[matchedIdx] = { ...v, stock: Math.max(0, Math.floor(Number(v.stock) || 0)) + qty };
                  const nextTotalStock = nextVariants.reduce(
                    (sum, entry) => sum + Math.max(0, Math.floor(Number(entry?.stock) || 0)),
                    0
                  );
                  restoreUpdates.set(productId, {
                    ref: existing?.ref || productRefs[i],
                    nextStock: nextTotalStock,
                    nextVariants
                  });
                  continue;
                }
              }
              const curStock = existing ? existing.nextStock : Math.max(0, Math.floor(Number(pData.stock) || 0));
              restoreUpdates.set(productId, {
                ref: existing?.ref || productRefs[i],
                nextStock: curStock + qty,
                ...rawVariants ? { nextVariants: rawVariants } : {}
              });
            }
            for (const upd of restoreUpdates.values()) {
              tx.update(upd.ref, {
                stock: upd.nextStock,
                ...upd.nextVariants ? { variants: upd.nextVariants } : {},
                updatedAt: nowIso
              });
            }
          }
          if (couponRef && couponSnap && couponSnap.exists && couponSnap.data()?.status === "reserved" && couponSnap.data()?.reservedOrderRef === orderRef) {
            const cData = couponSnap.data() || {};
            const expMs = Number(cData.expiresAtMs) || 0;
            tx.update(couponRef, {
              status: expMs > 0 && nowMs > expMs ? "expired" : "active",
              reservedOrderRef: "",
              reservedAt: "",
              reservedUntil: "",
              reservedUntilMs: 0,
              updatedAt: nowIso
            });
          }
          const prevLog = Array.isArray(oData.auditLog) ? oData.auditLog : [];
          tx.update(orderDocRef, {
            status: "cancelled",
            stockRestored: shouldRestoreStock ? true : Boolean(oData.stockRestored),
            cancelledBy: user.email || user.uid,
            cancelledAt: nowIso,
            cancelReason: "Cancelled by customer",
            auditLog: [
              ...prevLog.slice(-19),
              {
                action: "customer_cancel",
                actorUid: user.uid,
                at: nowIso,
                note: "Customer cancelled pending order."
              }
            ],
            updatedAt: nowIso
          });
          return { orderRef, status: "cancelled" };
        });
        return res.json({ success: true, ...out });
      } catch (err) {
        const status = err?.statusCode || 400;
        return res.status(status).json({ error: { message: err?.message || "Failed to cancel order." } });
      }
    }
  );
  app.get(
    "/api/shop/profile",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    async (req, res) => {
      try {
        const user = req.user;
        const db = getDb();
        const snap = await db.collection("king_shop_customer_profiles").doc(user.uid).get();
        if (!snap.exists) {
          return res.json({
            profile: {
              fullName: user.name || "",
              phone: "",
              city: "",
              address: "",
              deliveryNotes: ""
            }
          });
        }
        const d = snap.data() || {};
        return res.json({
          profile: {
            fullName: typeof d.fullName === "string" ? d.fullName : user.name || "",
            phone: typeof d.phone === "string" ? d.phone : "",
            city: typeof d.city === "string" ? d.city : "",
            address: typeof d.address === "string" ? d.address : "",
            deliveryNotes: typeof d.deliveryNotes === "string" ? d.deliveryNotes : "",
            updatedAt: typeof d.updatedAt === "string" ? d.updatedAt : ""
          }
        });
      } catch {
        return res.status(500).json({ error: { message: "Failed to load customer profile." } });
      }
    }
  );
  app.post(
    "/api/shop/profile",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    mutationRateLimiter,
    jsonParser,
    async (req, res) => {
      try {
        const user = req.user;
        const fullName = typeof req.body?.fullName === "string" ? req.body.fullName.trim().slice(0, 80) : "";
        const phone = typeof req.body?.phone === "string" ? req.body.phone.trim().slice(0, 24) : "";
        const city = typeof req.body?.city === "string" ? req.body.city.trim().slice(0, 60) : "";
        const address = typeof req.body?.address === "string" ? req.body.address.trim().slice(0, 300) : "";
        const deliveryNotes = typeof req.body?.deliveryNotes === "string" ? req.body.deliveryNotes.trim().slice(0, 240) : "";
        const nowIso = getNow().toISOString();
        const db = getDb();
        const payload = {
          uid: user.uid,
          fullName,
          phone,
          city,
          address,
          deliveryNotes,
          updatedAt: nowIso
        };
        await db.collection("king_shop_customer_profiles").doc(user.uid).set(payload, { merge: true });
        return res.json({ success: true, profile: payload });
      } catch (err) {
        return res.status(400).json({ error: { message: err?.message || "Failed to save customer profile." } });
      }
    }
  );
  app.get(
    "/api/shop/admin/overview",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    async (_req, res) => {
      try {
        const db = getDb();
        const settings = await loadSettings(db);
        let transactions = [];
        let coupons = [];
        let orders = [];
        let vipProfilesRaw = [];
        let auditLogs = [];
        let adminNotifications = [];
        try {
          const [txSnap, couponSnap, orderSnap, vipSnap, auditSnap, notifSnap] = await Promise.all([
            db.collection("king_shop_transactions").orderBy("createdAt", "desc").limit(50).get(),
            db.collection("king_shop_coupons").orderBy("createdAt", "desc").limit(50).get(),
            db.collection("king_shop_orders").orderBy("createdAt", "desc").limit(50).get(),
            db.collection("king_shop_vip_profiles").limit(50).get(),
            db.collection("king_shop_admin_audit").orderBy("createdAt", "desc").limit(30).get(),
            db.collection("king_shop_admin_notifications").orderBy("createdAt", "desc").limit(30).get()
          ]);
          transactions = txSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
          coupons = couponSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
          orders = orderSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
          vipProfilesRaw = vipSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
          auditLogs = auditSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
          adminNotifications = notifSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        } catch {
          const [txSnap, couponSnap, orderSnap, vipSnap, auditSnap, notifSnap] = await Promise.all([
            db.collection("king_shop_transactions").limit(50).get(),
            db.collection("king_shop_coupons").limit(50).get(),
            db.collection("king_shop_orders").limit(50).get(),
            db.collection("king_shop_vip_profiles").limit(50).get(),
            db.collection("king_shop_admin_audit").limit(30).get(),
            db.collection("king_shop_admin_notifications").limit(30).get()
          ]);
          transactions = txSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
          coupons = couponSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
          orders = orderSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
          vipProfilesRaw = vipSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
          auditLogs = auditSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
          adminNotifications = notifSnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
        }
        const nowMs = getNow().getTime();
        const sanitizedOrders = orders.map((o) => ({
          id: o.id,
          orderRef: o.orderRef || o.id,
          uidPrefix: typeof o.uid === "string" ? o.uid.slice(0, 8) : "",
          paymentMethod: o.paymentMethod || "whatsapp",
          customerName: typeof o.customerName === "string" ? o.customerName : "",
          customerPhone: typeof o.customerPhone === "string" ? o.customerPhone : "",
          deliveryAddress: typeof o.deliveryAddress === "string" ? o.deliveryAddress : "",
          city: typeof o.city === "string" ? o.city : "",
          deliveryNotes: typeof o.deliveryNotes === "string" ? o.deliveryNotes : "",
          couponCode: o.couponCode || "",
          subtotal: Number(o.subtotal) || 0,
          discountAmount: Number(o.discountAmount) || 0,
          freeDelivery: Boolean(o.freeDelivery),
          finalTotal: Number(o.finalTotal) || 0,
          refundedAmount: Number(o.refundedAmount) || 0,
          paymentStatus: o.paymentStatus || (o.status === "confirmed" ? "paid" : o.status === "refunded" ? "refunded" : "unpaid"),
          verificationMethod: o.verificationMethod || (o.status === "confirmed" ? "manual_admin" : "unverified_whatsapp_pending"),
          verifiedBy: o.verifiedBy || "",
          verifiedAt: o.verifiedAt || "",
          verifiedNote: o.verifiedNote || "",
          vipCounted: Boolean(o.vipCounted),
          status: o.status === "pending_whatsapp" && Number(o.reservationExpiresAtMs) > 0 && nowMs >= Number(o.reservationExpiresAtMs) ? "reservation_expired" : o.status || "pending_whatsapp",
          items: Array.isArray(o.items) ? o.items : [],
          itemSummary: Array.isArray(o.items) ? o.items.map((it) => `${it.name || "Item"} x${it.quantity || 1}`).join(", ") : "",
          reservationExpiresAt: o.reservationExpiresAt || "",
          createdAt: o.createdAt || ""
        }));
        const vipProfiles = vipProfilesRaw.map((vp) => {
          const eff = resolveEffectiveVipProfile(vp, settings);
          return {
            uid: vp.id,
            uidPrefix: String(vp.id || "").slice(0, 8),
            tier: eff.tier,
            tierLabel: eff.tierLabel,
            verifiedSpendTotal: eff.verifiedSpendTotal,
            verifiedOrderCount: eff.verifiedOrderCount,
            manualOverrideTier: eff.manualOverrideTier,
            manualOverrideReason: eff.manualOverrideReason,
            updatedAt: vp.updatedAt || ""
          };
        });
        return res.json({
          settings,
          transactions,
          coupons: coupons.map((c) => normalizeCouponView(c, nowMs, settings)),
          orders: sanitizedOrders,
          vipProfiles,
          auditLogs,
          adminNotifications
        });
      } catch (err) {
        return res.status(500).json({ error: { message: "Failed to load KING Shop admin overview." } });
      }
    }
  );
  app.post(
    "/api/shop/admin/notifications/read",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    jsonParser,
    async (req, res) => {
      try {
        const db = getDb();
        const nowIso = getNow().toISOString();
        const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : typeof req.body?.id === "string" ? [req.body.id] : [];
        const cleanIds = rawIds.map((id) => sanitizeSafeId(id, 128)).filter(Boolean);
        if (cleanIds.length > 0) {
          await Promise.all(
            cleanIds.map(
              (id) => db.collection("king_shop_admin_notifications").doc(id).set({ read: true, readAt: nowIso }, { merge: true })
            )
          );
          return res.json({ success: true, markedCount: cleanIds.length });
        }
        const unreadSnap = await db.collection("king_shop_admin_notifications").where("read", "==", false).limit(50).get();
        await Promise.all(
          unreadSnap.docs.map(
            (d) => db.collection("king_shop_admin_notifications").doc(d.id).set({ read: true, readAt: nowIso }, { merge: true })
          )
        );
        return res.json({ success: true, markedCount: unreadSnap.docs.length });
      } catch (err) {
        return res.status(500).json({ error: { message: err?.message || "Failed to mark notifications read." } });
      }
    }
  );
  app.post(
    "/api/shop/admin/settings",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    jsonParser,
    async (req, res) => {
      try {
        const db = getDb();
        const current = await loadSettings(db);
        const incomingBody = req.body && typeof req.body === "object" ? req.body : {};
        if (incomingBody.streakConfig && incomingBody.streakConfig.schedule !== void 0) {
          const sched = incomingBody.streakConfig.schedule;
          const validSchedule = Array.isArray(sched) && sched.length === 7 && sched.every((val) => typeof val === "number" && Number.isFinite(val) && val >= 1);
          if (!validSchedule) {
            return res.status(400).json({
              error: { message: "7-day streak schedule must contain exactly 7 positive numbers." }
            });
          }
        }
        const incomingMissions = incomingBody.missions && typeof incomingBody.missions === "object" ? incomingBody.missions : {};
        const mergedMissions = { ...current.missions };
        for (const key of Object.keys(incomingMissions)) {
          const entry = incomingMissions[key];
          if (entry && typeof entry === "object") {
            mergedMissions[key] = { ...current.missions[key] || {}, ...entry };
          }
        }
        const incomingAchievements = incomingBody.achievements && typeof incomingBody.achievements === "object" ? incomingBody.achievements : {};
        const mergedAchievements = { ...current.achievements };
        for (const key of Object.keys(incomingAchievements)) {
          const entry = incomingAchievements[key];
          if (entry && typeof entry === "object") {
            mergedAchievements[key] = { ...current.achievements[key] || {}, ...entry };
          }
        }
        const incomingVipTiers = incomingBody.vipConfig?.tiers && typeof incomingBody.vipConfig.tiers === "object" ? incomingBody.vipConfig.tiers : {};
        const mergedVipTiers = { ...current.vipConfig.tiers };
        for (const tierKey of Object.keys(mergedVipTiers)) {
          if (incomingVipTiers[tierKey] && typeof incomingVipTiers[tierKey] === "object") {
            mergedVipTiers[tierKey] = { ...mergedVipTiers[tierKey], ...incomingVipTiers[tierKey] };
          }
        }
        const incomingRewards = incomingBody.rewardsCatalog && typeof incomingBody.rewardsCatalog === "object" ? incomingBody.rewardsCatalog : {};
        const mergedRewardsCatalog = { ...current.rewardsCatalog };
        for (const key of Object.keys(incomingRewards)) {
          const entry = incomingRewards[key];
          if (entry && typeof entry === "object") {
            mergedRewardsCatalog[key] = { ...current.rewardsCatalog[key] || {}, ...entry };
          }
        }
        const incomingScratch = incomingBody.games?.scratch;
        const scratchInput = { ...current.games.scratch, ...incomingScratch || {} };
        const scratchBoundsChanged = incomingScratch && (scratchInput.minCoins !== current.games.scratch.minCoins || scratchInput.maxCoins !== current.games.scratch.maxCoins);
        const sentSameScratchSegments = !incomingScratch?.winSegments || JSON.stringify(incomingScratch.winSegments) === JSON.stringify(current.games.scratch.winSegments);
        if (scratchBoundsChanged && sentSameScratchSegments) {
          delete scratchInput.winSegments;
        }
        const merged = mergeSettings({
          ...current,
          ...incomingBody,
          streakConfig: {
            ...current.streakConfig,
            ...incomingBody.streakConfig || {}
          },
          economyConfig: {
            ...current.economyConfig,
            ...incomingBody.economyConfig || {},
            sourceDailyCaps: {
              ...current.economyConfig.sourceDailyCaps,
              ...incomingBody.economyConfig?.sourceDailyCaps || {}
            }
          },
          vipConfig: {
            ...current.vipConfig,
            ...incomingBody.vipConfig || {},
            tiers: mergedVipTiers
          },
          achievements: mergedAchievements,
          missions: mergedMissions,
          games: {
            spin: { ...current.games.spin, ...incomingBody.games?.spin || {} },
            quiz: { ...current.games.quiz, ...incomingBody.games?.quiz || {} },
            puzzle: { ...current.games.puzzle, ...incomingBody.games?.puzzle || {} },
            scratch: scratchInput,
            memory: { ...current.games.memory, ...incomingBody.games?.memory || {} }
          },
          rewardsCatalog: mergedRewardsCatalog
        });
        const tierOrder = ["bronze", "silver", "gold", "platinum", "diamond"];
        for (let i = 1; i < tierOrder.length; i++) {
          const prevTier = merged.vipConfig.tiers[tierOrder[i - 1]];
          const currTier = merged.vipConfig.tiers[tierOrder[i]];
          if (currTier.minSpend < prevTier.minSpend) {
            return res.status(400).json({
              error: {
                message: `VIP tier minimum spend must be ascending (${prevTier.label} <= ${currTier.label}).`
              }
            });
          }
        }
        merged.updatedAt = getNow().toISOString();
        await db.collection("king_shop_settings").doc("config").set(merged, { merge: false });
        return res.json({ success: true, settings: merged });
      } catch (err) {
        return res.status(400).json({ error: { message: err?.message || "Failed to update reward settings." } });
      }
    }
  );
  app.patch(
    "/api/shop/admin/coupons/:couponId",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    jsonParser,
    async (req, res) => {
      try {
        const couponId = sanitizeSafeId(req.params.couponId, 128);
        const status = req.body?.status;
        const explicitOrderRef = sanitizeSafeId(req.body?.orderRef, 64);
        if (!couponId || !["active", "used", "revoked"].includes(status)) {
          return res.status(400).json({ error: { message: "Valid couponId and status (active|used|revoked) required." } });
        }
        const adminUser = req.user;
        const db = getDb();
        const now = getNow();
        const nowIso = now.toISOString();
        const settings = await loadSettings(db);
        const couponRef = db.collection("king_shop_coupons").doc(couponId);
        const out = await db.runTransaction(async (tx) => {
          const snap = await tx.get(couponRef);
          if (!snap.exists) {
            throw Object.assign(new Error("Coupon not found."), { statusCode: 404 });
          }
          const data = snap.data() || {};
          const currentStatus = String(data.status || "active");
          const expiresAtMs = Number(data.expiresAtMs) || 0;
          const isExpired = expiresAtMs > 0 && now.getTime() > expiresAtMs;
          if (currentStatus === "used") {
            throw Object.assign(new Error("Used coupons cannot be modified or reactivated."), { statusCode: 409 });
          }
          if (status === "active" && isExpired) {
            throw Object.assign(new Error("Expired coupons cannot be reactivated."), { statusCode: 400 });
          }
          const uid = typeof data.uid === "string" ? data.uid : "";
          const rewardId = typeof data.rewardId === "string" ? data.rewardId : "";
          const linkedOrderId = explicitOrderRef || (typeof data.reservedOrderRef === "string" ? data.reservedOrderRef : "");
          const lockRef = uid && rewardId ? db.collection("king_shop_coupon_locks").doc(`${uid}_${rewardId}`) : null;
          const orderDocRef = linkedOrderId ? db.collection("king_shop_orders").doc(linkedOrderId) : null;
          const vipRef = uid ? db.collection("king_shop_vip_profiles").doc(uid) : null;
          const vipEventRef = linkedOrderId && status === "used" ? db.collection("king_shop_vip_events").doc(`${linkedOrderId}_confirm_paid`) : null;
          const [lockSnap, orderSnap, vipSnap, vipEventSnap] = await Promise.all([
            lockRef ? tx.get(lockRef) : Promise.resolve(null),
            orderDocRef ? tx.get(orderDocRef) : Promise.resolve(null),
            vipRef ? tx.get(vipRef) : Promise.resolve(null),
            vipEventRef ? tx.get(vipEventRef) : Promise.resolve(null)
          ]);
          const patchPayload = {
            status,
            reservedOrderRef: "",
            reservedAt: "",
            reservedUntil: "",
            reservedUntilMs: 0,
            updatedAt: nowIso
          };
          if (status === "used") {
            patchPayload.usedAt = nowIso;
            patchPayload.usesCount = Math.max(1, (Number(data.usesCount) || 0) + 1);
            if (linkedOrderId) {
              patchPayload.usedOrderRef = linkedOrderId;
            }
          } else if (status === "revoked") {
            patchPayload.revokedAt = nowIso;
          }
          tx.update(couponRef, patchPayload);
          if (lockRef && lockSnap?.exists && lockSnap.data()?.activeCouponId === couponId && (status === "used" || status === "revoked")) {
            tx.delete(lockRef);
          }
          if (orderDocRef && orderSnap?.exists) {
            const oData = orderSnap.data() || {};
            if (oData.status !== "refunded" && oData.status !== "cancelled") {
              const prevLog = Array.isArray(oData.auditLog) ? oData.auditLog : [];
              const finalTotal = Math.max(0, Math.round(Number(oData.finalTotal) || 0));
              let nextVipCounted = Boolean(oData.vipCounted);
              let nextVipAmount = Math.max(0, Math.round(Number(oData.vipCountedAmount) || 0));
              if (status === "used" && !nextVipCounted && !vipEventSnap?.exists && uid && vipRef) {
                const rawVip = vipSnap?.exists ? vipSnap.data() || {} : {};
                const prevSpend = Math.max(0, Math.round(Number(rawVip.verifiedSpendTotal) || 0));
                const prevOrders = Math.max(0, Math.round(Number(rawVip.verifiedOrderCount) || 0));
                const prevRefs = Array.isArray(rawVip.countedOrderRefs) ? rawVip.countedOrderRefs.map(String) : [];
                const nextSpend = prevSpend + finalTotal;
                const effAfter = resolveEffectiveVipProfile(
                  { ...rawVip, verifiedSpendTotal: nextSpend, verifiedOrderCount: prevOrders + 1 },
                  settings
                );
                tx.set(
                  vipRef,
                  {
                    uid,
                    verifiedSpendTotal: nextSpend,
                    verifiedOrderCount: prevOrders + 1,
                    tier: effAfter.tier,
                    lifetimePeakTier: effAfter.lifetimePeakTier,
                    vipScore: effAfter.vipScore,
                    countedOrderRefs: [...prevRefs.slice(-99), linkedOrderId],
                    updatedAt: nowIso
                  },
                  { merge: true }
                );
                if (vipEventRef) {
                  tx.set(vipEventRef, {
                    uid,
                    orderRef: linkedOrderId,
                    action: "confirm_paid",
                    amountDelta: finalTotal,
                    actorUid: adminUser.uid,
                    createdAt: nowIso
                  });
                }
                nextVipCounted = true;
                nextVipAmount = finalTotal;
              }
              tx.update(orderDocRef, {
                status: status === "used" ? "confirmed" : "cancelled",
                paymentStatus: status === "used" ? "paid" : "unpaid",
                verificationMethod: status === "used" ? "manual_admin" : "unverified_whatsapp_pending",
                verifiedBy: status === "used" ? adminUser.email || adminUser.uid : "",
                verifiedAt: status === "used" ? nowIso : "",
                vipCounted: nextVipCounted,
                vipCountedAmount: nextVipAmount,
                auditLog: [
                  ...prevLog.slice(-19),
                  {
                    action: status === "used" ? "manual_admin_coupon_confirm" : "manual_admin_coupon_cancel",
                    actorUid: adminUser.uid,
                    actorEmail: adminUser.email || "",
                    at: nowIso
                  }
                ],
                updatedAt: nowIso
              });
            }
          }
          const auditRef = db.collection("king_shop_admin_audit").doc();
          tx.set(auditRef, {
            id: auditRef.id,
            action: `coupon_${status}`,
            targetType: "coupon",
            targetId: couponId,
            orderRef: linkedOrderId || "",
            actorUid: adminUser.uid,
            actorEmail: adminUser.email || "",
            createdAt: nowIso
          });
          return { couponId, status, orderRef: linkedOrderId || "" };
        });
        return res.json({ success: true, ...out });
      } catch (err) {
        const status = err?.statusCode === 404 ? 404 : err?.statusCode === 409 ? 409 : 400;
        return res.status(status).json({ error: { message: err?.message || "Failed to update coupon." } });
      }
    }
  );
  app.post(
    "/api/shop/admin/orders/:orderRef/verify",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    jsonParser,
    async (req, res) => {
      try {
        const adminUser = req.user;
        const orderRef = sanitizeSafeId(req.params.orderRef, 64);
        const action = req.body?.action;
        const note = typeof req.body?.note === "string" ? req.body.note.trim().slice(0, 240) : "";
        const rawRefundAmount = req.body?.refundAmount;
        if (!orderRef || !["confirm_paid", "cancel", "refund"].includes(action)) {
          return res.status(400).json({
            error: { message: "Valid orderRef and action (confirm_paid|cancel|refund) required." }
          });
        }
        const db = getDb();
        const now = getNow();
        const nowIso = now.toISOString();
        const settings = await loadSettings(db);
        const orderDocRef = db.collection("king_shop_orders").doc(orderRef);
        const out = await db.runTransaction(async (tx) => {
          const orderSnap = await tx.get(orderDocRef);
          if (!orderSnap.exists) {
            throw Object.assign(new Error("Order not found."), { statusCode: 404 });
          }
          const oData = orderSnap.data() || {};
          const currentStatus = String(oData.status || "pending_whatsapp");
          const couponId = typeof oData.couponId === "string" ? oData.couponId : "";
          const uid = typeof oData.uid === "string" ? oData.uid : "";
          const couponRef = couponId ? db.collection("king_shop_coupons").doc(couponId) : null;
          const lockLookupRewardId = typeof oData.rewardId === "string" ? oData.rewardId : "";
          const vipRef = uid ? db.collection("king_shop_vip_profiles").doc(uid) : null;
          const vipEventRef = db.collection("king_shop_vip_events").doc(`${orderRef}_${action}`);
          const [couponSnap, vipSnap, vipEventSnap] = await Promise.all([
            couponRef ? tx.get(couponRef) : Promise.resolve(null),
            vipRef ? tx.get(vipRef) : Promise.resolve(null),
            tx.get(vipEventRef)
          ]);
          const couponData = couponSnap?.exists ? couponSnap.data() || {} : null;
          const effectiveRewardId = lockLookupRewardId || (typeof couponData?.rewardId === "string" ? couponData.rewardId : "");
          const lockRef = uid && effectiveRewardId ? db.collection("king_shop_coupon_locks").doc(`${uid}_${effectiveRewardId}`) : null;
          const lockSnap = lockRef ? await tx.get(lockRef) : null;
          const orderItems = Array.isArray(oData.items) ? oData.items : [];
          const shouldRestoreStockOnCancel = action === "cancel" && oData.stockReserved === true && oData.stockRestored !== true;
          const cancelProductRefs = shouldRestoreStockOnCancel ? orderItems.map((it) => sanitizeSafeId(it?.productId, 128)).filter(Boolean).map((pid) => db.collection("catalog_products").doc(pid)) : [];
          const cancelProductSnaps = cancelProductRefs.length ? await Promise.all(cancelProductRefs.map((pRef) => tx.get(pRef))) : [];
          const prevLog = Array.isArray(oData.auditLog) ? oData.auditLog : [];
          const finalTotal = Math.max(0, Math.round(Number(oData.finalTotal) || 0));
          const rawVipData = vipSnap?.exists ? vipSnap.data() || {} : {};
          const prevSpend = Math.max(0, Math.round(Number(rawVipData.verifiedSpendTotal) || 0));
          const prevOrdersCount = Math.max(0, Math.round(Number(rawVipData.verifiedOrderCount) || 0));
          const prevCountedRefs = Array.isArray(rawVipData.countedOrderRefs) ? rawVipData.countedOrderRefs.map(String) : [];
          let nextVipTierOut = resolveEffectiveVipProfile(rawVipData, settings).tier;
          if (action === "confirm_paid") {
            if (currentStatus === "confirmed" && oData.paymentStatus === "paid") {
              throw Object.assign(new Error("Order is already manually verified as paid."), { statusCode: 409 });
            }
            if (currentStatus === "cancelled" || currentStatus === "refunded") {
              throw Object.assign(new Error(`Cannot confirm an order that is already ${currentStatus}.`), {
                statusCode: 409
              });
            }
            if (couponSnap && couponSnap.exists) {
              if (couponData?.status === "used" && couponData?.usedOrderRef && couponData.usedOrderRef !== orderRef) {
                throw Object.assign(
                  new Error(`Order voucher was already used on another order (${couponData.usedOrderRef}).`),
                  { statusCode: 409 }
                );
              }
              if (couponData?.status === "revoked") {
                throw Object.assign(new Error("Order voucher was revoked and cannot be confirmed."), {
                  statusCode: 409
                });
              }
            }
            const alreadyCounted = oData.vipCounted === true || vipEventSnap.exists || prevCountedRefs.includes(orderRef);
            const spendDelta = alreadyCounted ? 0 : finalTotal;
            if (!alreadyCounted && uid && vipRef) {
              const nextSpend = prevSpend + spendDelta;
              const nextOrders = prevOrdersCount + 1;
              const effAfter = resolveEffectiveVipProfile(
                { ...rawVipData, verifiedSpendTotal: nextSpend, verifiedOrderCount: nextOrders },
                settings
              );
              nextVipTierOut = effAfter.tier;
              tx.set(
                vipRef,
                {
                  uid,
                  verifiedSpendTotal: nextSpend,
                  verifiedOrderCount: nextOrders,
                  tier: effAfter.tier,
                  lifetimePeakTier: effAfter.lifetimePeakTier,
                  vipScore: effAfter.vipScore,
                  countedOrderRefs: [...prevCountedRefs.slice(-99), orderRef],
                  updatedAt: nowIso
                },
                { merge: true }
              );
              tx.set(vipEventRef, {
                uid,
                orderRef,
                action: "confirm_paid",
                amountDelta: spendDelta,
                actorUid: adminUser.uid,
                createdAt: nowIso
              });
            }
            tx.update(orderDocRef, {
              status: "confirmed",
              paymentStatus: "paid",
              verificationMethod: "manual_admin",
              verifiedBy: adminUser.email || adminUser.uid,
              verifiedByUid: adminUser.uid,
              verifiedAt: nowIso,
              verifiedNote: note || "Manually verified by Super Admin",
              vipCounted: true,
              vipCountedAmount: alreadyCounted ? Math.max(0, Number(oData.vipCountedAmount) || 0) : spendDelta,
              auditLog: [
                ...prevLog.slice(-19),
                {
                  action: "confirm_paid",
                  actorUid: adminUser.uid,
                  actorEmail: adminUser.email || "",
                  note: note || "Manual payment & delivery verification",
                  at: nowIso
                }
              ],
              updatedAt: nowIso
            });
            if (couponRef && couponSnap?.exists && couponData?.status !== "used") {
              tx.update(couponRef, {
                status: "used",
                usedAt: nowIso,
                usedOrderRef: orderRef,
                usesCount: Math.max(1, (Number(couponData?.usesCount) || 0) + 1),
                reservedOrderRef: "",
                reservedAt: "",
                reservedUntil: "",
                reservedUntilMs: 0,
                updatedAt: nowIso
              });
            }
            if (lockRef && lockSnap?.exists && lockSnap.data()?.activeCouponId === couponId) {
              tx.delete(lockRef);
            }
          } else if (action === "cancel") {
            if (currentStatus === "refunded") {
              throw Object.assign(new Error("Refunded orders cannot be cancelled."), { statusCode: 409 });
            }
            const prevVipAmount = Math.max(0, Math.round(Number(oData.vipCountedAmount) || 0));
            const nextCountedRefs = prevCountedRefs.filter((r) => r !== orderRef);
            if (oData.vipCounted === true && prevVipAmount > 0 && uid && vipRef && !vipEventSnap.exists) {
              const nextSpend = Math.max(0, prevSpend - prevVipAmount);
              const nextOrders = Math.max(0, prevOrdersCount - 1);
              const effAfter = resolveEffectiveVipProfile(
                { ...rawVipData, verifiedSpendTotal: nextSpend, verifiedOrderCount: nextOrders },
                settings
              );
              nextVipTierOut = effAfter.tier;
              tx.set(
                vipRef,
                {
                  uid,
                  verifiedSpendTotal: nextSpend,
                  verifiedOrderCount: nextOrders,
                  tier: effAfter.tier,
                  lifetimePeakTier: effAfter.lifetimePeakTier,
                  vipScore: effAfter.vipScore,
                  countedOrderRefs: nextCountedRefs,
                  updatedAt: nowIso
                },
                { merge: true }
              );
              tx.set(vipEventRef, {
                uid,
                orderRef,
                action: "cancel",
                amountDelta: -prevVipAmount,
                actorUid: adminUser.uid,
                createdAt: nowIso
              });
            } else if (uid && vipRef && prevCountedRefs.includes(orderRef)) {
              tx.set(
                vipRef,
                {
                  countedOrderRefs: nextCountedRefs,
                  updatedAt: nowIso
                },
                { merge: true }
              );
            }
            if (shouldRestoreStockOnCancel) {
              const adminRestoreUpdates = /* @__PURE__ */ new Map();
              for (let i = 0; i < cancelProductRefs.length; i++) {
                const pSnap = cancelProductSnaps[i];
                if (!pSnap || !pSnap.exists) continue;
                const pData = pSnap.data() || {};
                const it = orderItems[i];
                const productId = sanitizeSafeId(it?.productId, 128);
                const qty = Math.max(0, Math.floor(Number(it?.quantity) || 0));
                if (!productId || qty <= 0) continue;
                const existing = adminRestoreUpdates.get(productId);
                const rawVariants = existing?.nextVariants || (Array.isArray(pData.variants) && pData.variants.length > 0 ? [...pData.variants] : void 0);
                if (rawVariants && rawVariants.length > 0) {
                  const resMatch = findVariantForProduct(rawVariants, {
                    variantId: typeof it?.variantId === "string" ? it.variantId : void 0,
                    color: typeof it?.color === "string" ? it.color : typeof it?.mobileSpecs?.color === "string" ? it.mobileSpecs.color : void 0,
                    ram: typeof it?.ram === "string" ? it.ram : void 0,
                    storage: typeof it?.storage === "string" ? it.storage : void 0
                  });
                  const matchedIdx = resMatch.variant ? rawVariants.findIndex((v) => v === resMatch.variant || v?.id && v.id === resMatch.variant.id) : -1;
                  if (matchedIdx >= 0) {
                    const nextVariants = [...rawVariants];
                    const v = nextVariants[matchedIdx];
                    nextVariants[matchedIdx] = { ...v, stock: Math.max(0, Math.floor(Number(v.stock) || 0)) + qty };
                    const nextTotalStock = nextVariants.reduce(
                      (sum, entry) => sum + Math.max(0, Math.floor(Number(entry?.stock) || 0)),
                      0
                    );
                    adminRestoreUpdates.set(productId, {
                      ref: existing?.ref || cancelProductRefs[i],
                      nextStock: nextTotalStock,
                      nextVariants
                    });
                    continue;
                  }
                }
                const curStock = existing ? existing.nextStock : Math.max(0, Math.floor(Number(pData.stock) || 0));
                adminRestoreUpdates.set(productId, {
                  ref: existing?.ref || cancelProductRefs[i],
                  nextStock: curStock + qty,
                  ...rawVariants ? { nextVariants: rawVariants } : {}
                });
              }
              for (const upd of adminRestoreUpdates.values()) {
                tx.update(upd.ref, {
                  stock: upd.nextStock,
                  ...upd.nextVariants ? { variants: upd.nextVariants } : {},
                  updatedAt: nowIso
                });
              }
            }
            tx.update(orderDocRef, {
              status: "cancelled",
              stockRestored: shouldRestoreStockOnCancel ? true : Boolean(oData.stockRestored),
              paymentStatus: "unpaid",
              vipCounted: false,
              vipCountedAmount: 0,
              cancelledBy: adminUser.email || adminUser.uid,
              cancelledAt: nowIso,
              cancelReason: note || "Cancelled by Super Admin",
              auditLog: [
                ...prevLog.slice(-19),
                {
                  action: "cancel",
                  actorUid: adminUser.uid,
                  actorEmail: adminUser.email || "",
                  note: note || "Cancelled by Super Admin",
                  at: nowIso
                }
              ],
              updatedAt: nowIso
            });
            if (couponRef && couponSnap?.exists && couponData?.status === "reserved" && couponData?.reservedOrderRef === orderRef) {
              const expMs = Number(couponData.expiresAtMs) || 0;
              tx.update(couponRef, {
                status: expMs > 0 && now.getTime() > expMs ? "expired" : "active",
                reservedOrderRef: "",
                reservedAt: "",
                reservedUntil: "",
                reservedUntilMs: 0,
                updatedAt: nowIso
              });
            }
          } else if (action === "refund") {
            if (currentStatus !== "confirmed" || oData.paymentStatus !== "paid") {
              throw Object.assign(new Error("Only manually verified paid orders can be refunded."), {
                statusCode: 409
              });
            }
            let refundAmt = finalTotal;
            if (rawRefundAmount !== void 0 && rawRefundAmount !== null && rawRefundAmount !== "") {
              if (typeof rawRefundAmount !== "number" || !Number.isFinite(rawRefundAmount) || !Number.isInteger(rawRefundAmount) || rawRefundAmount < 0 || rawRefundAmount > finalTotal || finalTotal > 0 && rawRefundAmount <= 0) {
                throw Object.assign(
                  new Error(
                    finalTotal === 0 ? "Refund amount must be 0 for a Rs. 0 voucher-covered order." : `Refund amount must be a whole number between 1 and ${finalTotal}.`
                  ),
                  { statusCode: 400 }
                );
              }
              refundAmt = rawRefundAmount;
            }
            const prevVipAmount = Math.max(0, Math.round(Number(oData.vipCountedAmount) || 0));
            const deductAmt = oData.vipCounted === true ? Math.min(prevVipAmount, refundAmt) : 0;
            const remainingVipAmt = Math.max(0, prevVipAmount - deductAmt);
            const nextCountedRefs = remainingVipAmt === 0 ? prevCountedRefs.filter((r) => r !== orderRef) : prevCountedRefs;
            if (deductAmt > 0 && uid && vipRef && !vipEventSnap.exists) {
              const nextSpend = Math.max(0, prevSpend - deductAmt);
              const nextOrders = remainingVipAmt === 0 ? Math.max(0, prevOrdersCount - 1) : prevOrdersCount;
              const effAfter = resolveEffectiveVipProfile(
                { ...rawVipData, verifiedSpendTotal: nextSpend, verifiedOrderCount: nextOrders },
                settings
              );
              nextVipTierOut = effAfter.tier;
              tx.set(
                vipRef,
                {
                  uid,
                  verifiedSpendTotal: nextSpend,
                  verifiedOrderCount: nextOrders,
                  tier: effAfter.tier,
                  lifetimePeakTier: effAfter.lifetimePeakTier,
                  vipScore: effAfter.vipScore,
                  countedOrderRefs: nextCountedRefs,
                  updatedAt: nowIso
                },
                { merge: true }
              );
              tx.set(vipEventRef, {
                uid,
                orderRef,
                action: "refund",
                amountDelta: -deductAmt,
                actorUid: adminUser.uid,
                createdAt: nowIso
              });
            } else if (remainingVipAmt === 0 && uid && vipRef && prevCountedRefs.includes(orderRef)) {
              tx.set(
                vipRef,
                {
                  countedOrderRefs: nextCountedRefs,
                  updatedAt: nowIso
                },
                { merge: true }
              );
            }
            tx.update(orderDocRef, {
              status: "refunded",
              paymentStatus: "refunded",
              refundedAmount: refundAmt,
              vipCounted: remainingVipAmt > 0,
              vipCountedAmount: remainingVipAmt,
              refundedBy: adminUser.email || adminUser.uid,
              refundedAt: nowIso,
              refundReason: note || "Refunded by Super Admin",
              auditLog: [
                ...prevLog.slice(-19),
                {
                  action: "refund",
                  refundAmount: refundAmt,
                  actorUid: adminUser.uid,
                  actorEmail: adminUser.email || "",
                  note: note || "Refunded by Super Admin",
                  at: nowIso
                }
              ],
              updatedAt: nowIso
            });
          }
          const auditRef = db.collection("king_shop_admin_audit").doc();
          tx.set(auditRef, {
            id: auditRef.id,
            action: `order_${action}`,
            targetType: "order",
            targetId: orderRef,
            targetUid: uid,
            note,
            actorUid: adminUser.uid,
            actorEmail: adminUser.email || "",
            createdAt: nowIso
          });
          return {
            orderRef,
            status: action === "confirm_paid" ? "confirmed" : action === "cancel" ? "cancelled" : "refunded",
            paymentStatus: action === "confirm_paid" ? "paid" : action === "refund" ? "refunded" : "unpaid",
            verificationMethod: action === "confirm_paid" ? "manual_admin" : oData.verificationMethod || "",
            vipTier: nextVipTierOut
          };
        });
        return res.json({ success: true, ...out });
      } catch (err) {
        const status = err?.statusCode === 404 ? 404 : err?.statusCode === 409 ? 409 : 400;
        return res.status(status).json({ error: { message: err?.message || "Order verification failed." } });
      }
    }
  );
  app.post(
    "/api/shop/admin/wallet/adjust",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    jsonParser,
    async (req, res) => {
      try {
        const adminUser = req.user;
        const targetUid = sanitizeSafeId(req.body?.targetUid, 128);
        const rawAmount = req.body?.amount;
        const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 200) : "";
        const includeInWeekly = req.body?.includeInWeekly === true;
        if (!targetUid) {
          return res.status(400).json({ error: { message: "Valid targetUid is required." } });
        }
        if (typeof rawAmount !== "number" || !Number.isInteger(rawAmount) || rawAmount === 0 || Math.abs(rawAmount) > 5e4) {
          return res.status(400).json({ error: { message: "Integer amount between -50000 and 50000 (non-zero) is required." } });
        }
        if (reason.length < 3) {
          return res.status(400).json({ error: { message: "A clear adjustment reason (min 3 characters) is required." } });
        }
        const db = getDb();
        const now = getNow();
        const nowIso = now.toISOString();
        const settings = await loadSettings(db);
        const walletRef = db.collection("king_shop_wallets").doc(targetUid);
        const out = await db.runTransaction(async (tx) => {
          const walletSnap = await tx.get(walletRef);
          const state = resolveWalletStateForTx(walletSnap, targetUid, settings, now, tx, db);
          let newEarned = state.totalEarned;
          let newSpent = state.totalSpent;
          let newWeekly = state.weeklyEarned;
          if (rawAmount > 0) {
            newEarned += rawAmount;
            if (includeInWeekly) newWeekly += rawAmount;
          } else {
            const deduct = Math.abs(rawAmount);
            if (state.balance < deduct) {
              throw new Error(`Cannot deduct ${deduct} Coins (current balance: ${state.balance}). Balance cannot go negative.`);
            }
            newSpent += deduct;
          }
          const newBalance = newEarned - newSpent;
          tx.set(
            walletRef,
            {
              uid: targetUid,
              balance: newBalance,
              totalEarned: newEarned,
              totalSpent: newSpent,
              weeklyEarned: newWeekly,
              weekKey: state.weekKey,
              updatedAt: nowIso
            },
            { merge: true }
          );
          const txRef = db.collection("king_shop_transactions").doc();
          tx.set(txRef, {
            id: txRef.id,
            uid: targetUid,
            type: "admin_adjust",
            title: `Admin Adjustment: ${reason}`,
            coins: rawAmount,
            adminEmail: adminUser.email || "",
            createdAt: nowIso
          });
          const auditRef = db.collection("king_shop_admin_audit").doc();
          tx.set(auditRef, {
            id: auditRef.id,
            action: "wallet_adjust",
            targetType: "wallet",
            targetId: targetUid,
            targetUid,
            amount: rawAmount,
            reason,
            actorUid: adminUser.uid,
            actorEmail: adminUser.email || "",
            createdAt: nowIso
          });
          return { targetUid, amount: rawAmount, balance: newBalance, reason };
        });
        return res.json({ success: true, ...out });
      } catch (err) {
        return res.status(400).json({ error: { message: err?.message || "Wallet adjustment failed." } });
      }
    }
  );
  app.post(
    "/api/shop/admin/vip/override",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    jsonParser,
    async (req, res) => {
      try {
        const adminUser = req.user;
        const targetUid = sanitizeSafeId(req.body?.targetUid, 128);
        const tier = req.body?.tier;
        const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 200) : "";
        if (!targetUid || !["auto", "bronze", "silver", "gold", "platinum", "diamond"].includes(tier)) {
          return res.status(400).json({ error: { message: "Valid targetUid and tier (auto|bronze|silver|gold|platinum|diamond) required." } });
        }
        if (reason.length < 3) {
          return res.status(400).json({ error: { message: "A clear VIP override reason (min 3 characters) is required." } });
        }
        const db = getDb();
        const now = getNow();
        const nowIso = now.toISOString();
        const settings = await loadSettings(db);
        const vipRef = db.collection("king_shop_vip_profiles").doc(targetUid);
        const out = await db.runTransaction(async (tx) => {
          const vipSnap = await tx.get(vipRef);
          const rawVip = vipSnap.exists ? vipSnap.data() || {} : {};
          const overrideVal = tier === "auto" ? "" : tier;
          const updatedProfile = resolveEffectiveVipProfile(
            { ...rawVip, manualOverrideTier: overrideVal, manualOverrideReason: reason },
            settings
          );
          tx.set(
            vipRef,
            {
              uid: targetUid,
              verifiedSpendTotal: updatedProfile.verifiedSpendTotal,
              verifiedOrderCount: updatedProfile.verifiedOrderCount,
              tier: updatedProfile.tier,
              lifetimePeakTier: updatedProfile.lifetimePeakTier,
              manualOverrideTier: overrideVal,
              manualOverrideReason: overrideVal ? reason : "",
              manualOverrideBy: adminUser.email || adminUser.uid,
              manualOverrideAt: nowIso,
              vipScore: updatedProfile.vipScore,
              updatedAt: nowIso
            },
            { merge: true }
          );
          const auditRef = db.collection("king_shop_admin_audit").doc();
          tx.set(auditRef, {
            id: auditRef.id,
            action: "vip_override",
            targetType: "vip_profile",
            targetId: targetUid,
            targetUid,
            tier,
            reason,
            actorUid: adminUser.uid,
            actorEmail: adminUser.email || "",
            createdAt: nowIso
          });
          return {
            targetUid,
            vip: updatedProfile
          };
        });
        return res.json({ success: true, ...out });
      } catch (err) {
        return res.status(400).json({ error: { message: err?.message || "VIP tier override failed." } });
      }
    }
  );
  app.post(
    "/api/shop/admin/coupons/verify",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    jsonParser,
    async (req, res) => {
      try {
        const rawCode = typeof req.body?.code === "string" ? req.body.code.trim().toUpperCase() : "";
        if (!rawCode || rawCode.length > 64 || !/^[A-Z0-9_-]+$/.test(rawCode)) {
          return res.status(400).json({ error: { message: "Valid coupon code is required." } });
        }
        const orderAmount = Number(req.body?.orderAmount ?? 0);
        if (!Number.isFinite(orderAmount) || orderAmount < 0) {
          return res.status(400).json({ error: { message: "Valid orderAmount is required." } });
        }
        const db = getDb();
        const now = getNow();
        const settings = await loadSettings(db);
        const snap = await db.collection("king_shop_coupons").where("code", "==", rawCode).limit(1).get();
        if (snap.docs.length === 0) {
          return res.status(404).json({ error: { message: "Coupon code not found." } });
        }
        const coupon = normalizeCouponView({ id: snap.docs[0].id, ...snap.docs[0].data() }, now.getTime(), settings);
        let valid = true;
        let reason = "Coupon is active and valid.";
        if (coupon.status === "reserved") {
          valid = false;
          reason = `Coupon is currently reserved for order ${coupon.reservedOrderRef || ""}.`.trim();
        } else if (coupon.status !== "active") {
          valid = false;
          reason = `Coupon is ${coupon.status}.`;
        } else if (coupon.usesCount >= coupon.maxUses) {
          valid = false;
          reason = "Coupon usage limit already reached.";
        } else if (coupon.minOrderAmount > 0 && orderAmount < coupon.minOrderAmount) {
          valid = false;
          reason = `Minimum order of Rs. ${coupon.minOrderAmount.toLocaleString()} required for this voucher.`;
        }
        return res.json({
          valid,
          reason,
          coupon
        });
      } catch (err) {
        return res.status(400).json({ error: { message: err?.message || "Coupon verification failed." } });
      }
    }
  );
  app.get(
    "/api/shop/admin/transactions",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    async (_req, res) => {
      try {
        const db = getDb();
        let transactions = [];
        try {
          const snap = await db.collection("king_shop_transactions").orderBy("createdAt", "desc").limit(50).get();
          transactions = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        } catch {
          const snap = await db.collection("king_shop_transactions").limit(50).get();
          transactions = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
        }
        return res.json({ transactions });
      } catch (err) {
        return res.status(500).json({ error: { message: "Failed to fetch admin transactions" } });
      }
    }
  );
  const rawAiScanJsonParser = import_express2.default.json({ limit: "6mb" });
  const aiScanJsonParser = (req, res, next) => {
    const anyReq = req;
    if (anyReq.body !== void 0 && !anyReq._body) {
      if (typeof anyReq.body === "string") {
        try {
          anyReq.body = anyReq.body.trim() ? JSON.parse(anyReq.body) : {};
        } catch {
          return res.status(400).json({ error: { message: "Malformed JSON request body." } });
        }
      } else if (Buffer.isBuffer(anyReq.body)) {
        try {
          const text = anyReq.body.toString("utf8").trim();
          anyReq.body = text ? JSON.parse(text) : {};
        } catch {
          return res.status(400).json({ error: { message: "Malformed JSON request body." } });
        }
      }
      anyReq._body = true;
      return next();
    }
    return rawAiScanJsonParser(req, res, next);
  };
  const localDevAiScanTimestampsByUid = /* @__PURE__ */ new Map();
  const aiScanDistributedRateLimiter = async (req, res, next) => {
    const caller = req.user;
    if (!caller || typeof caller.uid !== "string" || !caller.uid.trim() || caller.email !== "waqaahmad1230@gmail.com" || caller.emailVerified !== true) {
      return res.status(403).json({
        error: { message: "Access denied. Verified Super Admin privileges required." }
      });
    }
    const verifiedUid = caller.uid.trim();
    const nowMs = getNow().getTime();
    const upstashCfg = getUpstashConfig();
    const isHostedOrProductionRuntime = Boolean(process.env.VERCEL) || Boolean(process.env.VERCEL_ENV) || process.env.NODE_ENV === "production";
    const hasPartialUpstashConfig = Boolean(upstashCfg.url || upstashCfg.token) && !upstashCfg.configured;
    const canUseLocalDevSlidingWindow = options.allowLocalDevRateLimitFallback === true && !options.upstashCommandExecutor && !isHostedOrProductionRuntime && !upstashCfg.configured && !hasPartialUpstashConfig;
    if (canUseLocalDevSlidingWindow) {
      const cutoff = nowMs - AI_SCAN_RATE_LIMIT_WINDOW_MS;
      const existing = (localDevAiScanTimestampsByUid.get(verifiedUid) || []).filter((ts) => ts > cutoff);
      if (existing.length >= AI_SCAN_RATE_LIMIT_MAX_SCANS) {
        const oldestScore = existing[0] ?? nowMs;
        const retryAfterMs = Math.max(1e3, oldestScore + AI_SCAN_RATE_LIMIT_WINDOW_MS - nowMs);
        const retryAfterSeconds = Math.max(1, Math.ceil(retryAfterMs / 1e3));
        localDevAiScanTimestampsByUid.set(verifiedUid, existing);
        res.setHeader("Retry-After", String(retryAfterSeconds));
        res.setHeader("X-RateLimit-Limit", String(AI_SCAN_RATE_LIMIT_MAX_SCANS));
        res.setHeader("X-RateLimit-Remaining", "0");
        return res.status(429).json({
          error: {
            code: "AI_SCAN_RATE_LIMIT_EXCEEDED",
            message: `AI Product Scanner rate limit exceeded (max ${AI_SCAN_RATE_LIMIT_MAX_SCANS} scans per 10 minutes). Please retry after ${retryAfterSeconds}s.`,
            retryAfterSeconds
          }
        });
      }
      existing.push(nowMs);
      localDevAiScanTimestampsByUid.set(verifiedUid, existing);
      res.setHeader("X-RateLimit-Limit", String(AI_SCAN_RATE_LIMIT_MAX_SCANS));
      res.setHeader("X-RateLimit-Remaining", String(Math.max(0, AI_SCAN_RATE_LIMIT_MAX_SCANS - existing.length)));
      return next();
    }
    const redisKey = `${AI_SCAN_RATE_LIMIT_REDIS_KEY_PREFIX}${verifiedUid}`;
    const memberId = `${nowMs}:${(0, import_node_crypto2.randomBytes)(8).toString("hex")}`;
    const executor = options.upstashCommandExecutor || ((command) => executeUpstashCommand(command));
    try {
      const rawResult = await executor([
        "EVAL",
        AI_SCAN_SLIDING_WINDOW_LUA,
        "1",
        redisKey,
        String(nowMs),
        String(AI_SCAN_RATE_LIMIT_WINDOW_MS),
        String(AI_SCAN_RATE_LIMIT_MAX_SCANS),
        memberId
      ]);
      if (!Array.isArray(rawResult) || rawResult.length < 3) {
        throw new Error("Malformed Upstash rate-limit evaluation tuple.");
      }
      const allowedFlag = Number(rawResult[0]);
      const countVal = Number(rawResult[1]);
      const retryAfterMsVal = Number(rawResult[2]);
      if (!Number.isFinite(allowedFlag) || !Number.isFinite(countVal) || !Number.isFinite(retryAfterMsVal)) {
        throw new Error("Non-numeric Upstash rate-limit response.");
      }
      if (allowedFlag !== 1) {
        const retryAfterSeconds = Math.max(1, Math.ceil(Math.max(1e3, retryAfterMsVal) / 1e3));
        res.setHeader("Retry-After", String(retryAfterSeconds));
        res.setHeader("X-RateLimit-Limit", String(AI_SCAN_RATE_LIMIT_MAX_SCANS));
        res.setHeader("X-RateLimit-Remaining", "0");
        return res.status(429).json({
          error: {
            code: "AI_SCAN_RATE_LIMIT_EXCEEDED",
            message: `AI Product Scanner rate limit exceeded (max ${AI_SCAN_RATE_LIMIT_MAX_SCANS} scans per 10 minutes). Please retry after ${retryAfterSeconds}s.`,
            retryAfterSeconds
          }
        });
      }
      res.setHeader("X-RateLimit-Limit", String(AI_SCAN_RATE_LIMIT_MAX_SCANS));
      res.setHeader("X-RateLimit-Remaining", String(Math.max(0, AI_SCAN_RATE_LIMIT_MAX_SCANS - countVal)));
      return next();
    } catch (err) {
      const safeErr = scrubUpstashErrorText(scrubAiScannerSecrets(String(err?.message || "Rate limiter unavailable")));
      console.error("[AI Scanner Distributed Rate Limit Error]:", safeErr);
      return res.status(503).json({
        error: {
          code: "AI_SCAN_RATE_LIMIT_UNAVAILABLE",
          message: "AI Product Scanner rate-limit verification is temporarily unavailable. Please try again shortly."
        }
      });
    }
  };
  app.post(
    "/api/shop/admin/ai-scan-product",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    aiScanDistributedRateLimiter,
    aiScanJsonParser,
    async (req, res) => {
      try {
        const caller = req.user;
        if (!caller || caller.email !== "waqaahmad1230@gmail.com" || caller.emailVerified !== true) {
          return res.status(403).json({
            error: { message: "Access denied. Verified Super Admin privileges required." }
          });
        }
        const rawPayload = typeof req.body?.imageBase64 === "string" && req.body.imageBase64.trim() ? req.body.imageBase64.trim() : typeof req.body?.image === "string" ? req.body.image.trim() : "";
        const rawMimeInput = typeof req.body?.mimeType === "string" ? req.body.mimeType.trim().toLowerCase() : "";
        const categoryHint = typeof req.body?.categoryHint === "string" ? req.body.categoryHint.trim().slice(0, 100) : "";
        if (!rawPayload) {
          return res.status(400).json({
            error: { message: "Product image payload (imageBase64) is required." }
          });
        }
        const dataUriMatch = rawPayload.match(/^data:([^;]+);base64,(.+)$/i);
        const embeddedMime = dataUriMatch ? dataUriMatch[1].trim().toLowerCase() : "";
        const cleanBase64 = (dataUriMatch ? dataUriMatch[2] : rawPayload).replace(/\s+/g, "");
        const rawMime = rawMimeInput || embeddedMime;
        const cleanMime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
        if (!cleanMime || !AI_SCANNER_ALLOWED_MIMES.includes(cleanMime)) {
          return res.status(400).json({
            error: { message: "Unsupported image format. Please upload a JPG, PNG, or WebP photo." }
          });
        }
        if (!cleanBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
          return res.status(400).json({
            error: { message: "Invalid base64 image encoding." }
          });
        }
        if (cleanBase64.length > AI_SCANNER_MAX_BASE64_CHARS) {
          return res.status(400).json({
            error: { message: "Image payload exceeds 4MB maximum allowed size." }
          });
        }
        const decodedBytes = Buffer.from(cleanBase64, "base64");
        if (decodedBytes.byteLength < 16) {
          return res.status(400).json({
            error: { message: "Uploaded image data is empty or corrupted." }
          });
        }
        if (decodedBytes.byteLength > AI_SCANNER_MAX_FILE_BYTES) {
          return res.status(400).json({
            error: { message: "Image exceeds 4MB maximum allowed size." }
          });
        }
        if (options.aiScannerAdapter) {
          const scanned = await options.aiScannerAdapter({
            cleanBase64,
            cleanMime,
            categoryHint
          });
          return res.json({
            success: true,
            data: normalizeScannedProductData(scanned, categoryHint)
          });
        }
        const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
        if (!geminiApiKey) {
          return res.status(503).json({
            error: {
              message: "AI Product Scanner is currently unavailable (server GEMINI_API_KEY is not configured)."
            }
          });
        }
        const ai = new import_genai2.GoogleGenAI({
          apiKey: geminiApiKey,
          httpOptions: { headers: { "User-Agent": "aistudio-build" } }
        });
        const promptText = `Analyze this product photograph for the KING SHOP e-commerce catalog.
STRICT ACCURACY RULES:
1. Extract ONLY details that are clearly visible in the photograph, printed on packaging/labels, or unambiguously verifiable for the exact visible product.
2. NEVER invent, guess, or fabricate specifications, RAM/storage, PTA approval status, sealed/new condition, warranty period, or prices.
3. For smartphone/mobile items:
   - Set "condition" to "new" ONLY if clearly sealed retail packaging is shown, "used" ONLY if clearly pre-owned/unboxed wear is shown, otherwise "needs_verification".
   - Set "ptaStatus" to "official_pta_approved" or "non_pta" ONLY if explicitly printed on a visible sticker/label, otherwise ALWAYS return "needs_verification".
   - Only populate ram, storage, warranty, color, and suggestedOriginalPrice if visibly shown or clearly verifiable; otherwise omit them and list those field names in "fieldsNeedingVerification".
4. Include a "specifications" array for key technical details relevant to the detected product category. For any important category spec not visible in the photo, set its value to "Needs Verification" or "Not Found" with matching status.
5. Do NOT generate or return image URLs.
Merchant category hint: "${categoryHint || "None"}".`;
        const ORIGINAL_SCANNER_MODEL = "gemini-4-hydrogen";
        const requestStartedAt = Date.now();
        const TOTAL_SCAN_BUDGET_MS = 5e4;
        const callGeminiWithRetry = async () => {
          const retryDelaysMs = [600, 1400];
          let lastErr;
          for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
            const remainingBudgetMs = TOTAL_SCAN_BUDGET_MS - (Date.now() - requestStartedAt);
            if (remainingBudgetMs < 3e3) {
              throw lastErr || Object.assign(new Error("AI scanner request timed out."), { status: 504, name: "TimeoutError" });
            }
            const attemptTimeoutMs = Math.min(28e3, remainingBudgetMs);
            try {
              return await ai.models.generateContent({
                model: ORIGINAL_SCANNER_MODEL,
                contents: [
                  {
                    role: "user",
                    parts: [
                      {
                        inlineData: {
                          mimeType: cleanMime,
                          data: cleanBase64
                        }
                      },
                      {
                        text: promptText
                      }
                    ]
                  }
                ],
                config: {
                  responseMimeType: "application/json",
                  thinkingConfig: { thinkingBudget: 0 },
                  abortSignal: AbortSignal.timeout(attemptTimeoutMs),
                  responseSchema: {
                    type: import_genai2.Type.OBJECT,
                    properties: {
                      name: { type: import_genai2.Type.STRING },
                      category: { type: import_genai2.Type.STRING },
                      description: { type: import_genai2.Type.STRING },
                      suggestedOriginalPrice: { type: import_genai2.Type.NUMBER },
                      brand: { type: import_genai2.Type.STRING },
                      model: { type: import_genai2.Type.STRING },
                      variant: { type: import_genai2.Type.STRING },
                      ram: { type: import_genai2.Type.STRING },
                      storage: { type: import_genai2.Type.STRING },
                      color: { type: import_genai2.Type.STRING },
                      condition: { type: import_genai2.Type.STRING, enum: ["new", "used", "needs_verification"] },
                      ptaStatus: {
                        type: import_genai2.Type.STRING,
                        enum: ["official_pta_approved", "non_pta", "needs_verification"]
                      },
                      warranty: { type: import_genai2.Type.STRING },
                      specifications: {
                        type: import_genai2.Type.ARRAY,
                        items: {
                          type: import_genai2.Type.OBJECT,
                          properties: {
                            label: { type: import_genai2.Type.STRING },
                            value: { type: import_genai2.Type.STRING },
                            status: {
                              type: import_genai2.Type.STRING,
                              enum: ["verified", "needs_verification", "not_found"]
                            }
                          },
                          required: ["label", "value", "status"]
                        }
                      },
                      fieldsNeedingVerification: {
                        type: import_genai2.Type.ARRAY,
                        items: { type: import_genai2.Type.STRING }
                      },
                      confidenceNote: { type: import_genai2.Type.STRING }
                    },
                    required: ["name", "category", "description"]
                  }
                }
              });
            } catch (err) {
              lastErr = err;
              const status = Number(err?.status || err?.code || 0);
              const isTransient = status === 503 || status === 429;
              if (!isTransient || attempt >= retryDelaysMs.length) {
                throw err;
              }
              const delayMs = retryDelaysMs[attempt];
              if (TOTAL_SCAN_BUDGET_MS - (Date.now() - requestStartedAt) <= delayMs + 3e3) {
                throw err;
              }
              await new Promise((resolve) => setTimeout(resolve, delayMs));
            }
          }
          throw lastErr;
        };
        const aiResponse = await callGeminiWithRetry();
        const rawText = aiResponse?.text || "";
        if (!rawText.trim()) {
          return res.status(502).json({
            error: { message: "AI scanner returned an empty response. Please try another photo." }
          });
        }
        let parsed;
        try {
          parsed = JSON.parse(rawText);
        } catch {
          return res.status(502).json({
            error: { message: "AI scanner returned invalid structured output. Please try again." }
          });
        }
        return res.json({
          success: true,
          data: normalizeScannedProductData(parsed, categoryHint)
        });
      } catch (err) {
        const providerStatus = Number(err?.status || err?.code || 0);
        const rawErrMsg = String(err?.message || err || "");
        const safeRawMessage = extractAiScanApiErrorMessage(err, providerStatus || 500);
        console.error("[AI Product Scanner Error]:", scrubAiScannerSecrets(safeRawMessage));
        if (/unexpected token .* is not valid json/i.test(rawErrMsg) || /an error occurred with your application/i.test(rawErrMsg)) {
          return res.status(502).json({
            error: {
              message: "AI scanner upstream service returned an invalid response. Please try again shortly."
            }
          });
        }
        if (providerStatus === 400 || safeRawMessage.includes("API_KEY_INVALID")) {
          return res.status(400).json({
            error: {
              message: "AI scanner request rejected. Verify the photo format and server GEMINI_API_KEY configuration."
            }
          });
        }
        if (providerStatus === 403 || safeRawMessage.includes("PERMISSION_DENIED")) {
          return res.status(502).json({
            error: {
              message: "AI provider permission denied. Verify server GEMINI_API_KEY permissions."
            }
          });
        }
        if (providerStatus === 404) {
          return res.status(502).json({
            error: {
              message: "Configured Gemini scanner model is currently unavailable on the AI provider."
            }
          });
        }
        if (providerStatus === 429) {
          return res.status(429).json({
            error: {
              message: "AI scanner quota / rate limit reached. Please wait a moment and try again."
            }
          });
        }
        if (err?.name === "AbortError" || err?.name === "TimeoutError" || providerStatus === 504) {
          return res.status(504).json({
            error: {
              message: "AI scanner request timed out. Please try again with a clearer or smaller photo."
            }
          });
        }
        if (providerStatus === 503) {
          return res.status(503).json({
            error: {
              message: "AI scanner is temporarily busy due to high demand. Please retry in a few seconds."
            }
          });
        }
        return res.status(502).json({
          error: {
            message: scrubAiScannerSecrets(safeRawMessage) || "AI scanner processing failed. Please try again."
          }
        });
      }
    }
  );
  const MOBILE_SCANNED_MODELS_COLLECTION = "king_shop_scanned_catalog_models";
  const getOptionalDb = () => {
    try {
      if (options.dbOverride) return options.dbOverride;
      if (!adminApp) return null;
      return (0, import_firestore.getFirestore)(adminApp, FIRESTORE_DB_ID);
    } catch {
      return null;
    }
  };
  async function enrichMultiModelDuplicates(records, db) {
    let masterDocs = [];
    let shopDocs = [];
    let scannedDocs = [];
    if (db) {
      try {
        const [masterSnap, shopSnap, scannedSnap] = await Promise.all([
          db.collection(MOBILE_MASTER_COLLECTION).get(),
          db.collection(CATALOG_PRODUCTS_COLLECTION).get(),
          db.collection(MOBILE_SCANNED_MODELS_COLLECTION).get()
        ]);
        masterDocs = masterSnap.docs.map((d) => ({ id: d.id, data: d.data() || {} }));
        shopDocs = shopSnap.docs.map((d) => ({ id: d.id, data: d.data() || {} }));
        scannedDocs = scannedSnap.docs.map((d) => ({ id: d.id, data: d.data() || {} }));
      } catch (err) {
        console.warn("[Multi-Model Scanner] Optional duplicate collection read failed:", err?.message || err);
      }
    }
    return records.map((rec) => {
      const target = {
        brand: rec.brand === NOT_VERIFIED_LABEL ? "" : rec.brand,
        model: rec.model === NOT_VERIFIED_LABEL ? "" : rec.model,
        modelNumber: rec.modelNumber === NOT_VERIFIED_LABEL ? "" : rec.modelNumber
      };
      const seedMatch = PAKISTAN_MOBILE_MASTER_SEED.find(
        (seed) => doesModelMatchIdentifiers(target, {
          brand: seed.brand,
          model: seed.model,
          modelNumber: seed.modelNumber
        })
      );
      const masterMatch = masterDocs.find(
        (d) => doesModelMatchIdentifiers(target, {
          brand: String(d.data.brand || ""),
          model: String(d.data.model || ""),
          modelNumber: String(d.data.modelNumber || ""),
          aliases: Array.isArray(d.data.aliases) ? d.data.aliases.map(String) : []
        })
      );
      const tBrand = normalizeMatchText(target.brand);
      const tModel = normalizeMatchText(target.model);
      const tRam = normalizeMatchText(rec.ram === NOT_VERIFIED_LABEL ? "" : rec.ram);
      const tStorage = normalizeMatchText(rec.storage === NOT_VERIFIED_LABEL ? "" : rec.storage);
      const shopMatch = shopDocs.find((d) => {
        const pBrand = normalizeMatchText(String(d.data.brand || ""));
        const pModel = normalizeMatchText(String(d.data.model || ""));
        const pName = normalizeMatchText(String(d.data.name || ""));
        const modelMatches = tBrand && tModel && pBrand === tBrand && pModel === tModel || tBrand && tModel && pName.includes(tBrand) && pName.includes(tModel);
        if (!modelMatches) return false;
        const pRam = normalizeMatchText(String(d.data.ram || ""));
        const pStorage = normalizeMatchText(String(d.data.storage || ""));
        if (tRam && tStorage && pRam && pStorage) {
          return pRam === tRam && pStorage === tStorage;
        }
        return true;
      });
      const scannedMatch = scannedDocs.find((d) => {
        const sBrand = normalizeMatchText(String(d.data.brand || ""));
        const sModel = normalizeMatchText(String(d.data.model || ""));
        const sRam = normalizeMatchText(String(d.data.ram || ""));
        const sStorage = normalizeMatchText(String(d.data.storage || ""));
        if (!tBrand || !tModel || sBrand !== tBrand || sModel !== tModel) return false;
        return sRam === tRam && sStorage === tStorage;
      });
      const labels = [];
      if (seedMatch) labels.push(`55 Seed (${seedMatch.brand} ${seedMatch.model})`);
      if (masterMatch) labels.push(`Permanent Master (${masterMatch.id})`);
      if (shopMatch) labels.push(`KING SHOP (${String(shopMatch.data.name || shopMatch.id)})`);
      if (scannedMatch) labels.push(`Previously Scanned (${scannedMatch.id})`);
      const duplicateStatus = {
        isDuplicate: Boolean(seedMatch || masterMatch || shopMatch || scannedMatch),
        isInLocal55: Boolean(seedMatch),
        isInPermanentMaster: Boolean(masterMatch),
        isInKingShop: Boolean(shopMatch),
        isInPreviouslyScanned: Boolean(scannedMatch),
        ...seedMatch ? { matchedSeedId: computeLocalSeedCatalogId(seedMatch) } : {},
        ...masterMatch ? { matchedMasterId: masterMatch.id } : {},
        ...shopMatch ? { matchedShopProductId: shopMatch.id } : {},
        ...scannedMatch ? { matchedScannedId: scannedMatch.id } : {},
        ...labels.length > 0 ? { matchedLabel: labels.join(" \u2022 ") } : {}
      };
      return {
        ...rec,
        duplicateStatus
      };
    });
  }
  app.post(
    "/api/shop/admin/ai-scan-multi-models",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    aiScanDistributedRateLimiter,
    aiScanJsonParser,
    async (req, res) => {
      try {
        const caller = req.user;
        if (!caller || caller.email !== "waqaahmad1230@gmail.com" || caller.emailVerified !== true) {
          return res.status(403).json({
            error: { message: "Access denied. Verified Super Admin privileges required." }
          });
        }
        const rawPayload = typeof req.body?.imageBase64 === "string" && req.body.imageBase64.trim() ? req.body.imageBase64.trim() : typeof req.body?.image === "string" ? req.body.image.trim() : "";
        const rawMimeInput = typeof req.body?.mimeType === "string" ? req.body.mimeType.trim().toLowerCase() : "";
        const notes = typeof req.body?.notes === "string" ? req.body.notes.trim().slice(0, 200) : "";
        if (!rawPayload) {
          return res.status(400).json({
            error: { message: "Catalog photo payload (imageBase64) is required." }
          });
        }
        const dataUriMatch = rawPayload.match(/^data:([^;]+);base64,(.+)$/i);
        const embeddedMime = dataUriMatch ? dataUriMatch[1].trim().toLowerCase() : "";
        const cleanBase64 = (dataUriMatch ? dataUriMatch[2] : rawPayload).replace(/\s+/g, "");
        const rawMime = rawMimeInput || embeddedMime;
        const cleanMime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
        if (!cleanMime || !AI_SCANNER_ALLOWED_MIMES.includes(cleanMime)) {
          return res.status(400).json({
            error: { message: "Unsupported image format. Please upload a JPG, PNG, or WebP photo." }
          });
        }
        if (!cleanBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
          return res.status(400).json({
            error: { message: "Invalid base64 image encoding." }
          });
        }
        if (cleanBase64.length > AI_SCANNER_MAX_BASE64_CHARS) {
          return res.status(400).json({
            error: { message: "Image payload exceeds 4MB maximum allowed size." }
          });
        }
        const decodedBytes = Buffer.from(cleanBase64, "base64");
        if (decodedBytes.byteLength < 16) {
          return res.status(400).json({
            error: { message: "Uploaded image data is empty or corrupted." }
          });
        }
        if (decodedBytes.byteLength > AI_SCANNER_MAX_FILE_BYTES) {
          return res.status(400).json({
            error: { message: "Image exceeds 4MB maximum allowed size." }
          });
        }
        const ORIGINAL_SCANNER_MODEL = "gemini-4-hydrogen";
        const db = getOptionalDb();
        if (options.multiModelScannerAdapter) {
          const adapterRes = await options.multiModelScannerAdapter({
            cleanBase64,
            cleanMime,
            notes
          });
          const rawList = Array.isArray(adapterRes) ? adapterRes : Array.isArray(adapterRes?.models) ? adapterRes.models : Array.isArray(adapterRes?.rawModels) ? adapterRes.rawModels : [];
          const expanded2 = expandScannedModelsAndVariants(rawList);
          const enriched2 = await enrichMultiModelDuplicates(expanded2, db);
          return res.json({
            success: true,
            model: ORIGINAL_SCANNER_MODEL,
            detectedCount: enriched2.length,
            models: enriched2,
            message: enriched2.length > 0 ? `Detected ${enriched2.length} mobile catalog entry/entries for Super Admin review.` : "No readable mobile models were detected in this photo."
          });
        }
        const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
        if (!geminiApiKey) {
          return res.status(503).json({
            error: {
              message: "Multi-Model AI Scanner is currently unavailable (server GEMINI_API_KEY is not configured)."
            }
          });
        }
        const ai = new import_genai2.GoogleGenAI({
          apiKey: geminiApiKey,
          httpOptions: { headers: { "User-Agent": "aistudio-build" } }
        });
        const promptText = `Analyze this photograph for KING SHOP Mobile Master Catalog intake.
Extract EVERY readable mobile phone model shown in this photo (devices, retail boxes, distributor sheets, price cards, display shelves).
STRICT ACCURACY RULES:
1. Never invent, guess, or estimate price, stock, PTA approval status, sealed/new condition, or warranty period.
2. NEVER output prices or stock counts.
3. If a single mobile model has multiple RAM/Storage variants visible (e.g. "8GB/128GB" and "8GB/256GB"), put each distinct combination as an object inside that model's "variants" array so each variant becomes a separate catalog draft record.
4. For any specification NOT explicitly printed or visible in the image (modelNumber, ram, storage, color, display, camera, battery, processor, os, network, warranty), you MUST return the exact string "Not Verified".
5. Set "ptaStatus" to "official_pta_approved" or "non_pta" ONLY if explicitly printed on an official label, otherwise return "needs_verification".
6. Set "condition" to "new" ONLY if clearly sealed retail packaging is visible, "used" ONLY if visible wear/unboxed used condition is shown, otherwise return "needs_verification".
${notes ? `Super Admin photo context: "${notes}"` : ""}`;
        const requestStartedAt = Date.now();
        const TOTAL_SCAN_BUDGET_MS = 5e4;
        const callGeminiMultiWithRetry = async () => {
          const retryDelaysMs = [600, 1400];
          let lastErr;
          for (let attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
            const remainingBudgetMs = TOTAL_SCAN_BUDGET_MS - (Date.now() - requestStartedAt);
            if (remainingBudgetMs < 3e3) {
              throw lastErr || Object.assign(new Error("Multi-Model AI scanner request timed out."), {
                status: 504,
                name: "TimeoutError"
              });
            }
            const attemptTimeoutMs = Math.min(28e3, remainingBudgetMs);
            try {
              return await ai.models.generateContent({
                model: ORIGINAL_SCANNER_MODEL,
                contents: [
                  {
                    role: "user",
                    parts: [
                      {
                        inlineData: {
                          mimeType: cleanMime,
                          data: cleanBase64
                        }
                      },
                      {
                        text: promptText
                      }
                    ]
                  }
                ],
                config: {
                  responseMimeType: "application/json",
                  thinkingConfig: { thinkingBudget: 0 },
                  abortSignal: AbortSignal.timeout(attemptTimeoutMs),
                  responseSchema: {
                    type: import_genai2.Type.OBJECT,
                    properties: {
                      models: {
                        type: import_genai2.Type.ARRAY,
                        items: {
                          type: import_genai2.Type.OBJECT,
                          properties: {
                            brand: { type: import_genai2.Type.STRING },
                            model: { type: import_genai2.Type.STRING },
                            modelNumber: { type: import_genai2.Type.STRING },
                            ram: { type: import_genai2.Type.STRING },
                            storage: { type: import_genai2.Type.STRING },
                            color: { type: import_genai2.Type.STRING },
                            display: { type: import_genai2.Type.STRING },
                            camera: { type: import_genai2.Type.STRING },
                            battery: { type: import_genai2.Type.STRING },
                            processor: { type: import_genai2.Type.STRING },
                            os: { type: import_genai2.Type.STRING },
                            network: { type: import_genai2.Type.STRING },
                            ptaStatus: {
                              type: import_genai2.Type.STRING,
                              enum: ["official_pta_approved", "non_pta", "needs_verification"]
                            },
                            condition: {
                              type: import_genai2.Type.STRING,
                              enum: ["new", "used", "needs_verification"]
                            },
                            warranty: { type: import_genai2.Type.STRING },
                            sourceConfidence: {
                              type: import_genai2.Type.STRING,
                              enum: ["high", "medium", "low"]
                            },
                            notes: { type: import_genai2.Type.STRING },
                            variants: {
                              type: import_genai2.Type.ARRAY,
                              items: {
                                type: import_genai2.Type.OBJECT,
                                properties: {
                                  ram: { type: import_genai2.Type.STRING },
                                  storage: { type: import_genai2.Type.STRING },
                                  variant: { type: import_genai2.Type.STRING },
                                  color: { type: import_genai2.Type.STRING }
                                }
                              }
                            }
                          },
                          required: ["brand", "model"]
                        }
                      }
                    },
                    required: ["models"]
                  }
                }
              });
            } catch (err) {
              lastErr = err;
              const status = Number(err?.status || err?.code || 0);
              const isTransient = status === 503 || status === 429;
              if (!isTransient || attempt >= retryDelaysMs.length) {
                throw err;
              }
              const delayMs = retryDelaysMs[attempt];
              if (TOTAL_SCAN_BUDGET_MS - (Date.now() - requestStartedAt) <= delayMs + 3e3) {
                throw err;
              }
              await new Promise((resolve) => setTimeout(resolve, delayMs));
            }
          }
          throw lastErr;
        };
        const aiResponse = await callGeminiMultiWithRetry();
        const rawText = aiResponse?.text || "";
        if (!rawText.trim()) {
          return res.status(502).json({
            error: {
              message: "Multi-Model AI scanner returned an empty response. Please try another photo."
            }
          });
        }
        let parsed;
        try {
          parsed = JSON.parse(rawText);
        } catch {
          return res.status(502).json({
            error: {
              message: "Multi-Model AI scanner returned invalid structured output. Please try again."
            }
          });
        }
        const rawModels = Array.isArray(parsed?.models) ? parsed.models : [];
        const expanded = expandScannedModelsAndVariants(rawModels);
        const enriched = await enrichMultiModelDuplicates(expanded, db);
        return res.json({
          success: true,
          model: ORIGINAL_SCANNER_MODEL,
          detectedCount: enriched.length,
          models: enriched,
          message: enriched.length > 0 ? `Detected ${enriched.length} mobile catalog entry/entries for Super Admin review.` : "No readable mobile models were detected in this photo."
        });
      } catch (err) {
        const providerStatus = Number(err?.status || err?.code || 0);
        const rawErrMsg = String(err?.message || err || "");
        const safeRawMessage = extractAiScanApiErrorMessage(err, providerStatus || 500);
        console.error("[Multi-Model AI Scanner Error]:", scrubAiScannerSecrets(safeRawMessage));
        if (/unexpected token .* is not valid json/i.test(rawErrMsg) || /an error occurred with your application/i.test(rawErrMsg)) {
          return res.status(502).json({
            error: {
              message: "Multi-Model AI scanner upstream service returned an invalid response. Please try again shortly."
            }
          });
        }
        if (providerStatus === 400 || safeRawMessage.includes("API_KEY_INVALID")) {
          return res.status(400).json({
            error: {
              providerStatus: 400,
              message: "Multi-Model AI scanner request rejected (HTTP 400). Verify photo format and GEMINI_API_KEY configuration."
            }
          });
        }
        if (providerStatus === 403 || safeRawMessage.includes("PERMISSION_DENIED")) {
          return res.status(403).json({
            error: {
              providerStatus: 403,
              message: "AI provider permission denied (HTTP 403). Verify server GEMINI_API_KEY permissions."
            }
          });
        }
        if (providerStatus === 404) {
          return res.status(502).json({
            error: {
              providerStatus: 404,
              message: "Configured Gemini scanner model is currently unavailable on the AI provider."
            }
          });
        }
        if (providerStatus === 429) {
          return res.status(429).json({
            error: {
              providerStatus: 429,
              message: "Multi-Model AI scanner quota / rate limit reached (HTTP 429). Please wait and try again."
            }
          });
        }
        if (err?.name === "AbortError" || err?.name === "TimeoutError" || providerStatus === 504) {
          return res.status(504).json({
            error: {
              providerStatus: 504,
              message: "Multi-Model AI scanner request timed out (HTTP 504). Please try again with a clearer or smaller photo."
            }
          });
        }
        if (providerStatus === 503) {
          return res.status(503).json({
            error: {
              providerStatus: 503,
              message: "Multi-Model AI scanner is temporarily busy due to high demand (HTTP 503). Please retry shortly."
            }
          });
        }
        return res.status(502).json({
          error: {
            message: scrubAiScannerSecrets(safeRawMessage) || "Multi-Model AI scanner processing failed. Please try again."
          }
        });
      }
    }
  );
  app.get(
    "/api/shop/admin/scanned-catalog-models",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    async (req, res) => {
      try {
        const caller = req.user;
        if (!caller || caller.email !== "waqaahmad1230@gmail.com" || caller.emailVerified !== true) {
          return res.status(403).json({
            error: { message: "Access denied. Verified Super Admin privileges required." }
          });
        }
        const db = getDb();
        const snap = await db.collection(MOBILE_SCANNED_MODELS_COLLECTION).get();
        const rawRecords = snap.docs.map((d) => {
          const data = d.data() || {};
          return {
            tempId: d.id,
            savedId: d.id,
            brand: cleanMultiModelField(data.brand, 80),
            model: cleanMultiModelField(data.model, 120),
            modelNumber: cleanMultiModelField(data.modelNumber, 60),
            variant: cleanMultiModelField(data.variant, 80),
            ram: cleanMultiModelField(data.ram, 40),
            storage: cleanMultiModelField(data.storage, 40),
            ramVariants: Array.isArray(data.ramVariants) ? data.ramVariants.map(String) : [cleanMultiModelField(data.ram, 40)],
            storageVariants: Array.isArray(data.storageVariants) ? data.storageVariants.map(String) : [cleanMultiModelField(data.storage, 40)],
            color: cleanMultiModelField(data.color, 60),
            display: cleanMultiModelField(data.display, 140),
            camera: cleanMultiModelField(data.camera, 140),
            battery: cleanMultiModelField(data.battery, 100),
            processor: cleanMultiModelField(data.processor, 120),
            os: cleanMultiModelField(data.os, 80),
            network: cleanMultiModelField(data.network, 80),
            ptaStatus: data.ptaStatus === "official_pta_approved" || data.ptaStatus === "non_pta" ? data.ptaStatus : "needs_verification",
            condition: data.condition === "new" || data.condition === "used" ? data.condition : "needs_verification",
            warranty: cleanMultiModelField(data.warranty, 100),
            notes: typeof data.notes === "string" ? data.notes : "",
            sourceConfidence: data.sourceConfidence === "high" || data.sourceConfidence === "low" ? data.sourceConfidence : "medium",
            fieldsNeedingVerification: Array.isArray(data.fieldsNeedingVerification) ? data.fieldsNeedingVerification.map(String) : [],
            duplicateStatus: data.duplicateStatus || {
              isDuplicate: false,
              isInLocal55: false,
              isInPermanentMaster: false,
              isInKingShop: false,
              isInPreviouslyScanned: false
            },
            createdAt: typeof data.createdAt === "string" ? data.createdAt : "",
            createdByEmail: typeof data.createdByEmail === "string" ? data.createdByEmail : ""
          };
        }).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
        return res.json({
          success: true,
          count: rawRecords.length,
          models: rawRecords
        });
      } catch (err) {
        return res.status(500).json({
          error: {
            message: scrubAiScannerSecrets(err?.message || "Failed to load scanned catalog models.")
          }
        });
      }
    }
  );
  app.post(
    "/api/shop/admin/save-scanned-catalog-models",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    aiScanJsonParser,
    async (req, res) => {
      try {
        const caller = req.user;
        if (!caller || caller.email !== "waqaahmad1230@gmail.com" || caller.emailVerified !== true) {
          return res.status(403).json({
            error: { message: "Access denied. Verified Super Admin privileges required." }
          });
        }
        const incomingList = Array.isArray(req.body?.models) ? req.body.models : [];
        if (incomingList.length === 0 || incomingList.length > 50) {
          return res.status(400).json({
            error: { message: "Provide between 1 and 50 reviewed catalog model records to save." }
          });
        }
        const sanitizedRecords = [];
        for (let i = 0; i < incomingList.length; i++) {
          const raw = incomingList[i];
          if (!raw || typeof raw !== "object") continue;
          const brand = cleanMultiModelField(raw.brand, 80);
          const model = cleanMultiModelField(raw.model, 120);
          if (brand === NOT_VERIFIED_LABEL && model === NOT_VERIFIED_LABEL) {
            return res.status(400).json({
              error: { message: `Row #${i + 1} requires at least a readable Brand or Model name.` }
            });
          }
          const ram = cleanMultiModelField(raw.ram, 40);
          const storage = cleanMultiModelField(raw.storage, 40);
          const variant = raw.variant && cleanMultiModelField(raw.variant, 80) !== NOT_VERIFIED_LABEL ? cleanMultiModelField(raw.variant, 80) : [ram !== NOT_VERIFIED_LABEL ? ram : "", storage !== NOT_VERIFIED_LABEL ? storage : ""].filter(Boolean).join(" / ") || NOT_VERIFIED_LABEL;
          const baseFields = {
            modelNumber: cleanMultiModelField(raw.modelNumber, 60),
            ram,
            storage,
            color: cleanMultiModelField(raw.color, 60),
            display: cleanMultiModelField(raw.display, 140),
            camera: cleanMultiModelField(raw.camera, 140),
            battery: cleanMultiModelField(raw.battery, 100),
            processor: cleanMultiModelField(raw.processor, 120),
            os: cleanMultiModelField(raw.os, 80),
            network: cleanMultiModelField(raw.network, 80),
            ptaStatus: raw.ptaStatus === "official_pta_approved" || raw.ptaStatus === "non_pta" ? raw.ptaStatus : "needs_verification",
            condition: raw.condition === "new" || raw.condition === "used" ? raw.condition : "needs_verification",
            warranty: cleanMultiModelField(raw.warranty, 100)
          };
          sanitizedRecords.push({
            tempId: String(raw.tempId || `scan-${i}`),
            brand,
            model,
            variant,
            ramVariants: ram !== NOT_VERIFIED_LABEL ? [ram] : [NOT_VERIFIED_LABEL],
            storageVariants: storage !== NOT_VERIFIED_LABEL ? [storage] : [NOT_VERIFIED_LABEL],
            ...baseFields,
            notes: typeof raw.notes === "string" ? raw.notes.trim().slice(0, 300) : "",
            sourceConfidence: raw.sourceConfidence === "high" || raw.sourceConfidence === "low" ? raw.sourceConfidence : "medium",
            fieldsNeedingVerification: computeMultiModelVerificationFields(baseFields),
            duplicateStatus: {
              isDuplicate: false,
              isInLocal55: false,
              isInPermanentMaster: false,
              isInKingShop: false,
              isInPreviouslyScanned: false
            }
          });
        }
        if (sanitizedRecords.length === 0) {
          return res.status(400).json({
            error: { message: "No valid scanned catalog records found in request." }
          });
        }
        const db = getDb();
        const nowIso = getNow().toISOString();
        const enriched = await enrichMultiModelDuplicates(sanitizedRecords, db);
        const savedIds = [];
        const savedModels = [];
        const skippedDuplicates = [];
        for (const item of enriched) {
          const docKey = slugifyToken(
            `${item.brand}-${item.model}-${item.ram !== NOT_VERIFIED_LABEL ? item.ram : "noram"}-${item.storage !== NOT_VERIFIED_LABEL ? item.storage : "nostorage"}`
          ).slice(0, 72);
          const docId = `scan_${docKey || Date.now()}`;
          const ref = db.collection(MOBILE_SCANNED_MODELS_COLLECTION).doc(docId);
          const existingSnap = await ref.get();
          if (existingSnap.exists) {
            skippedDuplicates.push({
              tempId: item.tempId,
              label: `${item.brand} ${item.model} (${item.variant})`,
              reason: "Already exists in scanned catalog drafts."
            });
            continue;
          }
          const payloadToSave = {
            brand: item.brand,
            model: item.model,
            modelNumber: item.modelNumber,
            variant: item.variant,
            ram: item.ram,
            storage: item.storage,
            ramVariants: item.ramVariants,
            storageVariants: item.storageVariants,
            color: item.color,
            display: item.display,
            camera: item.camera,
            battery: item.battery,
            processor: item.processor,
            os: item.os,
            network: item.network,
            ptaStatus: item.ptaStatus,
            condition: item.condition,
            warranty: item.warranty,
            notes: item.notes,
            sourceConfidence: item.sourceConfidence,
            fieldsNeedingVerification: item.fieldsNeedingVerification,
            duplicateStatus: item.duplicateStatus,
            status: "scanned_draft_review",
            createdAt: nowIso,
            updatedAt: nowIso,
            createdByEmail: caller.email || "",
            createdByUid: caller.uid || ""
          };
          await ref.set(payloadToSave);
          savedIds.push(docId);
          savedModels.push({
            ...item,
            savedId: docId,
            tempId: docId,
            createdAt: nowIso,
            createdByEmail: caller.email || ""
          });
        }
        const auditRef = db.collection(ADMIN_AUDIT_COLLECTION).doc(`multi_scan_save_${Date.now()}_${(0, import_node_crypto2.randomBytes)(3).toString("hex")}`);
        await auditRef.set({
          action: "multi_model_scan_saved",
          savedCount: savedIds.length,
          skippedDuplicateCount: skippedDuplicates.length,
          savedIds,
          adminEmail: caller.email || "",
          adminUid: caller.uid || "",
          createdAt: nowIso
        });
        return res.json({
          success: true,
          savedCount: savedModels.length,
          skippedDuplicateCount: skippedDuplicates.length,
          skippedDuplicates,
          savedModels,
          message: savedModels.length > 0 ? `Saved ${savedModels.length} scanned catalog draft(s) for review.` : "All submitted entries already existed in scanned catalog drafts."
        });
      } catch (err) {
        return res.status(500).json({
          error: {
            message: scrubAiScannerSecrets(err?.message || "Failed to save scanned catalog models.")
          }
        });
      }
    }
  );
  app.delete(
    "/api/shop/admin/scanned-catalog-models/:id",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    async (req, res) => {
      try {
        const caller = req.user;
        if (!caller || caller.email !== "waqaahmad1230@gmail.com" || caller.emailVerified !== true) {
          return res.status(403).json({
            error: { message: "Access denied. Verified Super Admin privileges required." }
          });
        }
        const id = String(req.params?.id || "").trim();
        if (!id) {
          return res.status(400).json({ error: { message: "Scanned model ID is required." } });
        }
        const db = getDb();
        await db.collection(MOBILE_SCANNED_MODELS_COLLECTION).doc(id).delete();
        return res.json({ success: true, deletedId: id });
      } catch (err) {
        return res.status(500).json({
          error: {
            message: scrubAiScannerSecrets(err?.message || "Failed to delete scanned model draft.")
          }
        });
      }
    }
  );
  registerMobileDiscoveryRoutes({
    app,
    getDb,
    getNow,
    authenticateFirebaseToken,
    requireSuperAdmin,
    generalApiRateLimiter,
    mobileDiscoveryAdapter: options.mobileDiscoveryAdapter,
    photoDiscoveryAdapter: options.photoDiscoveryAdapter
  });
  const WEB_CAROUSELS_COLLECTION = "king_shop_web_carousels";
  const WEB_CAROUSELS_CONFIG_DOC_ID = "config";
  const webCarouselsJsonParser = import_express2.default.json({ limit: "512kb" });
  app.get("/api/shop/web-carousels", generalApiRateLimiter, async (_req, res) => {
    try {
      const db = getDb();
      const snap = await db.collection(WEB_CAROUSELS_COLLECTION).doc(WEB_CAROUSELS_CONFIG_DOC_ID).get();
      if (snap.exists && snap.data()) {
        const sanitized = sanitizeWebCarouselSystemState(snap.data());
        const published = filterPublishedWebCarouselState(sanitized);
        res.setHeader("Cache-Control", "no-store");
        return res.json({
          success: true,
          source: "firestore",
          data: published
        });
      }
      const fallback = filterPublishedWebCarouselState(createDefaultWebCarouselSystemState());
      res.setHeader("Cache-Control", "no-store");
      return res.json({
        success: true,
        source: "default",
        data: fallback
      });
    } catch {
      const fallback = filterPublishedWebCarouselState(createDefaultWebCarouselSystemState());
      return res.json({
        success: true,
        source: "default",
        data: fallback
      });
    }
  });
  app.get(
    "/api/shop/admin/web-carousels",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    async (req, res) => {
      try {
        const caller = req.user;
        if (!caller || caller.email !== "waqaahmad1230@gmail.com" || caller.emailVerified !== true) {
          return res.status(403).json({
            error: { message: "Access denied. Verified Super Admin privileges required." }
          });
        }
        const db = getDb();
        const snap = await db.collection(WEB_CAROUSELS_COLLECTION).doc(WEB_CAROUSELS_CONFIG_DOC_ID).get();
        if (snap.exists && snap.data()) {
          return res.json({
            success: true,
            source: "firestore",
            data: sanitizeWebCarouselSystemState(snap.data())
          });
        }
        return res.json({
          success: true,
          source: "default",
          data: createDefaultWebCarouselSystemState()
        });
      } catch (err) {
        return res.status(500).json({
          error: {
            message: scrubAiScannerSecrets(err?.message || "Failed to load Web-Style Carousel configuration.")
          }
        });
      }
    }
  );
  app.put(
    "/api/shop/admin/web-carousels",
    generalApiRateLimiter,
    authenticateFirebaseToken,
    requireSuperAdmin,
    webCarouselsJsonParser,
    async (req, res) => {
      try {
        const caller = req.user;
        if (!caller || caller.email !== "waqaahmad1230@gmail.com" || caller.emailVerified !== true) {
          return res.status(403).json({
            error: { message: "Access denied. Verified Super Admin privileges required." }
          });
        }
        const rawPayload = req.body;
        if (!rawPayload || typeof rawPayload !== "object" || !Array.isArray(rawPayload.carousels) || !Array.isArray(rawPayload.pages)) {
          return res.status(400).json({
            error: { message: "Invalid Web Carousel payload. Expected carousels and pages arrays." }
          });
        }
        const serializedCheck = JSON.stringify(rawPayload).toLowerCase();
        if (serializedCheck.includes('"blob:')) {
          return res.status(400).json({
            error: {
              message: "Temporary blob: URLs cannot be saved permanently. Wait for Cloudinary upload completion."
            }
          });
        }
        const nowIso = getNow().toISOString();
        const sanitized = sanitizeWebCarouselSystemState({
          ...rawPayload,
          updatedAt: nowIso
        });
        const db = getDb();
        await db.collection(WEB_CAROUSELS_COLLECTION).doc(WEB_CAROUSELS_CONFIG_DOC_ID).set({
          ...sanitized,
          updatedByEmail: caller.email || "",
          updatedByUid: caller.uid || ""
        });
        const auditRef = db.collection(ADMIN_AUDIT_COLLECTION).doc(`web_carousels_${Date.now()}_${(0, import_node_crypto2.randomBytes)(3).toString("hex")}`);
        await auditRef.set({
          action: "web_carousels_updated",
          carouselCount: sanitized.carousels.length,
          pageCount: sanitized.pages.length,
          adminEmail: caller.email || "",
          adminUid: caller.uid || "",
          createdAt: nowIso
        });
        return res.json({
          success: true,
          data: sanitized
        });
      } catch (err) {
        return res.status(500).json({
          error: {
            message: scrubAiScannerSecrets(err?.message || "Failed to save Web-Style Carousel configuration.")
          }
        });
      }
    }
  );
  return {
    resetRateLimiter: mutationRateLimiter.reset
  };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  AI_SCAN_RATE_LIMIT_MAX_SCANS,
  AI_SCAN_RATE_LIMIT_REDIS_KEY_PREFIX,
  AI_SCAN_RATE_LIMIT_WINDOW_MS,
  AI_SCAN_SLIDING_WINDOW_LUA,
  DEFAULT_KING_SHOP_SETTINGS,
  KING_MEMORY_SYMBOLS,
  KING_QUIZ_BANK,
  KING_SHOP_OWNER_WHATSAPP,
  RESERVATION_TTL_MS,
  addCalendarDays,
  calendarDaysBetween,
  computeScratchSegments,
  computeSpinSegments,
  generateMemoryDeck,
  generateScratchGrid,
  generateSolvablePuzzleBoard,
  getIsoWeekKey,
  getNextUtcMidnightIso,
  getPreviousServerDateKey,
  getServerDateKey,
  isValidTimeZone,
  normalizeCouponView,
  registerKingShopRoutes,
  resolveCouponDiscountAmount,
  shuffleQuizOptions,
  verifyPuzzleMoves
});
