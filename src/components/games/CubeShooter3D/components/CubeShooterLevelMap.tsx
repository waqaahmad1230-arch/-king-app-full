import React from 'react';
import { CheckCircle2, Lock, Play, Star, Palette, Layers } from 'lucide-react';
import { LevelProgressRecord } from '../types';
import { getLevelMeta } from '../engine/LevelTargets';

interface CubeShooterLevelMapProps {
  progress: LevelProgressRecord;
  currentSelectedLevel: number;
  onSelectLevel: (level: number) => void;
}

export const CubeShooterLevelMap: React.FC<CubeShooterLevelMapProps> = ({
  progress,
  currentSelectedLevel,
  onSelectLevel,
}) => {
  const maxShownLevel = Math.max(12, progress.highestUnlockedLevel + 3);
  const levels = Array.from({ length: maxShownLevel + 1 }, (_, i) => i);

  return (
    <div className="flex-1 overflow-y-auto px-3 pt-3 pb-24 space-y-3 bg-[#050812]">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0e1629] via-[#0a1324] to-[#14203b] border border-amber-500/40 p-3.5 shadow-[0_0_25px_rgba(255,215,0,0.12)]">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-white tracking-wide">
              LEVEL ROADMAP
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Completed: {progress.completedLevels.length} • Unlocked up to Level {progress.highestUnlockedLevel}
            </p>
          </div>
          <div className="text-right">
            <span className="text-[10px] font-mono text-cyan-300 block font-bold">
              L1–L8: +1 Color/Lvl
            </span>
            <span className="text-[10px] font-mono text-amber-300 block font-bold">
              L9+: +2 Colors/Lvl
            </span>
          </div>
        </div>
      </div>

      {/* Level Cards */}
      <div className="space-y-2">
        {levels.map((lvl) => {
          const meta = getLevelMeta(lvl);
          const isCompleted = progress.completedLevels.includes(lvl);
          const isUnlocked = lvl <= progress.highestUnlockedLevel || lvl === 0;
          const isCurrent = lvl === currentSelectedLevel;
          const stars = progress.levelStars[lvl] || 0;
          const best = progress.levelBestScores[lvl] || 0;

          return (
            <div
              key={lvl}
              onClick={() => {
                if (isUnlocked) onSelectLevel(lvl);
              }}
              className={`rounded-2xl p-3 border transition-all flex items-center justify-between gap-3 ${
                !isUnlocked
                  ? 'bg-[#080d18]/70 border-zinc-800/80 opacity-65 cursor-not-allowed'
                  : isCurrent
                  ? 'bg-gradient-to-r from-[#141f38] to-[#0d192f] border-amber-400/70 shadow-[0_0_20px_rgba(255,215,0,0.18)] cursor-pointer active:scale-[0.99]'
                  : isCompleted
                  ? 'bg-[#0a1420] border-emerald-500/40 hover:border-emerald-400/70 cursor-pointer active:scale-[0.99]'
                  : 'bg-[#0b1324] border-cyan-500/40 hover:border-cyan-400/70 cursor-pointer active:scale-[0.99]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center shrink-0 font-black border ${
                    !isUnlocked
                      ? 'bg-zinc-900 border-zinc-700 text-zinc-500'
                      : isCompleted
                      ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                      : 'bg-amber-500/15 border-amber-400/50 text-amber-300'
                  }`}
                >
                  {lvl === 0 ? (
                    <span className="text-[10px] leading-tight">TUT</span>
                  ) : (
                    <span className="text-sm leading-tight">L{lvl}</span>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="text-xs font-black text-white truncate">{meta.targetName}</h3>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded uppercase font-bold ${
                        meta.targetCategory === 'tutorial'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : meta.targetCategory === 'animal'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-purple-500/20 text-purple-300'
                      }`}
                    >
                      {meta.targetCategory}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 mt-1 text-[10px] text-slate-400">
                    <span className="flex items-center gap-1 text-cyan-300 font-semibold">
                      <Palette className="w-3 h-3" />
                      {meta.colorCount} Colors
                    </span>
                    <span className="flex items-center gap-1 text-slate-400">
                      <Layers className="w-3 h-3" />
                      {lvl === 0 ? 'Interactive' : lvl >= 4 ? '3-Layer Nested' : '2-Layer Nested'}
                    </span>
                    {best > 0 && (
                      <span className="text-amber-300 font-mono font-bold">Best: {best}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-2">
                {isCompleted && (
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`w-3 h-3 ${
                          s <= stars ? 'text-amber-400 fill-amber-400' : 'text-zinc-700'
                        }`}
                      />
                    ))}
                  </div>
                )}

                {!isUnlocked ? (
                  <div className="w-8 h-8 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500">
                    <Lock className="w-4 h-4" />
                  </div>
                ) : isCompleted ? (
                  <div className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-black text-[11px] flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Replay</span>
                  </div>
                ) : (
                  <div className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-[11px] flex items-center gap-1 shadow">
                    <Play className="w-3.5 h-3.5 fill-slate-950" />
                    <span>Play</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
