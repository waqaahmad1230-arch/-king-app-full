import { createHash, createPublicKey, randomBytes, verify as cryptoVerify } from 'node:crypto';
import express from 'express';
import type { Express, NextFunction, Request, RequestHandler, Response } from 'express';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import type { Firestore } from 'firebase-admin/firestore';
import { fulfillCubeShooterSsvCallback } from './cubeShooterBackend';
import { fulfillCube200SsvCallback } from './cube200Backend';

export const KING_PLAY_FIRESTORE_DB_ID = 'ai-studio-king-4e115b8f-6ca5-4501-8ff0-73c2c7c21a47';
export const GOOGLE_ADMOB_VERIFIER_KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';
export const OFFICIAL_TEST_REWARDED_AD_UNIT_ID = 'ca-app-pub-3940256099942544/5224354917';
export const ALLOWED_KING_PLAY_BENEFITS = ['hint', 'undo', 'reveal_clue'] as const;
export const KING_PLAY_RATE_LIMIT_TTL_GRACE_MS = 5 * 60 * 1000;

export const KING_PLAY_QUOTA_BOUNDS = {
  dailyLimitPerUser: { min: 1, max: 50, default: 10 },
  hintDailyLimit: { min: 1, max: 20, default: 3 },
  undoDailyLimit: { min: 1, max: 20, default: 2 },
  revealDailyLimit: { min: 1, max: 20, default: 1 },
  totalDailyBenefits: { min: 1, max: 50, default: 5 },
  maxBenefitsPerSession: { min: 1, max: 20, default: 3 },
} as const;

export class KingPlayConfigError extends Error {
  public readonly statusCode = 503;
  public readonly code = 'CONFIG_UNAVAILABLE' as const;

  constructor(message = 'KING PLAY configuration is currently unavailable.') {
    super(message);
    this.name = 'KingPlayConfigError';
  }
}

/**
 * Existing KING SHOP coin-earning game IDs are strictly isolated and forbidden
 * from ever being registered as KING PLAY practice games or receiving ad benefits.
 */
export const KING_PLAY_FORBIDDEN_COIN_GAMES = ['spin', 'quiz', 'puzzle', 'memory', 'scratch'] as const;
const FORBIDDEN_COIN_GAME_SET = new Set<string>(KING_PLAY_FORBIDDEN_COIN_GAMES);

export type KingPlayBenefitType = (typeof ALLOWED_KING_PLAY_BENEFITS)[number];

export interface KingPlayVerifiedUser {
  uid: string;
  email?: string;
  emailVerified?: boolean;
  name?: string;
}

export interface AdMobVerifierKey {
  keyId: number | string;
  pem: string;
  base64?: string;
}

export interface KingPlaySettings {
  enabled: boolean;
  killSwitchActive: boolean;
  rewardedAdsEnabled?: boolean;
  androidWrapperOnly: boolean;
  testModeOnly: boolean;
  allowedAdUnitIds: string[];
  allowedPracticeGameIds: string[];
  enabledBenefits: {
    hint: boolean;
    undo: boolean;
    reveal_clue: boolean;
    practice_boost: false;
  };
  dailyLimitPerUser: number;
  hintDailyLimit: number;
  undoDailyLimit: number;
  revealDailyLimit: number;
  totalDailyBenefits: number;
  maxBenefitsPerSession: number;
  cooldownSeconds: number;
  intentTtlSeconds: number;
  benefitTtlSeconds: number;
  practiceSessionTtlSeconds: number;
  ssvMaxTimestampSkewMs: number;
  timezone: string;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_KING_PLAY_SETTINGS: KingPlaySettings = {
  enabled: true,
  killSwitchActive: false,
  rewardedAdsEnabled: true,
  androidWrapperOnly: true,
  testModeOnly: true,
  allowedAdUnitIds: [OFFICIAL_TEST_REWARDED_AD_UNIT_ID],
  // Fail-closed by default: no games allowlisted until explicitly configured by Super Admin
  allowedPracticeGameIds: [],
  enabledBenefits: {
    hint: true,
    undo: true,
    reveal_clue: true,
    practice_boost: false,
  },
  dailyLimitPerUser: KING_PLAY_QUOTA_BOUNDS.dailyLimitPerUser.default,
  hintDailyLimit: KING_PLAY_QUOTA_BOUNDS.hintDailyLimit.default,
  undoDailyLimit: KING_PLAY_QUOTA_BOUNDS.undoDailyLimit.default,
  revealDailyLimit: KING_PLAY_QUOTA_BOUNDS.revealDailyLimit.default,
  totalDailyBenefits: KING_PLAY_QUOTA_BOUNDS.totalDailyBenefits.default,
  maxBenefitsPerSession: KING_PLAY_QUOTA_BOUNDS.maxBenefitsPerSession.default,
  cooldownSeconds: 60,
  intentTtlSeconds: 600,
  benefitTtlSeconds: 3600,
  practiceSessionTtlSeconds: 3600,
  ssvMaxTimestampSkewMs: 15 * 60 * 1000,
  timezone: 'UTC',
};

export interface KingPlaySecurityAlert {
  id: string;
  eventType: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  createdAt: string;
  lastSeenAt?: string;
  summary: string;
  eventId?: string;
  uid?: string;
  occurrenceCount: number;
  status: 'active' | 'acknowledged';
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  dedupKey: string;
}

export interface KingPlayRouteOptions {
  dbOverride?: Firestore;
  nowProvider?: () => Date;
  verifierKeysFetcher?: () => Promise<{ keys: AdMobVerifierKey[]; cacheTtlMs?: number }>;
  verifierKeysUrl?: string;
  staleKeyGraceMs?: number;
  ssvLimiterMaxRequests?: number;
  ssvLimiterMaxEntries?: number;
  intentLimiterMaxRequests?: number;
  alertFloodMaxWritesPerWindow?: number;
  alertFloodMaxNewDocsPerWindow?: number;
  criticalAlertFloodMaxWritesPerWindow?: number;
  criticalAlertFloodMaxNewDocsPerWindow?: number;
  publicSsvAlertFloodMaxWritesPerWindow?: number;
  publicSsvAlertFloodMaxNewDocsPerWindow?: number;
  alertFloodWindowMs?: number;
  alertDedupWindowMs?: number;
  generalLimiterMaxRequests?: number;
}

const VALID_AD_UNIT_REGEX = /^ca-app-pub-\d{10,20}\/\d{6,16}$/;
const SAFE_ID_REGEX = /^[a-zA-Z0-9_.-]{1,64}$/;
const SAFE_DOC_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export type KingPlayAlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';
export type KingPlayAlertQuotaPool = 'normal' | 'critical' | 'public_ssv';

const SERVER_ALERT_SEVERITY_BY_EVENT_TYPE: Readonly<Record<string, KingPlayAlertSeverity>> = Object.freeze({
  emergency_stop_activated: 'CRITICAL',
  admob_verifier_key_error: 'CRITICAL',
  configuration_failure: 'CRITICAL',
  ssv_binding_mismatch: 'CRITICAL',
  ssv_ad_unit_mismatch: 'CRITICAL',
  unauthorized_admin_access: 'CRITICAL',
  ssv_invalid_signature: 'WARNING',
  ssv_malformed_callback: 'WARNING',
  ssv_unknown_key: 'WARNING',
  ssv_replay_attempt: 'WARNING',
  ssv_rate_limit_exceeded: 'WARNING',
  abnormal_request_burst: 'WARNING',
  quota_abuse: 'WARNING',
  unauthenticated_admin_access: 'WARNING',
});

export function resolveServerAlertSeverity(eventType: unknown): KingPlayAlertSeverity {
  const key = typeof eventType === 'string' ? eventType.trim() : '';
  return SERVER_ALERT_SEVERITY_BY_EVENT_TYPE[key] || 'WARNING';
}

export function resolveAlertQuotaPool(eventType: unknown): KingPlayAlertQuotaPool {
  const key = typeof eventType === 'string' ? eventType.trim() : '';
  if (key === 'ssv_invalid_signature') {
    return 'public_ssv';
  }
  return resolveServerAlertSeverity(key) === 'CRITICAL' ? 'critical' : 'normal';
}

function computeRateLimitExpireAt(expiresAtMs: number): Timestamp {
  return Timestamp.fromMillis(expiresAtMs + KING_PLAY_RATE_LIMIT_TTL_GRACE_MS);
}

const SSV_REQUIRED_SIGNED_KEYS = new Set([
  'ad_unit',
  'custom_data',
  'reward_amount',
  'timestamp',
  'transaction_id',
  'user_id',
]);
const SSV_ALLOWED_KEYS = new Set([
  'ad_network',
  'ad_unit',
  'custom_data',
  'reward_amount',
  'reward_item',
  'timestamp',
  'transaction_id',
  'user_id',
  'signature',
  'key_id',
]);

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val && typeof val === 'object' && !Array.isArray(val));
}

function isValidTimeZone(tz: string): boolean {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function getKingPlayDateKey(now = new Date(), timeZone = 'UTC'): string {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value || '1970';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

export function sanitizeSafeGameId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || !SAFE_ID_REGEX.test(trimmed)) return '';
  return trimmed.toLowerCase();
}

export function sanitizeSafeDocId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || !SAFE_DOC_ID_REGEX.test(trimmed)) return '';
  return trimmed;
}

export function isForbiddenCoinGame(gameId: string): boolean {
  const normalized = String(gameId || '').trim().toLowerCase();
  if (!normalized) return false;
  return FORBIDDEN_COIN_GAME_SET.has(normalized);
}

export function isPracticeGameAllowed(
  gameId: string,
  settings: KingPlaySettings
): { ok: true } | { ok: false; status: number; code: string; message: string } {
  const canonicalId = sanitizeSafeGameId(gameId);
  if (!canonicalId) {
    return { ok: false, status: 400, code: 'INVALID_GAME_ID', message: 'Valid gameId is required.' };
  }
  if (isForbiddenCoinGame(canonicalId)) {
    return {
      ok: false,
      status: 403,
      code: 'COIN_GAME_FORBIDDEN',
      message: 'KING SHOP coin-earning games are strictly prohibited in KING PLAY.',
    };
  }
  const normalizedAllowlist = settings.allowedPracticeGameIds
    .map((id) => sanitizeSafeGameId(id))
    .filter(Boolean);
  if (!normalizedAllowlist.includes(canonicalId)) {
    return {
      ok: false,
      status: 403,
      code: 'GAME_NOT_ALLOWLISTED',
      message: 'Game is not allowlisted for KING PLAY practice sessions.',
    };
  }
  return { ok: true };
}

export function isValidBenefitType(raw: unknown): raw is KingPlayBenefitType {
  return typeof raw === 'string' && (ALLOWED_KING_PLAY_BENEFITS as readonly string[]).includes(raw);
}

export function extractNumericAdUnitSlot(adUnitId: string): string {
  const slashIdx = adUnitId.indexOf('/');
  if (slashIdx < 0) return '';
  return adUnitId.slice(slashIdx + 1).trim();
}

export function isAdUnitMatch(callbackAdUnit: string, expectedFullAdUnitId: string): boolean {
  const cleanCallback = String(callbackAdUnit || '').trim();
  const cleanExpected = String(expectedFullAdUnitId || '').trim();
  if (!cleanCallback || !cleanExpected) return false;
  if (cleanCallback === cleanExpected) return true;
  const numericSlot = extractNumericAdUnitSlot(cleanExpected);
  return Boolean(numericSlot && /^\d{6,16}$/.test(cleanCallback) && cleanCallback === numericSlot);
}

export function validateStoredKingPlaySettings(raw: unknown): KingPlaySettings {
  if (!isPlainObject(raw)) {
    throw new KingPlayConfigError('Stored KING PLAY settings must be a plain object.');
  }

  // Core master switches must be present as explicit booleans in persisted documents
  if (typeof raw.enabled !== 'boolean') {
    throw new KingPlayConfigError('Invalid or missing boolean "enabled" in KING PLAY settings.');
  }
  if (typeof raw.killSwitchActive !== 'boolean') {
    throw new KingPlayConfigError('Invalid or missing boolean "killSwitchActive" in KING PLAY settings.');
  }

  for (const optionalBool of ['rewardedAdsEnabled', 'androidWrapperOnly', 'testModeOnly'] as const) {
    if (raw[optionalBool] !== undefined && typeof raw[optionalBool] !== 'boolean') {
      throw new KingPlayConfigError(`Invalid boolean "${optionalBool}" in KING PLAY settings.`);
    }
  }

  const base = structuredClone(DEFAULT_KING_PLAY_SETTINGS);
  base.enabled = raw.enabled;
  base.killSwitchActive = raw.killSwitchActive;
  if (typeof raw.rewardedAdsEnabled === 'boolean') base.rewardedAdsEnabled = raw.rewardedAdsEnabled;
  if (typeof raw.androidWrapperOnly === 'boolean') base.androidWrapperOnly = raw.androidWrapperOnly;
  if (typeof raw.testModeOnly === 'boolean') base.testModeOnly = raw.testModeOnly;

  if (raw.allowedAdUnitIds !== undefined) {
    if (!Array.isArray(raw.allowedAdUnitIds) || raw.allowedAdUnitIds.length === 0 || raw.allowedAdUnitIds.length > 10) {
      throw new KingPlayConfigError('Malformed "allowedAdUnitIds" in KING PLAY settings.');
    }
    const cleanUnits: string[] = [];
    for (const unit of raw.allowedAdUnitIds) {
      if (typeof unit !== 'string') {
        throw new KingPlayConfigError('Non-string Ad Unit ID in KING PLAY settings.');
      }
      const trimmed = unit.trim();
      if (!VALID_AD_UNIT_REGEX.test(trimmed)) {
        throw new KingPlayConfigError('Invalid Ad Unit ID format in KING PLAY settings.');
      }
      if (base.testModeOnly && trimmed !== OFFICIAL_TEST_REWARDED_AD_UNIT_ID) {
        throw new KingPlayConfigError('Non-test Ad Unit ID disallowed while testModeOnly is active.');
      }
      cleanUnits.push(trimmed);
    }
    base.allowedAdUnitIds = Array.from(new Set(cleanUnits));
  } else if (base.testModeOnly) {
    base.allowedAdUnitIds = [OFFICIAL_TEST_REWARDED_AD_UNIT_ID];
  }

  if (raw.allowedPracticeGameIds !== undefined) {
    if (!Array.isArray(raw.allowedPracticeGameIds) || raw.allowedPracticeGameIds.length > 50) {
      throw new KingPlayConfigError('Malformed "allowedPracticeGameIds" in KING PLAY settings.');
    }
    const cleanGames: string[] = [];
    for (const rawId of raw.allowedPracticeGameIds) {
      const cleanId = sanitizeSafeGameId(rawId);
      if (!cleanId || isForbiddenCoinGame(cleanId)) {
        throw new KingPlayConfigError('Invalid or forbidden gameId in stored KING PLAY allowlist.');
      }
      cleanGames.push(cleanId);
    }
    base.allowedPracticeGameIds = Array.from(new Set(cleanGames));
  }

  if (raw.enabledBenefits !== undefined) {
    if (!isPlainObject(raw.enabledBenefits)) {
      throw new KingPlayConfigError('Malformed "enabledBenefits" in KING PLAY settings.');
    }
    if (
      raw.enabledBenefits.practice_boost !== undefined &&
      raw.enabledBenefits.practice_boost !== false
    ) {
      throw new KingPlayConfigError('Forbidden "practice_boost" flag enabled in stored KING PLAY settings.');
    }
    for (const key of ALLOWED_KING_PLAY_BENEFITS) {
      const v = raw.enabledBenefits[key];
      if (v !== undefined) {
        if (typeof v !== 'boolean') {
          throw new KingPlayConfigError(`Invalid boolean "enabledBenefits.${key}" in KING PLAY settings.`);
        }
        base.enabledBenefits[key] = v;
      }
    }
    base.enabledBenefits.practice_boost = false;
  }

  const strictIntFields: Array<{ key: keyof KingPlaySettings; min: number; max: number }> = [
    { key: 'dailyLimitPerUser', min: KING_PLAY_QUOTA_BOUNDS.dailyLimitPerUser.min, max: KING_PLAY_QUOTA_BOUNDS.dailyLimitPerUser.max },
    { key: 'hintDailyLimit', min: KING_PLAY_QUOTA_BOUNDS.hintDailyLimit.min, max: KING_PLAY_QUOTA_BOUNDS.hintDailyLimit.max },
    { key: 'undoDailyLimit', min: KING_PLAY_QUOTA_BOUNDS.undoDailyLimit.min, max: KING_PLAY_QUOTA_BOUNDS.undoDailyLimit.max },
    { key: 'revealDailyLimit', min: KING_PLAY_QUOTA_BOUNDS.revealDailyLimit.min, max: KING_PLAY_QUOTA_BOUNDS.revealDailyLimit.max },
    { key: 'totalDailyBenefits', min: KING_PLAY_QUOTA_BOUNDS.totalDailyBenefits.min, max: KING_PLAY_QUOTA_BOUNDS.totalDailyBenefits.max },
    { key: 'maxBenefitsPerSession', min: KING_PLAY_QUOTA_BOUNDS.maxBenefitsPerSession.min, max: KING_PLAY_QUOTA_BOUNDS.maxBenefitsPerSession.max },
    { key: 'cooldownSeconds', min: 0, max: 3600 },
    { key: 'intentTtlSeconds', min: 60, max: 1800 },
    { key: 'benefitTtlSeconds', min: 60, max: 86400 },
    { key: 'practiceSessionTtlSeconds', min: 60, max: 86400 },
    { key: 'ssvMaxTimestampSkewMs', min: 60_000, max: 3_600_000 },
  ];

  for (const { key, min, max } of strictIntFields) {
    const val = raw[key];
    if (val !== undefined) {
      if (typeof val !== 'number' || !Number.isInteger(val) || val < min || val > max) {
        throw new KingPlayConfigError(`Invalid integer range for "${String(key)}" in KING PLAY settings.`);
      }
      (base as any)[key] = val;
    }
  }

  if (raw.timezone !== undefined) {
    if (typeof raw.timezone !== 'string' || !isValidTimeZone(raw.timezone.trim())) {
      throw new KingPlayConfigError('Invalid timezone in stored KING PLAY settings.');
    }
    base.timezone = raw.timezone.trim();
  }

  if (raw.updatedAt !== undefined) {
    if (typeof raw.updatedAt !== 'string') {
      throw new KingPlayConfigError('Invalid "updatedAt" field in KING PLAY settings.');
    }
    base.updatedAt = raw.updatedAt;
  }
  if (raw.updatedBy !== undefined) {
    if (typeof raw.updatedBy !== 'string') {
      throw new KingPlayConfigError('Invalid "updatedBy" field in KING PLAY settings.');
    }
    base.updatedBy = raw.updatedBy;
  }

  return base;
}

export function mergeKingPlaySettings(raw: any): KingPlaySettings {
  if (!isPlainObject(raw)) {
    throw new KingPlayConfigError('Settings payload must be a plain object.');
  }
  const base = structuredClone(DEFAULT_KING_PLAY_SETTINGS);

  if (typeof raw.enabled === 'boolean') base.enabled = raw.enabled;
  if (typeof raw.killSwitchActive === 'boolean') base.killSwitchActive = raw.killSwitchActive;
  if (typeof raw.rewardedAdsEnabled === 'boolean') base.rewardedAdsEnabled = raw.rewardedAdsEnabled;
  if (typeof raw.androidWrapperOnly === 'boolean') base.androidWrapperOnly = raw.androidWrapperOnly;
  if (typeof raw.testModeOnly === 'boolean') base.testModeOnly = raw.testModeOnly;

  if (Array.isArray(raw.allowedAdUnitIds)) {
    const cleaned = raw.allowedAdUnitIds
      .map((id: unknown) => (typeof id === 'string' ? id.trim() : ''))
      .filter((id: string) => VALID_AD_UNIT_REGEX.test(id))
      .filter((id: string) => !base.testModeOnly || id === OFFICIAL_TEST_REWARDED_AD_UNIT_ID)
      .slice(0, 10);
    if (cleaned.length > 0) {
      base.allowedAdUnitIds = Array.from(new Set(cleaned));
    }
  }

  if (base.testModeOnly) {
    base.allowedAdUnitIds = [OFFICIAL_TEST_REWARDED_AD_UNIT_ID];
  }

  if (Array.isArray(raw.allowedPracticeGameIds)) {
    const cleanedGames = raw.allowedPracticeGameIds
      .map((id: unknown) => sanitizeSafeGameId(id))
      .filter((id: string) => Boolean(id) && !isForbiddenCoinGame(id))
      .slice(0, 50);
    base.allowedPracticeGameIds = Array.from(new Set(cleanedGames));
  }

  if (isPlainObject(raw.enabledBenefits)) {
    if (typeof raw.enabledBenefits.hint === 'boolean') {
      base.enabledBenefits.hint = raw.enabledBenefits.hint;
    }
    if (typeof raw.enabledBenefits.undo === 'boolean') {
      base.enabledBenefits.undo = raw.enabledBenefits.undo;
    }
    if (typeof raw.enabledBenefits.reveal_clue === 'boolean') {
      base.enabledBenefits.reveal_clue = raw.enabledBenefits.reveal_clue;
    }
    base.enabledBenefits.practice_boost = false;
  }

  if (raw.dailyLimitPerUser !== undefined) {
    base.dailyLimitPerUser = clampInt(
      raw.dailyLimitPerUser,
      base.dailyLimitPerUser,
      KING_PLAY_QUOTA_BOUNDS.dailyLimitPerUser.min,
      KING_PLAY_QUOTA_BOUNDS.dailyLimitPerUser.max
    );
  }
  if (raw.hintDailyLimit !== undefined) {
    base.hintDailyLimit = clampInt(
      raw.hintDailyLimit,
      base.hintDailyLimit,
      KING_PLAY_QUOTA_BOUNDS.hintDailyLimit.min,
      KING_PLAY_QUOTA_BOUNDS.hintDailyLimit.max
    );
  }
  if (raw.undoDailyLimit !== undefined) {
    base.undoDailyLimit = clampInt(
      raw.undoDailyLimit,
      base.undoDailyLimit,
      KING_PLAY_QUOTA_BOUNDS.undoDailyLimit.min,
      KING_PLAY_QUOTA_BOUNDS.undoDailyLimit.max
    );
  }
  if (raw.revealDailyLimit !== undefined) {
    base.revealDailyLimit = clampInt(
      raw.revealDailyLimit,
      base.revealDailyLimit,
      KING_PLAY_QUOTA_BOUNDS.revealDailyLimit.min,
      KING_PLAY_QUOTA_BOUNDS.revealDailyLimit.max
    );
  }
  if (raw.totalDailyBenefits !== undefined) {
    base.totalDailyBenefits = clampInt(
      raw.totalDailyBenefits,
      base.totalDailyBenefits,
      KING_PLAY_QUOTA_BOUNDS.totalDailyBenefits.min,
      KING_PLAY_QUOTA_BOUNDS.totalDailyBenefits.max
    );
  }
  if (raw.maxBenefitsPerSession !== undefined) {
    base.maxBenefitsPerSession = clampInt(
      raw.maxBenefitsPerSession,
      base.maxBenefitsPerSession,
      KING_PLAY_QUOTA_BOUNDS.maxBenefitsPerSession.min,
      KING_PLAY_QUOTA_BOUNDS.maxBenefitsPerSession.max
    );
  }
  if (raw.cooldownSeconds !== undefined) {
    base.cooldownSeconds = clampInt(raw.cooldownSeconds, base.cooldownSeconds, 0, 3600);
  }
  if (raw.intentTtlSeconds !== undefined) {
    base.intentTtlSeconds = clampInt(raw.intentTtlSeconds, base.intentTtlSeconds, 60, 1800);
  }
  if (raw.benefitTtlSeconds !== undefined) {
    base.benefitTtlSeconds = clampInt(raw.benefitTtlSeconds, base.benefitTtlSeconds, 60, 86400);
  }
  if (raw.practiceSessionTtlSeconds !== undefined) {
    base.practiceSessionTtlSeconds = clampInt(
      raw.practiceSessionTtlSeconds,
      base.practiceSessionTtlSeconds,
      60,
      86400
    );
  }
  if (raw.ssvMaxTimestampSkewMs !== undefined) {
    base.ssvMaxTimestampSkewMs = clampInt(
      raw.ssvMaxTimestampSkewMs,
      base.ssvMaxTimestampSkewMs,
      60_000,
      3_600_000
    );
  }
  if (typeof raw.timezone === 'string' && isValidTimeZone(raw.timezone.trim())) {
    base.timezone = raw.timezone.trim();
  }
  if (typeof raw.updatedAt === 'string') base.updatedAt = raw.updatedAt;
  if (typeof raw.updatedBy === 'string') base.updatedBy = raw.updatedBy;

  return base;
}

export function isAndroidWrapperRequest(req: Request): {
  ok: boolean;
  platform: string;
  reason?: string;
} {
  const rawPlatform = String(req.headers['x-king-platform'] || '').trim().toLowerCase();
  const ua = String(req.headers['user-agent'] || '').toLowerCase();

  const looksLikeDesktopBrowser =
    (ua.includes('windows nt') ||
      ua.includes('macintosh') ||
      ua.includes('cros') ||
      (ua.includes('x11') && ua.includes('linux'))) &&
    !ua.includes('android');

  if (looksLikeDesktopBrowser) {
    return {
      ok: false,
      platform: rawPlatform || 'desktop-browser',
      reason: 'Desktop browser requests are blocked when Android wrapper-only mode is enabled.',
    };
  }

  if (rawPlatform === 'android-webview' || rawPlatform === 'android-capacitor') {
    return { ok: true, platform: rawPlatform };
  }

  return {
    ok: false,
    platform: rawPlatform || 'web',
    reason: 'Android WebView wrapper platform header is required.',
  };
}

export interface ParsedSsvQuery {
  ok: boolean;
  errorCode?: string;
  errorMessage?: string;
  messageToVerify?: string;
  signatureBase64Url?: string;
  keyId?: string;
  adNetwork?: string;
  adUnit?: string;
  customData?: string;
  rewardAmount?: number;
  rewardItem?: string;
  timestampMs?: number;
  transactionId?: string;
  userId?: string;
}

/**
 * Strictly validates and extracts exact raw query bytes before `&signature=`
 * without reconstructing or reordering parameters.
 * Rejects malformed percent-encoding, duplicate keys, unexpected keys,
 * empty required parameters, and any trailing parameter after key_id.
 */
export function extractSignedSsvParts(rawOriginalUrl: string): ParsedSsvQuery {
  if (!rawOriginalUrl || typeof rawOriginalUrl !== 'string') {
    return { ok: false, errorCode: 'MALFORMED_SSV_URL', errorMessage: 'Missing callback URL.' };
  }

  const hashIdx = rawOriginalUrl.indexOf('#');
  const cleanUrl = hashIdx >= 0 ? rawOriginalUrl.slice(0, hashIdx) : rawOriginalUrl;
  const qIdx = cleanUrl.indexOf('?');
  if (qIdx < 0 || qIdx === cleanUrl.length - 1) {
    return { ok: false, errorCode: 'MISSING_QUERY', errorMessage: 'Missing SSV query parameters.' };
  }

  const rawQuery = cleanUrl.slice(qIdx + 1);
  if (rawQuery.startsWith('signature=')) {
    return {
      ok: false,
      errorCode: 'MISSING_SIGNED_PAYLOAD',
      errorMessage: 'SSV callback contains no signed parameters before signature.',
    };
  }

  const sigMarker = '&signature=';
  const firstSigIdx = rawQuery.indexOf(sigMarker);
  if (firstSigIdx <= 0) {
    return {
      ok: false,
      errorCode: 'MISSING_SIGNATURE',
      errorMessage: 'Missing SSV signature parameter.',
    };
  }

  const messageToVerify = rawQuery.slice(0, firstSigIdx);
  const rawSegments = rawQuery.split('&');
  const seenKeys = new Set<string>();
  const decodedParams = new Map<string, string>();
  const signedKeys: string[] = [];
  const trailingKeys: string[] = [];

  let enteredSignatureSection = false;

  for (const segment of rawSegments) {
    if (!segment) {
      return {
        ok: false,
        errorCode: 'MALFORMED_QUERY',
        errorMessage: 'Empty query segment in SSV callback.',
      };
    }

    const eqIdx = segment.indexOf('=');
    if (eqIdx <= 0) {
      return {
        ok: false,
        errorCode: 'MALFORMED_QUERY',
        errorMessage: 'Malformed key=value pair in SSV callback.',
      };
    }

    const rawKey = segment.slice(0, eqIdx);
    const rawVal = segment.slice(eqIdx + 1);

    let key: string;
    let val: string;
    try {
      key = decodeURIComponent(rawKey.replace(/\+/g, ' '));
      val = decodeURIComponent(rawVal.replace(/\+/g, ' '));
    } catch {
      return {
        ok: false,
        errorCode: 'MALFORMED_PERCENT_ENCODING',
        errorMessage: 'Malformed percent-encoding in SSV callback.',
      };
    }

    if (!SSV_ALLOWED_KEYS.has(key)) {
      return {
        ok: false,
        errorCode: 'UNEXPECTED_SSV_PARAMETER',
        errorMessage: 'Unexpected parameter in SSV callback.',
      };
    }

    if (seenKeys.has(key)) {
      return {
        ok: false,
        errorCode: 'DUPLICATE_SSV_PARAMETER',
        errorMessage: `Duplicate SSV parameter: ${key}.`,
      };
    }
    seenKeys.add(key);
    decodedParams.set(key, val);

    if (key === 'signature') {
      enteredSignatureSection = true;
    }

    if (enteredSignatureSection) {
      trailingKeys.push(key);
    } else {
      signedKeys.push(key);
    }
  }

  // Google AdMob SSV strictly appends `&signature=...&key_id=...` at the very end
  if (trailingKeys.length !== 2 || trailingKeys[0] !== 'signature' || trailingKeys[1] !== 'key_id') {
    return {
      ok: false,
      errorCode: 'INVALID_SSV_PARAM_ORDER',
      errorMessage: 'SSV callback must end strictly with signature followed by key_id.',
    };
  }

  for (const reqKey of SSV_REQUIRED_SIGNED_KEYS) {
    if (!signedKeys.includes(reqKey)) {
      return {
        ok: false,
        errorCode: 'MISSING_REQUIRED_FIELDS',
        errorMessage: `Missing required signed SSV field: ${reqKey}.`,
      };
    }
  }

  const signatureBase64Url = decodedParams.get('signature') || '';
  const keyId = (decodedParams.get('key_id') || '').trim();
  if (!signatureBase64Url || !/^[a-zA-Z0-9_-]{1,64}$/.test(keyId)) {
    return {
      ok: false,
      errorCode: 'INVALID_KEY_OR_SIG',
      errorMessage: 'Malformed SSV signature or key_id.',
    };
  }

  const transactionId = sanitizeSafeDocId(decodedParams.get('transaction_id'));
  const userId = sanitizeSafeDocId(decodedParams.get('user_id'));
  const customData = sanitizeSafeDocId(decodedParams.get('custom_data'));
  const adUnit = String(decodedParams.get('ad_unit') || '').trim();
  const adNetwork = String(decodedParams.get('ad_network') || '').trim();
  const rewardItem = String(decodedParams.get('reward_item') || '').trim().slice(0, 64);

  const rawAmount = String(decodedParams.get('reward_amount') || '').trim();
  const rewardAmount = /^\d+(?:\.\d+)?$/.test(rawAmount) ? Number(rawAmount) : NaN;

  const rawTimestamp = String(decodedParams.get('timestamp') || '').trim();
  const timestampMs = /^\d{10,16}$/.test(rawTimestamp) ? Number(rawTimestamp) : NaN;

  if (
    !transactionId ||
    !userId ||
    !customData ||
    !adUnit ||
    !Number.isFinite(timestampMs) ||
    !Number.isFinite(rewardAmount) ||
    rewardAmount <= 0
  ) {
    return {
      ok: false,
      errorCode: 'MISSING_REQUIRED_FIELDS',
      errorMessage: 'Missing or invalid required SSV callback fields.',
    };
  }

  return {
    ok: true,
    messageToVerify,
    signatureBase64Url,
    keyId,
    adNetwork,
    adUnit,
    customData,
    rewardAmount,
    rewardItem,
    timestampMs,
    transactionId,
    userId,
  };
}

export function decodeBase64UrlSignature(sig: string): Buffer | null {
  if (!sig || typeof sig !== 'string') return null;
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(sig)) return null;
  let standard = sig.replace(/-/g, '+').replace(/_/g, '/');
  while (standard.length % 4 !== 0) {
    standard += '=';
  }
  try {
    const buf = Buffer.from(standard, 'base64');
    return buf.length > 0 ? buf : null;
  } catch {
    return null;
  }
}

export function verifyAdMobEcdsaSignature(
  messageToVerify: string,
  signatureBase64Url: string,
  pem: string
): boolean {
  const sigBuf = decodeBase64UrlSignature(signatureBase64Url);
  if (!sigBuf || !pem || typeof pem !== 'string') return false;
  try {
    const publicKey = createPublicKey(pem);
    return cryptoVerify(
      'sha256',
      Buffer.from(messageToVerify, 'utf8'),
      { key: publicKey, dsaEncoding: 'der' },
      sigBuf
    );
  } catch {
    return false;
  }
}

function parseCacheControlMaxAgeMs(cacheControlHeader: string | null): number {
  const DEFAULT_TTL = 6 * 60 * 60 * 1000;
  const MIN_TTL = 5 * 60 * 1000;
  const MAX_TTL = 12 * 60 * 60 * 1000;
  if (!cacheControlHeader) return DEFAULT_TTL;
  const match = cacheControlHeader.match(/max-age=(\d+)/i);
  if (!match) return DEFAULT_TTL;
  const secs = Number(match[1]);
  if (!Number.isFinite(secs) || secs <= 0) return MIN_TTL;
  return Math.max(MIN_TTL, Math.min(MAX_TTL, secs * 1000));
}

function createRateLimiter(
  limiterName: string,
  windowMs: number,
  maxRequests: number,
  keyFn: (req: Request) => string,
  message: string,
  maxEntries = 10_000,
  onRateLimited?: (req: Request, key: string) => void | Promise<void>,
  sharedLimiterDeps?: {
    getDb: () => Firestore;
    getNow: () => Date;
  }
): RequestHandler & { reset: () => void; size: () => number } {
  const hits = new Map<string, { count: number; windowBucket: number; resetTime: number }>();
  const timer = setInterval(() => {
    const now = sharedLimiterDeps ? sharedLimiterDeps.getNow().getTime() : Date.now();
    for (const [k, v] of hits.entries()) {
      if (now >= v.resetTime) hits.delete(k);
    }
  }, windowMs);
  if (typeof timer.unref === 'function') timer.unref();

  const reject429 = (req: Request, res: Response, key: string) => {
    const send429 = () =>
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        error: { message },
      });
    if (onRateLimited) {
      Promise.resolve(onRateLimited(req, key)).catch(() => {}).finally(send429);
      return;
    }
    return send429();
  };

  return Object.assign(
    async (req: Request, res: Response, next: NextFunction) => {
      const key = keyFn(req);
      const nowMs = sharedLimiterDeps ? sharedLimiterDeps.getNow().getTime() : Date.now();
      const windowBucket = Math.floor(nowMs / windowMs);
      const resetTime = (windowBucket + 1) * windowMs;

      // Bounded L1 per-process shield (fast-path block when this replica already hit maxRequests)
      let rec = hits.get(key);
      if (!rec || rec.windowBucket !== windowBucket || nowMs >= rec.resetTime) {
        if (rec) {
          hits.delete(key);
        } else if (hits.size >= maxEntries) {
          for (const [k, v] of hits.entries()) {
            if (nowMs >= v.resetTime) hits.delete(k);
          }
          while (hits.size >= maxEntries) {
            const oldestKey = hits.keys().next().value;
            if (!oldestKey) break;
            hits.delete(oldestKey);
          }
        }
        rec = { count: 1, windowBucket, resetTime };
        hits.set(key, rec);
      } else {
        rec.count += 1;
        if (rec.count > maxRequests) {
          return reject429(req, res, key);
        }
      }

      // Authoritative shared Firestore atomic window counter across Cloud Run replicas
      if (sharedLimiterDeps) {
        try {
          const db = sharedLimiterDeps.getDb();
          const keyHash = createHash('sha256').update(key).digest('hex').slice(0, 24);
          const rateDocId = `kprl_${limiterName}_${keyHash}_${windowBucket}`;
          const rateRef = db.collection('king_play_rate_limits').doc(rateDocId);
          const nowIso = new Date(nowMs).toISOString();

          const sharedRes = await db.runTransaction(async (tx) => {
            const snap = await tx.get(rateRef);
            const currentCount = snap.exists ? Math.max(0, Number(snap.data()?.count) || 0) : 0;
            if (currentCount >= maxRequests) {
              return { allowed: false, count: currentCount };
            }
            const nextCount = currentCount + 1;
            tx.set(
              rateRef,
              {
                id: rateDocId,
                limiter: limiterName,
                windowBucket,
                count: nextCount,
                expiresAtMs: resetTime,
                expireAt: computeRateLimitExpireAt(resetTime),
                updatedAt: nowIso,
              },
              { merge: false }
            );
            return { allowed: true, count: nextCount };
          });

          if (!sharedRes.allowed) {
            rec.count = Math.max(rec.count, maxRequests + 1);
            return reject429(req, res, key);
          }
          rec.count = Math.max(rec.count, sharedRes.count);
        } catch (err: any) {
          // Graceful degradation: L1 per-process cap above still enforces maxRequests on this replica
          console.warn(`[KING PLAY RateLimit] Shared check degraded (${limiterName}), enforcing L1:`, err?.message || err);
        }
      }

      return next();
    },
    {
      reset: () => hits.clear(),
      size: () => hits.size,
    }
  );
}

function getDailyLimitForBenefit(benefitType: KingPlayBenefitType, settings: KingPlaySettings): number {
  switch (benefitType) {
    case 'hint':
      return settings.hintDailyLimit;
    case 'undo':
      return settings.undoDailyLimit;
    case 'reveal_clue':
      return settings.revealDailyLimit;
  }
}

function normalizeBenefitCounts(raw: unknown): Record<KingPlayBenefitType, number> {
  const obj = isPlainObject(raw) ? raw : {};
  return {
    hint: Math.max(0, Number(obj.hint) || 0),
    undo: Math.max(0, Number(obj.undo) || 0),
    reveal_clue: Math.max(0, Number(obj.reveal_clue) || 0),
  };
}

export function registerKingPlayRoutes(
  app: Express,
  adminApp: any,
  authenticateFirebaseToken: RequestHandler,
  requireSuperAdmin: RequestHandler,
  generalApiRateLimiter: RequestHandler,
  options: KingPlayRouteOptions = {}
) {
  const getDb = (): Firestore => options.dbOverride || getFirestore(adminApp, KING_PLAY_FIRESTORE_DB_ID);
  const getNow = (): Date => (options.nowProvider ? options.nowProvider() : new Date());
  const jsonParser = express.json({ limit: '16kb' });

  const alertDedupWindowMs = clampInt(options.alertDedupWindowMs, 15 * 60 * 1000, 1000, 24 * 60 * 60 * 1000);
  const alertFloodWindowMs = clampInt(options.alertFloodWindowMs, 60_000, 1000, 3600_000);
  const alertFloodMaxWritesPerWindow = clampInt(options.alertFloodMaxWritesPerWindow, 25, 1, 500);
  const alertFloodMaxNewDocsPerWindow = clampInt(options.alertFloodMaxNewDocsPerWindow, 10, 1, 200);
  const criticalMaxWrites = clampInt(
    options.criticalAlertFloodMaxWritesPerWindow,
    alertFloodMaxWritesPerWindow,
    1,
    500
  );
  const criticalMaxNewDocs = clampInt(
    options.criticalAlertFloodMaxNewDocsPerWindow,
    alertFloodMaxNewDocsPerWindow,
    1,
    200
  );
  const publicSsvMaxWrites = clampInt(
    options.publicSsvAlertFloodMaxWritesPerWindow,
    Math.min(alertFloodMaxWritesPerWindow, 10),
    1,
    500
  );
  const publicSsvMaxNewDocs = clampInt(
    options.publicSsvAlertFloodMaxNewDocsPerWindow,
    Math.min(alertFloodMaxNewDocsPerWindow, 5),
    1,
    200
  );

  const alertOutageCooldownMs = Math.min(alertFloodWindowMs, 5_000);

  let currentFloodBucket = -1;
  let alertWritesInWindow = 0;
  let critWritesInWindow = 0;
  let publicSsvWritesInWindow = 0;
  let inFlightNormalAlertWrites = 0;
  let inFlightCriticalAlertWrites = 0;
  let inFlightPublicSsvAlertWrites = 0;
  let normalDocFloodSaturated = false;
  let critDocFloodSaturated = false;
  let publicSsvDocFloodSaturated = false;
  let normalConsecutiveTxFailures = 0;
  let critConsecutiveTxFailures = 0;
  let publicSsvConsecutiveTxFailures = 0;
  let normalOutageCooldownUntilMs = 0;
  let critOutageCooldownUntilMs = 0;
  let publicSsvOutageCooldownUntilMs = 0;
  const alertDocIdsInWindow = new Set<string>();
  const critDocIdsInWindow = new Set<string>();
  const publicSsvDocIdsInWindow = new Set<string>();

  function resetAlertFloodTracker() {
    currentFloodBucket = -1;
    alertWritesInWindow = 0;
    critWritesInWindow = 0;
    publicSsvWritesInWindow = 0;
    inFlightNormalAlertWrites = 0;
    inFlightCriticalAlertWrites = 0;
    inFlightPublicSsvAlertWrites = 0;
    normalDocFloodSaturated = false;
    critDocFloodSaturated = false;
    publicSsvDocFloodSaturated = false;
    normalConsecutiveTxFailures = 0;
    critConsecutiveTxFailures = 0;
    publicSsvConsecutiveTxFailures = 0;
    normalOutageCooldownUntilMs = 0;
    critOutageCooldownUntilMs = 0;
    publicSsvOutageCooldownUntilMs = 0;
    alertDocIdsInWindow.clear();
    critDocIdsInWindow.clear();
    publicSsvDocIdsInWindow.clear();
  }

  async function writeSecurityAlert(
    db: Firestore,
    entry: {
      eventType: string;
      summary: string;
      eventId?: string;
      uid?: string;
      dedupKey: string;
    }
  ): Promise<{ persisted: boolean; alertId?: string; deduped?: boolean; throttled?: boolean; reason?: string }> {
    const nowMs = getNow().getTime();
    const nowIso = new Date(nowMs).toISOString();

    const floodBucket = Math.floor(nowMs / alertFloodWindowMs);
    if (floodBucket !== currentFloodBucket) {
      currentFloodBucket = floodBucket;
      alertWritesInWindow = 0;
      critWritesInWindow = 0;
      publicSsvWritesInWindow = 0;
      normalDocFloodSaturated = false;
      critDocFloodSaturated = false;
      publicSsvDocFloodSaturated = false;
      normalConsecutiveTxFailures = 0;
      critConsecutiveTxFailures = 0;
      publicSsvConsecutiveTxFailures = 0;
      normalOutageCooldownUntilMs = 0;
      critOutageCooldownUntilMs = 0;
      publicSsvOutageCooldownUntilMs = 0;
      alertDocIdsInWindow.clear();
      critDocIdsInWindow.clear();
      publicSsvDocIdsInWindow.clear();
    }

    const serverSeverity = resolveServerAlertSeverity(entry.eventType);
    const quotaPool = resolveAlertQuotaPool(entry.eventType);
    const windowBucket = Math.floor(nowMs / alertDedupWindowMs);
    const safeDedup = String(entry.dedupKey || entry.eventType).replace(/[^a-zA-Z0-9_.:-]/g, '_').slice(0, 128);
    const hash = createHash('sha256').update(`${safeDedup}|w:${windowBucket}`).digest('hex').slice(0, 24);
    const alertDocId = `kpa_${hash}`;

    if (quotaPool === 'critical') {
      if (nowMs < critOutageCooldownUntilMs) {
        return { persisted: false, throttled: true, reason: 'CRITICAL_ALERT_OUTAGE_COOLDOWN' };
      }
      if (critWritesInWindow + inFlightCriticalAlertWrites >= criticalMaxWrites) {
        return { persisted: false, throttled: true, reason: 'CRITICAL_ALERT_FLOOD_THROTTLED' };
      }
      if (!critDocIdsInWindow.has(alertDocId) && (critDocFloodSaturated || critDocIdsInWindow.size >= criticalMaxNewDocs)) {
        return { persisted: false, throttled: true, reason: 'CRITICAL_ALERT_DOC_FLOOD_THROTTLED' };
      }
    } else if (quotaPool === 'public_ssv') {
      if (nowMs < publicSsvOutageCooldownUntilMs) {
        return { persisted: false, throttled: true, reason: 'PUBLIC_SSV_ALERT_OUTAGE_COOLDOWN' };
      }
      if (publicSsvWritesInWindow + inFlightPublicSsvAlertWrites >= publicSsvMaxWrites) {
        return { persisted: false, throttled: true, reason: 'PUBLIC_SSV_ALERT_FLOOD_THROTTLED' };
      }
      if (!publicSsvDocIdsInWindow.has(alertDocId) && (publicSsvDocFloodSaturated || publicSsvDocIdsInWindow.size >= publicSsvMaxNewDocs)) {
        return { persisted: false, throttled: true, reason: 'PUBLIC_SSV_ALERT_DOC_FLOOD_THROTTLED' };
      }
    } else {
      if (nowMs < normalOutageCooldownUntilMs) {
        return { persisted: false, throttled: true, reason: 'ALERT_OUTAGE_COOLDOWN' };
      }
      if (alertWritesInWindow + inFlightNormalAlertWrites >= alertFloodMaxWritesPerWindow) {
        return { persisted: false, throttled: true, reason: 'ALERT_FLOOD_THROTTLED' };
      }
      if (!alertDocIdsInWindow.has(alertDocId) && (normalDocFloodSaturated || alertDocIdsInWindow.size >= alertFloodMaxNewDocsPerWindow)) {
        return { persisted: false, throttled: true, reason: 'ALERT_DOC_FLOOD_THROTTLED' };
      }
    }

    if (quotaPool === 'critical') {
      inFlightCriticalAlertWrites += 1;
    } else if (quotaPool === 'public_ssv') {
      inFlightPublicSsvAlertWrites += 1;
    } else {
      inFlightNormalAlertWrites += 1;
    }

    const activeDocSet =
      quotaPool === 'critical'
        ? critDocIdsInWindow
        : quotaPool === 'public_ssv'
        ? publicSsvDocIdsInWindow
        : alertDocIdsInWindow;
    const isReservedNewDoc = !activeDocSet.has(alertDocId);
    if (isReservedNewDoc) {
      activeDocSet.add(alertDocId);
    }

    try {
      const safeSummary = String(entry.summary || entry.eventType).slice(0, 240);
      const safeEventId = typeof entry.eventId === 'string' ? entry.eventId.slice(0, 128) : '';
      const safeUid = typeof entry.uid === 'string' ? entry.uid.slice(0, 128) : '';
      const alertRef = db.collection('king_play_security_alerts').doc(alertDocId);
      const floodRef = db.collection('king_play_rate_limits').doc(`kpa_flood_${floodBucket}`);
      const floodExpiresAtMs = (floodBucket + 1) * alertFloodWindowMs;

      const txRes = await db.runTransaction(async (tx) => {
        const [snap, floodSnap] = await Promise.all([tx.get(alertRef), tx.get(floodRef)]);
        const floodData = floodSnap.exists ? floodSnap.data() || {} : {};
        const sharedWrites = Math.max(0, Number(floodData.writesCount) || 0);
        const sharedNewDocs = Math.max(0, Number(floodData.newDocsCount) || 0);
        const sharedCritWrites = Math.max(0, Number(floodData.critWritesCount) || 0);
        const sharedCritNewDocs = Math.max(0, Number(floodData.critNewDocsCount) || 0);
        const sharedPubSsvWrites = Math.max(0, Number(floodData.pubSsvWritesCount) || 0);
        const sharedPubSsvNewDocs = Math.max(0, Number(floodData.pubSsvNewDocsCount) || 0);

        if (quotaPool === 'critical') {
          if (sharedCritWrites >= criticalMaxWrites) {
            return { persisted: false, throttled: true, reason: 'CRITICAL_ALERT_FLOOD_THROTTLED' };
          }
          if (!snap.exists && sharedCritNewDocs >= criticalMaxNewDocs) {
            return { persisted: false, throttled: true, reason: 'CRITICAL_ALERT_DOC_FLOOD_THROTTLED' };
          }
        } else if (quotaPool === 'public_ssv') {
          if (sharedPubSsvWrites >= publicSsvMaxWrites) {
            return { persisted: false, throttled: true, reason: 'PUBLIC_SSV_ALERT_FLOOD_THROTTLED' };
          }
          if (!snap.exists && sharedPubSsvNewDocs >= publicSsvMaxNewDocs) {
            return { persisted: false, throttled: true, reason: 'PUBLIC_SSV_ALERT_DOC_FLOOD_THROTTLED' };
          }
        } else {
          if (sharedWrites >= alertFloodMaxWritesPerWindow) {
            return { persisted: false, throttled: true, reason: 'ALERT_FLOOD_THROTTLED' };
          }
          if (!snap.exists && sharedNewDocs >= alertFloodMaxNewDocsPerWindow) {
            return { persisted: false, throttled: true, reason: 'ALERT_DOC_FLOOD_THROTTLED' };
          }
        }

        const isNewDoc = !snap.exists;
        tx.set(
          floodRef,
          {
            id: floodRef.id,
            limiter: 'alert_flood',
            windowBucket: floodBucket,
            writesCount: sharedWrites + (quotaPool === 'normal' ? 1 : 0),
            newDocsCount: sharedNewDocs + (quotaPool === 'normal' && isNewDoc ? 1 : 0),
            critWritesCount: sharedCritWrites + (quotaPool === 'critical' ? 1 : 0),
            critNewDocsCount: sharedCritNewDocs + (quotaPool === 'critical' && isNewDoc ? 1 : 0),
            pubSsvWritesCount: sharedPubSsvWrites + (quotaPool === 'public_ssv' ? 1 : 0),
            pubSsvNewDocsCount: sharedPubSsvNewDocs + (quotaPool === 'public_ssv' && isNewDoc ? 1 : 0),
            expiresAtMs: floodExpiresAtMs,
            expireAt: computeRateLimitExpireAt(floodExpiresAtMs),
            updatedAt: nowIso,
          },
          { merge: false }
        );

        if (snap.exists) {
          const existing = snap.data() || {};
          const nextCount = Math.max(1, Number(existing.occurrenceCount) || 1) + 1;
          const updateFields: Record<string, unknown> = {
            occurrenceCount: nextCount,
            lastSeenAt: nowIso,
            summary: safeSummary,
          };
          tx.update(alertRef, updateFields);
          return { persisted: true, alertId: alertDocId, deduped: true };
        }

        tx.set(alertRef, {
          id: alertDocId,
          eventType: entry.eventType,
          severity: serverSeverity,
          createdAt: nowIso,
          lastSeenAt: nowIso,
          summary: safeSummary,
          eventId: safeEventId,
          uid: safeUid,
          occurrenceCount: 1,
          status: 'active',
          dedupKey: safeDedup,
        });
        return { persisted: true, alertId: alertDocId, deduped: false };
      });

      if (txRes.throttled) {
        if (isReservedNewDoc) {
          activeDocSet.delete(alertDocId);
        }
        if (txRes.reason === 'ALERT_FLOOD_THROTTLED') {
          alertWritesInWindow = Math.max(alertWritesInWindow, alertFloodMaxWritesPerWindow);
        } else if (txRes.reason === 'ALERT_DOC_FLOOD_THROTTLED') {
          normalDocFloodSaturated = true;
        } else if (txRes.reason === 'CRITICAL_ALERT_FLOOD_THROTTLED') {
          critWritesInWindow = Math.max(critWritesInWindow, criticalMaxWrites);
        } else if (txRes.reason === 'CRITICAL_ALERT_DOC_FLOOD_THROTTLED') {
          critDocFloodSaturated = true;
        } else if (txRes.reason === 'PUBLIC_SSV_ALERT_FLOOD_THROTTLED') {
          publicSsvWritesInWindow = Math.max(publicSsvWritesInWindow, publicSsvMaxWrites);
        } else if (txRes.reason === 'PUBLIC_SSV_ALERT_DOC_FLOOD_THROTTLED') {
          publicSsvDocFloodSaturated = true;
        }
        return txRes;
      }
      if (quotaPool === 'critical') {
        critWritesInWindow += 1;
        critConsecutiveTxFailures = 0;
        critOutageCooldownUntilMs = 0;
      } else if (quotaPool === 'public_ssv') {
        publicSsvWritesInWindow += 1;
        publicSsvConsecutiveTxFailures = 0;
        publicSsvOutageCooldownUntilMs = 0;
      } else {
        alertWritesInWindow += 1;
        normalConsecutiveTxFailures = 0;
        normalOutageCooldownUntilMs = 0;
      }
      return txRes;
    } catch (err) {
      // Count failed attempt and apply L1 cooldown so a Firestore outage cannot bypass flood protection or trigger retry storms
      if (quotaPool === 'critical') {
        critWritesInWindow += 1;
        critConsecutiveTxFailures += 1;
        if (critConsecutiveTxFailures >= 3) {
          critOutageCooldownUntilMs = nowMs + alertOutageCooldownMs;
        }
      } else if (quotaPool === 'public_ssv') {
        publicSsvWritesInWindow += 1;
        publicSsvConsecutiveTxFailures += 1;
        if (publicSsvConsecutiveTxFailures >= 3) {
          publicSsvOutageCooldownUntilMs = nowMs + alertOutageCooldownMs;
        }
      } else {
        alertWritesInWindow += 1;
        normalConsecutiveTxFailures += 1;
        if (normalConsecutiveTxFailures >= 3) {
          normalOutageCooldownUntilMs = nowMs + alertOutageCooldownMs;
        }
      }
      console.warn('[KING PLAY Alert] Failed to persist security alert:', err);
      return { persisted: false, reason: 'PERSISTENCE_FAILED' };
    } finally {
      if (quotaPool === 'critical') {
        inFlightCriticalAlertWrites = Math.max(0, inFlightCriticalAlertWrites - 1);
      } else if (quotaPool === 'public_ssv') {
        inFlightPublicSsvAlertWrites = Math.max(0, inFlightPublicSsvAlertWrites - 1);
      } else {
        inFlightNormalAlertWrites = Math.max(0, inFlightNormalAlertWrites - 1);
      }
    }
  }

  const sharedLimiterDeps = { getDb, getNow };

  const kingPlayGeneralRateLimiter = createRateLimiter(
    'general',
    60_000,
    options.generalLimiterMaxRequests ?? 120,
    (req) => String((req as any).user?.uid || req.ip || req.socket?.remoteAddress || 'anon'),
    'KING PLAY API rate limit exceeded. Please slow down.',
    10_000,
    undefined,
    sharedLimiterDeps
  );

  const intentRateLimiter = createRateLimiter(
    'intent',
    60_000,
    options.intentLimiterMaxRequests ?? 20,
    (req) => String((req as any).user?.uid || req.ip || req.socket?.remoteAddress || 'anon'),
    'Too many ad intent requests. Please wait a moment.',
    10_000,
    async (req, key) => {
      await writeSecurityAlert(getDb(), {
        eventType: 'abnormal_request_burst',
        summary: `Ad intent rate limit exceeded on ${req.path} for ${key.slice(0, 32)}`,
        uid: (req as any).user?.uid,
        dedupKey: `rate_limit:intent:${key.slice(0, 64)}`,
      });
    },
    sharedLimiterDeps
  );
  const practiceSessionRateLimiter = createRateLimiter(
    'session',
    60_000,
    30,
    (req) => String((req as any).user?.uid || req.ip || req.socket?.remoteAddress || 'anon'),
    'Too many practice session requests. Please wait a moment.',
    10_000,
    async (req, key) => {
      await writeSecurityAlert(getDb(), {
        eventType: 'abnormal_request_burst',
        summary: `Practice session rate limit exceeded for ${key.slice(0, 32)}`,
        uid: (req as any).user?.uid,
        dedupKey: `rate_limit:session:${key.slice(0, 64)}`,
      });
    },
    sharedLimiterDeps
  );
  const consumeRateLimiter = createRateLimiter(
    'consume',
    60_000,
    30,
    (req) => String((req as any).user?.uid || req.ip || req.socket?.remoteAddress || 'anon'),
    'Too many benefit consume requests. Please wait a moment.',
    10_000,
    async (req, key) => {
      await writeSecurityAlert(getDb(), {
        eventType: 'abnormal_request_burst',
        summary: `Benefit consume rate limit exceeded for ${key.slice(0, 32)}`,
        uid: (req as any).user?.uid,
        dedupKey: `rate_limit:consume:${key.slice(0, 64)}`,
      });
    },
    sharedLimiterDeps
  );
  const ssvCallbackRateLimiter = createRateLimiter(
    'ssv',
    60_000,
    options.ssvLimiterMaxRequests ?? 300,
    (req) => String(req.ip || req.socket?.remoteAddress || 'ssv'),
    'SSV callback rate limit exceeded.',
    options.ssvLimiterMaxEntries ?? 10_000,
    async (_req, key) => {
      await writeSecurityAlert(getDb(), {
        eventType: 'ssv_rate_limit_exceeded',
        summary: `SSV callback rate limit exceeded from source ${key.slice(0, 48)}`,
        dedupKey: `rate_limit:ssv:${key.slice(0, 64)}`,
      });
    },
    sharedLimiterDeps
  );

  // Bounded rate-limited console warning tracker for unsigned/invalid SSV rejections
  const ssvWarnThrottle = new Map<string, number>();
  function warnRejectedSsv(code: string, nowMs: number) {
    const lastWarn = ssvWarnThrottle.get(code) || 0;
    if (nowMs - lastWarn < 10_000) return;
    if (!ssvWarnThrottle.has(code) && ssvWarnThrottle.size >= 100) {
      const oldest = ssvWarnThrottle.keys().next().value;
      if (oldest) ssvWarnThrottle.delete(oldest);
    }
    ssvWarnThrottle.set(code, nowMs);
    console.warn(`[KING PLAY SSV] Rejected invalid/unsigned callback (${code})`);
  }

  // Admin auth middleware wrapper: triggers throttled security alert on unauthorized 401/403 attempts
  function withAdminUnauthorizedAlert(guard: RequestHandler, stage: 'auth' | 'super_admin'): RequestHandler {
    return (req, res, next) => {
      let nextCalled = false;
      let handled = false;
      const origJson = res.json.bind(res);
      const origSend = res.send.bind(res);
      const restore = () => {
        res.json = origJson;
        res.send = origSend;
      };

      const interceptAndSend = (sendFn: (body?: any) => Response, body?: any) => {
        restore();
        if (handled) {
          return sendFn(body);
        }
        handled = true;
        if (res.statusCode === 401 || res.statusCode === 403) {
          const actor = (req as any).user as KingPlayVerifiedUser | undefined;
          const actorKey = actor?.uid || req.ip || req.socket?.remoteAddress || 'anon';
          const summary =
            res.statusCode === 401
              ? `Unauthenticated admin endpoint request (${req.method} ${req.path})`
              : `Unauthorized Super Admin attempt (${req.method} ${req.path}) by ${actor?.uid || 'unknown'}`;
          void writeSecurityAlert(getDb(), {
            eventType: res.statusCode === 403 ? 'unauthorized_admin_access' : 'unauthenticated_admin_access',
            summary,
            uid: actor?.uid,
            dedupKey: `unauth_admin:${stage}:${res.statusCode}:${String(actorKey).slice(0, 48)}`,
          })
            .catch(() => {})
            .finally(() => {
              sendFn(body);
            });
          return res;
        }
        return sendFn(body);
      };

      res.json = ((body?: any) => interceptAndSend(origJson, body)) as any;
      res.send = ((body?: any) => interceptAndSend(origSend, body)) as any;

      const wrappedNext: NextFunction = (err?: any) => {
        nextCalled = true;
        restore();
        next(err);
      };

      try {
        const maybePromise = guard(req, res, wrappedNext) as any;
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.catch((err: any) => {
            if (!nextCalled) {
              restore();
              next(err);
            }
          });
        }
      } catch (err) {
        if (!nextCalled) {
          restore();
          next(err);
        }
      }
    };
  }

  const adminAuthGuard = withAdminUnauthorizedAlert(authenticateFirebaseToken, 'auth');
  const adminSuperGuard = withAdminUnauthorizedAlert(requireSuperAdmin, 'super_admin');

  // In-memory verifier key cache (bounded stale grace + strict fail-closed beyond maxStaleUntilMs)
  const staleGraceMs = clampInt(options.staleKeyGraceMs, 15 * 60 * 1000, 0, 60 * 60 * 1000);
  let verifierKeyCache: {
    keysById: Map<string, string>;
    fetchedAtMs: number;
    expiresAtMs: number;
    maxStaleUntilMs: number;
  } | null = null;

  async function defaultFetchVerifierKeys(): Promise<{ keys: AdMobVerifierKey[]; cacheTtlMs?: number }> {
    const targetUrl = options.verifierKeysUrl || GOOGLE_ADMOB_VERIFIER_KEYS_URL;
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(targetUrl);
    } catch {
      throw new Error('Invalid verifier keys URL');
    }
    if (parsedUrl.protocol !== 'https:') {
      throw new Error('Verifier keys endpoint must use HTTPS');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const resp = await fetch(parsedUrl.toString(), {
        method: 'GET',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!resp.ok) {
        throw new Error(`Google verifier keys fetch failed with HTTP ${resp.status}`);
      }
      const data = (await resp.json()) as { keys?: AdMobVerifierKey[] };
      if (!data || !Array.isArray(data.keys)) {
        throw new Error('Invalid verifier-keys.json payload');
      }
      const cacheTtlMs = parseCacheControlMaxAgeMs(resp.headers.get('cache-control'));
      return { keys: data.keys, cacheTtlMs };
    } finally {
      clearTimeout(timer);
    }
  }

  const fetchKeys = options.verifierKeysFetcher || defaultFetchVerifierKeys;

  const buildCache = async (nowMs: number) => {
    const result = await fetchKeys();
    if (!result || !Array.isArray(result.keys)) {
      throw new Error('Verifier key payload must contain a keys array');
    }
    const map = new Map<string, string>();
    for (const item of result.keys) {
      if (!item || item.keyId === undefined || typeof item.pem !== 'string') continue;
      const cleanId = String(item.keyId).trim();
      const cleanPem = item.pem.trim();
      if (!/^[a-zA-Z0-9_-]{1,64}$/.test(cleanId)) continue;
      if (!cleanPem.includes('-----BEGIN PUBLIC KEY-----')) continue;
      try {
        createPublicKey(cleanPem);
        map.set(cleanId, cleanPem);
      } catch {
        // Ignore malformed public key entry
      }
    }
    if (map.size === 0) {
      throw new Error('No valid ECDSA public keys found in verifier keys response');
    }
    const ttlMs = clampInt(result.cacheTtlMs, 6 * 60 * 60 * 1000, 60_000, 12 * 60 * 60 * 1000);
    const expiresAtMs = nowMs + ttlMs;
    verifierKeyCache = {
      keysById: map,
      fetchedAtMs: nowMs,
      expiresAtMs,
      maxStaleUntilMs: expiresAtMs + staleGraceMs,
    };
    return verifierKeyCache;
  };

  async function resolveVerifierPem(keyId: string, nowMs: number): Promise<string | null> {
    try {
      if (!verifierKeyCache || nowMs >= verifierKeyCache.expiresAtMs) {
        await buildCache(nowMs);
      }
      let pem = verifierKeyCache?.keysById.get(keyId) || null;
      // Refresh once on unknown key_id if last fetch was >= 30s ago (handles key rotation safely)
      if (!pem && verifierKeyCache && nowMs - verifierKeyCache.fetchedAtMs >= 30_000) {
        await buildCache(nowMs);
        pem = verifierKeyCache?.keysById.get(keyId) || null;
      }
      return pem;
    } catch (err: any) {
      await writeSecurityAlert(getDb(), {
        eventType: 'admob_verifier_key_error',
        summary: `AdMob verifier key fetch/validation failed: ${String(err?.message || 'unknown error').slice(0, 120)}`,
        dedupKey: `admob_key_error:${String(err?.message || 'fetch_failed').slice(0, 48)}`,
      });
      // Fail-closed once stale grace window has elapsed (or if no cache exists)
      if (verifierKeyCache && nowMs < verifierKeyCache.maxStaleUntilMs) {
        return verifierKeyCache.keysById.get(keyId) || null;
      }
      verifierKeyCache = null;
      return null;
    }
  }

  async function loadSettings(db: Firestore): Promise<KingPlaySettings> {
    let snap: any;
    try {
      snap = await db.collection('king_play_settings').doc('config').get();
    } catch {
      throw new KingPlayConfigError('Failed to read KING PLAY settings from Firestore.');
    }
    if (!snap.exists) {
      return structuredClone(DEFAULT_KING_PLAY_SETTINGS);
    }
    return validateStoredKingPlaySettings(snap.data());
  }

  async function readSettingsInTx(tx: any, db: Firestore): Promise<KingPlaySettings> {
    const configRef = db.collection('king_play_settings').doc('config');
    let snap: any;
    try {
      snap = await tx.get(configRef);
    } catch {
      throw new KingPlayConfigError('Failed to read KING PLAY settings inside transaction.');
    }
    if (!snap.exists) {
      return structuredClone(DEFAULT_KING_PLAY_SETTINGS);
    }
    return validateStoredKingPlaySettings(snap.data());
  }

  async function handleEndpointFailure(
    db: Firestore,
    endpoint: string,
    err: any,
    res: Response,
    fallbackMessage: string
  ) {
    if (err instanceof KingPlayConfigError) {
      await writeSecurityAlert(db, {
        eventType: 'configuration_failure',
        summary: `KING PLAY configuration unavailable on ${endpoint}: ${err.message.slice(0, 120)}`,
        dedupKey: `config_failure:${endpoint}`,
      });
      return res.status(503).json({
        ok: false,
        code: 'CONFIG_UNAVAILABLE',
        error: { message: 'KING PLAY configuration is currently unavailable.' },
      });
    }
    if (err && typeof err.statusCode === 'number') {
      return res.status(err.statusCode).json({
        ok: false,
        code: err.code || 'INVALID_REQUEST',
        error: { message: err.message },
      });
    }
    console.error(`[KING PLAY] ${endpoint} error:`, err);
    return res.status(500).json({ ok: false, error: { message: fallbackMessage } });
  }

  async function writeAuditLog(
    db: Firestore,
    entry: {
      eventType: string;
      actorUid: string;
      actorEmail?: string;
      intentId?: string;
      practiceSessionId?: string;
      transactionId?: string;
      benefitId?: string;
      reason?: string;
      details?: Record<string, unknown>;
      createdAt: string;
    }
  ) {
    try {
      const ref = db.collection('king_play_audit_logs').doc();
      await ref.set({
        id: ref.id,
        ...entry,
      });
    } catch (err) {
      console.warn('[KING PLAY Audit] Failed to write audit log:', err);
    }
  }

  // 1. GET /api/king-play/config
  app.get(
    '/api/king-play/config',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    kingPlayGeneralRateLimiter,
    async (req, res) => {
    try {
      const user = (req as any).user as KingPlayVerifiedUser;
      const db = getDb();
      const now = getNow();
      const nowIso = now.toISOString();
      const settings = await loadSettings(db);
      const dateKey = getKingPlayDateKey(now, settings.timezone);

      const wrapperCheck = isAndroidWrapperRequest(req);
      const limitSnap = await db.collection('king_play_user_limits').doc(`${user.uid}_${dateKey}`).get();
      const limitData = limitSnap.exists ? limitSnap.data() || {} : {};
      const verifiedToday = Math.max(0, Number(limitData.verifiedCount) || 0);
      const remainingDailyQuota = Math.max(0, settings.dailyLimitPerUser - verifiedToday);

      const benefitsSnap = await db
        .collection('king_play_benefits')
        .where('uid', '==', user.uid)
        .where('status', '==', 'active')
        .orderBy('createdAt', 'desc')
        .limit(25)
        .get();

      const activeBenefits = benefitsSnap.docs
        .map((d) => d.data())
        .filter(
          (b: any) =>
            b &&
            b.status === 'active' &&
            Number(b.remainingUses) > 0 &&
            typeof b.expiresAt === 'string' &&
            b.expiresAt > nowIso &&
            isValidBenefitType(b.benefitType)
        )
        .map((b: any) => ({
          id: b.id,
          gameId: sanitizeSafeGameId(b.gameId) || b.gameId,
          practiceSessionId: b.practiceSessionId,
          benefitType: b.benefitType,
          remainingUses: b.remainingUses,
          expiresAt: b.expiresAt,
          createdAt: b.createdAt,
        }));

      const enabledBenefitTypes = ALLOWED_KING_PLAY_BENEFITS.filter((b) => settings.enabledBenefits[b]);
      const adsAvailable =
        settings.enabled &&
        !settings.killSwitchActive &&
        settings.rewardedAdsEnabled !== false &&
        enabledBenefitTypes.length > 0 &&
        settings.allowedPracticeGameIds.length > 0 &&
        (!settings.androidWrapperOnly || wrapperCheck.ok);

      return res.json({
        ok: true,
        enabled: settings.enabled,
        killSwitchActive: settings.killSwitchActive,
        rewardedAdsEnabled: settings.rewardedAdsEnabled !== false,
        androidWrapperOnly: settings.androidWrapperOnly,
        wrapperDetected: wrapperCheck.ok,
        platform: wrapperCheck.platform,
        testModeOnly: settings.testModeOnly,
        adsAvailable,
        adUnitId: settings.allowedAdUnitIds[0] || OFFICIAL_TEST_REWARDED_AD_UNIT_ID,
        allowedPracticeGameIds: settings.allowedPracticeGameIds,
        enabledBenefits: enabledBenefitTypes,
        disabledBenefits: ['practice_boost'],
        dailyLimitPerUser: settings.dailyLimitPerUser,
        hintDailyLimit: settings.hintDailyLimit,
        undoDailyLimit: settings.undoDailyLimit,
        revealDailyLimit: settings.revealDailyLimit,
        totalDailyBenefits: settings.totalDailyBenefits,
        maxBenefitsPerSession: settings.maxBenefitsPerSession,
        timezone: settings.timezone,
        verifiedToday,
        remainingDailyQuota,
        cooldownSeconds: settings.cooldownSeconds,
        activeBenefits,
      });
    } catch (err: any) {
      return handleEndpointFailure(getDb(), '/api/king-play/config', err, res, 'Failed to load KING PLAY config.');
    }
  });

  // 2. POST /api/king-play/practice/session (Authoritative non-coin practice session creation)
  app.post(
    '/api/king-play/practice/session',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    jsonParser,
    practiceSessionRateLimiter,
    async (req, res) => {
      const db = getDb();
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const now = getNow();
        const nowMs = now.getTime();
        const nowIso = now.toISOString();
        const settings = await loadSettings(db);

        if (!settings.enabled || settings.killSwitchActive) {
          return res.status(503).json({
            ok: false,
            code: settings.killSwitchActive ? 'KILL_SWITCH_ACTIVE' : 'KING_PLAY_DISABLED',
            error: { message: 'KING PLAY practice sessions are temporarily unavailable.' },
          });
        }

        if (settings.androidWrapperOnly) {
          const wrapperCheck = isAndroidWrapperRequest(req);
          if (!wrapperCheck.ok) {
            return res.status(403).json({
              ok: false,
              code: 'ANDROID_WRAPPER_REQUIRED',
              error: { message: wrapperCheck.reason || 'Android app wrapper required.' },
            });
          }
        }

        const body = isPlainObject(req.body) ? req.body : {};
        const gameId = sanitizeSafeGameId(body.gameId);
        const gameCheck = isPracticeGameAllowed(gameId, settings);
        if (!gameCheck.ok) {
          return res.status(gameCheck.status).json({
            ok: false,
            code: gameCheck.code,
            error: { message: gameCheck.message },
          });
        }

        const sessionId = `kps_${randomBytes(12).toString('hex')}`;
        const expiresAtIso = new Date(nowMs + settings.practiceSessionTtlSeconds * 1000).toISOString();
        const sessionRef = db.collection('king_play_practice_sessions').doc(sessionId);

        await sessionRef.set({
          id: sessionId,
          uid: user.uid,
          gameId,
          mode: 'practice',
          isPracticeOnly: true,
          monetaryRewardAllowed: false,
          benefitsGrantedCount: 0,
          status: 'active',
          createdAt: nowIso,
          expiresAt: expiresAtIso,
        });

        await writeAuditLog(db, {
          eventType: 'practice_session_created',
          actorUid: user.uid,
          practiceSessionId: sessionId,
          details: { gameId },
          createdAt: nowIso,
        });

        return res.status(201).json({
          ok: true,
          sessionId,
          gameId,
          mode: 'practice',
          isPracticeOnly: true,
          monetaryRewardAllowed: false,
          expiresAt: expiresAtIso,
        });
      } catch (err: any) {
        return handleEndpointFailure(
          db,
          '/api/king-play/practice/session',
          err,
          res,
          'Failed to create practice session.'
        );
      }
    }
  );

  // 3. POST /api/king-play/ads/intent
  app.post(
    '/api/king-play/ads/intent',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    jsonParser,
    intentRateLimiter,
    async (req, res) => {
      const db = getDb();
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const now = getNow();
        const nowMs = now.getTime();
        const nowIso = now.toISOString();
        const body = isPlainObject(req.body) ? req.body : {};
        const gameId = sanitizeSafeGameId(body.gameId);
        const practiceSessionId = sanitizeSafeDocId(body.practiceSessionId);
        const rawBenefit = String(body.benefitType || '').trim();
        const requestedAdUnitRaw = typeof body.adUnitId === 'string' ? body.adUnitId.trim() : '';

        const sessionRef = practiceSessionId
          ? db.collection('king_play_practice_sessions').doc(practiceSessionId)
          : null;
        const intentId = `kpi_${randomBytes(12).toString('hex')}`;
        const intentRef = db.collection('king_play_ad_intents').doc(intentId);
        const auditRef = db.collection('king_play_audit_logs').doc();

        const txResult = await db.runTransaction(async (tx) => {
          const settings = await readSettingsInTx(tx, db);

          if (!settings.enabled || settings.killSwitchActive || settings.rewardedAdsEnabled === false) {
            return {
              blocked: true as const,
              status: 503,
              code: settings.killSwitchActive
                ? 'KILL_SWITCH_ACTIVE'
                : (settings.rewardedAdsEnabled === false ? 'REWARDED_ADS_DISABLED' : 'KING_PLAY_DISABLED'),
              message: 'KING PLAY rewarded ads are temporarily unavailable.',
            };
          }

          if (settings.androidWrapperOnly) {
            const wrapperCheck = isAndroidWrapperRequest(req);
            if (!wrapperCheck.ok) {
              return {
                blocked: true as const,
                status: 403,
                code: 'ANDROID_WRAPPER_REQUIRED',
                message: wrapperCheck.reason || 'Android app wrapper required.',
              };
            }
          }

          const gameCheck = isPracticeGameAllowed(gameId, settings);
          if (!gameCheck.ok) {
            return {
              blocked: true as const,
              status: gameCheck.status,
              code: gameCheck.code,
              message: gameCheck.message,
            };
          }

          if (!practiceSessionId || !sessionRef) {
            return {
              blocked: true as const,
              status: 400,
              code: 'INVALID_PRACTICE_SESSION_ID',
              message: 'Valid practiceSessionId is required.',
            };
          }

          if (!isValidBenefitType(rawBenefit) || !settings.enabledBenefits[rawBenefit]) {
            return {
              blocked: true as const,
              status: 400,
              code: 'INVALID_BENEFIT_TYPE',
              message: 'Requested benefit type is not allowed or is disabled.',
            };
          }

          const requestedAdUnit = requestedAdUnitRaw || settings.allowedAdUnitIds[0];
          if (!requestedAdUnit || !settings.allowedAdUnitIds.includes(requestedAdUnit)) {
            return {
              blocked: true as const,
              status: 403,
              code: 'AD_UNIT_NOT_ALLOWED',
              message: 'Requested Ad Unit ID is not allowlisted.',
            };
          }

          const dateKey = getKingPlayDateKey(now, settings.timezone);
          const limitRef = db.collection('king_play_user_limits').doc(`${user.uid}_${dateKey}`);
          const [limitSnap, sessionSnap] = await Promise.all([tx.get(limitRef), tx.get(sessionRef)]);

          if (!sessionSnap.exists) {
            return {
              blocked: true as const,
              status: 404,
              code: 'PRACTICE_SESSION_NOT_FOUND',
              message: 'Active practice session not found.',
            };
          }

          const sessionData = sessionSnap.data()!;
          if (sessionData.uid !== user.uid) {
            return {
              blocked: true as const,
              status: 403,
              code: 'PRACTICE_SESSION_FORBIDDEN',
              message: 'Practice session belongs to another user.',
            };
          }

          if (
            sessionData.mode !== 'practice' ||
            sessionData.isPracticeOnly !== true ||
            sessionData.monetaryRewardAllowed !== false
          ) {
            return {
              blocked: true as const,
              status: 403,
              code: 'PRACTICE_MODE_REQUIRED',
              message: 'Session is not restricted to non-monetary practice mode.',
            };
          }

          if (sanitizeSafeGameId(sessionData.gameId) !== gameId) {
            return {
              blocked: true as const,
              status: 403,
              code: 'SESSION_GAME_MISMATCH',
              message: 'Practice session is bound to a different game.',
            };
          }

          if (sessionData.status !== 'active') {
            return {
              blocked: true as const,
              status: 409,
              code: 'PRACTICE_SESSION_INACTIVE',
              message: 'Practice session is no longer active.',
            };
          }

          if (typeof sessionData.expiresAt !== 'string' || sessionData.expiresAt <= nowIso) {
            tx.update(sessionRef, { status: 'expired' });
            return {
              blocked: true as const,
              status: 410,
              code: 'PRACTICE_SESSION_EXPIRED',
              message: 'Practice session has expired.',
            };
          }

          const limitData = limitSnap.exists ? limitSnap.data() || {} : {};
          const verifiedCount = Math.max(0, Number(limitData.verifiedCount) || 0);
          const benefitCounts = normalizeBenefitCounts(limitData.benefitCounts);
          const totalBenefitsCount = Math.max(0, Number(limitData.totalBenefitsCount ?? verifiedCount) || 0);
          const sessionBenefitsGranted = Math.max(0, Number(sessionData.benefitsGrantedCount) || 0);
          const perBenefitLimit = getDailyLimitForBenefit(rawBenefit, settings);

          if (verifiedCount >= settings.dailyLimitPerUser) {
            return {
              blocked: true as const,
              status: 429,
              code: 'DAILY_LIMIT_REACHED',
              quotaAbuse: true,
              dateKey,
              message: `Daily rewarded benefit limit reached (${verifiedCount}/${settings.dailyLimitPerUser}).`,
            };
          }

          if (totalBenefitsCount >= settings.totalDailyBenefits) {
            return {
              blocked: true as const,
              status: 429,
              code: 'TOTAL_DAILY_LIMIT_REACHED',
              quotaAbuse: true,
              dateKey,
              message: `Total daily benefits limit reached (${totalBenefitsCount}/${settings.totalDailyBenefits}).`,
            };
          }

          if (benefitCounts[rawBenefit] >= perBenefitLimit) {
            return {
              blocked: true as const,
              status: 429,
              code: 'BENEFIT_DAILY_LIMIT_REACHED',
              quotaAbuse: true,
              dateKey,
              message: `Daily ${rawBenefit} quota reached (${benefitCounts[rawBenefit]}/${perBenefitLimit}).`,
            };
          }

          if (sessionBenefitsGranted >= settings.maxBenefitsPerSession) {
            return {
              blocked: true as const,
              status: 429,
              code: 'SESSION_BENEFIT_LIMIT_REACHED',
              quotaAbuse: true,
              dateKey,
              message: `Per-session benefits limit reached (${sessionBenefitsGranted}/${settings.maxBenefitsPerSession}).`,
            };
          }

          if (settings.cooldownSeconds > 0) {
            const lastIntentMs = limitData.lastIntentAt ? Date.parse(String(limitData.lastIntentAt)) : 0;
            const lastVerifiedMs = limitData.lastVerifiedAt ? Date.parse(String(limitData.lastVerifiedAt)) : 0;
            const lastActionMs = Math.max(
              Number.isFinite(lastIntentMs) ? lastIntentMs : 0,
              Number.isFinite(lastVerifiedMs) ? lastVerifiedMs : 0
            );
            const elapsedMs = nowMs - lastActionMs;
            if (lastActionMs > 0 && elapsedMs < settings.cooldownSeconds * 1000) {
              const retryAfterSec = Math.ceil((settings.cooldownSeconds * 1000 - elapsedMs) / 1000);
              return {
                blocked: true as const,
                status: 429,
                code: 'COOLDOWN_ACTIVE',
                message: `Please wait ${retryAfterSec}s before starting another rewarded ad.`,
                retryAfterSec,
              };
            }
          }

          const expiresAtIso = new Date(nowMs + settings.intentTtlSeconds * 1000).toISOString();

          tx.set(
            limitRef,
            {
              uid: user.uid,
              dateKey,
              verifiedCount,
              totalBenefitsCount,
              benefitCounts,
              intentCount: Math.max(0, Number(limitData.intentCount) || 0) + 1,
              lastIntentAt: nowIso,
              lastVerifiedAt: limitData.lastVerifiedAt || '',
              updatedAt: nowIso,
            },
            { merge: true }
          );

          tx.set(intentRef, {
            id: intentId,
            uid: user.uid,
            gameId,
            practiceSessionId,
            benefitType: rawBenefit,
            expectedReward: {
              type: rawBenefit,
              uses: 1,
              monetaryValue: 0,
            },
            adUnitId: requestedAdUnit,
            status: 'pending',
            ssvTransactionId: '',
            benefitId: '',
            createdAt: nowIso,
            expiresAt: expiresAtIso,
            verifiedAt: '',
          });

          tx.set(auditRef, {
            id: auditRef.id,
            eventType: 'ad_intent_created',
            actorUid: user.uid,
            intentId,
            practiceSessionId,
            details: { gameId, benefitType: rawBenefit, adUnitId: requestedAdUnit },
            createdAt: nowIso,
          });

          return { blocked: false as const, requestedAdUnit, expiresAtIso };
        });

        if (txResult.blocked) {
          if ((txResult as any).quotaAbuse) {
            await writeSecurityAlert(db, {
              eventType: 'quota_abuse',
              summary: `Quota limit blocked (${txResult.code}) for user ${user.uid} on ${rawBenefit}`,
              uid: user.uid,
              dedupKey: `quota_abuse:${user.uid}:${txResult.code}:${(txResult as any).dateKey || 'utc'}`,
            });
          }
          return res.status(txResult.status).json({
            ok: false,
            code: txResult.code,
            retryAfterSec: (txResult as any).retryAfterSec,
            error: { message: txResult.message },
          });
        }

        return res.status(201).json({
          ok: true,
          intentId,
          practiceSessionId,
          adUnitId: txResult.requestedAdUnit,
          gameId,
          benefitType: rawBenefit,
          expiresAt: txResult.expiresAtIso,
          userId: user.uid,
          customData: intentId,
        });
      } catch (err: any) {
        return handleEndpointFailure(db, '/api/king-play/ads/intent', err, res, 'Failed to create ad intent.');
      }
    }
  );

  // 4. GET /api/king-play/ads/ssv-callback (Server-to-Server Google AdMob Verification)
  app.get('/api/king-play/ads/ssv-callback', ssvCallbackRateLimiter, async (req, res) => {
    const db = getDb();
    const now = getNow();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();

    // Step 1: Parse and strictly validate callback query structure (NO audit logs written on invalid/unsigned requests)
    const parsed = extractSignedSsvParts(req.originalUrl || req.url);
    if (!parsed.ok || !parsed.messageToVerify || !parsed.signatureBase64Url || !parsed.keyId) {
      const errCode = parsed.errorCode || 'MALFORMED_CALLBACK';
      warnRejectedSsv(errCode, nowMs);
      await writeSecurityAlert(db, {
        eventType: 'ssv_malformed_callback',
        summary: `Rejected malformed/unsigned SSV callback (${errCode})`,
        dedupKey: `ssv_malformed:${errCode}`,
      });
      return res.status(400).json({
        ok: false,
        code: errCode,
        error: { message: parsed.errorMessage || 'Malformed SSV callback.' },
      });
    }

    const {
      messageToVerify,
      signatureBase64Url,
      keyId,
      adUnit,
      adNetwork,
      customData: intentId,
      rewardAmount,
      rewardItem,
      timestampMs,
      transactionId,
      userId,
    } = parsed as Required<ParsedSsvQuery>;

    try {
      // Step 2: Cryptographically verify signature BEFORE reading settings/intent or writing audit logs
      const pem = await resolveVerifierPem(keyId, nowMs);
      if (!pem) {
        warnRejectedSsv('UNKNOWN_KEY_ID', nowMs);
        await writeSecurityAlert(db, {
          eventType: 'ssv_unknown_key',
          summary: `SSV callback rejected due to unknown/unavailable verifier key_id (${keyId})`,
          uid: userId,
          eventId: transactionId,
          dedupKey: `ssv_unknown_key:${keyId}`,
        });
        return res.status(403).json({
          ok: false,
          code: 'UNKNOWN_KEY_ID',
          error: { message: 'Unknown or unavailable verifier key_id.' },
        });
      }

      const signatureValid = verifyAdMobEcdsaSignature(messageToVerify, signatureBase64Url, pem);
      if (!signatureValid) {
        warnRejectedSsv('INVALID_SSV_SIGNATURE', nowMs);
        await writeSecurityAlert(db, {
          eventType: 'ssv_invalid_signature',
          summary: `SSV cryptographic signature verification failed for key_id ${keyId}`,
          uid: userId,
          eventId: transactionId,
          dedupKey: `ssv_invalid_sig:${keyId}`,
        });
        return res.status(403).json({
          ok: false,
          code: 'INVALID_SSV_SIGNATURE',
          error: { message: 'SSV cryptographic signature verification failed.' },
        });
      }

      // Step 3: Load settings fail-closed & check timestamp/ad_unit before transaction
      const preSettings = await loadSettings(db);

      const futureSkewLimitMs = 2 * 60 * 1000;
      if (
        timestampMs > nowMs + futureSkewLimitMs ||
        nowMs - timestampMs > preSettings.ssvMaxTimestampSkewMs
      ) {
        await writeAuditLog(db, {
          eventType: 'ssv_rejected',
          actorUid: userId,
          intentId,
          transactionId,
          reason: 'CALLBACK_TIMESTAMP_EXPIRED',
          details: { timestampMs, nowMs },
          createdAt: nowIso,
        });
        return res.status(400).json({
          ok: false,
          code: 'CALLBACK_TIMESTAMP_EXPIRED',
          error: { message: 'SSV callback timestamp is outside the allowed window.' },
        });
      }

      const isAllowlistedAdUnit = preSettings.allowedAdUnitIds.some((allowed) => isAdUnitMatch(adUnit, allowed));
      if (!isAllowlistedAdUnit) {
        await writeAuditLog(db, {
          eventType: 'ssv_rejected',
          actorUid: userId,
          intentId,
          transactionId,
          reason: 'AD_UNIT_NOT_ALLOWED',
          details: { adUnit },
          createdAt: nowIso,
        });
        await writeSecurityAlert(db, {
          eventType: 'ssv_ad_unit_mismatch',
          summary: `SSV callback presented disallowed ad_unit (${adUnit.slice(0, 48)})`,
          uid: userId,
          eventId: transactionId,
          dedupKey: `ssv_ad_unit:${adUnit.slice(0, 48)}`,
        });
        return res.status(403).json({
          ok: false,
          code: 'AD_UNIT_NOT_ALLOWED',
          error: { message: 'Callback ad_unit is not allowlisted.' },
        });
      }

      // Step 3B: Delegate Cube Shooter Store SSV intents (`kcsi_*`) to isolated transactional handler
      if (intentId.startsWith('kcsi_')) {
        const outcome = await fulfillCubeShooterSsvCallback(db, {
          intentId,
          transactionId,
          userId,
          adUnit,
          adNetwork: adNetwork || '',
          rewardItem: rewardItem || '',
          rewardAmount,
          keyId,
          timestampMs,
          now,
          settings: preSettings,
        });

        if (outcome.body?.idempotentReplay) {
          await writeSecurityAlert(db, {
            eventType: 'ssv_replay_attempt',
            summary: `Duplicate Cube Shooter SSV replay safely blocked for tx ${transactionId}`,
            uid: userId,
            eventId: transactionId,
            dedupKey: `ssv_replay:${transactionId}`,
          });
        } else if (outcome.body?.code === 'USER_MISMATCH') {
          await writeSecurityAlert(db, {
            eventType: 'ssv_user_mismatch',
            summary: `Cube Shooter SSV user_id (${userId}) mismatch on intent ${intentId}`,
            uid: userId,
            eventId: transactionId,
            dedupKey: `ssv_user_mismatch:${intentId}`,
          });
        }

        return res.status(outcome.status).json(outcome.body);
      }

      // Step 3C: Delegate Cube200 SSV intents (`kc200_*`) to isolated transactional handler
      if (intentId.startsWith('kc200_')) {
        const outcome = await fulfillCube200SsvCallback(db, {
          intentId,
          transactionId,
          userId,
          adUnit,
          adNetwork: adNetwork || '',
          rewardItem: rewardItem || '',
          rewardAmount,
          keyId,
          timestampMs,
          now,
          settings: preSettings,
        });

        if (outcome.body?.idempotentReplay) {
          await writeSecurityAlert(db, {
            eventType: 'ssv_replay_attempt',
            summary: `Duplicate Cube200 SSV replay safely blocked for tx ${transactionId}`,
            uid: userId,
            eventId: transactionId,
            dedupKey: `ssv_replay:${transactionId}`,
          });
        } else if (outcome.body?.code === 'USER_MISMATCH') {
          await writeSecurityAlert(db, {
            eventType: 'ssv_user_mismatch',
            summary: `Cube200 SSV user_id (${userId}) mismatch on intent ${intentId}`,
            uid: userId,
            eventId: transactionId,
            dedupKey: `ssv_user_mismatch:${intentId}`,
          });
        }

        return res.status(outcome.status).json(outcome.body);
      }

      // Step 4: Atomic idempotency, settings, quota re-check, intent, and non-coin practice session transaction
      const ssvEventRef = db.collection('king_play_ssv_events').doc(transactionId);
      const intentRef = db.collection('king_play_ad_intents').doc(intentId);
      const benefitId = `kpb_${randomBytes(12).toString('hex')}`;
      const benefitRef = db.collection('king_play_benefits').doc(benefitId);
      const auditRef = db.collection('king_play_audit_logs').doc();

      const txOutcome = await db.runTransaction(async (tx) => {
        const [settings, ssvSnap, intentSnap] = await Promise.all([
          readSettingsInTx(tx, db),
          tx.get(ssvEventRef),
          tx.get(intentRef),
        ]);

        // Replay-safe idempotency: duplicate transaction_id returns 200 without double granting
        if (ssvSnap.exists) {
          return {
            ok: true as const,
            status: 200,
            idempotentReplay: true,
            granted: false,
            benefitId: String(ssvSnap.data()?.benefitId || ''),
          };
        }

        if (!intentSnap.exists) {
          return {
            ok: false as const,
            status: 404,
            code: 'INTENT_NOT_FOUND',
            message: 'Ad intent does not exist.',
          };
        }

        const intentData = intentSnap.data()!;
        const intentGameId = sanitizeSafeGameId(intentData.gameId);
        const intentSessionId = sanitizeSafeDocId(intentData.practiceSessionId);
        const dateKey = getKingPlayDateKey(now, settings.timezone);
        const limitRef = db.collection('king_play_user_limits').doc(`${userId}_${dateKey}`);
        const sessionRef = intentSessionId
          ? db.collection('king_play_practice_sessions').doc(intentSessionId)
          : null;

        // Complete all transaction reads BEFORE any writes
        const [limitSnap, sessionSnap] = await Promise.all([
          tx.get(limitRef),
          sessionRef ? tx.get(sessionRef) : Promise.resolve(null),
        ]);

        if (intentData.uid !== userId) {
          return {
            ok: false as const,
            status: 403,
            code: 'USER_MISMATCH',
            message: 'SSV user_id does not match intent owner.',
          };
        }

        if (!isAdUnitMatch(adUnit, String(intentData.adUnitId || ''))) {
          return {
            ok: false as const,
            status: 403,
            code: 'INTENT_AD_UNIT_MISMATCH',
            message: 'SSV ad_unit does not match intent ad unit.',
          };
        }

        if (intentData.status !== 'pending') {
          return {
            ok: false as const,
            status: 409,
            code: 'INTENT_NOT_PENDING',
            message: `Intent is already ${intentData.status}.`,
          };
        }

        if (typeof intentData.expiresAt !== 'string' || intentData.expiresAt <= nowIso) {
          tx.update(intentRef, { status: 'expired' });
          return {
            ok: false as const,
            status: 410,
            code: 'INTENT_EXPIRED',
            message: 'Ad intent expired before SSV completion.',
          };
        }

        const intentGameCheck = isPracticeGameAllowed(intentGameId, settings);
        if (!intentGameCheck.ok) {
          return {
            ok: false as const,
            status: intentGameCheck.status,
            code: intentGameCheck.code,
            message: intentGameCheck.message,
          };
        }

        if (!intentSessionId || !sessionRef || !sessionSnap || !sessionSnap.exists) {
          return {
            ok: false as const,
            status: 404,
            code: 'PRACTICE_SESSION_NOT_FOUND',
            message: 'Bound practice session was not found.',
          };
        }

        const sessionData = sessionSnap.data()!;
        if (
          sessionData.uid !== userId ||
          sanitizeSafeGameId(sessionData.gameId) !== intentGameId ||
          sessionData.mode !== 'practice' ||
          sessionData.isPracticeOnly !== true ||
          sessionData.monetaryRewardAllowed !== false ||
          sessionData.status !== 'active' ||
          typeof sessionData.expiresAt !== 'string' ||
          sessionData.expiresAt <= nowIso
        ) {
          return {
            ok: false as const,
            status: 403,
            code: 'PRACTICE_SESSION_INVALID',
            message: 'Bound practice session is invalid or expired.',
          };
        }

        if (!isValidBenefitType(intentData.benefitType)) {
          return {
            ok: false as const,
            status: 400,
            code: 'INVALID_INTENT_BENEFIT',
            message: 'Intent benefit is not permitted.',
          };
        }

        const benefitType: KingPlayBenefitType = intentData.benefitType;
        const limitData = limitSnap.exists ? limitSnap.data() || {} : {};
        const verifiedCount = Math.max(0, Number(limitData.verifiedCount) || 0);
        const benefitCounts = normalizeBenefitCounts(limitData.benefitCounts);
        const totalBenefitsCount = Math.max(0, Number(limitData.totalBenefitsCount ?? verifiedCount) || 0);
        const sessionBenefitsGranted = Math.max(0, Number(sessionData.benefitsGrantedCount) || 0);
        const perBenefitLimit = getDailyLimitForBenefit(benefitType, settings);

        // Authoritative atomic quota re-check at SSV fulfillment (blocks concurrent / multi-tab bypass)
        if (verifiedCount >= settings.dailyLimitPerUser) {
          return {
            ok: false as const,
            status: 429,
            code: 'DAILY_LIMIT_REACHED',
            quotaAbuse: true,
            dateKey,
            message: `Daily rewarded benefit limit reached (${verifiedCount}/${settings.dailyLimitPerUser}).`,
          };
        }
        if (totalBenefitsCount >= settings.totalDailyBenefits) {
          return {
            ok: false as const,
            status: 429,
            code: 'TOTAL_DAILY_LIMIT_REACHED',
            quotaAbuse: true,
            dateKey,
            message: `Total daily benefits limit reached (${totalBenefitsCount}/${settings.totalDailyBenefits}).`,
          };
        }
        if (benefitCounts[benefitType] >= perBenefitLimit) {
          return {
            ok: false as const,
            status: 429,
            code: 'BENEFIT_DAILY_LIMIT_REACHED',
            quotaAbuse: true,
            dateKey,
            message: `Daily ${benefitType} quota reached (${benefitCounts[benefitType]}/${perBenefitLimit}).`,
          };
        }
        if (sessionBenefitsGranted >= settings.maxBenefitsPerSession) {
          return {
            ok: false as const,
            status: 429,
            code: 'SESSION_BENEFIT_LIMIT_REACHED',
            quotaAbuse: true,
            dateKey,
            message: `Per-session benefits limit reached (${sessionBenefitsGranted}/${settings.maxBenefitsPerSession}).`,
          };
        }

        const benefitExpiresAt = new Date(nowMs + settings.benefitTtlSeconds * 1000).toISOString();
        const nextBenefitCounts = {
          ...benefitCounts,
          [benefitType]: benefitCounts[benefitType] + 1,
        };
        const nextVerifiedCount = verifiedCount + 1;
        const nextTotalBenefitsCount = totalBenefitsCount + 1;
        const nextSessionBenefitsGranted = sessionBenefitsGranted + 1;

        tx.set(ssvEventRef, {
          transactionId,
          intentId,
          uid: userId,
          gameId: intentGameId,
          practiceSessionId: intentSessionId,
          adNetwork: adNetwork || '',
          adUnit,
          expectedAdUnitId: intentData.adUnitId,
          rewardItem: rewardItem || '',
          rewardAmount,
          grantedBenefitType: benefitType,
          benefitId,
          keyId,
          signatureVerified: true,
          timestampMs,
          settledDuringKillSwitch: settings.killSwitchActive,
          processedAt: nowIso,
        });

        tx.update(intentRef, {
          status: 'verified',
          ssvTransactionId: transactionId,
          benefitId,
          verifiedAt: nowIso,
        });

        tx.set(
          limitRef,
          {
            uid: userId,
            dateKey,
            verifiedCount: nextVerifiedCount,
            totalBenefitsCount: nextTotalBenefitsCount,
            benefitCounts: nextBenefitCounts,
            lastVerifiedAt: nowIso,
            updatedAt: nowIso,
          },
          { merge: true }
        );

        tx.update(sessionRef, {
          benefitsGrantedCount: nextSessionBenefitsGranted,
          lastBenefitGrantedAt: nowIso,
        });

        tx.set(benefitRef, {
          id: benefitId,
          uid: userId,
          gameId: intentGameId,
          practiceSessionId: intentSessionId,
          benefitType,
          remainingUses: 1,
          status: 'active',
          monetaryValue: 0,
          sourceIntentId: intentId,
          ssvTransactionId: transactionId,
          createdAt: nowIso,
          expiresAt: benefitExpiresAt,
          consumedAt: '',
          consumedInSessionId: '',
        });

        tx.set(auditRef, {
          id: auditRef.id,
          eventType: settings.killSwitchActive ? 'ssv_verified_during_kill_switch' : 'ssv_verified',
          actorUid: userId,
          intentId,
          practiceSessionId: intentSessionId,
          transactionId,
          benefitId,
          details: {
            gameId: intentGameId,
            benefitType,
            adUnit,
            keyId,
          },
          createdAt: nowIso,
        });

        return {
          ok: true as const,
          status: 200,
          idempotentReplay: false,
          granted: true,
          benefitId,
          practiceSessionId: intentSessionId,
          benefitType,
        };
      });

      if (!txOutcome.ok) {
        await writeAuditLog(db, {
          eventType: 'ssv_rejected',
          actorUid: userId,
          intentId,
          transactionId,
          reason: txOutcome.code,
          details: { adUnit, keyId },
          createdAt: nowIso,
        });
        if ((txOutcome as any).quotaAbuse) {
          await writeSecurityAlert(db, {
            eventType: 'quota_abuse',
            summary: `SSV fulfillment blocked (${txOutcome.code}) for user ${userId}`,
            uid: userId,
            eventId: transactionId,
            dedupKey: `quota_abuse:${userId}:${txOutcome.code}:${(txOutcome as any).dateKey || 'utc'}`,
          });
        } else if (txOutcome.code === 'USER_MISMATCH' || txOutcome.code === 'INTENT_AD_UNIT_MISMATCH') {
          await writeSecurityAlert(db, {
            eventType: 'ssv_binding_mismatch',
            summary: `SSV rejected (${txOutcome.code}) for intent ${intentId}`,
            uid: userId,
            eventId: transactionId,
            dedupKey: `ssv_mismatch:${txOutcome.code}:${userId}`,
          });
        }
        return res.status(txOutcome.status).json({
          ok: false,
          code: txOutcome.code,
          error: { message: txOutcome.message },
        });
      }

      if (txOutcome.idempotentReplay) {
        await writeSecurityAlert(db, {
          eventType: 'ssv_replay_attempt',
          summary: `Duplicate SSV transaction_id replay detected (${transactionId})`,
          uid: userId,
          eventId: transactionId,
          dedupKey: `ssv_replay:${transactionId}`,
        });
      }

      return res.status(200).json(txOutcome);
    } catch (err: any) {
      return handleEndpointFailure(db, '/api/king-play/ads/ssv-callback', err, res, 'SSV processing failed.');
    }
  });

  // 5. GET /api/king-play/ads/intent/:intentId/status
  app.get(
    '/api/king-play/ads/intent/:intentId/status',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    kingPlayGeneralRateLimiter,
    async (req, res) => {
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const intentId = sanitizeSafeDocId(req.params.intentId);
        if (!intentId) {
          return res.status(400).json({ ok: false, code: 'INVALID_INTENT_ID', error: { message: 'Invalid intentId.' } });
        }

        const db = getDb();
        const nowIso = getNow().toISOString();
        const snap = await db.collection('king_play_ad_intents').doc(intentId).get();
        if (!snap.exists) {
          return res.status(404).json({ ok: false, code: 'INTENT_NOT_FOUND', error: { message: 'Intent not found.' } });
        }

        const data = snap.data()!;
        if (data.uid !== user.uid) {
          return res.status(403).json({ ok: false, code: 'FORBIDDEN', error: { message: 'Access denied.' } });
        }

        const effectiveStatus =
          data.status === 'pending' && typeof data.expiresAt === 'string' && data.expiresAt <= nowIso
            ? 'expired'
            : data.status;

        return res.json({
          ok: true,
          intentId: data.id,
          gameId: sanitizeSafeGameId(data.gameId) || data.gameId,
          practiceSessionId: data.practiceSessionId,
          benefitType: data.benefitType,
          status: effectiveStatus,
          benefitId: data.benefitId || null,
          expiresAt: data.expiresAt,
          verifiedAt: data.verifiedAt || null,
        });
      } catch (err: any) {
        console.error('[KING PLAY] /intent/status error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to check intent status.' } });
      }
    }
  );

  // 6. POST /api/king-play/benefits/consume
  app.post(
    '/api/king-play/benefits/consume',
    generalApiRateLimiter,
    authenticateFirebaseToken,
    jsonParser,
    consumeRateLimiter,
    async (req, res) => {
      const db = getDb();
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const body = isPlainObject(req.body) ? req.body : {};
        const benefitId = sanitizeSafeDocId(body.benefitId);
        const gameId = sanitizeSafeGameId(body.gameId);
        const practiceSessionId = sanitizeSafeDocId(body.practiceSessionId);

        if (!benefitId) {
          return res.status(400).json({
            ok: false,
            code: 'INVALID_BENEFIT_ID',
            error: { message: 'Valid benefitId is required.' },
          });
        }
        if (!gameId) {
          return res.status(400).json({
            ok: false,
            code: 'INVALID_GAME_ID',
            error: { message: 'Valid gameId is required.' },
          });
        }
        if (!practiceSessionId) {
          return res.status(400).json({
            ok: false,
            code: 'INVALID_PRACTICE_SESSION_ID',
            error: { message: 'Valid practiceSessionId is required.' },
          });
        }

        const nowIso = getNow().toISOString();
        const benefitRef = db.collection('king_play_benefits').doc(benefitId);
        const sessionRef = db.collection('king_play_practice_sessions').doc(practiceSessionId);
        const auditRef = db.collection('king_play_audit_logs').doc();

        const txResult = await db.runTransaction(async (tx) => {
          const [settings, snap, sessionSnap] = await Promise.all([
            readSettingsInTx(tx, db),
            tx.get(benefitRef),
            tx.get(sessionRef),
          ]);

          if (!settings.enabled || settings.killSwitchActive) {
            return {
              ok: false as const,
              status: 503,
              code: settings.killSwitchActive ? 'KILL_SWITCH_ACTIVE' : 'KING_PLAY_DISABLED',
              message: 'KING PLAY benefit consumption is temporarily unavailable.',
            };
          }

          const gameCheck = isPracticeGameAllowed(gameId, settings);
          if (!gameCheck.ok) {
            return {
              ok: false as const,
              status: gameCheck.status,
              code: gameCheck.code,
              message: gameCheck.message,
            };
          }

          if (!snap.exists) {
            return { ok: false as const, status: 404, code: 'BENEFIT_NOT_FOUND', message: 'Benefit not found.' };
          }
          const benefit = snap.data()!;
          if (benefit.uid !== user.uid) {
            return { ok: false as const, status: 403, code: 'FORBIDDEN', message: 'Benefit belongs to another user.' };
          }

          if (!sessionSnap.exists) {
            return {
              ok: false as const,
              status: 404,
              code: 'PRACTICE_SESSION_NOT_FOUND',
              message: 'Active practice session not found.',
            };
          }
          const session = sessionSnap.data()!;
          if (session.uid !== user.uid) {
            return {
              ok: false as const,
              status: 403,
              code: 'PRACTICE_SESSION_FORBIDDEN',
              message: 'Practice session belongs to another user.',
            };
          }
          if (
            session.mode !== 'practice' ||
            session.isPracticeOnly !== true ||
            session.monetaryRewardAllowed !== false
          ) {
            return {
              ok: false as const,
              status: 403,
              code: 'PRACTICE_MODE_REQUIRED',
              message: 'Practice session is not restricted to non-monetary practice mode.',
            };
          }
          if (sanitizeSafeGameId(session.gameId) !== gameId) {
            return {
              ok: false as const,
              status: 403,
              code: 'SESSION_GAME_MISMATCH',
              message: 'Practice session is bound to a different game.',
            };
          }
          if (session.status !== 'active') {
            return {
              ok: false as const,
              status: 409,
              code: 'PRACTICE_SESSION_INACTIVE',
              message: 'Practice session is not active.',
            };
          }
          if (typeof session.expiresAt !== 'string' || session.expiresAt <= nowIso) {
            tx.update(sessionRef, { status: 'expired' });
            return {
              ok: false as const,
              status: 410,
              code: 'PRACTICE_SESSION_EXPIRED',
              message: 'Practice session has expired.',
            };
          }

          if (sanitizeSafeGameId(benefit.gameId) !== gameId) {
            return {
              ok: false as const,
              status: 403,
              code: 'GAME_MISMATCH',
              message: 'Benefit is bound to a different game.',
            };
          }
          if (benefit.practiceSessionId !== practiceSessionId) {
            return {
              ok: false as const,
              status: 403,
              code: 'PRACTICE_SESSION_MISMATCH',
              message: 'Benefit is bound to a different practice session.',
            };
          }

          if (benefit.status !== 'active' || Number(benefit.remainingUses) <= 0) {
            return {
              ok: false as const,
              status: 409,
              code: 'BENEFIT_ALREADY_CONSUMED',
              message: 'Benefit has already been consumed or revoked.',
            };
          }
          if (typeof benefit.expiresAt !== 'string' || benefit.expiresAt <= nowIso) {
            tx.update(benefitRef, { status: 'expired', remainingUses: 0 });
            return {
              ok: false as const,
              status: 410,
              code: 'BENEFIT_EXPIRED',
              message: 'Benefit has expired.',
            };
          }
          if (!isValidBenefitType(benefit.benefitType)) {
            return {
              ok: false as const,
              status: 400,
              code: 'INVALID_BENEFIT_TYPE',
              message: 'Unsupported benefit type.',
            };
          }

          tx.update(benefitRef, {
            remainingUses: 0,
            status: 'consumed',
            consumedAt: nowIso,
            consumedInSessionId: practiceSessionId,
          });

          const canonicalBenefitGameId = sanitizeSafeGameId(benefit.gameId) || gameId;
          tx.set(auditRef, {
            id: auditRef.id,
            eventType: 'benefit_consumed',
            actorUid: user.uid,
            benefitId,
            intentId: benefit.sourceIntentId || '',
            practiceSessionId,
            details: { gameId: canonicalBenefitGameId, benefitType: benefit.benefitType },
            createdAt: nowIso,
          });

          return {
            ok: true as const,
            status: 200,
            benefitId,
            gameId: canonicalBenefitGameId,
            practiceSessionId,
            benefitType: benefit.benefitType,
            remainingUses: 0,
            consumedAt: nowIso,
          };
        });

        if (!txResult.ok) {
          return res.status(txResult.status).json({
            ok: false,
            code: txResult.code,
            error: { message: txResult.message },
          });
        }

        return res.json(txResult);
      } catch (err: any) {
        return handleEndpointFailure(db, '/api/king-play/benefits/consume', err, res, 'Failed to consume benefit.');
      }
    }
  );

  // 7. Super Admin Backend-Only Configuration & Kill Switch Controls
  app.get(
    '/api/king-play/admin/settings',
    generalApiRateLimiter,
    adminAuthGuard,
    adminSuperGuard,
    kingPlayGeneralRateLimiter,
    async (_req, res) => {
      const db = getDb();
      try {
        const settings = await loadSettings(db);
        return res.json({ ok: true, settings });
      } catch (err: any) {
        return handleEndpointFailure(
          db,
          '/api/king-play/admin/settings',
          err,
          res,
          'Failed to load KING PLAY settings.'
        );
      }
    }
  );

  app.patch(
    '/api/king-play/admin/settings',
    generalApiRateLimiter,
    adminAuthGuard,
    adminSuperGuard,
    kingPlayGeneralRateLimiter,
    jsonParser,
    async (req, res) => {
      const db = getDb();
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const nowIso = getNow().toISOString();

        if (!isPlainObject(req.body)) {
          return res.status(400).json({
            ok: false,
            code: 'INVALID_SETTINGS_PAYLOAD',
            error: { message: 'Settings update body must be a JSON object.' },
          });
        }
        const body = req.body;

        for (const boolKey of ['enabled', 'killSwitchActive', 'rewardedAdsEnabled', 'androidWrapperOnly', 'testModeOnly'] as const) {
          if (body[boolKey] !== undefined && typeof body[boolKey] !== 'boolean') {
            return res.status(400).json({
              ok: false,
              code: 'INVALID_SETTING_TYPE',
              error: { message: `"${boolKey}" must be a boolean.` },
            });
          }
        }

        if (body.enabledBenefits !== undefined) {
          if (!isPlainObject(body.enabledBenefits)) {
            return res.status(400).json({
              ok: false,
              code: 'INVALID_SETTING_TYPE',
              error: { message: '"enabledBenefits" must be an object.' },
            });
          }
          if (
            body.enabledBenefits.practice_boost !== undefined &&
            body.enabledBenefits.practice_boost !== false
          ) {
            return res.status(400).json({
              ok: false,
              code: 'PRACTICE_BOOST_FORBIDDEN',
              error: { message: 'practice_boost remains disabled and cannot be enabled.' },
            });
          }
          for (const benefitKey of ALLOWED_KING_PLAY_BENEFITS) {
            const val = body.enabledBenefits[benefitKey];
            if (val !== undefined && typeof val !== 'boolean') {
              return res.status(400).json({
                ok: false,
                code: 'INVALID_SETTING_TYPE',
                error: { message: `"enabledBenefits.${benefitKey}" must be a boolean.` },
              });
            }
          }
        }

        const intChecks: Array<{ key: string; min: number; max: number }> = [
          { key: 'dailyLimitPerUser', min: KING_PLAY_QUOTA_BOUNDS.dailyLimitPerUser.min, max: KING_PLAY_QUOTA_BOUNDS.dailyLimitPerUser.max },
          { key: 'hintDailyLimit', min: KING_PLAY_QUOTA_BOUNDS.hintDailyLimit.min, max: KING_PLAY_QUOTA_BOUNDS.hintDailyLimit.max },
          { key: 'undoDailyLimit', min: KING_PLAY_QUOTA_BOUNDS.undoDailyLimit.min, max: KING_PLAY_QUOTA_BOUNDS.undoDailyLimit.max },
          { key: 'revealDailyLimit', min: KING_PLAY_QUOTA_BOUNDS.revealDailyLimit.min, max: KING_PLAY_QUOTA_BOUNDS.revealDailyLimit.max },
          { key: 'totalDailyBenefits', min: KING_PLAY_QUOTA_BOUNDS.totalDailyBenefits.min, max: KING_PLAY_QUOTA_BOUNDS.totalDailyBenefits.max },
          { key: 'maxBenefitsPerSession', min: KING_PLAY_QUOTA_BOUNDS.maxBenefitsPerSession.min, max: KING_PLAY_QUOTA_BOUNDS.maxBenefitsPerSession.max },
          { key: 'cooldownSeconds', min: 0, max: 3600 },
          { key: 'intentTtlSeconds', min: 60, max: 1800 },
          { key: 'benefitTtlSeconds', min: 60, max: 86400 },
          { key: 'practiceSessionTtlSeconds', min: 60, max: 86400 },
          { key: 'ssvMaxTimestampSkewMs', min: 60_000, max: 3_600_000 },
        ];
        for (const { key, min, max } of intChecks) {
          if (body[key] !== undefined) {
            const v = body[key];
            if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) {
              return res.status(400).json({
                ok: false,
                code: 'INVALID_SETTING_RANGE',
                error: { message: `"${key}" must be an integer between ${min} and ${max}.` },
              });
            }
          }
        }

        if (body.timezone !== undefined) {
          if (typeof body.timezone !== 'string' || !isValidTimeZone(body.timezone.trim())) {
            return res.status(400).json({
              ok: false,
              code: 'INVALID_TIMEZONE',
              error: { message: 'Invalid IANA timezone string.' },
            });
          }
        }

        if (body.allowedPracticeGameIds !== undefined) {
          if (!Array.isArray(body.allowedPracticeGameIds) || body.allowedPracticeGameIds.length > 50) {
            return res.status(400).json({
              ok: false,
              code: 'INVALID_PRACTICE_GAME_ALLOWLIST',
              error: { message: 'allowedPracticeGameIds must be an array of at most 50 valid game IDs.' },
            });
          }
          for (const rawGame of body.allowedPracticeGameIds) {
            const cleanGame = sanitizeSafeGameId(rawGame);
            if (!cleanGame) {
              return res.status(400).json({
                ok: false,
                code: 'INVALID_GAME_ID',
                error: { message: 'Invalid gameId in allowedPracticeGameIds.' },
              });
            }
            if (isForbiddenCoinGame(cleanGame)) {
              return res.status(403).json({
                ok: false,
                code: 'COIN_GAME_FORBIDDEN',
                error: { message: `Coin-earning game "${cleanGame}" cannot be allowlisted in KING PLAY.` },
              });
            }
          }
        }

        if (body.allowedAdUnitIds !== undefined) {
          if (!Array.isArray(body.allowedAdUnitIds) || body.allowedAdUnitIds.length === 0 || body.allowedAdUnitIds.length > 10) {
            return res.status(400).json({
              ok: false,
              code: 'INVALID_AD_UNIT_ALLOWLIST',
              error: { message: 'allowedAdUnitIds must be a non-empty array of valid AdMob Ad Unit IDs.' },
            });
          }
          for (const rawUnit of body.allowedAdUnitIds) {
            if (typeof rawUnit !== 'string' || !VALID_AD_UNIT_REGEX.test(rawUnit.trim())) {
              return res.status(400).json({
                ok: false,
                code: 'INVALID_AD_UNIT_ID',
                error: { message: 'Invalid AdMob Ad Unit ID format.' },
              });
            }
          }
        }

        const configRef = db.collection('king_play_settings').doc('config');
        const auditRef = db.collection('king_play_audit_logs').doc();

        const updatedSettings = await db.runTransaction(async (tx) => {
          const current = await readSettingsInTx(tx, db);

          const effectiveTestModeOnly =
            typeof body.testModeOnly === 'boolean' ? body.testModeOnly : current.testModeOnly;
          if (effectiveTestModeOnly && Array.isArray(body.allowedAdUnitIds)) {
            const nonTest = body.allowedAdUnitIds.some(
              (u: unknown) => typeof u === 'string' && u.trim() !== OFFICIAL_TEST_REWARDED_AD_UNIT_ID
            );
            if (nonTest) {
              throw Object.assign(new Error('Non-test Ad Unit ID cannot be added while testModeOnly is enabled.'), {
                statusCode: 400,
                code: 'TEST_MODE_ONLY_VIOLATION',
              });
            }
          }

          const merged = mergeKingPlaySettings({
            ...current,
            ...body,
            enabledBenefits: {
              ...current.enabledBenefits,
              ...(isPlainObject(body.enabledBenefits) ? body.enabledBenefits : {}),
              practice_boost: false,
            },
            updatedAt: nowIso,
            updatedBy: user.email || user.uid,
          });

          tx.set(configRef, merged, { merge: false });
          tx.set(auditRef, {
            id: auditRef.id,
            eventType: 'admin_settings_updated',
            actorUid: user.uid,
            actorEmail: user.email,
            details: {
              enabled: merged.enabled,
              killSwitchActive: merged.killSwitchActive,
              rewardedAdsEnabled: merged.rewardedAdsEnabled,
              androidWrapperOnly: merged.androidWrapperOnly,
              testModeOnly: merged.testModeOnly,
              allowedPracticeGameIds: merged.allowedPracticeGameIds,
              dailyLimitPerUser: merged.dailyLimitPerUser,
              hintDailyLimit: merged.hintDailyLimit,
              undoDailyLimit: merged.undoDailyLimit,
              revealDailyLimit: merged.revealDailyLimit,
              totalDailyBenefits: merged.totalDailyBenefits,
              maxBenefitsPerSession: merged.maxBenefitsPerSession,
              cooldownSeconds: merged.cooldownSeconds,
              timezone: merged.timezone,
            },
            createdAt: nowIso,
          });

          return merged;
        });

        return res.json({ ok: true, settings: updatedSettings });
      } catch (err: any) {
        return handleEndpointFailure(
          db,
          '/api/king-play/admin/settings:PATCH',
          err,
          res,
          'Failed to update KING PLAY settings.'
        );
      }
    }
  );

  app.post(
    '/api/king-play/admin/kill-switch',
    generalApiRateLimiter,
    adminAuthGuard,
    adminSuperGuard,
    kingPlayGeneralRateLimiter,
    jsonParser,
    async (req, res) => {
      const db = getDb();
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const nowIso = getNow().toISOString();
        const body = isPlainObject(req.body) ? req.body : {};

        if (typeof body.active !== 'boolean') {
          return res.status(400).json({
            ok: false,
            code: 'INVALID_KILL_SWITCH_STATE',
            error: { message: 'Boolean "active" field is required.' },
          });
        }

        const active = body.active;
        const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 200) : '';
        const configRef = db.collection('king_play_settings').doc('config');
        const auditRef = db.collection('king_play_audit_logs').doc();

        const updated = await db.runTransaction(async (tx) => {
          const current = await readSettingsInTx(tx, db);

          const nextSettings: KingPlaySettings = {
            ...current,
            killSwitchActive: active,
            updatedAt: nowIso,
            updatedBy: user.email || user.uid,
          };

          tx.set(configRef, nextSettings, { merge: false });
          tx.set(auditRef, {
            id: auditRef.id,
            eventType: active ? 'kill_switch_activated' : 'kill_switch_deactivated',
            actorUid: user.uid,
            actorEmail: user.email,
            reason: reason || (active ? 'Emergency kill switch enabled' : 'Kill switch cleared'),
            createdAt: nowIso,
          });

          return nextSettings;
        });

        if (active) {
          await writeSecurityAlert(db, {
            eventType: 'emergency_stop_activated',
            summary: `Emergency Kill Switch activated by ${user.email || user.uid}: ${reason || 'Emergency stop'}`,
            uid: user.uid,
            dedupKey: `emergency_stop:${user.uid}`,
          });
        }

        return res.json({ ok: true, killSwitchActive: active, settings: updated });
      } catch (err: any) {
        return handleEndpointFailure(
          db,
          '/api/king-play/admin/kill-switch',
          err,
          res,
          'Failed to toggle kill switch.'
        );
      }
    }
  );

  app.get(
    '/api/king-play/admin/status',
    generalApiRateLimiter,
    adminAuthGuard,
    adminSuperGuard,
    kingPlayGeneralRateLimiter,
    async (_req, res) => {
      const db = getDb();
      try {
        const settings = await loadSettings(db);
        const verifierUrl = options.verifierKeysUrl || GOOGLE_ADMOB_VERIFIER_KEYS_URL;
        return res.json({
          ok: true,
          status: {
            killSwitchActive: settings.killSwitchActive,
            enabled: settings.enabled,
            rewardedAdsEnabled: settings.rewardedAdsEnabled !== false,
            androidWrapperOnly: settings.androidWrapperOnly,
            testModeOnly: settings.testModeOnly,
            adMob: {
              configuredAdUnitsCount: settings.allowedAdUnitIds.length,
              allowedAdUnitIds: settings.allowedAdUnitIds,
              officialVerifierUrl: verifierUrl,
              httpsEnforced: true,
              testModeOnly: settings.testModeOnly,
              algorithm: 'ECDSA P-256 with SHA-256',
            },
            ssvHealth: {
              cacheLoaded: Boolean(verifierKeyCache),
              cachedKeysCount: verifierKeyCache ? verifierKeyCache.keysById.size : 0,
              cacheFetchedAt: verifierKeyCache ? new Date(verifierKeyCache.fetchedAtMs).toISOString() : null,
              cacheExpiresAt: verifierKeyCache ? new Date(verifierKeyCache.expiresAtMs).toISOString() : null,
              rateLimiterSizes: {
                intent: intentRateLimiter.size(),
                practiceSession: practiceSessionRateLimiter.size(),
                consume: consumeRateLimiter.size(),
                ssvCallback: ssvCallbackRateLimiter.size(),
                ssvWarnThrottle: ssvWarnThrottle.size,
              },
            },
            summary: {
              allowedPracticeGamesCount: settings.allowedPracticeGameIds.length,
              dailyLimitPerUser: settings.dailyLimitPerUser,
              hintDailyLimit: settings.hintDailyLimit,
              undoDailyLimit: settings.undoDailyLimit,
              revealDailyLimit: settings.revealDailyLimit,
              totalDailyBenefits: settings.totalDailyBenefits,
              maxBenefitsPerSession: settings.maxBenefitsPerSession,
              cooldownSeconds: settings.cooldownSeconds,
              timezone: settings.timezone,
              updatedAt: settings.updatedAt || null,
              updatedBy: settings.updatedBy || null,
            },
          },
        });
      } catch (err: any) {
        return handleEndpointFailure(
          db,
          '/api/king-play/admin/status',
          err,
          res,
          'Failed to load KING PLAY status.'
        );
      }
    }
  );

  app.post(
    '/api/king-play/admin/refresh-keys',
    generalApiRateLimiter,
    adminAuthGuard,
    adminSuperGuard,
    kingPlayGeneralRateLimiter,
    async (req, res) => {
      const db = getDb();
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const now = getNow();
        const nowMs = now.getTime();
        const nowIso = now.toISOString();

        verifierKeyCache = null;
        const freshCache = await buildCache(nowMs);
        const keysCount = freshCache ? freshCache.keysById.size : 0;

        await writeAuditLog(db, {
          eventType: 'verifier_keys_refreshed',
          actorUid: user.uid,
          actorEmail: user.email,
          details: { keysCount, refreshedAt: nowIso },
          createdAt: nowIso,
        });

        return res.json({
          ok: true,
          message: 'AdMob verifier public keys successfully refreshed.',
          keysCount,
          refreshedAt: nowIso,
        });
      } catch (err: any) {
        await writeSecurityAlert(db, {
          eventType: 'admob_verifier_key_error',
          summary: `Manual AdMob verifier key refresh failed: ${String(err?.message || 'unknown error').slice(0, 120)}`,
          uid: (req as any).user?.uid,
          dedupKey: 'admob_key_error:manual_refresh',
        });
        console.error('[KING PLAY] /admin/refresh-keys error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to refresh AdMob verifier keys.' } });
      }
    }
  );

  app.get(
    '/api/king-play/admin/logs',
    generalApiRateLimiter,
    adminAuthGuard,
    adminSuperGuard,
    kingPlayGeneralRateLimiter,
    async (req, res) => {
      const db = getDb();
      try {
        const rawType = typeof req.query.type === 'string' ? req.query.type.toLowerCase().trim() : 'all';
        const rawLimit = Number(req.query.limit);
        const limitCount = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 50 ? rawLimit : 25;
        const rawAuditCursor = typeof req.query.auditCursor === 'string' ? sanitizeSafeDocId(req.query.auditCursor) : '';
        const rawSsvCursor = typeof req.query.ssvCursor === 'string' ? sanitizeSafeDocId(req.query.ssvCursor) : '';

        if (req.query.auditCursor !== undefined && !rawAuditCursor) {
          return res.status(400).json({ ok: false, code: 'INVALID_CURSOR', error: { message: 'Invalid auditCursor.' } });
        }
        if (req.query.ssvCursor !== undefined && !rawSsvCursor) {
          return res.status(400).json({ ok: false, code: 'INVALID_CURSOR', error: { message: 'Invalid ssvCursor.' } });
        }

        let auditLogs: any[] = [];
        let ssvEvents: any[] = [];
        let hasMoreAudit = false;
        let hasMoreSsv = false;
        let nextAuditCursor: string | null = null;
        let nextSsvCursor: string | null = null;

        if (rawType === 'all' || rawType === 'audit') {
          let auditQuery: any = db.collection('king_play_audit_logs').orderBy('createdAt', 'desc');
          if (rawAuditCursor) {
            const cursorSnap = await db.collection('king_play_audit_logs').doc(rawAuditCursor).get();
            if (!cursorSnap.exists) {
              return res.status(400).json({ ok: false, code: 'INVALID_CURSOR', error: { message: 'Audit log cursor not found.' } });
            }
            auditQuery = auditQuery.startAfter(cursorSnap);
          }
          const snap = await auditQuery.limit(limitCount + 1).get();
          hasMoreAudit = snap.docs.length > limitCount;
          const pageDocs = hasMoreAudit ? snap.docs.slice(0, limitCount) : snap.docs;
          auditLogs = pageDocs.map((d: any) => ({ id: d.id, ...d.data() }));
          nextAuditCursor = hasMoreAudit && auditLogs.length > 0 ? String(auditLogs[auditLogs.length - 1].id || '') || null : null;
        }

        if (rawType === 'all' || rawType === 'ssv') {
          let ssvQuery: any = db.collection('king_play_ssv_events').orderBy('processedAt', 'desc');
          if (rawSsvCursor) {
            const cursorSnap = await db.collection('king_play_ssv_events').doc(rawSsvCursor).get();
            if (!cursorSnap.exists) {
              return res.status(400).json({ ok: false, code: 'INVALID_CURSOR', error: { message: 'SSV log cursor not found.' } });
            }
            ssvQuery = ssvQuery.startAfter(cursorSnap);
          }
          const snap = await ssvQuery.limit(limitCount + 1).get();
          hasMoreSsv = snap.docs.length > limitCount;
          const pageDocs = hasMoreSsv ? snap.docs.slice(0, limitCount) : snap.docs;
          ssvEvents = pageDocs.map((d: any) => ({ transactionId: d.id, ...d.data() }));
          nextSsvCursor =
            hasMoreSsv && ssvEvents.length > 0 ? String(ssvEvents[ssvEvents.length - 1].transactionId || '') || null : null;
        }

        return res.json({
          ok: true,
          auditLogs,
          ssvEvents,
          hasMoreAudit,
          nextAuditCursor,
          hasMoreSsv,
          nextSsvCursor,
        });
      } catch (err: any) {
        console.error('[KING PLAY] /admin/logs GET error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to load KING PLAY logs.' } });
      }
    }
  );

  // 10. GET /api/king-play/admin/alerts (Super Admin Security Alert Inbox with Firestore-side filtering, ordering & cursor pagination)
  app.get(
    '/api/king-play/admin/alerts',
    generalApiRateLimiter,
    adminAuthGuard,
    adminSuperGuard,
    kingPlayGeneralRateLimiter,
    async (req, res) => {
      const db = getDb();
      try {
        const rawSeverity = typeof req.query.severity === 'string' ? req.query.severity.toUpperCase().trim() : 'ALL';
        const rawStatus = typeof req.query.status === 'string' ? req.query.status.toLowerCase().trim() : 'all';
        const rawLimit = Number(req.query.limit);
        const limitCount = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 100 ? rawLimit : 50;
        const rawCursor = typeof req.query.cursor === 'string' ? sanitizeSafeDocId(req.query.cursor) : '';

        if (req.query.cursor !== undefined && !rawCursor) {
          return res.status(400).json({ ok: false, code: 'INVALID_CURSOR', error: { message: 'Invalid alert cursor.' } });
        }

        let query: any = db.collection('king_play_security_alerts');
        if (rawSeverity === 'INFO' || rawSeverity === 'WARNING' || rawSeverity === 'CRITICAL') {
          query = query.where('severity', '==', rawSeverity);
        }
        if (rawStatus === 'active' || rawStatus === 'acknowledged') {
          query = query.where('status', '==', rawStatus);
        }
        query = query.orderBy('lastSeenAt', 'desc');

        if (rawCursor) {
          const cursorSnap = await db.collection('king_play_security_alerts').doc(rawCursor).get();
          if (!cursorSnap.exists) {
            return res.status(400).json({ ok: false, code: 'INVALID_CURSOR', error: { message: 'Alert cursor not found.' } });
          }
          query = query.startAfter(cursorSnap);
        }

        const snap = await query.limit(limitCount + 1).get();
        const hasMore = snap.docs.length > limitCount;
        const pageDocs = hasMore ? snap.docs.slice(0, limitCount) : snap.docs;
        const alerts = pageDocs.map((d: any) => ({ id: d.id, ...d.data() }));
        const nextCursor = hasMore && alerts.length > 0 ? String(alerts[alerts.length - 1].id || '') || null : null;

        return res.json({ ok: true, alerts, hasMore, nextCursor });
      } catch (err: any) {
        console.error('[KING PLAY] /admin/alerts GET error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to load security alerts.' } });
      }
    }
  );

  // 11. POST /api/king-play/admin/alerts/:alertId/acknowledge (Super Admin Idempotent Acknowledge Alert)
  app.post(
    '/api/king-play/admin/alerts/:alertId/acknowledge',
    generalApiRateLimiter,
    adminAuthGuard,
    adminSuperGuard,
    kingPlayGeneralRateLimiter,
    jsonParser,
    async (req, res) => {
      const db = getDb();
      try {
        const user = (req as any).user as KingPlayVerifiedUser;
        const alertId = sanitizeSafeDocId(req.params.alertId);
        if (!alertId) {
          return res.status(400).json({ ok: false, code: 'INVALID_ALERT_ID', error: { message: 'Valid alertId required.' } });
        }

        const nowIso = getNow().toISOString();
        const alertRef = db.collection('king_play_security_alerts').doc(alertId);
        const auditRef = db.collection('king_play_audit_logs').doc();

        const txRes = await db.runTransaction(async (tx) => {
          const snap = await tx.get(alertRef);
          if (!snap.exists) {
            throw new Error('ALERT_NOT_FOUND');
          }
          const current = snap.data()!;
          if (current.status === 'acknowledged') {
            // Idempotent: do not overwrite original actor/timestamp and do not emit duplicate audit entries
            return {
              alreadyAcknowledged: true,
              acknowledgedBy: String(current.acknowledgedBy || ''),
              acknowledgedAt: String(current.acknowledgedAt || ''),
            };
          }

          const actor = user.email || user.uid;
          tx.update(alertRef, {
            status: 'acknowledged',
            acknowledgedBy: actor,
            acknowledgedAt: nowIso,
          });
          tx.set(auditRef, {
            id: auditRef.id,
            eventType: 'admin_alert_acknowledged',
            actorUid: user.uid,
            actorEmail: user.email,
            details: { alertId, eventType: current.eventType || '' },
            createdAt: nowIso,
          });

          return {
            alreadyAcknowledged: false,
            acknowledgedBy: actor,
            acknowledgedAt: nowIso,
          };
        });

        return res.json({
          ok: true,
          alertId,
          status: 'acknowledged',
          alreadyAcknowledged: txRes.alreadyAcknowledged,
          acknowledgedBy: txRes.acknowledgedBy,
          acknowledgedAt: txRes.acknowledgedAt,
        });
      } catch (err: any) {
        if (err?.message === 'ALERT_NOT_FOUND') {
          return res.status(404).json({ ok: false, code: 'ALERT_NOT_FOUND', error: { message: 'Security alert not found.' } });
        }
        console.error('[KING PLAY] /admin/alerts/acknowledge error:', err);
        return res.status(500).json({ ok: false, error: { message: 'Failed to acknowledge security alert.' } });
      }
    }
  );

  return {
    resetRateLimiters: () => {
      kingPlayGeneralRateLimiter.reset();
      intentRateLimiter.reset();
      practiceSessionRateLimiter.reset();
      consumeRateLimiter.reset();
      ssvCallbackRateLimiter.reset();
      ssvWarnThrottle.clear();
      resetAlertFloodTracker();
    },
    getRateLimiterSizes: () => ({
      general: kingPlayGeneralRateLimiter.size(),
      intent: intentRateLimiter.size(),
      practiceSession: practiceSessionRateLimiter.size(),
      consume: consumeRateLimiter.size(),
      ssvCallback: ssvCallbackRateLimiter.size(),
      ssvWarnThrottle: ssvWarnThrottle.size,
    }),
    clearVerifierKeyCache: () => {
      verifierKeyCache = null;
    },
  };
}
