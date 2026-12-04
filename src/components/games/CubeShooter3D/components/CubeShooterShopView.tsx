import React, { useEffect, useState } from 'react';
import {
  Coins,
  Heart,
  Sparkles,
  Tv,
  ShieldCheck,
  Magnet,
  Wand2,
  Hammer,
  Flame,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Gift,
} from 'lucide-react';
import { CubeRewardSku, CubeShooterServerState } from '../types';
import {
  CubeAdIntentResponse,
  createCubeShooterAdIntent,
  pollCubeShooterAdIntentStatus,
  triggerNativeRewardedAdBridge,
} from '../../../../services/cubeShooterShopService';

interface CubeShooterShopViewProps {
  serverState: CubeShooterServerState;
  liveCountdownSec: number;
  onRefreshState: () => Promise<void>;
}

export function formatCountdownMMSS(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const CubeShooterShopView: React.FC<CubeShooterShopViewProps> = ({
  serverState,
  liveCountdownSec,
  onRefreshState,
}) => {
  const [activeIntent, setActiveIntent] = useState<CubeAdIntentResponse | null>(null);
  const [adStatus, setAdStatus] = useState<'idle' | 'requesting' | 'awaiting_ssv' | 'verified' | 'error'>('idle');
  const [adMessage, setAdMessage] = useState<string>('');
  const [nativeTriggered, setNativeTriggered] = useState<boolean>(false);

  // Poll server for AdMob SSV verification completion while intent is pending
  useEffect(() => {
    if (adStatus !== 'awaiting_ssv' || !activeIntent) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await pollCubeShooterAdIntentStatus(activeIntent.intentId);
        if (cancelled) return;
        if (res.status === 'verified') {
          setAdStatus('verified');
          setAdMessage('AdMob SSV verified! Reward added by server.');
          await onRefreshState();
        } else if (res.status === 'expired') {
          setAdStatus('error');
          setAdMessage('Rewarded ad session expired before SSV verification.');
        }
      } catch (err: any) {
        if (!cancelled) {
          console.warn('[CubeShooterShop] Poll warning:', err?.message);
        }
      }
    };

    const timer = setInterval(poll, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [adStatus, activeIntent, onRefreshState]);

  const handleWatchRewardedAd = async (sku: CubeRewardSku) => {
    setAdMessage('');
    setAdStatus('requesting');
    setNativeTriggered(false);
    try {
      const intent = await createCubeShooterAdIntent(sku, serverState.adUnitId);
      setActiveIntent(intent);
      const bridged = triggerNativeRewardedAdBridge(intent);
      setNativeTriggered(bridged);
      setAdStatus('awaiting_ssv');
      setAdMessage(
        bridged
          ? 'Rewarded Ad launched. Waiting for Google AdMob SSV server verification...'
          : 'AdMob Reward Intent created. Waiting for Google AdMob SSV callback verification on server...'
      );
    } catch (err: any) {
      setAdStatus('error');
      setAdMessage(err?.message || 'Unable to start rewarded ad session.');
    }
  };

  const deluxe = serverState.shopRewards.deluxe_bundle;

  return (
    <div className="flex-1 overflow-y-auto px-3 pt-3 pb-24 space-y-3 bg-[#050812]">
      {/* Header Balances Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0c1426] via-[#091120] to-[#131e36] border border-amber-500/35 p-3.5 shadow-[0_0_25px_rgba(255,215,0,0.12)]">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-black text-white tracking-wide flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>CUBE SHOOTER STORE</span>
            </h2>
            <p className="text-[11px] text-slate-400">
              100% Free Ad-Rewarded Shop • Server-Verified AdMob SSV
            </p>
          </div>

          <span className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>NO IAP</span>
          </span>
        </div>

        {/* Live Hearts + Coins Summary */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-black/55 border border-rose-500/30 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-rose-300 font-bold">
                Hearts
              </span>
              <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-500" />
            </div>
            <div className="text-lg font-black text-white mt-0.5 font-mono">
              {serverState.infiniteHeartsActive ? '∞ ACTIVE' : `${serverState.hearts} / ${serverState.maxHearts}`}
            </div>
            <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
              <Clock className="w-3 h-3 text-cyan-400" />
              {serverState.infiniteHeartsActive ? (
                <span className="text-cyan-300 font-mono font-semibold">
                  Infinite Hearts On ({formatCountdownMMSS(serverState.infiniteHeartsRemainingSeconds)})
                </span>
              ) : serverState.hearts >= serverState.maxHearts ? (
                <span className="text-emerald-400 font-semibold">Full Hearts</span>
              ) : (
                <span className="text-cyan-300 font-mono font-semibold">
                  +1 in {formatCountdownMMSS(liveCountdownSec)}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-black/55 border border-amber-500/35 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider text-amber-300 font-bold">
                Ad-Coins
              </span>
              <Coins className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="text-lg font-black text-amber-300 mt-0.5 font-mono">
              {serverState.coins}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Quota Today: {serverState.dailyAdStats.verifiedToday}/{serverState.dailyAdStats.dailyLimit}
            </div>
          </div>
        </div>
      </div>

      {/* Authentication Notice if Unauthenticated */}
      {!serverState.authenticated && (
        <div className="rounded-xl bg-amber-950/40 border border-amber-500/40 p-3 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-[11px] text-amber-100 leading-relaxed">
            <strong className="block text-amber-300">Sign In Required for Rewards</strong>
            Sign in with your Google account in KING to earn server-verified AdMob Rewarded Ad Coins, Hearts, and Boosters. Client-side balance editing is disabled.
          </div>
        </div>
      )}

      {/* Active SSV Verification Status Banner */}
      {adStatus !== 'idle' && (
        <div
          className={`rounded-2xl p-3 border text-xs ${
            adStatus === 'verified'
              ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-100'
              : adStatus === 'error'
              ? 'bg-rose-950/50 border-rose-500/50 text-rose-100'
              : 'bg-cyan-950/40 border-cyan-500/45 text-cyan-100'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold">
              {adStatus === 'verified' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : adStatus === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400" />
              ) : (
                <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />
              )}
              <span>
                {adStatus === 'requesting' && 'Creating Signed Ad Intent...'}
                {adStatus === 'awaiting_ssv' && 'Awaiting Server SSV Verification'}
                {adStatus === 'verified' && 'SSV Verified & Reward Credited'}
                {adStatus === 'error' && 'Rewarded Ad Notice'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAdStatus('idle')}
              className="text-[10px] px-2 py-0.5 rounded bg-black/40 text-slate-300 hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
          <p className="text-[11px] mt-1 opacity-90">{adMessage}</p>
          {activeIntent && adStatus === 'awaiting_ssv' && (
            <div className="mt-2 p-2 rounded-lg bg-black/50 font-mono text-[10px] text-slate-300 space-y-0.5">
              <div>Intent ID: {activeIntent.intentId}</div>
              <div>Ad Unit: {activeIntent.adUnitId}</div>
              <div>Bridge Active: {nativeTriggered ? 'Android AdMob Native' : 'Web Preview (Awaiting SSV Callback)'}</div>
            </div>
          )}
        </div>
      )}

      {/* Configurable Deluxe Free Rewarded-Ad Bundle */}
      {deluxe.enabled && (
        <div className="rounded-2xl bg-gradient-to-r from-[#1a1304] via-[#1b1506] to-[#0d172a] border-2 border-amber-400/60 p-3.5 shadow-[0_0_25px_rgba(255,215,0,0.2)]">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300">
                <Gift className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xs font-black text-amber-300 uppercase tracking-wider">
                  {deluxe.title}
                </h3>
                <p className="text-[10px] text-slate-300">{deluxe.subtitle}</p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 text-[9px] font-black uppercase">
              FREE AD BUNDLE
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5 my-2.5 text-[10px] font-bold">
            <span className="px-2 py-1 rounded-lg bg-black/60 border border-amber-500/30 text-amber-300">
              +{deluxe.rewardCoins} Coins
            </span>
            <span className="px-2 py-1 rounded-lg bg-black/60 border border-rose-500/30 text-rose-300">
              +{deluxe.rewardHearts} Heart
            </span>
            <span className="px-2 py-1 rounded-lg bg-black/60 border border-cyan-500/30 text-cyan-300">
              +{deluxe.boosters.magnet} Magnet
            </span>
            <span className="px-2 py-1 rounded-lg bg-black/60 border border-purple-500/30 text-purple-300">
              +{deluxe.boosters.magic_wand} Magic Wand
            </span>
            <span className="px-2 py-1 rounded-lg bg-black/60 border border-orange-500/30 text-orange-300">
              +{deluxe.boosters.hammer} Hammer
            </span>
            <span className="px-2 py-1 rounded-lg bg-black/60 border border-emerald-500/30 text-emerald-300">
              +{deluxe.boosters.cannon} Cannon
            </span>
          </div>

          <button
            type="button"
            disabled={!serverState.authenticated || adStatus === 'requesting'}
            onClick={() => handleWatchRewardedAd('deluxe_bundle')}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 cursor-pointer active:scale-[0.99] transition"
          >
            <Tv className="w-4 h-4" />
            <span>Watch Rewarded Ad for Deluxe Bundle</span>
          </button>
        </div>
      )}

      {/* Coins & Hearts Rewarded Ad Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-[#0b1220] border border-amber-500/30 p-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
                <Coins className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <div className="text-xs font-black text-white">{serverState.shopRewards.coins.label}</div>
                <div className="text-[10px] text-slate-400">Rewarded Ad</div>
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={!serverState.authenticated || adStatus === 'requesting'}
            onClick={() => handleWatchRewardedAd('coins')}
            className="mt-2 w-full py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-bold text-[11px] flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Tv className="w-3.5 h-3.5" />
            <span>Watch Ad</span>
          </button>
        </div>

        <div className="rounded-2xl bg-[#0b1220] border border-rose-500/30 p-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-400/40 flex items-center justify-center">
                <Heart className="w-4 h-4 text-rose-400 fill-rose-500" />
              </div>
              <div>
                <div className="text-xs font-black text-white">{serverState.shopRewards.hearts.label}</div>
                <div className="text-[10px] text-slate-400">Refill Up to {serverState.maxHearts}</div>
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={!serverState.authenticated || adStatus === 'requesting'}
            onClick={() => handleWatchRewardedAd('hearts')}
            className="mt-2 w-full py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 font-bold text-[11px] flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Tv className="w-3.5 h-3.5" />
            <span>Watch Ad</span>
          </button>
        </div>
      </div>

      {/* Boosters via Rewarded Ads */}
      <div>
        <h3 className="text-[11px] font-black uppercase tracking-wider text-cyan-300 mb-2">
          Earn Boosters via Rewarded Ads
        </h3>
        <div className="grid grid-cols-2 gap-2.5">
          {[
            {
              sku: 'magnet' as const,
              title: 'Magnet',
              desc: 'Pulls strongest cubes to slots',
              owned: serverState.boosters.magnet,
              icon: <Magnet className="w-4 h-4 text-cyan-400" />,
              border: 'border-cyan-500/35',
            },
            {
              sku: 'magic_wand' as const,
              title: 'Magic Wand',
              desc: 'Clears dominant exposed color',
              owned: serverState.boosters.magic_wand,
              icon: <Wand2 className="w-4 h-4 text-purple-400" />,
              border: 'border-purple-500/35',
            },
            {
              sku: 'hammer' as const,
              title: 'Hammer',
              desc: 'Smashes front cube cluster',
              owned: serverState.boosters.hammer,
              icon: <Hammer className="w-4 h-4 text-orange-400" />,
              border: 'border-orange-500/35',
            },
            {
              sku: 'cannon' as const,
              title: 'Cannon',
              desc: 'Pierces nested inner cubes',
              owned: serverState.boosters.cannon,
              icon: <Flame className="w-4 h-4 text-emerald-400" />,
              border: 'border-emerald-500/35',
            },
          ].map((item) => (
            <div
              key={item.sku}
              className={`rounded-2xl bg-[#0b1220] border ${item.border} p-3 flex flex-col justify-between`}
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    {item.icon}
                    <span className="text-xs font-black text-white">{item.title}</span>
                  </div>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/60 text-slate-300">
                    Owned: {item.owned}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 leading-snug">{item.desc}</p>
              </div>
              <button
                type="button"
                disabled={!serverState.authenticated || adStatus === 'requesting'}
                onClick={() => handleWatchRewardedAd(item.sku)}
                className="mt-2.5 w-full py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 font-bold text-[11px] flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
              >
                <Tv className="w-3 h-3" />
                <span>+1 Watch Ad</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
