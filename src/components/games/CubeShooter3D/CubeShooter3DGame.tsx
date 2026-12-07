import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Flame,
  Gamepad2,
  Hammer,
  Heart,
  Infinity as InfinityIcon,
  Layers,
  Magnet,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Volume2,
  VolumeX,
  Wand2,
  Zap,
  AlertCircle,
  Trophy,
  Compass,
} from 'lucide-react';
import { CUBE_PALETTE, DEFAULT_CUBE_SHOOTER_CONFIG } from './config/cubeShooterConfig';
import { cubeShooterAudio } from './engine/CubeShooterAudio';
import {
  applyBoosterEffect,
  createLevelState,
  executeSalvoAttack,
  removeWeaponFromSlot,
  selectWeaponCube,
} from './engine/CubeShooterLogic';
import { CubeShooter3DScene } from './engine/CubeShooterScene';
import {
  CubeBoosterType,
  CubeShooterLevelState,
  CubeShooterServerState,
  LevelProgressRecord,
} from './types';
import {
  completeCubeShooterLevel,
  fetchCubeShooterState,
  getUnauthenticatedCubePreviewState,
  loadCubeShooterProgress,
  saveCubeShooterLevelCompletion,
  spendCubeShooterHeart,
  useCubeShooterBooster,
} from '../../../services/cubeShooterShopService';
import { CubeShooterBoostersView } from './components/CubeShooterBoostersView';
import { CubeShooterJourneyView } from './components/CubeShooterJourneyView';
import { CubeShooterLevelMap } from './components/CubeShooterLevelMap';
import { CubeShooterShopView, formatCountdownMMSS } from './components/CubeShooterShopView';

interface CubeShooter3DGameProps {
  onClose: () => void;
}

// Primary navigation has 3 distinct destinations: Game, Journey, Shop
type BottomTab = 'game' | 'journey' | 'shop';
type GameSubView = 'arena' | 'levels' | 'boosters';

export const CubeShooter3DGame: React.FC<CubeShooter3DGameProps> = ({ onClose }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<CubeShooter3DScene | null>(null);

  const [activeTab, setActiveTab] = useState<BottomTab>('game');
  const [gameSubView, setGameSubView] = useState<GameSubView>('arena');

  const [serverState, setServerState] = useState<CubeShooterServerState>(() =>
    getUnauthenticatedCubePreviewState()
  );
  const [liveCountdownSec, setLiveCountdownSec] = useState<number>(0);
  const [liveInfiniteSec, setLiveInfiniteSec] = useState<number>(0);

  const [progress, setProgress] = useState<LevelProgressRecord>(() =>
    loadCubeShooterProgress(null)
  );

  // Start on Level 0 Tutorial if tutorial hasn't been completed yet, otherwise highest unlocked level
  const [levelState, setLevelState] = useState<CubeShooterLevelState>(() => {
    const initialProgress = loadCubeShooterProgress(null);
    const startLvl = initialProgress.tutorialCompleted
      ? initialProgress.highestUnlockedLevel
      : 0;
    return createLevelState(startLvl, DEFAULT_CUBE_SHOOTER_CONFIG);
  });

  const [isMuted, setIsMuted] = useState<boolean>(() => cubeShooterAudio.getMuted());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<boolean>(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [busyBooster, setBusyBooster] = useState<CubeBoosterType | null>(null);
  const [isStartingLevel, setIsStartingLevel] = useState<boolean>(false);

  const refreshServerState = useCallback(async () => {
    try {
      const next = await fetchCubeShooterState();
      setServerState(next);
      setLiveCountdownSec(next.recoveryRemainingSeconds || 0);
      setLiveInfiniteSec(next.infiniteHeartsRemainingSeconds || 0);
      if (next.uid) {
        const userProgress = loadCubeShooterProgress(next.uid);
        setProgress(userProgress);
      }
    } catch (err: any) {
      console.warn('[CubeShooter3DGame] State refresh notice:', err?.message);
    }
  }, []);

  useEffect(() => {
    void refreshServerState();
  }, [refreshServerState]);

  // Live heart recovery countdown tick
  useEffect(() => {
    if (serverState.hearts >= serverState.maxHearts || liveCountdownSec <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setLiveCountdownSec((prev) => {
        if (prev <= 1) {
          void refreshServerState();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [serverState.hearts, serverState.maxHearts, liveCountdownSec, refreshServerState]);

  // Live infinite hearts countdown tick
  useEffect(() => {
    if (!serverState.infiniteHeartsActive || liveInfiniteSec <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setLiveInfiniteSec((prev) => {
        if (prev <= 1) {
          void refreshServerState();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [serverState.infiniteHeartsActive, liveInfiniteSec, refreshServerState]);

  // Mount & maintain Three.js 3D rotating cube target scene while Arena is active
  useEffect(() => {
    if (activeTab !== 'game' || gameSubView !== 'arena') {
      if (sceneRef.current) {
        sceneRef.current.dispose();
        sceneRef.current = null;
      }
      return;
    }

    const container = canvasContainerRef.current;
    if (!container) return;

    try {
      const scene = new CubeShooter3DScene(
        container,
        DEFAULT_CUBE_SHOOTER_CONFIG.rotationSpeedRadPerSec
      );
      scene.syncTargetCells(levelState.cells);
      sceneRef.current = scene;
      setWebglError(false);

      const handleResize = () => scene.handleResize();
      window.addEventListener('resize', handleResize);
      return () => {
        window.removeEventListener('resize', handleResize);
        scene.dispose();
        sceneRef.current = null;
      };
    } catch (err) {
      console.error('[CubeShooter3D] WebGL initialization failed:', err);
      setWebglError(true);
    }
  }, [activeTab, gameSubView]);

  // Sync 3D cubes whenever target cells change
  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.syncTargetCells(levelState.cells);
    }
  }, [levelState.cells]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = () => {
    if (!rootRef.current) return;
    try {
      if (!document.fullscreenElement) {
        rootRef.current.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    } catch {}
  };

  const handleToggleMute = () => {
    const muted = cubeShooterAudio.toggleMute();
    setIsMuted(muted);
  };

  const showToast = (msg: string) => {
    setActionFeedback(msg);
    setTimeout(() => {
      setActionFeedback((cur) => (cur === msg ? null : cur));
    }, 2800);
  };

  const syncCompletionWithServer = useCallback(
    async (completedLevel: number, score: number) => {
      if (!serverState.authenticated) return;
      try {
        const res = await completeCubeShooterLevel(completedLevel, score);
        setServerState((prev) => ({
          ...prev,
          highestCompletedLevel: Math.max(prev.highestCompletedLevel, res.highestCompletedLevel),
        }));
      } catch (err: any) {
        console.warn('[CubeShooter3DGame] Level completion sync notice:', err?.message);
      }
    },
    [serverState.authenticated]
  );

  const startOrSwitchLevel = async (targetLevel: number) => {
    if (isStartingLevel) return;

    // Level 0 Interactive Tutorial does NOT consume hearts
    if (targetLevel > 0 && serverState.authenticated) {
      setIsStartingLevel(true);
      try {
        const res = await spendCubeShooterHeart();
        setServerState((prev) => ({
          ...prev,
          hearts: res.hearts,
          maxHearts: res.maxHearts,
          recoveryRemainingSeconds: res.recoveryRemainingSeconds,
          nextHeartAt: res.nextHeartAt,
          infiniteHeartsActive: Boolean(res.infiniteHeartsActive),
          infiniteHeartsUntil: res.infiniteHeartsUntil ?? prev.infiniteHeartsUntil,
          infiniteHeartsRemainingSeconds: res.infiniteHeartsRemainingSeconds ?? 0,
        }));
        setLiveCountdownSec(res.recoveryRemainingSeconds || 0);
        if (typeof res.infiniteHeartsRemainingSeconds === 'number') {
          setLiveInfiniteSec(res.infiniteHeartsRemainingSeconds);
        }
      } catch (err: any) {
        setIsStartingLevel(false);
        showToast(err?.message || 'No hearts remaining! Watch a Rewarded Ad in Shop.');
        setActiveTab('shop');
        return;
      }
      setIsStartingLevel(false);
    }

    setLevelState(createLevelState(targetLevel, DEFAULT_CUBE_SHOOTER_CONFIG));
    setGameSubView('arena');
    setActiveTab('game');
  };

  const handleSelectWeapon = (weaponId: string) => {
    cubeShooterAudio.playSelect();
    setLevelState((prev) => selectWeaponCube(prev, weaponId));
  };

  const handleRemoveSlot = (slotIdx: number) => {
    cubeShooterAudio.playSelect();
    setLevelState((prev) => removeWeaponFromSlot(prev, slotIdx));
  };

  const handleFireSalvo = () => {
    const filled = levelState.attackSlots.filter(Boolean).length;
    if (filled < DEFAULT_CUBE_SHOOTER_CONFIG.maxAttackSlots) {
      showToast(`Select ${DEFAULT_CUBE_SHOOTER_CONFIG.maxAttackSlots - filled} more weapon cubes!`);
      return;
    }

    cubeShooterAudio.playSalvoFire();
    const next = executeSalvoAttack(levelState, DEFAULT_CUBE_SHOOTER_CONFIG);
    setLevelState(next);

    if (sceneRef.current && next.lastHits.length > 0) {
      sceneRef.current.launchSalvoProjectiles(next.lastHits);
    }

    const revealedNested = next.lastHits.some((h) => h.revealedInnerColor !== null);
    const anyDestroyed = next.lastHits.some((h) => h.layerDestroyed);
    if (anyDestroyed) {
      setTimeout(() => cubeShooterAudio.playCubeShatter(revealedNested), 160);
    }

    if (revealedNested) {
      showToast('Nested inner colored cubes revealed!');
    }

    if (next.status === 'won') {
      cubeShooterAudio.playWin();
      const stars = next.shotsRemaining >= 4 ? 3 : next.shotsRemaining >= 2 ? 2 : 1;
      const updated = saveCubeShooterLevelCompletion(
        next.level,
        next.score,
        stars,
        serverState.uid
      );
      setProgress(updated);
      void syncCompletionWithServer(next.level, next.score);
    }
  };

  const handleUseBooster = async (boosterType: CubeBoosterType) => {
    if (levelState.status !== 'playing' || busyBooster) return;

    if (!serverState.authenticated) {
      showToast('Sign in to use server-verified boosters. Earn them free in Shop!');
      setActiveTab('shop');
      return;
    }

    if (serverState.boosters[boosterType] <= 0) {
      showToast(`No ${boosterType.replace('_', ' ')} left! Watch an Ad in Shop.`);
      setActiveTab('shop');
      return;
    }

    setBusyBooster(boosterType);
    try {
      const serverRes = await useCubeShooterBooster(boosterType);
      setServerState((prev) => ({
        ...prev,
        boosters: serverRes.boosters,
      }));
      cubeShooterAudio.playBooster();

      const next = applyBoosterEffect(levelState, boosterType, DEFAULT_CUBE_SHOOTER_CONFIG);
      setLevelState(next);

      if (sceneRef.current && next.lastHits.length > 0) {
        sceneRef.current.launchSalvoProjectiles(next.lastHits);
      }

      if (next.status === 'won') {
        cubeShooterAudio.playWin();
        const updated = saveCubeShooterLevelCompletion(
          next.level,
          next.score,
          3,
          serverState.uid
        );
        setProgress(updated);
        void syncCompletionWithServer(next.level, next.score);
      }
    } catch (err: any) {
      showToast(err?.message || 'Booster activation failed.');
    } finally {
      setBusyBooster(null);
    }
  };

  const filledSlotsCount = levelState.attackSlots.filter(Boolean).length;
  const hpPercent = Math.max(
    0,
    Math.min(100, Math.round((levelState.totalHpRemaining / Math.max(1, levelState.totalMaxHp)) * 100))
  );
  const isInfiniteHeartsNow = serverState.infiniteHeartsActive && liveInfiniteSec > 0;

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-[99999] bg-[#04070f] text-white flex flex-col overflow-hidden select-none"
    >
      {/* TOP LUXURY BAR (Solid background over WebGL for mobile GPU speed) */}
      <header className="shrink-0 bg-[#070c18] border-b border-amber-500/25 px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-black/75 border border-zinc-800 hover:border-amber-400/60 flex items-center justify-center text-zinc-200 cursor-pointer active:scale-95 transition shrink-0"
            aria-label="Back to KING PLAY"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-black tracking-wide text-amber-300 truncate">
                {levelState.level === 0 ? 'TUTORIAL L0' : `LEVEL ${levelState.level}`}
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/30 text-cyan-300 font-bold shrink-0">
                {levelState.colorCount} Colors
              </span>
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              {levelState.targetName}
            </div>
          </div>
        </div>

        {/* Right Wallet Stats + Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className={`px-2 py-1 rounded-xl border flex items-center gap-1 text-[11px] font-bold cursor-pointer ${
              isInfiniteHeartsNow
                ? 'bg-cyan-950/60 border-cyan-400/50 text-cyan-200'
                : 'bg-rose-950/50 border-rose-500/40 text-white'
            }`}
            title="Hearts & Recovery Timer"
          >
            <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-500" />
            {isInfiniteHeartsNow ? (
              <>
                <InfinityIcon className="w-3.5 h-3.5 text-cyan-300" />
                <span className="text-[10px] font-mono text-cyan-300">
                  {formatCountdownMMSS(liveInfiniteSec)}
                </span>
              </>
            ) : (
              <>
                <span className="font-mono text-white">{serverState.hearts}</span>
                {serverState.hearts < serverState.maxHearts && liveCountdownSec > 0 && (
                  <span className="text-[9px] font-mono text-cyan-300 ml-0.5">
                    {formatCountdownMMSS(liveCountdownSec)}
                  </span>
                )}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className="px-2 py-1 rounded-xl bg-amber-950/50 border border-amber-500/40 flex items-center gap-1 text-[11px] font-bold cursor-pointer"
            title="Cube Shooter Ad-Coins"
          >
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-mono text-amber-300">{serverState.coins}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            className="w-8 h-8 rounded-xl bg-black/75 border border-zinc-800 flex items-center justify-center text-zinc-300 cursor-pointer"
            aria-label={isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="hidden sm:flex w-8 h-8 rounded-xl bg-black/75 border border-zinc-800 items-center justify-center text-zinc-300 cursor-pointer"
            aria-label="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* TOAST FEEDBACK */}
      {actionFeedback && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[100001] px-3.5 py-1.5 rounded-full bg-[#060b16] border border-cyan-400/60 text-cyan-200 text-xs font-bold shadow-[0_0_20px_rgba(0,240,255,0.35)] pointer-events-none whitespace-nowrap">
          {actionFeedback}
        </div>
      )}

      {/* MAIN CONTENT ROUTER: SEPARATE GAME | JOURNEY | SHOP */}
      {activeTab === 'shop' ? (
        <CubeShooterShopView
          serverState={serverState}
          liveCountdownSec={liveCountdownSec}
          onRefreshState={refreshServerState}
        />
      ) : activeTab === 'journey' ? (
        <CubeShooterJourneyView
          serverState={serverState}
          progress={progress}
          liveCountdownSec={liveCountdownSec}
          liveInfiniteSec={liveInfiniteSec}
          onPlayLevel={(lvl) => void startOrSwitchLevel(lvl)}
          onRefreshState={refreshServerState}
        />
      ) : gameSubView === 'levels' ? (
        <CubeShooterLevelMap
          progress={progress}
          currentSelectedLevel={levelState.level}
          onSelectLevel={(lvl) => void startOrSwitchLevel(lvl)}
        />
      ) : gameSubView === 'boosters' ? (
        <CubeShooterBoostersView
          serverState={serverState}
          onGoToStore={() => setActiveTab('shop')}
          onGoToGame={() => setGameSubView('arena')}
        />
      ) : (
        /* ACTIVE 3D GAMEPLAY ARENA */
        <div className="flex-1 flex flex-col min-h-0 relative pb-[58px]">
          {/* Sub-Bar: Target HP Progress + Shots + Levels/Boosters Quick Switches */}
          <div className="shrink-0 px-3 py-1.5 bg-[#060a15] border-b border-zinc-900 flex items-center justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[10px] font-bold mb-0.5">
                <span className="text-slate-300 flex items-center gap-1">
                  <Layers className="w-3 h-3 text-cyan-400" />
                  HP: {levelState.totalHpRemaining}/{levelState.totalMaxHp}
                </span>
                <span className="text-amber-300 font-mono">Score: {levelState.score}</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-amber-400 to-amber-500 transition-all duration-300"
                  style={{ width: `${hpPercent}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[10px] font-mono font-bold text-emerald-300">
                Shots: {levelState.shotsRemaining}
              </div>
              <button
                type="button"
                onClick={() => setGameSubView('levels')}
                className="px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                title="Level Select"
              >
                <MapIcon className="w-3 h-3" />
                <span>Levels</span>
              </button>
              <button
                type="button"
                onClick={() => setGameSubView('boosters')}
                className="px-2 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                title="Booster Guide"
              >
                <Sparkles className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* 3D TARGET STAGE */}
          <div className="relative flex-1 min-h-[190px] w-full overflow-hidden bg-[#050811]">
            {webglError ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                <AlertCircle className="w-8 h-8 text-amber-400 mb-2" />
                <p className="text-xs font-bold text-white">3D WebGL Renderer Unavailable</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Please enable hardware acceleration in your browser.
                </p>
              </div>
            ) : (
              <div ref={canvasContainerRef} className="w-full h-full" />
            )}

            {/* Interactive Level 0 Tutorial Callout Overlay (solid backdrop for smooth WebGL fps) */}
            {levelState.level === 0 && levelState.status === 'playing' && (
              <div className="absolute top-2 left-2 right-2 pointer-events-none flex justify-center">
                <div className="max-w-md w-full rounded-xl bg-[#070d1c]/95 border border-cyan-400/60 px-3 py-2 shadow-[0_0_20px_rgba(0,240,255,0.2)]">
                  <div className="text-[10px] font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    <span>Interactive Tutorial (Level 0)</span>
                  </div>
                  <p className="text-[11px] text-slate-200 mt-0.5 leading-snug">
                    {filledSlotsCount < 5
                      ? `Step 1: Tap ${5 - filledSlotsCount} numbered weapon cubes below to load all 5 attack slots.`
                      : 'Step 2: All 5 slots loaded! Tap FIRE 5/5 to launch 5 cubes together & break outer cubes!'}
                  </p>
                </div>
              </div>
            )}

            {/* Level Palette Indicator Strip */}
            <div className="absolute bottom-2 left-2 right-2 pointer-events-none flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-[#070d1c]/95 border border-zinc-800 px-2 py-1 rounded-full overflow-x-auto max-w-[75%]">
                {levelState.paletteUsed.slice(0, 9).map((c) => (
                  <span
                    key={c}
                    className="w-2.5 h-2.5 rounded-sm shrink-0 border border-white/25"
                    style={{ backgroundColor: CUBE_PALETTE[c]?.css || '#ffd700' }}
                    title={CUBE_PALETTE[c]?.name}
                  />
                ))}
                {levelState.paletteUsed.length > 9 && (
                  <span className="text-[9px] text-slate-300 font-mono pl-0.5">
                    +{levelState.paletteUsed.length - 9}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => void startOrSwitchLevel(levelState.level)}
                className="pointer-events-auto px-2 py-1 rounded-full bg-[#070d1c]/95 border border-zinc-700 text-[10px] text-slate-200 flex items-center gap-1 cursor-pointer"
                title="Restart Level"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* BOTTOM CONTROL CONSOLE: Boosters + 5 Attack Slots + Numbered Weapon Cubes */}
          <div className="shrink-0 bg-[#070b17] border-t border-amber-500/25 px-2.5 pt-2 pb-2 space-y-2">
            {/* Boosters Quick Strip */}
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { type: 'magnet' as const, label: 'Magnet', icon: <Magnet className="w-3.5 h-3.5 text-cyan-400" /> },
                { type: 'magic_wand' as const, label: 'Wand', icon: <Wand2 className="w-3.5 h-3.5 text-purple-400" /> },
                { type: 'hammer' as const, label: 'Hammer', icon: <Hammer className="w-3.5 h-3.5 text-orange-400" /> },
                { type: 'cannon' as const, label: 'Cannon', icon: <Flame className="w-3.5 h-3.5 text-emerald-400" /> },
              ].map((b) => (
                <button
                  key={b.type}
                  type="button"
                  disabled={busyBooster === b.type}
                  onClick={() => void handleUseBooster(b.type)}
                  className="py-1 px-1.5 rounded-xl bg-[#0c1324] border border-zinc-800 hover:border-cyan-400/50 flex items-center justify-center gap-1 text-[10px] font-bold cursor-pointer active:scale-95 transition"
                >
                  {b.icon}
                  <span className="truncate">{b.label}</span>
                  <span className="text-[9px] font-mono text-amber-300">
                    ({serverState.boosters[b.type]})
                  </span>
                </button>
              ))}
            </div>

            {/* 5 Attack Slots + FIRE SALVO Button */}
            <div className="flex items-center gap-1.5">
              <div className="grid grid-cols-5 gap-1.5 flex-1">
                {levelState.attackSlots.map((slot, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleRemoveSlot(idx)}
                    className={`h-11 rounded-xl border flex flex-col items-center justify-center transition cursor-pointer active:scale-95 ${
                      slot
                        ? 'border-white/50 shadow-inner'
                        : 'bg-[#0b1120] border-dashed border-zinc-700 text-zinc-600'
                    }`}
                    style={
                      slot
                        ? {
                            background: `linear-gradient(135deg, ${CUBE_PALETTE[slot.color]?.css}33, #0a1020)`,
                            borderColor: CUBE_PALETTE[slot.color]?.css,
                          }
                        : undefined
                    }
                    title={slot ? 'Tap to remove from slot' : `Slot ${idx + 1}`}
                  >
                    {slot ? (
                      <>
                        <span
                          className="w-3 h-3 rounded-sm mb-0.5 border border-white/40"
                          style={{ backgroundColor: CUBE_PALETTE[slot.color]?.css }}
                        />
                        <span className="text-xs font-black text-white leading-none font-mono">
                          {slot.power}
                        </span>
                      </>
                    ) : (
                      <span className="text-[9px] font-mono">S{idx + 1}</span>
                    )}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleFireSalvo}
                disabled={filledSlotsCount < 5 || levelState.status !== 'playing'}
                className={`h-11 px-3 rounded-xl font-black text-[11px] uppercase tracking-wider flex flex-col items-center justify-center shrink-0 transition cursor-pointer active:scale-95 ${
                  filledSlotsCount === 5 && levelState.status === 'playing'
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-[0_0_20px_rgba(255,215,0,0.45)]'
                    : 'bg-zinc-900 text-zinc-500 border border-zinc-800'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>FIRE {filledSlotsCount}/5</span>
              </button>
            </div>

            {/* Numbered Weapon Cubes Rack */}
            <div className="grid grid-cols-5 gap-1.5">
              {levelState.weaponRack.map((wpn) => {
                const col = CUBE_PALETTE[wpn.color] || CUBE_PALETTE.gold;
                return (
                  <button
                    key={wpn.id}
                    type="button"
                    disabled={filledSlotsCount >= 5 || levelState.status !== 'playing'}
                    onClick={() => handleSelectWeapon(wpn.id)}
                    className="h-10 rounded-xl border border-white/20 flex items-center justify-center gap-1.5 font-black text-xs cursor-pointer active:scale-95 transition disabled:opacity-45"
                    style={{
                      background: `linear-gradient(145deg, ${col.css}30, #0c1426)`,
                      borderColor: `${col.css}88`,
                      boxShadow: `0 0 10px ${col.css}22`,
                    }}
                  >
                    <span
                      className="w-3 h-3 rounded-sm border border-white/40 shrink-0"
                      style={{ backgroundColor: col.css }}
                    />
                    <span className="font-mono text-white">{wpn.power}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* LEVEL COMPLETE / GAME OVER MODAL OVERLAY (Solid dark overlay over WebGL) */}
          {levelState.status !== 'playing' && (
            <div className="absolute inset-0 z-30 bg-black/88 flex items-center justify-center p-4">
              <div className="max-w-sm w-full rounded-3xl bg-[#0a1222] border-2 border-amber-400/60 p-5 text-center shadow-[0_0_40px_rgba(255,215,0,0.25)]">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center mb-3">
                  {levelState.status === 'won' ? (
                    <Trophy className="w-7 h-7 text-amber-400" />
                  ) : (
                    <AlertCircle className="w-7 h-7 text-rose-400" />
                  )}
                </div>

                <h3 className="text-lg font-black text-white">
                  {levelState.status === 'won'
                    ? levelState.level === 0
                      ? 'Tutorial Complete!'
                      : `Level ${levelState.level} Cleared!`
                    : 'Out of Shots!'}
                </h3>

                <p className="text-xs text-slate-300 mt-1">
                  {levelState.status === 'won'
                    ? `Target "${levelState.targetName}" shattered! Final Score: ${levelState.score}`
                    : `Remaining Target HP: ${levelState.totalHpRemaining}. Try higher weapon combos or Boosters from the Shop!`}
                </p>

                <div className="mt-4 flex flex-col gap-2">
                  {levelState.status === 'won' ? (
                    <button
                      type="button"
                      onClick={() => void startOrSwitchLevel(levelState.level + 1)}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer active:scale-95 transition"
                    >
                      Play Level {levelState.level + 1} →
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void startOrSwitchLevel(levelState.level)}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-slate-950 font-black text-xs uppercase tracking-wider cursor-pointer active:scale-95 transition"
                    >
                      Retry Level {levelState.level}
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('journey')}
                      className="py-2 rounded-xl bg-purple-950/70 border border-purple-500/50 text-xs font-bold text-purple-200 cursor-pointer"
                    >
                      Journey Map
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('shop')}
                      className="py-2 rounded-xl bg-amber-500/15 border border-amber-400/40 text-xs font-bold text-amber-300 cursor-pointer"
                    >
                      Open Shop
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SEPARATE BOTTOM NAVIGATION DESTINATIONS: Game | Journey | Shop */}
      <nav className="fixed bottom-0 left-0 right-0 h-[58px] bg-[#060a15] border-t border-amber-500/25 grid grid-cols-3 z-40">
        <button
          type="button"
          onClick={() => {
            setGameSubView('arena');
            setActiveTab('game');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer transition ${
            activeTab === 'game' ? 'text-cyan-300 bg-cyan-500/10' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Gamepad2 className="w-4 h-4" />
          <span className="text-[10px] font-black tracking-wide">Game</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('journey')}
          className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer transition ${
            activeTab === 'journey' ? 'text-purple-300 bg-purple-500/15' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span className="text-[10px] font-black tracking-wide">Journey</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('shop')}
          className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer transition ${
            activeTab === 'shop' ? 'text-amber-300 bg-amber-500/10' : 'text-slate-400 hover:text-white'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span className="text-[10px] font-black tracking-wide">Shop</span>
        </button>
      </nav>
    </div>
  );
};

export default CubeShooter3DGame;
