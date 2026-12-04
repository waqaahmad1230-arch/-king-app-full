import React, { useMemo, useState } from 'react';
import { Check, Crown, Lock, MapPin, Play, Sparkles, Star } from 'lucide-react';
import { CUBE200_TOTAL_LEVELS } from '../config/cube200Config';
import { getCube200LevelMetadata, PAKISTAN_FIRST_20_SPECS } from '../data/pakistanLevels';
import { Cube200ProgressRecord } from '../types';

interface Cube200LevelMapProps {
  currentLevel: number;
  progress: Cube200ProgressRecord;
  onSelectLevel: (level: number) => void;
}

const REGION_RANGES: Array<{ id: string; label: string; start: number; end: number }> = [
  { id: 'pk_tour', label: '1–20 Pakistan Tour', start: 1, end: 20 },
  { id: 'stage_21_60', label: '21–60 High Passes', start: 21, end: 60 },
  { id: 'stage_61_120', label: '61–120 Karakoram', start: 61, end: 120 },
  { id: 'stage_121_200', label: '121–200 Citadel Finale', start: 121, end: 200 },
];

export const Cube200LevelMap: React.FC<Cube200LevelMapProps> = ({
  currentLevel,
  progress,
  onSelectLevel,
}) => {
  const [selectedRange, setSelectedRange] = useState<string>('pk_tour');

  const activeRange = useMemo(
    () => REGION_RANGES.find((r) => r.id === selectedRange) || REGION_RANGES[0],
    [selectedRange]
  );

  const visibleLevels = useMemo(() => {
    const items = [];
    for (let lvl = activeRange.start; lvl <= activeRange.end; lvl++) {
      items.push(getCube200LevelMetadata(lvl));
    }
    return items;
  }, [activeRange]);

  const unlockedMax = Math.max(1, progress.highestUnlockedLevel);

  return (
    <div className="flex-1 overflow-y-auto px-3 py-4 pb-24 space-y-4 bg-[#060913]">
      {/* Expedition Summary Card */}
      <div className="rounded-2xl border border-cyan-500/35 bg-[#0b1322] p-4 flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
            <span>Pakistan Expedition • 200 Levels</span>
          </div>
          <h2 className="text-base font-black text-white mt-0.5">Select Stage to Play</h2>
          <p className="text-[11px] text-slate-400">
            Karachi Dog (L1) to Pakistan Finale Giant Eagle (L20) and Stage 200!
          </p>
        </div>
        <div className="text-right shrink-0">
          <div className="text-[10px] text-slate-400 uppercase font-bold">Unlocked</div>
          <div className="text-sm font-mono font-black text-cyan-300">
            {unlockedMax}/{CUBE200_TOTAL_LEVELS}
          </div>
        </div>
      </div>

      {/* Range Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {REGION_RANGES.map((rng) => {
          const isActive = rng.id === selectedRange;
          return (
            <button
              key={rng.id}
              type="button"
              onClick={() => setSelectedRange(rng.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
                isActive
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-[#0c1322] text-slate-300 border-slate-800 hover:border-slate-600'
              }`}
            >
              {rng.label}
            </button>
          );
        })}
      </div>

      {/* Stage Grid */}
      {selectedRange === 'pk_tour' ? (
        <div className="space-y-2.5">
          {PAKISTAN_FIRST_20_SPECS.map((spec) => {
            const isCompleted = progress.completedLevels.includes(spec.level);
            const isUnlocked = spec.level <= unlockedMax;
            const isCurrent = spec.level === currentLevel;
            const bestScore = progress.levelBestScores[spec.level] || 0;

            return (
              <div
                key={spec.level}
                className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 transition ${
                  isCurrent
                    ? 'border-cyan-400 bg-[#0d1c30]'
                    : isUnlocked
                    ? 'border-slate-800 bg-[#0b111e]'
                    : 'border-slate-900 bg-[#070a12] opacity-70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono font-black text-sm shrink-0 border ${
                      spec.isBoss
                        ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                        : isCompleted
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                        : isUnlocked
                        ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                        : 'bg-slate-900 border-slate-800 text-slate-500'
                    }`}
                  >
                    {spec.isBoss ? <Crown className="w-4 h-4" /> : spec.level}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-black text-white truncate">{spec.title}</h3>
                      {spec.isTutorial && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold uppercase shrink-0">
                          Tutorial
                        </span>
                      )}
                      {spec.isBoss && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/25 text-rose-300 font-black uppercase shrink-0">
                          Boss
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{spec.subtitle}</p>
                    {bestScore > 0 && (
                      <div className="flex items-center gap-1 text-[10px] text-amber-300 font-mono mt-0.5">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        <span>Best: {bestScore}</span>
                      </div>
                    )}
                  </div>
                </div>

                {isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => onSelectLevel(spec.level)}
                    className={`px-3 py-2 rounded-xl font-black text-[11px] uppercase flex items-center gap-1 shrink-0 active:scale-95 transition cursor-pointer ${
                      isCompleted
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-400 hover:text-slate-950'
                        : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-slate-950" />}
                    <span>{isCompleted ? 'Replay' : 'Play'}</span>
                  </button>
                ) : (
                  <div className="px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-500 flex items-center gap-1 text-[10px] font-bold shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Locked</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
          {visibleLevels.map((meta) => {
            const isCompleted = progress.completedLevels.includes(meta.level);
            const isUnlocked = meta.level <= unlockedMax;
            const isCurrent = meta.level === currentLevel;

            return (
              <button
                key={meta.level}
                type="button"
                disabled={!isUnlocked}
                onClick={() => onSelectLevel(meta.level)}
                className={`rounded-2xl border p-2.5 text-left flex flex-col justify-between min-h-[84px] transition ${
                  isCurrent
                    ? 'border-cyan-400 bg-[#0d1c30]'
                    : isUnlocked
                    ? 'border-slate-800 bg-[#0b111e] hover:border-amber-400/60 cursor-pointer'
                    : 'border-slate-900 bg-[#070a12] opacity-55 cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-black text-white">L{meta.level}</span>
                  {meta.isBoss ? (
                    <Crown className="w-3.5 h-3.5 text-rose-400" />
                  ) : isCompleted ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : !isUnlocked ? (
                    <Lock className="w-3 h-3 text-slate-600" />
                  ) : (
                    <Sparkles className="w-3 h-3 text-amber-300" />
                  )}
                </div>
                <div>
                  <div className="text-[10px] font-bold text-cyan-200 truncate">{meta.city}</div>
                  <div className="text-[9px] text-slate-400 truncate">{meta.shapeName}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
