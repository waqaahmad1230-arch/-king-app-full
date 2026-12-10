import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  ArrowLeft,
  LayoutDashboard,
  Users,
  Shield,
  Gamepad2,
  ShoppingBag,
  Coins,
  Sparkles,
  Settings,
  Palette,
  Image as ImageIcon,
  Type,
  Plus,
  Loader2,
  Globe,
  CheckCircle2,
  Check,
  XCircle,
  Clock,
  ExternalLink,
  ShieldAlert,
  AlertCircle,
  Play,
  EyeOff,
  Trash2,
  Film,
  Eye,
  Menu,
  Search,
  Copy,
  ChevronRight,
  Lock,
  Crown,
  Key,
  Smartphone,
} from 'lucide-react';
import {
  collection,
  addDoc,
  Timestamp,
  getDocs,
  getCountFromServer,
  onSnapshot,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { UserGameUploadsComponent } from './UserGameUploadsComponent';
import { CatalogAdminSection } from './CatalogAdminSection';
import { MobileCatalogAdminSection } from './MobileCatalogAdminSection';
import { SpecialOffersAdminSection } from './SpecialOffersAdminSection';
import {
  KingShopAdminSection,
  type KingShopAdminTab,
  type KingShopSettingsActionsHandle,
} from './KingShopAdminSection';
import { AdminAiModelManagerSection } from './AdminAiModelManagerSection';
import { KingPlayAdminSection } from './KingPlayAdminSection';
import { BrandShowcaseAdminSection } from './BrandShowcaseAdminSection';
import { getStoredShowcaseEntries, saveStoredShowcaseEntries } from '../utils/brandShowcaseStorage';
import { discoverAndQueueTrendingGames } from '../services/dailyGameSync';
import { subscribeCatalogProducts } from '../services/catalogService';
import {
  fetchKingShopAdminOverview,
  type KingShopAdminOverview,
} from '../services/kingShopFrontendService';
import {
  fetchAdminAiState,
  type AdminAiManagerState,
} from '../services/postAiService';
import {
  AUTHORIZED_ADMIN_EMAIL,
  deleteFeedItem,
  deleteGameFromCatalog,
  isGameApprovedAndPublished,
  setGameModerationStatus,
  setUserPostStatus,
  setVideoPublicationStatus,
  subscribeAllUserPostsForAdmin,
  subscribeAllVideosForAdmin,
} from '../services/centralContentService';
import { UserPost } from '../types/content';

export type AdminSectionId =
  | 'dashboard'
  | 'users'
  | 'moderation'
  | 'games'
  | 'shop'
  | 'mobile_catalog'
  | 'rewards'
  | 'play'
  | 'ai'
  | 'settings';

type GamesHubSubTab = 'catalog' | 'add' | 'submissions';
type ShopSectionSubTab = 'products' | 'special_offers' | 'brand_showcases' | Exclude<KingShopAdminTab, 'settings'>;

interface AdminNavItem {
  id: AdminSectionId;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortDesc: 'Overview & real-time stats',
    icon: LayoutDashboard,
  },
  {
    id: 'users',
    label: 'Users',
    shortDesc: 'Registered accounts directory',
    icon: Users,
  },
  {
    id: 'moderation',
    label: 'Content Moderation',
    shortDesc: 'User photos & uploaded videos',
    icon: Film,
  },
  {
    id: 'games',
    label: 'Games Hub',
    shortDesc: 'Discovery, catalog & uploads',
    icon: Gamepad2,
  },
  {
    id: 'shop',
    label: 'KING SHOP',
    shortDesc: 'Products, orders, VIP & wallet',
    icon: ShoppingBag,
  },
  {
    id: 'mobile_catalog',
    label: 'Mobile Master Catalog',
    shortDesc: '55 verified models & bulk import',
    icon: Smartphone,
  },
  {
    id: 'rewards',
    label: 'Coins & VIP Rewards',
    shortDesc: 'Streak, limits, games & missions',
    icon: Coins,
  },
  {
    id: 'play',
    label: 'KING PLAY',
    shortDesc: 'Practice allowlist & SSV health',
    icon: Play,
  },
  {
    id: 'ai',
    label: 'KING AI',
    shortDesc: 'Gemini, fal.ai keys & models',
    icon: Sparkles,
  },
  {
    id: 'settings',
    label: 'Settings & Security',
    shortDesc: 'Theme, auth status & audit logs',
    icon: Settings,
  },
];

interface SecretAdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onGameAdded?: () => void;
}

export default function SecretAdminPanel({
  isOpen,
  onClose,
  onGameAdded,
}: SecretAdminPanelProps) {
  const { user, loginWithGoogle } = useAuth();
  const isSuperAdminAuthed =
    user?.email === AUTHORIZED_ADMIN_EMAIL && user?.emailVerified === true;

  // Navigation State
  const [activeSection, setActiveSection] = useState<AdminSectionId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [gamesHubTab, setGamesHubTab] = useState<GamesHubSubTab>('catalog');
  const [shopSubTab, setShopSubTab] = useState<ShopSectionSubTab>('products');

  // Shared Domain Data State (Real Firestore & Backend Data Only)
  const [users, setUsers] = useState<any[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [allGames, setAllGames] = useState<any[]>([]);
  const [gamesFilterTab, setGamesFilterTab] = useState<'pending' | 'approved' | 'hidden'>('pending');
  const [isLoadingGames, setIsLoadingGames] = useState(false);
  const [gamesError, setGamesError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [failedThumbs, setFailedThumbs] = useState<Record<string, boolean>>({});
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [previewModalGame, setPreviewModalGame] = useState<any | null>(null);

  // User Game Submissions real stats & aggregate count (loaded on panel open)
  const [userUploadCount, setUserUploadCount] = useState<number | null>(null);
  const [userUploadStats, setUserUploadStats] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  });
  const userSubmissionsLiveSyncedRef = useRef(false);

  // Unsaved Coins & VIP Rewards protection state
  const [hasUnsavedRewardsChanges, setHasUnsavedRewardsChanges] = useState(false);
  const rewardsActionsRef = useRef<KingShopSettingsActionsHandle | null>(null);
  const [pendingRewardsLeave, setPendingRewardsLeave] = useState<
    | { type: 'section'; targetSection: AdminSectionId }
    | { type: 'close' }
    | null
  >(null);
  const [rewardsLeaveSaving, setRewardsLeaveSaving] = useState(false);

  // Destructive action confirmation state (photos, videos, games)
  const [pendingDeleteContent, setPendingDeleteContent] = useState<
    | { type: 'photo'; id: string; label: string }
    | { type: 'video'; id: string; label: string }
    | { type: 'game'; id: string; label: string }
    | null
  >(null);
  const [deletingContentBusy, setDeletingContentBusy] = useState(false);

  // User Content Moderation State
  const [adminUserPosts, setAdminUserPosts] = useState<UserPost[]>([]);
  const [adminVideos, setAdminVideos] = useState<any[]>([]);
  const [contentModTab, setContentModTab] = useState<'photos' | 'videos'>('photos');
  const [contentStatusFilter, setContentStatusFilter] = useState<'all' | 'published' | 'hidden'>('all');
  const [moderatingContentId, setModeratingContentId] = useState<string | null>(null);

  // Catalog, Shop Overview & AI Summary State (shared cleanly across sections)
  const [productsCount, setProductsCount] = useState<number | null>(null);
  const [shopOverview, setShopOverview] = useState<KingShopAdminOverview | null>(null);
  const [aiStateSummary, setAiStateSummary] = useState<AdminAiManagerState | null>(null);

  // Theme state (Settings & Security)
  const [selectedColor, setSelectedColor] = useState<string>(
    localStorage.getItem('king_theme') || '#00e5ff'
  );
  const [profileBg, setProfileBg] = useState<string>(
    localStorage.getItem('king_profile_bg') || ''
  );
  const [fontStyle, setFontStyle] = useState<string>(
    localStorage.getItem('king_font') || 'sans'
  );

  // Add Game Form State
  const [gameLink, setGameLink] = useState('');
  const [gameName, setGameName] = useState('');
  const [fetchedImage, setFetchedImage] = useState<string>('');
  const [detectedTitle, setDetectedTitle] = useState<string>('');
  const [isFetchingPreview, setIsFetchingPreview] = useState(false);
  const [isSavingGame, setIsSavingGame] = useState(false);

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  }, []);

  const handleUserUploadStatsChange = useCallback(
    (stats: { total: number; pending: number; approved: number; rejected: number }) => {
      userSubmissionsLiveSyncedRef.current = true;
      setUserUploadStats(stats);
      setUserUploadCount(stats.total);
    },
    []
  );

  const navigateToSection = (section: AdminSectionId) => {
    if (section === activeSection) {
      setMobileMenuOpen(false);
      return;
    }
    if (activeSection === 'rewards' && hasUnsavedRewardsChanges) {
      setMobileMenuOpen(false);
      setPendingRewardsLeave({ type: 'section', targetSection: section });
      return;
    }
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const requestClosePanel = () => {
    if (activeSection === 'rewards' && hasUnsavedRewardsChanges) {
      setMobileMenuOpen(false);
      setPendingRewardsLeave({ type: 'close' });
      return;
    }
    onClose();
  };

  useEffect(() => {
    if (!isOpen) {
      setHasUnsavedRewardsChanges(false);
      setPendingRewardsLeave(null);
      setRewardsLeaveSaving(false);
      setPendingDeleteContent(null);
      setDeletingContentBusy(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || activeSection !== 'rewards' || !hasUnsavedRewardsChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isOpen, activeSection, hasUnsavedRewardsChanges]);

  // Load real user_uploaded_games aggregate count once on panel open (no duplicate snapshot listener)
  useEffect(() => {
    if (!isOpen || !isSuperAdminAuthed) {
      userSubmissionsLiveSyncedRef.current = false;
      setUserUploadCount(null);
      setUserUploadStats({ total: 0, pending: 0, approved: 0, rejected: 0 });
      return;
    }

    let cancelled = false;
    getCountFromServer(collection(db, 'user_uploaded_games'))
      .then((snap) => {
        if (cancelled || userSubmissionsLiveSyncedRef.current) return;
        setUserUploadCount(snap.data().count);
      })
      .catch((err) => {
        console.warn('Error loading user_uploaded_games count:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isSuperAdminAuthed]);

  // Fetch registered users for Super Admin inspection
  useEffect(() => {
    if (!isOpen || !isSuperAdminAuthed) {
      setUsers([]);
      return;
    }

    let cancelled = false;
    getDocs(collection(db, 'users'))
      .then((snap) => {
        if (cancelled) return;
        const list: any[] = [];
        snap.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() });
        });
        setUsers(list);
      })
      .catch((err) => {
        console.error('Error loading users:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isSuperAdminAuthed]);

  // Real-time listener for ALL games in Firestore `king_games` collection
  useEffect(() => {
    if (!isOpen || !isSuperAdminAuthed) {
      setAllGames([]);
      return;
    }

    setIsLoadingGames(true);
    setGamesError(null);

    const unsubscribe = onSnapshot(
      collection(db, 'king_games'),
      (snapshot) => {
        const list: any[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() });
        });

        list.sort((a, b) => {
          const timeA = new Date(a.reviewedAt || a.discoveredAt || a.createdAt || 0).getTime();
          const timeB = new Date(b.reviewedAt || b.discoveredAt || b.createdAt || 0).getTime();
          return timeB - timeA;
        });

        setAllGames(list);
        setIsLoadingGames(false);
      },
      (err: any) => {
        console.error('Error fetching king_games:', err);
        setGamesError(err.message || 'Failed to sync games.');
        setIsLoadingGames(false);
      }
    );

    return () => unsubscribe();
  }, [isOpen, isSuperAdminAuthed]);

  // Real-time listeners for user photo posts & published videos moderation
  useEffect(() => {
    if (!isOpen || !isSuperAdminAuthed) {
      setAdminUserPosts([]);
      setAdminVideos([]);
      return;
    }

    const unsubPosts = subscribeAllUserPostsForAdmin(setAdminUserPosts);
    const unsubVideos = subscribeAllVideosForAdmin(setAdminVideos);
    return () => {
      unsubPosts();
      unsubVideos();
    };
  }, [isOpen, isSuperAdminAuthed]);

  // Real-time listener for catalog product count (used in Dashboard)
  useEffect(() => {
    if (!isOpen || !isSuperAdminAuthed) {
      setProductsCount(null);
      return;
    }
    const unsubCatalog = subscribeCatalogProducts(true, (list) => {
      setProductsCount(list.length);
    });
    return () => unsubCatalog();
  }, [isOpen, isSuperAdminAuthed]);

  // Preload read-only Shop Overview & AI State for Dashboard real stats + shared state
  useEffect(() => {
    if (!isOpen || !isSuperAdminAuthed) {
      setShopOverview(null);
      setAiStateSummary(null);
      return;
    }
    let cancelled = false;
    fetchKingShopAdminOverview()
      .then((data) => {
        if (!cancelled) setShopOverview(data);
      })
      .catch(() => {
        // Handled cleanly inside KingShopAdminSection if user navigates there
      });
    fetchAdminAiState()
      .then((data) => {
        if (!cancelled) setAiStateSummary(data);
      })
      .catch(() => {
        // Handled cleanly inside AdminAiModelManagerSection if user navigates there
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isSuperAdminAuthed]);

  if (!isOpen) return null;

  const pendingGames = allGames.filter(
    (g) =>
      (g.status === 'pending' || (g.approved === false && !g.status)) &&
      g.status !== 'rejected' &&
      g.status !== 'unpublished'
  );
  const approvedGames = allGames.filter((g) => isGameApprovedAndPublished(g));
  const hiddenGames = allGames.filter(
    (g) =>
      g.status === 'rejected' ||
      g.status === 'unpublished' ||
      g.publicationStatus === 'unpublished'
  );

  const displayedGames =
    gamesFilterTab === 'pending'
      ? pendingGames
      : gamesFilterTab === 'approved'
      ? approvedGames
      : hiddenGames;

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(u.name || '').toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q) ||
      String(u.id || u.uid || '').toLowerCase().includes(q)
    );
  });

  const filteredPosts = adminUserPosts.filter((post) => {
    if (contentStatusFilter === 'all') return true;
    const isLive = post.publicationStatus === 'published';
    return contentStatusFilter === 'published' ? isLive : !isLive;
  });

  const filteredVideos = adminVideos.filter((v) => {
    if (contentStatusFilter === 'all') return true;
    const isHidden =
      v.publicationStatus === 'unpublished' ||
      v.publicationStatus === 'rejected' ||
      v.status === 'unpublished';
    return contentStatusFilter === 'published' ? !isHidden : isHidden;
  });

  const pendingOrdersCount = (shopOverview?.orders || []).filter(
    (o) => o.status === 'pending_whatsapp'
  ).length;
  const activeCouponsCount = (shopOverview?.coupons || []).filter(
    (c) => c.status === 'active' || c.status === 'reserved'
  ).length;
  const enabledAiModelsCount = (aiStateSummary?.models || []).filter((m) => m.enabled).length;

  const currentNavMeta = ADMIN_NAV_ITEMS.find((item) => item.id === activeSection) || ADMIN_NAV_ITEMS[0];

  const handleGameModeration = async (
    gameId: string,
    gameTitle: string,
    nextStatus: 'approved' | 'rejected' | 'unpublished'
  ) => {
    if (!isSuperAdminAuthed) {
      showToast('Super Admin authentication required.');
      return;
    }
    if (processingId) return;
    setProcessingId(gameId);
    try {
      await setGameModerationStatus(gameId, nextStatus);
      showToast(
        nextStatus === 'approved'
          ? `Approved & Published: "${gameTitle}"`
          : nextStatus === 'unpublished'
          ? `Unpublished: "${gameTitle}" (hidden from Home & Games)`
          : `Rejected: "${gameTitle}"`
      );
      if (nextStatus === 'approved' && onGameAdded) onGameAdded();
    } catch (err: any) {
      showToast(`Error: ${err?.message || 'Failed to update game'}`);
    } finally {
      setProcessingId(null);
    }
  };

  const completePendingRewardsLeave = (
    action: { type: 'section'; targetSection: AdminSectionId } | { type: 'close' }
  ) => {
    setPendingRewardsLeave(null);
    if (action.type === 'section') {
      setActiveSection(action.targetSection);
      setMobileMenuOpen(false);
    } else {
      onClose();
    }
  };

  const handleSaveAndLeaveRewards = async () => {
    if (!pendingRewardsLeave || rewardsLeaveSaving) return;
    const target = pendingRewardsLeave;
    setRewardsLeaveSaving(true);
    try {
      const ok = rewardsActionsRef.current
        ? await rewardsActionsRef.current.saveSettings()
        : false;
      if (ok) {
        setHasUnsavedRewardsChanges(false);
        completePendingRewardsLeave(target);
      } else {
        setPendingRewardsLeave(null);
      }
    } finally {
      setRewardsLeaveSaving(false);
    }
  };

  const handleDiscardAndLeaveRewards = () => {
    if (!pendingRewardsLeave || rewardsLeaveSaving) return;
    const target = pendingRewardsLeave;
    rewardsActionsRef.current?.discardChanges();
    setHasUnsavedRewardsChanges(false);
    completePendingRewardsLeave(target);
  };

  const handleConfirmDeleteContent = async () => {
    if (!pendingDeleteContent || deletingContentBusy) return;
    if (!isSuperAdminAuthed) {
      showToast('Super Admin authentication required.');
      setPendingDeleteContent(null);
      return;
    }
    const target = pendingDeleteContent;
    setDeletingContentBusy(true);
    if (target.type === 'game') {
      setProcessingId(target.id);
    } else {
      setModeratingContentId(target.id);
    }
    try {
      if (target.type === 'photo') {
        await deleteFeedItem('user_posts', target.id);
        showToast('Photo post deleted.');
      } else if (target.type === 'video') {
        await deleteFeedItem('videos', target.id);
        showToast('Video deleted.');
      } else {
        await deleteGameFromCatalog(target.id);
        showToast(`Deleted "${target.label}" permanently.`);
      }
      setPendingDeleteContent(null);
    } catch (err: any) {
      showToast(`Error: ${err?.message || 'Failed to delete item'}`);
    } finally {
      setDeletingContentBusy(false);
      setProcessingId(null);
      setModeratingContentId(null);
    }
  };

  const handleDiscoverTrendingGames = async () => {
    if (!isSuperAdminAuthed) {
      showToast('Super Admin authentication required.');
      return;
    }
    if (isDiscovering) return;
    setIsDiscovering(true);
    try {
      const res = await discoverAndQueueTrendingGames();
      if (res.inserted > 0) {
        showToast(`Discovered & queued ${res.inserted} trending games from GamePix (PN8G3)!`);
      } else {
        showToast(`All ${res.total} trending games from GamePix (PN8G3) verified.`);
      }
      if (res.games && res.games.length > 0) {
        setPreviewModalGame(res.games[0]);
      } else if (pendingGames.length > 0) {
        setPreviewModalGame(pendingGames[0]);
      }
    } catch (err: any) {
      showToast(`Error: ${err?.message || 'Failed to auto-discover games'}`);
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleSaveTheme = () => {
    localStorage.setItem('king_theme', selectedColor);
    localStorage.setItem('king_profile_bg', profileBg);
    localStorage.setItem('king_font', fontStyle);
    showToast('Theme & Profile settings saved!');
  };

  const handleFetchGamePreview = async (rawUrl: string) => {
    if (!rawUrl || rawUrl.trim().length < 5) {
      setFetchedImage('');
      setDetectedTitle('');
      return;
    }

    const cleanUrl = rawUrl.startsWith('http') ? rawUrl.trim() : `https://${rawUrl.trim()}`;
    setIsFetchingPreview(true);
    try {
      const res = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(cleanUrl)}`);
      const json = await res.json();

      if (json.status === 'success' && json.data) {
        const imgUrl = json.data.image?.url || json.data.logo?.url || json.data.screenshot?.url;
        const metaTitle = json.data.title || json.data.publisher;
        setFetchedImage(
          imgUrl || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=500&auto=format&fit=crop&q=80'
        );
        if (metaTitle) setDetectedTitle(metaTitle);
      } else {
        setFetchedImage('https://images.unsplash.com/photo-1542751371-adc38448a05e?w=500&auto=format&fit=crop&q=80');
      }
    } catch {
      setFetchedImage('https://images.unsplash.com/photo-1542751371-adc38448a05e?w=500&auto=format&fit=crop&q=80');
    } finally {
      setIsFetchingPreview(false);
    }
  };

  const handleLinkChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setGameLink(value);
    if (value.length > 8 && value.includes('.')) {
      void handleFetchGamePreview(value);
    } else {
      setFetchedImage('');
      setDetectedTitle('');
    }
  };

  const handleAddGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdminAuthed) {
      showToast('Super Admin authentication required to add games.');
      return;
    }
    if (!gameLink.trim()) {
      showToast('Please enter a valid Game Link URL');
      return;
    }

    setIsSavingGame(true);
    const nowMs = Date.now();
    const showOnHomeUntil = nowMs + 24 * 60 * 60 * 1000;
    const cleanLink = gameLink.startsWith('http') ? gameLink.trim() : `https://${gameLink.trim()}`;
    const finalTitle = gameName.trim() || detectedTitle.trim() || 'Featured Game';
    const finalThumbnail =
      fetchedImage ||
      'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=500&auto=format&fit=crop&q=80';

    try {
      await addDoc(collection(db, 'king_games'), {
        title: finalTitle,
        name: finalTitle,
        link: cleanLink,
        url: cleanLink,
        thumbnail: finalThumbnail,
        image: finalThumbnail,
        createdAt: new Date().toISOString(),
        showOnHomeUntil: Timestamp.fromMillis(showOnHomeUntil),
        plays: '1.2K Plays',
        rating: 4.9,
        category: 'Featured Game',
        source: 'KING Admin',
        status: 'approved',
        publicationStatus: 'published',
        approved: true,
        isApproved: true,
        published: true,
      });

      showToast('Game published to Home & KING Play Games!');
      setGameLink('');
      setGameName('');
      setFetchedImage('');
      setDetectedTitle('');
      if (onGameAdded) onGameAdded();
    } catch (err: any) {
      showToast(err?.message || 'Failed to add game to Firestore.');
    } finally {
      setIsSavingGame(false);
    }
  };

  const handleTogglePostStatus = async (post: UserPost) => {
    if (!isSuperAdminAuthed) return;
    setModeratingContentId(post.id);
    const nextStatus = post.publicationStatus === 'published' ? 'unpublished' : 'published';
    try {
      await setUserPostStatus(post.id, nextStatus);
      showToast(`Photo post ${nextStatus}.`);
    } catch (err: any) {
      showToast(err?.message || 'Could not update post status.');
    } finally {
      setModeratingContentId(null);
    }
  };

  const handleToggleVideoStatus = async (video: any) => {
    if (!isSuperAdminAuthed) return;
    setModeratingContentId(video.id);
    const isHidden =
      video.publicationStatus === 'unpublished' ||
      video.publicationStatus === 'rejected' ||
      video.status === 'unpublished';
    const nextStatus = isHidden ? 'published' : 'unpublished';
    try {
      await setVideoPublicationStatus(video.id, nextStatus);
      showToast(`Video ${nextStatus}.`);
    } catch (err: any) {
      showToast(err?.message || 'Could not update video status.');
    } finally {
      setModeratingContentId(null);
    }
  };

  const handleCopyUid = async (uid: string) => {
    if (!uid) return;
    try {
      await navigator.clipboard.writeText(uid);
      showToast('User UID copied to clipboard.');
    } catch {
      showToast(`UID: ${uid}`);
    }
  };

  const getSectionStatBadge = (id: AdminSectionId): string | null => {
    if (!isSuperAdminAuthed) return null;
    switch (id) {
      case 'users':
        return `${users.length}`;
      case 'moderation':
        return `${adminUserPosts.length + adminVideos.length}`;
      case 'games':
        return `${allGames.length}`;
      case 'shop':
        return productsCount !== null ? `${productsCount}` : null;
      case 'ai':
        return aiStateSummary ? `${aiStateSummary.keys.length + (aiStateSummary.falKeys?.length || 0)}` : null;
      default:
        return null;
    }
  };

  const renderAuthGateNotice = (sectionTitle: string) => (
    <div className="p-6 rounded-2xl bg-[#080d1a] border border-amber-500/35 text-center space-y-3">
      <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-400 mx-auto">
        <Lock className="w-5 h-5" />
      </div>
      <div className="space-y-1 max-w-md mx-auto">
        <h4 className="text-sm font-bold text-white">Super Admin Sign-In Required</h4>
        <p className="text-xs text-slate-400">
          Authenticate with <span className="text-slate-200 font-mono">{AUTHORIZED_ADMIN_EMAIL}</span> using the Google sign-in banner above to access {sectionTitle}.
        </p>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[140] bg-[#040711] text-slate-100 flex flex-col overflow-hidden">
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[200] bg-emerald-500 text-slate-950 font-black text-xs px-4 py-2.5 rounded-full shadow-2xl animate-in slide-in-from-top duration-150">
          {toastMsg}
        </div>
      )}

      {/* DESKTOP & MOBILE WORKSPACE FRAME */}
      <div className="flex-1 flex min-h-0 max-w-7xl w-full mx-auto md:my-3 md:rounded-2xl md:border md:border-blue-500/25 md:shadow-[0_0_40px_rgba(37,99,235,0.14)] bg-[#060a14] overflow-hidden">
        {/* DESKTOP SIDEBAR (260px) */}
        <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 flex-col bg-[#070b16] border-r border-slate-800/90">
          <div className="p-4 border-b border-slate-800/90 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 shadow-[0_0_16px_rgba(245,158,11,0.15)]">
              <Crown className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-black text-white tracking-tight truncate">
                KING Super Admin
              </h2>
              <p className="text-[11px] text-slate-400 truncate">Control Console</p>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Super Admin Sections">
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              const countBadge = getSectionStatBadge(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToSection(item.id)}
                  className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2.5 text-left transition cursor-pointer border ${
                    isActive
                      ? 'bg-blue-600/15 border-blue-500/45 text-white shadow-[0_0_20px_rgba(37,99,235,0.18)]'
                      : 'border-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-900/70'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-blue-400' : 'text-slate-500'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.label}</div>
                      <div className="text-[10px] text-slate-500 truncate">{item.shortDesc}</div>
                    </div>
                  </div>
                  {countBadge !== null && (
                    <span
                      className={`text-[11px] font-mono tabular-nums shrink-0 ${
                        isActive ? 'text-blue-300 font-bold' : 'text-slate-500'
                      }`}
                    >
                      {countBadge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-3 border-t border-slate-800/90 text-[11px] text-slate-400 space-y-2">
            <div className="flex items-center gap-2 min-w-0">
              {isSuperAdminAuthed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span className="truncate font-medium text-slate-300">
                {isSuperAdminAuthed ? auth.currentUser?.email : 'Sign-in Required'}
              </span>
            </div>
            <button
              type="button"
              onClick={requestClosePanel}
              className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-bold transition cursor-pointer whitespace-nowrap"
            >
              Exit Admin Panel
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* TOP WORKSPACE HEADER (Breadcrumb + Back + Mobile Menu + Close) */}
          <header className="px-4 py-3 bg-[#070b16] border-b border-slate-800/90 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label="Toggle admin navigation menu"
                className="md:hidden w-10 h-10 rounded-xl bg-slate-900 border border-slate-800 hover:border-blue-500/40 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
              >
                <Menu className="w-4 h-4" />
              </button>

              {activeSection !== 'dashboard' && (
                <button
                  type="button"
                  onClick={() => navigateToSection('dashboard')}
                  className="px-2.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-blue-500/40 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-blue-400" />
                  <span>Back</span>
                </button>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                  <button
                    type="button"
                    onClick={() => navigateToSection('dashboard')}
                    className="hover:text-blue-300 transition cursor-pointer whitespace-nowrap"
                  >
                    KING Admin
                  </button>
                  {activeSection !== 'dashboard' && (
                    <>
                      <span aria-hidden="true">/</span>
                      <span className="text-blue-300 font-semibold truncate">
                        {currentNavMeta.label}
                      </span>
                    </>
                  )}
                </div>
                <h1 className="text-sm sm:text-base font-black text-white truncate">
                  {currentNavMeta.label}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={requestClosePanel}
                aria-label="Close Super Admin Panel"
                className="w-10 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center justify-center text-slate-300 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* MOBILE DRAWER MENU (Compact Overlay) */}
          {mobileMenuOpen && (
            <div className="md:hidden bg-[#070b16] border-b border-blue-500/30 p-3 space-y-1.5 shrink-0 animate-in fade-in duration-150">
              <div className="grid grid-cols-2 gap-2">
                {ADMIN_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeSection === item.id;
                  const countBadge = getSectionStatBadge(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateToSection(item.id)}
                      className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition cursor-pointer min-h-[44px] ${
                        isActive
                          ? 'bg-blue-600/20 border-blue-500/50 text-white'
                          : 'bg-[#0a1020] border-slate-800 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-400' : 'text-slate-400'}`} />
                        <span className="text-xs font-bold truncate">{item.label}</span>
                      </div>
                      {countBadge !== null && (
                        <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                          {countBadge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* SCROLLABLE SECTION VIEWPORT */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {/* SINGLE AUTHORITATIVE AUTH GATE BANNER */}
            {!isSuperAdminAuthed && (
              <div className="p-4 bg-amber-500/10 border border-amber-500/40 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <p className="text-xs font-black text-amber-300">
                      Super Admin Authentication Required
                    </p>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      Database rules and API routes enforce server-side checks for {AUTHORIZED_ADMIN_EMAIL}.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await loginWithGoogle();
                    } catch (err: any) {
                      showToast(err?.message || 'Sign in cancelled');
                    }
                  }}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shrink-0 cursor-pointer whitespace-nowrap"
                >
                  Sign in with Admin Google
                </button>
              </div>
            )}

            {/* ============================================================== */}
            {/* SECTION 1: DASHBOARD                                           */}
            {/* ============================================================== */}
            {activeSection === 'dashboard' && (
              <div className="space-y-6">
                {/* Admin Overview Banner */}
                <div className="p-4 sm:p-5 rounded-2xl bg-[#080d1a] border border-blue-500/30 shadow-[0_0_24px_rgba(37,99,235,0.12)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="text-base font-black text-white">
                      KING App Super Admin Overview
                    </h2>
                    <p className="text-xs text-slate-400">
                      Select any section below to manage users, content, games, shop, rewards, AI models, or security settings.
                    </p>
                  </div>
                  <div className="text-xs text-slate-300 flex items-center gap-2 shrink-0">
                    {isSuperAdminAuthed ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="font-mono text-[11px] text-emerald-300">
                          {auth.currentUser?.email}
                        </span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="text-amber-300 font-semibold">Not Signed In</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Real Available Statistics Only */}
                {isSuperAdminAuthed && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Available Platform Statistics
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-1">
                        <div className="text-[11px] text-slate-400">Registered Users</div>
                        <div className="text-xl font-black text-white font-mono tabular-nums">
                          {users.length}
                        </div>
                        <div className="text-[11px] text-slate-500">Firestore users</div>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-1">
                        <div className="text-[11px] text-slate-400">Games Catalog</div>
                        <div className="text-xl font-black text-white font-mono tabular-nums">
                          {allGames.length}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {pendingGames.length} pending · {approvedGames.length} live
                        </div>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-1">
                        <div className="text-[11px] text-slate-400">Posts &amp; Videos</div>
                        <div className="text-xl font-black text-white font-mono tabular-nums">
                          {adminUserPosts.length + adminVideos.length}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {adminUserPosts.length} photos · {adminVideos.length} videos
                        </div>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-1">
                        <div className="text-[11px] text-slate-400">Shop Products</div>
                        <div className="text-xl font-black text-white font-mono tabular-nums">
                          {productsCount !== null ? productsCount : '—'}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {shopOverview
                            ? `${shopOverview.orders?.length || 0} orders · ${pendingOrdersCount} pending`
                            : 'Catalog items'}
                        </div>
                      </div>

                      {shopOverview && (
                        <>
                          <div className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-1">
                            <div className="text-[11px] text-slate-400">Coupons Issued</div>
                            <div className="text-xl font-black text-amber-300 font-mono tabular-nums">
                              {shopOverview.coupons.length}
                            </div>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              {activeCouponsCount} active or reserved
                            </div>
                          </div>

                          <div className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-1">
                            <div className="text-[11px] text-slate-400">VIP Profiles</div>
                            <div className="text-xl font-black text-white font-mono tabular-nums">
                              {shopOverview.vipProfiles?.length || 0}
                            </div>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              {shopOverview.auditLogs?.length || 0} audit logs
                            </div>
                          </div>
                        </>
                      )}

                      {aiStateSummary && (
                        <>
                          <div className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-1">
                            <div className="text-[11px] text-slate-400">AI Keys Vault</div>
                            <div className="text-xl font-black text-blue-300 font-mono tabular-nums">
                              {aiStateSummary.keys.length + (aiStateSummary.falKeys?.length || 0)}
                            </div>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              {aiStateSummary.keys.length} Gemini · {aiStateSummary.falKeys?.length || 0} fal.ai
                            </div>
                          </div>

                          <div className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800/90 space-y-1">
                            <div className="text-[11px] text-slate-400">Gemini Models</div>
                            <div className="text-xl font-black text-white font-mono tabular-nums">
                              {enabledAiModelsCount}/{aiStateSummary.models.length}
                            </div>
                            <div className="text-[11px] text-slate-400">Enabled catalog models</div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* Quick Navigation Grid (Mobile-friendly & Desktop) */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Quick Navigation
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {ADMIN_NAV_ITEMS.filter((item) => item.id !== 'dashboard').map((item) => {
                      const Icon = item.icon;
                      const badge = getSectionStatBadge(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigateToSection(item.id)}
                          className="p-4 rounded-2xl bg-[#080d1a] hover:bg-[#0c1427] border border-slate-800/90 hover:border-blue-500/45 text-left flex items-center justify-between gap-3 transition cursor-pointer group"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0 group-hover:bg-blue-600/25">
                              <Icon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white truncate">
                                {item.label}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {item.shortDesc}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {badge !== null && (
                              <span className="text-xs font-mono tabular-nums text-slate-400">
                                {badge}
                              </span>
                            )}
                            <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-blue-300" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* SECTION 2: USERS                                               */}
            {/* ============================================================== */}
            {activeSection === 'users' && (
              !isSuperAdminAuthed ? (
                renderAuthGateNotice('Users')
              ) : (
                <div className="p-4 sm:p-5 bg-[#080d1a] border border-blue-500/25 rounded-2xl space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800/90">
                    <div>
                      <h2 className="text-sm font-bold text-white">
                        Registered Users ({users.length})
                      </h2>
                      <p className="text-xs text-slate-400">
                        Inspect accounts and copy UIDs for KING Shop VIP or Wallet actions.
                      </p>
                    </div>
                    <div className="relative w-full sm:w-64">
                      <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search name, email, UID..."
                        className="w-full bg-[#040711] border border-slate-800 focus:border-blue-500 text-white text-xs rounded-xl pl-9 pr-3 py-2 focus:outline-none"
                      />
                    </div>
                  </div>

                  {filteredUsers.length === 0 ? (
                    <div className="p-6 rounded-xl bg-[#040711] border border-slate-800 text-center text-xs text-slate-400">
                      {users.length === 0 ? 'No users loaded.' : 'No users match your search.'}
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
                      {filteredUsers.map((u) => {
                        const uid = u.uid || u.id || '';
                        return (
                          <div
                            key={u.id}
                            className="p-3 bg-[#040711] rounded-xl border border-slate-800/90 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={u.photoURL || 'https://i.pravatar.cc/150'}
                                alt={u.name || 'User avatar'}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-full object-cover bg-slate-900 border border-slate-800 shrink-0"
                              />
                              <div className="min-w-0 space-y-0.5">
                                <div className="text-xs font-bold text-white truncate">
                                  {u.name || u.displayName || 'User'}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {u.email || 'No email'}
                                </div>
                                <div className="text-[10px] text-slate-500 font-mono truncate">
                                  UID: {uid}
                                  {u.username ? ` · @${u.username}` : ''}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleCopyUid(uid)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                              title="Copy UID"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Copy UID</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )
            )}

            {/* ============================================================== */}
            {/* SECTION 3: CONTENT MODERATION                                  */}
            {/* ============================================================== */}
            {activeSection === 'moderation' && (
              !isSuperAdminAuthed ? (
                renderAuthGateNotice('Content Moderation')
              ) : (
                <div className="p-4 sm:p-5 bg-[#080d1a] border border-blue-500/25 rounded-2xl space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/90">
                    <div>
                      <h2 className="text-sm font-bold text-white">
                        User Photos &amp; Videos Moderation
                      </h2>
                      <p className="text-xs text-slate-400 tabular-nums">
                        {adminUserPosts.length} Photo Posts · {adminVideos.length} Uploaded Videos
                      </p>
                    </div>

                    <div className="flex items-center gap-1 bg-[#040711] p-1 rounded-xl border border-slate-800 self-start">
                      {(['all', 'published', 'hidden'] as const).map((statusKey) => (
                        <button
                          key={statusKey}
                          type="button"
                          onClick={() => setContentStatusFilter(statusKey)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize cursor-pointer whitespace-nowrap ${
                            contentStatusFilter === statusKey
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {statusKey}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 bg-[#040711] p-1 rounded-xl border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setContentModTab('photos')}
                      className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
                        contentModTab === 'photos'
                          ? 'bg-cyan-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Photo Posts ({adminUserPosts.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setContentModTab('videos')}
                      className={`py-2 rounded-lg text-xs font-bold cursor-pointer transition ${
                        contentModTab === 'videos'
                          ? 'bg-cyan-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Videos ({adminVideos.length})
                    </button>
                  </div>

                  {contentModTab === 'photos' ? (
                    <div className="max-h-[60vh] overflow-y-auto space-y-2 pr-1">
                      {filteredPosts.length === 0 ? (
                        <div className="text-xs text-slate-500 py-6 text-center bg-[#040711] rounded-xl border border-slate-800">
                          No user photo posts match this filter.
                        </div>
                      ) : (
                        filteredPosts.map((post) => {
                          const isLive = post.publicationStatus === 'published';
                          return (
                            <div
                              key={post.id}
                              className="p-3 bg-[#040711] border border-slate-800 rounded-xl flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {post.mediaUrl ? (
                                  <img
                                    src={post.mediaUrl}
                                    alt={post.caption || 'Photo post'}
                                    referrerPolicy="no-referrer"
                                    className="w-12 h-12 rounded-lg object-cover bg-slate-900 shrink-0"
                                  />
                                ) : (
                                  <div className="w-12 h-12 rounded-lg bg-slate-900 shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-white truncate">
                                    {post.caption || 'Photo Post'}
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate">
                                    By {post.authorName} ·{' '}
                                    <span className={isLive ? 'text-emerald-400' : 'text-amber-400'}>
                                      {post.publicationStatus}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={moderatingContentId === post.id}
                                  onClick={() => void handleTogglePostStatus(post)}
                                  className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                  title={isLive ? 'Unpublish' : 'Republish'}
                                >
                                  {isLive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  <span className="hidden sm:inline">{isLive ? 'Unpublish' : 'Publish'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={moderatingContentId === post.id || deletingContentBusy}
                                  onClick={() =>
                                    setPendingDeleteContent({
                                      type: 'photo',
                                      id: post.id,
                                      label: post.caption || `Photo by ${post.authorName || 'Creator'}`,
                                    })
                                  }
                                  className="p-2 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-400 cursor-pointer disabled:opacity-50"
                                  title="Delete post"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  ) : (
                    <div className="max-h-[60vh] overflow-y-auto space-y-2 pr-1">
                      {filteredVideos.length === 0 ? (
                        <div className="text-xs text-slate-500 py-6 text-center bg-[#040711] rounded-xl border border-slate-800">
                          No uploaded videos match this filter.
                        </div>
                      ) : (
                        filteredVideos.map((v) => {
                          const isHidden =
                            v.publicationStatus === 'unpublished' ||
                            v.publicationStatus === 'rejected' ||
                            v.status === 'unpublished';
                          return (
                            <div
                              key={v.id}
                              className="p-3 bg-[#040711] border border-slate-800 rounded-xl flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {v.thumbnailUrl ? (
                                  <img
                                    src={v.thumbnailUrl}
                                    alt={v.title || 'Video thumbnail'}
                                    referrerPolicy="no-referrer"
                                    className="w-16 h-11 rounded-lg object-cover bg-slate-900 shrink-0"
                                  />
                                ) : (
                                  <div className="w-16 h-11 rounded-lg bg-slate-900 flex items-center justify-center shrink-0">
                                    <Film className="w-4 h-4 text-cyan-400" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-white truncate">
                                    {v.title || 'KING Video'}
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate">
                                    By {v.uploaderName || v.channelName || 'Creator'} ·{' '}
                                    <span className={isHidden ? 'text-amber-400' : 'text-emerald-400'}>
                                      {isHidden ? 'unpublished' : 'published'}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={moderatingContentId === v.id}
                                  onClick={() => void handleToggleVideoStatus(v)}
                                  className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                  title={isHidden ? 'Republish video' : 'Unpublish video'}
                                >
                                  {isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                  <span className="hidden sm:inline">{isHidden ? 'Publish' : 'Unpublish'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={moderatingContentId === v.id || deletingContentBusy}
                                  onClick={() =>
                                    setPendingDeleteContent({
                                      type: 'video',
                                      id: v.id,
                                      label: v.title || 'KING Video',
                                    })
                                  }
                                  className="p-2 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-400 cursor-pointer disabled:opacity-50"
                                  title="Delete video"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              )
            )}

            {/* ============================================================== */}
            {/* SECTION 4: GAMES HUB                                           */}
            {/* ============================================================== */}
            {activeSection === 'games' && (
              !isSuperAdminAuthed ? (
                renderAuthGateNotice('Games Hub')
              ) : (
                <div className="space-y-4">
                  {/* Games Hub Sub-navigation */}
                  <div className="flex items-center gap-1.5 overflow-x-auto bg-[#080d1a] p-1.5 rounded-xl border border-slate-800 scrollbar-none">
                    <button
                      type="button"
                      onClick={() => setGamesHubTab('catalog')}
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                        gamesHubTab === 'catalog'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      GamePix &amp; Catalog ({allGames.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setGamesHubTab('add')}
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                        gamesHubTab === 'add'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Add Game Link
                    </button>
                    <button
                      type="button"
                      onClick={() => setGamesHubTab('submissions')}
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                        gamesHubTab === 'submissions'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      User Submissions ({userUploadCount === null ? '...' : userUploadCount})
                    </button>
                  </div>

                  {/* TAB 4A: GamePix Discovery + Catalog Approval */}
                  {gamesHubTab === 'catalog' && (
                    <div className="p-4 bg-[#080d1a] border border-blue-500/25 rounded-2xl space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                          <Clock className="w-4 h-4 text-amber-400" />
                          <span>Games Approval &amp; Catalog Control</span>
                        </div>
                        <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                          {allGames.length} Total
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={isDiscovering}
                        onClick={() => void handleDiscoverTrendingGames()}
                        className="w-full py-2.5 px-3 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-black font-black text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition cursor-pointer"
                      >
                        {isDiscovering ? (
                          <Loader2 className="w-4 h-4 animate-spin text-black" />
                        ) : (
                          <Sparkles className="w-4 h-4 text-black" />
                        )}
                        <span>
                          {isDiscovering
                            ? 'Discovering GamePix Feed...'
                            : 'Auto-Discover Top 20 Trending Games (GamePix PN8G3)'}
                        </span>
                      </button>

                      {/* Status Filter Tabs */}
                      <div className="grid grid-cols-3 gap-1.5 bg-[#040711] p-1 rounded-xl border border-slate-800">
                        <button
                          type="button"
                          onClick={() => setGamesFilterTab('pending')}
                          className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer tabular-nums ${
                            gamesFilterTab === 'pending'
                              ? 'bg-amber-500 text-black'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Pending ({pendingGames.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setGamesFilterTab('approved')}
                          className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer tabular-nums ${
                            gamesFilterTab === 'approved'
                              ? 'bg-emerald-500 text-black'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Live ({approvedGames.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setGamesFilterTab('hidden')}
                          className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer tabular-nums ${
                            gamesFilterTab === 'hidden'
                              ? 'bg-rose-500 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Hidden ({hiddenGames.length})
                        </button>
                      </div>

                      {isLoadingGames && allGames.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                          <span>Loading games catalog...</span>
                        </div>
                      ) : gamesError ? (
                        <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center gap-2 text-xs text-rose-300">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{gamesError}</span>
                        </div>
                      ) : displayedGames.length === 0 ? (
                        <div className="p-6 rounded-xl bg-[#040711] border border-dashed border-slate-800 text-center text-xs text-slate-400">
                          No games in this tab.
                        </div>
                      ) : (
                        <div className="max-h-[55vh] overflow-y-auto space-y-2.5 pr-0.5">
                          {displayedGames.map((game) => {
                            const title = game.title || game.name || 'Untitled Game';
                            const category = game.category || 'General';
                            const source = game.source || 'KING';
                            const url = game.url || game.link || '';
                            const thumb = game.thumbnail || game.image || '';
                            const isProcessing = processingId === game.id;
                            const isLive = isGameApprovedAndPublished(game);

                            return (
                              <div
                                key={game.id}
                                className="p-3 bg-[#040711] border border-slate-800 rounded-xl flex flex-col gap-2"
                              >
                                <div className="flex items-start gap-3">
                                  {thumb && !failedThumbs[game.id] ? (
                                    <img
                                      src={thumb}
                                      alt={title}
                                      referrerPolicy="no-referrer"
                                      className="w-14 h-14 rounded-xl object-cover shrink-0 bg-slate-900 border border-slate-800"
                                      onError={() =>
                                        setFailedThumbs((prev) => ({ ...prev, [game.id]: true }))
                                      }
                                    />
                                  ) : (
                                    <div className="w-14 h-14 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 text-slate-500">
                                      <Gamepad2 className="w-5 h-5" />
                                    </div>
                                  )}

                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                      <h4 className="text-xs font-bold text-white truncate">{title}</h4>
                                      <span
                                        className={`text-[10px] font-mono font-bold uppercase shrink-0 ${
                                          isLive
                                            ? 'text-emerald-400'
                                            : game.status === 'pending'
                                            ? 'text-amber-300'
                                            : 'text-rose-400'
                                        }`}
                                      >
                                        {isLive ? 'LIVE' : game.status || 'HIDDEN'}
                                      </span>
                                    </div>

                                    <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                                      {category} · Source: {source}
                                    </div>

                                    {url && (
                                      <a
                                        href={url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="mt-1 text-[10px] text-cyan-400 flex items-center gap-1 font-mono truncate"
                                      >
                                        <span className="truncate">{url}</span>
                                        <ExternalLink className="w-3 h-3 shrink-0" />
                                      </a>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 pt-2 border-t border-slate-900">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewModalGame(game)}
                                    className="py-1.5 px-3 bg-cyan-950/60 text-cyan-300 border border-cyan-500/40 text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                  >
                                    <Play className="w-3 h-3 fill-current" />
                                    <span>Preview</span>
                                  </button>

                                  {!isLive && (
                                    <button
                                      type="button"
                                      disabled={isProcessing}
                                      onClick={() => void handleGameModeration(game.id, title, 'approved')}
                                      className="flex-1 py-1.5 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                                    >
                                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                                      <span>{game.status === 'unpublished' ? 'Republish' : 'Approve'}</span>
                                    </button>
                                  )}

                                  {isLive && (
                                    <button
                                      type="button"
                                      disabled={isProcessing}
                                      onClick={() => void handleGameModeration(game.id, title, 'unpublished')}
                                      className="flex-1 py-1.5 px-3 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold text-xs rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                                    >
                                      <EyeOff className="w-3.5 h-3.5" />
                                      <span>Unpublish</span>
                                    </button>
                                  )}

                                  {game.status === 'pending' && (
                                    <button
                                      type="button"
                                      disabled={isProcessing}
                                      onClick={() => void handleGameModeration(game.id, title, 'rejected')}
                                      className="flex-1 py-1.5 px-3 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-bold text-xs rounded-lg flex items-center justify-center gap-1 cursor-pointer"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                      <span>Reject</span>
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    disabled={isProcessing || deletingContentBusy}
                                    onClick={() =>
                                      setPendingDeleteContent({
                                        type: 'game',
                                        id: game.id,
                                        label: title,
                                      })
                                    }
                                    className="p-2 bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-500/40 rounded-lg cursor-pointer disabled:opacity-50"
                                    title="Delete permanently"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 4B: Add Game Link */}
                  {gamesHubTab === 'add' && (
                    <form
                      onSubmit={handleAddGame}
                      className="p-4 sm:p-5 bg-[#080d1a] border border-blue-500/25 rounded-2xl space-y-3"
                    >
                      <div className="flex items-center gap-2 text-xs font-bold text-white">
                        <Gamepad2 className="w-4 h-4 text-blue-400" />
                        <span>Add Game Link (Publishes to Home &amp; Games)</span>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1">
                          <Globe className="w-3.5 h-3.5 text-cyan-400" />
                          Game Link URL <span className="text-red-400">*</span>
                        </label>
                        <input
                          type="text"
                          value={gameLink}
                          onChange={handleLinkChange}
                          onBlur={(e) => void handleFetchGamePreview(e.target.value)}
                          placeholder="https://play.gamepix.com/..."
                          className="w-full bg-[#040711] border border-slate-800 text-white px-3 py-2.5 rounded-xl text-xs focus:outline-none focus:border-blue-500"
                          required
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-300">
                          Game Name <span className="text-slate-500 text-[10px] font-normal">(Optional)</span>
                        </label>
                        <input
                          type="text"
                          value={gameName}
                          onChange={(e) => setGameName(e.target.value)}
                          placeholder={detectedTitle ? `Detected: "${detectedTitle}"` : 'e.g. Cyber Cars'}
                          className="w-full bg-[#040711] border border-slate-800 text-white px-3 py-2.5 rounded-xl text-xs focus:outline-none focus:border-blue-500"
                        />
                      </div>

                      {fetchedImage && (
                        <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-slate-900 border border-slate-800">
                          <img src={fetchedImage} alt="Preview" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          <div className="absolute bottom-2 left-2 right-2 bg-black/80 p-1.5 rounded-lg text-[10px] text-white font-bold truncate">
                            {gameName.trim() || detectedTitle || 'Game Preview'}
                          </div>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isSavingGame || isFetchingPreview || !gameLink.trim()}
                        className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs rounded-xl shadow-lg shadow-blue-600/25 transition active:scale-95 disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{isSavingGame ? 'Publishing...' : 'Add & Publish Game'}</span>
                      </button>
                    </form>
                  )}

                  {/* TAB 4C: User Game Uploads Review */}
                  {gamesHubTab === 'submissions' && (
                    <UserGameUploadsComponent
                      showToast={showToast}
                      onStatsChange={handleUserUploadStatsChange}
                    />
                  )}
                </div>
              )
            )}

            {/* ============================================================== */}
            {/* SECTION 5: KING SHOP                                           */}
            {/* ============================================================== */}
            {activeSection === 'shop' && (
              !isSuperAdminAuthed ? (
                renderAuthGateNotice('KING SHOP')
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-1.5 overflow-x-auto bg-[#080d1a] p-1.5 rounded-xl border border-slate-800 scrollbar-none">
                    {(
                      [
                        { id: 'products', label: 'Products & Catalog' },
                        { id: 'special_offers', label: 'Special Offers' },
                        { id: 'orders', label: `Orders (${shopOverview?.orders?.length || 0})` },
                        { id: 'vip', label: 'VIP Management' },
                        { id: 'wallet', label: 'Wallet Adjustments' },
                        { id: 'coupons', label: `Coupons (${shopOverview?.coupons.length || 0})` },
                        { id: 'audit', label: 'Shop Audit Logs' },
                        { id: 'brand_showcases', label: 'Brand Showcases' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setShopSubTab(tab.id)}
                        className={`px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                          shopSubTab === tab.id
                            ? 'bg-amber-500 text-slate-950 shadow-sm'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {shopSubTab === 'products' ? (
                    <CatalogAdminSection
                      showToast={showToast}
                      hideRewardsSection
                      hideAuthBanner
                      onProductsCountChange={setProductsCount}
                    />
                  ) : shopSubTab === 'special_offers' ? (
                    <SpecialOffersAdminSection
                      isSuperAdminAuthed={isSuperAdminAuthed}
                      showToast={showToast}
                    />
                  ) : shopSubTab === 'brand_showcases' ? (
                    <BrandShowcaseAdminSection
                      entries={getStoredShowcaseEntries()}
                      catalogProducts={[]}
                      onSaveEntries={(updated) => saveStoredShowcaseEntries(updated)}
                      isSuperAdminAuthed={isSuperAdminAuthed}
                    />
                  ) : (
                    <div className="p-4 bg-[#080d1a] border border-blue-500/25 rounded-2xl">
                      <KingShopAdminSection
                        isSuperAdminAuthed={isSuperAdminAuthed}
                        showToast={showToast}
                        allowedTabs={['orders', 'vip', 'wallet', 'coupons', 'audit']}
                        controlledTab={shopSubTab}
                        hideTabBar
                        hideHeader={false}
                        sharedOverview={shopOverview}
                        onSharedOverviewChange={setShopOverview}
                      />
                    </div>
                  )}
                </div>
              )
            )}

            {/* ============================================================== */}
            {/* SECTION: MOBILE MASTER CATALOG                                 */}
            {/* ============================================================== */}
            {activeSection === 'mobile_catalog' && (
              !isSuperAdminAuthed ? (
                renderAuthGateNotice('Mobile Master Catalog')
              ) : (
                <MobileCatalogAdminSection showToast={showToast} />
              )
            )}

            {/* ============================================================== */}
            {/* SECTION 6: COINS & VIP REWARDS                                 */}
            {/* ============================================================== */}
            {activeSection === 'rewards' && (
              !isSuperAdminAuthed ? (
                renderAuthGateNotice('Coins & VIP Rewards')
              ) : (
                <div className="p-4 bg-[#080d1a] border border-blue-500/25 rounded-2xl">
                  <KingShopAdminSection
                    isSuperAdminAuthed={isSuperAdminAuthed}
                    showToast={showToast}
                    allowedTabs={['settings']}
                    controlledTab="settings"
                    hideTabBar
                    rewardsSubTabsMode
                    sharedOverview={shopOverview}
                    onSharedOverviewChange={setShopOverview}
                    onDirtyChange={setHasUnsavedRewardsChanges}
                    actionsRef={rewardsActionsRef}
                  />
                </div>
              )
            )}

            {/* ============================================================== */}
            {/* SECTION: KING PLAY                                             */}
            {/* ============================================================== */}
            {activeSection === 'play' && (
              !isSuperAdminAuthed ? (
                renderAuthGateNotice('KING PLAY')
              ) : (
                <KingPlayAdminSection
                  isSuperAdminAuthed={isSuperAdminAuthed}
                  showToast={showToast}
                  allGames={allGames}
                />
              )
            )}

            {/* ============================================================== */}
            {/* SECTION 7: KING AI                                             */}
            {/* ============================================================== */}
            {activeSection === 'ai' && (
              !isSuperAdminAuthed ? (
                renderAuthGateNotice('KING AI')
              ) : (
                <AdminAiModelManagerSection
                  showToast={showToast}
                  onStateSync={setAiStateSummary}
                />
              )
            )}

            {/* ============================================================== */}
            {/* SECTION 8: SETTINGS & SECURITY                                 */}
            {/* ============================================================== */}
            {activeSection === 'settings' && (
              <div className="space-y-5">
                {/* Security & Authentication Overview */}
                <div className="p-4 sm:p-5 bg-[#080d1a] border border-blue-500/25 rounded-2xl space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <Shield className="w-4 h-4 text-blue-400" />
                    <span>Authentication &amp; Security Policy</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-[#040711] border border-slate-800 space-y-1">
                      <div className="text-[11px] text-slate-400">Super Admin Session</div>
                      <div className="font-bold text-white flex items-center gap-1.5">
                        {isSuperAdminAuthed ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span className="truncate">{auth.currentUser?.email}</span>
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                            <span className="text-amber-300">Not Authenticated</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#040711] border border-slate-800 space-y-1">
                      <div className="text-[11px] text-slate-400">Authorized Admin Policy</div>
                      <div className="font-mono text-[11px] text-blue-300 truncate">
                        {AUTHORIZED_ADMIN_EMAIL}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Verified by Firebase ID token &amp; Firestore security rules
                      </div>
                    </div>
                  </div>

                  {aiStateSummary && (
                    <div className="p-3 rounded-xl bg-[#040711] border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-slate-300">
                        <Key className="w-4 h-4 text-blue-400 shrink-0" />
                        <span>
                          AI Vault Storage:{' '}
                          <strong className="text-white">
                            {aiStateSummary.persistence?.storageScope === 'upstash_redis_encrypted'
                              ? 'Upstash Redis (AES-256-GCM)'
                              : 'Local / Ephemeral Vault'}
                          </strong>
                        </span>
                      </div>
                      {aiStateSummary.persistence?.lastSyncedAt && (
                        <span className="text-[11px] text-slate-400 font-mono">
                          Synced {new Date(aiStateSummary.persistence.lastSyncedAt).toLocaleString()}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Existing Admin Theme & Profile Settings */}
                <div className="p-4 sm:p-5 bg-[#080d1a] border border-slate-800 rounded-2xl space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-white">
                    <Palette className="w-4 h-4 text-cyan-400" />
                    <span>Theme &amp; Profile Customization</span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300">
                      App Primary Accent Color
                    </label>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      {[
                        { color: '#00e5ff', label: 'Cyan' },
                        { color: '#22c55e', label: 'Green' },
                        { color: '#ef4444', label: 'Red' },
                        { color: '#a855f7', label: 'Purple' },
                        { color: '#f59e0b', label: 'Amber' },
                        { color: '#ec4899', label: 'Pink' },
                      ].map((item) => (
                        <button
                          key={item.color}
                          type="button"
                          onClick={() => setSelectedColor(item.color)}
                          className={`w-8 h-8 rounded-full transition transform active:scale-95 cursor-pointer flex items-center justify-center ${
                            selectedColor === item.color ? 'ring-2 ring-white scale-110' : ''
                          }`}
                          style={{ backgroundColor: item.color }}
                          title={item.label}
                          aria-label={item.label}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-purple-400" />
                      Profile Background URL
                    </label>
                    <input
                      type="text"
                      value={profileBg}
                      onChange={(e) => setProfileBg(e.target.value)}
                      placeholder="https://images.unsplash.com/..."
                      className="w-full bg-[#040711] border border-slate-800 text-white px-3 py-2.5 rounded-xl text-xs focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                      <Type className="w-3.5 h-3.5 text-emerald-400" />
                      Font Style
                    </label>
                    <select
                      value={fontStyle}
                      onChange={(e) => setFontStyle(e.target.value)}
                      className="w-full bg-[#040711] border border-slate-800 text-white px-3 py-2.5 rounded-xl text-xs focus:outline-none focus:border-blue-500"
                    >
                      <option value="sans">System Sans-Serif (Default)</option>
                      <option value="inter">Modern Inter UI</option>
                      <option value="crown">Crown Bold Heavy</option>
                      <option value="mono">Cyber Monospace</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveTheme}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl transition active:scale-95 cursor-pointer shadow"
                  >
                    Save Theme &amp; Profile Settings
                  </button>
                </div>

                {/* Security & Admin Audit Logs */}
                {isSuperAdminAuthed && (
                  <div className="p-4 sm:p-5 bg-[#080d1a] border border-slate-800 rounded-2xl">
                    <KingShopAdminSection
                      isSuperAdminAuthed={isSuperAdminAuthed}
                      showToast={showToast}
                      allowedTabs={['audit']}
                      controlledTab="audit"
                      hideTabBar
                      sharedOverview={shopOverview}
                      onSharedOverviewChange={setShopOverview}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* GAME PREVIEW MODAL */}
      {previewModalGame && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center p-3 sm:p-4 bg-black/90 backdrop-blur-md">
          <div className="w-full max-w-lg bg-[#0b1220] border-2 border-emerald-500 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-3 bg-black border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <Gamepad2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <h4 className="text-xs font-black text-white truncate max-w-[250px]">
                    {previewModalGame.title}
                  </h4>
                  <span className="text-[10px] text-emerald-400 font-mono">
                    GamePix / Catalog Preview
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalGame(null)}
                className="w-8 h-8 rounded-full bg-zinc-900 hover:bg-zinc-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 w-full bg-black relative min-h-[380px]">
              {(previewModalGame.url || previewModalGame.link) ? (
                <iframe
                  src={previewModalGame.url || previewModalGame.link}
                  title={previewModalGame.title}
                  className="w-full h-full min-h-[380px] border-none"
                  allow="autoplay; fullscreen; gamepad"
                />
              ) : null}
            </div>

            <div className="p-3 bg-black border-t border-zinc-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPreviewModalGame(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
              >
                Close Preview
              </button>
              <button
                type="button"
                disabled={Boolean(previewModalGame.id && processingId === previewModalGame.id)}
                onClick={() => {
                  const g = previewModalGame;
                  setPreviewModalGame(null);
                  if (g.id) {
                    void handleGameModeration(g.id, g.title || g.name || 'Game', 'approved');
                  }
                }}
                className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black rounded-xl cursor-pointer flex items-center gap-1.5 shadow-lg active:scale-95 transition"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                Approve Game Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DESTRUCTIVE CONTENT/GAME DELETE CONFIRMATION MODAL */}
      {pendingDeleteContent && (
        <div
          className="fixed inset-0 z-[190] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => {
            if (!deletingContentBusy) setPendingDeleteContent(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-delete-confirm-title"
            className="w-full max-w-md rounded-2xl bg-[#080d1a] border border-rose-500/40 shadow-[0_0_40px_rgba(244,63,94,0.18)] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <h3 id="admin-delete-confirm-title" className="text-sm font-black text-white">
                  {pendingDeleteContent.type === 'photo'
                    ? 'Delete Photo Post Permanently?'
                    : pendingDeleteContent.type === 'video'
                    ? 'Delete Uploaded Video Permanently?'
                    : 'Delete Game From Catalog Permanently?'}
                </h3>
                <p className="text-xs text-slate-300 break-words">
                  You are about to permanently remove{' '}
                  <span className="font-bold text-white">"{pendingDeleteContent.label}"</span>.
                </p>
                <p className="text-[11px] text-rose-300">
                  This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800/90">
              <button
                type="button"
                disabled={deletingContentBusy}
                onClick={() => setPendingDeleteContent(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingContentBusy}
                onClick={() => void handleConfirmDeleteContent()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {deletingContentBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{deletingContentBusy ? 'Deleting...' : 'Delete Permanently'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UNSAVED REWARD SETTINGS CONFIRMATION MODAL */}
      {pendingRewardsLeave && (
        <div
          className="fixed inset-0 z-[195] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => {
            if (!rewardsLeaveSaving) setPendingRewardsLeave(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="rewards-unsaved-title"
            className="w-full max-w-md rounded-2xl bg-[#080d1a] border border-amber-500/45 shadow-[0_0_40px_rgba(245,158,11,0.18)] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 id="rewards-unsaved-title" className="text-sm font-black text-white">
                  Unsaved Coins &amp; VIP Reward Changes
                </h3>
                <p className="text-xs text-slate-300">
                  You have unsaved edits in Coins &amp; VIP Rewards. Save your changes before leaving, discard them, or stay on this screen.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2 pt-2 border-t border-slate-800/90">
              <button
                type="button"
                disabled={rewardsLeaveSaving}
                onClick={() => setPendingRewardsLeave(null)}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Stay Here
              </button>
              <button
                type="button"
                disabled={rewardsLeaveSaving}
                onClick={handleDiscardAndLeaveRewards}
                className="px-3.5 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-200 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Discard Changes
              </button>
              <button
                type="button"
                disabled={rewardsLeaveSaving}
                onClick={() => void handleSaveAndLeaveRewards()}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {rewardsLeaveSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{rewardsLeaveSaving ? 'Saving...' : 'Save & Leave'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
