import React from 'react';
import {
  ArrowLeft,
  Play,
  HelpCircle,
  Trophy,
  Sparkles,
  Flame,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Gamepad2,
  Grid3X3,
} from 'lucide-react';
import { soundEngine } from '../engine/ProceduralAudio';

interface BlockBlastWelcomeProps {
  bestScore: number;
  onPlay: () => void;
  onOpenRules: () => void;
  onOpenTutorial: () => void;
  onClose: () => void;
  isMuted: boolean;
  onToggleSound: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export const BlockBlastWelcome: React.FC<BlockBlastWelcomeProps> = ({
  bestScore,
  onPlay,
  onOpenRules,
  onOpenTutorial,
  onClose,
  isMuted,
  onToggleSound,
  isFullscreen,
  onToggleFullscreen,
}) => {
  return (
    <div className="fixed inset-0 z-[99999] bg-[#050811] text-white flex flex-col justify-between overflow-y-auto select-none font-sans">
      {/* Background ambient lighting */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* 1. TOP HEADER BAR */}
      <header className="relative z-10 px-4 py-3 bg-[#080d1a]/80 backdrop-blur-md border-b border-slate-800/80 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => {
            soundEngine.playTap();
            onClose();
          }}
          className="w-9 h-9 rounded-xl bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white hover:border-amber-400/50 flex items-center justify-center transition active:scale-95 cursor-pointer shadow"
          title="Exit to Games Lobby"
        >
          <ArrowLeft className="w-4 h-4 text-cyan-400" />
        </button>

        <div className="flex items-center gap-2">
          <span className="text-amber-400 text-sm">👑</span>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300">KING PLAY ORIGINAL</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onToggleSound();
            }}
            className="w-9 h-9 rounded-xl bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center transition active:scale-95 cursor-pointer shadow"
            title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onToggleFullscreen();
            }}
            className="w-9 h-9 rounded-xl bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center transition active:scale-95 cursor-pointer shadow"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4 text-amber-400" />}
          </button>
        </div>
      </header>

      {/* 2. CENTER HERO PRESENTATION */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-6 max-w-lg mx-auto w-full text-center">
        {/* Glowing Crown Icon */}
        <div className="relative mb-4">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 via-yellow-500 to-amber-600 border-2 border-amber-300/80 flex items-center justify-center shadow-[0_0_40px_rgba(255,215,0,0.5)] transform hover:scale-105 transition-transform">
            <span className="text-4xl select-none">👑</span>
          </div>
          <div className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-full bg-cyan-400 text-slate-950 font-black text-[9px] uppercase tracking-wider shadow-lg">
            3D WEBGL
          </div>
        </div>

        {/* Title */}
        <h1 className="text-2xl sm:text-3xl font-black text-white tracking-wide uppercase drop-shadow-[0_0_20px_rgba(255,215,0,0.3)]">
          KING BLOCK BLAST
        </h1>
        <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-xs leading-relaxed">
          Tactical 3D Puzzle &amp; Line Blasting Challenge
        </p>

        {/* Best Score Banner */}
        <div className="mt-4 px-4 py-2 rounded-2xl bg-[#091224] border border-amber-500/30 flex items-center gap-2 shadow-lg shadow-amber-950/40">
          <Trophy className="w-4 h-4 text-amber-400" />
          <span className="text-xs text-slate-400 font-semibold">ALL-TIME BEST:</span>
          <span className="text-sm font-black font-mono text-amber-300">{bestScore.toLocaleString()}</span>
        </div>

        {/* Feature Highlights Grid */}
        <div className="grid grid-cols-3 gap-2.5 w-full mt-6 text-left">
          <div className="p-3 rounded-2xl bg-[#0b1325]/80 border border-slate-800 shadow-sm">
            <Grid3X3 className="w-4 h-4 text-cyan-400 mb-1.5" />
            <h2 className="text-[11px] font-black text-white uppercase tracking-wider">8×8 Board</h2>
            <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
              Strategic placement with 27 unique 3D block shapes.
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-[#0b1325]/80 border border-slate-800 shadow-sm">
            <Sparkles className="w-4 h-4 text-emerald-400 mb-1.5" />
            <h2 className="text-[11px] font-black text-white uppercase tracking-wider">Line Blasts</h2>
            <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
              Fill full rows or columns to vaporize all 8 blocks.
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-[#0b1325]/80 border border-slate-800 shadow-sm">
            <Flame className="w-4 h-4 text-amber-400 mb-1.5" />
            <h2 className="text-[11px] font-black text-white uppercase tracking-wider">Combos</h2>
            <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
              Chain blasts on back-to-back turns for up to 2.5x+ scores.
            </p>
          </div>
        </div>

        {/* 3. PROMINENT ACTION BUTTONS */}
        <div className="w-full mt-7 space-y-3">
          {/* Big PLAY NOW Button */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              onPlay();
            }}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black text-base uppercase tracking-wider shadow-[0_0_30px_rgba(255,215,0,0.5)] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2 group"
          >
            <Play className="w-5 h-5 fill-slate-950 text-slate-950 group-hover:scale-110 transition-transform" />
            <span>PLAY NOW</span>
          </button>

          {/* Secondary Buttons Row: HOW TO PLAY & INTERACTIVE TUTORIAL */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                onOpenRules();
              }}
              className="py-3 px-3 rounded-xl bg-[#0e172c] hover:bg-[#14213d] border border-cyan-500/40 hover:border-cyan-400 text-cyan-300 font-bold text-xs uppercase tracking-wider shadow active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <HelpCircle className="w-4 h-4 text-cyan-400" />
              <span>HOW TO PLAY</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                onOpenTutorial();
              }}
              className="py-3 px-3 rounded-xl bg-[#0e172c] hover:bg-[#14213d] border border-emerald-500/40 hover:border-emerald-400 text-emerald-300 font-bold text-xs uppercase tracking-wider shadow active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Gamepad2 className="w-4 h-4 text-emerald-400" />
              <span>TUTORIAL</span>
            </button>
          </div>
        </div>
      </main>

      {/* 4. FOOTER NOTE */}
      <footer className="relative z-10 px-4 py-3 text-center border-t border-slate-900 bg-[#060913]/90 text-[10px] text-slate-500">
        Original In-App 3D WebGL Game • Touch &amp; Drag Controls • Zero Download
      </footer>
    </div>
  );
};

export default BlockBlastWelcome;
