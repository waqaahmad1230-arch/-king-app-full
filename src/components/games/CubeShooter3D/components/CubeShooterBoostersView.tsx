import React from 'react';
import { Magnet, Wand2, Hammer, Flame, ShieldCheck, ArrowRight, Sparkles } from 'lucide-react';
import { CubeShooterServerState } from '../types';

interface CubeShooterBoostersViewProps {
  serverState: CubeShooterServerState;
  onGoToStore: () => void;
  onGoToGame: () => void;
}

export const CubeShooterBoostersView: React.FC<CubeShooterBoostersViewProps> = ({
  serverState,
  onGoToStore,
  onGoToGame,
}) => {
  const items = [
    {
      id: 'magnet',
      name: 'Magnet',
      count: serverState.boosters.magnet,
      effect: 'Automatically pulls your highest-number weapon cubes from the rack into empty attack slots.',
      icon: <Magnet className="w-5 h-5 text-cyan-400" />,
      border: 'border-cyan-500/35',
      badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
    },
    {
      id: 'magic_wand',
      name: 'Magic Wand',
      count: serverState.boosters.magic_wand,
      effect: 'Instantly shatters every exposed outer layer matching the dominant target color.',
      icon: <Wand2 className="w-5 h-5 text-purple-400" />,
      border: 'border-purple-500/35',
      badge: 'bg-purple-500/15 text-purple-300 border-purple-400/30',
    },
    {
      id: 'hammer',
      name: 'Hammer',
      count: serverState.boosters.hammer,
      effect: 'Delivers a heavy impact smashing up to 4 frontmost exposed cubes to reveal nested cores.',
      icon: <Hammer className="w-5 h-5 text-orange-400" />,
      border: 'border-orange-500/35',
      badge: 'bg-orange-500/15 text-orange-300 border-orange-400/30',
    },
    {
      id: 'cannon',
      name: 'Cannon',
      count: serverState.boosters.cannon,
      effect: 'Fires an armor-piercing beam that vaporizes all nested layers inside central target cells.',
      icon: <Flame className="w-5 h-5 text-emerald-400" />,
      border: 'border-emerald-500/35',
      badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto px-3 pt-3 pb-24 space-y-3 bg-[#050812]">
      <div className="rounded-2xl bg-gradient-to-r from-[#0d162a] to-[#081020] border border-cyan-500/35 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <span>TACTICAL BOOSTERS</span>
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Server-verified inventory used inside 3D Cube Shooter levels
            </p>
          </div>
          <span className="px-2 py-1 rounded-lg bg-black/50 border border-cyan-500/30 text-[10px] font-bold text-cyan-300 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>SSV Guarded</span>
          </span>
        </div>
      </div>

      <div className="space-y-2.5">
        {items.map((item) => (
          <div
            key={item.id}
            className={`rounded-2xl bg-[#0b1220] border ${item.border} p-3.5 flex items-start justify-between gap-3`}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-black/60 border border-white/10 flex items-center justify-center shrink-0">
                {item.icon}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-black text-white">{item.name}</h3>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${item.badge}`}>
                    x{item.count} Owned
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{item.effect}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={onGoToStore}
          className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
        >
          <span>Get Boosters in Store</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onGoToGame}
          className="py-2.5 px-3 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
        >
          <span>Back to Arena</span>
        </button>
      </div>
    </div>
  );
};
