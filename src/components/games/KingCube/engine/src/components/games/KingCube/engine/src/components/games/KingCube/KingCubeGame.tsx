import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  Gem,
  Heart,
  Lock,
  Play,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';

import { KingCubeScene } from './engine/KingCubeScene';
import { KING_CUBE_LEVEL_1 } from './config/kingCubeLevel1';
import { fireMatchingShot } from './engine/KingCubeLogic';

import type {
  KingCubeCell,
  KingCubeGameStatus,
} from './types';

type KingCubeTab = 'game' | 'shop' | 'journey';

interface KingCubeGameProps {
  onClose: () => void;
}

const TOTAL_LEVELS = 25;
const SHOT_INTERVAL = 900;

export const KingCubeGame: React.FC<KingCubeGameProps> = ({
  onClose,
}) => {
  const arenaRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<KingCubeScene | null>(null);

  const [activeTab, setActiveTab] = useState<KingCubeTab>('game');
  const [cells, setCells] = useState<KingCubeCell[]>(
    KING_CUBE_LEVEL_1.cells.map((cell) => ({ ...cell })),
  );
  const [status, setStatus] = useState<KingCubeGameStatus>('playing');
  const [shotsRemaining, setShotsRemaining] = useState(
    KING_CUBE_LEVEL_1.maxShots,
  );
  const [score, setScore] = useState(0);
  const [completedLevels, setCompletedLevels] = useState<number[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [message, setMessage] = useState('Matching cannons ready');

  const remainingCubes = cells.filter(
    (cell) => !cell.destroyed && !cell.isBlocker,
  ).length;

  // Create and clean up the independent 3D scene.
  useEffect(() => {
    if (activeTab !== 'game' || !arenaRef.current) return;

    let scene: KingCubeScene;

    try {
      scene = new KingCubeScene(arenaRef.current);
      scene.setCells(cells);
      sceneRef.current = scene;
    } catch (error) {
      console.error('KING CUBE scene initialization failed:', error);
      setMessage('3D graphics could not start on this device.');
      return;
    }

    return () => {
      scene.dispose();
      if (sceneRef.current === scene) {
        sceneRef.current = null;
      }
    };
    // Scene is recreated when returning to the Game tab.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Synchronize destroyed and remaining cubes with the 3D scene.
  useEffect(() => {
    sceneRef.current?.setCells(cells);
  }, [cells]);

  // Automatic matching-color cannon firing.
  useEffect(() => {
    if (activeTab !== 'game' || status !== 'playing') return;

    const timer = window.setInterval(() => {
      setCells((currentCells) => {
        let nextCells = currentCells;
        let successfulShots = 0;

        for (const cannon of KING_CUBE_LEVEL_1.cannons) {
          if (successfulShots >= 3) break;

          const result = fireMatchingShot(cannon, nextCells);

          if (result) {
            nextCells = result.cells;
            successfulShots += 1;
          }
        }

        if (successfulShots > 0) {
          setShotsRemaining((previous) =>
            Math.max(0, previous - successfulShots),
          );

          setScore((previous) => previous + successfulShots * 10);
          setMessage('Matching-color cannons firing!');
        }

        return nextCells;
      });
    }, SHOT_INTERVAL);

    return () => window.clearInterval(timer);
  }, [activeTab, status]);

  // Check win and loss conditions.
  useEffect(() => {
    if (status !== 'playing') return;

    if (remainingCubes === 0) {
      setStatus('won');
      setCompletedLevels((previous) =>
        previous.includes(1) ? previous : [...previous, 1],
      );
      setMessage('Level 1 completed!');
      return;
    }

    if (shotsRemaining <= 0) {
      setStatus('lost');
      setMessage('Shots finished. Try again!');
    }
  }, [remainingCubes, shotsRemaining, status]);

  const restartLevel = () => {
    setCells(
      KING_CUBE_LEVEL_1.cells.map((cell) => ({ ...cell })),
    );
    setShotsRemaining(KING_CUBE_LEVEL_1.maxShots);
    setScore(0);
    setStatus('playing');
    setMessage('Matching cannons ready');
  };

  const renderGame = () => (
    <div className="flex flex-1 flex-col min-h-0">
      <div className="grid grid-cols-3 gap-2 p-3">
        <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-2 text-center">
          <Gem className="mx-auto mb-1 text-yellow-400" size={19} />
          <div className="text-lg font-black text-white">{score}</div>
          <div className="text-[10px] uppercase text-yellow-200/70">Score</div>
        </div>

        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-2 text-center">
          <Heart className="mx-auto mb-1 text-red-400" size={19} />
          <div className="text-lg font-black text-white">
            {shotsRemaining}
          </div>
          <div className="text-[10px] uppercase text-red-200/70">Shots</div>
        </div>

        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-2 text-center">
          <Trophy className="mx-auto mb-1 text-cyan-400" size={19} />
          <div className="text-lg font-black text-white">
            {remainingCubes}
          </div>
          <div className="text-[10px] uppercase text-cyan-200/70">Cubes left</div>
        </div>
      </div>

      <div className="relative flex-1 min-h-[280px] overflow-hidden bg-[#050812]">
        <div
          ref={arenaRef}
          className="absolute inset-0"
        />

        <div className="pointer-events-none absolute left-0 right-0 top-3 text-center">
          <div className="inline-block rounded-full border border-cyan-400/30 bg-black/60 px-4 py-2">
            <div className="text-xs font-bold tracking-[0.2em] text-cyan-300">
              LEVEL 01
            </div>
            <div className="text-sm font-black text-white">
              PRISM CUBE
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute bottom-3 left-0 right-0 text-center">
          <span className="rounded-full border border-white/10 bg-black/70 px-4 py-2 text-xs text-cyan-200">
            {message}
          </span>
        </div>

        {status !== 'playing' && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/75 p-5">
            <div className="w-full max-w-xs rounded-2xl border border-yellow-500/40 bg-[#101827] p-6 text-center">
              {status === 'won' ? (
                <Trophy className="mx-auto mb-3 text-yellow-400" size={42} />
              ) : (
                <RotateCcw className="mx-auto mb-3 text-red-400" size={42} />
              )}

              <h2 className="text-2xl font-black text-white">
                {status === 'won' ? 'LEVEL COMPLETE!' : 'TRY AGAIN'}
              </h2>

              <p className="my-3 text-sm text-gray-300">
                {status === 'won'
                  ? 'You destroyed all target cubes.'
                  : 'You ran out of shots.'}
              </p>

              <button
                onClick={restartLevel}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-yellow-500 to-amber-600 p-3 font-black text-black"
              >
                <RotateCcw size={18} />
                PLAY AGAIN
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-cyan-500/20 bg-[#0b1220] p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-bold tracking-wider text-gray-300">
            AUTOMATIC CANNONS
          </span>
          <span className="text-[10px] text-cyan-300">
            MATCHING COLORS
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {KING_CUBE_LEVEL_1.cannons.map((cannon) => (
            <div
              key={cannon.id}
              className="rounded-xl border border-white/10 bg-white/5 p-3 text-center"
            >
              <div
                className="mx-auto mb-2 h-7 w-7 rounded-lg border-2 border-white/40 shadow-lg"
                style={{
                  backgroundColor: cannon.color,
                  boxShadow: `0 0 14px ${cannon.color}`,
                }}
              />
              <div className="text-xs font-bold uppercase text-white">
                {cannon.color}
              </div>
              <div className="mt-1 text-[9px] text-green-400">
                AUTO
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderJourney = () => (
    <div className="flex-1 overflow-y-auto p-4">
      <div className="mb-5 text-center">
        <Crown className="mx-auto mb-2 text-yellow-400" size={38} />
        <h2 className="text-2xl font-black text-white">YOUR JOURNEY</h2>
        <p className="mt-1 text-sm text-gray-400">
          Complete all 25 levels
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-yellow-400"
            style={{
              width: `${(completedLevels.length / TOTAL_LEVELS) * 100}%`,
            }}
          />
        </div>
        <p className="mt-2 text-xs text-cyan-300">
          {completedLevels.length} / {TOTAL_LEVELS} completed
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {Array.from({ length: TOTAL_LEVELS }, (_, index) => {
          const level = index + 1;
          const isCompleted = completedLevels.includes(level);
          const isUnlocked = level === 1;

          return (
            <div
              key={level}
              className={`rounded-xl border p-4 text-center ${
                isCompleted
                  ? 'border-yellow-400/50 bg-yellow-500/10'
                  : isUnlocked
                    ? 'border-cyan-400/50 bg-cyan-500/10'
                    : 'border-white/10 bg-white/5 opacity-60'
              }`}
            >
              {isCompleted ? (
                <Trophy className="mx-auto mb-2 text-yellow-400" size={23} />
              ) : isUnlocked ? (
                <Play className="mx-auto mb-2 text-cyan-300" size={23} />
              ) : (
                <Lock className="mx-auto mb-2 text-gray-500" size={23} />
              )}

              <div className="text-sm font-black text-white">
                {String(level).padStart(2, '0')}
              </div>

              <div className="mt-1 text-[9px] text-gray-400">
                {isCompleted ? 'DONE' : isUnlocked ? 'PLAY' : 'LOCKED'}
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-5 text-center text-xs text-gray-500">
        More levels will unlock as the game develops.
      </p>
    </div>
  );

  const renderShop = () => (
    <div className="flex-1 overflow-y-auto p-5">
      <div className="mb-6 text-center">
        <ShoppingBag className="mx-auto mb-2 text-yellow-400" size={40} />
        <h2 className="text-2xl font-black text-white">KING SHOP</h2>
        <p className="mt-1 text-sm text-gray-400">
          Game rewards and boosters
        </p>
      </div>

      <div className="rounded-2xl border border-cyan-400/30 bg-cyan-500/10 p-5 text-center">
        <Sparkles className="mx-auto mb-3 text-cyan-300" size={34} />
        <h3 className="text-lg font-black text-white">
          REWARDED AD REWARDS
        </h3>
        <p className="mt-2 text-sm leading-6 text-gray-300">
          Watch an approved rewarded advertisement to earn game rewards.
        </p>
        <div className="mt-4 rounded-xl border border-white/10 bg-black/30 p-3">
          <p className="text-sm font-bold text-yellow-300">
            Rewarded ads integration coming soon
          </p>
          <p className="mt-1 text-xs text-gray-400">
            No real-money purchases are available.
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-red-400/20 bg-red-500/10 p-4 text-center">
          <Heart className="mx-auto mb-2 text-red-400" size={26} />
          <p className="font-bold text-white">Extra Hearts</p>
          <p className="mt-1 text-xs text-gray-400">Coming soon</p>
        </div>

        <div className="rounded-xl border border-yellow-400/20 bg-yellow-500/10 p-4 text-center">
          <Gem className="mx-auto mb-2 text-yellow-400" size={26} />
          <p className="font-bold text-white">Boosters</p>
          <p className="mt-1 text-xs text-gray-400">Coming soon</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[99999] flex flex-col overflow-hidden bg-[#050812] text-white">
      <header className="flex shrink-0 items-center justify-between border-b border-yellow-500/20 bg-[#0b1220] px-3 py-3">
        <button
          onClick={onClose}
          aria-label="Close KING CUBE"
          className="rounded-xl border border-white/10 bg-white/5 p-2"
        >
          <ArrowLeft size={21} />
        </button>

        <div className="text-center">
          <h1 className="text-xl font-black tracking-[0.15em] text-yellow-400">
            KING CUBE
          </h1>
          <p className="text-[9px] tracking-[0.25em] text-cyan-300">
            3D ROTATING CUBE SHOOTER
          </p>
        </div>

        <button
          onClick={() => setSoundEnabled((value) => !value)}
          aria-label="Toggle sound"
          className="rounded-xl border border-white/10 bg-white/5 p-2"
        >
          {soundEnabled ? (
            <Volume2 size={20} />
          ) : (
            <VolumeX size={20} />
          )}
        </button>
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        {activeTab === 'game' && renderGame()}
        {activeTab === 'journey' && renderJourney()}
        {activeTab === 'shop' && renderShop()}
      </main>

      <nav className="grid shrink-0 grid-cols-3 border-t border-yellow-500/20 bg-[#0b1220] p-2">
        <button
          onClick={() => setActiveTab('game')}
          className={`flex flex-col items-center gap-1 rounded-xl p-2 ${
            activeTab === 'game'
              ? 'bg-cyan-500/15 text-cyan-300'
              : 'text-gray-400'
          }`}
        >
          <Play size={21} />
          <span className="text-xs font-bold">GAME</span>
        </button>

        <button
          onClick={() => setActiveTab('journey')}
          className={`flex flex-col items-center gap-1 rounded-xl p-2 ${
            activeTab === 'journey'
              ? 'bg-yellow-500/15 text-yellow-300'
              : 'text-gray-400'
          }`}
        >
          <Trophy size={21} />
          <span className="text-xs font-bold">JOURNEY</span>
        </button>

        <button
          onClick={() => setActiveTab('shop')}
          className={`flex flex-col items-center gap-1 rounded-xl p-2 ${
            activeTab === 'shop'
              ? 'bg-yellow-500/15 text-yellow-300'
              : 'text-gray-400'
          }`}
        >
          <ShoppingBag size={21} />
          <span className="text-xs font-bold">SHOP</span>
        </button>
      </nav>
    </div>
  );
};

export default KingCubeGame;
