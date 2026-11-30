import { auth } from '../firebase';

export interface KingPlayEnabledBenefits {
  hint: boolean;
  undo: boolean;
  reveal_clue: boolean;
  practice_boost: false;
}

export interface KingPlayAdminSettings {
  enabled: boolean;
  killSwitchActive: boolean;
  rewardedAdsEnabled?: boolean;
  androidWrapperOnly: boolean;
  testModeOnly: boolean;
  allowedAdUnitIds: string[];
  allowedPracticeGameIds: string[];
  enabledBenefits: KingPlayEnabledBenefits;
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

export interface KingPlayAdminStatus {
  killSwitchActive: boolean;
  enabled: boolean;
  rewardedAdsEnabled: boolean;
  androidWrapperOnly: boolean;
  testModeOnly: boolean;
  adMob: {
    configuredAdUnitsCount: number;
    allowedAdUnitIds: string[];
    officialVerifierUrl: string;
    httpsEnforced: boolean;
    testModeOnly: boolean;
    algorithm: string;
  };
  ssvHealth: {
    cacheLoaded: boolean;
    cachedKeysCount: number;
    cacheFetchedAt: string | null;
    cacheExpiresAt: string | null;
    rateLimiterSizes: {
      intent: number;
      practiceSession: number;
      consume: number;
      ssvCallback: number;
      ssvWarnThrottle: number;
    };
  };
  summary: {
    allowedPracticeGamesCount: number;
    dailyLimitPerUser: number;
    hintDailyLimit?: number;
    undoDailyLimit?: number;
    revealDailyLimit?: number;
    totalDailyBenefits?: number;
    maxBenefitsPerSession?: number;
    cooldownSeconds: number;
    timezone: string;
    updatedAt: string | null;
    updatedBy: string | null;
  };
}

export interface KingPlaySsvEventLog {
  transactionId: string;
  intentId: string;
  uid: string;
  gameId: string;
  practiceSessionId?: string;
  adNetwork?: string;
  adUnit?: string;
  rewardItem?: string;
  rewardAmount?: number;
  grantedBenefitType?: string;
  benefitId?: string;
  keyId?: string | number;
  signatureVerified: boolean;
  settledDuringKillSwitch?: boolean;
  processedAt: string;
}

export interface KingPlayAuditLog {
  id: string;
  eventType: string;
  actorUid?: string;
  actorEmail?: string;
  reason?: string;
  practiceSessionId?: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Super Admin authentication required. Please sign in first.');
  }
  const token = await currentUser.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function parseJsonResponse<T = any>(res: Response, fallbackMsg: string): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || data?.message || fallbackMsg) as Error & {
      code?: string;
      status?: number;
    };
    if (typeof data?.code === 'string') err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export async function fetchKingPlayAdminSettings(): Promise<KingPlayAdminSettings> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/king-play/admin/settings', {
    method: 'GET',
    headers,
  });
  const data = await parseJsonResponse<{ ok: boolean; settings: KingPlayAdminSettings }>(
    res,
    'Failed to load KING PLAY admin settings.'
  );
  return data.settings;
}

export async function updateKingPlayAdminSettings(
  patch: Partial<KingPlayAdminSettings>
): Promise<KingPlayAdminSettings> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/king-play/admin/settings', {
    method: 'PATCH',
    headers,
    body: JSON.stringify(patch),
  });
  const data = await parseJsonResponse<{ ok: boolean; settings: KingPlayAdminSettings }>(
    res,
    'Failed to update KING PLAY admin settings.'
  );
  return data.settings;
}

export async function toggleKingPlayKillSwitch(
  active: boolean,
  reason?: string
): Promise<{ killSwitchActive: boolean; settings: KingPlayAdminSettings }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/king-play/admin/kill-switch', {
    method: 'POST',
    headers,
    body: JSON.stringify({ active, reason }),
  });
  const data = await parseJsonResponse<{
    ok: boolean;
    killSwitchActive: boolean;
    settings: KingPlayAdminSettings;
  }>(res, 'Failed to toggle KING PLAY kill switch.');
  return { killSwitchActive: data.killSwitchActive, settings: data.settings };
}

export async function fetchKingPlayAdminStatus(): Promise<KingPlayAdminStatus> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/king-play/admin/status', {
    method: 'GET',
    headers,
  });
  const data = await parseJsonResponse<{ ok: boolean; status: KingPlayAdminStatus }>(
    res,
    'Failed to load KING PLAY status.'
  );
  return data.status;
}

export interface KingPlayLogsFilters {
  type?: 'all' | 'audit' | 'ssv';
  limit?: number;
  auditCursor?: string | null;
  ssvCursor?: string | null;
}

export interface KingPlayLogsPage {
  auditLogs: KingPlayAuditLog[];
  ssvEvents: KingPlaySsvEventLog[];
  hasMoreAudit: boolean;
  nextAuditCursor: string | null;
  hasMoreSsv: boolean;
  nextSsvCursor: string | null;
}

export async function fetchKingPlayAdminLogsPage(
  filters: KingPlayLogsFilters = {}
): Promise<KingPlayLogsPage> {
  const headers = await getAuthHeaders();
  const params = new URLSearchParams();
  params.set('type', filters.type || 'all');
  params.set('limit', String(filters.limit || 25));
  if (filters.auditCursor) params.set('auditCursor', filters.auditCursor);
  if (filters.ssvCursor) params.set('ssvCursor', filters.ssvCursor);

  const res = await fetch(`/api/king-play/admin/logs?${params.toString()}`, {
    method: 'GET',
    headers,
  });
  const data = await parseJsonResponse<{
    ok: boolean;
    auditLogs: KingPlayAuditLog[];
    ssvEvents: KingPlaySsvEventLog[];
    hasMoreAudit?: boolean;
    nextAuditCursor?: string | null;
    hasMoreSsv?: boolean;
    nextSsvCursor?: string | null;
  }>(res, 'Failed to load KING PLAY logs.');
  return {
    auditLogs: data.auditLogs || [],
    ssvEvents: data.ssvEvents || [],
    hasMoreAudit: Boolean(data.hasMoreAudit),
    nextAuditCursor: data.nextAuditCursor || null,
    hasMoreSsv: Boolean(data.hasMoreSsv),
    nextSsvCursor: data.nextSsvCursor || null,
  };
}

export async function fetchKingPlayAdminLogs(
  type: 'all' | 'audit' | 'ssv' = 'all',
  limit = 25
): Promise<{ auditLogs: KingPlayAuditLog[]; ssvEvents: KingPlaySsvEventLog[] }> {
  const page = await fetchKingPlayAdminLogsPage({ type, limit });
  return {
    auditLogs: page.auditLogs,
    ssvEvents: page.ssvEvents,
  };
}

export async function refreshKingPlayVerifierKeys(): Promise<{
  keysCount: number;
  refreshedAt: string;
  message: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/king-play/admin/refresh-keys', {
    method: 'POST',
    headers,
  });
  const data = await parseJsonResponse<{
    ok: boolean;
    keysCount: number;
    refreshedAt: string;
    message: string;
  }>(res, 'Failed to refresh AdMob verifier keys.');
  return {
    keysCount: data.keysCount,
    refreshedAt: data.refreshedAt,
    message: data.message,
  };
}

export interface KingPlaySecurityAlertItem {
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

export interface KingPlaySecurityAlertFilters {
  limit?: number;
  severity?: 'ALL' | 'INFO' | 'WARNING' | 'CRITICAL';
  status?: 'all' | 'active' | 'acknowledged';
  cursor?: string;
}

export interface KingPlaySecurityAlertPage {
  alerts: KingPlaySecurityAlertItem[];
  hasMore: boolean;
  nextCursor: string | null;
}

export async function fetchKingPlaySecurityAlertsPage(
  filters: KingPlaySecurityAlertFilters = {}
): Promise<KingPlaySecurityAlertPage> {
  const headers = await getAuthHeaders();
  const params = new URLSearchParams();
  if (typeof filters.limit === 'number' && Number.isInteger(filters.limit)) {
    params.set('limit', String(filters.limit));
  }
  if (filters.severity && filters.severity !== 'ALL') {
    params.set('severity', filters.severity);
  }
  if (filters.status && filters.status !== 'all') {
    params.set('status', filters.status);
  }
  if (filters.cursor) {
    params.set('cursor', filters.cursor);
  }
  const qs = params.toString();
  const res = await fetch(`/api/king-play/admin/alerts${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    headers,
  });
  const data = await parseJsonResponse<{
    ok: boolean;
    alerts: KingPlaySecurityAlertItem[];
    hasMore?: boolean;
    nextCursor?: string | null;
  }>(res, 'Failed to load security alerts.');
  return {
    alerts: data.alerts || [],
    hasMore: Boolean(data.hasMore),
    nextCursor: data.nextCursor || null,
  };
}

export async function fetchKingPlaySecurityAlerts(
  filters: KingPlaySecurityAlertFilters = {}
): Promise<KingPlaySecurityAlertItem[]> {
  const page = await fetchKingPlaySecurityAlertsPage(filters);
  return page.alerts;
}

export async function acknowledgeKingPlaySecurityAlert(alertId: string): Promise<{
  alertId: string;
  status: 'acknowledged';
  alreadyAcknowledged: boolean;
  acknowledgedBy: string;
  acknowledgedAt: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/king-play/admin/alerts/${encodeURIComponent(alertId)}/acknowledge`, {
    method: 'POST',
    headers,
  });
  return parseJsonResponse<{
    ok: boolean;
    alertId: string;
    status: 'acknowledged';
    alreadyAcknowledged: boolean;
    acknowledgedBy: string;
    acknowledgedAt: string;
  }>(res, 'Failed to acknowledge security alert.');
}
