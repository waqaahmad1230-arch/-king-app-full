import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Coins,
  Gift,
  Hammer,
  Heart,
  Infinity as InfinityIcon,
  Magnet,
  Play,
  RefreshCw,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  createCube200AdIntent,
  Cube200AdIntentResponse,
  pollCube200AdIntentStatus,
  triggerCube200NativeRewardedAdBridge,
} from '../../../../services/cube200Service';
import { Cube200RewardSku, Cube200ServerState } from '../types';

interface Cube200ShopViewProps {
  serverState: Cube200ServerState;
  liveCountdownSec: number;
  liveInfiniteSec: number;
  onRefreshState: () => Promise<void>;
}

export function formatCube200Timer(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const Cube200ShopView: React.FC<Cube200ShopViewProps> = ({
  serverState,
  liveCountdownSec,
  liveInfiniteSec,
  onRefreshState,
}) => {
  const [busySku, setBusySku] = useState<Cube200RewardSku | null>(null);
  const [pendingIntent, setPendingIntent] = useState<Cube200AdIntentResponse | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  const checkPendingOnce = useCallback(
    async (intentId: string) => {
      try {
        const res = await pollCube200AdIntentStatus(intentId);
        if (res.status === 'verified') {
          stopPolling();
          setPendingIntent(null);
          setStatusMessage('AdMob SSV verified! Rewards credited to your Cube 200 account.');
          await onRefreshState();
        } else if (res.status === 'expired') {
          stopPolling();
          setPendingIntent(null);
          setErrorMessage('Rewarded ad session expired before verification.');
        }
      } catch (err: any) {
        setErrorMessage(err?.message || 'Unable to verify ad status right now.');
      }
    },
    [onRefreshState, stopPolling]
  );

  const handleWatchRewardedAd = async (sku: Cube200RewardSku) => {
    setErrorMessage(null);
    setStatusMessage(null);

    if (!serverState.authenticated) {
      setErrorMessage('Sign in with Google to earn AdMob SSV verified rewards.');
      return;
    }
    if (!serverState.adsAvailable) {
      setErrorMessage('Rewarded ads are currently paused by admin.');
      return;
    }

    setBusySku(sku);
    try {
      const intent = await createCube200AdIntent(sku, serverState.adUnitId);
      setPendingIntent(intent);
      const nativeStarted = triggerCube200NativeRewardedAdBridge(intent);

      setStatusMessage(
        nativeStarted
          ? 'Ad launched on Android bridge. Waiting for Google AdMob SSV verification...'
          : `Ad intent ${intent.intentId} registered. Complete the AdMob rewarded ad on Android to trigger SSV credit.`
      );

      stopPolling();
      let checks = 0;
      pollTimerRef.current = setInterval(() => {
        checks += 1;
        void checkPendingOnce(intent.intentId);
        if (checks >= 24) {
          stopPolling();
        }
      }, 2500);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not start rewarded ad session.');
    } finally {
      setBusySku(null);
    }
  };

  const rewards = serverState.shopRewards;
  const quotaText = `${serverState.dailyAdStats.verifiedToday}/${serverState.dailyAdStats.dailyLimit}`;

  const itemCards: Array<{
    sku: Cube200RewardSku;
    title: string;
    subtitle: string;
    owned: number;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      sku: 'coins',
      title: rewards.coins.label,
      subtitle: 'Watch 1 Rewarded Ad',
      owned: serverState.coins,
      icon: <Coins className="w-5 h-5 text-amber-300" />,
      accent: 'border-amber-400/40 bg-amber-950/25',
    },
    {
      sku: 'hearts',
      title: rewards.hearts.label,
      subtitle: 'Instant Life Refill (Max 5)',
      owned: serverState.hearts,
      icon: <Heart className="w-5 h-5 text-rose-400 fill-rose-400" />,
      accent: 'border-rose-400/40 bg-rose-950/25',
    },
    {
      sku: 'magnet',
      title: rewards.magnet.label,
      subtitle: 'Pull matching exposed shooters into slots',
      owned: serverState.boosters.magnet,
      icon: <Magnet className="w-5 h-5 text-cyan-300" />,
      accent: 'border-cyan-400/40 bg-cyan-950/25',
    },
    {
      sku: 'wand',
      title: rewards.wand.label,
      subtitle: 'Strip top exposed color layer',
      owned: serverState.boosters.wand,
      icon: <Wand2 className="w-5 h-5 text-purple-300" />,
      accent: 'border-purple-400/40 bg-purple-950/25',
    },
    {
      sku: 'hammer',
      title: rewards.hammer.label,
      subtitle: 'Smash frontmost center blockers',
      owned: serverState.boosters.hammer,
      icon: <Hammer className="w-5 h-5 text-orange-300" />,
      accent: 'border-orange-400/40 bg-orange-950/25',
    },
    {
      sku: 'shuffle',
      title: rewards.shuffle.label,
      subtitle: 'Bring exposed colors to front of deck',
      owned: serverState.boosters.shuffle,
      icon: <Shuffle className="w-5 h-5 text-emerald-300" />,
      accent: 'border-emerald-400/40 bg-emerald-950/25',
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto px-3 py-4 pb-24 space-y-4 bg-[#060913]">
      {/* Header Banner */}
      <div className="rounded-2xl border border-amber-400/35 bg-[#0c1220] p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
                100% Rewarded-Ad Store • No Purchases
              </span>
            </div>
            <h2 className="text-lg font-black text-white mt-1">Cube 200 Supply Shop</h2>
            <p className="text-xs text-slate-400">
              All coins, hearts, and boosters come exclusively from server-verified AdMob rewarded ads.
            </p>
          </div>
          <div className="text-right shrink-0">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 block">Daily Ads</span>
            <span className="text-sm font-mono font-black text-cyan-300">{quotaText}</span>
          </div>
        </div>

        {/* Live Balances */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="rounded-xl bg-[#070b14] border border-slate-800 px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-bold">Hearts</div>
            <div className="flex items-center gap-1.5 mt-0.5 text-sm font-black text-rose-300">
              {serverState.infiniteHeartsActive ? (
                <>
                  <InfinityIcon className="w-4 h-4 text-cyan-300" />
                  <span className="font-mono text-cyan-200">
                    {formatCube200Timer(liveInfiniteSec)}
                  </span>
                </>
              ) : (
                <>
                  <Heart className="w-4 h-4 fill-rose-400 text-rose-400" />
                  <span>
                    {serverState.hearts}/{serverState.maxHearts}
                  </span>
                </>
              )}
            </div>
            {!serverState.infiniteHeartsActive && serverState.hearts < serverState.maxHearts && (
              <div className="text-[10px] text-amber-300 flex items-center gap-1 mt-0.5 font-mono">
                <Clock className="w-3 h-3" />
                <span>{formatCube200Timer(liveCountdownSec)}</span>
              </div>
            )}
          </div>

          <div className="rounded-xl bg-[#070b14] border border-slate-800 px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-bold">Coins</div>
            <div className="flex items-center gap-1.5 mt-0.5 text-sm font-black text-amber-300">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="font-mono">{serverState.coins}</span>
            </div>
          </div>

          <div className="rounded-xl bg-[#070b14] border border-slate-800 px-3 py-2">
            <div className="text-[10px] text-slate-400 uppercase font-bold">Cleared</div>
            <div className="text-sm font-black text-cyan-300 mt-0.5 font-mono">
              {serverState.highestCompletedLevel}/200
            </div>
          </div>
        </div>
      </div>

      {/* Feedback & Pending Intent Status */}
      {statusMessage && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-emerald-200">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">{statusMessage}</span>
          </div>
          {pendingIntent && (
            <button
              type="button"
              onClick={() => void checkPendingOnce(pendingIntent.intentId)}
              className="px-2.5 py-1 rounded-lg bg-emerald-400 text-slate-950 font-black text-[10px] uppercase shrink-0 flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Check</span>
            </button>
          )}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200">
          {errorMessage}
        </div>
      )}

      {/* Featured Free Rewarded-Ad Starter Pack */}
      <div className="rounded-2xl border-2 border-amber-400/60 bg-gradient-to-r from-[#1a1304] via-[#0f172a] to-[#081b2a] p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
              <Gift className="w-6 h-6 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-black text-white truncate">{rewards.starter_pack.title}</h3>
                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-amber-400 text-slate-950 shrink-0">
                  FREE AD PACK
                </span>
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5">{rewards.starter_pack.subtitle}</p>
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={busySku !== null}
          onClick={() => void handleWatchRewardedAd('starter_pack')}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4" />
          <span>{busySku === 'starter_pack' ? 'Starting Ad...' : 'Watch Rewarded Ad for Starter Pack'}</span>
        </button>
      </div>

      {/* Individual Supply Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {itemCards.map((card) => (
          <div
            key={card.sku}
            className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${card.accent}`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-black/45 border border-white/10 flex items-center justify-center shrink-0">
                {card.icon}
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-black text-white truncate">{card.title}</h4>
                <p className="text-[11px] text-slate-300/80 truncate">{card.subtitle}</p>
                <span className="text-[10px] font-mono font-bold text-slate-400">
                  Owned: {card.owned}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={busySku !== null}
              onClick={() => void handleWatchRewardedAd(card.sku)}
              className="px-3 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-[11px] uppercase tracking-wide flex items-center gap-1 shrink-0 active:scale-95 transition cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-slate-950" />
              <span>{busySku === card.sku ? '...' : 'Watch Ad'}</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
