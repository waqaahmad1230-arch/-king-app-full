import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Play,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Search,
  Plus,
  Trash2,
  Lock,
  Loader2,
  Activity,
  Sliders,
  FileText,
  Clock,
  Sparkles,
  Server,
  KeyRound,
  ExternalLink,
  Info,
  Bell,
} from 'lucide-react';
import {
  fetchKingPlayAdminSettings,
  updateKingPlayAdminSettings,
  toggleKingPlayKillSwitch,
  fetchKingPlayAdminStatus,
  fetchKingPlayAdminLogsPage,
  refreshKingPlayVerifierKeys,
  fetchKingPlaySecurityAlertsPage,
  acknowledgeKingPlaySecurityAlert,
  type KingPlayAdminSettings,
  type KingPlayAdminStatus,
  type KingPlaySsvEventLog,
  type KingPlayAuditLog,
  type KingPlaySecurityAlertItem,
} from '../services/kingPlayAdminService';

interface PublishedGameMeta {
  id: string;
  title?: string;
  category?: string;
  thumbnailUrl?: string;
}

interface KingPlayAdminSectionProps {
  isSuperAdminAuthed: boolean;
  showToast: (msg: string) => void;
  allGames?: PublishedGameMeta[];
}

type KingPlaySubTab = 'overview' | 'allowlist' | 'benefits_limits' | 'security_alerts' | 'ssv_logs' | 'audit_logs';

const FORBIDDEN_COIN_GAMES = new Set(['spin', 'quiz', 'puzzle', 'memory', 'scratch']);

export const KingPlayAdminSection: React.FC<KingPlayAdminSectionProps> = ({
  isSuperAdminAuthed,
  showToast,
  allGames = [],
}) => {
  const [activeTab, setActiveTab] = useState<KingPlaySubTab>('overview');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshingKeys, setRefreshingKeys] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Settings & Status State
  const [settings, setSettings] = useState<KingPlayAdminSettings | null>(null);
  const [status, setStatus] = useState<KingPlayAdminStatus | null>(null);
  const [dirtySettings, setDirtySettings] = useState<Partial<KingPlayAdminSettings>>({});

  // Logs State (independent pagination for SSV & Audit logs)
  const [auditLogs, setAuditLogs] = useState<KingPlayAuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditLoadingMore, setAuditLoadingMore] = useState(false);
  const [auditNextCursor, setAuditNextCursor] = useState<string | null>(null);
  const [auditHasMore, setAuditHasMore] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [ssvEvents, setSsvEvents] = useState<KingPlaySsvEventLog[]>([]);
  const [ssvLoading, setSsvLoading] = useState(false);
  const [ssvLoadingMore, setSsvLoadingMore] = useState(false);
  const [ssvNextCursor, setSsvNextCursor] = useState<string | null>(null);
  const [ssvHasMore, setSsvHasMore] = useState(false);
  const [ssvError, setSsvError] = useState<string | null>(null);
  const [logFilterQuery, setLogFilterQuery] = useState('');

  // Security Alerts State
  const [securityAlerts, setSecurityAlerts] = useState<KingPlaySecurityAlertItem[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [alertsLoadingMore, setAlertsLoadingMore] = useState(false);
  const [alertsNextCursor, setAlertsNextCursor] = useState<string | null>(null);
  const [alertsHasMore, setAlertsHasMore] = useState(false);
  const [alertsError, setAlertsError] = useState<string | null>(null);
  const [alertSeverityFilter, setAlertSeverityFilter] = useState<'ALL' | 'INFO' | 'WARNING' | 'CRITICAL'>('ALL');
  const [alertStatusFilter, setAlertStatusFilter] = useState<'all' | 'active' | 'acknowledged'>('all');
  const [acknowledgingAlertId, setAcknowledgingAlertId] = useState<string | null>(null);
  const [configLoadError, setConfigLoadError] = useState<{ message: string; code?: string } | null>(null);

  const loadAlerts = useCallback(async () => {
    if (!isSuperAdminAuthed) return;
    setAlertsLoading(true);
    setAlertsError(null);
    try {
      const page = await fetchKingPlaySecurityAlertsPage({
        limit: 50,
        severity: alertSeverityFilter,
        status: alertStatusFilter,
      });
      setSecurityAlerts(page.alerts);
      setAlertsHasMore(page.hasMore);
      setAlertsNextCursor(page.nextCursor);
    } catch (err: any) {
      const msg = err?.message || 'Failed to fetch security alerts';
      setAlertsError(msg);
      showToast(msg);
    } finally {
      setAlertsLoading(false);
    }
  }, [isSuperAdminAuthed, alertSeverityFilter, alertStatusFilter, showToast]);

  const loadMoreAlerts = useCallback(async () => {
    if (!isSuperAdminAuthed || !alertsNextCursor || alertsLoadingMore) return;
    setAlertsLoadingMore(true);
    try {
      const page = await fetchKingPlaySecurityAlertsPage({
        limit: 50,
        severity: alertSeverityFilter,
        status: alertStatusFilter,
        cursor: alertsNextCursor,
      });
      setSecurityAlerts((prev) => {
        const seen = new Set(prev.map((a) => a.id));
        const merged = [...prev];
        for (const item of page.alerts) {
          if (!seen.has(item.id)) merged.push(item);
        }
        return merged;
      });
      setAlertsHasMore(page.hasMore);
      setAlertsNextCursor(page.nextCursor);
    } catch (err: any) {
      showToast(err?.message || 'Failed to load older security alerts');
    } finally {
      setAlertsLoadingMore(false);
    }
  }, [isSuperAdminAuthed, alertsNextCursor, alertsLoadingMore, alertSeverityFilter, alertStatusFilter, showToast]);

  useEffect(() => {
    if (activeTab === 'security_alerts') {
      loadAlerts();
    }
  }, [activeTab, loadAlerts]);

  const handleAcknowledgeAlert = async (alertId: string) => {
    setAcknowledgingAlertId(alertId);
    try {
      const result = await acknowledgeKingPlaySecurityAlert(alertId);
      setSecurityAlerts((prev) =>
        prev.map((item) =>
          item.id === alertId
            ? {
                ...item,
                status: 'acknowledged',
                acknowledgedBy: result.acknowledgedBy,
                acknowledgedAt: result.acknowledgedAt,
              }
            : item
        )
      );
      showToast(result.alreadyAcknowledged ? 'Security alert was already acknowledged' : 'Security alert acknowledged');
      loadAlerts();
    } catch (err: any) {
      showToast(err?.message || 'Failed to acknowledge alert');
    } finally {
      setAcknowledgingAlertId(null);
    }
  };

  // Kill Switch Modal
  const [showKillSwitchModal, setShowKillSwitchModal] = useState(false);
  const [killSwitchReason, setKillSwitchReason] = useState('');
  const [togglingKillSwitch, setTogglingKillSwitch] = useState(false);

  // Game Allowlist Add Form
  const [customGameIdInput, setCustomGameIdInput] = useState('');
  const [selectedCatalogGameId, setSelectedCatalogGameId] = useState('');
  const [allowlistError, setAllowlistError] = useState<string | null>(null);

  // Copy helper
  const copyToClipboard = useCallback(
    (text: string, fieldId: string) => {
      navigator.clipboard.writeText(text);
      setCopiedField(fieldId);
      setTimeout(() => setCopiedField(null), 2000);
      showToast('Copied to clipboard');
    },
    [showToast]
  );

  // Initial Data Load
  const loadInitialData = useCallback(async () => {
    if (!isSuperAdminAuthed) return;
    setLoading(true);
    setConfigLoadError(null);
    try {
      const [fetchedSettings, fetchedStatus] = await Promise.all([
        fetchKingPlayAdminSettings(),
        fetchKingPlayAdminStatus(),
      ]);
      setSettings(fetchedSettings);
      setStatus(fetchedStatus);
      setDirtySettings({});
    } catch (err: any) {
      const message = err?.message || 'Failed to load KING PLAY configuration';
      setConfigLoadError({ message, code: err?.code });
      showToast(message);
    } finally {
      setLoading(false);
    }
  }, [isSuperAdminAuthed, showToast]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Load SSV Logs (independent cursor pagination)
  const loadSsvEvents = useCallback(async () => {
    if (!isSuperAdminAuthed) return;
    setSsvLoading(true);
    setSsvError(null);
    try {
      const page = await fetchKingPlayAdminLogsPage({ type: 'ssv', limit: 50 });
      setSsvEvents(page.ssvEvents);
      setSsvHasMore(page.hasMoreSsv);
      setSsvNextCursor(page.nextSsvCursor);
    } catch (err: any) {
      const msg = err?.message || 'Failed to fetch KING PLAY SSV events';
      setSsvError(msg);
      showToast(msg);
    } finally {
      setSsvLoading(false);
    }
  }, [isSuperAdminAuthed, showToast]);

  const loadMoreSsvEvents = useCallback(async () => {
    if (!isSuperAdminAuthed || !ssvNextCursor || ssvLoadingMore) return;
    setSsvLoadingMore(true);
    setSsvError(null);
    try {
      const page = await fetchKingPlayAdminLogsPage({
        type: 'ssv',
        limit: 50,
        ssvCursor: ssvNextCursor,
      });
      setSsvEvents((prev) => {
        const seen = new Set(prev.map((e) => e.transactionId));
        const merged = [...prev];
        for (const item of page.ssvEvents) {
          if (!seen.has(item.transactionId)) merged.push(item);
        }
        return merged;
      });
      setSsvHasMore(page.hasMoreSsv);
      setSsvNextCursor(page.nextSsvCursor);
    } catch (err: any) {
      const msg = err?.message || 'Failed to load older SSV events';
      setSsvError(msg);
      showToast(msg);
    } finally {
      setSsvLoadingMore(false);
    }
  }, [isSuperAdminAuthed, ssvNextCursor, ssvLoadingMore, showToast]);

  // Load Audit Logs (independent cursor pagination)
  const loadAuditLogs = useCallback(async () => {
    if (!isSuperAdminAuthed) return;
    setAuditLoading(true);
    setAuditError(null);
    try {
      const page = await fetchKingPlayAdminLogsPage({ type: 'audit', limit: 50 });
      setAuditLogs(page.auditLogs);
      setAuditHasMore(page.hasMoreAudit);
      setAuditNextCursor(page.nextAuditCursor);
    } catch (err: any) {
      const msg = err?.message || 'Failed to fetch KING PLAY audit logs';
      setAuditError(msg);
      showToast(msg);
    } finally {
      setAuditLoading(false);
    }
  }, [isSuperAdminAuthed, showToast]);

  const loadMoreAuditLogs = useCallback(async () => {
    if (!isSuperAdminAuthed || !auditNextCursor || auditLoadingMore) return;
    setAuditLoadingMore(true);
    setAuditError(null);
    try {
      const page = await fetchKingPlayAdminLogsPage({
        type: 'audit',
        limit: 50,
        auditCursor: auditNextCursor,
      });
      setAuditLogs((prev) => {
        const seen = new Set(prev.map((l) => l.id));
        const merged = [...prev];
        for (const item of page.auditLogs) {
          if (!seen.has(item.id)) merged.push(item);
        }
        return merged;
      });
      setAuditHasMore(page.hasMoreAudit);
      setAuditNextCursor(page.nextAuditCursor);
    } catch (err: any) {
      const msg = err?.message || 'Failed to load older audit logs';
      setAuditError(msg);
      showToast(msg);
    } finally {
      setAuditLoadingMore(false);
    }
  }, [isSuperAdminAuthed, auditNextCursor, auditLoadingMore, showToast]);

  useEffect(() => {
    if (activeTab === 'ssv_logs') {
      loadSsvEvents();
    } else if (activeTab === 'audit_logs') {
      loadAuditLogs();
    }
  }, [activeTab, loadSsvEvents, loadAuditLogs]);

  // Form Value Change Handler
  const handleSettingChange = <K extends keyof KingPlayAdminSettings>(
    key: K,
    val: KingPlayAdminSettings[K]
  ) => {
    setDirtySettings((prev) => ({
      ...prev,
      [key]: val,
    }));
  };

  const handleBenefitToggle = (benefitKey: 'hint' | 'undo' | 'reveal_clue', checked: boolean) => {
    const currentBenefits = dirtySettings.enabledBenefits || settings?.enabledBenefits || {
      hint: true,
      undo: true,
      reveal_clue: true,
      practice_boost: false,
    };
    const nextBenefits = {
      ...currentBenefits,
      [benefitKey]: checked,
      practice_boost: false as const,
    };
    handleSettingChange('enabledBenefits', nextBenefits);
  };

  const hasUnsavedChanges = Object.keys(dirtySettings).length > 0;

  // Save Settings Handler
  const handleSaveSettings = async () => {
    if (!hasUnsavedChanges || !settings) return;
    setSaving(true);
    try {
      const updated = await updateKingPlayAdminSettings(dirtySettings);
      setSettings(updated);
      setDirtySettings({});
      // Refresh status in parallel
      fetchKingPlayAdminStatus()
        .then(setStatus)
        .catch(() => {});
      showToast('KING PLAY settings saved successfully');
    } catch (err: any) {
      showToast(err.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  // Kill Switch Action
  const handleConfirmKillSwitchToggle = async () => {
    if (!settings) return;
    const targetState = !settings.killSwitchActive;
    setTogglingKillSwitch(true);
    try {
      const res = await toggleKingPlayKillSwitch(
        targetState,
        killSwitchReason.trim() || undefined
      );
      setSettings(res.settings);
      setStatus((prev) => (prev ? { ...prev, killSwitchActive: res.killSwitchActive } : null));
      setShowKillSwitchModal(false);
      setKillSwitchReason('');
      showToast(
        targetState
          ? 'EMERGENCY: KING PLAY Kill Switch ACTIVATED'
          : 'KING PLAY Kill Switch DEACTIVATED'
      );
    } catch (err: any) {
      showToast(err.message || 'Failed to toggle kill switch');
    } finally {
      setTogglingKillSwitch(false);
    }
  };

  // Force Refresh Verifier Keys
  const handleRefreshKeys = async () => {
    setRefreshingKeys(true);
    try {
      const res = await refreshKingPlayVerifierKeys();
      showToast(`${res.message} (${res.keysCount} keys cached)`);
      // Update status
      const updatedStatus = await fetchKingPlayAdminStatus();
      setStatus(updatedStatus);
    } catch (err: any) {
      showToast(err.message || 'Failed to refresh verifier keys');
    } finally {
      setRefreshingKeys(false);
    }
  };

  // Allowlist Game Management
  const currentAllowedGames = useMemo(() => {
    if (dirtySettings.allowedPracticeGameIds !== undefined) {
      return dirtySettings.allowedPracticeGameIds;
    }
    return settings?.allowedPracticeGameIds || [];
  }, [dirtySettings.allowedPracticeGameIds, settings?.allowedPracticeGameIds]);

  const handleAddGameToAllowlist = (rawId: string) => {
    setAllowlistError(null);
    const cleanId = rawId.trim().toLowerCase();
    if (!cleanId) {
      setAllowlistError('Game ID cannot be empty');
      return;
    }
    if (FORBIDDEN_COIN_GAMES.has(cleanId)) {
      setAllowlistError(
        `Coin game "${cleanId}" cannot be allowlisted in KING PLAY (prohibited boundary).`
      );
      return;
    }
    if (!/^[a-zA-Z0-9_.-]{1,64}$/.test(cleanId)) {
      setAllowlistError('Invalid game ID format (alphanumeric, max 64 chars).');
      return;
    }
    if (currentAllowedGames.some((id) => id.trim().toLowerCase() === cleanId)) {
      setAllowlistError(`Game "${cleanId}" is already allowlisted.`);
      return;
    }
    if (currentAllowedGames.length >= 50) {
      setAllowlistError('Maximum limit of 50 allowlisted practice games reached.');
      return;
    }

    const nextList = [...currentAllowedGames, cleanId];
    handleSettingChange('allowedPracticeGameIds', nextList);
    setCustomGameIdInput('');
    setSelectedCatalogGameId('');
    showToast(`Added "${cleanId}" to practice allowlist (save required)`);
  };

  const handleRemoveGameFromAllowlist = (gameId: string) => {
    const target = gameId.trim().toLowerCase();
    const nextList = currentAllowedGames.filter((id) => id.trim().toLowerCase() !== target);
    handleSettingChange('allowedPracticeGameIds', nextList);
    showToast(`Removed "${target || gameId}" from allowlist (save required)`);
  };

  // Effective Current Settings (merging base settings + dirty edits)
  const currentSettings = useMemo(() => {
    if (!settings) return null;
    return {
      ...settings,
      ...dirtySettings,
      enabledBenefits: {
        ...settings.enabledBenefits,
        ...(dirtySettings.enabledBenefits || {}),
        practice_boost: false as const,
      },
    };
  }, [settings, dirtySettings]);

  if (!isSuperAdminAuthed) {
    return (
      <div className="p-6 rounded-2xl bg-[#080d1a] border border-amber-500/30 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-amber-400 mx-auto" />
        <h3 className="text-sm font-bold text-white">Super Admin Authentication Required</h3>
        <p className="text-xs text-slate-400">
          Only verified Super Admin accounts can inspect or modify KING PLAY backend controls.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
        <span className="text-xs font-semibold">Loading KING PLAY Configuration &amp; Telemetry...</span>
      </div>
    );
  }

  if (!currentSettings) {
    return (
      <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/30 text-center space-y-3">
        <AlertTriangle className="w-8 h-8 text-red-400 mx-auto" />
        <h3 className="text-sm font-bold text-white">Failed to Load KING PLAY Configuration</h3>
        <p className="text-xs text-slate-300">
          {configLoadError?.message || 'Backend returned an error. Ensure the server is running and your token is valid.'}
        </p>
        {configLoadError?.code && (
          <div className="text-[11px] font-mono text-red-300">
            Error Code: {configLoadError.code}
          </div>
        )}
        <button
          type="button"
          onClick={loadInitialData}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER & TOP CONTROLS */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#080d1a] border border-blue-500/30 shadow-[0_0_24px_rgba(37,99,235,0.12)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Play className="w-4 h-4 text-emerald-400 fill-emerald-400/20" />
              KING PLAY Management Console
            </h2>
            <span className="text-xs text-slate-400 font-mono">· Phase 3B</span>
          </div>
          <p className="text-xs text-slate-400">
            Authoritative practice-mode allowlist, non-monetary benefit controls, AdMob SSV verification health &amp; audit history.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {hasUnsavedChanges && (
            <button
              type="button"
              onClick={handleSaveSettings}
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-[0_0_16px_rgba(16,185,129,0.25)] transition cursor-pointer disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>Save Changes</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowKillSwitchModal(true)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
              currentSettings.killSwitchActive
                ? 'bg-red-500/20 border-red-500 text-red-300 hover:bg-red-500/30'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-red-500/50 hover:text-red-400'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
            <span>
              {currentSettings.killSwitchActive ? 'Kill Switch Active' : 'Emergency Kill Switch'}
            </span>
          </button>
        </div>
      </div>

      {/* KILL SWITCH ACTIVE BANNER (IF ENGAGED) */}
      {currentSettings.killSwitchActive && (
        <div className="p-4 rounded-2xl bg-red-500/15 border border-red-500/50 text-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pulse">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-red-300">
                MASTER KILL SWITCH ENGAGED
              </div>
              <p className="text-[11px] text-red-200/90 mt-0.5">
                All practice sessions, ad intents, and benefit awards are instantly blocked across the entire platform.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowKillSwitchModal(true)}
            className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs shrink-0 cursor-pointer"
          >
            Manage Kill Switch
          </button>
        </div>
      )}

      {/* SUB-NAVIGATION TABS (ANTI-PILL SEGMENTED STYLE) */}
      <div className="flex items-center gap-1 p-1 bg-[#070b16] border border-slate-800/90 rounded-xl overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'overview'
              ? 'bg-blue-600/25 border border-blue-500/40 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50 border border-transparent'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Overview &amp; AdMob</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('allowlist')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'allowlist'
              ? 'bg-blue-600/25 border border-blue-500/40 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50 border border-transparent'
          }`}
        >
          <Play className="w-3.5 h-3.5" />
          <span>Practice Allowlist</span>
          <span className="text-[10px] font-mono text-slate-400 tabular-nums">
            ({currentAllowedGames.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('benefits_limits')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'benefits_limits'
              ? 'bg-blue-600/25 border border-blue-500/40 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50 border border-transparent'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Benefits &amp; Limits</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('security_alerts')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'security_alerts'
              ? 'bg-blue-600/25 border border-blue-500/40 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50 border border-transparent'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          <span>Security Alerts</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ssv_logs')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'ssv_logs'
              ? 'bg-blue-600/25 border border-blue-500/40 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50 border border-transparent'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>SSV Events</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('audit_logs')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'audit_logs'
              ? 'bg-blue-600/25 border border-blue-500/40 text-white shadow-sm'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50 border border-transparent'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Admin Audit History</span>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* TAB 1: OVERVIEW & ADMOB CONFIGURATION                                */}
      {/* ==================================================================== */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Master Toggles Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* KING PLAY Master Switch */}
            <div className="p-4 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">Master Service</span>
                <input
                  type="checkbox"
                  checked={currentSettings.enabled}
                  onChange={(e) => handleSettingChange('enabled', e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                />
              </div>
              <div>
                <div className="text-sm font-black text-white">
                  {currentSettings.enabled ? 'Enabled' : 'Disabled'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Master switch for all KING PLAY practice modes.
                </div>
              </div>
            </div>

            {/* Rewarded Ads Switch */}
            <div className="p-4 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">Rewarded Ads</span>
                <input
                  type="checkbox"
                  checked={currentSettings.rewardedAdsEnabled !== false}
                  onChange={(e) => handleSettingChange('rewardedAdsEnabled', e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                />
              </div>
              <div>
                <div className="text-sm font-black text-white">
                  {currentSettings.rewardedAdsEnabled !== false ? 'Active' : 'Disabled'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Allows users to watch rewarded ads for practice benefits.
                </div>
              </div>
            </div>

            {/* Android Wrapper Only */}
            <div className="p-4 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">Android Wrapper</span>
                <input
                  type="checkbox"
                  checked={currentSettings.androidWrapperOnly}
                  onChange={(e) => handleSettingChange('androidWrapperOnly', e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                />
              </div>
              <div>
                <div className="text-sm font-black text-white">
                  {currentSettings.androidWrapperOnly ? 'Enforced' : 'Relaxed'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Restricts ad views to verified Android webview clients.
                </div>
              </div>
            </div>

            {/* Test Mode Only */}
            <div className="p-4 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">AdMob Test Mode</span>
                <input
                  type="checkbox"
                  checked={currentSettings.testModeOnly}
                  onChange={(e) => handleSettingChange('testModeOnly', e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                />
              </div>
              <div>
                <div className="text-sm font-black text-white">
                  {currentSettings.testModeOnly ? 'Test Mode Active' : 'Production'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Uses Google test ad unit IDs to prevent policy violations.
                </div>
              </div>
            </div>
          </div>

          {/* AdMob Configuration Status Card */}
          <div className="p-5 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-blue-400" />
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  AdMob Configuration &amp; SSV Endpoint
                </h3>
              </div>
              <div className="text-[11px] text-slate-400">
                <span>Cryptographic Protocol</span>
                <span aria-hidden="true" className="mx-1">·</span>
                <span className="text-slate-200 font-mono">ECDSA P-256 / SHA-256</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Public SSV Callback URL */}
              <div className="p-3.5 rounded-xl bg-[#050811] border border-slate-800/80 space-y-2">
                <div className="text-[11px] font-bold text-slate-400">
                  AdMob SSV Callback Endpoint
                </div>
                <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-900/90 border border-slate-800 text-xs font-mono text-slate-200">
                  <span className="truncate">/api/king-play/ads/ssv-callback</span>
                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(
                        `${window.location.origin}/api/king-play/ads/ssv-callback`,
                        'callback_url'
                      )
                    }
                    className="p-1 hover:text-white transition cursor-pointer"
                    title="Copy full URL"
                  >
                    {copiedField === 'callback_url' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <div className="text-[11px] text-slate-500">
                  Configure this callback URL in your Google AdMob Console rewarded ad unit settings.
                </div>
              </div>

              {/* Official Verifier URL */}
              <div className="p-3.5 rounded-xl bg-[#050811] border border-slate-800/80 space-y-2">
                <div className="text-[11px] font-bold text-slate-400">
                  Official Google Verifier Endpoint
                </div>
                <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-900/90 border border-slate-800 text-xs font-mono text-slate-200">
                  <span className="truncate">
                    {status?.adMob?.officialVerifierUrl ||
                      'https://www.gstatic.com/admob/reward/verifier-keys.json'}
                  </span>
                  <a
                    href="https://developers.google.com/admob/android/rewarded-video-ssv"
                    target="_blank"
                    rel="noreferrer"
                    className="p-1 hover:text-white transition"
                    title="Google AdMob Documentation"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-blue-400" />
                  </a>
                </div>
                <div className="text-[11px] text-slate-500">
                  HTTPS strictly enforced. Keys are cached with RFC-compliant Cache-Control headers.
                </div>
              </div>
            </div>

            {/* Configured Ad Unit IDs */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-slate-400">
                Allowed Ad Unit IDs (AdMob Slot Allowlist)
              </div>
              <div className="space-y-1.5">
                {currentSettings.allowedAdUnitIds.map((unitId) => (
                  <div
                    key={unitId}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[#050811] border border-slate-800/80 text-xs font-mono text-slate-300"
                  >
                    <span className="truncate">{unitId}</span>
                    <span className="text-[11px] text-slate-500 font-sans">
                      {unitId.includes('3940256099942544') ? 'Official Test Unit' : 'Production Unit'}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-500">
                While Test Mode is active, only the official AdMob test ad unit ID is permitted. Zero secrets or API keys are exposed.
              </p>
            </div>
          </div>

          {/* SSV Cryptographic Verification Health Card */}
          <div className="p-5 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  SSV Verification Health &amp; Key Cache
                </h3>
              </div>
              <button
                type="button"
                onClick={handleRefreshKeys}
                disabled={refreshingKeys}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              >
                {refreshingKeys ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5 text-blue-400" />
                )}
                <span>Force Refresh Public Keys</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-[#050811] border border-slate-800/80 space-y-1">
                <div className="text-[11px] text-slate-400">Cache Status</div>
                <div className="text-sm font-black text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{status?.ssvHealth.cacheLoaded ? 'Active & Valid' : 'Awaiting Request'}</span>
                </div>
                <div className="text-[10px] text-slate-500">
                  {status?.ssvHealth.cachedKeysCount || 0} keys cached
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#050811] border border-slate-800/80 space-y-1">
                <div className="text-[11px] text-slate-400">Memory Limits</div>
                <div className="text-sm font-black text-white font-mono tabular-nums">
                  {status?.ssvHealth.rateLimiterSizes.ssvCallback || 0}
                </div>
                <div className="text-[10px] text-slate-500">Callback IP entries</div>
              </div>

              <div className="p-3 rounded-xl bg-[#050811] border border-slate-800/80 space-y-1">
                <div className="text-[11px] text-slate-400">Throttle Status</div>
                <div className="text-sm font-black text-white font-mono tabular-nums">
                  {status?.ssvHealth.rateLimiterSizes.ssvWarnThrottle || 0}
                </div>
                <div className="text-[10px] text-slate-500">Logged warning buckets</div>
              </div>

              <div className="p-3 rounded-xl bg-[#050811] border border-slate-800/80 space-y-1">
                <div className="text-[11px] text-slate-400">Practice Sessions</div>
                <div className="text-sm font-black text-white font-mono tabular-nums">
                  {status?.ssvHealth.rateLimiterSizes.practiceSession || 0}
                </div>
                <div className="text-[10px] text-slate-500">Active session buckets</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: PRACTICE GAME ALLOWLIST                                       */}
      {/* ==================================================================== */}
      {activeTab === 'allowlist' && (
        <div className="space-y-6">
          <div className="p-4 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-2">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Practice-Game Allowlist Policy
            </h3>
            <p className="text-xs text-slate-400">
              KING PLAY is <strong className="text-slate-200">fail-closed by default</strong>: no games can be played in practice mode until explicitly allowlisted.
            </p>
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-400" />
              <span>
                <strong>Prohibited Games:</strong> KING SHOP coin-earning games (<code className="font-mono">spin</code>, <code className="font-mono">quiz</code>, <code className="font-mono">puzzle</code>, <code className="font-mono">memory</code>, <code className="font-mono">scratch</code>) are permanently rejected by the server.
              </span>
            </div>
          </div>

          {/* Add Game Form */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-4">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Add Game to Allowlist
            </h4>

            {allowlistError && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>{allowlistError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Option 1: Select from published catalog */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-400">
                  Select from Published Catalog ({allGames.length} available)
                </label>
                <div className="flex gap-2">
                  <select
                    value={selectedCatalogGameId}
                    onChange={(e) => {
                      setSelectedCatalogGameId(e.target.value);
                      if (e.target.value) handleAddGameToAllowlist(e.target.value);
                    }}
                    className="flex-1 px-3 py-2 rounded-xl bg-[#050811] border border-slate-800 text-slate-200 text-xs focus:border-blue-500/50 outline-none"
                  >
                    <option value="">-- Choose Catalog Game --</option>
                    {allGames
                      .filter((g) => !FORBIDDEN_COIN_GAMES.has(String(g.id || '').trim().toLowerCase()))
                      .map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title || g.id} ({g.category || 'Game'})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Option 2: Enter Custom Game ID */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-400">
                  Or Enter Custom Game ID
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customGameIdInput}
                    onChange={(e) => setCustomGameIdInput(e.target.value)}
                    placeholder="e.g. runner-3d, chess-master"
                    className="flex-1 px-3 py-2 rounded-xl bg-[#050811] border border-slate-800 text-slate-200 text-xs font-mono focus:border-blue-500/50 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddGameToAllowlist(customGameIdInput)}
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Current Allowlist List */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Currently Allowlisted Games ({currentAllowedGames.length})
              </h4>
              <span className="text-[11px] text-slate-500">Max 50 games</span>
            </div>

            {currentAllowedGames.length === 0 ? (
              <div className="p-6 text-center text-slate-500 text-xs border border-dashed border-slate-800 rounded-xl">
                No games currently allowlisted. KING PLAY will fail closed for all requests until at least one game is added.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {currentAllowedGames.map((gameId) => (
                  <div
                    key={gameId}
                    className="p-3 rounded-xl bg-[#050811] border border-slate-800/80 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate font-mono">
                        {gameId}
                      </div>
                      <div className="text-[10px] text-emerald-400 flex items-center gap-1 mt-0.5">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Allowlisted</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveGameFromAllowlist(gameId)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                      title="Remove from allowlist"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: BENEFITS & LIMITS CONFIGURATION                               */}
      {/* ==================================================================== */}
      {activeTab === 'benefits_limits' && (
        <div className="space-y-6">
          {/* Allowed Practice Benefits */}
          <div className="p-5 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-4">
            <div>
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Allowed Practice Benefits
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Configure which non-monetary perks users can unlock by completing rewarded ads.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Hint */}
              <div className="p-4 rounded-xl bg-[#050811] border border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">Hint (hint)</span>
                  <input
                    type="checkbox"
                    checked={currentSettings.enabledBenefits.hint}
                    onChange={(e) => handleBenefitToggle('hint', e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Grants 1 in-game contextual guidance token.
                </p>
              </div>

              {/* Undo */}
              <div className="p-4 rounded-xl bg-[#050811] border border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">Undo (undo)</span>
                  <input
                    type="checkbox"
                    checked={currentSettings.enabledBenefits.undo}
                    onChange={(e) => handleBenefitToggle('undo', e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Grants 1 move rewind token for practice mistakes.
                </p>
              </div>

              {/* Reveal Clue */}
              <div className="p-4 rounded-xl bg-[#050811] border border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">Reveal (reveal_clue)</span>
                  <input
                    type="checkbox"
                    checked={currentSettings.enabledBenefits.reveal_clue}
                    onChange={(e) => handleBenefitToggle('reveal_clue', e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                  />
                </div>
                <p className="text-[11px] text-slate-500">
                  Reveals 1 hidden card or clue in practice sessions.
                </p>
              </div>

              {/* Practice Boost (Permanently Disabled) */}
              <div className="p-4 rounded-xl bg-red-500/5 border border-red-500/25 space-y-2 opacity-80">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-red-300">Practice Boost</span>
                  <Lock className="w-3.5 h-3.5 text-red-400" />
                </div>
                <div className="text-[10px] text-red-400 font-bold uppercase tracking-wider">
                  Permanently Disabled
                </div>
                <p className="text-[11px] text-slate-500">
                  Practice boost is blocked server-side to maintain fair gameplay and prevent coin farming.
                </p>
              </div>
            </div>
          </div>

          {/* Daily Quotas & TTL Controls */}
          <div className="p-5 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-4">
            <div>
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Daily Limits &amp; Security TTL Controls
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                All values are strictly validated on the server with range bounds.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Daily Limit */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300">
                  Daily Limit Per User (1 - 50)
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={currentSettings.dailyLimitPerUser}
                  onChange={(e) =>
                    handleSettingChange('dailyLimitPerUser', Math.max(1, Math.min(50, Number(e.target.value) || 1)))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-800 text-slate-200 text-xs font-mono focus:border-blue-500/50 outline-none"
                />
                <div className="text-[10px] text-slate-500">Maximum rewarded ads per user per day.</div>
              </div>

              {/* Hint Daily Limit */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300">Hint Daily Limit (1 - 20)</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={currentSettings.hintDailyLimit ?? 3}
                  onChange={(e) => handleSettingChange('hintDailyLimit', Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-800 text-slate-200 text-xs font-mono focus:border-blue-500/50 outline-none"
                />
                <div className="text-[10px] text-slate-500">Max hint benefits per user per day.</div>
              </div>

              {/* Undo Daily Limit */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300">Undo Daily Limit (1 - 20)</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={currentSettings.undoDailyLimit ?? 2}
                  onChange={(e) => handleSettingChange('undoDailyLimit', Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-800 text-slate-200 text-xs font-mono focus:border-blue-500/50 outline-none"
                />
                <div className="text-[10px] text-slate-500">Max undo benefits per user per day.</div>
              </div>

              {/* Reveal Daily Limit */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300">Reveal Daily Limit (1 - 20)</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={currentSettings.revealDailyLimit ?? 1}
                  onChange={(e) => handleSettingChange('revealDailyLimit', Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-800 text-slate-200 text-xs font-mono focus:border-blue-500/50 outline-none"
                />
                <div className="text-[10px] text-slate-500">Max reveal benefits per user per day.</div>
              </div>

              {/* Total Daily Benefits */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300">Total Daily Benefits (1 - 50)</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={currentSettings.totalDailyBenefits ?? 5}
                  onChange={(e) => handleSettingChange('totalDailyBenefits', Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                  className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-800 text-slate-200 text-xs font-mono focus:border-blue-500/50 outline-none"
                />
                <div className="text-[10px] text-slate-500">Max total benefits per user per day.</div>
              </div>

              {/* Max Benefits Per Session */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300">Max Benefits Per Session (1 - 20)</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={currentSettings.maxBenefitsPerSession ?? 3}
                  onChange={(e) => handleSettingChange('maxBenefitsPerSession', Math.max(1, Math.min(20, Number(e.target.value) || 1)))}
                  className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-800 text-slate-200 text-xs font-mono focus:border-blue-500/50 outline-none"
                />
                <div className="text-[10px] text-slate-500">Max benefits per single practice session.</div>
              </div>

              {/* Cooldown Seconds */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300">
                  Cooldown Seconds (0 - 3600s)
                </label>
                <input
                  type="number"
                  min="0"
                  max="3600"
                  value={currentSettings.cooldownSeconds}
                  onChange={(e) =>
                    handleSettingChange('cooldownSeconds', Math.max(0, Math.min(3600, Number(e.target.value) || 0)))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-800 text-slate-200 text-xs font-mono focus:border-blue-500/50 outline-none"
                />
                <div className="text-[10px] text-slate-500">Required delay between rewarded ad views.</div>
              </div>

              {/* Timezone */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300">
                  Quota Timezone (IANA)
                </label>
                <input
                  type="text"
                  value={currentSettings.timezone}
                  onChange={(e) => handleSettingChange('timezone', e.target.value)}
                  placeholder="UTC"
                  className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-800 text-slate-200 text-xs font-mono focus:border-blue-500/50 outline-none"
                />
                <div className="text-[10px] text-slate-500">Determines midnight daily rollover.</div>
              </div>

              {/* Intent TTL */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300">
                  Ad Intent TTL (60s - 1800s)
                </label>
                <input
                  type="number"
                  min="60"
                  max="1800"
                  value={currentSettings.intentTtlSeconds}
                  onChange={(e) =>
                    handleSettingChange('intentTtlSeconds', Math.max(60, Math.min(1800, Number(e.target.value) || 60)))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-800 text-slate-200 text-xs font-mono focus:border-blue-500/50 outline-none"
                />
                <div className="text-[10px] text-slate-500">Window for user to watch ad and return callback.</div>
              </div>

              {/* Benefit TTL */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300">
                  Benefit Expiry (60s - 86400s)
                </label>
                <input
                  type="number"
                  min="60"
                  max="86400"
                  value={currentSettings.benefitTtlSeconds}
                  onChange={(e) =>
                    handleSettingChange('benefitTtlSeconds', Math.max(60, Math.min(86400, Number(e.target.value) || 60)))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-800 text-slate-200 text-xs font-mono focus:border-blue-500/50 outline-none"
                />
                <div className="text-[10px] text-slate-500">Time until unused practice benefits expire.</div>
              </div>

              {/* Timestamp Skew */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300">
                  Max Callback Skew (Minutes)
                </label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={Math.round(currentSettings.ssvMaxTimestampSkewMs / 60000)}
                  onChange={(e) =>
                    handleSettingChange(
                      'ssvMaxTimestampSkewMs',
                      Math.max(1, Math.min(60, Number(e.target.value) || 1)) * 60000
                    )
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#050811] border border-slate-800 text-slate-200 text-xs font-mono focus:border-blue-500/50 outline-none"
                />
                <div className="text-[10px] text-slate-500">Tolerated clock difference for SSV timestamps.</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3B: SECURITY ALERT INBOX                                         */}
      {/* ==================================================================== */}
      {activeTab === 'security_alerts' && (
        <KingPlaySecurityAlertInbox
          alerts={securityAlerts}
          loading={alertsLoading}
          error={alertsError}
          severityFilter={alertSeverityFilter}
          statusFilter={alertStatusFilter}
          acknowledgingAlertId={acknowledgingAlertId}
          hasMore={alertsHasMore}
          loadingMore={alertsLoadingMore}
          onSeverityFilterChange={setAlertSeverityFilter}
          onStatusFilterChange={setAlertStatusFilter}
          onRefresh={loadAlerts}
          onLoadMore={loadMoreAlerts}
          onAcknowledge={handleAcknowledgeAlert}
        />
      )}

      {/* ==================================================================== */}
      {/* TAB 4: SSV EVENTS & SECURITY LOGS                                    */}
      {/* ==================================================================== */}
      {activeTab === 'ssv_logs' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={logFilterQuery}
                onChange={(e) => setLogFilterQuery(e.target.value)}
                placeholder="Filter by Game ID, User UID, or Tx ID..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#070b16] border border-slate-800 text-xs text-slate-200 focus:border-blue-500/50 outline-none"
              />
            </div>
            <button
              type="button"
              onClick={loadSsvEvents}
              disabled={ssvLoading}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-300 flex items-center gap-1.5 transition cursor-pointer self-start sm:self-auto disabled:opacity-50"
            >
              {ssvLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
              <span>Refresh Events</span>
            </button>
          </div>

          {ssvError && (
            <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/40 text-red-200 text-xs flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                {ssvError}
              </span>
              <button
                type="button"
                onClick={loadSsvEvents}
                className="px-2.5 py-1 rounded-lg bg-red-600/30 hover:bg-red-600/50 border border-red-400/40 text-[11px] font-bold cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {ssvLoading && ssvEvents.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs border border-slate-800/80 bg-[#080d1a] rounded-2xl flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
              <span>Loading SSV callback events...</span>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-slate-800/90 bg-[#080d1a]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#050811] border-b border-slate-800/90 text-[11px] text-slate-400 font-bold uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Transaction ID</th>
                      <th className="py-3 px-4">Game</th>
                      <th className="py-3 px-4">Benefit</th>
                      <th className="py-3 px-4">User UID</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Processed At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {ssvEvents
                      .filter((event) => {
                        if (!logFilterQuery.trim()) return true;
                        const q = logFilterQuery.toLowerCase();
                        return (
                          event.transactionId.toLowerCase().includes(q) ||
                          event.gameId.toLowerCase().includes(q) ||
                          event.uid.toLowerCase().includes(q)
                        );
                      })
                      .map((event) => (
                        <tr key={event.transactionId} className="hover:bg-slate-900/40 transition">
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-300">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate max-w-[120px]">{event.transactionId}</span>
                              <button
                                type="button"
                                onClick={() => copyToClipboard(event.transactionId, `tx_${event.transactionId}`)}
                                className="hover:text-white transition"
                              >
                                {copiedField === `tx_${event.transactionId}` ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3 text-slate-500" />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-bold text-white">{event.gameId}</td>
                          <td className="py-3 px-4">
                            <span className="text-[11px] font-mono text-blue-300">
                              {event.grantedBenefitType || 'hint'}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                            {event.uid.slice(0, 10)}…
                          </td>
                          <td className="py-3 px-4">
                            {event.signatureVerified ? (
                              <span className="text-[11px] text-emerald-400 flex items-center gap-1 font-bold">
                                <CheckCircle2 className="w-3 h-3" />
                                Verified
                              </span>
                            ) : (
                              <span className="text-[11px] text-red-400 flex items-center gap-1 font-bold">
                                <XCircle className="w-3 h-3" />
                                Rejected
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-400 text-[11px]">
                            {event.processedAt ? new Date(event.processedAt).toLocaleString() : '—'}
                          </td>
                        </tr>
                      ))}
                    {!ssvLoading && ssvEvents.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500 text-xs">
                          No SSV callbacks recorded in king_play_ssv_events yet.
                        </td>
                      </tr>
                    )}
                    {!ssvLoading &&
                      ssvEvents.length > 0 &&
                      logFilterQuery.trim() &&
                      ssvEvents.every((event) => {
                        const q = logFilterQuery.toLowerCase();
                        return (
                          !event.transactionId.toLowerCase().includes(q) &&
                          !event.gameId.toLowerCase().includes(q) &&
                          !event.uid.toLowerCase().includes(q)
                        );
                      }) && (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-slate-500 text-xs">
                            No SSV events match "{logFilterQuery.trim()}".
                          </td>
                        </tr>
                      )}
                  </tbody>
                </table>
              </div>

              {ssvHasMore && (
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={loadMoreSsvEvents}
                    disabled={ssvLoadingMore}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                  >
                    {ssvLoadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{ssvLoadingMore ? 'Loading older events...' : 'Load Older SSV Events'}</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 5: ADMIN AUDIT HISTORY                                           */}
      {/* ==================================================================== */}
      {activeTab === 'audit_logs' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
              Privileged Operation Audit History
            </h3>
            <button
              type="button"
              onClick={loadAuditLogs}
              disabled={auditLoading}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-300 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
            >
              {auditLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
              <span>Refresh Audit Logs</span>
            </button>
          </div>

          {auditError && (
            <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/40 text-red-200 text-xs flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                {auditError}
              </span>
              <button
                type="button"
                onClick={loadAuditLogs}
                className="px-2.5 py-1 rounded-lg bg-red-600/30 hover:bg-red-600/50 border border-red-400/40 text-[11px] font-bold cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {auditLoading && auditLogs.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-xs border border-slate-800/80 bg-[#080d1a] rounded-xl flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
              <span>Loading admin audit history...</span>
            </div>
          ) : (
            <div className="space-y-2">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-4 rounded-xl bg-[#080d1a] border border-slate-800/80 space-y-2 text-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px]">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-blue-400">
                        {log.eventType}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-slate-400">{log.actorEmail || log.actorUid || 'System'}</span>
                    </div>
                    <span className="text-slate-500 font-mono">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>

                  {log.reason && (
                    <div className="text-slate-300 text-[11px] italic">
                      Reason: {log.reason}
                    </div>
                  )}

                  {log.details && Object.keys(log.details).length > 0 && (
                    <pre className="p-2.5 rounded-lg bg-[#050811] border border-slate-800 text-[10px] font-mono text-slate-400 overflow-x-auto">
                      {JSON.stringify(log.details, null, 2)}
                    </pre>
                  )}
                </div>
              ))}
              {!auditLoading && auditLogs.length === 0 && (
                <div className="p-8 text-center text-slate-500 text-xs border border-dashed border-slate-800 rounded-xl">
                  No admin audit entries found.
                </div>
              )}

              {auditHasMore && (
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={loadMoreAuditLogs}
                    disabled={auditLoadingMore}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                  >
                    {auditLoadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{auditLoadingMore ? 'Loading older audit logs...' : 'Load Older Audit Logs'}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* KILL SWITCH CONFIRMATION MODAL */}
      {showKillSwitchModal && (
        <div className="fixed inset-0 z-[200] bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#070b16] border border-red-500/50 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">
                  {currentSettings.killSwitchActive
                    ? 'Deactivate Kill Switch?'
                    : 'Engage Emergency Kill Switch?'}
                </h3>
                <p className="text-xs text-slate-400">
                  {currentSettings.killSwitchActive
                    ? 'Restore normal KING PLAY practice sessions and rewarded ad processing.'
                    : 'Instantly block all practice modes, rewarded ad intents, and benefit grants.'}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">
                Audit Log Reason (Required for accountability)
              </label>
              <textarea
                value={killSwitchReason}
                onChange={(e) => setKillSwitchReason(e.target.value)}
                placeholder="e.g. Investigation of ad traffic spike, maintenance, or test verify."
                rows={3}
                className="w-full p-2.5 rounded-xl bg-[#050811] border border-slate-800 text-xs text-slate-200 focus:border-red-500/60 outline-none resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowKillSwitchModal(false);
                  setKillSwitchReason('');
                }}
                disabled={togglingKillSwitch}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmKillSwitchToggle}
                disabled={togglingKillSwitch}
                className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                  currentSettings.killSwitchActive
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-red-600 hover:bg-red-500 text-white'
                }`}
              >
                {togglingKillSwitch && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {currentSettings.killSwitchActive ? 'Deactivate Kill Switch' : 'Confirm Emergency Kill'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export interface KingPlaySecurityAlertInboxProps {
  alerts: KingPlaySecurityAlertItem[];
  loading: boolean;
  error: string | null;
  severityFilter: 'ALL' | 'INFO' | 'WARNING' | 'CRITICAL';
  statusFilter: 'all' | 'active' | 'acknowledged';
  acknowledgingAlertId: string | null;
  hasMore?: boolean;
  loadingMore?: boolean;
  onSeverityFilterChange: (severity: 'ALL' | 'INFO' | 'WARNING' | 'CRITICAL') => void;
  onStatusFilterChange: (status: 'all' | 'active' | 'acknowledged') => void;
  onRefresh: () => void;
  onLoadMore?: () => void;
  onAcknowledge: (alertId: string) => void;
}

export const KingPlaySecurityAlertInbox: React.FC<KingPlaySecurityAlertInboxProps> = ({
  alerts,
  loading,
  error,
  severityFilter,
  statusFilter,
  acknowledgingAlertId,
  hasMore = false,
  loadingMore = false,
  onSeverityFilterChange,
  onStatusFilterChange,
  onRefresh,
  onLoadMore,
  onAcknowledge,
}) => {
  const filteredAlerts = alerts.filter((alert) => {
    if (severityFilter !== 'ALL' && alert.severity !== severityFilter) return false;
    if (statusFilter !== 'all' && alert.status !== statusFilter) return false;
    return true;
  });

  const severityStyles = (severity: KingPlaySecurityAlertItem['severity']) => {
    if (severity === 'CRITICAL') {
      return 'bg-red-500/15 border-red-500/40 text-red-300';
    }
    if (severity === 'WARNING') {
      return 'bg-amber-500/15 border-amber-500/40 text-amber-300';
    }
    return 'bg-blue-500/15 border-blue-500/40 text-blue-300';
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-[#080d1a] border border-slate-800/90 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-400" />
            <span>Security Alert Inbox</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Deduplicated backend security events persisted in <code className="font-mono">king_play_security_alerts</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#050811] border border-slate-800">
            {(['ALL', 'CRITICAL', 'WARNING', 'INFO'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => onSeverityFilterChange(sev)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  severityFilter === sev
                    ? 'bg-blue-600/30 text-white border border-blue-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#050811] border border-slate-800">
            {(['all', 'active', 'acknowledged'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => onStatusFilterChange(st)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize transition cursor-pointer ${
                  statusFilter === st
                    ? 'bg-blue-600/30 text-white border border-blue-500/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-300 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
            <span>Refresh Alerts</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/15 border border-red-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-red-200">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition cursor-pointer self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-10 rounded-2xl bg-[#080d1a] border border-slate-800/90 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
          <span className="text-xs font-semibold">Loading security alerts...</span>
        </div>
      ) : filteredAlerts.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#080d1a] border border-dashed border-slate-800 text-center space-y-1.5">
          <ShieldCheck className="w-6 h-6 text-emerald-400 mx-auto" />
          <div className="text-xs font-bold text-slate-300">No matching security alerts</div>
          <p className="text-[11px] text-slate-500">
            No alerts match the selected severity and status filters.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredAlerts.map((alert) => {
            const isAck = alert.status === 'acknowledged';
            const isAcking = acknowledgingAlertId === alert.id;
            return (
              <div
                key={alert.id}
                className="p-4 rounded-xl bg-[#080d1a] border border-slate-800/90 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-black uppercase tracking-wider ${severityStyles(
                        alert.severity
                      )}`}
                    >
                      {alert.severity}
                    </span>
                    <span className="text-xs font-mono font-bold text-white">{alert.eventType}</span>
                    <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                      x{alert.occurrenceCount || 1}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                        isAck
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      {isAck ? 'acknowledged' : 'active'}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 break-words">{alert.summary}</p>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 font-mono">
                    <span>First: {alert.createdAt ? new Date(alert.createdAt).toLocaleString() : '—'}</span>
                    {alert.lastSeenAt && (
                      <span>Last: {new Date(alert.lastSeenAt).toLocaleString()}</span>
                    )}
                    {alert.uid && <span>UID: {alert.uid.slice(0, 12)}…</span>}
                    {isAck && alert.acknowledgedBy && (
                      <span className="text-emerald-400">
                        Ack by {alert.acknowledgedBy}
                        {alert.acknowledgedAt ? ` (${new Date(alert.acknowledgedAt).toLocaleString()})` : ''}
                      </span>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  <button
                    type="button"
                    disabled={isAck || isAcking}
                    onClick={() => onAcknowledge(alert.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                      isAck
                        ? 'bg-slate-900 border border-slate-800 text-slate-500 cursor-not-allowed'
                        : 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer disabled:opacity-50'
                    }`}
                  >
                    {isAcking ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isAck ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>{isAck ? 'Acknowledged' : isAcking ? 'Acknowledging...' : 'Acknowledge'}</span>
                  </button>
                </div>
              </div>
            );
          })}
          {hasMore && onLoadMore && (
            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={onLoadMore}
                disabled={loadingMore}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-300 transition cursor-pointer disabled:opacity-50"
              >
                {loadingMore ? 'Loading Older Alerts...' : 'Load Older Alerts'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

