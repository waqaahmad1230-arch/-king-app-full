import React, { useState, useEffect } from 'react';
import { Home, Gamepad2, Play, Library } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsOfService from './pages/TermsOfService';

import TopHeader from './components/TopHeader';
import HomeView from './components/HomeView';
import GamesView from './components/GamesView';
import GamePixZoneView from './components/GamePixZoneView';
import VideosView from './components/VideosView';
import LibraryView from './components/LibraryView';
import CatalogView from './components/CatalogView';
import WatchPage from './components/WatchPage';
import { BrandMobileShowcaseView } from './components/BrandMobileShowcaseView';
import { BrandShowcaseEntry } from './types/brandShowcase';
import { getStoredShowcaseEntries } from './utils/brandShowcaseStorage';
import { loadCachedProducts } from './utils/catalogCache';

import QRScannerModal from './components/QRScannerModal';
import SearchModal from './components/SearchModal';
import VoiceModal from './components/VoiceModal';
import MyKINGChannel from './components/MyKINGChannel';
import SecretAdminPanel from './components/SecretAdminPanel';
import AuthModal from './components/AuthModal';
import PostMediaPickerModal from './components/PostMediaPickerModal';
import PostEditorModal from './components/PostEditorModal';

import BottomNavigation from './components/BottomNavigation';

export default function App() {
  const { user, isAuthModalOpen, openAuthModal, closeAuthModal, loginWithGoogle } = useAuth();

  const extractWatchVideoId = (pathname: string, search: string): string | null => {
    const match = pathname.match(/^\/watch\/([^/?#]+)/i);
    if (match && match[1]) {
      try {
        return decodeURIComponent(match[1]);
      } catch {
        return match[1];
      }
    }
    const videoParam = new URLSearchParams(search).get('video');
    return videoParam ? videoParam.trim() : null;
  };

  const [activeBrandShowcaseEntry, setActiveBrandShowcaseEntry] = useState<BrandShowcaseEntry | null>(null);

  const [watchVideoId, setWatchVideoId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return extractWatchVideoId(window.location.pathname, window.location.search);
  });

  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window !== 'undefined' && /^\/watch\/[^/?#]+/i.test(window.location.pathname)) {
      return false;
    }
    return true;
  });
  useEffect(() => {
    if (!showSplash) return;
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 1500);
    return () => clearTimeout(timer);
  }, [showSplash]);

  const normalizeRoutePath = (pathname: string) =>
    pathname.toLowerCase().replace(/\/+$/, '') || '/';

  const isStandaloneShopApp = React.useMemo(() => {
    if (typeof window === 'undefined') return false;
    const isCapacitorNative = Boolean((window as any).Capacitor?.isNativePlatform?.());
    const envStandalone = import.meta.env.VITE_KING_SHOP_STANDALONE === 'true';
    const queryStandalone = new URLSearchParams(window.location.search).get('app') === 'kingshop';
    return isCapacitorNative || envStandalone || queryStandalone;
  }, []);

  const [activeTab, setActiveTab] = useState<string>(() => {
    const path = typeof window !== 'undefined' ? normalizeRoutePath(window.location.pathname) : '/';
    const initialWatchId = typeof window !== 'undefined'
      ? extractWatchVideoId(window.location.pathname, window.location.search)
      : null;
    if (initialWatchId && !isStandaloneShopApp) return 'WATCH';
    if (isStandaloneShopApp) return 'CATALOG';
    if (path === '/gamepix') return 'GAMEPIX';
    if (path === '/catalog' || path === '/shop') return 'CATALOG';
    if (path === '/privacy-policy') return 'PRIVACY_POLICY';
    if (path === '/terms' || path === '/terms-of-service') return 'TERMS_OF_SERVICE';
    return 'HOME';
  });
  const [gamingTab, setGamingTab] = useState<string>('LOBBY');

  React.useEffect(() => {
    const handlePopState = () => {
      const path = normalizeRoutePath(window.location.pathname);
      const poppedWatchId = extractWatchVideoId(window.location.pathname, window.location.search);
      if (poppedWatchId) {
        setWatchVideoId(poppedWatchId);
        setActiveTab('WATCH');
      } else if (path === '/gamepix') {
        setWatchVideoId(null);
        setActiveTab('GAMEPIX');
      } else if (path === '/catalog' || path === '/shop') {
        setWatchVideoId(null);
        setActiveTab('CATALOG');
      } else if (path === '/privacy-policy') {
        setWatchVideoId(null);
        setActiveTab('PRIVACY_POLICY');
      } else if (path === '/terms' || path === '/terms-of-service') {
        setWatchVideoId(null);
        setActiveTab('TERMS_OF_SERVICE');
      } else {
        setWatchVideoId(null);
        setActiveTab('HOME');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const [isQROpen, setIsQROpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [watchReturnTab, setWatchReturnTab] = useState<'HOME' | 'VIDEOS'>('VIDEOS');
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [viewingProfileUserId, setViewingProfileUserId] = useState<string | null>(null);
  const [isVideoFullScreen, setIsVideoFullScreen] = useState(false);
  const [isChildOverlayOpen, setIsChildOverlayOpen] = useState(false);
  const [isPostPickerOpen, setIsPostPickerOpen] = useState(false);
  const [isPostEditorOpen, setIsPostEditorOpen] = useState(false);
  const [postEditorInitialFile, setPostEditorInitialFile] = useState<File | null>(null);
  const [postCreationType, setPostCreationType] = useState<'post' | 'story'>('post');
  const [postSelectionKey, setPostSelectionKey] = useState(0);
  const [postToastMsg, setPostToastMsg] = useState<string | null>(null);

  const showPostToast = (msg: string) => {
    setPostToastMsg(msg);
    setTimeout(() => setPostToastMsg(null), 3500);
  };

  const handleOpenPostPicker = () => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    setIsPostPickerOpen(true);
  };

  const handlePostMediaSelected = (file: File, nextCreationType: 'post' | 'story' = 'post') => {
    setIsPostPickerOpen(false);
    setPostEditorInitialFile(file);
    setPostCreationType(nextCreationType);
    setPostSelectionKey((k) => k + 1);
    setIsPostEditorOpen(true);
  };

  const handleOpenWatchFromHome = (videoId: string) => {
    if (!videoId) return;
    setWatchReturnTab('HOME');
    setWatchVideoId(videoId);
    setActiveTab('WATCH');
    window.history.pushState({}, '', `/watch/${encodeURIComponent(videoId)}`);
  };

  useEffect(() => {
    if (activeTab.toUpperCase() !== 'VIDEOS' || isProfileOpen) {
      setIsVideoFullScreen(false);
    }
  }, [activeTab, isProfileOpen]);

  useEffect(() => {
    setIsChildOverlayOpen(false);
  }, [activeTab]);

  const [isAdminAuthPromptOpen, setIsAdminAuthPromptOpen] = useState(false);
  const [isSecretAdminOpen, setIsSecretAdminOpen] = useState(false);

  const isSuperAdminAuthed = Boolean(
    user?.email === 'waqaahmad1230@gmail.com' && user?.emailVerified === true
  );

  const handleOpenSecretAdminTrigger = () => {
    if (isSuperAdminAuthed) {
      setIsSecretAdminOpen(true);
    } else {
      setIsAdminAuthPromptOpen(true);
    }
  };

  const handleOpenCreatorProfile = (creatorUid: string) => {
    if (!creatorUid) return;
    setViewingProfileUserId(creatorUid);
    setIsProfileOpen(true);
  };

  const renderContent = () => {
    if (activeBrandShowcaseEntry) {
      const cached = loadCachedProducts();
      return (
        <BrandMobileShowcaseView
          entry={activeBrandShowcaseEntry}
          catalogProducts={cached.items}
          allShowcaseEntries={getStoredShowcaseEntries()}
          onBack={() => setActiveBrandShowcaseEntry(null)}
          onSelectOtherShowcase={(entry) => setActiveBrandShowcaseEntry(entry)}
          onOrderNow={(product) => {
            setActiveBrandShowcaseEntry(null);
            setActiveTab('CATALOG');
          }}
        />
      );
    }

    switch (activeTab.toUpperCase()) {
      case 'HOME':
        return (
          <HomeView
            onOpenQR={() => setIsQROpen(true)}
            onOpenWatchVideo={handleOpenWatchFromHome}
            onFullScreenOverlayChange={setIsChildOverlayOpen}
            onOpenCreatorProfile={handleOpenCreatorProfile}
            onSelectBrandShowcase={(entry) => setActiveBrandShowcaseEntry(entry)}
            onOpenTab={(tab) => {
              setActiveTab(tab);
              if (tab.toUpperCase() === 'CATALOG' && window.location.pathname.toLowerCase() !== '/catalog') {
                window.history.pushState({}, '', '/catalog');
              }
            }}
          />
        );
      case 'GAMEPIX':
        return (
          <GamePixZoneView
            onBack={() => {
              setActiveTab('GAMES');
              if (window.location.pathname.toLowerCase() === '/gamepix') {
                window.history.pushState({}, '', '/');
              }
            }}
          />
        );
      case 'GAMES':
        return (
          <GamesView
            gamingTab={gamingTab}
            onSelectGamingTab={(tab) => setGamingTab(tab)}
            onOverlayChange={setIsChildOverlayOpen}
            onOpenGamePix={() => {
              setActiveTab('GAMEPIX');
              window.history.pushState({}, '', '/gamepix');
            }}
          />
        );
      case 'WATCH':
        return (
          <WatchPage
            videoId={watchVideoId || ''}
            onBackToFeed={() => {
              setWatchVideoId(null);
              setActiveTab(watchReturnTab);
              setWatchReturnTab('VIDEOS');
              if (
                window.location.pathname.toLowerCase().startsWith('/watch') ||
                window.location.search.includes('video=')
              ) {
                window.history.pushState({}, '', '/');
              }
            }}
            onOpenCreatorProfile={(creatorUid) => {
              setViewingProfileUserId(creatorUid);
              setIsProfileOpen(true);
            }}
          />
        );
      case 'VIDEOS':
        return (
          <VideosView
            currentTab={activeTab}
            isInVideoSection={activeTab.toUpperCase() === 'VIDEOS' && !isProfileOpen && !isSecretAdminOpen}
            onOpenCreatorProfile={(creatorUid) => {
              setViewingProfileUserId(creatorUid);
              setIsProfileOpen(true);
            }}
            onFullScreenChange={(isFullScreen) => setIsVideoFullScreen(isFullScreen)}
          />
        );
      case 'MOBILE':
      case 'LIBRARY':
        return <LibraryView onOverlayChange={setIsChildOverlayOpen} />;
      case 'CATALOG':
      case 'SHOP':
        return (
          <CatalogView
            isStandalone={isStandaloneShopApp}
            onBackToHome={
              isStandaloneShopApp
                ? undefined
                : () => {
                    setActiveTab('HOME');
                    if (['/catalog', '/shop'].includes(window.location.pathname.toLowerCase())) {
                      window.history.replaceState({}, '', '/');
                    }
                  }
            }
            onOpenSecretAdminTrigger={handleOpenSecretAdminTrigger}
          />
        );
      case 'PRIVACY_POLICY':
        return (
          <PrivacyPolicy
            onBack={() => {
              setActiveTab('HOME');
              if (normalizeRoutePath(window.location.pathname) !== '/') {
                window.history.pushState({}, '', '/');
              }
            }}
          />
        );
      case 'TERMS_OF_SERVICE':
        return (
          <TermsOfService
            onBack={() => {
              setActiveTab('HOME');
              if (normalizeRoutePath(window.location.pathname) !== '/') {
                window.history.pushState({}, '', '/');
              }
            }}
          />
        );
      default:
        return (
          <HomeView
            onOpenQR={() => setIsQROpen(true)}
            onOpenWatchVideo={handleOpenWatchFromHome}
            onFullScreenOverlayChange={setIsChildOverlayOpen}
            onOpenCreatorProfile={handleOpenCreatorProfile}
            onSelectBrandShowcase={(entry) => setActiveBrandShowcaseEntry(entry)}
            onOpenTab={(tab) => {
              setActiveTab(tab);
              if (tab.toUpperCase() === 'CATALOG' && window.location.pathname.toLowerCase() !== '/catalog') {
                window.history.pushState({}, '', '/catalog');
              }
            }}
          />
        );
    }
  };

  if (showSplash) {
    const isShopSplash =
      isStandaloneShopApp ||
      (typeof window !== 'undefined' &&
        ['/catalog', '/shop'].includes(normalizeRoutePath(window.location.pathname)));
    if (isShopSplash) {
      return (
        <div className="fixed inset-0 z-50 bg-gradient-to-br from-[#2563EB] via-[#1D4ED8] to-[#1E40AF] flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-300 select-none">
          <div className="w-24 h-24 rounded-3xl bg-white shadow-2xl shadow-blue-950/30 mb-5 flex items-center justify-center relative">
            <svg viewBox="0 0 24 24" fill="none" className="w-11 h-11 text-[#1D4ED8]" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
              <path d="M3 6h18" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
            <span className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-[#1D4ED8] ring-4 ring-[#2563EB] flex items-center justify-center shadow-lg">
              <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4 text-[#FACC15]" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" />
                <path d="M5 21h14" />
              </svg>
            </span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            KING SHOP
          </h1>
          <p className="text-xs font-semibold text-blue-100 tracking-wide mt-2">
            Shop Smart · Live Better
          </p>
        </div>
      );
    }
    return (
      <div className="fixed inset-0 z-50 bg-[#1E2FFF] flex flex-col items-center justify-center p-4 text-center animate-in fade-in duration-500 select-none">
        <div className="w-28 h-28 rounded-3xl bg-black/30 border-2 border-[#FFD700] shadow-[0_0_30px_rgba(255,215,0,0.5)] overflow-hidden p-1 mb-5 flex items-center justify-center animate-bounce">
          <img src="/logo.png" alt="KING Logo" className="w-full h-full object-cover rounded-2xl" />
        </div>
        <h1 className="text-3xl font-black italic tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-[#FFD700] via-amber-200 to-yellow-500 uppercase drop-shadow-[0_2px_10px_rgba(255,215,0,0.6)]">
          KING
        </h1>
        <p className="text-xs font-bold text-amber-200 tracking-wider uppercase mt-2 opacity-90">
          Loading Gaming & Entertainment Vault...
        </p>
      </div>
    );
  }

  const normalizedTab = activeTab.toUpperCase();
  const isCatalogPage = normalizedTab === 'CATALOG' || normalizedTab === 'SHOP';
  const isHomeTab =
    normalizedTab === 'HOME' ||
    ![
      'GAMEPIX',
      'GAMES',
      'WATCH',
      'VIDEOS',
      'MOBILE',
      'LIBRARY',
      'CATALOG',
      'SHOP',
      'PRIVACY_POLICY',
      'TERMS_OF_SERVICE',
    ].includes(normalizedTab);
  const isHeaderAllowedTab =
    isHomeTab ||
    normalizedTab === 'GAMES' ||
    normalizedTab === 'VIDEOS' ||
    normalizedTab === 'LIBRARY' ||
    normalizedTab === 'MOBILE';
  const hasAnyOverlay =
    isQROpen ||
    isSearchOpen ||
    isVoiceOpen ||
    isPostPickerOpen ||
    isPostEditorOpen ||
    isProfileOpen ||
    isAuthModalOpen ||
    isAdminAuthPromptOpen ||
    isSecretAdminOpen ||
    isVideoFullScreen ||
    isChildOverlayOpen;
  const hideHeaderForFullScreenVideo =
    normalizedTab === 'WATCH' || (normalizedTab === 'VIDEOS' && isVideoFullScreen);

  return (
    <div
      className={`app-container min-h-screen m-0 p-0 ${
        isHomeTab
          ? 'bg-[#F0F2F5] text-slate-900'
          : isCatalogPage
          ? 'bg-[#F8FAFC] text-slate-900'
          : 'bg-[#040812] text-white'
      } flex flex-col font-sans selection:bg-blue-500/20`}
    >
      {isHeaderAllowedTab && !hasAnyOverlay && (
        <TopHeader
          user={user}
          fixed={isHomeTab}
          lightMode={isHomeTab}
          onOpenQR={() => setIsQROpen(true)}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenPost={handleOpenPostPicker}
          onOpenVoice={() => setIsVoiceOpen(true)}
          onOpenCatalog={() => {
            setActiveTab('CATALOG');
            if (window.location.pathname.toLowerCase() !== '/catalog') {
              window.history.pushState({}, '', '/catalog');
            }
          }}
          onOpenProfile={() => {
            setViewingProfileUserId(null);
            setIsProfileOpen(true);
          }}
          onOpenSecretAdminTrigger={handleOpenSecretAdminTrigger}
        />
      )}

      <main className={`flex-1 mx-auto w-full pt-0 mt-0 ${isCatalogPage ? 'max-w-4xl' : 'max-w-md overflow-y-auto'}`}>
        {renderContent()}
      </main>

      {hideHeaderForFullScreenVideo || isCatalogPage ? null : (
        <BottomNavigation
          activeTab={normalizedTab === 'GAMEPIX' ? 'GAMES' : activeTab}
          lightMode={isHomeTab}
          setActiveTab={(tab) => {
            setIsVideoFullScreen(false);
            setIsChildOverlayOpen(false);
            setActiveTab(tab);
            const currentPath = normalizeRoutePath(window.location.pathname);
            if (
              currentPath === '/gamepix' ||
              currentPath === '/catalog' ||
              currentPath === '/shop' ||
              currentPath === '/privacy-policy' ||
              currentPath === '/terms' ||
              currentPath === '/terms-of-service'
            ) {
              window.history.pushState({}, '', '/');
            }
          }}
        />
      )}

      <QRScannerModal
        isOpen={isQROpen}
        onClose={() => setIsQROpen(false)}
      />

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onOpenCreatorProfile={(uid) => {
          setIsSearchOpen(false);
          handleOpenCreatorProfile(uid);
        }}
        onOpenQR={() => {
          setIsSearchOpen(false);
          setIsQROpen(true);
        }}
        onOpenVoice={() => {
          setIsSearchOpen(false);
          setIsVoiceOpen(true);
        }}
      />

      <VoiceModal
        isOpen={isVoiceOpen}
        onClose={() => setIsVoiceOpen(false)}
      />

      <MyKINGChannel
        isOpen={isProfileOpen}
        onClose={() => {
          setIsProfileOpen(false);
          setViewingProfileUserId(null);
        }}
        currentUser={user}
        profileUserId={viewingProfileUserId}
        onOpenTab={(tab) => {
          setActiveTab(tab);
          setIsProfileOpen(false);
          setViewingProfileUserId(null);
        }}
        onOpenSecretAdminTrigger={() => {
          setIsProfileOpen(false);
          setViewingProfileUserId(null);
          handleOpenSecretAdminTrigger();
        }}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={closeAuthModal}
        theme={isStandaloneShopApp || ["CATALOG", "SHOP"].includes(activeTab.toUpperCase()) ? "light" : "dark"}
      />

      {isAdminAuthPromptOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-auth-prompt-title"
          onClick={() => setIsAdminAuthPromptOpen(false)}
          className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#0c1424] border border-amber-500/50 rounded-3xl p-6 shadow-2xl space-y-4 text-center"
          >
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 mx-auto text-xl">
              👑
            </div>
            <div>
              <h3 id="admin-auth-prompt-title" className="text-base font-black text-white">
                Super Admin Access Required
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Access to the KING Management Console is strictly restricted to verified Super Admin credentials.
              </p>
            </div>

            <div className="p-3 bg-[#040813] border border-gray-800 rounded-xl text-left space-y-1">
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Authorized Account</div>
              <div className="text-xs font-mono text-amber-300 font-semibold truncate">waqaahmad1230@gmail.com</div>
              {user?.email && (
                <div className="text-[10px] text-red-400 pt-1">
                  Signed in as: <span className="font-mono text-slate-300">{user.email}</span> (Unauthorized)
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAdminAuthPromptOpen(false)}
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await loginWithGoogle();
                    setIsAdminAuthPromptOpen(false);
                  } catch (err) {
                    console.error('Admin Google sign-in failed:', err);
                  }
                }}
                className="flex-1 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black text-xs font-black rounded-xl shadow-lg shadow-amber-500/20 transition cursor-pointer"
              >
                Sign In with Google
              </button>
            </div>
          </div>
        </div>
      )}

      <SecretAdminPanel
        isOpen={isSecretAdminOpen}
        onClose={() => setIsSecretAdminOpen(false)}
      />

      <PostMediaPickerModal
        isOpen={isPostPickerOpen}
        onClose={() => setIsPostPickerOpen(false)}
        onMediaSelected={handlePostMediaSelected}
      />

      <PostEditorModal
        isOpen={isPostEditorOpen}
        initialFile={postEditorInitialFile}
        selectionKey={postSelectionKey}
        creationType={postCreationType}
        onClose={() => {
          setIsPostEditorOpen(false);
          setPostEditorInitialFile(null);
          setPostCreationType('post');
        }}
        onRetake={() => {
          setIsPostEditorOpen(false);
          setPostEditorInitialFile(null);
          setPostCreationType('post');
          setIsPostPickerOpen(true);
        }}
        onPublished={(info) => {
          if (info.contentType === 'video') {
            showPostToast('Video published to Home Feed & Video Section!');
            if (activeTab.toUpperCase() !== 'HOME' && activeTab.toUpperCase() !== 'VIDEOS') {
              setActiveTab('HOME');
            }
          } else {
            showPostToast('Photo published to Home Feed!');
            if (activeTab.toUpperCase() !== 'HOME') {
              setActiveTab('HOME');
            }
          }
        }}
      />

      {postToastMsg && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[190] bg-slate-900 border border-blue-500/40 text-white font-bold text-xs px-4 py-2 rounded-full shadow-2xl animate-in fade-in">
          {postToastMsg}
        </div>
      )}
      
    </div>
  );
}
