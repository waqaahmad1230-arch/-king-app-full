import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  RotateCcw,
  Maximize2,
  Minimize2,
  Trophy,
  Flame,
  Pause,
  Play,
  AlertCircle,
  Crown,
  HelpCircle,
} from 'lucide-react';
import {
  BoardGrid,
  ShapeDefinition,
  GameStats,
  BLOCK_PALETTE,
} from './types';
import {
  createEmptyBoard,
  getFreshOfferShapes,
  canPlaceShape,
  placeShape,
  checkCompletedLines,
  clearCompletedLines,
  calculateScoreGain,
  hasAnyValidMove,
} from './engine/BlockGridLogic';
import { BlockBlast3DScene } from './engine/BlockBlastScene';
import { soundEngine } from './engine/ProceduralAudio';
import { BlockBlastWelcome } from './components/BlockBlastWelcome';
import { BlockBlastRulesModal } from './components/BlockBlastRulesModal';
import { BlockBlastTutorial } from './components/BlockBlastTutorial';

interface BlockBlast3DGameProps {
  onClose: () => void;
}

export const BlockBlast3DGame: React.FC<BlockBlast3DGameProps> = ({ onClose }) => {
  // Navigation Screen State: 'welcome' | 'playing' | 'tutorial'
  const [screen, setScreen] = useState<'welcome' | 'playing' | 'tutorial'>('welcome');
  const [showRulesModal, setShowRulesModal] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<BlockBlast3DScene | null>(null);

  // High Score Persistence
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      const stored = localStorage.getItem('king_3d_block_blast_best');
      return stored ? parseInt(stored, 10) || 0 : 0;
    } catch {
      return 0;
    }
  });

  const [stats, setStats] = useState<GameStats>({
    score: 0,
    bestScore: 0,
    linesCleared: 0,
    combosCount: 0,
    level: 1,
    movesCount: 0,
  });

  const [board, setBoard] = useState<BoardGrid>(() => createEmptyBoard());
  const [offeredShapes, setOfferedShapes] = useState<(ShapeDefinition | null)[]>(() =>
    getFreshOfferShapes(3)
  );
  const [selectedShapeIndex, setSelectedShapeIndex] = useState<number | null>(null);
  const [hoverCoord, setHoverCoord] = useState<{ row: number; col: number } | null>(null);

  const [comboStreak, setComboStreak] = useState<number>(0);
  const [comboBanner, setComboBanner] = useState<{ text: string; points: number } | null>(null);

  const [isGameOver, setIsGameOver] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(() => soundEngine.getMuted());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<boolean>(false);

  // Sync best score to state
  useEffect(() => {
    setStats((prev) => ({ ...prev, bestScore }));
  }, [bestScore]);

  // Handle Board Cell Click / Tap Placement
  const handleCellClick = useCallback(
    (targetRow: number, targetCol: number) => {
      if (isGameOver || isPaused || selectedShapeIndex === null) return;
      const currentShape = offeredShapes[selectedShapeIndex];
      if (!currentShape) return;

      if (!canPlaceShape(board, currentShape.matrix, targetRow, targetCol)) {
        soundEngine.playTap();
        return;
      }

      // Execute Placement
      soundEngine.playDrop();
      const { newBoard, placedCells } = placeShape(
        board,
        currentShape.matrix,
        targetRow,
        targetCol,
        currentShape.color
      );

      // Check Completed Rows & Columns
      const { rowsToClear, colsToClear } = checkCompletedLines(newBoard);
      const totalLines = rowsToClear.length + colsToClear.length;

      let nextBoard = newBoard;
      let nextCombo = totalLines > 0 ? comboStreak + 1 : 0;
      let earnedScore = 0;

      if (totalLines > 0) {
        const { clearedBoard, blastedCells } = clearCompletedLines(
          newBoard,
          rowsToClear,
          colsToClear
        );
        nextBoard = clearedBoard;

        // Visual Particles & Audio Blast
        soundEngine.playBlast(nextCombo);
        sceneRef.current?.triggerBlastParticles(blastedCells, currentShape.color);

        if (totalLines > 1 || nextCombo > 1) {
          soundEngine.playComboFanfare(nextCombo);
        }

        const { points, bonusLabel } = calculateScoreGain(
          placedCells.length,
          totalLines,
          nextCombo
        );
        earnedScore = points;

        // Show Floating Combo Banner
        setComboBanner({ text: bonusLabel, points });
        setTimeout(() => setComboBanner(null), 1400);
      } else {
        earnedScore = placedCells.length * 10;
      }

      // Update State
      setBoard(nextBoard);
      setComboStreak(nextCombo);

      setStats((prev) => {
        const newScore = prev.score + earnedScore;
        const newBest = Math.max(newScore, prev.bestScore);
        if (newBest > prev.bestScore) {
          try {
            localStorage.setItem('king_3d_block_blast_best', String(newBest));
          } catch {}
          setBestScore(newBest);
        }

        return {
          ...prev,
          score: newScore,
          bestScore: newBest,
          linesCleared: prev.linesCleared + totalLines,
          combosCount: prev.combosCount + (totalLines > 1 ? 1 : 0),
          level: Math.floor(newScore / 600) + 1,
          movesCount: prev.movesCount + 1,
        };
      });

      // Remove Used Shape from Tray
      const nextShapes = [...offeredShapes];
      nextShapes[selectedShapeIndex] = null;
      setSelectedShapeIndex(null);

      // If all 3 shapes used, deal 3 new shapes
      const remainingCount = nextShapes.filter(Boolean).length;
      let finalShapes = nextShapes;
      if (remainingCount === 0) {
        finalShapes = getFreshOfferShapes(3);
      }
      setOfferedShapes(finalShapes);

      // Game Over Check
      const hasMoves = hasAnyValidMove(nextBoard, finalShapes);
      if (!hasMoves) {
        setIsGameOver(true);
        soundEngine.playGameOver();
      }
    },
    [board, offeredShapes, selectedShapeIndex, comboStreak, isGameOver, isPaused]
  );

  // Track whether first-time tutorial has already been completed/skipped
  const markTutorialSeen = useCallback(() => {
    try {
      localStorage.setItem('king_3d_block_blast_tutorial_seen', 'true');
    } catch {}
  }, []);

  const handleStartFromWelcome = useCallback(() => {
    soundEngine.playTap();
    try {
      const seen = localStorage.getItem('king_3d_block_blast_tutorial_seen') === 'true';
      setScreen(seen ? 'playing' : 'tutorial');
    } catch {
      setScreen('playing');
    }
  }, []);

  // Keep latest click handler in a ref so the WebGL scene is never torn down per move
  const handleCellClickRef = useRef(handleCellClick);
  useEffect(() => {
    handleCellClickRef.current = handleCellClick;
  }, [handleCellClick]);

  // Initialize Three.js Scene ONLY when playing screen is active
  useEffect(() => {
    if (screen !== 'playing') {
      if (sceneRef.current) {
        sceneRef.current.dispose();
        sceneRef.current = null;
      }
      return;
    }

    if (!containerRef.current) return;

    try {
      const scene = new BlockBlast3DScene(containerRef.current, {
        onCellHover: (r, c) => {
          setHoverCoord({ row: r, col: c });
        },
        onCellClick: (r, c) => {
          handleCellClickRef.current(r, c);
        },
      });
      sceneRef.current = scene;
      scene.updateBoard(board);
    } catch (err) {
      console.error('[3D Block Blast] WebGL Init Error:', err);
      setWebglError(true);
    }

    const handleResize = () => {
      sceneRef.current?.handleResize();
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [screen]);

  // Sync Board to 3D Scene
  useEffect(() => {
    if (screen === 'playing') {
      sceneRef.current?.updateBoard(board);
    }
  }, [board, screen]);

  // Update Ghost Preview on Hover or Selection Change
  useEffect(() => {
    if (!sceneRef.current || screen !== 'playing') return;

    if (
      selectedShapeIndex !== null &&
      offeredShapes[selectedShapeIndex] &&
      hoverCoord &&
      !isGameOver &&
      !isPaused
    ) {
      const shape = offeredShapes[selectedShapeIndex]!;
      const isValid = canPlaceShape(board, shape.matrix, hoverCoord.row, hoverCoord.col);
      sceneRef.current.showPlacementGhost(shape.matrix, hoverCoord.row, hoverCoord.col, isValid);
    } else {
      sceneRef.current.clearPlacementGhost();
    }
  }, [selectedShapeIndex, offeredShapes, hoverCoord, board, isGameOver, isPaused, screen]);

  // Touch Placement Handler for Tray Shapes
  const handleTouchShapeSelect = (index: number) => {
    if (isGameOver || isPaused) return;
    if (offeredShapes[index]) {
      soundEngine.playTap();
      setSelectedShapeIndex(selectedShapeIndex === index ? null : index);
    }
  };

  const handleRestart = () => {
    soundEngine.playTap();
    const empty = createEmptyBoard();
    const fresh = getFreshOfferShapes(3);
    setBoard(empty);
    setOfferedShapes(fresh);
    setSelectedShapeIndex(null);
    setHoverCoord(null);
    setComboStreak(0);
    setComboBanner(null);
    setIsGameOver(false);
    setIsPaused(false);
    setStats((prev) => ({
      ...prev,
      score: 0,
      linesCleared: 0,
      combosCount: 0,
      level: 1,
      movesCount: 0,
    }));
  };

  const toggleSound = () => {
    const next = soundEngine.toggleMute();
    setIsMuted(next);
  };

  const toggleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
        setIsFullscreen(true);
      } else {
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
        setIsFullscreen(false);
      }
    } catch {}
  };

  // 1. WELCOME SCREEN
  if (screen === 'welcome') {
    return (
      <>
        <BlockBlastWelcome
          bestScore={bestScore}
          onPlay={handleStartFromWelcome}
          onOpenRules={() => {
            soundEngine.playTap();
            setShowRulesModal(true);
          }}
          onOpenTutorial={() => {
            soundEngine.playTap();
            setScreen('tutorial');
          }}
          onClose={onClose}
          isMuted={isMuted}
          onToggleSound={toggleSound}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
        />

        <BlockBlastRulesModal
          isOpen={showRulesModal}
          onClose={() => setShowRulesModal(false)}
          onStartTutorial={() => {
            setShowRulesModal(false);
            setScreen('tutorial');
          }}
          onPlay={() => {
            setShowRulesModal(false);
            markTutorialSeen();
            setScreen('playing');
          }}
          isGameActive={false}
        />
      </>
    );
  }

  // 2. TUTORIAL SCREEN
  if (screen === 'tutorial') {
    return (
      <BlockBlastTutorial
        onComplete={() => {
          soundEngine.playTap();
          markTutorialSeen();
          setScreen('playing');
        }}
        onSkip={() => {
          soundEngine.playTap();
          markTutorialSeen();
          setScreen('playing');
        }}
        onBackToWelcome={() => {
          soundEngine.playTap();
          setScreen('welcome');
        }}
      />
    );
  }

  // 3. ACTIVE GAMEPLAY SCREEN
  return (
    <div className="fixed inset-0 z-[99999] bg-[#050811] text-white flex flex-col select-none overflow-hidden font-sans">
      
      {/* 1. TOP LUXURY HUD BAR */}
      <header className="px-3.5 py-2.5 bg-[#080d1a]/90 backdrop-blur-md border-b border-slate-800/80 flex items-center justify-between shrink-0 shadow-lg z-20">
        
        {/* Left: Back to Menu & Fullscreen */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              setIsPaused(true);
            }}
            className="w-9 h-9 rounded-xl bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white hover:border-amber-400/50 flex items-center justify-center transition active:scale-95 cursor-pointer shadow"
            title="Menu / Pause"
          >
            <ArrowLeft className="w-4 h-4 text-cyan-400" />
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="w-9 h-9 rounded-xl bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center transition active:scale-95 cursor-pointer shadow"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4 text-amber-400" />}
          </button>
        </div>

        {/* Center: Score Display & Level Badge */}
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-1.5">
            <span className="text-xl sm:text-2xl font-black font-mono tracking-tight text-white drop-shadow-[0_0_12px_rgba(255,215,0,0.4)]">
              {stats.score.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[10px]">
            <span className="text-amber-400 font-bold flex items-center gap-0.5">
              <Trophy className="w-3 h-3 text-amber-400" /> BEST: {stats.bestScore.toLocaleString()}
            </span>
            <span className="text-cyan-400 font-black px-1.5 py-0.2 rounded bg-cyan-950/80 border border-cyan-500/40 uppercase">
              LVL {stats.level}
            </span>
          </div>
        </div>

        {/* Right: Persistent Help (?), Sound & Pause Controls */}
        <div className="flex items-center gap-1.5">
          {/* Persistent Rules & Help Button */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playTap();
              setIsPaused(true);
              setShowRulesModal(true);
            }}
            className="w-9 h-9 rounded-xl bg-slate-900/90 border border-cyan-500/40 text-cyan-400 hover:text-cyan-200 hover:border-cyan-400 flex items-center justify-center transition active:scale-95 cursor-pointer shadow"
            title="How to Play & Rules Guide"
          >
            <HelpCircle className="w-4 h-4 text-cyan-400" />
          </button>

          <button
            type="button"
            onClick={toggleSound}
            className="w-9 h-9 rounded-xl bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center transition active:scale-95 cursor-pointer shadow"
            title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>

          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            className="w-9 h-9 rounded-xl bg-slate-900/90 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center transition active:scale-95 cursor-pointer shadow"
            title={isPaused ? 'Resume Game' : 'Pause Game'}
          >
            {isPaused ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4 text-amber-400" />}
          </button>
        </div>
      </header>

      {/* 2. MAIN 3D VIEWPORT CONTAINER */}
      <div className="relative flex-1 w-full min-h-0 flex items-center justify-center overflow-hidden">
        
        {/* Floating Combo Blast Banner */}
        {comboBanner && (
          <div className="absolute top-4 z-30 pointer-events-none animate-in fade-in zoom-in-95 duration-200">
            <div className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 font-black text-sm uppercase tracking-wider shadow-[0_0_30px_rgba(255,215,0,0.8)] border border-yellow-200 flex items-center gap-2">
              <Flame className="w-5 h-5 text-rose-600 fill-rose-600 animate-bounce" />
              <span>{comboBanner.text}</span>
              <span className="font-mono font-extrabold text-slate-900">+{comboBanner.points}</span>
            </div>
          </div>
        )}

        {/* WebGL Canvas Host */}
        <div ref={containerRef} className="w-full h-full touch-none" />

        {/* Fallback 2D Grid if WebGL is unavailable */}
        {webglError && (
          <div className="absolute inset-0 bg-[#091122] flex flex-col items-center justify-center p-4 text-center">
            <AlertCircle className="w-10 h-10 text-amber-400 mb-2" />
            <h3 className="text-base font-bold text-white mb-1">WebGL 3D Accelerated Mode Unavailable</h3>
            <p className="text-xs text-slate-400 max-w-xs mb-4">
              Your device browser does not currently permit hardware WebGL context. Please enable hardware acceleration in Chrome/Samsung Internet settings.
            </p>
          </div>
        )}
      </div>

      {/* 3. BOTTOM SHAPE SELECTION TRAY */}
      <footer className="px-3 py-3 bg-[#070b16]/95 border-t border-slate-800/90 shrink-0 z-20 backdrop-blur-md">
        
        {/* Helper Hint */}
        <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold mb-2 px-1">
          <span className="flex items-center gap-1">
            <Crown className="w-3.5 h-3.5 text-amber-400" />
            {selectedShapeIndex !== null
              ? 'Tap any open board slot to place your block!'
              : 'Choose a block shape below to place on board:'}
          </span>
          {comboStreak > 1 && (
            <span className="text-amber-300 font-black flex items-center gap-1 animate-pulse">
              <Flame className="w-3.5 h-3.5 text-amber-400" /> {comboStreak}x Streak!
            </span>
          )}
        </div>

        {/* 3 Shape Cards Tray */}
        <div className="grid grid-cols-3 gap-2.5 max-w-md mx-auto">
          {offeredShapes.map((shape, idx) => {
            if (!shape) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="aspect-square max-h-24 rounded-2xl bg-slate-900/40 border border-slate-800/40 flex items-center justify-center text-slate-700 text-xs font-mono select-none"
                >
                  USED
                </div>
              );
            }

            const isSelected = selectedShapeIndex === idx;
            const colorDef = BLOCK_PALETTE[shape.color] || BLOCK_PALETTE.gold;

            return (
              <button
                key={shape.id}
                type="button"
                onClick={() => handleTouchShapeSelect(idx)}
                className={`relative aspect-square max-h-24 rounded-2xl p-2.5 flex items-center justify-center transition-all cursor-pointer select-none active:scale-95 ${
                  isSelected
                    ? 'bg-gradient-to-b from-[#14233c] to-[#0d1628] border-2 border-cyan-400 shadow-[0_0_20px_rgba(0,240,255,0.4)] scale-105'
                    : 'bg-[#0d1527] hover:bg-[#121c32] border border-slate-800 hover:border-slate-700 shadow-md'
                }`}
              >
                {/* 2D Mini-Grid Visual Representation of the Shape */}
                <div
                  className="grid gap-1 pointer-events-none"
                  style={{
                    gridTemplateColumns: `repeat(${shape.width}, minmax(0, 1fr))`,
                  }}
                >
                  {shape.matrix.map((row, rIdx) =>
                    row.map((cell, cIdx) => (
                      <div
                        key={`${rIdx}-${cIdx}`}
                        className={`w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-sm transition-all ${
                          cell === 1
                            ? 'shadow-sm'
                            : 'opacity-0'
                        }`}
                        style={{
                          backgroundColor: cell === 1 ? colorDef.css : 'transparent',
                          boxShadow: cell === 1 ? `0 0 6px ${colorDef.glow}` : 'none',
                        }}
                      />
                    ))
                  )}
                </div>

                {isSelected && (
                  <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.2 rounded-full text-[9px] font-black uppercase bg-cyan-400 text-slate-950 shadow">
                    Active
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </footer>

      {/* 4. GAME OVER MODAL */}
      {isGameOver && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-[#091122] border-2 border-amber-500/60 p-6 text-center space-y-4 shadow-2xl">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(255,215,0,0.4)]">
              <Trophy className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-xl font-black text-white uppercase tracking-wider">Game Over</h3>
              <p className="text-xs text-slate-400 mt-1">No remaining moves on the 3D board.</p>
            </div>

            <div className="p-4 rounded-2xl bg-[#050a14] border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Final Score</span>
                <span className="text-lg font-black font-mono text-white">{stats.score.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Best Score</span>
                <span className="font-mono font-bold text-amber-400">{stats.bestScore.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Lines Blasted</span>
                <span className="font-mono font-bold text-cyan-400">{stats.linesCleared}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Level Achieved</span>
                <span className="font-mono font-bold text-emerald-400">Level {stats.level}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setScreen('welcome')}
                className="flex-1 py-3 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 font-bold text-xs hover:text-white cursor-pointer active:scale-95 transition"
              >
                Menu
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="flex-1 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black text-xs uppercase tracking-wider hover:brightness-110 cursor-pointer active:scale-95 transition shadow-lg shadow-amber-500/25 flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" /> Play Again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. PAUSE MODAL */}
      {isPaused && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-xs rounded-3xl bg-[#091122] border border-slate-700 p-5 text-center space-y-4 shadow-2xl">
            <h3 className="text-lg font-black text-white uppercase tracking-wider flex items-center justify-center gap-2">
              <Pause className="w-5 h-5 text-amber-400" /> Game Paused
            </h3>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => setIsPaused(false)}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black text-xs uppercase tracking-wider hover:brightness-110 cursor-pointer active:scale-95 transition shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-1.5"
              >
                <Play className="w-4 h-4" /> Resume Game
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowRulesModal(true);
                }}
                className="w-full py-2.5 rounded-xl bg-[#0f1b33] border border-cyan-500/40 text-cyan-300 font-bold text-xs hover:border-cyan-400 cursor-pointer active:scale-95 transition flex items-center justify-center gap-1.5"
              >
                <HelpCircle className="w-3.5 h-3.5 text-cyan-400" /> How to Play
              </button>

              <button
                type="button"
                onClick={handleRestart}
                className="w-full py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 font-bold text-xs hover:text-white cursor-pointer active:scale-95 transition flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" /> Restart Game
              </button>

              <button
                type="button"
                onClick={() => setScreen('welcome')}
                className="w-full py-2 rounded-xl text-slate-400 hover:text-slate-200 font-bold text-xs cursor-pointer active:scale-95 transition"
              >
                Return to Menu
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-1 text-slate-600 hover:text-slate-400 font-bold text-[11px] cursor-pointer active:scale-95 transition"
              >
                Exit to Games Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. PERSISTENT RULES MODAL OVERLAY */}
      <BlockBlastRulesModal
        isOpen={showRulesModal}
        onClose={() => {
          setShowRulesModal(false);
          setIsPaused(false);
        }}
        onStartTutorial={() => {
          setShowRulesModal(false);
          setScreen('tutorial');
        }}
        onPlay={() => {
          setShowRulesModal(false);
          setIsPaused(false);
        }}
        isGameActive={true}
      />

    </div>
  );
};

export default BlockBlast3DGame;
