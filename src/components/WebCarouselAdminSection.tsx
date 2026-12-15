import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  Film,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Loader2,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  BrandBannerHeight,
  BrandCoverCtaActionType,
  BrandCoverImageFit,
  BrandCoverImagePosition,
  BrandCoverTextAlign,
  BrandCoverTextPlacement,
  CompanyBrandBannerPhoto,
  HorizontalCarouselCardItem,
  MiniGalleryPhotoItem,
  MiniPlayerSize,
  VideoAspectMode,
  WebCarousel,
  WebCarouselItem,
  WebCarouselPage,
  WebCarouselSystemState,
  WebFullImageScreenSection,
  WebPageAnimationStyleId,
  WebPageDesignStyleId,
  WebPageSection,
  WebPageSectionType,
} from '../types/webCarousel';
import {
  MAX_COMPANY_BRAND_BANNER_PHOTOS,
  MAX_FULL_IMAGE_SCREEN_ITEMS,
  applyWebPageAnimationStyle,
  applyWebPageDesignStyle,
  createDefaultBrandCover,
  createSectionTemplate,
  resolveShowcaseAnimationStyle,
  restorePreviousWebPageDesignStyle,
  sanitizeWebPageSocialLinks,
} from '../utils/webCarousel';
import { getWebPageDesignTheme } from '../utils/webDesignStyles';
import {
  fetchAdminWebCarousels,
  getStoredWebCarouselState,
  saveAdminWebCarousels,
} from '../utils/webCarouselStorage';
import { uploadFileToCloudinary } from '../utils/cloudinaryUpload';
import type { CatalogProduct } from '../types/catalog';
import { subscribeCatalogProducts } from '../services/catalogService';
import { loadCachedProducts } from '../utils/catalogCache';
import WebCarouselPageView from './WebCarouselPageView';
import WebDesignGalleryModal from './WebDesignGalleryModal';
import {
  PhotoUploadStudioPanel,
  VideoUploadStudioPanel,
} from './WebCarouselMediaStudios';

interface WebCarouselAdminSectionProps {
  isSuperAdminAuthed: boolean;
  showToast: (msg: string) => void;
}

const SECTION_TYPE_LABELS: Array<{ type: WebPageSectionType; label: string }> = [
  { type: 'heading_description', label: 'Heading + Description' },
  { type: 'image', label: 'Image Block' },
  { type: 'full_image_screen', label: 'Full Image Screen' },
  { type: 'video', label: 'Video Block' },
  { type: 'image_text', label: 'Image + Text Split' },
  { type: 'video_text', label: 'Video + Text Split' },
  { type: 'promo_banner', label: 'Promo / Announcement Banner' },
  { type: 'horizontal_carousel', label: 'Horizontal Carousel Row' },
  { type: 'photo_gallery', label: 'Mini Photo Gallery' },
  { type: 'custom_content', label: 'Custom Background Block' },
];

export default function WebCarouselAdminSection({
  isSuperAdminAuthed,
  showToast,
}: WebCarouselAdminSectionProps) {
  const [state, setState] = useState<WebCarouselSystemState>(() => getStoredWebCarouselState());
  const [adminSubTab, setAdminSubTab] = useState<'carousels' | 'pages'>('carousels');
  const [selectedCarouselId, setSelectedCarouselId] = useState<string>(
    () => getStoredWebCarouselState().carousels[0]?.id || ''
  );
  const [selectedPageId, setSelectedPageId] = useState<string>(
    () => getStoredWebCarouselState().pages[0]?.id || ''
  );
  const [pageSubTab, setPageSubTab] = useState<
    'cover' | 'full_image_screen' | 'photo_studio' | 'video_studio' | 'sections' | 'media_gallery'
  >('cover');
  const [isLoadingRemote, setIsLoadingRemote] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState<string | null>(null);
  const [previewPage, setPreviewPage] = useState<WebCarouselPage | null>(null);
  const [isDesignGalleryOpen, setIsDesignGalleryOpen] = useState(false);
  const [isApplyingDesign, setIsApplyingDesign] = useState(false);
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>(
    () => loadCachedProducts().items
  );

  useEffect(() => {
    if (!isSuperAdminAuthed) return;
    let cancelled = false;
    setIsLoadingRemote(true);
    void fetchAdminWebCarousels()
      .then((res) => {
        if (cancelled) return;
        setState(res.state);
        if (res.state.carousels[0] && !res.state.carousels.some((c) => c.id === selectedCarouselId)) {
          setSelectedCarouselId(res.state.carousels[0].id);
        }
        if (res.state.pages[0] && !res.state.pages.some((p) => p.id === selectedPageId)) {
          setSelectedPageId(res.state.pages[0].id);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingRemote(false);
      });

    const unsubscribeProducts = subscribeCatalogProducts(true, (list) => {
      if (!cancelled) setCatalogProducts(list);
    });

    return () => {
      cancelled = true;
      unsubscribeProducts();
    };
  }, [isSuperAdminAuthed]);

  if (!isSuperAdminAuthed) {
    return (
      <div className="p-8 text-center bg-slate-950 rounded-3xl border border-red-500/30 space-y-3">
        <ShieldCheck className="w-8 h-8 text-red-400 mx-auto" />
        <h3 className="text-sm font-bold text-white">Super Admin Authorization Required</h3>
        <p className="text-xs text-slate-400">
          Only verified Super Admin (waqaahmad1230@gmail.com) can manage Web-Style Carousels and Dedicated Pages.
        </p>
      </div>
    );
  }

  const mutateState = (updater: (prev: WebCarouselSystemState) => WebCarouselSystemState) => {
    setState((prev) => updater(prev));
    setHasUnsavedChanges(true);
  };

  const handlePersistAll = async () => {
    setIsSaving(true);
    try {
      const res = await saveAdminWebCarousels(state);
      setState(res.saved);
      setHasUnsavedChanges(false);
      if (res.syncedRemote) {
        showToast('Web Carousels & Pages saved and synced to server.');
      } else {
        showToast(res.errorMessage || 'Web Carousels & Pages saved locally.');
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to save Web Carousels configuration.');
    } finally {
      setIsSaving(false);
    }
  };

  const uploadSingleMedia = async (
    file: File,
    resourceType: 'image' | 'video',
    onSuccessUrl: (url: string) => void
  ) => {
    setUploadStatusText(`Uploading ${file.name}...`);
    try {
      const secureUrl = await uploadFileToCloudinary(file, resourceType, (pct, msg) => {
        setUploadStatusText(`${msg} (${pct}%)`);
      });
      onSuccessUrl(secureUrl);
      showToast(`Uploaded ${file.name}`);
    } catch (err: any) {
      showToast(err?.message || `Upload failed for ${file.name}`);
    } finally {
      setUploadStatusText(null);
    }
  };

  const selectedCarousel =
    state.carousels.find((c) => c.id === selectedCarouselId) || state.carousels[0] || null;
  const selectedPage =
    state.pages.find((p) => p.id === selectedPageId) || state.pages[0] || null;

  // --- CAROUSEL HANDLERS ---
  const handleCreateCarousel = () => {
    const now = new Date().toISOString();
    const id = `wc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newCarousel: WebCarousel = {
      id,
      title: `New Carousel ${state.carousels.length + 1}`,
      subtitle: 'Curated web stories inside KING SHOP',
      displayOrder: state.carousels.length + 1,
      isVisible: true,
      isPublished: true,
      autoSlide: false,
      items: [],
      createdAt: now,
      updatedAt: now,
    };
    mutateState((prev) => ({
      ...prev,
      carousels: [...prev.carousels, newCarousel],
    }));
    setSelectedCarouselId(id);
    showToast('Added new carousel container.');
  };

  const handleMoveCarousel = (carouselId: string, dir: -1 | 1) => {
    mutateState((prev) => {
      const sorted = [...prev.carousels].sort((a, b) => a.displayOrder - b.displayOrder);
      const idx = sorted.findIndex((c) => c.id === carouselId);
      const targetIdx = idx + dir;
      if (idx < 0 || targetIdx < 0 || targetIdx >= sorted.length) return prev;
      [sorted[idx], sorted[targetIdx]] = [sorted[targetIdx], sorted[idx]];
      return {
        ...prev,
        carousels: sorted.map((c, i) => ({ ...c, displayOrder: i + 1 })),
      };
    });
  };

  const handleDeleteCarousel = (carouselId: string) => {
    mutateState((prev) => {
      const remaining = prev.carousels
        .filter((c) => c.id !== carouselId)
        .map((c, i) => ({ ...c, displayOrder: i + 1 }));
      return { ...prev, carousels: remaining };
    });
    showToast('Deleted carousel.');
  };

  const handleUpdateCarousel = (carouselId: string, patch: Partial<WebCarousel>) => {
    mutateState((prev) => ({
      ...prev,
      carousels: prev.carousels.map((c) =>
        c.id === carouselId ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c
      ),
    }));
  };

  const handleAddCarouselItem = (carouselId: string) => {
    const defaultPageId = state.pages[0]?.id || '';
    const itemId = `wci_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    mutateState((prev) => ({
      ...prev,
      carousels: prev.carousels.map((c) => {
        if (c.id !== carouselId) return c;
        const newItem: WebCarouselItem = {
          id: itemId,
          carouselId,
          title: `New Story ${c.items.length + 1}`,
          subtitle: 'Tap to open dedicated web showcase page',
          badgeText: 'Featured',
          thumbnailUrl: '',
          order: c.items.length + 1,
          isVisible: true,
          isPublished: true,
          pageId: defaultPageId,
        };
        return { ...c, items: [...c.items, newItem] };
      }),
    }));
  };

  const handleUpdateCarouselItem = (
    carouselId: string,
    itemId: string,
    patch: Partial<WebCarouselItem>
  ) => {
    mutateState((prev) => ({
      ...prev,
      carousels: prev.carousels.map((c) =>
        c.id === carouselId
          ? {
              ...c,
              items: c.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
            }
          : c
      ),
    }));
  };

  const handleMoveCarouselItem = (carouselId: string, itemId: string, dir: -1 | 1) => {
    mutateState((prev) => ({
      ...prev,
      carousels: prev.carousels.map((c) => {
        if (c.id !== carouselId) return c;
        const sorted = [...c.items].sort((a, b) => a.order - b.order);
        const idx = sorted.findIndex((i) => i.id === itemId);
        const targetIdx = idx + dir;
        if (idx < 0 || targetIdx < 0 || targetIdx >= sorted.length) return c;
        [sorted[idx], sorted[targetIdx]] = [sorted[targetIdx], sorted[idx]];
        return {
          ...c,
          items: sorted.map((it, i) => ({ ...it, order: i + 1 })),
        };
      }),
    }));
  };

  const handleDeleteCarouselItem = (carouselId: string, itemId: string) => {
    mutateState((prev) => ({
      ...prev,
      carousels: prev.carousels.map((c) =>
        c.id === carouselId
          ? {
              ...c,
              items: c.items
                .filter((it) => it.id !== itemId)
                .map((it, i) => ({ ...it, order: i + 1 })),
            }
          : c
      ),
    }));
  };

  // --- DEDICATED PAGE HANDLERS ---
  const handleCreatePage = (attachToItem?: { carouselId: string; itemId: string }) => {
    const now = new Date().toISOString();
    const id = `page_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newPage: WebCarouselPage = {
      id,
      slug: `page-${state.pages.length + 1}`,
      title: `New Brand Story ${state.pages.length + 1}`,
      brandCover: createDefaultBrandCover(),
      sections: [createSectionTemplate('heading_description', 1)],
      miniPlayer: {
        enabled: true,
        defaultSize: 'medium',
        autoplayMutedWhenVisible: true,
      },
      miniGallery: {
        enabled: false,
        title: 'Mini Photo Gallery',
        description: 'Tap a thumbnail to preview or save.',
        images: [],
      },
      pageBackgroundColor: '#F8FAFC',
      isPublished: false,
      createdAt: now,
      updatedAt: now,
    };
    mutateState((prev) => ({
      ...prev,
      pages: [...prev.pages, newPage],
      carousels: attachToItem
        ? prev.carousels.map((c) =>
            c.id === attachToItem.carouselId
              ? {
                  ...c,
                  items: c.items.map((it) =>
                    it.id === attachToItem.itemId ? { ...it, pageId: id } : it
                  ),
                }
              : c
          )
        : prev.carousels,
    }));
    setSelectedPageId(id);
    setAdminSubTab('pages');
    setPageSubTab('cover');
    showToast('Created dedicated web page draft.');
  };

  const handleUpdatePage = (pageId: string, patch: Partial<WebCarouselPage>) => {
    mutateState((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p
      ),
    }));
  };

  const handleMutatePage = (
    pageId: string,
    updater: (prev: WebCarouselPage) => WebCarouselPage
  ) => {
    mutateState((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId ? { ...updater(p), updatedAt: new Date().toISOString() } : p
      ),
    }));
  };

  const handleDeletePage = (pageId: string) => {
    mutateState((prev) => ({
      ...prev,
      pages: prev.pages.filter((p) => p.id !== pageId),
    }));
    showToast('Deleted web page.');
  };

  const handleApplyDesignStyle = async (pageId: string, styleId: WebPageDesignStyleId) => {
    const nextState = applyWebPageDesignStyle(state, pageId, styleId);
    setState(nextState);
    setIsApplyingDesign(true);
    try {
      const res = await saveAdminWebCarousels(nextState);
      setState(res.saved);
      setHasUnsavedChanges(false);
      const appliedTheme = getWebPageDesignTheme(styleId);
      const targetPageTitle =
        res.saved.pages.find((p) => p.id === pageId)?.title || 'selected page';
      showToast(
        res.syncedRemote
          ? `Applied "${appliedTheme.name}" to "${targetPageTitle}" and saved.`
          : `Applied "${appliedTheme.name}" to "${targetPageTitle}" (saved locally).`
      );
    } catch (err: any) {
      setHasUnsavedChanges(true);
      showToast(err?.message || 'Applied locally; click Save & Publish Changes to sync.');
    } finally {
      setIsApplyingDesign(false);
    }
  };

  const handleRestorePreviousDesignStyle = async (pageId: string) => {
    const nextState = restorePreviousWebPageDesignStyle(state, pageId);
    setState(nextState);
    setIsApplyingDesign(true);
    try {
      const res = await saveAdminWebCarousels(nextState);
      setState(res.saved);
      setHasUnsavedChanges(false);
      const restoredPage = res.saved.pages.find((p) => p.id === pageId);
      const restoredTheme = getWebPageDesignTheme(restoredPage?.designStyle);
      showToast(`Restored "${restoredTheme.name}" on "${restoredPage?.title || 'page'}".`);
    } catch (err: any) {
      setHasUnsavedChanges(true);
      showToast(err?.message || 'Restored locally; click Save & Publish Changes to sync.');
    } finally {
      setIsApplyingDesign(false);
    }
  };

  const handleApplyAnimationStyle = async (
    pageId: string,
    animationStyle: WebPageAnimationStyleId
  ) => {
    const nextState = applyWebPageAnimationStyle(state, pageId, animationStyle);
    setState(nextState);
    try {
      const res = await saveAdminWebCarousels(nextState);
      setState(res.saved);
      setHasUnsavedChanges(false);
      const label =
        animationStyle === 'airborne_reveal' ? 'Airborne Reveal' : 'Premium Scroll Reveal';
      showToast(
        res.syncedRemote
          ? `Scroll animation set to "${label}" and saved.`
          : `Scroll animation set to "${label}" (saved locally).`
      );
    } catch (err: any) {
      setHasUnsavedChanges(true);
      showToast(err?.message || 'Animation updated locally; click Save & Publish Changes to sync.');
    }
  };

  const handleAddSection = (pageId: string, type: WebPageSectionType) => {
    const targetPage = state.pages.find((p) => p.id === pageId);
    if (
      type === 'full_image_screen' &&
      targetPage &&
      targetPage.sections.filter((s) => s.type === 'full_image_screen').length >=
        MAX_FULL_IMAGE_SCREEN_ITEMS
    ) {
      showToast(`Maximum ${MAX_FULL_IMAGE_SCREEN_ITEMS} Full Image Screen images allowed per page.`);
      return;
    }
    mutateState((prev) => ({
      ...prev,
      pages: prev.pages.map((p) => {
        if (p.id !== pageId) return p;
        if (
          type === 'full_image_screen' &&
          p.sections.filter((s) => s.type === 'full_image_screen').length >=
            MAX_FULL_IMAGE_SCREEN_ITEMS
        ) {
          return p;
        }
        const sec = createSectionTemplate(type, p.sections.length + 1);
        return { ...p, sections: [...p.sections, sec] };
      }),
    }));
  };

  const handleUpdateBannerPhotos = (
    pageId: string,
    updater: (current: CompanyBrandBannerPhoto[]) => CompanyBrandBannerPhoto[]
  ) => {
    mutateState((prev) => ({
      ...prev,
      pages: prev.pages.map((p) => {
        if (p.id !== pageId) return p;
        const current = [...(p.brandCover.bannerPhotos || [])].sort((a, b) => a.order - b.order);
        const next = updater(current)
          .slice(0, MAX_COMPANY_BRAND_BANNER_PHOTOS)
          .map((item, idx) => ({ ...item, order: idx + 1 }));
        return {
          ...p,
          updatedAt: new Date().toISOString(),
          brandCover: {
            ...p.brandCover,
            bannerPhotos: next,
          },
        };
      }),
    }));
  };

  const handleMoveBannerPhoto = (pageId: string, photoId: string, dir: -1 | 1) => {
    handleUpdateBannerPhotos(pageId, (current) => {
      const idx = current.findIndex((p) => p.id === photoId);
      const targetIdx = idx + dir;
      if (idx < 0 || targetIdx < 0 || targetIdx >= current.length) return current;
      const copy = [...current];
      [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
      return copy;
    });
  };

  const handleMoveFullImageScreen = (pageId: string, sectionId: string, dir: -1 | 1) => {
    mutateState((prev) => ({
      ...prev,
      pages: prev.pages.map((p) => {
        if (p.id !== pageId) return p;
        const normalized = [...p.sections]
          .sort((a, b) => a.order - b.order)
          .map((s, i) => ({ ...s, order: i + 1 }));
        const fullScreens = normalized.filter(
          (s): s is WebFullImageScreenSection => s.type === 'full_image_screen'
        );
        const idx = fullScreens.findIndex((s) => s.id === sectionId);
        const targetIdx = idx + dir;
        if (idx < 0 || targetIdx < 0 || targetIdx >= fullScreens.length) return p;
        const currentSec = fullScreens[idx];
        const swapSec = fullScreens[targetIdx];
        return {
          ...p,
          updatedAt: new Date().toISOString(),
          sections: normalized.map((s) => {
            if (s.id === currentSec.id) return { ...s, order: swapSec.order };
            if (s.id === swapSec.id) return { ...s, order: currentSec.order };
            return s;
          }),
        };
      }),
    }));
  };

  const handleUpdateSection = (
    pageId: string,
    sectionId: string,
    patch: Record<string, any>
  ) => {
    mutateState((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId
          ? {
              ...p,
              sections: p.sections.map((s) =>
                s.id === sectionId ? ({ ...s, ...patch } as WebPageSection) : s
              ),
            }
          : p
      ),
    }));
  };

  const handleMoveSection = (pageId: string, sectionId: string, dir: -1 | 1) => {
    mutateState((prev) => ({
      ...prev,
      pages: prev.pages.map((p) => {
        if (p.id !== pageId) return p;
        const sorted = [...p.sections].sort((a, b) => a.order - b.order);
        const idx = sorted.findIndex((s) => s.id === sectionId);
        const targetIdx = idx + dir;
        if (idx < 0 || targetIdx < 0 || targetIdx >= sorted.length) return p;
        [sorted[idx], sorted[targetIdx]] = [sorted[targetIdx], sorted[idx]];
        return {
          ...p,
          sections: sorted.map((s, i) => ({ ...s, order: i + 1 })),
        };
      }),
    }));
  };

  const handleDeleteSection = (pageId: string, sectionId: string) => {
    mutateState((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === pageId
          ? {
              ...p,
              sections: p.sections
                .filter((s) => s.id !== sectionId)
                .map((s, i) => ({ ...s, order: i + 1 })),
            }
          : p
      ),
    }));
  };

  return (
    <div className="space-y-4 text-slate-100">
      {/* Top Action Header */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#080d1a] border border-blue-500/30 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <LayoutTemplate className="w-5 h-5 text-blue-400" />
            <h3 className="text-sm sm:text-base font-black text-white">
              KING SHOP Web-Style Carousels &amp; Landing Page Builder
            </h3>
            {hasUnsavedChanges && (
              <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-bold">
                Unsaved Edits
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Configure multiple KING SHOP carousels, dedicated brand cover banners, 9 custom page section types, floating video mini-players &amp; mini photo galleries.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {selectedPage && (
            <button
              type="button"
              onClick={() => setPreviewPage(selectedPage)}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-4 h-4 text-sky-400" />
              <span>Preview Selected Page</span>
            </button>
          )}

          <button
            type="button"
            disabled={isSaving || isLoadingRemote}
            onClick={() => void handlePersistAll()}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 shadow-lg shadow-blue-600/20 cursor-pointer"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isSaving ? 'Saving...' : 'Save & Publish Changes'}</span>
          </button>
        </div>
      </div>

      {uploadStatusText && (
        <div className="px-4 py-2.5 rounded-xl bg-blue-950/70 border border-blue-500/40 text-xs font-bold text-blue-200 flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
          <span>{uploadStatusText}</span>
        </div>
      )}

      {/* Primary Builder Mode Tabs */}
      <div className="flex items-center gap-2 bg-[#080d1a] p-1.5 rounded-xl border border-slate-800">
        <button
          type="button"
          onClick={() => setAdminSubTab('carousels')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
            adminSubTab === 'carousels'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Carousels &amp; Items ({state.carousels.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setAdminSubTab('pages')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
            adminSubTab === 'pages'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Dedicated Web Pages ({state.pages.length})</span>
        </button>
      </div>

      {/* TAB A: CAROUSELS & ITEMS MANAGER */}
      {adminSubTab === 'carousels' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Carousel Selector Column */}
          <div className="lg:col-span-4 space-y-2.5 p-4 rounded-2xl bg-[#080d1a] border border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                Carousels
              </h4>
              <button
                type="button"
                onClick={handleCreateCarousel}
                className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Carousel</span>
              </button>
            </div>

            <div className="space-y-2">
              {[...state.carousels]
                .sort((a, b) => a.displayOrder - b.displayOrder)
                .map((carousel, idx, arr) => {
                  const isSel = selectedCarousel?.id === carousel.id;
                  return (
                    <div
                      key={carousel.id}
                      onClick={() => setSelectedCarouselId(carousel.id)}
                      className={`p-3 rounded-xl border cursor-pointer transition space-y-1.5 ${
                        isSel
                          ? 'bg-blue-950/40 border-blue-500'
                          : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-white truncate">
                          #{carousel.displayOrder} {carousel.title}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            carousel.isPublished && carousel.isVisible
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {carousel.isPublished && carousel.isVisible ? 'Live' : 'Hidden'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>{carousel.items.length} item(s)</span>
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveCarousel(carousel.id, -1)}
                            className="p-1 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === arr.length - 1}
                            onClick={() => handleMoveCarousel(carousel.id, 1)}
                            className="p-1 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCarousel(carousel.id)}
                            className="p-1 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300 cursor-pointer"
                            title="Delete Carousel"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Active Carousel Editor */}
          <div className="lg:col-span-8 space-y-4 p-4 sm:p-5 rounded-2xl bg-[#080d1a] border border-slate-800">
            {!selectedCarousel ? (
              <div className="text-center py-8 text-xs text-slate-400">
                Create a carousel to begin configuring KING SHOP story rows.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      Carousel Title
                    </label>
                    <input
                      type="text"
                      value={selectedCarousel.title}
                      onChange={(e) =>
                        handleUpdateCarousel(selectedCarousel.id, { title: e.target.value })
                      }
                      className="w-full bg-[#040711] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-300 block mb-1">
                      Carousel Subtitle
                    </label>
                    <input
                      type="text"
                      value={selectedCarousel.subtitle}
                      onChange={(e) =>
                        handleUpdateCarousel(selectedCarousel.id, { subtitle: e.target.value })
                      }
                      className="w-full bg-[#040711] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedCarousel.isPublished}
                      onChange={(e) =>
                        handleUpdateCarousel(selectedCarousel.id, { isPublished: e.target.checked })
                      }
                    />
                    <span>Published</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedCarousel.isVisible}
                      onChange={(e) =>
                        handleUpdateCarousel(selectedCarousel.id, { isVisible: e.target.checked })
                      }
                    />
                    <span>Visible in KING SHOP</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedCarousel.autoSlide}
                      onChange={(e) =>
                        handleUpdateCarousel(selectedCarousel.id, { autoSlide: e.target.checked })
                      }
                    />
                    <span>Auto-Slide Cards</span>
                  </label>
                </div>

                {/* Carousel Items List */}
                <div className="pt-3 border-t border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                      Carousel Items ({selectedCarousel.items.length})
                    </h4>
                    <button
                      type="button"
                      onClick={() => handleAddCarouselItem(selectedCarousel.id)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Carousel Item</span>
                    </button>
                  </div>

                  {selectedCarousel.items
                    .slice()
                    .sort((a, b) => a.order - b.order)
                    .map((item, idx, arr) => {
                      const linkedPage = state.pages.find((p) => p.id === item.pageId);
                      return (
                        <div
                          key={item.id}
                          className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-white">
                              Item #{item.order}: {item.title}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() =>
                                  handleMoveCarouselItem(selectedCarousel.id, item.id, -1)
                                }
                                className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === arr.length - 1}
                                onClick={() =>
                                  handleMoveCarouselItem(selectedCarousel.id, item.id, 1)
                                }
                                className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteCarouselItem(selectedCarousel.id, item.id)
                                }
                                className="p-1.5 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 block mb-1">
                                Title
                              </label>
                              <input
                                type="text"
                                value={item.title}
                                onChange={(e) =>
                                  handleUpdateCarouselItem(selectedCarousel.id, item.id, {
                                    title: e.target.value,
                                  })
                                }
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 block mb-1">
                                Badge Tag
                              </label>
                              <input
                                type="text"
                                value={item.badgeText}
                                onChange={(e) =>
                                  handleUpdateCarouselItem(selectedCarousel.id, item.id, {
                                    badgeText: e.target.value,
                                  })
                                }
                                placeholder="Featured / Collection"
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 block mb-1">
                                Opens Dedicated Page
                              </label>
                              <select
                                value={item.pageId}
                                onChange={(e) =>
                                  handleUpdateCarouselItem(selectedCarousel.id, item.id, {
                                    pageId: e.target.value,
                                  })
                                }
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              >
                                <option value="">Select page...</option>
                                {state.pages.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.title} ({p.isPublished ? 'Published' : 'Draft'})
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 block mb-1">
                                Card Subtitle
                              </label>
                              <input
                                type="text"
                                value={item.subtitle}
                                onChange={(e) =>
                                  handleUpdateCarouselItem(selectedCarousel.id, item.id, {
                                    subtitle: e.target.value,
                                  })
                                }
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                              {item.thumbnailUrl && (
                                <img
                                  src={item.thumbnailUrl}
                                  alt={item.title}
                                  className="w-12 h-10 rounded-lg object-cover border border-slate-700 shrink-0"
                                />
                              )}
                              <label className="px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-blue-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                                <Upload className="w-3.5 h-3.5" />
                                <span>Upload Cover Photo</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (!file) return;
                                    void uploadSingleMedia(file, 'image', (url) =>
                                      handleUpdateCarouselItem(selectedCarousel.id, item.id, {
                                        thumbnailUrl: url,
                                      })
                                    );
                                  }}
                                />
                              </label>

                              {linkedPage ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedPageId(linkedPage.id);
                                    setAdminSubTab('pages');
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
                                >
                                  Edit Linked Page
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCreatePage({
                                      carouselId: selectedCarousel.id,
                                      itemId: item.id,
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold cursor-pointer"
                                >
                                  + Create Dedicated Page
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-4 text-xs text-slate-300">
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={item.isPublished}
                                onChange={(e) =>
                                  handleUpdateCarouselItem(selectedCarousel.id, item.id, {
                                    isPublished: e.target.checked,
                                  })
                                }
                              />
                              <span>Published</span>
                            </label>
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={item.isVisible}
                                onChange={(e) =>
                                  handleUpdateCarouselItem(selectedCarousel.id, item.id, {
                                    isVisible: e.target.checked,
                                  })
                                }
                              />
                              <span>Visible</span>
                            </label>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB B: DEDICATED WEB PAGES BUILDER */}
      {adminSubTab === 'pages' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Page List Column */}
          <div className="lg:col-span-4 space-y-2.5 p-4 rounded-2xl bg-[#080d1a] border border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                Web Pages
              </h4>
              <button
                type="button"
                onClick={() => handleCreatePage()}
                className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Page</span>
              </button>
            </div>

            <div className="space-y-2">
              {state.pages.map((p) => {
                const isSel = selectedPage?.id === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPageId(p.id)}
                    className={`p-3 rounded-xl border cursor-pointer transition space-y-1.5 ${
                      isSel
                        ? 'bg-indigo-950/40 border-indigo-500'
                        : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-white truncate">{p.title}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          p.isPublished
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {p.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{p.sections.length} section(s)</span>
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setPreviewPage(p)}
                          className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-sky-300 cursor-pointer"
                          title="Preview"
                        >
                          <Eye className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePage(p.id)}
                          className="p-1 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300 cursor-pointer"
                          title="Delete Page"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Page Builder */}
          <div className="lg:col-span-8 space-y-4 p-4 sm:p-5 rounded-2xl bg-[#080d1a] border border-slate-800">
            {!selectedPage ? (
              <div className="text-center py-8 text-xs text-slate-400">
                Select or create a dedicated web page to edit its cover, sections, and galleries.
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">
                        Page Title
                      </label>
                      <input
                        type="text"
                        value={selectedPage.title}
                        onChange={(e) =>
                          handleUpdatePage(selectedPage.id, { title: e.target.value })
                        }
                        className="w-full bg-[#040711] border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">
                        Page Background Hex
                      </label>
                      <input
                        type="text"
                        value={selectedPage.pageBackgroundColor}
                        onChange={(e) =>
                          handleUpdatePage(selectedPage.id, {
                            pageBackgroundColor: e.target.value,
                          })
                        }
                        className="w-full bg-[#040711] border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    <button
                      type="button"
                      data-web-design-gallery-trigger="true"
                      onClick={() => setIsDesignGalleryOpen(true)}
                      className="px-3 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-400/50 text-indigo-200 text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                      <span>WEB DESIGN GALLERY</span>
                      <span className="text-[10px] font-semibold text-indigo-300/90">
                        · {getWebPageDesignTheme(selectedPage.designStyle).name}
                      </span>
                    </button>

                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-950/60 border border-sky-500/40 text-xs font-bold text-sky-100">
                      <Sparkles className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      <span className="text-[10px] uppercase tracking-wide text-sky-300">
                        Animation
                      </span>
                      <select
                        aria-label="Scroll Animation Style"
                        data-animation-style-select="true"
                        value={resolveShowcaseAnimationStyle(selectedPage)}
                        onChange={(e) =>
                          void handleApplyAnimationStyle(
                            selectedPage.id,
                            e.target.value as WebPageAnimationStyleId
                          )
                        }
                        className="bg-[#040711] border border-sky-500/40 rounded-lg px-2 py-1 text-[11px] font-bold text-white cursor-pointer"
                      >
                        <option value="premium_scroll_reveal">Premium Scroll Reveal</option>
                        <option value="airborne_reveal">Airborne Reveal</option>
                      </select>
                    </label>

                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedPage.isPublished}
                        onChange={(e) =>
                          handleUpdatePage(selectedPage.id, { isPublished: e.target.checked })
                        }
                      />
                      <span>{selectedPage.isPublished ? 'Published' : 'Draft Only'}</span>
                    </label>
                  </div>
                </div>

                {/* Linked Product, Order Link (BUY NOW) & Company / Brand (MORE MODELS) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pb-3 border-b border-slate-800">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 block mb-1">
                      Linked Product (BUY NOW Button)
                    </label>
                    <select
                      aria-label="Linked Product for BUY NOW"
                      value={selectedPage.linkedProductId || ''}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        const matched = catalogProducts.find((p) => p.id === nextId);
                        const patch: Partial<WebCarouselPage> = { linkedProductId: nextId };
                        if (!selectedPage.brandName && matched?.brand) {
                          patch.brandName = matched.brand;
                        }
                        handleUpdatePage(selectedPage.id, patch);
                      }}
                      className="w-full bg-[#040711] border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                    >
                      <option value="">-- Select KING SHOP Product --</option>
                      {catalogProducts
                        .filter((p) => p.isActive !== false)
                        .slice()
                        .sort((a, b) => a.name.localeCompare(b.name))
                        .map((p) => {
                          const price = p.discountPrice || p.originalPrice;
                          return (
                            <option key={p.id} value={p.id}>
                              {p.name}
                              {p.brand ? ` (${p.brand})` : ''} — Rs. {price.toLocaleString()}
                              {p.stock <= 0 ? ' [Out of Stock]' : ''}
                            </option>
                          );
                        })}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 block mb-1">
                      Order Link / URL (BUY NOW Button)
                    </label>
                    <input
                      type="text"
                      aria-label="Order Link for BUY NOW"
                      value={selectedPage.orderLink || selectedPage.orderUrl || ''}
                      onChange={(e) =>
                        handleUpdatePage(selectedPage.id, {
                          orderLink: e.target.value,
                          orderUrl: e.target.value,
                        })
                      }
                      placeholder="https://... or /checkout?product=... or wa.me/..."
                      className="w-full bg-[#040711] border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 block mb-1">
                      Company / Brand (MORE MODELS Button)
                    </label>
                    <input
                      type="text"
                      list="showcase-brand-suggestions"
                      value={selectedPage.brandName || ''}
                      onChange={(e) =>
                        handleUpdatePage(selectedPage.id, { brandName: e.target.value })
                      }
                      placeholder="e.g. Samsung, Apple, Xiaomi, Vivo"
                      className="w-full bg-[#040711] border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                    />
                    <datalist id="showcase-brand-suggestions">
                      {Array.from(
                        new Set([
                          'Apple',
                          'Samsung',
                          'Xiaomi',
                          'Infinix',
                          'Tecno',
                          'Vivo',
                          'Oppo',
                          'Realme',
                          'OnePlus',
                          ...catalogProducts
                            .map((p) => (p.brand || '').trim())
                            .filter((b) => Boolean(b) && b.toLowerCase() !== 'other'),
                        ])
                      )
                        .sort((a, b) => a.localeCompare(b))
                        .map((brandOption) => (
                          <option key={brandOption} value={brandOption} />
                        ))}
                    </datalist>
                  </div>
                </div>

                {/* Page Editor Sub-Tabs */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
                  {[
                    { id: 'cover', label: '1. Brand Cover (Fixed Top)', activeClass: 'bg-blue-600 text-white' },
                    {
                      id: 'full_image_screen',
                      label: `2. Full Image Screen (${
                        selectedPage.sections.filter((s) => s.type === 'full_image_screen').length
                      }/${MAX_FULL_IMAGE_SCREEN_ITEMS})`,
                      activeClass: 'bg-blue-600 text-white',
                    },
                    { id: 'photo_studio', label: 'Photo Upload Studio', activeClass: 'bg-indigo-600 text-white' },
                    { id: 'video_studio', label: 'Video Upload Studio', activeClass: 'bg-amber-500 text-slate-950' },
                    { id: 'sections', label: `3. Custom Sections (${selectedPage.sections.length})`, activeClass: 'bg-blue-600 text-white' },
                    { id: 'media_gallery', label: '4. Footer, Mini-Player & Gallery', activeClass: 'bg-blue-600 text-white' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      data-page-subtab={tab.id}
                      onClick={() => setPageSubTab(tab.id as any)}
                      className={`sm:flex-1 py-2 px-2.5 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                        pageSubTab === tab.id
                          ? tab.activeClass
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* 1. BRAND COVER SETTINGS (All 10 Fields) */}
                {pageSubTab === 'cover' && (
                  <div className="space-y-3 p-4 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="text-xs font-extrabold text-blue-300 flex items-center gap-1.5">
                      <Globe className="w-4 h-4" />
                      <span>Fixed Brand Cover / Hero Banner (Top Section — Scrolls with Page)</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">
                          1. Company / Brand Name
                        </label>
                        <input
                          type="text"
                          value={selectedPage.brandCover.companyName}
                          onChange={(e) =>
                            handleUpdatePage(selectedPage.id, {
                              brandCover: {
                                ...selectedPage.brandCover,
                                companyName: e.target.value,
                              },
                            })
                          }
                          className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">
                          2. Main Heading
                        </label>
                        <input
                          type="text"
                          value={selectedPage.brandCover.heading}
                          onChange={(e) =>
                            handleUpdatePage(selectedPage.id, {
                              brandCover: {
                                ...selectedPage.brandCover,
                                heading: e.target.value,
                              },
                            })
                          }
                          className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-400 block mb-1">
                        3. Optional Subtitle
                      </label>
                      <textarea
                        rows={2}
                        value={selectedPage.brandCover.subtitle}
                        onChange={(e) =>
                          handleUpdatePage(selectedPage.id, {
                            brandCover: {
                              ...selectedPage.brandCover,
                              subtitle: e.target.value,
                            },
                          })
                        }
                        className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-[#040711] border border-slate-800">
                      {selectedPage.brandCover.imageUrl && (
                        <img
                          src={selectedPage.brandCover.imageUrl}
                          alt="Cover preview"
                          className="w-24 h-14 rounded-lg object-cover border border-slate-700"
                        />
                      )}
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold text-slate-400">
                          4. Fallback Primary Cover Image (Used when no Company Brand Banner photos are enabled)
                        </div>
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload Cover Image</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              void uploadSingleMedia(file, 'image', (url) =>
                                handleUpdatePage(selectedPage.id, {
                                  brandCover: { ...selectedPage.brandCover, imageUrl: url },
                                })
                              );
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    {/* COMPANY BRAND BANNER (4-5 Photo Auto-Fade Hero Slideshow) */}
                    {(() => {
                      const bannerPhotos = [...(selectedPage.brandCover.bannerPhotos || [])].sort(
                        (a, b) => a.order - b.order
                      );
                      const remainingSlots = Math.max(
                        0,
                        MAX_COMPANY_BRAND_BANNER_PHOTOS - bannerPhotos.length
                      );
                      const coverFallbackAlreadyAdded =
                        Boolean(selectedPage.brandCover.imageUrl) &&
                        bannerPhotos.some((p) => p.imageUrl === selectedPage.brandCover.imageUrl);

                      return (
                        <div className="p-3.5 rounded-xl bg-[#040711] border border-blue-500/30 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="text-xs font-extrabold text-blue-300 flex items-center gap-1.5">
                                <ImageIcon className="w-4 h-4" />
                                <span>Company Brand Banner</span>
                                <span className="px-2 py-0.5 rounded bg-blue-600/20 border border-blue-500/40 text-[10px] text-blue-200 tabular-nums">
                                  {bannerPhotos.length} / {MAX_COMPANY_BRAND_BANNER_PHOTOS}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 mt-1">
                                Upload 4–5 banner photos. Only one photo appears on screen at a time, fading smoothly every 4 seconds while preserving Brand Name, Heading, Subtitle, CTA, Text Position, and Overlay.
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {selectedPage.brandCover.imageUrl &&
                                !coverFallbackAlreadyAdded &&
                                remainingSlots > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateBannerPhotos(selectedPage.id, (cur) => [
                                        ...cur,
                                        {
                                          id: `cb_${Date.now()}_${Math.random()
                                            .toString(36)
                                            .slice(2, 6)}`,
                                          imageUrl: selectedPage.brandCover.imageUrl,
                                          order: cur.length + 1,
                                          enabled: true,
                                          alt: selectedPage.brandCover.heading || selectedPage.title,
                                          objectPosition: selectedPage.brandCover.imagePosition,
                                        },
                                      ])
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer"
                                  >
                                    + Use Cover Photo
                                  </button>
                                )}

                              <label
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                                  remainingSlots > 0
                                    ? 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer'
                                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>
                                  {remainingSlots > 0
                                    ? 'Upload Banner Photos (Up to 5)'
                                    : 'Maximum 5 Reached'}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  multiple
                                  disabled={remainingSlots <= 0}
                                  className="hidden"
                                  onChange={async (e) => {
                                    const files = e.target.files ? Array.from(e.target.files) : [];
                                    e.target.value = '';
                                    if (files.length === 0) return;
                                    const existingCount = (
                                      selectedPage.brandCover.bannerPhotos || []
                                    ).length;
                                    const allowedCount = Math.max(
                                      0,
                                      MAX_COMPANY_BRAND_BANNER_PHOTOS - existingCount
                                    );
                                    if (allowedCount <= 0) {
                                      showToast(
                                        `Maximum ${MAX_COMPANY_BRAND_BANNER_PHOTOS} Company Brand Banner photos allowed.`
                                      );
                                      return;
                                    }
                                    const filesToUpload = files.slice(0, allowedCount);
                                    if (files.length > allowedCount) {
                                      showToast(
                                        `Only ${allowedCount} remaining banner slot(s); uploading first ${allowedCount} photo(s).`
                                      );
                                    }
                                    for (const file of filesToUpload) {
                                      await uploadSingleMedia(file, 'image', (url) => {
                                        handleUpdateBannerPhotos(selectedPage.id, (cur) => {
                                          if (cur.length >= MAX_COMPANY_BRAND_BANNER_PHOTOS) {
                                            return cur;
                                          }
                                          return [
                                            ...cur,
                                            {
                                              id: `cb_${Date.now()}_${Math.random()
                                                .toString(36)
                                                .slice(2, 6)}`,
                                              imageUrl: url,
                                              order: cur.length + 1,
                                              enabled: true,
                                              alt: file.name.replace(/\.[^.]+$/, ''),
                                              objectPosition: selectedPage.brandCover.imagePosition,
                                            },
                                          ];
                                        });
                                      });
                                    }
                                  }}
                                />
                              </label>
                            </div>
                          </div>

                          {bannerPhotos.length === 0 ? (
                            <div className="p-3 rounded-lg border border-dashed border-slate-800 text-[11px] text-slate-400">
                              No slideshow photos uploaded yet. Upload 1 photo for a static hero banner, or 4–5 photos for automatic 4-second fading transitions.
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {bannerPhotos.map((photo, idx) => (
                                <div
                                  key={photo.id}
                                  className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5">
                                      <span className="px-2 py-0.5 rounded bg-blue-600/20 border border-blue-500/30 text-blue-300 text-[10px] font-extrabold">
                                        Slide #{idx + 1}
                                      </span>
                                      <img
                                        src={photo.imageUrl}
                                        alt={photo.alt || `Banner slide ${idx + 1}`}
                                        className="w-20 h-12 rounded-lg object-cover border border-slate-700"
                                      />
                                      <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={photo.enabled !== false}
                                          onChange={(e) =>
                                            handleUpdateBannerPhotos(selectedPage.id, (cur) =>
                                              cur.map((x) =>
                                                x.id === photo.id
                                                  ? { ...x, enabled: e.target.checked }
                                                  : x
                                              )
                                            )
                                          }
                                        />
                                        <span>{photo.enabled !== false ? 'Enabled' : 'Disabled'}</span>
                                      </label>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                      <label className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer">
                                        <Upload className="w-3 h-3" />
                                        <span>Replace</span>
                                        <input
                                          type="file"
                                          accept="image/*"
                                          className="hidden"
                                          onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            e.target.value = '';
                                            if (!f) return;
                                            void uploadSingleMedia(f, 'image', (url) =>
                                              handleUpdateBannerPhotos(selectedPage.id, (cur) =>
                                                cur.map((x) =>
                                                  x.id === photo.id ? { ...x, imageUrl: url } : x
                                                )
                                              )
                                            );
                                          }}
                                        />
                                      </label>
                                      <button
                                        type="button"
                                        disabled={idx === 0}
                                        onClick={() =>
                                          handleMoveBannerPhoto(selectedPage.id, photo.id, -1)
                                        }
                                        className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                                        title="Move Earlier"
                                      >
                                        <ArrowUp className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={idx === bannerPhotos.length - 1}
                                        onClick={() =>
                                          handleMoveBannerPhoto(selectedPage.id, photo.id, 1)
                                        }
                                        className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                                        title="Move Later"
                                      >
                                        <ArrowDown className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleUpdateBannerPhotos(selectedPage.id, (cur) =>
                                            cur.filter((x) => x.id !== photo.id)
                                          )
                                        }
                                        className="p-1.5 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300 cursor-pointer"
                                        title="Remove Banner Photo"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <input
                                      type="text"
                                      value={photo.alt || ''}
                                      onChange={(e) =>
                                        handleUpdateBannerPhotos(selectedPage.id, (cur) =>
                                          cur.map((x) =>
                                            x.id === photo.id ? { ...x, alt: e.target.value } : x
                                          )
                                        )
                                      }
                                      placeholder="Image Alt / Description"
                                      className="bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                    />
                                    <select
                                      value={
                                        photo.objectPosition || selectedPage.brandCover.imagePosition
                                      }
                                      onChange={(e) =>
                                        handleUpdateBannerPhotos(selectedPage.id, (cur) =>
                                          cur.map((x) =>
                                            x.id === photo.id
                                              ? {
                                                  ...x,
                                                  objectPosition: e.target
                                                    .value as BrandCoverImagePosition,
                                                }
                                              : x
                                          )
                                        )
                                      }
                                      className="bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                    >
                                      <option value="center">Focal Position: Center</option>
                                      <option value="top">Focal Position: Top</option>
                                      <option value="bottom">Focal Position: Bottom</option>
                                      <option value="left">Focal Position: Left</option>
                                      <option value="right">Focal Position: Right</option>
                                    </select>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">
                          5. CTA Button Text (Optional)
                        </label>
                        <input
                          type="text"
                          value={selectedPage.brandCover.ctaText}
                          onChange={(e) =>
                            handleUpdatePage(selectedPage.id, {
                              brandCover: { ...selectedPage.brandCover, ctaText: e.target.value },
                            })
                          }
                          placeholder="Explore Collection"
                          className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">
                          6A. CTA Action
                        </label>
                        <select
                          value={selectedPage.brandCover.ctaActionType}
                          onChange={(e) =>
                            handleUpdatePage(selectedPage.id, {
                              brandCover: {
                                ...selectedPage.brandCover,
                                ctaActionType: e.target.value as BrandCoverCtaActionType,
                              },
                            })
                          }
                          className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        >
                          <option value="scroll_to_sections">Scroll to Sections</option>
                          <option value="open_catalog">Open KING SHOP Catalog</option>
                          <option value="external_url">External Link URL</option>
                          <option value="whatsapp">WhatsApp Inquiry</option>
                          <option value="none">No CTA Button</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">
                          6B. CTA Destination / Text
                        </label>
                        <input
                          type="text"
                          value={selectedPage.brandCover.ctaDestination}
                          onChange={(e) =>
                            handleUpdatePage(selectedPage.id, {
                              brandCover: {
                                ...selectedPage.brandCover,
                                ctaDestination: e.target.value,
                              },
                            })
                          }
                          placeholder="https://... or WhatsApp text"
                          className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">
                          7. Banner Height
                        </label>
                        <select
                          value={selectedPage.brandCover.bannerHeight}
                          onChange={(e) =>
                            handleUpdatePage(selectedPage.id, {
                              brandCover: {
                                ...selectedPage.brandCover,
                                bannerHeight: e.target.value as BrandBannerHeight,
                              },
                            })
                          }
                          className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                        >
                          <option value="compact">Compact</option>
                          <option value="medium">Medium</option>
                          <option value="tall">Tall</option>
                          <option value="hero">Hero Full</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">
                          8A. Image Position
                        </label>
                        <select
                          value={selectedPage.brandCover.imagePosition}
                          onChange={(e) =>
                            handleUpdatePage(selectedPage.id, {
                              brandCover: {
                                ...selectedPage.brandCover,
                                imagePosition: e.target.value as BrandCoverImagePosition,
                              },
                            })
                          }
                          className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                        >
                          <option value="center">Center</option>
                          <option value="top">Top</option>
                          <option value="bottom">Bottom</option>
                          <option value="left">Left</option>
                          <option value="right">Right</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">
                          8B. Image Fit
                        </label>
                        <select
                          value={selectedPage.brandCover.imageFit}
                          onChange={(e) =>
                            handleUpdatePage(selectedPage.id, {
                              brandCover: {
                                ...selectedPage.brandCover,
                                imageFit: e.target.value as BrandCoverImageFit,
                              },
                            })
                          }
                          className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                        >
                          <option value="cover">Cover</option>
                          <option value="contain">Contain</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">
                          9A. Text Align
                        </label>
                        <select
                          value={selectedPage.brandCover.textAlign}
                          onChange={(e) =>
                            handleUpdatePage(selectedPage.id, {
                              brandCover: {
                                ...selectedPage.brandCover,
                                textAlign: e.target.value as BrandCoverTextAlign,
                              },
                            })
                          }
                          className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                        >
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-1">
                          9B. Text Placement
                        </label>
                        <select
                          value={selectedPage.brandCover.textPlacement}
                          onChange={(e) =>
                            handleUpdatePage(selectedPage.id, {
                              brandCover: {
                                ...selectedPage.brandCover,
                                textPlacement: e.target.value as BrandCoverTextPlacement,
                              },
                            })
                          }
                          className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                        >
                          <option value="bottom">Bottom</option>
                          <option value="center">Middle</option>
                          <option value="top">Top</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <span className="text-[10px] font-bold text-slate-400 uppercase">
                          10. Visibility:
                        </span>
                        <label className="inline-flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedPage.brandCover.showCompanyName}
                            onChange={(e) =>
                              handleUpdatePage(selectedPage.id, {
                                brandCover: {
                                  ...selectedPage.brandCover,
                                  showCompanyName: e.target.checked,
                                },
                              })
                            }
                          />
                          <span>Brand</span>
                        </label>
                        <label className="inline-flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedPage.brandCover.showHeading}
                            onChange={(e) =>
                              handleUpdatePage(selectedPage.id, {
                                brandCover: {
                                  ...selectedPage.brandCover,
                                  showHeading: e.target.checked,
                                },
                              })
                            }
                          />
                          <span>Heading</span>
                        </label>
                        <label className="inline-flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedPage.brandCover.showSubtitle}
                            onChange={(e) =>
                              handleUpdatePage(selectedPage.id, {
                                brandCover: {
                                  ...selectedPage.brandCover,
                                  showSubtitle: e.target.checked,
                                },
                              })
                            }
                          />
                          <span>Subtitle</span>
                        </label>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-slate-400">
                          Overlay ({Math.round(selectedPage.brandCover.overlayOpacity * 100)}%)
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={0.85}
                          step={0.05}
                          value={selectedPage.brandCover.overlayOpacity}
                          onChange={(e) =>
                            handleUpdatePage(selectedPage.id, {
                              brandCover: {
                                ...selectedPage.brandCover,
                                overlayOpacity: Number(e.target.value),
                              },
                            })
                          }
                          className="flex-1"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. FULL IMAGE SCREEN SETTINGS (3-4 Separate Full-Screen Visual Sections) */}
                {pageSubTab === 'full_image_screen' &&
                  (() => {
                    const fullScreens = selectedPage.sections
                      .filter((s): s is WebFullImageScreenSection => s.type === 'full_image_screen')
                      .sort((a, b) => a.order - b.order);
                    const remainingSlots = Math.max(
                      0,
                      MAX_FULL_IMAGE_SCREEN_ITEMS - fullScreens.length
                    );

                    return (
                      <div className="space-y-3 p-4 rounded-xl bg-slate-950 border border-slate-800">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-extrabold text-indigo-300 flex items-center gap-1.5">
                              <ImageIcon className="w-4 h-4" />
                              <span>Full Image Screen</span>
                              <span className="px-2 py-0.5 rounded bg-indigo-600/20 border border-indigo-500/40 text-[10px] text-indigo-200 tabular-nums">
                                {fullScreens.length} / {MAX_FULL_IMAGE_SCREEN_ITEMS}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1">
                              Upload 3–4 separate full-screen showcase images (completely independent from Company Brand Banner). Each enabled photo renders edge-to-edge on its own full screen in your configured section order.
                            </p>
                          </div>

                          <label
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold ${
                              remainingSlots > 0
                                ? 'bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {remainingSlots > 0
                                ? 'Upload Full Image Screen Photos (Up to 4)'
                                : 'Maximum 4 Reached'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              disabled={remainingSlots <= 0}
                              className="hidden"
                              onChange={async (e) => {
                                const files = e.target.files ? Array.from(e.target.files) : [];
                                e.target.value = '';
                                if (files.length === 0) return;
                                const existingCount = selectedPage.sections.filter(
                                  (s) => s.type === 'full_image_screen'
                                ).length;
                                const allowedCount = Math.max(
                                  0,
                                  MAX_FULL_IMAGE_SCREEN_ITEMS - existingCount
                                );
                                if (allowedCount <= 0) {
                                  showToast(
                                    `Maximum ${MAX_FULL_IMAGE_SCREEN_ITEMS} Full Image Screen items allowed per page.`
                                  );
                                  return;
                                }
                                const filesToUpload = files.slice(0, allowedCount);
                                if (files.length > allowedCount) {
                                  showToast(
                                    `Only ${allowedCount} remaining Full Image Screen slot(s); uploading first ${allowedCount} photo(s).`
                                  );
                                }
                                for (const file of filesToUpload) {
                                  await uploadSingleMedia(file, 'image', (url) => {
                                    mutateState((prev) => ({
                                      ...prev,
                                      pages: prev.pages.map((p) => {
                                        if (p.id !== selectedPage.id) return p;
                                        const curCount = p.sections.filter(
                                          (s) => s.type === 'full_image_screen'
                                        ).length;
                                        if (curCount >= MAX_FULL_IMAGE_SCREEN_ITEMS) return p;
                                        const created = createSectionTemplate(
                                          'full_image_screen',
                                          p.sections.length + 1
                                        ) as WebFullImageScreenSection;
                                        const nextSection: WebFullImageScreenSection = {
                                          ...created,
                                          imageUrl: url,
                                          alt: file.name.replace(/\.[^.]+$/, ''),
                                        };
                                        return {
                                          ...p,
                                          updatedAt: new Date().toISOString(),
                                          sections: [...p.sections, nextSection],
                                        };
                                      }),
                                    }));
                                  });
                                }
                              }}
                            />
                          </label>
                        </div>

                        {fullScreens.length === 0 ? (
                          <div className="p-4 rounded-xl border border-dashed border-slate-800 text-xs text-slate-400">
                            No Full Image Screen photos uploaded yet. Upload up to 4 full-screen visuals above. You can also place them between videos or text sections inside 3. Custom Sections.
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {fullScreens.map((screen, idx) => (
                              <div
                                key={screen.id}
                                className="p-3 rounded-xl bg-[#040711] border border-slate-800 space-y-2.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2.5">
                                    <span className="px-2 py-0.5 rounded bg-indigo-600/20 border border-indigo-500/30 text-indigo-300 text-[10px] font-extrabold">
                                      Full Screen #{idx + 1} (Page Section #{screen.order})
                                    </span>
                                    {screen.imageUrl && (
                                      <img
                                        src={screen.imageUrl}
                                        alt={screen.alt || `Full screen ${idx + 1}`}
                                        className="w-24 h-14 rounded-lg object-cover border border-slate-700"
                                      />
                                    )}
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateSection(selectedPage.id, screen.id, {
                                          isVisible: !screen.isVisible,
                                        })
                                      }
                                      className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
                                      title={screen.isVisible ? 'Disable / Hide' : 'Enable / Show'}
                                    >
                                      {screen.isVisible ? (
                                        <Eye className="w-3.5 h-3.5 text-emerald-400" />
                                      ) : (
                                        <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                                      )}
                                    </button>
                                    <label className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer">
                                      <Upload className="w-3 h-3" />
                                      <span>Replace</span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                          const f = e.target.files?.[0];
                                          e.target.value = '';
                                          if (!f) return;
                                          void uploadSingleMedia(f, 'image', (url) =>
                                            handleUpdateSection(selectedPage.id, screen.id, {
                                              imageUrl: url,
                                            })
                                          );
                                        }}
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() =>
                                        handleMoveFullImageScreen(selectedPage.id, screen.id, -1)
                                      }
                                      className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                                      title="Move Earlier"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === fullScreens.length - 1}
                                      onClick={() =>
                                        handleMoveFullImageScreen(selectedPage.id, screen.id, 1)
                                      }
                                      className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                                      title="Move Later"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteSection(selectedPage.id, screen.id)
                                      }
                                      className="p-1.5 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300 cursor-pointer"
                                      title="Remove Full Screen Image"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={screen.isVisible && screen.isPublished}
                                      onChange={(e) =>
                                        handleUpdateSection(selectedPage.id, screen.id, {
                                          isVisible: e.target.checked,
                                          isPublished: e.target.checked,
                                        })
                                      }
                                    />
                                    <span>Enabled Live</span>
                                  </label>

                                  <select
                                    value={screen.objectFit}
                                    onChange={(e) =>
                                      handleUpdateSection(selectedPage.id, screen.id, {
                                        objectFit: e.target.value as BrandCoverImageFit,
                                      })
                                    }
                                    className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                                  >
                                    <option value="cover">Fit: Edge-to-Edge Cover</option>
                                    <option value="contain">Fit: Full Contain</option>
                                  </select>

                                  <select
                                    value={screen.objectPosition}
                                    onChange={(e) =>
                                      handleUpdateSection(selectedPage.id, screen.id, {
                                        objectPosition: e.target.value as BrandCoverImagePosition,
                                      })
                                    }
                                    className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                                  >
                                    <option value="center">Position: Center</option>
                                    <option value="top">Position: Top</option>
                                    <option value="bottom">Position: Bottom</option>
                                    <option value="left">Position: Left</option>
                                    <option value="right">Position: Right</option>
                                  </select>

                                  <input
                                    type="text"
                                    value={screen.alt}
                                    onChange={(e) =>
                                      handleUpdateSection(selectedPage.id, screen.id, {
                                        alt: e.target.value,
                                      })
                                    }
                                    placeholder="Alt Text / Label"
                                    className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                {/* 3. CUSTOM SECTION BUILDER (Flexible Section Types) */}
                {pageSubTab === 'sections' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <div className="text-[11px] font-bold text-slate-300">
                        Add Custom Section (Arbitrary Flexible Order):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {SECTION_TYPE_LABELS.map((item) => (
                          <button
                            key={item.type}
                            type="button"
                            onClick={() => handleAddSection(selectedPage.id, item.type)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-blue-600/30 border border-slate-700 hover:border-blue-500/50 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3 h-3 text-blue-400" />
                            <span>{item.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {selectedPage.sections
                      .slice()
                      .sort((a, b) => a.order - b.order)
                      .map((section, idx, arr) => (
                        <div
                          key={section.id}
                          className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded bg-blue-600/20 border border-blue-500/30 text-blue-300 text-[10px] font-extrabold uppercase">
                                #{section.order} {section.type.replace('_', ' ')}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    isVisible: !section.isVisible,
                                  })
                                }
                                className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
                                title={section.isVisible ? 'Hide section' : 'Show section'}
                              >
                                {section.isVisible ? (
                                  <Eye className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveSection(selectedPage.id, section.id, -1)}
                                className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === arr.length - 1}
                                onClick={() => handleMoveSection(selectedPage.id, section.id, 1)}
                                className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSection(selectedPage.id, section.id)}
                                className="p-1.5 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Common Color & Publish Row */}
                          <div className="grid grid-cols-3 gap-2 text-xs">
                            <div>
                              <label className="text-[10px] text-slate-400 block mb-0.5">
                                Section BG
                              </label>
                              <input
                                type="text"
                                value={section.backgroundColor || '#FFFFFF'}
                                onChange={(e) =>
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    backgroundColor: e.target.value,
                                  })
                                }
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-mono text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-slate-400 block mb-0.5">
                                Text Color
                              </label>
                              <input
                                type="text"
                                value={section.textColor || '#0F172A'}
                                onChange={(e) =>
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    textColor: e.target.value,
                                  })
                                }
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-mono text-white"
                              />
                            </div>
                            <label className="flex items-center gap-1.5 pt-4 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={section.isPublished}
                                onChange={(e) =>
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    isPublished: e.target.checked,
                                  })
                                }
                              />
                              <span className="text-[11px] font-bold">Published</span>
                            </label>
                          </div>

                          {/* Section-Specific Fields */}
                          {section.type === 'heading_description' && (
                            <div className="space-y-2">
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={section.eyebrow}
                                  onChange={(e) =>
                                    handleUpdateSection(selectedPage.id, section.id, {
                                      eyebrow: e.target.value,
                                    })
                                  }
                                  placeholder="Eyebrow"
                                  className="bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                                <select
                                  value={section.align}
                                  onChange={(e) =>
                                    handleUpdateSection(selectedPage.id, section.id, {
                                      align: e.target.value,
                                    })
                                  }
                                  className="bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                >
                                  <option value="center">Center Align</option>
                                  <option value="left">Left Align</option>
                                  <option value="right">Right Align</option>
                                </select>
                              </div>
                              <input
                                type="text"
                                value={section.heading}
                                onChange={(e) =>
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    heading: e.target.value,
                                  })
                                }
                                placeholder="Heading"
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                              <textarea
                                rows={2}
                                value={section.description}
                                onChange={(e) =>
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    description: e.target.value,
                                  })
                                }
                                placeholder="Description"
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                            </div>
                          )}

                          {section.type === 'image' && (
                            <div className="space-y-2">
                              <div className="flex items-center gap-3">
                                {section.imageUrl && (
                                  <img
                                    src={section.imageUrl}
                                    alt={section.alt}
                                    className="w-16 h-12 rounded-lg object-cover border border-slate-700"
                                  />
                                )}
                                <label className="px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                                  <ImageIcon className="w-3.5 h-3.5" />
                                  <span>Upload Image</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = '';
                                      if (!f) return;
                                      void uploadSingleMedia(f, 'image', (url) =>
                                        handleUpdateSection(selectedPage.id, section.id, {
                                          imageUrl: url,
                                        })
                                      );
                                    }}
                                  />
                                </label>
                                <select
                                  value={section.aspectRatio}
                                  onChange={(e) =>
                                    handleUpdateSection(selectedPage.id, section.id, {
                                      aspectRatio: e.target.value,
                                    })
                                  }
                                  className="bg-[#040711] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                                >
                                  <option value="wide">Wide (16:9)</option>
                                  <option value="square">Square</option>
                                  <option value="portrait">Portrait</option>
                                  <option value="auto">Auto</option>
                                </select>
                              </div>
                              <input
                                type="text"
                                value={section.caption}
                                onChange={(e) =>
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    caption: e.target.value,
                                  })
                                }
                                placeholder="Caption"
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                            </div>
                          )}

                          {section.type === 'full_image_screen' && (
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center gap-2.5">
                                {section.imageUrl && (
                                  <img
                                    src={section.imageUrl}
                                    alt={section.alt}
                                    className="w-20 h-14 rounded-lg object-cover border border-slate-700"
                                  />
                                )}
                                <label className="px-3 py-1.5 rounded-lg bg-indigo-600/20 border border-indigo-500/40 text-indigo-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                                  <ImageIcon className="w-3.5 h-3.5" />
                                  <span>{section.imageUrl ? 'Replace Photo' : 'Upload Photo'}</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = '';
                                      if (!f) return;
                                      void uploadSingleMedia(f, 'image', (url) =>
                                        handleUpdateSection(selectedPage.id, section.id, {
                                          imageUrl: url,
                                        })
                                      );
                                    }}
                                  />
                                </label>
                                <select
                                  value={section.objectFit}
                                  onChange={(e) =>
                                    handleUpdateSection(selectedPage.id, section.id, {
                                      objectFit: e.target.value as BrandCoverImageFit,
                                    })
                                  }
                                  className="bg-[#040711] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                                >
                                  <option value="cover">Cover</option>
                                  <option value="contain">Contain</option>
                                </select>
                                <select
                                  value={section.objectPosition}
                                  onChange={(e) =>
                                    handleUpdateSection(selectedPage.id, section.id, {
                                      objectPosition: e.target.value as BrandCoverImagePosition,
                                    })
                                  }
                                  className="bg-[#040711] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                                >
                                  <option value="center">Center</option>
                                  <option value="top">Top</option>
                                  <option value="bottom">Bottom</option>
                                  <option value="left">Left</option>
                                  <option value="right">Right</option>
                                </select>
                              </div>
                              <input
                                type="text"
                                value={section.alt}
                                onChange={(e) =>
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    alt: e.target.value,
                                  })
                                }
                                placeholder="Image alt text"
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                            </div>
                          )}

                          {(section.type === 'video' || section.type === 'video_text') && (
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <label className="px-3 py-1.5 rounded-lg bg-indigo-600/25 border border-indigo-500/40 text-indigo-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                                  <Film className="w-3.5 h-3.5" />
                                  <span>Upload Video</span>
                                  <input
                                    type="file"
                                    accept="video/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = '';
                                      if (!f) return;
                                      void uploadSingleMedia(f, 'video', (url) =>
                                        handleUpdateSection(selectedPage.id, section.id, {
                                          videoUrl: url,
                                        })
                                      );
                                    }}
                                  />
                                </label>
                                <label className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                                  <ImageIcon className="w-3.5 h-3.5" />
                                  <span>Upload Poster</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = '';
                                      if (!f) return;
                                      void uploadSingleMedia(f, 'image', (url) =>
                                        handleUpdateSection(selectedPage.id, section.id, {
                                          posterUrl: url,
                                        })
                                      );
                                    }}
                                  />
                                </label>
                                <select
                                  value={section.aspectMode}
                                  onChange={(e) =>
                                    handleUpdateSection(selectedPage.id, section.id, {
                                      aspectMode: e.target.value as VideoAspectMode,
                                    })
                                  }
                                  className="bg-[#040711] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                                >
                                  <option value="compact">Compact</option>
                                  <option value="standard">Standard (16:9)</option>
                                  <option value="immersive">Immersive (21:9)</option>
                                </select>
                                <label className="inline-flex items-center gap-1.5 text-xs">
                                  <input
                                    type="checkbox"
                                    checked={section.autoplayMuted}
                                    onChange={(e) =>
                                      handleUpdateSection(selectedPage.id, section.id, {
                                        autoplayMuted: e.target.checked,
                                      })
                                    }
                                  />
                                  <span>Muted Autoplay</span>
                                </label>
                              </div>
                              <input
                                type="text"
                                value={section.type === 'video' ? section.title : section.heading}
                                onChange={(e) =>
                                  handleUpdateSection(
                                    selectedPage.id,
                                    section.id,
                                    section.type === 'video'
                                      ? { title: e.target.value }
                                      : { heading: e.target.value }
                                  )
                                }
                                placeholder="Section Heading / Video Title"
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                              <textarea
                                rows={2}
                                value={section.type === 'video' ? section.caption : section.body}
                                onChange={(e) =>
                                  handleUpdateSection(
                                    selectedPage.id,
                                    section.id,
                                    section.type === 'video'
                                      ? { caption: e.target.value }
                                      : { body: e.target.value }
                                  )
                                }
                                placeholder={section.type === 'video' ? 'Video caption' : 'Story body copy'}
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                            </div>
                          )}

                          {section.type === 'image_text' && (
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                {section.imageUrl && (
                                  <img
                                    src={section.imageUrl}
                                    alt={section.heading}
                                    className="w-12 h-10 rounded object-cover"
                                  />
                                )}
                                <label className="px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 text-xs font-bold cursor-pointer">
                                  Upload Image
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = '';
                                      if (!f) return;
                                      void uploadSingleMedia(f, 'image', (url) =>
                                        handleUpdateSection(selectedPage.id, section.id, {
                                          imageUrl: url,
                                        })
                                      );
                                    }}
                                  />
                                </label>
                                <select
                                  value={section.layout}
                                  onChange={(e) =>
                                    handleUpdateSection(selectedPage.id, section.id, {
                                      layout: e.target.value,
                                    })
                                  }
                                  className="bg-[#040711] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                                >
                                  <option value="image_left">Image Left</option>
                                  <option value="image_right">Image Right</option>
                                </select>
                              </div>
                              <input
                                type="text"
                                value={section.heading}
                                onChange={(e) =>
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    heading: e.target.value,
                                  })
                                }
                                placeholder="Heading"
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                              <textarea
                                rows={2}
                                value={section.body}
                                onChange={(e) =>
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    body: e.target.value,
                                  })
                                }
                                placeholder="Body text"
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                            </div>
                          )}

                          {(section.type === 'promo_banner' || section.type === 'custom_content') && (
                            <div className="space-y-2">
                              <input
                                type="text"
                                value={section.eyebrow}
                                onChange={(e) =>
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    eyebrow: e.target.value,
                                  })
                                }
                                placeholder="Eyebrow"
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                              <input
                                type="text"
                                value={section.heading}
                                onChange={(e) =>
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    heading: e.target.value,
                                  })
                                }
                                placeholder="Heading"
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                              <textarea
                                rows={2}
                                value={section.body}
                                onChange={(e) =>
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    body: e.target.value,
                                  })
                                }
                                placeholder="Message body"
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={section.ctaText}
                                  onChange={(e) =>
                                    handleUpdateSection(selectedPage.id, section.id, {
                                      ctaText: e.target.value,
                                    })
                                  }
                                  placeholder="CTA Button Text"
                                  className="bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                                <input
                                  type="text"
                                  value={
                                    section.type === 'promo_banner'
                                      ? section.ctaDestination
                                      : section.ctaUrl
                                  }
                                  onChange={(e) =>
                                    handleUpdateSection(
                                      selectedPage.id,
                                      section.id,
                                      section.type === 'promo_banner'
                                        ? { ctaDestination: e.target.value }
                                        : { ctaUrl: e.target.value }
                                    )
                                  }
                                  placeholder="CTA URL / destination"
                                  className="bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                              </div>
                            </div>
                          )}

                          {section.type === 'horizontal_carousel' && (
                            <div className="space-y-2.5">
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={section.title}
                                  onChange={(e) =>
                                    handleUpdateSection(selectedPage.id, section.id, {
                                      title: e.target.value,
                                    })
                                  }
                                  placeholder="Row title"
                                  className="bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                                <input
                                  type="text"
                                  value={section.subtitle}
                                  onChange={(e) =>
                                    handleUpdateSection(selectedPage.id, section.id, {
                                      subtitle: e.target.value,
                                    })
                                  }
                                  placeholder="Row subtitle"
                                  className="bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextCard: HorizontalCarouselCardItem = {
                                    id: `hc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                                    title: `Card ${section.items.length + 1}`,
                                    subtitle: 'Highlight details',
                                    badge: 'New',
                                    imageUrl: '',
                                    ctaText: '',
                                    ctaUrl: '',
                                  };
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    items: [...section.items, nextCard],
                                  });
                                }}
                                className="px-2.5 py-1 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 text-xs font-bold cursor-pointer"
                              >
                                + Add Horizontal Card
                              </button>
                              <div className="space-y-2">
                                {section.items.map((hc) => (
                                  <div
                                    key={hc.id}
                                    className="p-2.5 rounded-lg bg-[#040711] border border-slate-800 flex flex-wrap items-center gap-2"
                                  >
                                    {hc.imageUrl && (
                                      <img
                                        src={hc.imageUrl}
                                        alt={hc.title}
                                        className="w-10 h-10 rounded object-cover"
                                      />
                                    )}
                                    <input
                                      type="text"
                                      value={hc.title}
                                      onChange={(e) =>
                                        handleUpdateSection(selectedPage.id, section.id, {
                                          items: section.items.map((x) =>
                                            x.id === hc.id ? { ...x, title: e.target.value } : x
                                          ),
                                        })
                                      }
                                      placeholder="Title"
                                      className="flex-1 min-w-[120px] bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                                    />
                                    <label className="px-2 py-1 rounded bg-slate-800 text-[11px] font-bold cursor-pointer">
                                      Photo
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                          const f = e.target.files?.[0];
                                          e.target.value = '';
                                          if (!f) return;
                                          void uploadSingleMedia(f, 'image', (url) =>
                                            handleUpdateSection(selectedPage.id, section.id, {
                                              items: section.items.map((x) =>
                                                x.id === hc.id ? { ...x, imageUrl: url } : x
                                              ),
                                            })
                                          );
                                        }}
                                      />
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateSection(selectedPage.id, section.id, {
                                          items: section.items.filter((x) => x.id !== hc.id),
                                        })
                                      }
                                      className="p-1 text-rose-400 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {section.type === 'photo_gallery' && (
                            <div className="space-y-2.5">
                              <input
                                type="text"
                                value={section.title}
                                onChange={(e) =>
                                  handleUpdateSection(selectedPage.id, section.id, {
                                    title: e.target.value,
                                  })
                                }
                                placeholder="Gallery Title"
                                className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 text-xs font-bold cursor-pointer">
                                <Upload className="w-3.5 h-3.5" />
                                <span>Upload Gallery Photos</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  multiple
                                  className="hidden"
                                  onChange={async (e) => {
                                    const files = e.target.files ? Array.from(e.target.files) : [];
                                    e.target.value = '';
                                    for (const f of files) {
                                      await uploadSingleMedia(f, 'image', (url) => {
                                        const added: MiniGalleryPhotoItem = {
                                          id: `gal_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                                          url,
                                          title: f.name.replace(/\.[^.]+$/, ''),
                                          description: '',
                                        };
                                        mutateState((prev) => ({
                                          ...prev,
                                          pages: prev.pages.map((p) =>
                                            p.id === selectedPage.id
                                              ? {
                                                  ...p,
                                                  sections: p.sections.map((s) =>
                                                    s.id === section.id && s.type === 'photo_gallery'
                                                      ? { ...s, images: [...s.images, added] }
                                                      : s
                                                  ),
                                                }
                                              : p
                                          ),
                                        }));
                                      });
                                    }
                                  }}
                                />
                              </label>
                              <div className="space-y-1.5">
                                {section.images.map((gImg) => (
                                  <div
                                    key={gImg.id}
                                    className="flex items-center gap-2 p-2 rounded-lg bg-[#040711] border border-slate-800"
                                  >
                                    <img
                                      src={gImg.url}
                                      alt={gImg.title}
                                      className="w-10 h-10 rounded object-cover shrink-0"
                                    />
                                    <input
                                      type="text"
                                      value={gImg.title}
                                      onChange={(e) =>
                                        handleUpdateSection(selectedPage.id, section.id, {
                                          images: section.images.map((x) =>
                                            x.id === gImg.id ? { ...x, title: e.target.value } : x
                                          ),
                                        })
                                      }
                                      placeholder="Title"
                                      className="w-32 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                                    />
                                    <input
                                      type="text"
                                      value={gImg.description}
                                      onChange={(e) =>
                                        handleUpdateSection(selectedPage.id, section.id, {
                                          images: section.images.map((x) =>
                                            x.id === gImg.id
                                              ? { ...x, description: e.target.value }
                                              : x
                                          ),
                                        })
                                      }
                                      placeholder="Description"
                                      className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateSection(selectedPage.id, section.id, {
                                          images: section.images.filter((x) => x.id !== gImg.id),
                                        })
                                      }
                                      className="p-1 text-rose-400 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                )}

                {/* PHOTO UPLOAD STUDIO */}
                {pageSubTab === 'photo_studio' && (
                  <PhotoUploadStudioPanel
                    page={selectedPage}
                    onUpdatePage={handleUpdatePage}
                    onMutatePage={handleMutatePage}
                    showToast={showToast}
                  />
                )}

                {/* VIDEO UPLOAD STUDIO */}
                {pageSubTab === 'video_studio' && (
                  <VideoUploadStudioPanel
                    page={selectedPage}
                    onUpdatePage={handleUpdatePage}
                    onMutatePage={handleMutatePage}
                    showToast={showToast}
                  />
                )}

                {/* 3. VIDEO MINI-PLAYER & PAGE MINI GALLERY SETTINGS */}
                {pageSubTab === 'media_gallery' && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                      <h5 className="text-xs font-extrabold text-sky-300 uppercase tracking-wider">
                        Same-Page Floating Video Mini-Player Settings
                      </h5>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedPage.miniPlayer.enabled}
                            onChange={(e) =>
                              handleUpdatePage(selectedPage.id, {
                                miniPlayer: {
                                  ...selectedPage.miniPlayer,
                                  enabled: e.target.checked,
                                },
                              })
                            }
                          />
                          <span>Enable Floating Mini-Player</span>
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedPage.miniPlayer.autoplayMutedWhenVisible}
                            onChange={(e) =>
                              handleUpdatePage(selectedPage.id, {
                                miniPlayer: {
                                  ...selectedPage.miniPlayer,
                                  autoplayMutedWhenVisible: e.target.checked,
                                },
                              })
                            }
                          />
                          <span>Muted Autoplay on Scroll</span>
                        </label>
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-1">
                            Default Mini-Player Size
                          </label>
                          <select
                            value={selectedPage.miniPlayer.defaultSize}
                            onChange={(e) =>
                              handleUpdatePage(selectedPage.id, {
                                miniPlayer: {
                                  ...selectedPage.miniPlayer,
                                  defaultSize: e.target.value as MiniPlayerSize,
                                },
                              })
                            }
                            className="w-full bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                          >
                            <option value="compact">Compact</option>
                            <option value="medium">Medium</option>
                            <option value="large">Large</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h5 className="text-xs font-extrabold text-blue-300 uppercase tracking-wider">
                          Page Mini Photo Gallery Strip
                        </h5>
                        <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedPage.miniGallery.enabled}
                            onChange={(e) =>
                              handleUpdatePage(selectedPage.id, {
                                miniGallery: {
                                  ...selectedPage.miniGallery,
                                  enabled: e.target.checked,
                                },
                              })
                            }
                          />
                          <span>Show Mini Gallery</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={selectedPage.miniGallery.title}
                          onChange={(e) =>
                            handleUpdatePage(selectedPage.id, {
                              miniGallery: {
                                ...selectedPage.miniGallery,
                                title: e.target.value,
                              },
                            })
                          }
                          placeholder="Mini Gallery Title"
                          className="bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                        <input
                          type="text"
                          value={selectedPage.miniGallery.description}
                          onChange={(e) =>
                            handleUpdatePage(selectedPage.id, {
                              miniGallery: {
                                ...selectedPage.miniGallery,
                                description: e.target.value,
                              },
                            })
                          }
                          placeholder="Mini Gallery Subtitle"
                          className="bg-[#040711] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>

                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 text-xs font-bold cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Mini Gallery Photos</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={async (e) => {
                            const files = e.target.files ? Array.from(e.target.files) : [];
                            e.target.value = '';
                            for (const f of files) {
                              await uploadSingleMedia(f, 'image', (url) => {
                                const newPhoto: MiniGalleryPhotoItem = {
                                  id: `mg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                                  url,
                                  title: f.name.replace(/\.[^.]+$/, ''),
                                  description: '',
                                };
                                mutateState((prev) => ({
                                  ...prev,
                                  pages: prev.pages.map((p) =>
                                    p.id === selectedPage.id
                                      ? {
                                          ...p,
                                          miniGallery: {
                                            ...p.miniGallery,
                                            enabled: true,
                                            images: [...p.miniGallery.images, newPhoto],
                                          },
                                        }
                                      : p
                                  ),
                                }));
                              });
                            }
                          }}
                        />
                      </label>

                      <div className="space-y-2">
                        {selectedPage.miniGallery.images.map((img) => (
                          <div
                            key={img.id}
                            className="flex items-center gap-2 p-2 rounded-lg bg-[#040711] border border-slate-800"
                          >
                            <img
                              src={img.url}
                              alt={img.title}
                              className="w-11 h-11 rounded object-cover shrink-0"
                            />
                            <input
                              type="text"
                              value={img.title}
                              onChange={(e) =>
                                handleUpdatePage(selectedPage.id, {
                                  miniGallery: {
                                    ...selectedPage.miniGallery,
                                    images: selectedPage.miniGallery.images.map((x) =>
                                      x.id === img.id ? { ...x, title: e.target.value } : x
                                    ),
                                  },
                                })
                              }
                              placeholder="Title"
                              className="w-36 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                            />
                            <input
                              type="text"
                              value={img.description}
                              onChange={(e) =>
                                handleUpdatePage(selectedPage.id, {
                                  miniGallery: {
                                    ...selectedPage.miniGallery,
                                    images: selectedPage.miniGallery.images.map((x) =>
                                      x.id === img.id ? { ...x, description: e.target.value } : x
                                    ),
                                  },
                                })
                              }
                              placeholder="Photo description"
                              className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdatePage(selectedPage.id, {
                                  miniGallery: {
                                    ...selectedPage.miniGallery,
                                    images: selectedPage.miniGallery.images.filter(
                                      (x) => x.id !== img.id
                                    ),
                                  },
                                })
                              }
                              className="p-1 text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Social Media Footer Links */}
                    <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-extrabold text-blue-300 flex items-center gap-1.5">
                            <Globe className="w-4 h-4" />
                            <span>Social Media Footer</span>
                          </h4>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Only platforms with a saved link appear in the bottom footer across all website layouts.
                          </p>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300 self-start">
                          {Object.keys(sanitizeWebPageSocialLinks(selectedPage.socialLinks)).length} / 4 active
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(
                          [
                            {
                              key: 'facebook',
                              label: 'Facebook URL',
                              placeholder: 'https://facebook.com/yourpage',
                            },
                            {
                              key: 'instagram',
                              label: 'Instagram URL',
                              placeholder: 'https://instagram.com/yourhandle',
                            },
                            {
                              key: 'youtube',
                              label: 'YouTube URL',
                              placeholder: 'https://youtube.com/@yourchannel',
                            },
                            {
                              key: 'tiktok',
                              label: 'TikTok URL',
                              placeholder: 'https://tiktok.com/@yourhandle',
                            },
                          ] as const
                        ).map((field) => (
                          <label key={field.key} className="block space-y-1">
                            <span className="text-[11px] font-bold text-slate-300">
                              {field.label}
                            </span>
                            <input
                              type="url"
                              value={selectedPage.socialLinks?.[field.key] || ''}
                              onChange={(e) =>
                                handleUpdatePage(selectedPage.id, {
                                  socialLinks: {
                                    ...(selectedPage.socialLinks || {}),
                                    [field.key]: e.target.value,
                                  },
                                })
                              }
                              placeholder={field.placeholder}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* PRE-PUBLISH FULL PAGE PREVIEW MODAL */}
      {previewPage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewPage.title}`}
          className="fixed inset-0 z-[220] bg-slate-950/90 overflow-y-auto"
        >
          <div
            className={
              previewPage.designStyle && previewPage.designStyle !== 'default'
                ? 'w-full'
                : 'min-h-screen w-full bg-white'
            }
          >
            <WebCarouselPageView
              page={previewPage}
              isPreviewMode
              onBack={() => setPreviewPage(null)}
              onNavigateToCatalog={() => setPreviewPage(null)}
            />
          </div>
        </div>
      )}

      {/* WEB DESIGN GALLERY FOLDER MODAL */}
      {selectedPage && (
        <WebDesignGalleryModal
          isOpen={isDesignGalleryOpen}
          page={selectedPage}
          isApplying={isApplyingDesign}
          onClose={() => setIsDesignGalleryOpen(false)}
          onApplyDesign={(styleId) => handleApplyDesignStyle(selectedPage.id, styleId)}
          onRestorePreviousDesign={() => handleRestorePreviousDesignStyle(selectedPage.id)}
        />
      )}
    </div>
  );
}
