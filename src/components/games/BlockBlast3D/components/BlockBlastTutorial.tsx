import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  CheckCircle2,
  Crown,
} from 'lucide-react';
import { soundEngine } from '../engine/ProceduralAudio';

interface BlockBlastTutorialProps {
  onComplete: () => void;
  onSkip: () => void;
  onBackToWelcome: () => void;
}

export const BlockBlastTutorial: React.FC<BlockBlastTutorialProps> = ({
  onComplete,
  onSkip,
  onBackToWelcome,
}) => {
  // Tutorial Steps: 1 = Select Shape, 2 = Place Shape, 3 = Blasted Line, 4 = Complete
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedShape, setSelectedShape] = useState<boolean>(false);
  const [isBlasting, setIsBlasting] = useState<boolean>(false);
  const [showBlastScore, setShowBlastScore] = useState<boolean>(false);

  // Mini board state: 8x8 grid
  // Row 3 has cols 0, 1, 2, 6, 7 pre-filled with emerald blocks
  const [placedRow, setPlacedRow] = useState<boolean>(false);
  const [clearedRow, setClearedRow] = useState<boolean>(false);

  const timersRef = useRef<number[]>([]);

  const clearPendingTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearPendingTimers();
  }, [clearPendingTimers]);

  // Step 1: User selects the highlighted 1x3 Gold Bar
  const handleSelectShape = () => {
    if (step !== 1) return;
    soundEngine.playTap();
    setSelectedShape(true);
    setStep(2);
  };

  // Step 2: User taps target slots on row 3 (cols 3, 4, 5)
  const handlePlaceTarget = () => {
    if (step !== 2) return;
    clearPendingTimers();
    soundEngine.playDrop();
    setPlacedRow(true);
    setStep(3);
    setIsBlasting(true);

    const t1 = window.setTimeout(() => {
      soundEngine.playBlast(1);
      setShowBlastScore(true);

      const t2 = window.setTimeout(() => {
        setClearedRow(true);
        setIsBlasting(false);

        const t3 = window.setTimeout(() => {
          setStep(4);
        }, 1200);
        timersRef.current.push(t3);
      }, 700);
      timersRef.current.push(t2);
    }, 400);
    timersRef.current.push(t1);
  };

  const handleRestartTutorial = () => {
    clearPendingTimers();
    soundEngine.playTap();
    setStep(1);
    setSelectedShape(false);
    setPlacedRow(false);
    setClearedRow(false);
    setIsBlasting(false);
    setShowBlastScore(false);
  };

  return (
    <div className="fixed inset-0 z-[100000] bg-[#050811] text-white flex flex-col justify-between overflow-y-auto select-none font-sans">
      {/* Top Header */}
      <header className="px-3.5 py-3 bg-[#080d1a]/90 backdrop-blur-md border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            clearPendingTimers();
            soundEngine.playTap();
            onBackToWelcome();
          }}
          className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition active:scale-95 cursor-pointer shrink-0"
          title="Back to Welcome"
        >
          <ArrowLeft className="w-4 h-4 text-cyan-400" />
        </button>

        <div className="flex items-center gap-1.5 min-w-0">
          <Crown className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="text-xs font-black uppercase tracking-wider text-white truncate">Tutorial</span>
          <span className="text-[10px] text-cyan-400 font-mono font-bold bg-cyan-950/60 px-1.5 py-0.5 rounded border border-cyan-500/30 shrink-0">
            {step}/4
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              clearPendingTimers();
              soundEngine.playTap();
              onSkip();
            }}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-300 hover:text-white transition active:scale-95 cursor-pointer"
          >
            Skip Tutorial
          </button>

          <button
            type="button"
            onClick={() => {
              clearPendingTimers();
              soundEngine.playTap();
              onComplete();
            }}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 text-[11px] font-black uppercase tracking-wider hover:brightness-110 transition active:scale-95 cursor-pointer flex items-center gap-1 shadow"
          >
            <Play className="w-3 h-3 fill-slate-950 text-slate-950" />
            <span>Play Now</span>
          </button>
        </div>
      </header>

      {/* Main Interactive Stage */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 max-w-md mx-auto w-full">
        {/* Step Instructions Banner */}
        <div className="w-full mb-3 p-3.5 rounded-2xl bg-[#091122] border-2 border-cyan-500/40 shadow-lg text-center relative overflow-hidden">
          {step === 1 && (
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-cyan-400 block mb-0.5">
                Step 1: Choose Your Block
              </span>
              <p className="text-xs sm:text-sm font-bold text-white">
                Tap the highlighted <span className="text-amber-400">1×3 Gold Bar</span> in the tray below!
              </p>
            </div>
          )}

          {step === 2 && (
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block mb-0.5">
                Step 2: Place on the Board
              </span>
              <p className="text-xs sm:text-sm font-bold text-white">
                Row 4 is almost full. Tap the <span className="text-cyan-300">glowing target</span> to drop your bar!
              </p>
            </div>
          )}

          {step === 3 && (
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block mb-0.5 animate-pulse">
                Step 3: Line Blasted!
              </span>
              <p className="text-xs sm:text-sm font-bold text-white">
                Full 8-block line completed! Watch it vaporize and score bonus points!
              </p>
            </div>
          )}

          {step === 4 && (
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 block mb-0.5">
                Tutorial Complete!
              </span>
              <p className="text-xs sm:text-sm font-bold text-white">
                You understand the basics! Ready to start your real 3D game?
              </p>
            </div>
          )}
        </div>

        {/* Mini 8x8 Interactive Board */}
        <div className="relative p-2 rounded-2xl bg-[#060a14] border-2 border-slate-800 shadow-2xl">
          {/* Floating score toast on blast */}
          {showBlastScore && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none animate-in zoom-in duration-300">
              <div className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-sm uppercase shadow-[0_0_25px_rgba(255,215,0,0.8)] border border-yellow-200 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-slate-950" />
                <span>+130 SINGLE BLAST!</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-8 gap-1 bg-[#03060c] p-1.5 rounded-xl">
            {Array.from({ length: 64 }).map((_, idx) => {
              const r = Math.floor(idx / 8);
              const c = idx % 8;

              // Pre-filled blocks on row 3: cols 0, 1, 2, 6, 7
              const isPreFilled = r === 3 && [0, 1, 2, 6, 7].includes(c);
              // Target slots on row 3: cols 3, 4, 5
              const isTargetSlot = r === 3 && [3, 4, 5].includes(c);

              let cellColor = 'bg-[#0a1224]'; // empty slot
              let hasBorder = 'border border-slate-900';

              if (isPreFilled && !clearedRow) {
                cellColor = 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]';
                hasBorder = 'border border-emerald-300/60';
              }

              if (isTargetSlot) {
                if (placedRow && !clearedRow) {
                  cellColor = 'bg-amber-400 shadow-[0_0_10px_rgba(255,215,0,0.8)]';
                  hasBorder = 'border border-amber-200';
                } else if (step === 2) {
                  cellColor = 'bg-cyan-500/30 animate-pulse';
                  hasBorder = 'border-2 border-cyan-400 shadow-[0_0_12px_rgba(0,240,255,0.7)]';
                }
              }

              if (r === 3 && isBlasting) {
                cellColor = 'bg-white shadow-[0_0_20px_rgba(255,255,255,1)] animate-ping';
              }

              return (
                <div
                  key={`cell-${r}-${c}`}
                  onClick={() => {
                    if (isTargetSlot && step === 2) {
                      handlePlaceTarget();
                    }
                  }}
                  className={`w-7 h-7 sm:w-9 sm:h-9 rounded-md transition-all flex items-center justify-center ${cellColor} ${hasBorder} ${
                    isTargetSlot && step === 2 ? 'cursor-pointer hover:scale-105' : ''
                  }`}
                >
                  {isTargetSlot && step === 2 && (
                    <span className="text-[10px] text-cyan-300 font-black animate-bounce">↓</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step 4 Summary Card */}
        {step === 4 ? (
          <div className="w-full mt-4 p-4 rounded-2xl bg-[#091122] border border-amber-500/40 text-center space-y-3 shadow-xl">
            <div className="flex items-center justify-center gap-2 text-amber-400">
              <Trophy className="w-5 h-5 text-amber-400" />
              <h3 className="text-sm font-black uppercase tracking-wider text-white">Tactical Tips for High Scores</h3>
            </div>

            <div className="space-y-1.5 text-[11px] text-slate-300 text-left">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span><strong>Multi-Line:</strong> Clearing 2+ lines together earns +300 to +1,000+ base points!</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span><strong>Combos:</strong> Keep clearing on consecutive moves for 1.5x, 2.0x, 2.5x+ streak multipliers.</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                <span><strong>Survival:</strong> The board never drops. Keep open spaces for larger shapes.</span>
              </div>
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                type="button"
                onClick={handleRestartTutorial}
                className="flex-1 py-3 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 font-bold text-xs hover:text-white transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  clearPendingTimers();
                  soundEngine.playTap();
                  onComplete();
                }}
                className="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black text-xs uppercase tracking-wider hover:brightness-110 transition active:scale-95 cursor-pointer shadow-lg shadow-amber-500/25 flex items-center justify-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-slate-950 text-slate-950" />
                <span>Play Now</span>
              </button>
            </div>
          </div>
        ) : (
          /* Bottom Mock Tray for Steps 1 - 3 */
          <div className="w-full mt-4">
            <div className="text-[10px] font-bold text-slate-400 text-center mb-1.5 uppercase tracking-wider">
              {step === 1 ? 'Tap the highlighted shape:' : 'Active Offer Tray:'}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {/* Shape 0: 2x2 Square (Dimmed in tutorial) */}
              <div className="aspect-square max-h-20 rounded-xl bg-slate-900/40 border border-slate-800/40 p-2 flex items-center justify-center opacity-40">
                <div className="grid grid-cols-2 gap-1">
                  <div className="w-3 h-3 bg-purple-500/50 rounded-xs" />
                  <div className="w-3 h-3 bg-purple-500/50 rounded-xs" />
                  <div className="w-3 h-3 bg-purple-500/50 rounded-xs" />
                  <div className="w-3 h-3 bg-purple-500/50 rounded-xs" />
                </div>
              </div>

              {/* Shape 1: 1x3 Gold Bar (Target shape for tutorial) */}
              <button
                type="button"
                onClick={handleSelectShape}
                disabled={step !== 1}
                className={`relative aspect-square max-h-20 rounded-xl p-2 flex items-center justify-center transition-all ${
                  step === 1
                    ? 'bg-gradient-to-b from-[#142646] to-[#0d182e] border-2 border-cyan-400 shadow-[0_0_20px_rgba(0,240,255,0.6)] animate-pulse cursor-pointer hover:scale-105 active:scale-95'
                    : selectedShape && !placedRow
                    ? 'bg-gradient-to-b from-[#142646] to-[#0d182e] border-2 border-amber-400 shadow-[0_0_15px_rgba(255,215,0,0.5)]'
                    : 'bg-slate-900/40 border border-slate-800/40 opacity-40'
                }`}
              >
                {step === 1 && (
                  <div className="absolute -top-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-cyan-400 text-slate-950 font-black text-[8px] uppercase tracking-wider shadow">
                    TAP ME
                  </div>
                )}

                <div className="flex gap-1">
                  <div className="w-3.5 h-3.5 bg-amber-400 rounded-xs shadow-[0_0_6px_rgba(255,215,0,0.8)] border border-amber-200" />
                  <div className="w-3.5 h-3.5 bg-amber-400 rounded-xs shadow-[0_0_6px_rgba(255,215,0,0.8)] border border-amber-200" />
                  <div className="w-3.5 h-3.5 bg-amber-400 rounded-xs shadow-[0_0_6px_rgba(255,215,0,0.8)] border border-amber-200" />
                </div>
              </button>

              {/* Shape 2: L-shape (Dimmed in tutorial) */}
              <div className="aspect-square max-h-20 rounded-xl bg-slate-900/40 border border-slate-800/40 p-2 flex items-center justify-center opacity-40">
                <div className="grid grid-cols-2 gap-1">
                  <div className="w-3 h-3 bg-rose-500/50 rounded-xs" />
                  <div className="w-3 h-3 opacity-0" />
                  <div className="w-3 h-3 bg-rose-500/50 rounded-xs" />
                  <div className="w-3 h-3 bg-rose-500/50 rounded-xs" />
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="px-4 py-2.5 bg-[#060913]/90 border-t border-slate-900 text-center text-[10px] text-slate-500">
        Interactive 3D Block Blast Guide • King Play
      </footer>
    </div>
  );
};

export default BlockBlastTutorial;
