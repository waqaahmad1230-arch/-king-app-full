import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Gift,
  Heart,
  Infinity as InfinityIcon,
  Lock,
  Magnet,
  MapPin,
  Play,
  Sparkles,
  Wand2,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import {
  CubeShooterServerState,
  JourneyCityMilestone,
  JourneyRewardMilestone,
  LevelProgressRecord,
} from '../types';
import {
  claimJourneyMilestoneReward,
  DEFAULT_JOURNEY_CITIES,
  DEFAULT_JOURNEY_REWARDS,
} from '../../../../services/cubeShooterShopService';
import { CubeShooterJourneyArtwork } from './CubeShooterJourneyArtwork';
import { formatCountdownMMSS } from './CubeShooterShopView';

interface CubeShooterJourneyViewProps {
  serverState: CubeShooterServerState;
  progress: LevelProgressRecord;
  liveCountdownSec: number;
  liveInfiniteSec: number;
  onPlayLevel: (level: number) => void;
  onRefreshState: () => Promise<void>;
}

type JourneyStopNode =
  | { kind: 'start'; level: 1 }
  | { kind: 'city'; level: 20 | 50 | 100 | 200; city: JourneyCityMilestone }
  | { kind: 'reward'; level: number; reward: JourneyRewardMilestone };

export const CubeShooterJourneyView: React.FC<CubeShooterJourneyViewProps> = ({
  serverState,
  progress,
  liveCountdownSec,
  liveInfiniteSec,
  onPlayLevel,
  onRefreshState,
}) => {
  const [claimingLevel, setClaimingLevel] = useState<number | null>(null);
  const [claimBanner, setClaimBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const cities = serverState.journeyCities?.length ? serverState.journeyCities : DEFAULT_JOURNEY_CITIES;
  const rewards = serverState.journeyRewards?.length ? serverState.journeyRewards : DEFAULT_JOURNEY_REWARDS;

  // Authoritative highest completed level (uses server progression when authenticated, local fallback for guest preview)
  const localMaxCompleted = progress.completedLevels.length
    ? Math.max(...progress.completedLevels)
    : -1;
  const effectiveHighestCompleted = serverState.authenticated
    ? serverState.highestCompletedLevel
    : localMaxCompleted;

  // Current milestone or next playable level frontier
  const nextPlayableLevel = Math.max(1, effectiveHighestCompleted + 1);

  const stops: JourneyStopNode[] = useMemo(() => {
    const list: JourneyStopNode[] = [{ kind: 'start', level: 1 }];
    cities.forEach((c) => {
      list.push({
        kind: 'city',
        level: c.level as 20 | 50 | 100 | 200,
        city: c,
      });
    });
    rewards.forEach((r) => {
      list.push({
        kind: 'reward',
        level: r.level,
        reward: r,
      });
    });
    return list.sort((a, b) => a.level - b.level);
  }, [cities, rewards]);

  const currentMilestoneLevel = useMemo(() => {
    const upcoming = stops.find((s) => s.level > effectiveHighestCompleted);
    return upcoming ? upcoming.level : 200;
  }, [stops, effectiveHighestCompleted]);

  const handleClaim = async (level: number) => {
    if (claimingLevel !== null) return;
    setClaimBanner(null);
    setClaimingLevel(level);
    try {
      const res = await claimJourneyMilestoneReward(level);
      setClaimBanner({
        type: 'ok',
        text: `Level ${level} Journey Reward claimed: ${res.reward.label}!`,
      });
      await onRefreshState();
    } catch (err: any) {
      setClaimBanner({
        type: 'err',
        text: err?.message || 'Unable to claim Journey reward right now.',
      });
    } finally {
      setClaimingLevel(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-3 pt-3 pb-24 bg-[#070414] relative">
      {/* Purple Ambient Journey Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 opacity-45"
        style={{
          background:
            'radial-gradient(circle at 50% 18%, rgba(139, 92, 246, 0.25), transparent 55%), radial-gradient(circle at 80% 70%, rgba(0, 240, 255, 0.12), transparent 50%)',
        }}
      />

      <div className="relative z-10 max-w-lg mx-auto space-y-3.5">
        {/* JOURNEY HEADER & HUD PARITY */}
        <div className="rounded-2xl bg-gradient-to-br from-[#1d1038] via-[#120b28] to-[#0b1024] border border-purple-500/45 p-3.5 shadow-[0_0_28px_rgba(168,85,247,0.22)]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/40 text-purple-200 text-[10px] font-black uppercase tracking-wider">
                <MapPin className="w-3 h-3 text-cyan-300" />
                <span>World Tour Progression</span>
              </span>
              <h2 className="text-base font-black text-white mt-1 tracking-wide">
                KING JOURNEY MAP
              </h2>
              <p className="text-[11px] text-purple-200/80">
                Completed: Level {Math.max(0, effectiveHighestCompleted)} • Next Goal: Level {currentMilestoneLevel}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onPlayLevel(nextPlayableLevel)}
              className="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs flex items-center gap-1 shadow-[0_0_16px_rgba(255,215,0,0.35)] cursor-pointer active:scale-95 transition shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-slate-950" />
              <span>Play L{nextPlayableLevel}</span>
            </button>
          </div>

          {/* Hearts / Infinite Hearts + Coins Strip */}
          <div className="grid grid-cols-2 gap-2 mt-3">
            <div className="rounded-xl bg-black/50 border border-rose-500/35 px-3 py-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-rose-400 fill-rose-500" />
                <div>
                  <div className="text-[9px] uppercase text-rose-200/80 font-bold">Hearts</div>
                  {serverState.infiniteHeartsActive && liveInfiniteSec > 0 ? (
                    <div className="text-xs font-black text-cyan-300 flex items-center gap-1 font-mono">
                      <InfinityIcon className="w-3.5 h-3.5" />
                      <span>{formatCountdownMMSS(liveInfiniteSec)}</span>
                    </div>
                  ) : (
                    <div className="text-xs font-black text-white font-mono">
                      {serverState.hearts}/{serverState.maxHearts}
                      {serverState.hearts < serverState.maxHearts && liveCountdownSec > 0 && (
                        <span className="text-[10px] text-cyan-300 ml-1">
                          ({formatCountdownMMSS(liveCountdownSec)})
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-black/50 border border-amber-500/35 px-3 py-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-amber-400" />
                <div>
                  <div className="text-[9px] uppercase text-amber-200/80 font-bold">Coins</div>
                  <div className="text-xs font-black text-amber-300 font-mono">
                    {serverState.coins}
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-mono text-purple-200">
                {serverState.claimedMilestones.length}/{rewards.length} Claimed
              </span>
            </div>
          </div>
        </div>

        {/* Auth or Claim Feedback Banner */}
        {!serverState.authenticated && (
          <div className="rounded-xl bg-amber-950/45 border border-amber-500/45 p-2.5 flex items-start gap-2 text-[11px] text-amber-100">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              Sign in with Google to save server-verified level completion and claim Journey milestone rewards (once per account).
            </span>
          </div>
        )}

        {claimBanner && (
          <div
            className={`rounded-xl p-2.5 border text-xs font-bold flex items-center gap-2 ${
              claimBanner.type === 'ok'
                ? 'bg-emerald-950/60 border-emerald-400/50 text-emerald-200'
                : 'bg-rose-950/60 border-rose-400/50 text-rose-200'
            }`}
          >
            {claimBanner.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{claimBanner.text}</span>
          </div>
        )}

        {/* VERTICAL PURPLE WINDING JOURNEY PATH */}
        <div className="relative pt-2 pb-4">
          {/* Continuous Vertical Winding Purple SVG Track Behind Cards */}
          <svg
            viewBox="0 0 360 1200"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-56 h-full opacity-75"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="purpleWindingRoad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#a855f7" />
                <stop offset="50%" stopColor="#7c3aed" />
                <stop offset="100%" stopColor="#06b6d4" />
              </linearGradient>
            </defs>
            <path
              d="M 180 0 C 310 110, 50 220, 180 330 C 310 440, 50 550, 180 660 C 310 770, 50 880, 180 990 C 280 1080, 90 1140, 180 1200"
              fill="none"
              stroke="url(#purpleWindingRoad)"
              strokeWidth="18"
              strokeLinecap="round"
            />
            <path
              d="M 180 0 C 310 110, 50 220, 180 330 C 310 440, 50 550, 180 660 C 310 770, 50 880, 180 990 C 280 1080, 90 1140, 180 1200"
              fill="none"
              stroke="#e9d5ff"
              strokeWidth="2.5"
              strokeDasharray="10 12"
              strokeLinecap="round"
              opacity="0.7"
            />
          </svg>

          {/* Winding Milestone Nodes */}
          <div className="relative z-10 space-y-4">
            {stops.map((stop, idx) => {
              const isCompleted = effectiveHighestCompleted >= stop.level;
              const isCurrent = !isCompleted && stop.level === currentMilestoneLevel;
              const isFuture = !isCompleted && !isCurrent;
              // Wind alternating alignment slightly left/right on wider cards
              const alignClass =
                stop.kind === 'city'
                  ? 'mx-auto w-full'
                  : idx % 2 === 0
                  ? 'mr-auto w-[90%]'
                  : 'ml-auto w-[90%]';

              if (stop.kind === 'start') {
                return (
                  <div
                    key="start-1"
                    className={`rounded-2xl p-3 border transition ${
                      isCompleted
                        ? 'bg-[#111c26]/95 border-emerald-400/60'
                        : 'bg-[#1a1033]/95 border-amber-400/75 shadow-[0_0_24px_rgba(255,215,0,0.28)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center font-black border ${
                            isCompleted
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                              : 'bg-amber-500/20 border-amber-400 text-amber-300 animate-pulse'
                          }`}
                        >
                          {isCompleted ? <CheckCircle2 className="w-5 h-5" /> : <span>L1</span>}
                        </div>
                        <div>
                          <div className="text-xs font-black text-white">
                            Start: Level 1 — Voxel Hound (Dog)
                          </div>
                          <div className="text-[10px] text-purple-200/80">
                            {isCompleted ? 'Completed' : 'Active Starting Milestone'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onPlayLevel(1)}
                        className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer"
                      >
                        {isCompleted ? 'Replay' : 'Play'}
                      </button>
                    </div>
                  </div>
                );
              }

              if (stop.kind === 'city') {
                const { city } = stop;
                return (
                  <div
                    key={`city-${city.level}`}
                    className={`${alignClass} rounded-2xl p-3 border-2 transition ${
                      isCompleted
                        ? 'bg-[#0f1b26]/95 border-emerald-400/70 shadow-[0_0_22px_rgba(16,185,129,0.2)]'
                        : isCurrent
                        ? 'bg-[#1a1035]/95 border-amber-400 shadow-[0_0_28px_rgba(255,215,0,0.3)]'
                        : 'bg-[#110a24]/92 border-purple-700/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs border ${
                            isCompleted
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                              : isCurrent
                              ? 'bg-amber-500/25 border-amber-400 text-amber-300 animate-pulse'
                              : 'bg-purple-950/70 border-purple-600/50 text-purple-300'
                          }`}
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="w-5 h-5" />
                          ) : isFuture ? (
                            <Lock className="w-4 h-4" />
                          ) : (
                            <span>L{city.level}</span>
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black text-white">
                              Level {city.level}: {city.city}, {city.country}
                            </span>
                            {isCurrent && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black uppercase">
                                Current Target
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-cyan-300 font-semibold">
                            {city.landmark}
                          </div>
                        </div>
                      </div>

                      {isCompleted ? (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black">
                          Unlocked ✓
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-lg bg-black/50 border border-purple-500/35 text-purple-200 text-[10px] font-bold flex items-center gap-1">
                          {isFuture && <Lock className="w-3 h-3" />}
                          <span>City {city.city}</span>
                        </span>
                      )}
                    </div>

                    <CubeShooterJourneyArtwork
                      level={stop.level}
                      unlocked={!isFuture}
                    />
                  </div>
                );
              }

              // Journey Reward Node (30, 40, 60, 75, 90, 125, 150, 175)
              const { reward } = stop;
              const isClaimed = serverState.claimedMilestones.includes(reward.level);
              const canClaimNow = isCompleted && !isClaimed && serverState.authenticated;

              const rewardIcon =
                reward.kind === 'coins' ? (
                  <Coins className="w-4 h-4 text-amber-400" />
                ) : reward.kind === 'infinite_hearts' ? (
                  <Heart className="w-4 h-4 text-rose-400 fill-rose-500" />
                ) : reward.boosterType === 'magic_wand' ? (
                  <Wand2 className="w-4 h-4 text-purple-300" />
                ) : (
                  <Magnet className="w-4 h-4 text-cyan-300" />
                );

              return (
                <div
                  key={`reward-${reward.level}`}
                  className={`${alignClass} rounded-2xl p-3 border transition ${
                    isClaimed
                      ? 'bg-[#0e1a24]/95 border-emerald-500/50'
                      : isCompleted
                      ? 'bg-[#191338]/95 border-amber-400/75 shadow-[0_0_22px_rgba(255,215,0,0.22)]'
                      : isCurrent
                      ? 'bg-[#1d123d]/95 border-cyan-400/75 shadow-[0_0_20px_rgba(0,240,255,0.2)]'
                      : 'bg-[#120b26]/90 border-purple-800/55 opacity-85'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          isClaimed || isCompleted
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : isCurrent
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 animate-pulse'
                            : 'bg-purple-950/75 border-purple-700/60 text-purple-300'
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : isFuture ? (
                          <Lock className="w-4 h-4" />
                        ) : (
                          <Sparkles className="w-4 h-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] font-black text-purple-200 font-mono">
                            LEVEL {reward.level} REWARD
                          </span>
                          {isCurrent && (
                            <span className="px-1.5 py-0.5 rounded bg-cyan-400 text-slate-950 text-[9px] font-black uppercase">
                              Next Milestone
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 text-xs font-black text-white">
                          {rewardIcon}
                          <span>{reward.label}</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isClaimed ? (
                        <span className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[11px] font-black flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Claimed</span>
                        </span>
                      ) : isCompleted ? (
                        <button
                          type="button"
                          disabled={!canClaimNow || claimingLevel === reward.level}
                          onClick={() => void handleClaim(reward.level)}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-[11px] flex items-center gap-1 shadow cursor-pointer disabled:opacity-50 active:scale-95 transition"
                        >
                          {claimingLevel === reward.level ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Gift className="w-3.5 h-3.5" />
                          )}
                          <span>Claim</span>
                        </button>
                      ) : (
                        <span className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-purple-700/50 text-purple-300 text-[10px] font-bold flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          <span>Lvl {reward.level}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
