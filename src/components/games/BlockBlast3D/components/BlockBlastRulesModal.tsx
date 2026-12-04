import React, { useState } from 'react';
import {
  X,
  Play,
  Gamepad2,
  Sparkles,
  Flame,
  Trophy,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import { soundEngine } from '../engine/ProceduralAudio';

interface BlockBlastRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartTutorial: () => void;
  onPlay: () => void;
  isGameActive?: boolean;
}

export const BlockBlastRulesModal: React.FC<BlockBlastRulesModalProps> = ({
  isOpen,
  onClose,
  onStartTutorial,
  onPlay,
  isGameActive = false,
}) => {
  const [activeTab, setActiveTab] = useState<'rules' | 'scoring'>('rules');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100000] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 select-none font-sans animate-in fade-in duration-200">
      <div className="w-full max-w-xl max-h-[92vh] bg-[#080d1a] border-2 border-cyan-500/50 rounded-3xl flex flex-col overflow-hidden shadow-[0_0_50px_rgba(0,240,255,0.25)]">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0a1122] border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 font-black text-sm">
              👑
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-white uppercase tracking-wider">
                How to Play KING Block Blast
              </h2>
              <p className="text-[10px] text-slate-400">Tactical 3D Puzzle Rules &amp; Exact Scoring Guide</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onClose();
            }}
            className="w-8 h-8 rounded-xl bg-slate-900 border border-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition active:scale-95 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Navigation Tab */}
        <div className="px-5 pt-3 pb-2 bg-[#09101f] border-b border-slate-800/80 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              setActiveTab('rules');
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'rules'
                ? 'bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-300 border border-cyan-400/50 shadow'
                : 'text-slate-400 hover:text-slate-200 bg-slate-900/50 border border-transparent'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>6 Core Rules</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              setActiveTab('scoring');
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'scoring'
                ? 'bg-gradient-to-r from-amber-500/20 to-yellow-500/20 text-amber-300 border border-amber-400/50 shadow'
                : 'text-slate-400 hover:text-slate-200 bg-slate-900/50 border border-transparent'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Exact Scoring &amp; Combos</span>
          </button>
        </div>

        {/* Tab 1: 6 Core Rules Content */}
        {activeTab === 'rules' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 text-white scrollbar-thin">
            {/* Rule 1 */}
            <div className="p-3.5 rounded-2xl bg-[#0d162a] border border-slate-800/80 flex items-start gap-3.5">
              <div className="shrink-0 w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
                {/* Visual Illustration: 3 shape tray with selection */}
                <div className="flex items-center gap-1">
                  <div className="w-2.5 h-2.5 rounded-xs bg-slate-600" />
                  <div className="w-3.5 h-3.5 rounded-xs bg-amber-400 border border-amber-200 shadow-[0_0_8px_rgba(255,215,0,0.6)] animate-pulse" />
                  <div className="w-2.5 h-2.5 rounded-xs bg-slate-600" />
                </div>
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-black text-amber-300 uppercase tracking-wide flex items-center gap-1.5">
                  <span>1. Select From 3 Offered Shapes</span>
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                  Three geometric block shapes are offered at a time in your bottom tray. Tap any shape to activate it for placement. When all 3 shapes are used, 3 fresh shapes are dealt.
                </p>
              </div>
            </div>

            {/* Rule 2 */}
            <div className="p-3.5 rounded-2xl bg-[#0d162a] border border-slate-800/80 flex items-start gap-3.5">
              <div className="shrink-0 w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center">
                {/* Visual Illustration: 3x3 mini grid with placement */}
                <div className="grid grid-cols-3 gap-0.5 p-1 bg-slate-900 rounded">
                  <div className="w-2 h-2 rounded-xs bg-slate-700" />
                  <div className="w-2 h-2 rounded-xs bg-cyan-400 border border-cyan-200 shadow-[0_0_6px_rgba(0,240,255,0.8)]" />
                  <div className="w-2 h-2 rounded-xs bg-cyan-400 border border-cyan-200 shadow-[0_0_6px_rgba(0,240,255,0.8)]" />
                  <div className="w-2 h-2 rounded-xs bg-slate-700" />
                  <div className="w-2 h-2 rounded-xs bg-slate-700" />
                  <div className="w-2 h-2 rounded-xs bg-cyan-400 border border-cyan-200 shadow-[0_0_6px_rgba(0,240,255,0.8)]" />
                  <div className="w-2 h-2 rounded-xs bg-slate-700" />
                  <div className="w-2 h-2 rounded-xs bg-slate-700" />
                  <div className="w-2 h-2 rounded-xs bg-slate-700" />
                </div>
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-black text-cyan-300 uppercase tracking-wide">
                  2. Place In Empty Board Slots
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                  Move your finger or pointer over the 8×8 board to see a live 3D preview ghost. Tap any valid empty position to lock the block onto the board. Blocks cannot overlap existing blocks or go out of bounds.
                </p>
              </div>
            </div>

            {/* Rule 3 */}
            <div className="p-3.5 rounded-2xl bg-[#0d162a] border border-slate-800/80 flex items-start gap-3.5">
              <div className="shrink-0 w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                {/* Visual Illustration: full row exploding */}
                <div className="flex flex-col gap-1 items-center">
                  <div className="flex gap-0.5">
                    <div className="w-2 h-2 bg-emerald-400 rounded-xs shadow-[0_0_6px_rgba(0,255,136,0.8)]" />
                    <div className="w-2 h-2 bg-emerald-400 rounded-xs shadow-[0_0_6px_rgba(0,255,136,0.8)]" />
                    <div className="w-2 h-2 bg-emerald-400 rounded-xs shadow-[0_0_6px_rgba(0,255,136,0.8)]" />
                    <div className="w-2 h-2 bg-emerald-400 rounded-xs shadow-[0_0_6px_rgba(0,255,136,0.8)]" />
                  </div>
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400 animate-spin" />
                </div>
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-black text-emerald-300 uppercase tracking-wide">
                  3. Complete Rows or Columns to Blast
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                  Fill all 8 cells in any horizontal row or vertical column to vaporize that entire line. Cleared slots immediately become free for future block placement.
                </p>
              </div>
            </div>

            {/* Rule 4 */}
            <div className="p-3.5 rounded-2xl bg-[#0d162a] border border-slate-800/80 flex items-start gap-3.5">
              <div className="shrink-0 w-12 h-12 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center">
                <div className="text-center font-mono font-black text-purple-300 text-[11px]">
                  +10<br />+100
                </div>
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-black text-purple-300 uppercase tracking-wide">
                  4. Placement &amp; Line Points
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                  Every single placed block gives you <strong>+10 points per cell</strong> (e.g. 4-cell square = 40 pts). Clearing a full line awards a base bonus of <strong>+100 points</strong>.
                </p>
              </div>
            </div>

            {/* Rule 5 */}
            <div className="p-3.5 rounded-2xl bg-[#0d162a] border border-slate-800/80 flex items-start gap-3.5">
              <div className="shrink-0 w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center">
                <Flame className="w-6 h-6 text-rose-500 fill-rose-500/40 animate-bounce" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-black text-rose-300 uppercase tracking-wide">
                  5. Multi-Line &amp; Combo Streaks
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                  Clear 2, 3, or 4 lines simultaneously for explosive bonuses (up to 1,000 pts!). Blast lines on consecutive turns to stack combo multipliers up to 2.5x+!
                </p>
              </div>
            </div>

            {/* Rule 6 */}
            <div className="p-3.5 rounded-2xl bg-[#0d162a] border border-slate-800/80 flex items-start gap-3.5">
              <div className="shrink-0 w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-amber-400" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-black text-amber-300 uppercase tracking-wide">
                  6. Game Over Condition
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                  The board does NOT scroll or fall. The game ends when none of your remaining offered shapes can fit into any available space on the 8×8 board. Plan ahead and keep space open!
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Exact Scoring & Combos Guide */}
        {activeTab === 'scoring' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-white scrollbar-thin">
            {/* Block Placement Base */}
            <div className="p-4 rounded-2xl bg-[#0d162a] border border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">Placement Score</span>
                <span className="font-mono font-black text-emerald-400 text-sm">+10 Pts per Cell</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Every block placed earns 10 points for each cell in the shape (1x1 = 10 pts, 1x3 = 30 pts, 2x2 = 40 pts, etc.).
              </p>
            </div>

            {/* Line Blast Bonuses Table */}
            <div className="p-4 rounded-2xl bg-[#0d162a] border border-slate-800">
              <h3 className="text-xs font-black text-amber-400 uppercase tracking-wider mb-2.5">
                Simultaneous Line Blast Bonuses
              </h3>
              <div className="space-y-1.5 font-mono text-xs">
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                  <span className="text-slate-300 font-sans">1 Line (Single)</span>
                  <span className="font-black text-cyan-400">+100 Pts</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                  <span className="text-slate-300 font-sans">2 Lines (Double Blast!)</span>
                  <span className="font-black text-amber-400">+300 Pts</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                  <span className="text-slate-300 font-sans">3 Lines (Triple Blast!)</span>
                  <span className="font-black text-purple-400">+600 Pts</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                  <span className="text-slate-300 font-sans">4 Lines (Quad Blast!!)</span>
                  <span className="font-black text-rose-400">+1,000 Pts</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900/60 border border-slate-800/60">
                  <span className="text-slate-300 font-sans">5+ Lines (Mega Blast!!!)</span>
                  <span className="font-black text-emerald-400">+300 Pts / Line</span>
                </div>
              </div>
            </div>

            {/* Streak Combo Multipliers */}
            <div className="p-4 rounded-2xl bg-[#0d162a] border border-amber-500/30">
              <div className="flex items-center gap-1.5 mb-2">
                <Flame className="w-4 h-4 text-amber-400" />
                <h3 className="text-xs font-black text-amber-300 uppercase tracking-wider">
                  Consecutive Streak Multipliers
                </h3>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed mb-3">
                Blasting lines on consecutive moves increases your streak multiplier. Each streak step adds +50% to your line bonus:
              </p>

              <div className="grid grid-cols-4 gap-2 text-center font-mono">
                <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Streak 1</div>
                  <div className="text-sm font-black text-cyan-400">1.0x</div>
                </div>
                <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Streak 2</div>
                  <div className="text-sm font-black text-amber-400">1.5x</div>
                </div>
                <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Streak 3</div>
                  <div className="text-sm font-black text-purple-400">2.0x</div>
                </div>
                <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Streak 4+</div>
                  <div className="text-sm font-black text-rose-400">2.5x+</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-[#0a1122] border-t border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onStartTutorial();
            }}
            className="py-2.5 px-3.5 rounded-xl bg-[#0f1b33] hover:bg-[#16274a] border border-cyan-500/40 text-cyan-300 font-bold text-xs uppercase tracking-wider active:scale-95 transition cursor-pointer flex items-center gap-1.5"
          >
            <Gamepad2 className="w-3.5 h-3.5 text-cyan-400" />
            <span>Interactive Tutorial</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onPlay();
            }}
            className="py-2.5 px-5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black text-xs uppercase tracking-wider hover:brightness-110 active:scale-95 transition cursor-pointer shadow-lg shadow-amber-500/25 flex items-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5 fill-slate-950 text-slate-950" />
            <span>{isGameActive ? 'Resume Game' : 'Play Now'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default BlockBlastRulesModal;
