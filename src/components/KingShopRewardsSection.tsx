import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Coins,
  Calendar,
  Gamepad2,
  Target,
  Trophy,
  Gift,
  Sparkles,
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  X,
  Flame,
  Copy,
  Check,
  History,
  Lock,
  Share2,
  Ticket,
  Clock,
  Loader2,
  Shield,
  Award,
  Crown,
  Gem,
  Eye,
  EyeOff,
  ShoppingBag,
  TrendingUp,
  Brain,
  Grid,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  claimDailyCheckin,
  completeMission,
  fetchKingWallet,
  fetchLeaderboard,
  fetchQuizQuestion,
  redeemReward,
  startPuzzleSession,
  startScratchSession,
  startMemorySession,
  flipMemoryCards,
  submitGameReward,
  claimAchievement,
  updateLeaderboardPrivacy,
  trackMissionActivity,
  type KingShopWalletResponse,
  type LeaderboardEntry,
  type LeaderboardMode,
  type QuizQuestionChallenge,
  type VipTierId,
} from '../services/kingShopFrontendService';

interface KingShopRewardsSectionProps {
  onBalanceUpdate?: (balance: number) => void;
  refreshTrigger?: number;
}

type ModalType =
  | 'none'
  | 'wallet'
  | 'streak'
  | 'arcade'
  | 'missions'
  | 'vip'
  | 'achievements'
  | 'leaderboard'
  | 'redeem'
  | 'spin'
  | 'quiz'
  | 'puzzle'
  | 'scratch'
  | 'memory';

const DEFAULT_SPIN_SEGMENTS = [10, 15, 20, 25, 30, 45];
const DEFAULT_SCRATCH_SEGMENTS = [10, 15, 20, 30, 50];

const MEMORY_SYMBOL_MAP: Record<string, { emoji: string; bg: string; border: string; glow: string }> = {
  CROWN: { emoji: '👑', bg: 'from-amber-500 to-yellow-600', border: 'border-amber-300', glow: 'shadow-[0_0_15px_rgba(251,191,36,0.5)]' },
  WATCH: { emoji: '⌚', bg: 'from-blue-600 to-indigo-700', border: 'border-blue-300', glow: 'shadow-[0_0_15px_rgba(59,130,246,0.5)]' },
  GEM: { emoji: '💎', bg: 'from-cyan-500 to-teal-600', border: 'border-cyan-300', glow: 'shadow-[0_0_15px_rgba(6,182,212,0.5)]' },
  BOLT: { emoji: '⚡', bg: 'from-yellow-500 to-orange-600', border: 'border-yellow-300', glow: 'shadow-[0_0_15px_rgba(234,179,8,0.5)]' },
  SHIELD: { emoji: '🛡️', bg: 'from-emerald-600 to-green-700', border: 'border-emerald-300', glow: 'shadow-[0_0_15px_rgba(16,185,129,0.5)]' },
  STAR: { emoji: '⭐', bg: 'from-purple-600 to-pink-600', border: 'border-purple-300', glow: 'shadow-[0_0_15px_rgba(168,85,247,0.5)]' },
};

export default function KingShopRewardsSection({
  onBalanceUpdate,
  refreshTrigger = 0,
}: KingShopRewardsSectionProps) {
  const { user, loading: authLoading, openAuthModal } = useAuth();

  const [wallet, setWallet] = useState<KingShopWalletResponse | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardMode, setLeaderboardMode] = useState<LeaderboardMode>('weekly');
  const [leaderboardKey, setLeaderboardKey] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<ModalType>('none');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [missionTab, setMissionTab] = useState<'daily' | 'weekly'>('daily');

  // Spin Wheel State
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinResult, setSpinResult] = useState<number | null>(null);
  const [wheelRotation, setWheelRotation] = useState(0);

  // Quiz State
  const [quizChallenge, setQuizChallenge] = useState<QuizQuestionChallenge | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizSelected, setQuizSelected] = useState<number | null>(null);
  const [quizCorrectIndex, setQuizCorrectIndex] = useState<number | null>(null);
  const [quizWon, setQuizWon] = useState<boolean | null>(null);
  const [quizTheme, setQuizTheme] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('king_quiz_theme') || 'ocean_blue';
    }
    return 'ocean_blue';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('king_quiz_theme', quizTheme);
    }
  }, [quizTheme]);

  const quizThemesList = [
    { key: 'ocean_blue', label: 'Ocean Blue' },
    { key: 'royal_gold', label: 'Royal Gold' },
    { key: 'neon_cyber', label: 'Neon Cyber' },
    { key: 'purple_galaxy', label: 'Purple Galaxy' },
    { key: 'emerald_green', label: 'Emerald Green' },
    { key: 'fire_red', label: 'Fire Red' },
    { key: 'classic_light', label: 'Classic Light' },
    { key: 'dark_premium', label: 'Dark Premium' },
  ];

  const getQuizThemeStyles = (themeKey: string) => {
    switch (themeKey) {
      case 'royal_gold':
        return {
          card: 'bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-300 text-slate-900 shadow-md',
          questionBox: 'bg-amber-100/90 border-amber-300 text-slate-900',
          optionDefault: 'bg-white hover:bg-amber-50 border-amber-200 text-slate-900',
          accent: 'text-amber-700',
          button: 'bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-900 hover:from-amber-600 hover:to-yellow-600 shadow-amber-500/20',
        };
      case 'neon_cyber':
        return {
          card: 'bg-slate-950 border-cyan-500/60 text-cyan-100 shadow-[0_0_25px_rgba(6,182,212,0.15)]',
          questionBox: 'bg-slate-900 border-cyan-500/40 text-cyan-200',
          optionDefault: 'bg-slate-900/90 hover:bg-slate-800 border-cyan-500/30 text-cyan-100',
          accent: 'text-cyan-400',
          button: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black shadow-[0_0_15px_rgba(6,182,212,0.5)]',
        };
      case 'purple_galaxy':
        return {
          card: 'bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-950 border-purple-500/50 text-purple-100 shadow-lg',
          questionBox: 'bg-purple-900/40 border-purple-500/40 text-purple-200',
          optionDefault: 'bg-purple-950/60 hover:bg-purple-900/80 border-purple-500/30 text-purple-100',
          accent: 'text-purple-300',
          button: 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white hover:from-purple-700 hover:to-indigo-700 shadow-purple-900/40',
        };
      case 'emerald_green':
        return {
          card: 'bg-gradient-to-br from-emerald-50 to-teal-50 border-emerald-300 text-slate-900 shadow-md',
          questionBox: 'bg-emerald-100/90 border-emerald-300 text-slate-900',
          optionDefault: 'bg-white hover:bg-emerald-50 border-emerald-200 text-slate-900',
          accent: 'text-emerald-700',
          button: 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:from-emerald-700 hover:to-teal-700 shadow-emerald-700/20',
        };
      case 'fire_red':
        return {
          card: 'bg-gradient-to-br from-red-50 to-orange-50 border-red-300 text-slate-900 shadow-md',
          questionBox: 'bg-red-100/90 border-red-300 text-slate-900',
          optionDefault: 'bg-white hover:bg-red-50 border-red-200 text-slate-900',
          accent: 'text-red-700',
          button: 'bg-gradient-to-r from-red-600 to-orange-600 text-white hover:from-red-700 hover:to-orange-700 shadow-red-700/20',
        };
      case 'classic_light':
        return {
          card: 'bg-white border-slate-200 text-slate-900 shadow-sm',
          questionBox: 'bg-slate-100 border-slate-200 text-slate-900',
          optionDefault: 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900',
          accent: 'text-slate-700',
          button: 'bg-slate-900 hover:bg-slate-800 text-white',
        };
      case 'dark_premium':
        return {
          card: 'bg-slate-900 border-slate-800 text-slate-100 shadow-lg',
          questionBox: 'bg-slate-800 border-slate-700 text-slate-100',
          optionDefault: 'bg-slate-800/90 hover:bg-slate-800 border-slate-700 text-slate-100',
          accent: 'text-slate-300',
          button: 'bg-blue-600 hover:bg-blue-500 text-white',
        };
      case 'ocean_blue':
      default:
        return {
          card: 'bg-gradient-to-br from-blue-50 to-sky-50 border-blue-200 text-slate-900 shadow-sm',
          questionBox: 'bg-[#EFF6FF] border-blue-200 text-slate-900',
          optionDefault: 'bg-white hover:bg-blue-50/80 border-blue-100 text-slate-900',
          accent: 'text-[#1D4ED8]',
          button: 'bg-[#1D4ED8] hover:bg-blue-700 text-white shadow-md shadow-blue-700/20',
        };
    }
  };

  // Puzzle State
  const [puzzleSessionId, setPuzzleSessionId] = useState<string | null>(null);
  const [puzzleTiles, setPuzzleTiles] = useState<number[]>([1, 2, 3, 4, 5, 6, 7, 8, 0]);
  const [puzzleMoves, setPuzzleMoves] = useState<number[]>([]);
  const [puzzleLoading, setPuzzleLoading] = useState(false);
  const [puzzleCompleted, setPuzzleCompleted] = useState(false);

  // Scratch Card State
  const [scratchSessionId, setScratchSessionId] = useState<string | null>(null);
  const [scratchedCells, setScratchedCells] = useState<number[]>([]);
  const [scratchRevealedSymbols, setScratchRevealedSymbols] = useState<string[]>([]);
  const [scratchWonCoins, setScratchWonCoins] = useState<number | null>(null);
  const [scratchLoading, setScratchLoading] = useState(false);

  // Memory Match State
  const [memorySessionId, setMemorySessionId] = useState<string | null>(null);
  const [memoryFlippedIndices, setMemoryFlippedIndices] = useState<number[]>([]);
  const [memoryMatchedIndices, setMemoryMatchedIndices] = useState<number[]>([]);
  const [memoryCardsMap, setMemoryCardsMap] = useState<Record<number, string>>({});
  const [memoryMoves, setMemoryMoves] = useState(0);
  const [memoryCompleted, setMemoryCompleted] = useState(false);
  const [memoryLoading, setMemoryLoading] = useState(false);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const spinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const memoryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (spinTimerRef.current) clearTimeout(spinTimerRef.current);
      if (memoryTimerRef.current) clearTimeout(memoryTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (activeModal === 'none' || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModal('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3600);
  }, []);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setWalletError(null);
      setLeaderboardError(null);
      const lbPromise = fetchLeaderboard(leaderboardMode).catch((lbErr: any) => {
        setLeaderboardError(lbErr?.message || 'Unable to load leaderboard.');
        return { type: leaderboardMode, key: '', weekKey: '', leaderboard: [] as LeaderboardEntry[] };
      });

      if (!user) {
        const lbData = await lbPromise;
        setWallet(null);
        setLeaderboard(lbData.leaderboard || []);
        setLeaderboardKey(lbData.key || lbData.weekKey || '');
        return;
      }

      const [walletData, lbData] = await Promise.all([fetchKingWallet(), lbPromise]);
      setWallet(walletData);
      setLeaderboard(lbData.leaderboard || []);
      setLeaderboardKey(lbData.key || lbData.weekKey || walletData.weekKey || '');
      if (onBalanceUpdate && walletData?.balance !== undefined) {
        onBalanceUpdate(walletData.balance);
      }
    } catch (err: any) {
      setWalletError(err?.message || 'Unable to connect to KING Coins server.');
      console.warn('Notice loading KING Shop rewards:', err?.message || err);
    } finally {
      setLoading(false);
    }
  }, [user, leaderboardMode, onBalanceUpdate]);

  useEffect(() => {
    if (!authLoading) {
      void loadData();
    }
  }, [authLoading, loadData, refreshTrigger]);

  const requireSignedIn = (): boolean => {
    if (!user) {
      openAuthModal('login');
      return false;
    }
    return true;
  };

  const loadLeaderboardForMode = async (mode: LeaderboardMode) => {
    setLeaderboardMode(mode);
    setLeaderboardLoading(true);
    setLeaderboardError(null);
    try {
      const data = await fetchLeaderboard(mode);
      setLeaderboard(data.leaderboard || []);
      setLeaderboardKey(data.key || data.weekKey || '');
    } catch (err: any) {
      setLeaderboardError(err?.message || 'Failed to load leaderboard');
    } finally {
      setLeaderboardLoading(false);
    }
  };

  const handleOpenModal = async (target: ModalType) => {
    if (target === 'leaderboard') {
      setActiveModal('leaderboard');
      void loadLeaderboardForMode(leaderboardMode);
      return;
    }

    if (!requireSignedIn()) return;
    setActiveModal(target);

    if (target === 'quiz') {
      void loadNewQuizQuestion();
    } else if (target === 'puzzle') {
      void startNewPuzzle();
    } else if (target === 'scratch') {
      void startNewScratchCard();
    } else if (target === 'memory') {
      void startNewMemoryGame();
    }
  };

  const handleClaimCheckin = async () => {
    if (!requireSignedIn() || busyAction) return;
    setBusyAction('checkin');
    try {
      const res = await claimDailyCheckin();
      const bonusText = res.vipBonusCoins ? ` (includes +${res.vipBonusCoins} ${res.vipTier?.toUpperCase()} VIP)` : '';
      showToast(`+${res.added} KING Coins claimed! Streak: Day ${res.streak}${bonusText}`);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Check-in failed');
    } finally {
      setBusyAction(null);
    }
  };

  const handleTrackShareMission = async () => {
    if (!requireSignedIn() || busyAction) return;
    setBusyAction('track_share');
    try {
      const shareUrl = typeof window !== 'undefined' ? window.location.origin : 'https://king-5f52e.web.app';
      if (typeof navigator !== 'undefined' && navigator.share) {
        try {
          await navigator.share({
            title: 'KING SHOP - Luxury Mixed Collection',
            text: 'Check out KING SHOP and earn KING Coins!',
            url: shareUrl,
          });
          // navigator.share() resolved successfully (good-faith share action)
          await trackMissionActivity('share_shop', 'shop_link_share');
          showToast('Shop link shared successfully! Tap Claim to collect coins.');
          await loadData();
        } catch (err: any) {
          if (err?.name === 'AbortError' || err?.message?.includes('cancel') || err?.message?.includes('Abort')) {
            showToast('Share cancelled. No coins awarded.');
          } else {
            showToast('Share could not be completed. No coins awarded.');
          }
          return;
        }
      } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl).catch(() => {});
        showToast('Shop link copied to clipboard. (Native sharing required to claim share reward)');
      } else {
        showToast('Sharing not supported on this device.');
      }
    } catch (err: any) {
      showToast(err.message || 'Could not process share');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCompleteMission = async (missionId: string) => {
    if (!requireSignedIn() || busyAction) return;
    setBusyAction(`mission_${missionId}`);
    try {
      const res = await completeMission(missionId);
      showToast(`Mission completed! +${res.added} KING Coins earned!`);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Mission failed');
    } finally {
      setBusyAction(null);
    }
  };

  const handleClaimAchievement = async (achievementId: string) => {
    if (!requireSignedIn() || busyAction) return;
    setBusyAction(`ach_${achievementId}`);
    try {
      const res = await claimAchievement(achievementId);
      showToast(`Achievement unlocked! +${res.added} KING Coins added!`);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Achievement claim failed');
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleLeaderboardPrivacy = async () => {
    if (!requireSignedIn() || !wallet || busyAction === 'privacy_toggle') return;
    setBusyAction('privacy_toggle');
    const nextState = !wallet.leaderboardOptOut;
    try {
      await updateLeaderboardPrivacy(nextState);
      showToast(nextState ? 'You are now hidden from public leaderboards.' : 'You are now visible on leaderboards!');
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Failed to update privacy preference');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRedeem = async (rewardId: string) => {
    if (!requireSignedIn() || busyAction) return;
    setBusyAction(`redeem_${rewardId}`);
    try {
      const res = await redeemReward(rewardId);
      showToast(`Redeemed! Code: ${res.code}`);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Redemption failed');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyCoupon = (code: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code);
      setCopiedCode(code);
      showToast(`Coupon ${code} copied! Paste in WhatsApp checkout.`);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedCode(null), 2200);
    }
  };

  // --- LUCKY SPIN ---
  const spinConfig = wallet?.config?.games?.spin;
  const spinSegments =
    Array.isArray(spinConfig?.spinSegments) && spinConfig.spinSegments.length === 6
      ? spinConfig.spinSegments
      : DEFAULT_SPIN_SEGMENTS;

  const handleSpinWheel = async () => {
    if (!requireSignedIn() || isSpinning) return;
    setIsSpinning(true);
    setSpinResult(null);
    if (spinTimerRef.current) {
      clearTimeout(spinTimerRef.current);
      spinTimerRef.current = null;
    }
    try {
      const res = await submitGameReward({ gameType: 'spin' });
      const segIdx = typeof res.segmentIndex === 'number' ? res.segmentIndex : 0;
      const sliceDeg = 360 / spinSegments.length;
      const targetAngle = 360 - segIdx * sliceDeg - sliceDeg / 2;
      setWheelRotation((prev) => prev + 1440 + ((targetAngle - (prev % 360) + 360) % 360));

      spinTimerRef.current = setTimeout(() => {
        spinTimerRef.current = null;
        setSpinResult(res.added);
        setIsSpinning(false);
        showToast(`Lucky Spin Won +${res.added} KING Coins!`);
        void loadData();
      }, 1600);
    } catch (err: any) {
      setIsSpinning(false);
      showToast(err.message || 'Spin limit reached for today.');
    }
  };

  // --- TRIVIA QUIZ ---
  const loadNewQuizQuestion = async () => {
    setQuizLoading(true);
    setQuizSelected(null);
    setQuizCorrectIndex(null);
    setQuizWon(null);
    try {
      const q = await fetchQuizQuestion();
      setQuizChallenge(q);
    } catch (err: any) {
      showToast(err.message || 'Could not load quiz');
    } finally {
      setQuizLoading(false);
    }
  };

  const handleQuizSubmit = async (selectedOption: number) => {
    if (!quizChallenge || quizSelected !== null || busyAction) return;
    setBusyAction('quiz_submit');
    setQuizSelected(selectedOption);

    try {
      const res = await submitGameReward({
        gameType: 'quiz',
        challengeId: quizChallenge.challengeId,
        selectedOption,
      });
      setQuizCorrectIndex(typeof res.correctIndex === 'number' ? res.correctIndex : null);
      setQuizWon(Boolean(res.won));
      if (res.won) {
        showToast(`Correct! +${res.added} KING Coins earned!`);
      } else {
        showToast('Incorrect answer! Try another question if plays remain.');
      }
      await loadData();
    } catch (err: any) {
      setQuizSelected(null);
      showToast(err.message || 'Quiz submission failed.');
    } finally {
      setBusyAction(null);
    }
  };

  // --- SLIDING PUZZLE ---
  const startNewPuzzle = async () => {
    setPuzzleLoading(true);
    setPuzzleCompleted(false);
    setPuzzleMoves([]);
    try {
      const session = await startPuzzleSession();
      setPuzzleSessionId(session.sessionId);
      setPuzzleTiles(session.board);
    } catch (err: any) {
      showToast(err.message || 'Could not start puzzle');
    } finally {
      setPuzzleLoading(false);
    }
  };

  const handlePuzzleClick = async (index: number) => {
    if (puzzleCompleted || !puzzleSessionId || puzzleLoading || busyAction === 'puzzle_submit') return;
    const emptyIdx = puzzleTiles.indexOf(0);
    const row = Math.floor(index / 3);
    const col = index % 3;
    const emptyRow = Math.floor(emptyIdx / 3);
    const emptyCol = emptyIdx % 3;
    const isAdjacent = Math.abs(row - emptyRow) + Math.abs(col - emptyCol) === 1;

    if (!isAdjacent) return;

    const nextTiles = [...puzzleTiles];
    nextTiles[emptyIdx] = nextTiles[index];
    nextTiles[index] = 0;
    const nextMoves = [...puzzleMoves, index];

    setPuzzleTiles(nextTiles);
    setPuzzleMoves(nextMoves);

    const isWon = nextTiles.every((val, idx) => val === (idx + 1) % 9);
    if (isWon) {
      setPuzzleCompleted(true);
      setBusyAction('puzzle_submit');
      try {
        const res = await submitGameReward({
          gameType: 'puzzle',
          sessionId: puzzleSessionId,
          moves: nextMoves,
        });
        showToast(`Puzzle Verified & Solved! +${res.added} KING Coins!`);
        await loadData();
      } catch (err: any) {
        showToast(err.message || 'Puzzle reward could not be claimed.');
      } finally {
        setBusyAction(null);
      }
    }
  };

  // --- SCRATCH & WIN ---
  const startNewScratchCard = async () => {
    setScratchLoading(true);
    setScratchedCells([]);
    setScratchRevealedSymbols([]);
    setScratchWonCoins(null);
    try {
      const res = await startScratchSession();
      setScratchSessionId(res.sessionId);
    } catch (err: any) {
      showToast(err.message || 'Could not start Scratch card');
    } finally {
      setScratchLoading(false);
    }
  };

  const handleScratchCell = (idx: number) => {
    if (scratchWonCoins !== null || scratchedCells.includes(idx) || scratchLoading) return;
    setScratchedCells((prev) => [...prev, idx]);
  };

  const handleClaimScratch = async () => {
    if (!scratchSessionId || scratchedCells.length < 3 || busyAction === 'scratch_claim') return;
    setBusyAction('scratch_claim');
    try {
      const res = await submitGameReward({
        gameType: 'scratch',
        sessionId: scratchSessionId,
        scratchedCells,
      });
      setScratchWonCoins(res.added);
      if (Array.isArray(res.gridSymbols)) {
        setScratchRevealedSymbols(res.gridSymbols);
      }
      showToast(`Scratch & Win revealed! +${res.added} KING Coins!`);
      await loadData();
    } catch (err: any) {
      showToast(err.message || 'Scratch reward claim failed');
    } finally {
      setBusyAction(null);
    }
  };

  // --- MEMORY MATCH ---
  const startNewMemoryGame = async () => {
    if (memoryTimerRef.current) {
      clearTimeout(memoryTimerRef.current);
      memoryTimerRef.current = null;
    }
    setMemoryLoading(true);
    setMemoryFlippedIndices([]);
    setMemoryMatchedIndices([]);
    setMemoryCardsMap({});
    setMemoryMoves(0);
    setMemoryCompleted(false);
    try {
      const res = await startMemorySession();
      setMemorySessionId(res.sessionId);
    } catch (err: any) {
      showToast(err.message || 'Could not start Memory Match');
    } finally {
      setMemoryLoading(false);
    }
  };

  const handleMemoryCardClick = async (idx: number) => {
    if (
      memoryCompleted ||
      !memorySessionId ||
      memoryMatchedIndices.includes(idx) ||
      memoryFlippedIndices.includes(idx) ||
      memoryFlippedIndices.length >= 2 ||
      memoryLoading
    ) {
      return;
    }

    const activeSessionId = memorySessionId;
    const nextFlipped = [...memoryFlippedIndices, idx];
    setMemoryFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      setMemoryLoading(true);
      try {
        const res = await flipMemoryCards(activeSessionId, [nextFlipped[0], nextFlipped[1]]);
        setMemoryMoves(res.moves);
        setMemoryCardsMap((prev) => ({
          ...prev,
          [nextFlipped[0]]: res.cards[0],
          [nextFlipped[1]]: res.cards[1],
        }));

        if (res.matched) {
          const nextMatched = [...memoryMatchedIndices, nextFlipped[0], nextFlipped[1]];
          setMemoryMatchedIndices(nextMatched);
          setMemoryFlippedIndices([]);
          setMemoryLoading(false);

          if (res.completed) {
            setMemoryLoading(true);
            try {
              const claimRes = await submitGameReward({
                gameType: 'memory',
                sessionId: activeSessionId,
              });
              setMemoryCompleted(true);
              showToast(`All pairs matched! +${claimRes.added} KING Coins won!`);
              await loadData();
            } catch (err: any) {
              showToast(err.message || 'Reward claim failed. Try claiming again.');
            } finally {
              setMemoryLoading(false);
            }
          }
        } else {
          if (memoryTimerRef.current) clearTimeout(memoryTimerRef.current);
          memoryTimerRef.current = setTimeout(() => {
            memoryTimerRef.current = null;
            setMemoryFlippedIndices([]);
            setMemoryLoading(false);
          }, 900);
        }
      } catch (err: any) {
        setMemoryFlippedIndices([]);
        setMemoryLoading(false);
        showToast(err.message || 'Card flip failed');
      }
    }
  };

  const isCheckedInToday = Boolean(wallet?.checkinClaimedToday);
  const dailyBonusAmount = wallet?.nextCheckinCoins ?? 25;
  const activeCoupons = (wallet?.coupons || []).filter((c) => c.status === 'active');
  const rewardsPaused = wallet?.config?.rewardsEnabled === false;

  const streakDays = wallet?.config?.streakConfig?.schedule || [20, 25, 35, 40, 50, 60, 100];
  const currentStreak = wallet?.streak || 0;
  const currentCycleDay = wallet?.streakCycleDay || 1;

  const spinPlays = wallet?.gameLimitsToday?.spin?.plays ?? 0;
  const spinMax = wallet?.gameLimitsToday?.spin?.max ?? 3;
  const quizPlays = wallet?.gameLimitsToday?.quiz?.plays ?? 0;
  const quizMax = wallet?.gameLimitsToday?.quiz?.max ?? 5;
  const puzzlePlays = wallet?.gameLimitsToday?.puzzle?.plays ?? 0;
  const puzzleMax = wallet?.gameLimitsToday?.puzzle?.max ?? 5;
  const scratchPlays = wallet?.gameLimitsToday?.scratch?.plays ?? 0;
  const scratchMax = wallet?.gameLimitsToday?.scratch?.max ?? 1;
  const memoryPlays = wallet?.gameLimitsToday?.memory?.plays ?? 0;
  const memoryMax = wallet?.gameLimitsToday?.memory?.max ?? 2;

  const spinEnabled = !rewardsPaused && (wallet?.config?.games?.spin?.enabled ?? true);
  const quizEnabled = !rewardsPaused && (wallet?.config?.games?.quiz?.enabled ?? true);
  const puzzleEnabled = !rewardsPaused && (wallet?.config?.games?.puzzle?.enabled ?? true);
  const scratchEnabled = !rewardsPaused && (wallet?.config?.games?.scratch?.enabled ?? true);
  const memoryEnabled = !rewardsPaused && (wallet?.config?.games?.memory?.enabled ?? true);

  const vipProfile = wallet?.vip;
  const vipTiers = wallet?.config?.vipConfig?.tiers;
  const vipTiersOrder: VipTierId[] = ['bronze', 'silver', 'gold', 'platinum', 'diamond'];

  const getTierColor = (t: string) => {
    switch (t) {
      case 'diamond':
        return 'from-blue-600 to-sky-500 text-white border-blue-400';
      case 'platinum':
        return 'from-slate-600 to-slate-500 text-slate-900 border-slate-400';
      case 'gold':
        return 'from-amber-500 to-yellow-500 text-slate-900 border-[#1D4ED8]';
      case 'silver':
        return 'from-slate-500 to-zinc-500 text-slate-900 border-slate-400';
      default:
        return 'from-blue-700 to-indigo-700 text-slate-900 border-blue-500';
    }
  };

  const getAchievementIcon = (iconName: string) => {
    switch (iconName) {
      case 'flame':
        return <Flame className="w-4 h-4 text-[#1D4ED8]" />;
      case 'crown':
        return <Crown className="w-4 h-4 text-[#1D4ED8]" />;
      case 'brain':
        return <Brain className="w-4 h-4 text-[#1D4ED8]" />;
      case 'grid':
        return <Grid className="w-4 h-4 text-emerald-700" />;
      case 'shield':
        return <Shield className="w-4 h-4 text-slate-600" />;
      case 'award':
        return <Award className="w-4 h-4 text-[#1D4ED8]" />;
      case 'gem':
        return <Gem className="w-4 h-4 text-blue-700" />;
      case 'coins':
        return <Coins className="w-4 h-4 text-[#1D4ED8]" />;
      case 'gamepad':
        return <Gamepad2 className="w-4 h-4 text-[#1D4ED8]" />;
      default:
        return <Sparkles className="w-4 h-4 text-[#1D4ED8]" />;
    }
  };

  return (
    <div className="space-y-3 mb-4">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[200] bg-[#0F172A] text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-xl border border-slate-700 animate-in fade-in slide-in-from-top-4 max-w-[90vw] text-center">
          {toastMessage}
        </div>
      )}

      {/* 1. WALLET BANNER & 2. DAILY STREAK ENTRY */}
      <div className="relative overflow-hidden rounded-3xl bg-white border border-slate-200 p-4 shadow-sm">
        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-sky-400/15 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => void handleOpenModal('wallet')}
            className="flex items-center gap-3 min-w-0 flex-1 text-left group cursor-pointer"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#1D4ED8] p-0.5 shadow-md shadow-blue-700/20 flex items-center justify-center shrink-0">
              <div className="w-full h-full bg-[#1D4ED8] rounded-[14px] flex items-center justify-center text-white">
                <Coins className="w-6 h-6 animate-pulse" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">KING COINS WALLET</p>
                {vipProfile && (
                  <span
                    className={`text-[9px] font-black px-1.5 py-0.5 rounded-full border bg-gradient-to-r ${getTierColor(
                      vipProfile.tier
                    )} uppercase`}
                  >
                    {vipProfile.tierLabel} VIP
                  </span>
                )}
                {rewardsPaused && (
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 uppercase">
                    Paused
                  </span>
                )}
              </div>
              {user ? (
                walletError && !wallet ? (
                  <p className="text-xs font-bold text-rose-700 mt-0.5">Wallet temporarily unavailable</p>
                ) : (
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-2xl font-black text-[#1D4ED8] tabular-nums">
                      {loading && !wallet ? '...' : (wallet?.balance ?? 0).toLocaleString()}
                    </span>
                    <span className="text-xs font-bold text-[#1D4ED8]">COINS</span>
                  </div>
                )
              ) : (
                <p className="text-xs font-bold text-[#1D4ED8] mt-0.5">Sign in to collect &amp; redeem Coins</p>
              )}

              {user && wallet && (
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px] text-slate-500">
                  <span className="flex items-center gap-0.5 text-[#1D4ED8] font-bold">
                    <Flame className="w-3 h-3 text-[#1D4ED8]" />
                    Streak: {wallet.streak}d
                  </span>
                  <span>•</span>
                  <span className="text-blue-700 font-bold">
                    Today: {wallet.todayEarned}/{wallet.dailyCap}
                  </span>
                  {activeCoupons.length > 0 && (
                    <>
                      <span>•</span>
                      <span className="text-emerald-700 font-bold">{activeCoupons.length} Voucher</span>
                    </>
                  )}
                </div>
              )}
            </div>
          </button>

          {user ? (
            walletError && !wallet ? (
              <button
                type="button"
                onClick={() => void loadData()}
                className="px-3.5 py-2.5 rounded-2xl bg-slate-100 border border-blue-200 text-[#1D4ED8] hover:bg-slate-100 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleClaimCheckin()}
                disabled={rewardsPaused || isCheckedInToday || busyAction === 'checkin' || (loading && !wallet)}
                className={`px-3.5 py-2.5 rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                  rewardsPaused || isCheckedInToday
                    ? 'bg-slate-100 text-slate-500 border border-slate-300 cursor-not-allowed'
                    : 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shadow-blue-700/20 active:scale-95'
                }`}
              >
                {busyAction === 'checkin' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : rewardsPaused ? (
                  <span>Paused</span>
                ) : isCheckedInToday ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    <span>Checked In</span>
                  </>
                ) : (
                  <>
                    <Calendar className="w-4 h-4 text-slate-900" />
                    <span>Daily +{dailyBonusAmount}</span>
                  </>
                )}
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="px-3.5 py-2.5 rounded-2xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-blue-700/20 active:scale-95 transition cursor-pointer shrink-0 flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>

        {/* Main Dashboard - Exactly 5 Options */}
        <div className="grid grid-cols-5 gap-2 mt-4 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => void handleOpenModal('wallet')}
            className="p-2.5 rounded-2xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-blue-200 hover:border-blue-400 flex flex-col items-center justify-center gap-1 transition cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-xl bg-[#EFF6FF] border border-blue-200 flex items-center justify-center text-[#1D4ED8] group-hover:scale-110 transition">
              <Coins className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-black text-slate-900 leading-tight text-center">Wallet</span>
          </button>

          <button
            type="button"
            onClick={() => void handleOpenModal('streak')}
            className="p-2.5 rounded-2xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-blue-200 hover:border-blue-400 flex flex-col items-center justify-center gap-1 transition cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-xl bg-[#EFF6FF] border border-blue-200 flex items-center justify-center text-[#1D4ED8] group-hover:scale-110 transition">
              <Calendar className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-black text-slate-900 leading-tight text-center">Daily Bonus</span>
          </button>

          <button
            type="button"
            onClick={() => void handleOpenModal('missions')}
            className="p-2.5 rounded-2xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-blue-200 hover:border-blue-400 flex flex-col items-center justify-center gap-1 transition cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-xl bg-[#EFF6FF] border border-blue-200 flex items-center justify-center text-[#1D4ED8] group-hover:scale-110 transition">
              <Target className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-black text-slate-900 leading-tight text-center">Missions</span>
          </button>

          <button
            type="button"
            onClick={() => void handleOpenModal('arcade')}
            className="p-2.5 rounded-2xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-blue-200 hover:border-blue-400 flex flex-col items-center justify-center gap-1 transition cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-xl bg-[#EFF6FF] border border-blue-200 flex items-center justify-center text-[#1D4ED8] group-hover:scale-110 transition">
              <Gamepad2 className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-black text-slate-900 leading-tight text-center">Arcade</span>
          </button>

          <button
            type="button"
            onClick={() => void handleOpenModal('redeem')}
            className="p-2.5 rounded-2xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-emerald-200 hover:border-emerald-400 flex flex-col items-center justify-center gap-1 transition cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 group-hover:scale-110 transition">
              <Gift className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-black text-slate-900 leading-tight text-center">Redeem</span>
          </button>
        </div>

        {/* Secondary Section - More Rewards & Stats */}
        <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 px-1">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">More Stats:</span>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => void handleOpenModal('leaderboard')}
              className="px-2.5 py-1 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] text-[10px] font-black flex items-center gap-1 transition cursor-pointer"
            >
              <Trophy className="w-3 h-3 text-[#1D4ED8]" />
              <span>Ranking</span>
            </button>
            <button
              type="button"
              onClick={() => void handleOpenModal('achievements')}
              className="px-2.5 py-1 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] text-[10px] font-black flex items-center gap-1 transition cursor-pointer"
            >
              <Award className="w-3 h-3 text-blue-400" />
              <span>Badges</span>
            </button>
            <button
              type="button"
              onClick={() => void handleOpenModal('vip')}
              className="px-2.5 py-1 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] text-[10px] font-black flex items-center gap-1 transition cursor-pointer"
            >
              <Crown className="w-3 h-3 text-[#1D4ED8]" />
              <span>VIP</span>
            </button>
          </div>
        </div>
      </div>

      {/* MODALS CONTAINER */}
      {activeModal !== 'none' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="kingshop-rewards-modal-title"
          onClick={() => setActiveModal('none')}
          className="fixed inset-0 z-[150] bg-slate-950/50 backdrop-blur-md flex items-center justify-center p-3 animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-3xl w-full max-w-md p-4 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3
                id="kingshop-rewards-modal-title"
                className="text-xs sm:text-sm font-black text-[#1D4ED8] uppercase tracking-wider flex items-center gap-2 truncate"
              >
                <Sparkles className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                <span className="truncate">
                  {activeModal === 'wallet' && 'KING Coins Wallet & Ledger'}
                  {activeModal === 'streak' && 'Daily Streak & Attendance'}
                  {activeModal === 'arcade' && 'KING Arcade (5 Games)'}
                  {activeModal === 'spin' && 'Lucky Spin Wheel'}
                  {activeModal === 'quiz' && 'KING Trivia Quiz'}
                  {activeModal === 'puzzle' && 'KING 3x3 Puzzle'}
                  {activeModal === 'scratch' && 'Scratch & Win Card'}
                  {activeModal === 'memory' && 'Memory Match Game'}
                  {activeModal === 'missions' && 'Daily & Weekly Missions'}
                  {activeModal === 'vip' && 'VIP Loyalty Membership'}
                  {activeModal === 'achievements' && 'Milestones & Achievements'}
                  {activeModal === 'leaderboard' && 'Multi-Mode Leaderboard'}
                  {activeModal === 'redeem' && 'Redeem Rewards Catalog'}
                </span>
              </h3>
              <button
                type="button"
                aria-label="Close rewards modal"
                onClick={() => setActiveModal('none')}
                className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* WALLET HISTORY & DAILY CAP */}
            {activeModal === 'wallet' && wallet && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-2xl bg-[#F8FAFC] border border-blue-200">
                    <div className="text-[10px] text-slate-500 font-bold uppercase">Balance</div>
                    <div className="text-base font-black text-[#1D4ED8]">{wallet.balance.toLocaleString()}</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-[#F8FAFC] border border-blue-200">
                    <div className="text-[10px] text-slate-500 font-bold uppercase">Lifetime</div>
                    <div className="text-base font-black text-[#1D4ED8]">{wallet.totalEarned.toLocaleString()}</div>
                  </div>
                  <div className="p-2.5 rounded-2xl bg-[#F8FAFC] border border-emerald-200">
                    <div className="text-[10px] text-slate-500 font-bold uppercase">Spent</div>
                    <div className="text-base font-black text-emerald-700">{wallet.totalSpent.toLocaleString()}</div>
                  </div>
                </div>

                {/* Daily Earning Cap Progress */}
                <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-slate-600">Daily Earning Cap</span>
                    <span className="text-[#1D4ED8]">
                      {wallet.todayEarned} / {wallet.dailyCap} Coins
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.round((wallet.todayEarned / Math.max(1, wallet.dailyCap)) * 100))}%`,
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>Reset: 00:00 ({wallet.timezone})</span>
                    <span>Remaining: {wallet.dailyRemaining} Coins</span>
                  </div>
                </div>

                {/* Verified Orders History */}
                {wallet.orders && wallet.orders.length > 0 && (
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <ShoppingBag className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      My Verified Orders
                    </h4>
                    <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
                      {wallet.orders.map((o) => (
                        <div
                          key={o.orderRef}
                          className="p-2 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-between text-[11px]"
                        >
                          <div>
                            <div className="font-mono font-bold text-slate-900">{o.orderRef}</div>
                            <div className="text-[10px] text-slate-500">
                              Rs. {o.finalTotal.toLocaleString()} • {o.verificationMethod}
                            </div>
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                              o.status === 'confirmed'
                                ? 'bg-emerald-50 text-emerald-700'
                                : o.status === 'refunded'
                                ? 'bg-blue-500/20 text-[#1D4ED8]'
                                : 'bg-[#EFF6FF] text-[#1D4ED8]'
                            }`}
                          >
                            {o.paymentStatus}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Ledger Transactions */}
                <div className="space-y-1.5">
                  <h4 className="text-xs font-black text-slate-600 uppercase tracking-wider">Transaction Ledger</h4>
                  {wallet.transactions.length === 0 ? (
                    <p className="text-xs text-slate-500 text-center py-4">No transactions recorded yet.</p>
                  ) : (
                    <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                      {wallet.transactions.map((tx) => (
                        <div
                          key={tx.id}
                          className="p-2 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-slate-900 truncate">{tx.title}</div>
                            <div className="text-[10px] text-slate-500">
                              {new Date(tx.createdAt).toLocaleDateString()} • {tx.type.replace('_', ' ')}
                            </div>
                          </div>
                          <span
                            className={`text-xs font-black shrink-0 ${
                              tx.coins >= 0 ? 'text-[#1D4ED8]' : 'text-rose-600'
                            }`}
                          >
                            {tx.coins >= 0 ? `+${tx.coins}` : tx.coins}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 2. DAILY STREAK MODAL */}
            {activeModal === 'streak' && wallet && (
              <div className="space-y-4">
                <div className="p-3 rounded-2xl bg-gradient-to-br from-[#EFF6FF] via-blue-50/50 to-white border border-blue-200 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-slate-500 uppercase font-bold">Current Streak</div>
                    <div className="text-2xl font-black text-[#1D4ED8] flex items-center gap-1.5">
                      <Flame className="w-5 h-5 text-[#1D4ED8] fill-orange-400" />
                      {currentStreak} Days
                    </div>
                    <div className="text-[10px] text-slate-500">Best Record: {wallet.bestStreak} Days</div>
                  </div>
                  {wallet.has7DayBadge && (
                    <div className="text-center p-2 rounded-xl bg-[#EFF6FF] border border-blue-200">
                      <Crown className="w-6 h-6 text-[#1D4ED8] mx-auto" />
                      <div className="text-[9px] font-black text-[#1D4ED8] uppercase mt-0.5">7d Badge</div>
                    </div>
                  )}
                </div>

                {/* 7-Day Progressive Calendar */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-bold text-slate-600">
                    <span>7-Day Cycle Schedule</span>
                    <span className="text-[#1D4ED8] font-mono">Cycle Day {currentCycleDay}/7</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {streakDays.map((coins, idx) => {
                      const dayNum = idx + 1;
                      const isPast = dayNum < currentCycleDay;
                      const isToday = dayNum === currentCycleDay;
                      return (
                        <div
                          key={`day-${dayNum}`}
                          className={`p-1.5 rounded-xl text-center border transition ${
                            isToday
                              ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8] font-black shadow-lg shadow-blue-700/15 scale-105'
                              : isPast
                              ? 'bg-slate-100 border-slate-200 text-slate-500'
                              : 'bg-[#F8FAFC] border-slate-200 text-slate-500'
                          }`}
                        >
                          <div className="text-[9px] uppercase font-bold">D{dayNum}</div>
                          <div className="text-xs font-black mt-0.5">+{coins}</div>
                          {dayNum === 7 && <Crown className="w-2.5 h-2.5 text-[#1D4ED8] mx-auto mt-0.5" />}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-[10px] text-slate-500 space-y-1">
                  <div>
                    Server Timezone: <strong className="text-slate-900">{wallet.timezone}</strong> (Rollover 00:00)
                  </div>
                  <div>
                    Policy:{' '}
                    <span className="text-slate-600">
                      {wallet.config.streakConfig.graceDays > 0 ? '1 Grace Day Active' : 'Strict Consecutive Days'}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleClaimCheckin()}
                  disabled={isCheckedInToday || busyAction === 'checkin' || rewardsPaused}
                  className={`w-full py-3 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer shadow-lg ${
                    isCheckedInToday || rewardsPaused
                      ? 'bg-slate-100 text-slate-500 border border-slate-300 cursor-not-allowed'
                      : 'bg-[#1D4ED8] text-white hover:brightness-110 active:scale-95 shadow-blue-700/20'
                  }`}
                >
                  {busyAction === 'checkin' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isCheckedInToday ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                      <span>Claimed Today (Come back at midnight)</span>
                    </>
                  ) : (
                    <>
                      <Calendar className="w-4 h-4" />
                      <span>Claim Day {currentCycleDay} Bonus (+{dailyBonusAmount} Coins)</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* 3. KING ARCADE (5 Interactive Games Hub) */}
            {activeModal === 'arcade' && wallet && (
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  {rewardsPaused
                    ? 'KING Arcade is currently paused by Super Admin.'
                    : 'Five free daily mini-games with server-authoritative payouts.'}
                </p>

                <div className="space-y-2">
                  {/* Game 1: Lucky Spin */}
                  <button
                    type="button"
                    disabled={!spinEnabled}
                    onClick={() => void handleOpenModal('spin')}
                    className={`w-full p-2.5 rounded-2xl bg-[#F8FAFC] border border-blue-200 flex items-center justify-between text-left transition ${
                      spinEnabled ? 'hover:bg-[#EFF6FF] cursor-pointer' : 'opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center text-lg">
                        🎡
                      </div>
                      <div>
                        <div className="text-xs font-black text-slate-900">Lucky Spin Wheel</div>
                        <div className="text-[10px] text-[#1D4ED8]">
                          {Math.max(0, spinMax - spinPlays)}/{spinMax} plays left today
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#1D4ED8]" />
                  </button>

                  {/* Game 2: KING Quiz */}
                  <button
                    type="button"
                    disabled={!quizEnabled}
                    onClick={() => void handleOpenModal('quiz')}
                    className={`w-full p-2.5 rounded-2xl bg-[#F8FAFC] border border-blue-200 flex items-center justify-between text-left transition ${
                      quizEnabled ? 'hover:bg-[#EFF6FF] cursor-pointer' : 'opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center text-lg">
                        🧠
                      </div>
                      <div>
                        <div className="text-xs font-black text-slate-900">KING Trivia Quiz</div>
                        <div className="text-[10px] text-blue-700">
                          +{wallet.config.games.quiz.rewardCoins} Coins • {Math.max(0, quizMax - quizPlays)}/{quizMax} plays left
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#1D4ED8]" />
                  </button>

                  {/* Game 3: 3x3 Puzzle */}
                  <button
                    type="button"
                    disabled={!puzzleEnabled}
                    onClick={() => void handleOpenModal('puzzle')}
                    className={`w-full p-2.5 rounded-2xl bg-[#F8FAFC] border border-emerald-200 flex items-center justify-between text-left transition ${
                      puzzleEnabled ? 'hover:bg-[#EFF6FF] cursor-pointer' : 'opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-lg">
                        🧩
                      </div>
                      <div>
                        <div className="text-xs font-black text-slate-900">KING 3x3 Puzzle</div>
                        <div className="text-[10px] text-emerald-700">
                          +{wallet.config.games.puzzle.rewardCoins} Coins • {Math.max(0, puzzleMax - puzzlePlays)}/{puzzleMax} plays left
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-emerald-700" />
                  </button>

                  {/* Game 4: Scratch & Win */}
                  <button
                    type="button"
                    disabled={!scratchEnabled}
                    onClick={() => void handleOpenModal('scratch')}
                    className={`w-full p-2.5 rounded-2xl bg-[#F8FAFC] border border-blue-200 flex items-center justify-between text-left transition ${
                      scratchEnabled ? 'hover:bg-[#EFF6FF] cursor-pointer' : 'opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center text-lg">
                        🎟️
                      </div>
                      <div>
                        <div className="text-xs font-black text-slate-900">Scratch &amp; Win Card</div>
                        <div className="text-[10px] text-[#1D4ED8]">
                          10–50 Coins • {Math.max(0, scratchMax - scratchPlays)}/{scratchMax} card left today
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#1D4ED8]" />
                  </button>

                  {/* Game 5: Memory Match */}
                  <button
                    type="button"
                    disabled={!memoryEnabled}
                    onClick={() => void handleOpenModal('memory')}
                    className={`w-full p-2.5 rounded-2xl bg-[#F8FAFC] border border-blue-200 flex items-center justify-between text-left transition ${
                      memoryEnabled ? 'hover:bg-[#EFF6FF] cursor-pointer' : 'opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center text-lg">
                        🃏
                      </div>
                      <div>
                        <div className="text-xs font-black text-slate-900">Memory Match (12 Cards)</div>
                        <div className="text-[10px] text-[#1D4ED8]">
                          +{wallet.config.games.memory.rewardCoins} Coins • {Math.max(0, memoryMax - memoryPlays)}/{memoryMax} plays left
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#1D4ED8]" />
                  </button>
                </div>
              </div>
            )}

            {/* LUCKY SPIN MODAL */}
            {activeModal === 'spin' && wallet && (
              <div className="text-center space-y-4 py-2">
                <div className="relative w-36 h-36 mx-auto flex items-center justify-center">
                  <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[8px] border-r-[8px] border-t-[14px] border-l-transparent border-r-transparent border-t-[#1D4ED8] drop-shadow" />
                  <div
                    className="w-32 h-32 rounded-full border-4 border-[#1D4ED8] shadow-xl shadow-blue-700/20 transition-transform duration-[1600ms] ease-out flex items-center justify-center bg-white relative overflow-hidden"
                    style={{
                      transform: `rotate(${wheelRotation}deg)`,
                      background:
                        'conic-gradient(#d97706 0deg 60deg, #0e7490 60deg 120deg, #b45309 120deg 180deg, #047857 180deg 240deg, #92400e 240deg 300deg, #1d4ed8 300deg 360deg)',
                    }}
                  >
                    <div className="w-10 h-10 rounded-full bg-[#F8FAFC] border-2 border-[#1D4ED8] flex items-center justify-center text-base">
                      👑
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-black text-slate-900">Spin &amp; Win KING Coins!</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Rewards: {spinSegments.join(' / ')} Coins •{' '}
                    <span className="text-[#1D4ED8] font-bold">{Math.max(0, spinMax - spinPlays)} spins left today</span>
                  </p>
                </div>

                {spinResult !== null && (
                  <div className="p-3 rounded-2xl bg-[#EFF6FF] border border-blue-300 text-[#1D4ED8] text-sm font-black">
                    You won +{spinResult} KING Coins!
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleSpinWheel()}
                  disabled={isSpinning || spinPlays >= spinMax}
                  className="w-full py-3.5 rounded-2xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 text-white font-black text-sm uppercase tracking-wider shadow-lg shadow-blue-700/20 transition active:scale-95 cursor-pointer"
                >
                  {spinPlays >= spinMax
                    ? 'Daily Limit Reached'
                    : isSpinning
                    ? 'Spinning Wheel...'
                    : 'Spin Now'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('arcade')}
                  className="text-xs text-slate-500 hover:text-slate-900 font-bold cursor-pointer"
                >
                  ← Back to Arcade Hub
                </button>
              </div>
            )}

            {/* QUIZ MODAL */}
            {activeModal === 'quiz' && wallet && (() => {
              const themeStyles = getQuizThemeStyles(quizTheme);
              return (
                <div className={`p-4 sm:p-5 rounded-3xl border transition-all ${themeStyles.card} space-y-4`}>
                  {/* Theme Selector Pills */}
                  <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
                    {quizThemesList.map((th) => (
                      <button
                        key={th.key}
                        type="button"
                        onClick={() => setQuizTheme(th.key)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black shrink-0 transition cursor-pointer ${
                          quizTheme === th.key
                            ? 'bg-[#1D4ED8] text-white shadow-sm'
                            : 'bg-white/60 hover:bg-white text-slate-600 border border-slate-200'
                        }`}
                      >
                        {th.label}
                      </button>
                    ))}
                  </div>

                  {/* Professional Game HUD */}
                  <div className="flex items-center justify-between bg-black/5 dark:bg-white/5 backdrop-blur-sm px-3.5 py-2.5 rounded-2xl border border-black/10 dark:border-white/10">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black text-xs shadow-md">
                        👑
                      </div>
                      <div>
                        <div className="text-[10px] font-extrabold uppercase tracking-widest opacity-70">KING TRIVIA</div>
                        <div className="text-xs font-black">Daily Challenge</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-xs font-black">
                      <span className="px-2.5 py-1 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 flex items-center gap-1">
                        🪙 +{wallet.config.games.quiz.rewardCoins}
                      </span>
                      <span className="opacity-75">
                        Plays: {quizPlays}/{quizMax}
                      </span>
                    </div>
                  </div>

                  {quizLoading ? (
                    <div className="py-12 text-center space-y-2">
                      <Loader2 className={`w-8 h-8 animate-spin mx-auto ${themeStyles.accent}`} />
                      <p className="text-xs font-bold opacity-75">Loading Roman Urdu trivia question...</p>
                    </div>
                  ) : quizChallenge ? (
                    <div className="space-y-4">
                      {/* Question Container Card */}
                      <div className={`p-4 sm:p-5 rounded-3xl border ${themeStyles.questionBox} shadow-lg relative overflow-hidden`}>
                        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-xl pointer-events-none" />
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-600/10 text-blue-700">
                            Roman Urdu Quiz
                          </span>
                          <span className="text-[10px] font-extrabold opacity-70">
                            Attempt {quizPlays + 1} of {quizMax}
                          </span>
                        </div>
                        <h4 className="text-sm sm:text-base font-black leading-snug tracking-tight text-left" dir="ltr">
                          {quizChallenge.question}
                        </h4>
                      </div>

                      {/* Four Answer Cards (Game Tiles) */}
                      <div className="space-y-2.5">
                        {quizChallenge.options.map((opt, idx) => {
                          const isPicked = quizSelected === idx;
                          const isRight = quizCorrectIndex === idx;
                          let tileCls = themeStyles.optionDefault;
                          let badgeCls = 'bg-blue-600 text-white';
                          let animCls = '';

                          if (quizSelected !== null) {
                            if (isRight) {
                              tileCls = 'bg-emerald-500 text-white border-emerald-600 shadow-lg ring-2 ring-emerald-300 font-black';
                              badgeCls = 'bg-white text-emerald-700';
                              animCls = 'animate-bounce';
                            } else if (isPicked && !quizWon) {
                              tileCls = 'bg-rose-500 text-white border-rose-600 shadow-lg font-black animate-shake';
                              badgeCls = 'bg-white text-rose-700';
                            } else {
                              tileCls = 'opacity-50 bg-slate-200/50 border-slate-300 text-slate-500';
                            }
                          }

                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={quizSelected !== null || busyAction === 'quiz_submit'}
                              onClick={() => void handleQuizSubmit(idx)}
                              className={`w-full p-3.5 sm:p-4 rounded-2xl flex items-center justify-between gap-3 border transition-all duration-200 cursor-pointer active:scale-[0.98] ${tileCls} ${animCls}`}
                              dir="ltr"
                            >
                              <span className="text-xs sm:text-sm font-bold text-left flex-1 leading-relaxed">
                                {opt}
                              </span>
                              <span className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center shrink-0 shadow-sm ${badgeCls}`}>
                                {String.fromCharCode(65 + idx)}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Results & Feedback */}
                      {quizWon !== null && (
                        <div className="space-y-3 pt-2 animate-in fade-in zoom-in-95 duration-200">
                          <div
                            className={`p-4 rounded-2xl text-xs sm:text-sm font-black text-center shadow-md ${
                              quizWon
                                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border border-emerald-400 shadow-emerald-500/20'
                                : 'bg-gradient-to-r from-rose-600 to-red-600 text-white border border-rose-400 shadow-rose-500/20'
                            }`}
                          >
                            {quizWon
                              ? `Sahi Jawab! +${wallet.config.games.quiz.rewardCoins} KING Coins aapke wallet mein add ho gaye hain!`
                              : 'Ghalat Jawab! Agar daily plays baqi hain toh next question try karen.'}
                          </div>

                          {quizPlays < quizMax && (
                            <button
                              type="button"
                              onClick={() => void loadNewQuizQuestion()}
                              className={`w-full py-3.5 rounded-2xl font-black text-xs sm:text-sm cursor-pointer transition shadow-lg active:scale-95 ${themeStyles.button}`}
                            >
                              Next Question (Agla Sawal) 🚀
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-8 text-center rounded-3xl border border-rose-500/30 space-y-3 bg-rose-50/50">
                      <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto font-black">
                        ⏳
                      </div>
                      <p className="text-xs sm:text-sm font-black text-rose-700">Daily limit reach ho chuki hai ya question unavailable hai.</p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveModal('arcade')}
                    className="w-full text-center text-xs text-slate-500 hover:text-slate-900 font-bold cursor-pointer pt-2"
                  >
                    ← Back to Arcade Hub
                  </button>
                </div>
              );
            })()}

            {/* PUZZLE MODAL */}
            {activeModal === 'puzzle' && wallet && (
              <div className="space-y-4 text-center">
                <div className="flex items-center justify-between text-[10px] text-emerald-700 font-bold uppercase tracking-wider">
                  <span>Reward: +{wallet.config.games.puzzle.rewardCoins} Coins</span>
                  <span>Moves: {puzzleMoves.length} • {Math.max(0, puzzleMax - puzzlePlays)} left</span>
                </div>
                <p className="text-xs text-slate-600">Slide tiles in numerical order (1 to 8) to solve!</p>

                {puzzleLoading ? (
                  <div className="h-44 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-emerald-700" />
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 w-44 h-44 mx-auto bg-slate-100 p-2 rounded-2xl border border-slate-200">
                    {puzzleTiles.map((tile, idx) => (
                      <button
                        key={`puz-tile-${idx}`}
                        type="button"
                        onClick={() => void handlePuzzleClick(idx)}
                        className={`rounded-xl font-black text-sm flex items-center justify-center transition ${
                          tile === 0
                            ? 'bg-transparent'
                            : 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-md active:scale-95 cursor-pointer'
                        }`}
                      >
                        {tile !== 0 ? tile : ''}
                      </button>
                    ))}
                  </div>
                )}

                {puzzleCompleted && (
                  <div className="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-700 text-xs font-black">
                    Puzzle Solved in {puzzleMoves.length} moves!
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void startNewPuzzle()}
                    className="flex-1 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Reset Board
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModal('arcade')}
                    className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
                  >
                    Arcade Hub
                  </button>
                </div>
              </div>
            )}

            {/* SCRATCH & WIN MODAL */}
            {activeModal === 'scratch' && wallet && (
              <div className="space-y-4 text-center">
                <div className="flex items-center justify-between text-[10px] text-[#1D4ED8] font-bold uppercase tracking-wider">
                  <span>Scratch 3+ tiles to reveal prize</span>
                  <span>{Math.max(0, scratchMax - scratchPlays)} card left</span>
                </div>

                {scratchLoading ? (
                  <div className="h-44 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8]" />
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 w-48 h-48 mx-auto bg-[#F8FAFC] p-2 rounded-2xl border-2 border-yellow-500/50">
                    {Array.from({ length: 9 }, (_, idx) => {
                      const isScratched = scratchedCells.includes(idx);
                      const symbol = scratchRevealedSymbols[idx];
                      return (
                        <button
                          key={`scratch-${idx}`}
                          type="button"
                          onClick={() => handleScratchCell(idx)}
                          className={`rounded-xl font-black text-xs flex items-center justify-center transition border ${
                            isScratched
                              ? 'bg-[#EFF6FF] border-blue-400 text-[#1D4ED8]'
                              : 'bg-gradient-to-br from-blue-50 to-slate-100 border-blue-200 text-slate-500 hover:border-[#1D4ED8] cursor-pointer'
                          }`}
                        >
                          {symbol ? symbol.replace(/_/g, ' ') : isScratched ? '✨' : '?'}
                        </button>
                      );
                    })}
                  </div>
                )}

                {scratchWonCoins !== null ? (
                  <div className="p-3 rounded-2xl bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] text-xs font-black">
                    Congratulations! +{scratchWonCoins} KING Coins Credited!
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleClaimScratch()}
                    disabled={scratchedCells.length < 3 || busyAction === 'scratch_claim'}
                    className={`w-full py-3 rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg transition ${
                      scratchedCells.length >= 3
                        ? 'bg-[#1D4ED8] text-white hover:brightness-110 cursor-pointer active:scale-95'
                        : 'bg-slate-100 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {busyAction === 'scratch_claim'
                      ? 'Verifying Card...'
                      : scratchedCells.length >= 3
                      ? 'Claim Scratch Reward'
                      : `Scratch ${3 - scratchedCells.length} more tile(s)`}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActiveModal('arcade')}
                  className="w-full text-center text-xs text-slate-500 hover:text-slate-900 font-bold cursor-pointer"
                >
                  ← Back to Arcade Hub
                </button>
              </div>
            )}

            {/* MEMORY MATCH MODAL */}
            {activeModal === 'memory' && wallet && (
              <div className="space-y-4 text-center">
                {/* Header Info Bar */}
                <div className="bg-gradient-to-r from-purple-900/10 via-indigo-950/10 to-purple-900/10 p-3 rounded-2xl border border-purple-200 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-black">
                      🃏
                    </span>
                    <div className="text-left">
                      <div className="font-black text-slate-900">Memory Match</div>
                      <div className="text-[10px] text-purple-700 font-bold">
                        Reward: +{wallet.config.games.memory.rewardCoins} Coins
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-slate-900">Moves: {memoryMoves}</div>
                    <div className="text-[10px] text-slate-500 font-bold">
                      Matched: {memoryMatchedIndices.length / 2} / 6 pairs
                    </div>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="space-y-1 px-1">
                  <div className="flex justify-between text-[10px] font-bold text-slate-500">
                    <span>Progress</span>
                    <span>{Math.round(((memoryMatchedIndices.length / 2) / 6) * 100)}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                    <div
                      className="h-full bg-gradient-to-r from-purple-600 to-indigo-600 rounded-full transition-all duration-300"
                      style={{ width: `${((memoryMatchedIndices.length / 2) / 6) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Game Board Grid (Larger & Responsive) */}
                {memoryLoading && Object.keys(memoryCardsMap).length === 0 ? (
                  <div className="h-56 flex items-center justify-center bg-slate-50 rounded-3xl border border-slate-200">
                    <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2.5 w-full max-w-[340px] mx-auto bg-gradient-to-b from-slate-900 to-indigo-950 p-3.5 rounded-3xl shadow-xl border border-purple-500/30">
                    {Array.from({ length: 12 }, (_, idx) => {
                      const isFlipped = memoryFlippedIndices.includes(idx);
                      const isMatched = memoryMatchedIndices.includes(idx);
                      const symbol = memoryCardsMap[idx];
                      const symStyle = symbol ? MEMORY_SYMBOL_MAP[symbol] : null;

                      return (
                        <button
                          key={`mem-${idx}`}
                          type="button"
                          onClick={() => void handleMemoryCardClick(idx)}
                          disabled={isMatched || isFlipped || memoryLoading}
                          className={`h-20 sm:h-22 rounded-2xl font-black text-2xl sm:text-3xl flex flex-col items-center justify-center transition-all duration-300 transform cursor-pointer select-none relative overflow-hidden ${
                            isMatched
                              ? 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white border-2 border-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.5)] scale-95'
                              : isFlipped
                              ? `bg-gradient-to-br ${symStyle?.bg || 'from-purple-600 to-indigo-600'} text-white border-2 ${symStyle?.border || 'border-purple-300'} ${symStyle?.glow || 'shadow-lg'} scale-105`
                              : 'bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 text-purple-300 hover:border-purple-400 hover:scale-[1.02] shadow-md active:scale-95'
                          }`}
                        >
                          {isMatched || isFlipped ? (
                            <span className="drop-shadow-md animate-in zoom-in-50 duration-200">
                              {symStyle?.emoji || '👑'}
                            </span>
                          ) : (
                            <div className="flex flex-col items-center justify-center">
                              <span className="text-xs font-black text-purple-400 tracking-wider">KING</span>
                              <span className="text-base text-purple-200/70">✦</span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Completion Celebration Card */}
                {memoryCompleted && (
                  <div className="p-4 rounded-3xl bg-gradient-to-br from-purple-900 via-indigo-900 to-slate-900 text-white border border-purple-400 shadow-2xl space-y-2 animate-in zoom-in-95 duration-300">
                    <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 text-2xl flex items-center justify-center mx-auto shadow-lg shadow-amber-400/30">
                      👑
                    </div>
                    <h4 className="text-base font-black tracking-wide">Board Cleared Successfully!</h4>
                    <p className="text-xs text-purple-200">
                      Completed in <span className="font-mono font-bold text-white">{memoryMoves}</span> moves. Verified reward added to your wallet!
                    </p>
                    <div className="pt-1 text-sm font-black text-amber-300">
                      +{wallet.config.games.memory.rewardCoins} KING Coins Claimed
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void startNewMemoryGame()}
                    className="flex-1 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-black text-slate-700 transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>New Board</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModal('arcade')}
                    className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-xs font-black text-white shadow-lg shadow-purple-600/25 transition active:scale-95 cursor-pointer"
                  >
                    Arcade Hub
                  </button>
                </div>
              </div>
            )}

            {/* 4. MISSIONS MODAL (Daily & Weekly Tabs) */}
            {activeModal === 'missions' && wallet && (
              <div className="space-y-3">
                <div className="flex bg-[#F8FAFC] p-1 rounded-xl border border-slate-200 gap-1">
                  <button
                    type="button"
                    onClick={() => setMissionTab('daily')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                      missionTab === 'daily' ? 'bg-[#1D4ED8] text-white font-black' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Daily Missions
                  </button>
                  <button
                    type="button"
                    onClick={() => setMissionTab('weekly')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition ${
                      missionTab === 'weekly' ? 'bg-[#1D4ED8] text-white font-black' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    Weekly Missions
                  </button>
                </div>

                <div className="space-y-2">
                  {wallet.config.missions
                    .filter((m) => (missionTab === 'weekly' ? m.period === 'weekly' : m.period !== 'weekly'))
                    .map((m) => {
                      const isCompleted =
                        m.period === 'weekly'
                          ? wallet.completedMissionsWeekly?.includes(m.id)
                          : wallet.completedMissionsToday?.includes(m.id);
                      const isVerified =
                        m.period === 'weekly'
                          ? wallet.verifiedMissionsWeekly?.includes(m.id)
                          : wallet.verifiedMissionsToday?.includes(m.id);

                      return (
                        <div
                          key={m.id}
                          className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-black text-slate-900">{m.title}</div>
                            <div className="text-[10px] text-slate-500">{m.desc}</div>
                            <div className="text-[10px] font-bold text-[#1D4ED8] mt-1">+{m.coins} Coins</div>
                          </div>

                          {isCompleted ? (
                            <span className="px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-[11px] flex items-center gap-1 shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Claimed
                            </span>
                          ) : isVerified ? (
                            <button
                              type="button"
                              disabled={busyAction === `mission_${m.id}`}
                              onClick={() => void handleCompleteMission(m.id)}
                              className="px-3 py-1.5 rounded-xl bg-[#1D4ED8] text-white font-black text-xs transition cursor-pointer shrink-0 shadow-md"
                            >
                              {busyAction === `mission_${m.id}` ? '...' : 'Claim'}
                            </button>
                          ) : m.id === 'share_shop' ? (
                            <button
                              type="button"
                              disabled={busyAction === 'track_share'}
                              onClick={() => void handleTrackShareMission()}
                              className="px-3 py-1.5 rounded-xl bg-[#EFF6FF] border border-blue-200 text-blue-700 hover:bg-[#1D4ED8] hover:text-white font-bold text-xs transition cursor-pointer shrink-0 flex items-center gap-1"
                            >
                              <Share2 className="w-3 h-3" /> Share
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveModal(
                                  m.id.includes('quiz')
                                    ? 'quiz'
                                    : m.id.includes('checkin')
                                    ? 'streak'
                                    : 'arcade'
                                );
                              }}
                              className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-300 text-slate-600 hover:border-[#1D4ED8] font-bold text-xs transition cursor-pointer shrink-0"
                            >
                              Go Do It
                            </button>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            {/* 5. VIP LOYALTY MODAL (Verified Purchases Only) */}
            {activeModal === 'vip' && wallet && vipProfile && (
              <div className="space-y-4">
                <div
                  className={`p-4 rounded-3xl bg-gradient-to-br border shadow-xl ${getTierColor(vipProfile.tier)}`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[10px] uppercase font-bold tracking-widest text-white/70">ROYAL VIP TIER</div>
                      <div className="text-xl font-black text-white flex items-center gap-1.5 mt-0.5">
                        <Crown className="w-5 h-5 text-[#1D4ED8]" />
                        {vipProfile.tierLabel}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-black text-slate-900">+{vipProfile.multiplierPercent}% Bonus</div>
                      <div className="text-[10px] text-white/80">Coins on check-in &amp; games</div>
                    </div>
                  </div>

                  {/* Progress to next tier */}
                  {vipProfile.nextTier && (
                    <div className="mt-3 pt-3 border-t border-white/20 space-y-1">
                      <div className="flex justify-between text-[10px] font-bold text-slate-900">
                        <span>Next: {vipProfile.nextTierLabel}</span>
                        <span>Rs. {vipProfile.amountToNextTier.toLocaleString()} remaining</span>
                      </div>
                      <div className="w-full h-2 bg-white/20 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-white rounded-full transition-all"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round((vipProfile.verifiedSpendTotal / Math.max(1, vipProfile.nextTierMinSpend)) * 100)
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Transparent Notice */}
                <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-1 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-slate-600">
                    <Shield className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                    Verified Order Integrity
                  </div>
                  <p className="text-[10px] text-slate-500">
                    VIP Loyalty spend is counted strictly from orders manually verified as paid by Super Admin. Opening
                    WhatsApp or earning Coins does not increase VIP spend.
                  </p>
                  <div className="text-[10px] text-[#1D4ED8] font-bold">
                    Lifetime Verified Spend: Rs. {vipProfile.verifiedSpendTotal.toLocaleString()} ({vipProfile.verifiedOrderCount} Orders)
                  </div>
                </div>

                {/* Tier Thresholds Overview */}
                <div className="space-y-1.5">
                  <h4 className="text-xs font-black text-slate-600 uppercase tracking-wider">All VIP Tiers</h4>
                  <div className="space-y-1">
                    {vipTiersOrder.map((tId) => {
                      const cfg = vipTiers?.[tId];
                      if (!cfg) return null;
                      const isCurrent = vipProfile.tier === tId;
                      return (
                        <div
                          key={tId}
                          className={`p-2 rounded-xl border flex items-center justify-between text-xs ${
                            isCurrent
                              ? 'bg-[#EFF6FF] border-[#1D4ED8] text-slate-900 font-bold'
                              : 'bg-[#F8FAFC] border-slate-200 text-slate-500'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <Crown
                              className={`w-3.5 h-3.5 ${
                                tId === 'diamond'
                                  ? 'text-[#1D4ED8]'
                                  : tId === 'platinum'
                                  ? 'text-slate-600'
                                  : tId === 'gold'
                                  ? 'text-[#1D4ED8]'
                                  : 'text-amber-700'
                              }`}
                            />
                            <span>{cfg.label}</span>
                          </div>
                          <div className="text-right">
                            <span className="font-mono text-[11px] text-[#1D4ED8]">
                              {cfg.minSpend > 0 ? `Rs. ${cfg.minSpend.toLocaleString()}` : 'Free Entry'}
                            </span>
                            <span className="text-[10px] text-slate-500 ml-1">+{cfg.multiplierPercent}%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 6. ACHIEVEMENTS MODAL */}
            {activeModal === 'achievements' && wallet && (
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  Unlock one-time royal achievements to claim lump-sum KING Coin rewards.
                </p>

                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {wallet.achievements.map((ach) => (
                    <div
                      key={ach.id}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                        ach.claimed
                          ? 'bg-slate-100 border-slate-200 opacity-70'
                          : ach.unlocked
                          ? 'bg-[#EFF6FF] border-blue-300'
                          : 'bg-[#F8FAFC] border-slate-200'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-center shrink-0 mt-0.5">
                          {getAchievementIcon(ach.icon)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-black text-slate-900 truncate">{ach.title}</div>
                          <div className="text-[10px] text-slate-500 leading-tight">{ach.desc}</div>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden max-w-[120px]">
                              <div
                                className="h-full bg-[#1D4ED8] rounded-full"
                                style={{
                                  width: `${Math.min(100, Math.round((ach.progress / Math.max(1, ach.target)) * 100))}%`,
                                }}
                              />
                            </div>
                            <span className="text-[9px] font-mono text-slate-500">
                              {ach.progress}/{ach.target}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <div className="text-xs font-black text-[#1D4ED8]">+{ach.rewardCoins}</div>
                        {ach.claimed ? (
                          <span className="text-[9px] font-bold text-emerald-700">Claimed</span>
                        ) : ach.unlocked ? (
                          <button
                            type="button"
                            disabled={busyAction === `ach_${ach.id}`}
                            onClick={() => void handleClaimAchievement(ach.id)}
                            className="mt-1 px-2.5 py-1 rounded-lg bg-[#1D4ED8] text-white font-black text-[10px] uppercase cursor-pointer"
                          >
                            {busyAction === `ach_${ach.id}` ? '...' : 'Claim'}
                          </button>
                        ) : (
                          <span className="text-[9px] text-slate-500">Locked</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 7. LEADERBOARD MODAL (Multi-Mode + Privacy Opt-Out) */}
            {activeModal === 'leaderboard' && (
              <div className="space-y-3">
                {/* 3 Tabs: Weekly, Daily, VIP */}
                <div className="flex bg-[#F8FAFC] p-1 rounded-xl border border-slate-200 gap-1">
                  {(['weekly', 'daily', 'vip'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => void loadLeaderboardForMode(m)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer transition ${
                        leaderboardMode === m
                          ? 'bg-purple-600 text-white font-black shadow'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {m === 'vip' ? 'VIP Rankings' : `${m} Coins`}
                    </button>
                  ))}
                </div>

                {/* Privacy Toggle Banner */}
                {user && wallet && (
                  <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-slate-600">
                      {wallet.leaderboardOptOut ? (
                        <EyeOff className="w-3.5 h-3.5 text-rose-600" />
                      ) : (
                        <Eye className="w-3.5 h-3.5 text-emerald-700" />
                      )}
                      <span>Leaderboard Visibility</span>
                    </div>
                    <button
                      type="button"
                      disabled={busyAction === 'privacy_toggle'}
                      onClick={() => void handleToggleLeaderboardPrivacy()}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition ${
                        wallet.leaderboardOptOut
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {wallet.leaderboardOptOut ? 'Hidden (Opt-Out)' : 'Visible (Public)'}
                    </button>
                  </div>
                )}

                {leaderboardLoading ? (
                  <div className="p-6 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8] mx-auto" />
                  </div>
                ) : leaderboardError ? (
                  <div className="p-5 text-center bg-rose-950/30 rounded-2xl border border-rose-200 space-y-2">
                    <p className="text-xs font-bold text-rose-700">{leaderboardError}</p>
                    <button
                      type="button"
                      onClick={() => void loadLeaderboardForMode(leaderboardMode)}
                      className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-[11px] font-black cursor-pointer"
                    >
                      Retry Leaderboard
                    </button>
                  </div>
                ) : leaderboard.length === 0 ? (
                  <div className="p-6 text-center bg-[#F8FAFC] rounded-2xl border border-slate-200 space-y-1">
                    <Trophy className="w-6 h-6 text-[#1D4ED8] mx-auto opacity-70" />
                    <p className="text-xs font-bold text-slate-900">No entries on this board yet</p>
                    <p className="text-[10px] text-slate-500">Be the first to claim a spot!</p>
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                    {leaderboard.map((entry) => (
                      <div
                        key={`${entry.rank}-${entry.nickname}`}
                        className={`p-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                          entry.rank === 1
                            ? 'bg-[#EFF6FF] border-blue-300'
                            : entry.rank === 2
                            ? 'bg-slate-400/10 border-slate-400/40'
                            : entry.rank === 3
                            ? 'bg-orange-600/10 border-orange-500/40'
                            : 'bg-[#F8FAFC] border-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-black shrink-0 ${
                              entry.rank === 1
                                ? 'bg-[#1D4ED8] text-white'
                                : entry.rank === 2
                                ? 'bg-slate-300 text-slate-900'
                                : entry.rank === 3
                                ? 'bg-orange-400 text-slate-900'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {entry.rank}
                          </span>
                          <span className="font-bold text-slate-900 truncate">{entry.nickname}</span>
                        </div>

                        <div className="text-right shrink-0">
                          {leaderboardMode === 'vip' ? (
                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#1D4ED8] border border-blue-200 uppercase">
                              {entry.vipTierLabel || entry.vipTier} VIP
                            </span>
                          ) : (
                            <span className="font-black text-[#1D4ED8]">
                              {(entry.coins || entry.weeklyCoins || entry.dailyCoins || 0).toLocaleString()} Coins
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 8. REDEEM REWARDS MODAL */}
            {activeModal === 'redeem' && wallet && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600">Available Balance:</span>
                  <span className="font-black text-[#1D4ED8]">{wallet.balance.toLocaleString()} Coins</span>
                </div>

                <div className="space-y-2">
                  {wallet.config.rewardsCatalog.map((r) => {
                    const hasActiveSameReward = wallet.coupons.some(
                      (c) => c.rewardId === r.id && (c.status === 'active' || c.status === 'reserved')
                    );
                    const canAfford = !rewardsPaused && !hasActiveSameReward && wallet.balance >= r.cost;
                    return (
                      <div
                        key={r.id}
                        className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-900">{r.title}</div>
                          <div className="text-[10px] text-slate-500">{r.desc}</div>
                          <div className="flex flex-wrap items-center gap-x-2 text-[10px] mt-1">
                            <span className="font-black text-[#1D4ED8]">{r.cost} Coins</span>
                            {(r.minOrderAmount ?? 0) > 0 && (
                              <span className="text-blue-700 font-bold">
                                • Min Rs. {(r.minOrderAmount ?? 0).toLocaleString()}
                              </span>
                            )}
                            <span className="text-slate-500">• Valid {r.expiryDays ?? 30}d</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canAfford || busyAction === `redeem_${r.id}`}
                          onClick={() => void handleRedeem(r.id)}
                          className={`px-3 py-1.5 rounded-xl font-bold text-xs transition shrink-0 ${
                            canAfford
                              ? 'bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-600 hover:text-white cursor-pointer'
                              : 'bg-slate-100 border border-slate-200 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {busyAction === `redeem_${r.id}`
                            ? '...'
                            : hasActiveSameReward
                            ? 'Active'
                            : canAfford
                            ? 'Redeem'
                            : 'Low Coins'}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* User's Vouchers */}
                {wallet.coupons.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-200">
                    <h4 className="text-xs font-black text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Ticket className="w-3.5 h-3.5" />
                      My Vouchers
                    </h4>
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {wallet.coupons.map((c) => (
                        <div
                          key={c.id}
                          className="p-2.5 rounded-xl bg-[#F8FAFC] border border-emerald-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-slate-900 truncate">{c.title}</div>
                            <div className="text-[10px] font-mono text-[#1D4ED8] font-bold truncate">{c.code}</div>
                            <div className="text-[9px] text-slate-500 truncate">
                              {(c.minOrderAmount ?? 0) > 0 ? `Min Rs. ${c.minOrderAmount}` : 'No min order'}
                              {c.expiresAt ? ` • Exp ${new Date(c.expiresAt).toLocaleDateString()}` : ''}
                              {c.orderRef ? ` • Order ${c.orderRef}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase ${
                                c.status === 'active'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : c.status === 'reserved'
                                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {c.status}
                            </span>
                            {c.status === 'active' && (
                              <button
                                type="button"
                                onClick={() => handleCopyCoupon(c.code)}
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#1D4ED8] cursor-pointer"
                                title="Copy voucher code"
                              >
                                {copiedCode === c.code ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
