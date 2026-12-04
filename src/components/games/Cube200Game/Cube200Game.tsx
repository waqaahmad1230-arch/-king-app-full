import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Crown,
  Gamepad2,
  Hammer,
  Heart,
  Infinity as InfinityIcon,
  Magnet,
  Map as MapIcon,
  RotateCcw,
  ShoppingBag,
  Shuffle,
  Volume2,
  VolumeX,
  Wand2,
  AlertCircle,
  Trophy,
} from 'lucide-react';
import { CUBE200_PALETTE, CUBE200_TARGET_BASE_Y } from './config/cube200Config';
import { cube200Audio } from './engine/Cube200Audio';
import {
  applyCube200Booster,
  createCube200LevelState,
  selectShooterIntoSlot,
  stepCube200Simulation,
} from './engine/Cube200ShooterLogic';
import { Cube200Scene } from './engine/Cube200Scene';
import {
  Cube200BoosterType,
  Cube200ProgressRecord,
  Cube200ServerState,
  Cube200SimulationState,
} from './types';
import {
  completeCube200Level,
  fetchCube200State,
  getUnauthenticatedCube200PreviewState,
  loadCube200Progress,
  saveCube200LevelCompletion,
  spendCube200Heart,
  useCube200Booster,
} from '../../../services/cube200Service';
import { Cube200LevelMap } from './components/Cube200LevelMap';
import { Cube200ShopView, formatCube200Timer } from './components/Cube200ShopView';

interface Cube200GameProps {
  onClose: () => void;
}

type Cube200Tab = 'game' | 'levels' | 'shop';

export const Cube200Game: React.FC<Cube200GameProps> = ({ onClose }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<Cube200Scene | null>(null);
  const simRef = useRef<Cube200SimulationState | null>(null);
  const completedSentRef = useRef<Set<string>>(new Set());

  // Finger-controlled target rotation & vertical position state
  const targetYawRef = useRef<number>(0);
  const targetOffsetYRef = useRef<number>(CUBE200_TARGET_BASE_Y);
  const isDraggingRef = useRef<boolean>(false);
  const dragStartXRef = useRef<number>(0);
  const dragStartYRef = useRef<number>(0);

  const [activeTab, setActiveTab] = useState<Cube200Tab>('levels');
  const [serverState, setServerState] = useState<Cube200ServerState>(() =>
    getUnauthenticatedCube200PreviewState()
  );
  const [liveCountdownSec, setLiveCountdownSec] = useState<number>(0);
  const [liveInfiniteSec, setLiveInfiniteSec] = useState<number>(0);

  const [progress, setProgress] = useState<Cube200ProgressRecord>(() =>
    loadCube200Progress(null)
  );

  const [simState, setSimState] = useState<Cube200SimulationState>(() => {
    const initial = loadCube200Progress(null);
    return createCube200LevelState(initial.highestUnlockedLevel);
  });

  const [isMuted, setIsMuted] = useState<boolean>(() => cube200Audio.getMuted());
  const [webglError, setWebglError] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyBooster, setBusyBooster] = useState<Cube200BoosterType | null>(null);
  const [isLaunchingLevel, setIsLaunchingLevel] = useState<boolean>(false);

  simRef.current = simState;

  const refreshServerState = useCallback(async () => {
    try {
      const next = await fetchCube200State();
      setServerState(next);
      setLiveCountdownSec(next.recoveryRemainingSeconds || 0);
      setLiveInfiniteSec(next.infiniteHeartsRemainingSeconds || 0);
      if (next.uid) {
        const local = loadCube200Progress(next.uid);
        const mergedHighestCompleted = Math.max(
          local.highestCompletedLevel,
          next.highestCompletedLevel || 0
        );
        const merged: Cube200ProgressRecord = {
          ...local,
          highestCompletedLevel: mergedHighestCompleted,
          highestUnlockedLevel: Math.min(200, Math.max(local.highestUnlockedLevel, mergedHighestCompleted + 1)),
          completedLevels: Array.from(
            new Set([...local.completedLevels, ...(next.completedLevels || [])])
          ).sort((a, b) => a - b),
          totalScore: Math.max(local.totalScore, next.totalScore || 0),
        };
        setProgress(merged);
      }
    } catch (err: any) {
      console.warn('[Cube200Game] State refresh warning:', err?.message);
    }
  }, []);

  useEffect(() => {
    void refreshServerState();
  }, [refreshServerState]);

  // Heart recovery countdown tick
  useEffect(() => {
    if (serverState.hearts >= serverState.maxHearts || liveCountdownSec <= 0) return;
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

  // Infinite hearts countdown tick
  useEffect(() => {
    if (!serverState.infiniteHeartsActive || liveInfiniteSec <= 0) return;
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

  // Escape key handler
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  // Initialize isolated Three.js WebGL scene while on the Game tab
  useEffect(() => {
    if (activeTab !== 'game' || !canvasHostRef.current) {
      if (sceneRef.current) {
        sceneRef.current.dispose();
        sceneRef.current = null;
      }
      return;
    }

    try {
      const scene = new Cube200Scene(canvasHostRef.current, () => {
        setFeedback('Graphics context paused by browser — restoring view...');
      });
      sceneRef.current = scene;
      setWebglError(false);

      if (simRef.current) {
        scene.syncState(
          simRef.current.voxels,
          simRef.current.slots,
          targetYawRef.current,
          simRef.current.targetOffsetX,
          targetOffsetYRef.current,
          simRef.current.level
        );
      }

      return () => {
        scene.dispose();
        sceneRef.current = null;
      };
    } catch (err) {
      console.error('[Cube200Game] Three.js init failure:', err);
      setWebglError(true);
    }
  }, [activeTab]);

  const syncSceneTarget = () => {
    if (simRef.current) {
      simRef.current = {
        ...simRef.current,
        targetYawRad: targetYawRef.current,
        targetOffsetY: targetOffsetYRef.current,
      };
    }
    if (sceneRef.current && simRef.current) {
      sceneRef.current.syncState(
        simRef.current.voxels,
        simRef.current.slots,
        targetYawRef.current,
        simRef.current.targetOffsetX,
        targetOffsetYRef.current,
        simRef.current.level
      );
    }
  };

  // Pointer / Touch Drag handlers for Finger-controlled target rotation & vertical movement
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = true;
    dragStartXRef.current = e.clientX;
    dragStartYRef.current = e.clientY;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartXRef.current;
    const dy = e.clientY - dragStartYRef.current;
    dragStartXRef.current = e.clientX;
    dragStartYRef.current = e.clientY;

    // Drag left/right rotates target horizontally; drag up/down moves target vertically within safe bounds [-0.25, +1.15]
    targetYawRef.current += dx * 0.008;
    targetOffsetYRef.current = Math.max(-0.25, Math.min(1.15, targetOffsetYRef.current - dy * 0.0035));

    syncSceneTarget();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    } catch {}
  };

  // Fixed-cadence 60fps simulation tick driving WebGL rotation, independent lane scanning, and firing
  useEffect(() => {
    if (activeTab !== 'game') return;

    let lastTime = performance.now();
    let lastUiSyncTime = lastTime;
    let rafId = 0;

    const tick = (now: number) => {
      const dtMs = Math.max(0, Math.min(80, now - lastTime));
      lastTime = now;

      const cur = simRef.current;
      if (cur && cur.phase === 'playing') {
        const syncedCur =
          cur.targetYawRad !== targetYawRef.current || cur.targetOffsetY !== targetOffsetYRef.current
            ? { ...cur, targetYawRad: targetYawRef.current, targetOffsetY: targetOffsetYRef.current }
            : cur;
        const { state: next, newShots } = stepCube200Simulation(syncedCur, dtMs, {
          pauseAutoTransform: isDraggingRef.current,
        });
        targetYawRef.current = next.targetYawRad;
        targetOffsetYRef.current = next.targetOffsetY;
        simRef.current = next;

        const statusChanged = next.slots.some(
          (s, idx) =>
            s?.status !== cur.slots[idx]?.status || s?.ammo !== cur.slots[idx]?.ammo
        );

        if (
          newShots.length > 0 ||
          statusChanged ||
          next.phase !== cur.phase ||
          now - lastUiSyncTime >= 120
        ) {
          lastUiSyncTime = now;
          setSimState(next);
        }

        if (sceneRef.current) {
          sceneRef.current.syncState(
            next.voxels,
            next.slots,
            next.targetYawRad,
            next.targetOffsetX,
            next.targetOffsetY,
            next.level
          );
          if (newShots.length > 0) {
            sceneRef.current.triggerShots(newShots);
          }
        }

        if (newShots.length > 0) {
          cube200Audio.playShot(newShots[0].color);
          for (const s of newShots) {
            if (s.layerRemoved) {
              cube200Audio.playCubeBreak(s.color, s.cellDestroyed);
            }
          }
        }
        if (next.phase === 'won') {
          cube200Audio.playVictory();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeTab]);

  // Record level completion & sync with server
  useEffect(() => {
    if (simState.phase !== 'won') return;
    const runKey = `${simState.level}_${simState.shotsFiredTotal}`;
    if (completedSentRef.current.has(runKey)) return;
    completedSentRef.current.add(runKey);

    const updatedLocal = saveCube200LevelCompletion(
      simState.level,
      simState.score,
      3,
      serverState.uid
    );
    setProgress(updatedLocal);

    if (serverState.authenticated) {
      void completeCube200Level(simState.level, simState.score)
        .then(() => refreshServerState())
        .catch((err) => {
          console.warn('[Cube200Game] Level completion server sync notice:', err?.message);
        });
    }
  }, [simState.phase, simState.level, simState.shotsFiredTotal, simState.score, serverState.uid, serverState.authenticated, refreshServerState]);

  const handleSelectShooter = (inventoryIndex: number) => {
    const cur = simRef.current;
    if (!cur) return;
    const res = selectShooterIntoSlot(cur, inventoryIndex);
    if (res.placedSlotIndex === null) {
      setFeedback(res.reason || 'Slots are full.');
      return;
    }
    cube200Audio.playSelect();
    simRef.current = res.state;
    setSimState(res.state);
    if (sceneRef.current) {
      sceneRef.current.syncState(
        res.state.voxels,
        res.state.slots,
        targetYawRef.current,
        res.state.targetOffsetX,
        targetOffsetYRef.current,
        res.state.level
      );
    }
  };

  const handleLaunchLevel = async (targetLevel: number, chargeHeart: boolean) => {
    if (isLaunchingLevel) return;
    setFeedback(null);

    if (chargeHeart && serverState.authenticated && !serverState.infiniteHeartsActive) {
      if (serverState.hearts <= 0) {
        setFeedback('No hearts left! Watch a Rewarded Ad in the Shop to refill.');
        setActiveTab('shop');
        return;
      }
      setIsLaunchingLevel(true);
      try {
        await spendCube200Heart();
        await refreshServerState();
      } catch (err: any) {
        setFeedback(err?.message || 'Need at least 1 heart to play.');
        setIsLaunchingLevel(false);
        return;
      }
      setIsLaunchingLevel(false);
    }

    targetYawRef.current = 0;
    targetOffsetYRef.current = CUBE200_TARGET_BASE_Y;
    const nextLevelState = createCube200LevelState(targetLevel);
    simRef.current = nextLevelState;
    setSimState(nextLevelState);
    setActiveTab('game');
    if (sceneRef.current) {
      sceneRef.current.syncState(
        nextLevelState.voxels,
        nextLevelState.slots,
        0,
        nextLevelState.targetOffsetX,
        CUBE200_TARGET_BASE_Y,
        nextLevelState.level
      );
    }
  };

  const handleUseBooster = async (boosterType: Cube200BoosterType) => {
    if (busyBooster) return;
    if (!serverState.authenticated) {
      setFeedback('Sign in & earn Boosters in the Rewarded-Ad Shop.');
      setActiveTab('shop');
      return;
    }
    if ((serverState.boosters[boosterType] || 0) <= 0) {
      setFeedback(`Out of ${boosterType} boosters! Watch a Rewarded Ad in the Shop.`);
      setActiveTab('shop');
      return;
    }

    setBusyBooster(boosterType);
    try {
      await useCube200Booster(boosterType);
      await refreshServerState();
      const cur = simRef.current;
      if (cur) {
        const applied = applyCube200Booster(cur, boosterType);
        simRef.current = applied.state;
        setSimState(applied.state);
        setFeedback(applied.summary);
        cube200Audio.playPop();
      }
    } catch (err: any) {
      setFeedback(err?.message || 'Unable to trigger booster.');
    } finally {
      setBusyBooster(null);
    }
  };

  const progressPct =
    simState.totalInitialLayers > 0
      ? Math.round(
          ((simState.totalInitialLayers - simState.remainingLayers) /
            simState.totalInitialLayers) *
            100
        )
      : 100;

  const visibleTray = simState.inventoryDeck.slice(0, simState.visibleTraySize);
  const reserveCount = Math.max(0, simState.inventoryDeck.length - visibleTray.length);

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 w-full h-full bg-[#050811] text-white z-[9999] flex flex-col select-none overflow-hidden font-sans"
    >
      {/* Top Luxury HUD */}
      <header className="shrink-0 px-3 py-2 bg-[#080d1a] border-b border-amber-400/20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (activeTab === 'game') {
                setActiveTab('levels');
              } else {
                onClose();
              }
            }}
            className="w-8 h-8 rounded-xl bg-slate-900 border border-slate-700 hover:border-amber-400 flex items-center justify-center text-slate-200 cursor-pointer shrink-0 active:scale-95 transition"
            title={activeTab === 'game' ? 'Return to Level Map' : 'Exit 200 Level Cube Game'}
          >
            <ArrowLeft className="w-4 h-4 text-amber-400" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 shrink-0">
                L{simState.level}
              </span>
              {simState.metadata.isBoss && (
                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-rose-500 text-white shrink-0 flex items-center gap-0.5">
                  <Crown className="w-2.5 h-2.5" />
                  BOSS
                </span>
              )}
              <h1 className="text-xs sm:text-sm font-black text-white truncate">
                {simState.metadata.title}
              </h1>
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-[10px] text-cyan-300 font-mono">
              <span>
                Cubes: {simState.totalInitialLayers - simState.remainingLayers}/{simState.totalInitialLayers} ({progressPct}%)
              </span>
              <span>•</span>
              <span className="text-amber-300">Score {simState.score}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Hearts Counter */}
          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className="px-2 py-1 rounded-xl bg-slate-900 border border-rose-500/40 flex items-center gap-1 text-[11px] font-black text-rose-300 cursor-pointer"
          >
            {serverState.infiniteHeartsActive ? (
              <>
                <InfinityIcon className="w-3.5 h-3.5 text-cyan-300" />
                <span className="font-mono text-cyan-200">{formatCube200Timer(liveInfiniteSec)}</span>
              </>
            ) : (
              <>
                <Heart className="w-3.5 h-3.5 fill-rose-400 text-rose-400" />
                <span>{serverState.hearts}</span>
              </>
            )}
          </button>

          {/* Coins Counter */}
          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className="px-2 py-1 rounded-xl bg-slate-900 border border-amber-400/40 flex items-center gap-1 text-[11px] font-mono font-black text-amber-300 cursor-pointer"
          >
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span>{serverState.coins}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsMuted(cube200Audio.toggleMute())}
            className="w-8 h-8 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-300" />}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      {activeTab === 'game' && (
        <div className="flex-1 flex flex-col min-h-0 relative">
          {/* Status / Tutorial Sub-Banner */}
          <div className="shrink-0 px-3 py-1.5 bg-[#091122] border-b border-cyan-500/20 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-cyan-200 font-semibold truncate">
              {feedback || simState.statusBanner}
            </span>
            <button
              type="button"
              onClick={() => void handleLaunchLevel(simState.level, true)}
              className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-[10px] flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restart</span>
            </button>
          </div>

          {/* 3D WebGL Arena Stage with Drag-to-Rotate / Move controls */}
          <div
            className="flex-1 relative min-h-[210px] bg-[#050811] touch-none cursor-grab active:cursor-grabbing"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            <div ref={canvasHostRef} className="absolute inset-0 w-full h-full pointer-events-none" />

            {webglError && (
              <div className="absolute inset-0 bg-[#070b15] flex flex-col items-center justify-center p-6 text-center">
                <AlertCircle className="w-10 h-10 text-amber-400 mb-2" />
                <p className="text-sm font-bold text-white">3D WebGL Renderer Unavailable</p>
                <p className="text-xs text-slate-400 mt-1 max-w-xs">
                  Please enable hardware acceleration or restart your browser to play the 3D scene.
                </p>
              </div>
            )}

            {/* Win Overlay */}
            {simState.phase === 'won' && (
              <div className="absolute inset-0 bg-[#050811]/92 flex items-center justify-center p-4 z-20 pointer-events-auto">
                <div className="w-full max-w-sm rounded-3xl border-2 border-amber-400/70 bg-[#0c1424] p-5 text-center space-y-3 shadow-2xl">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400/20 border border-amber-300/50 flex items-center justify-center">
                    <Trophy className="w-8 h-8 text-amber-300" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-emerald-300">
                      Stage Cleared!
                    </span>
                    <h2 className="text-xl font-black text-white mt-0.5">
                      {simState.metadata.title}
                    </h2>
                    <p className="text-xs text-slate-300 mt-1 font-mono">
                      Final Score: {simState.score} • Shots Fired: {simState.shotsFiredTotal}
                    </p>
                  </div>
                  <div className="flex gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => void handleLaunchLevel(simState.level, true)}
                      className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                    >
                      Replay
                    </button>
                    {simState.level < 200 ? (
                      <button
                        type="button"
                        onClick={() => void handleLaunchLevel(simState.level + 1, false)}
                        className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-xs uppercase cursor-pointer"
                      >
                        Next Stage L{simState.level + 1} →
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveTab('levels')}
                        className="flex-1 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-black text-xs uppercase cursor-pointer"
                      >
                        Pakistan Map
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Lost / Out-of-Shooters Overlay */}
            {simState.phase === 'lost' && (
              <div className="absolute inset-0 bg-[#050811]/92 flex items-center justify-center p-4 z-20 pointer-events-auto">
                <div className="w-full max-w-sm rounded-3xl border-2 border-rose-500/60 bg-[#120b14] p-5 text-center space-y-3 shadow-2xl">
                  <AlertCircle className="w-10 h-10 text-rose-400 mx-auto" />
                  <h2 className="text-lg font-black text-white">Stage Blocked</h2>
                  <p className="text-xs text-slate-300">{simState.statusBanner}</p>
                  <div className="flex gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('shop')}
                      className="flex-1 py-2.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 font-bold text-xs cursor-pointer"
                    >
                      Ad Shop Boosters
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleLaunchLevel(simState.level, true)}
                      className="flex-1 py-2.5 rounded-xl bg-rose-500 text-white font-black text-xs uppercase cursor-pointer"
                    >
                      Retry Stage
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Level-wise Active Shooter Slots */}
          <div className="shrink-0 px-2.5 pt-1.5 pb-1.5 bg-[#080d1a] border-t border-slate-800">
            <div
              className={`mx-auto w-full grid gap-1.5 ${
                simState.level === 1
                  ? 'grid-cols-1 max-w-[116px]'
                  : simState.level === 2
                  ? 'grid-cols-2 max-w-[236px]'
                  : simState.level === 3
                  ? 'grid-cols-3 max-w-[356px]'
                  : simState.level === 4
                  ? 'grid-cols-4 max-w-[460px]'
                  : 'grid-cols-5 max-w-lg'
              }`}
            >
              {simState.slots.slice(0, Math.min(5, simState.level)).map((slot, idx) => {
                if (!slot) {
                  return (
                    <div
                      key={idx}
                      className="h-14 rounded-xl border border-dashed border-slate-700/80 bg-[#0b1220] flex flex-col items-center justify-center text-[10px] text-slate-500 font-bold overflow-hidden"
                    >
                      <span>Slot {idx + 1}</span>
                      <span className="text-[8px] text-slate-600">Empty</span>
                    </div>
                  );
                }

                const cDef = CUBE200_PALETTE[slot.color];
                const statusShort =
                  slot.status === 'firing'
                    ? 'FIRE'
                    : slot.status === 'blocked'
                    ? 'BLK'
                    : 'AIM';

                return (
                  <div
                    key={idx}
                    className="h-14 rounded-xl border border-slate-800/90 bg-[#0a101d] flex items-center justify-center p-1 overflow-hidden"
                  >
                    {/* Compact mini-cannon badge centered cleanly inside its slot */}
                    <div
                      key={slot.id}
                      className={`w-[68%] h-[76%] min-w-[44px] max-w-[60px] rounded-xl border px-1 py-0.5 flex flex-col items-center justify-center gap-0.5 bg-gradient-to-b from-slate-900 to-slate-950 overflow-hidden transition-transform ${
                        slot.status === 'firing'
                          ? 'border-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.35)]'
                          : slot.status === 'blocked'
                          ? 'border-rose-500/80'
                          : 'border-amber-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1 w-full">
                        <span className="relative inline-flex flex-col items-center shrink-0">
                          <span className="w-1 h-0.5 rounded-t-sm bg-slate-300" />
                          <span
                            className="w-2.5 h-1.5 rounded-full border border-white/50 shadow-sm"
                            style={{ backgroundColor: cDef.hex }}
                          />
                        </span>
                        <span className="text-[10px] leading-none font-mono font-black text-white">
                          {slot.ammo}
                        </span>
                      </div>
                      <span
                        className={`text-[7px] leading-none font-black uppercase tracking-wider px-1 py-0.5 rounded ${
                          slot.status === 'firing'
                            ? 'bg-cyan-500/20 text-cyan-300'
                            : slot.status === 'blocked'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {statusShort}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Shooter Inventory & Tactical Boosters */}
          <div className="shrink-0 px-2.5 pt-1.5 pb-2.5 bg-[#060913] border-t border-slate-800/80 space-y-2">
            {/* Shooter Inventory Tray */}
            <div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1 px-0.5">
                <span className="font-bold uppercase tracking-wider text-amber-300">
                  Tap Shooter to Auto-Fill Next Empty Slot
                </span>
                <span className="font-mono">Deck: {simState.inventoryDeck.length} left</span>
              </div>

              <div className="grid grid-cols-6 gap-1.5">
                {visibleTray.map((shooter, idx) => {
                  const def = CUBE200_PALETTE[shooter.color];
                  return (
                    <button
                      key={shooter.id}
                      type="button"
                      onClick={() => handleSelectShooter(idx)}
                      className="rounded-xl border border-white/20 bg-[#0d1526] hover:border-amber-300 active:scale-95 transition p-1.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
                    >
                      <div
                        className="w-7 h-7 rounded-lg border border-white/40 shadow-inner flex items-center justify-center text-[11px] font-mono font-black text-slate-950"
                        style={{ backgroundColor: def.hex }}
                      >
                        {shooter.ammo}
                      </div>
                      <span className="text-[9px] font-bold text-slate-200 truncate max-w-full">
                        {def.name}
                      </span>
                    </button>
                  );
                })}
                {visibleTray.length === 0 && (
                  <div className="col-span-6 py-2 text-center text-[11px] text-slate-500 font-semibold">
                    All shooters from deck have been deployed! ({reserveCount} reserve)
                  </div>
                )}
              </div>
            </div>

            {/* 4 Boosters Bar */}
            <div className="grid grid-cols-4 gap-1.5 pt-0.5">
              {(
                [
                  { id: 'magnet', label: 'Magnet', icon: <Magnet className="w-3.5 h-3.5 text-cyan-300" /> },
                  { id: 'wand', label: 'Wand', icon: <Wand2 className="w-3.5 h-3.5 text-purple-300" /> },
                  { id: 'hammer', label: 'Hammer', icon: <Hammer className="w-3.5 h-3.5 text-orange-300" /> },
                  { id: 'shuffle', label: 'Shuffle', icon: <Shuffle className="w-3.5 h-3.5 text-emerald-300" /> },
                ] as const
              ).map((b) => {
                const count = serverState.boosters[b.id] || 0;
                return (
                  <button
                    key={b.id}
                    type="button"
                    disabled={busyBooster !== null}
                    onClick={() => void handleUseBooster(b.id)}
                    className="rounded-xl border border-slate-700 bg-[#0c1322] hover:border-amber-400/60 px-2 py-1.5 flex items-center justify-between text-[10px] font-bold cursor-pointer active:scale-95 transition disabled:opacity-60"
                  >
                    <div className="flex items-center gap-1 min-w-0">
                      {b.icon}
                      <span className="truncate text-slate-200">{b.label}</span>
                    </div>
                    <span className="font-mono font-black text-amber-300 ml-1">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'levels' && (
        <Cube200LevelMap
          currentLevel={simState.level}
          progress={progress}
          onSelectLevel={(lvl) => void handleLaunchLevel(lvl, false)}
        />
      )}

      {activeTab === 'shop' && (
        <Cube200ShopView
          serverState={serverState}
          liveCountdownSec={liveCountdownSec}
          liveInfiniteSec={liveInfiniteSec}
          onRefreshState={refreshServerState}
        />
      )}

      {/* Fixed Bottom Navigation Tabs (Only shown outside gameplay Play screen) */}
      {activeTab !== 'game' && (
        <nav className="fixed bottom-0 left-0 right-0 h-14 bg-[#070b15] border-t border-slate-800 grid grid-cols-3 z-30">
          <button
            type="button"
            onClick={() => setActiveTab('game')}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-black uppercase tracking-wider cursor-pointer text-amber-300 hover:text-amber-200"
          >
            <Gamepad2 className="w-4 h-4" />
            <span>Arena</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('levels')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-black uppercase tracking-wider cursor-pointer ${
              activeTab === 'levels' ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <MapIcon className="w-4 h-4" />
            <span>200 Levels</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-black uppercase tracking-wider cursor-pointer ${
              activeTab === 'shop' ? 'text-emerald-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Ad Shop</span>
          </button>
        </nav>
      )}
    </div>
  );
};
