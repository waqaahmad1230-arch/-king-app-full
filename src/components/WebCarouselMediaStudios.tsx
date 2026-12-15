import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  Film,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  PictureInPicture2,
  Plus,
  RefreshCw,
  Trash2,
  UploadCloud,
  Video,
} from 'lucide-react';
import type {
  BrandCoverImageFit,
  BrandCoverImagePosition,
  CompanyBrandBannerPhoto,
  MiniGalleryPhotoItem,
  MiniPlayerSize,
  VideoAspectMode,
  WebCarouselPage,
  WebFullImageScreenSection,
  WebImageSection,
  WebImageTextSection,
  WebPageSection,
  WebVideoSection,
  WebVideoTextSection,
} from '../types/webCarousel';
import {
  MAX_COMPANY_BRAND_BANNER_PHOTOS,
  MAX_FULL_IMAGE_SCREEN_ITEMS,
  createSectionTemplate,
} from '../utils/webCarousel';
import {
  uploadFileToCloudinary,
  validateShowcaseMediaFile,
} from '../utils/cloudinaryUpload';

export type PhotoStudioTarget =
  | 'brand_banner'
  | 'full_screen'
  | 'mini_gallery'
  | 'image_sections';

interface UploadProgressState {
  active: boolean;
  percent: number;
  statusText: string;
  fileIndex: number;
  totalFiles: number;
}

const POSITION_OPTIONS: Array<{ value: BrandCoverImagePosition; label: string; dotClass: string }> = [
  { value: 'center', label: 'Center', dotClass: 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2' },
  { value: 'top', label: 'Top', dotClass: 'top-2 left-1/2 -translate-x-1/2' },
  { value: 'bottom', label: 'Bottom', dotClass: 'bottom-2 left-1/2 -translate-x-1/2' },
  { value: 'left', label: 'Left', dotClass: 'top-1/2 left-2 -translate-y-1/2' },
  { value: 'right', label: 'Right', dotClass: 'top-1/2 right-2 -translate-y-1/2' },
];

function getObjectPositionClass(pos?: BrandCoverImagePosition): string {
  if (pos === 'top') return 'object-top';
  if (pos === 'bottom') return 'object-bottom';
  if (pos === 'left') return 'object-left';
  if (pos === 'right') return 'object-right';
  return 'object-center';
}

/* ============================================================================
 * 1. PREMIUM PHOTO UPLOAD STUDIO (Blue/Indigo Studio Architecture)
 * ============================================================================ */
export interface PhotoUploadStudioPanelProps {
  page: WebCarouselPage;
  onUpdatePage: (pageId: string, patch: Partial<WebCarouselPage>) => void;
  onMutatePage: (pageId: string, updater: (prev: WebCarouselPage) => WebCarouselPage) => void;
  showToast: (msg: string) => void;
}

export function PhotoUploadStudioPanel({
  page,
  onUpdatePage,
  onMutatePage,
  showToast,
}: PhotoUploadStudioPanelProps) {
  const [target, setTarget] = useState<PhotoStudioTarget>('brand_banner');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [dragItemId, setDragItemId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [previewFitMap, setPreviewFitMap] = useState<Record<string, BrandCoverImageFit>>({});
  const [progress, setProgress] = useState<UploadProgressState>({
    active: false,
    percent: 0,
    statusText: '',
    fileIndex: 0,
    totalFiles: 0,
  });
  const batchInputRef = useRef<HTMLInputElement | null>(null);

  const bannerPhotos = [...(page.brandCover.bannerPhotos || [])].sort((a, b) => a.order - b.order);
  const fullScreenSections = [...page.sections]
    .filter((s): s is WebFullImageScreenSection => s.type === 'full_image_screen')
    .sort((a, b) => a.order - b.order);
  const miniGalleryImages = page.miniGallery?.images || [];
  const imageSections = [...page.sections]
    .filter((s): s is WebImageSection | WebImageTextSection => s.type === 'image' || s.type === 'image_text')
    .sort((a, b) => a.order - b.order);

  const handleBatchPhotoUpload = async (fileList: File[]) => {
    setValidationError(null);
    if (fileList.length === 0) return;

    const validFiles: File[] = [];
    for (const file of fileList) {
      const check = validateShowcaseMediaFile(file, 'image');
      if (!check.valid) {
        setValidationError(check.error || `Invalid photo "${file.name}".`);
        showToast(check.error || `Invalid photo "${file.name}".`);
        return;
      }
      validFiles.push(file);
    }

    let cappedFiles = validFiles;
    if (target === 'brand_banner') {
      const remaining = Math.max(0, MAX_COMPANY_BRAND_BANNER_PHOTOS - bannerPhotos.length);
      if (remaining <= 0) {
        const msg = `Company Brand Banner already has ${MAX_COMPANY_BRAND_BANNER_PHOTOS} photos. Remove or replace one first.`;
        setValidationError(msg);
        showToast(msg);
        return;
      }
      cappedFiles = validFiles.slice(0, remaining);
    } else if (target === 'full_screen') {
      const remaining = Math.max(0, MAX_FULL_IMAGE_SCREEN_ITEMS - fullScreenSections.length);
      if (remaining <= 0) {
        const msg = `Full Image Screen already has ${MAX_FULL_IMAGE_SCREEN_ITEMS} images. Remove or replace one first.`;
        setValidationError(msg);
        showToast(msg);
        return;
      }
      cappedFiles = validFiles.slice(0, remaining);
    }

    for (let i = 0; i < cappedFiles.length; i++) {
      const file = cappedFiles[i];
      setProgress({
        active: true,
        percent: 5,
        statusText: `Uploading photo ${i + 1} of ${cappedFiles.length}: ${file.name}`,
        fileIndex: i + 1,
        totalFiles: cappedFiles.length,
      });
      try {
        const url = await uploadFileToCloudinary(file, 'image', (pct, msg) => {
          setProgress({
            active: true,
            percent: pct,
            statusText: `${msg} (${i + 1}/${cappedFiles.length})`,
            fileIndex: i + 1,
            totalFiles: cappedFiles.length,
          });
        });
        const cleanTitle = file.name.replace(/\.[^.]+$/, '');

        if (target === 'brand_banner') {
          onMutatePage(page.id, (prev) => {
            const current = [...(prev.brandCover.bannerPhotos || [])].sort((a, b) => a.order - b.order);
            if (current.length >= MAX_COMPANY_BRAND_BANNER_PHOTOS) return prev;
            const nextPhoto: CompanyBrandBannerPhoto = {
              id: `banner_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              imageUrl: url,
              order: current.length + 1,
              enabled: true,
              alt: cleanTitle,
              objectPosition: 'center',
            };
            return {
              ...prev,
              brandCover: {
                ...prev.brandCover,
                bannerPhotos: [...current, nextPhoto].map((item, idx) => ({ ...item, order: idx + 1 })),
              },
            };
          });
        } else if (target === 'full_screen') {
          onMutatePage(page.id, (prev) => {
            const curCount = prev.sections.filter((s) => s.type === 'full_image_screen').length;
            if (curCount >= MAX_FULL_IMAGE_SCREEN_ITEMS) return prev;
            const created = createSectionTemplate('full_image_screen', prev.sections.length + 1) as WebFullImageScreenSection;
            const nextScreen: WebFullImageScreenSection = {
              ...created,
              imageUrl: url,
              alt: cleanTitle,
              objectFit: 'cover',
              objectPosition: 'center',
            };
            return { ...prev, sections: [...prev.sections, nextScreen] };
          });
        } else if (target === 'mini_gallery') {
          onMutatePage(page.id, (prev) => {
            const nextItem: MiniGalleryPhotoItem = {
              id: `mg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              url,
              title: cleanTitle,
              description: '',
            };
            return {
              ...prev,
              miniGallery: {
                ...prev.miniGallery,
                enabled: true,
                images: [...prev.miniGallery.images, nextItem],
              },
            };
          });
        } else {
          onMutatePage(page.id, (prev) => {
            const created = createSectionTemplate('image', prev.sections.length + 1) as WebImageSection;
            const nextSection: WebImageSection = {
              ...created,
              imageUrl: url,
              alt: cleanTitle,
              caption: cleanTitle,
            };
            return { ...prev, sections: [...prev.sections, nextSection] };
          });
        }
        showToast(`Photo uploaded: ${file.name}`);
      } catch (err: any) {
        const msg = err?.message || `Photo upload failed for ${file.name}`;
        setValidationError(msg);
        showToast(msg);
        break;
      }
    }

    setProgress({ active: false, percent: 0, statusText: '', fileIndex: 0, totalFiles: 0 });
  };

  const handleReplaceSinglePhoto = async (
    file: File,
    onSuccessUrl: (url: string, cleanName: string) => void
  ) => {
    setValidationError(null);
    const check = validateShowcaseMediaFile(file, 'image');
    if (!check.valid) {
      setValidationError(check.error || `Invalid photo "${file.name}".`);
      showToast(check.error || `Invalid photo "${file.name}".`);
      return;
    }
    setProgress({
      active: true,
      percent: 10,
      statusText: `Replacing photo with ${file.name}...`,
      fileIndex: 1,
      totalFiles: 1,
    });
    try {
      const url = await uploadFileToCloudinary(file, 'image', (pct, msg) => {
        setProgress({ active: true, percent: pct, statusText: msg, fileIndex: 1, totalFiles: 1 });
      });
      onSuccessUrl(url, file.name.replace(/\.[^.]+$/, ''));
      showToast(`Replaced photo with ${file.name}`);
    } catch (err: any) {
      const msg = err?.message || `Photo replace failed for ${file.name}`;
      setValidationError(msg);
      showToast(msg);
    } finally {
      setProgress({ active: false, percent: 0, statusText: '', fileIndex: 0, totalFiles: 0 });
    }
  };

  const reorderBannerById = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    onMutatePage(page.id, (prev) => {
      const list = [...(prev.brandCover.bannerPhotos || [])].sort((a, b) => a.order - b.order);
      const fromIdx = list.findIndex((x) => x.id === fromId);
      const toIdx = list.findIndex((x) => x.id === toId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return {
        ...prev,
        brandCover: {
          ...prev.brandCover,
          bannerPhotos: list.map((x, idx) => ({ ...x, order: idx + 1 })),
        },
      };
    });
  };

  const reorderSectionGroupById = (fromId: string, toId: string, subsetIds: string[]) => {
    if (fromId === toId) return;
    const fromPos = subsetIds.indexOf(fromId);
    const toPos = subsetIds.indexOf(toId);
    if (fromPos < 0 || toPos < 0) return;
    const reorderedIds = [...subsetIds];
    const [moved] = reorderedIds.splice(fromPos, 1);
    reorderedIds.splice(toPos, 0, moved);

    onMutatePage(page.id, (prev) => {
      const sorted = [...prev.sections].sort((a, b) => a.order - b.order);
      const slotOrders = sorted
        .filter((s) => subsetIds.includes(s.id))
        .map((s) => s.order);
      const nextOrderMap = new Map<string, number>();
      reorderedIds.forEach((id, idx) => {
        nextOrderMap.set(id, slotOrders[idx] ?? idx + 1);
      });
      return {
        ...prev,
        sections: sorted
          .map((s) => (nextOrderMap.has(s.id) ? { ...s, order: nextOrderMap.get(s.id)! } : s))
          .sort((a, b) => a.order - b.order)
          .map((s, idx) => ({ ...s, order: idx + 1 })),
      };
    });
  };

  const reorderMiniGalleryById = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    onMutatePage(page.id, (prev) => {
      const list = [...prev.miniGallery.images];
      const fromIdx = list.findIndex((x) => x.id === fromId);
      const toIdx = list.findIndex((x) => x.id === toId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return {
        ...prev,
        miniGallery: { ...prev.miniGallery, images: list },
      };
    });
  };

  const getFitForCard = (id: string, defaultFit: BrandCoverImageFit = 'cover') =>
    previewFitMap[id] || defaultFit;

  const setFitForCard = (id: string, nextFit: BrandCoverImageFit) =>
    setPreviewFitMap((prev) => ({ ...prev, [id]: nextFit }));

  return (
    <div
      data-photo-upload-studio="true"
      className="rounded-2xl bg-[#071022] border border-blue-500/35 p-4 sm:p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-blue-500/25 pb-3.5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-sm font-black text-blue-200">
            <span className="w-8 h-8 rounded-xl bg-blue-600/25 border border-blue-500/40 flex items-center justify-center text-blue-300">
              <ImageIcon className="w-4 h-4" />
            </span>
            <span>Photo Upload Studio</span>
          </div>
          <p className="text-xs text-slate-400">
            Visual drag-and-drop photo studio with batch upload, focal-point framing, Cover/Contain preview &amp; slide ordering.
          </p>
        </div>

        <button
          type="button"
          onClick={() => batchInputRef.current?.click()}
          disabled={progress.active}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Multiple Photos</span>
        </button>
      </div>

      {/* Photo Destination Selector */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {(
          [
            {
              id: 'brand_banner',
              label: 'Company Brand Banner',
              count: `${bannerPhotos.length}/${MAX_COMPANY_BRAND_BANNER_PHOTOS}`,
            },
            {
              id: 'full_screen',
              label: 'Full Image Screen',
              count: `${fullScreenSections.length}/${MAX_FULL_IMAGE_SCREEN_ITEMS}`,
            },
            {
              id: 'mini_gallery',
              label: 'Page Mini Photo Gallery',
              count: `${miniGalleryImages.length}`,
            },
            {
              id: 'image_sections',
              label: 'Image / Gallery Sections',
              count: `${imageSections.length}`,
            },
          ] as const
        ).map((tab) => {
          const isSelected = target === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-photo-studio-target={tab.id}
              onClick={() => {
                setTarget(tab.id);
                setValidationError(null);
              }}
              className={`min-h-[46px] px-3 py-2 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                isSelected
                  ? 'bg-blue-600/25 border-blue-400 text-white shadow-sm'
                  : 'bg-[#040814] border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <span className="text-xs font-bold truncate">{tab.label}</span>
              <span className="px-2 py-0.5 rounded bg-slate-900 text-[10px] font-extrabold text-blue-300 tabular-nums shrink-0">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Large Visual Drag-and-Drop Photo Upload Area */}
      <div
        data-photo-dropzone="true"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingFiles(true);
        }}
        onDragLeave={() => setIsDraggingFiles(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFiles(false);
          const dropped = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
          void handleBatchPhotoUpload(dropped);
        }}
        onClick={() => {
          if (!progress.active) batchInputRef.current?.click();
        }}
        className={`relative rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition cursor-pointer ${
          isDraggingFiles
            ? 'border-blue-400 bg-blue-950/50'
            : 'border-blue-500/40 bg-[#040917] hover:border-blue-400 hover:bg-blue-950/20'
        }`}
      >
        <input
          ref={batchInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = e.target.files ? Array.from(e.target.files) : [];
            e.target.value = '';
            void handleBatchPhotoUpload(files);
          }}
        />
        <div className="max-w-md mx-auto space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-blue-600/20 border border-blue-400/35 mx-auto flex items-center justify-center text-blue-300">
            <UploadCloud className="w-6 h-6" />
          </div>
          <div className="text-sm font-black text-white">
            Drop multiple photos here or tap to browse
          </div>
          <p className="text-xs text-slate-400">
            JPG, PNG, WebP, HEIC up to 10MB per photo · Uploads directly to{' '}
            <strong className="text-blue-300">
              {target === 'brand_banner'
                ? 'Company Brand Banner'
                : target === 'full_screen'
                ? 'Full Image Screen'
                : target === 'mini_gallery'
                ? 'Page Mini Photo Gallery'
                : 'Image Sections'}
            </strong>
          </p>
        </div>
      </div>

      {/* Live Progress Bar */}
      {progress.active && (
        <div
          data-photo-upload-progress="true"
          className="rounded-xl bg-blue-950/60 border border-blue-400/40 p-3.5 space-y-2"
        >
          <div className="flex items-center justify-between text-xs font-bold text-blue-200">
            <span className="inline-flex items-center gap-2 truncate">
              <Loader2 className="w-4 h-4 animate-spin text-blue-400 shrink-0" />
              <span className="truncate">{progress.statusText}</span>
            </span>
            <span className="tabular-nums shrink-0">{progress.percent}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
            <div
              className="h-full bg-blue-500 transition-all duration-150"
              style={{ width: `${Math.max(4, Math.min(100, progress.percent))}%` }}
            />
          </div>
        </div>
      )}

      {/* Validation Error Alert */}
      {validationError && (
        <div
          role="alert"
          data-photo-validation-error="true"
          className="rounded-xl bg-rose-950/70 border border-rose-500/50 p-3 text-xs font-bold text-rose-200 flex items-start justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{validationError}</span>
          </span>
          <button
            type="button"
            onClick={() => setValidationError(null)}
            className="text-rose-300 hover:text-white underline text-[11px] shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* GALLERY GRID FOR SELECTED PHOTO TARGET */}
      {target === 'brand_banner' && (
        <div className="space-y-3">
          {bannerPhotos.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-slate-800 text-center text-xs text-slate-400">
              No Company Brand Banner photos yet. Drop or upload up to {MAX_COMPANY_BRAND_BANNER_PHOTOS} photos above.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {bannerPhotos.map((slide, idx) => {
                const posClass = getObjectPositionClass(slide.objectPosition);
                const fitMode = getFitForCard(slide.id, 'cover');
                const activePosMeta = POSITION_OPTIONS.find((o) => o.value === slide.objectPosition) || POSITION_OPTIONS[0];
                return (
                  <div
                    key={slide.id}
                    draggable
                    onDragStart={() => setDragItemId(slide.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragItemId) reorderBannerById(dragItemId, slide.id);
                      setDragItemId(null);
                    }}
                    onDragEnd={() => setDragItemId(null)}
                    className="rounded-xl bg-[#040814] border border-slate-800 overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-[16/9] bg-slate-950 overflow-hidden">
                      <img
                        src={slide.imageUrl}
                        alt={slide.alt || `Banner Slide ${idx + 1}`}
                        className={`w-full h-full ${fitMode === 'contain' ? 'object-contain' : 'object-cover'} ${posClass} transition-all`}
                      />
                      {/* Focal point visual indicator */}
                      <span
                        aria-hidden="true"
                        className={`absolute w-3.5 h-3.5 rounded-full border-2 border-white bg-blue-500/80 shadow ${activePosMeta.dotClass}`}
                      />
                      <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-slate-950/85 border border-white/15 text-[10px] font-extrabold text-white inline-flex items-center gap-1">
                        <GripVertical className="w-3 h-3 text-blue-400" />
                        <span>Slide #{idx + 1}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFitForCard(slide.id, fitMode === 'cover' ? 'contain' : 'cover')}
                        className="absolute top-2 right-2 px-2 py-1 rounded bg-slate-950/85 border border-white/15 text-[10px] font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        {fitMode === 'cover' ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
                        <span>{fitMode === 'cover' ? 'Cover' : 'Contain'} Preview</span>
                      </button>
                    </div>

                    <div className="p-3 space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          aria-label={`Banner slide ${idx + 1} focal position`}
                          value={slide.objectPosition || 'center'}
                          onChange={(e) =>
                            onMutatePage(page.id, (prev) => ({
                              ...prev,
                              brandCover: {
                                ...prev.brandCover,
                                bannerPhotos: (prev.brandCover.bannerPhotos || []).map((item) =>
                                  item.id === slide.id
                                    ? { ...item, objectPosition: e.target.value as BrandCoverImagePosition }
                                    : item
                                ),
                              },
                            }))
                          }
                          className="min-h-[38px] bg-slate-900 border border-slate-700 rounded-lg px-2 text-xs text-white"
                        >
                          {POSITION_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              Focus: {opt.label}
                            </option>
                          ))}
                        </select>

                        <input
                          type="text"
                          value={slide.alt}
                          onChange={(e) =>
                            onMutatePage(page.id, (prev) => ({
                              ...prev,
                              brandCover: {
                                ...prev.brandCover,
                                bannerPhotos: (prev.brandCover.bannerPhotos || []).map((item) =>
                                  item.id === slide.id ? { ...item, alt: e.target.value } : item
                                ),
                              },
                            }))
                          }
                          placeholder="Alt / caption"
                          className="min-h-[38px] bg-slate-900 border border-slate-700 rounded-lg px-2 text-xs text-white"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-800/80">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const prevItem = bannerPhotos[idx - 1];
                              if (prevItem) reorderBannerById(slide.id, prevItem.id);
                            }}
                            className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                            title="Move Earlier"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === bannerPhotos.length - 1}
                            onClick={() => {
                              const nextItem = bannerPhotos[idx + 1];
                              if (nextItem) reorderBannerById(slide.id, nextItem.id);
                            }}
                            className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                            title="Move Later"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onMutatePage(page.id, (prev) => ({
                                ...prev,
                                brandCover: {
                                  ...prev.brandCover,
                                  bannerPhotos: (prev.brandCover.bannerPhotos || []).map((item) =>
                                    item.id === slide.id ? { ...item, enabled: !item.enabled } : item
                                  ),
                                },
                              }))
                            }
                            className="min-h-[36px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {slide.enabled ? (
                              <Eye className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                            )}
                            <span>{slide.enabled ? 'Visible' : 'Hidden'}</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <label className="min-h-[36px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Replace</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (!f) return;
                                void handleReplaceSinglePhoto(f, (url) =>
                                  onMutatePage(page.id, (prev) => ({
                                    ...prev,
                                    brandCover: {
                                      ...prev.brandCover,
                                      bannerPhotos: (prev.brandCover.bannerPhotos || []).map((item) =>
                                        item.id === slide.id ? { ...item, imageUrl: url } : item
                                      ),
                                    },
                                  }))
                                );
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              onMutatePage(page.id, (prev) => ({
                                ...prev,
                                brandCover: {
                                  ...prev.brandCover,
                                  bannerPhotos: (prev.brandCover.bannerPhotos || [])
                                    .filter((item) => item.id !== slide.id)
                                    .map((item, i) => ({ ...item, order: i + 1 })),
                                },
                              }))
                            }
                            className="min-h-[36px] px-2.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {target === 'full_screen' && (
        <div className="space-y-3">
          {fullScreenSections.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-slate-800 text-center text-xs text-slate-400">
              No Full Image Screen items yet. Drop up to {MAX_FULL_IMAGE_SCREEN_ITEMS} edge-to-edge photos above.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {fullScreenSections.map((screen, idx) => {
                const posClass = getObjectPositionClass(screen.objectPosition);
                const fitClass = screen.objectFit === 'contain' ? 'object-contain' : 'object-cover';
                const subsetIds = fullScreenSections.map((s) => s.id);
                return (
                  <div
                    key={screen.id}
                    draggable
                    onDragStart={() => setDragItemId(screen.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragItemId) reorderSectionGroupById(dragItemId, screen.id, subsetIds);
                      setDragItemId(null);
                    }}
                    onDragEnd={() => setDragItemId(null)}
                    className="rounded-xl bg-[#040814] border border-slate-800 overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-[16/9] bg-black overflow-hidden">
                      {screen.imageUrl ? (
                        <img
                          src={screen.imageUrl}
                          alt={screen.alt || `Full screen ${idx + 1}`}
                          className={`w-full h-full ${fitClass} ${posClass}`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                          No image uploaded
                        </div>
                      )}
                      <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-slate-950/85 border border-white/15 text-[10px] font-extrabold text-indigo-300 inline-flex items-center gap-1">
                        <GripVertical className="w-3 h-3" />
                        <span>Screen #{idx + 1}</span>
                      </div>
                    </div>

                    <div className="p-3 space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          aria-label={`Full screen ${idx + 1} fit mode`}
                          value={screen.objectFit}
                          onChange={(e) =>
                            onMutatePage(page.id, (prev) => ({
                              ...prev,
                              sections: prev.sections.map((s) =>
                                s.id === screen.id
                                  ? ({ ...s, objectFit: e.target.value as BrandCoverImageFit } as WebPageSection)
                                  : s
                              ),
                            }))
                          }
                          className="min-h-[38px] bg-slate-900 border border-slate-700 rounded-lg px-2 text-xs text-white"
                        >
                          <option value="cover">Fit: Cover</option>
                          <option value="contain">Fit: Contain</option>
                        </select>

                        <select
                          aria-label={`Full screen ${idx + 1} focal point`}
                          value={screen.objectPosition}
                          onChange={(e) =>
                            onMutatePage(page.id, (prev) => ({
                              ...prev,
                              sections: prev.sections.map((s) =>
                                s.id === screen.id
                                  ? ({ ...s, objectPosition: e.target.value as BrandCoverImagePosition } as WebPageSection)
                                  : s
                              ),
                            }))
                          }
                          className="min-h-[38px] bg-slate-900 border border-slate-700 rounded-lg px-2 text-xs text-white"
                        >
                          {POSITION_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              Focus: {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-slate-800/80">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const prevItem = fullScreenSections[idx - 1];
                              if (prevItem) reorderSectionGroupById(screen.id, prevItem.id, subsetIds);
                            }}
                            className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === fullScreenSections.length - 1}
                            onClick={() => {
                              const nextItem = fullScreenSections[idx + 1];
                              if (nextItem) reorderSectionGroupById(screen.id, nextItem.id, subsetIds);
                            }}
                            className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <label className="min-h-[36px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Replace</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (!f) return;
                                void handleReplaceSinglePhoto(f, (url) =>
                                  onMutatePage(page.id, (prev) => ({
                                    ...prev,
                                    sections: prev.sections.map((s) =>
                                      s.id === screen.id ? ({ ...s, imageUrl: url } as WebPageSection) : s
                                    ),
                                  }))
                                );
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              onMutatePage(page.id, (prev) => ({
                                ...prev,
                                sections: prev.sections
                                  .filter((s) => s.id !== screen.id)
                                  .map((s, i) => ({ ...s, order: i + 1 })),
                              }))
                            }
                            className="min-h-[36px] px-2.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {target === 'mini_gallery' && (
        <div className="space-y-3">
          {miniGalleryImages.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-slate-800 text-center text-xs text-slate-400">
              No Page Mini Photo Gallery photos yet. Drop or select photos above to populate the lookbook gallery.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {miniGalleryImages.map((img, idx) => {
                const fitMode = getFitForCard(img.id, 'cover');
                return (
                  <div
                    key={img.id}
                    draggable
                    onDragStart={() => setDragItemId(img.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragItemId) reorderMiniGalleryById(dragItemId, img.id);
                      setDragItemId(null);
                    }}
                    onDragEnd={() => setDragItemId(null)}
                    className="rounded-xl bg-[#040814] border border-slate-800 overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-[4/3] bg-slate-950 overflow-hidden">
                      <img
                        src={img.url}
                        alt={img.title || `Gallery photo ${idx + 1}`}
                        className={`w-full h-full ${fitMode === 'contain' ? 'object-contain' : 'object-cover'}`}
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-slate-950/85 text-[10px] font-bold text-white inline-flex items-center gap-1">
                        <GripVertical className="w-3 h-3 text-blue-400" />
                        <span>#{idx + 1}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setFitForCard(img.id, fitMode === 'cover' ? 'contain' : 'cover')}
                        className="absolute top-2 right-2 px-2 py-0.5 rounded bg-slate-950/85 text-[10px] font-bold text-slate-200 cursor-pointer"
                      >
                        {fitMode === 'cover' ? 'Cover' : 'Contain'}
                      </button>
                    </div>
                    <div className="p-2.5 space-y-2">
                      <input
                        type="text"
                        value={img.title}
                        onChange={(e) =>
                          onUpdatePage(page.id, {
                            miniGallery: {
                              ...page.miniGallery,
                              images: page.miniGallery.images.map((x) =>
                                x.id === img.id ? { ...x, title: e.target.value } : x
                              ),
                            },
                          })
                        }
                        placeholder="Photo title"
                        className="w-full min-h-[36px] bg-slate-900 border border-slate-700 rounded-lg px-2 text-xs text-white"
                      />
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const prevItem = miniGalleryImages[idx - 1];
                              if (prevItem) reorderMiniGalleryById(img.id, prevItem.id);
                            }}
                            className="min-h-[34px] min-w-[34px] rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === miniGalleryImages.length - 1}
                            onClick={() => {
                              const nextItem = miniGalleryImages[idx + 1];
                              if (nextItem) reorderMiniGalleryById(img.id, nextItem.id);
                            }}
                            className="min-h-[34px] min-w-[34px] rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center gap-1">
                          <label className="min-h-[34px] px-2 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-100 inline-flex items-center gap-1 cursor-pointer">
                            <RefreshCw className="w-3 h-3" />
                            <span>Replace</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (!f) return;
                                void handleReplaceSinglePhoto(f, (url) =>
                                  onUpdatePage(page.id, {
                                    miniGallery: {
                                      ...page.miniGallery,
                                      images: page.miniGallery.images.map((x) =>
                                        x.id === img.id ? { ...x, url } : x
                                      ),
                                    },
                                  })
                                );
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdatePage(page.id, {
                                miniGallery: {
                                  ...page.miniGallery,
                                  images: page.miniGallery.images.filter((x) => x.id !== img.id),
                                },
                              })
                            }
                            className="min-h-[34px] px-2 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300 text-[11px] font-bold inline-flex items-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {target === 'image_sections' && (
        <div className="space-y-3">
          {imageSections.length === 0 ? (
            <div className="p-6 rounded-xl border border-dashed border-slate-800 text-center text-xs text-slate-400">
              No image sections in this page yet. Drop photos above to add Image Blocks automatically.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {imageSections.map((sec, idx) => {
                const subsetIds = imageSections.map((s) => s.id);
                const fitMode = getFitForCard(sec.id, 'cover');
                return (
                  <div
                    key={sec.id}
                    draggable
                    onDragStart={() => setDragItemId(sec.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragItemId) reorderSectionGroupById(dragItemId, sec.id, subsetIds);
                      setDragItemId(null);
                    }}
                    onDragEnd={() => setDragItemId(null)}
                    className="rounded-xl bg-[#040814] border border-slate-800 overflow-hidden flex flex-col"
                  >
                    <div className="relative aspect-[16/9] bg-slate-950 overflow-hidden">
                      {sec.imageUrl ? (
                        <img
                          src={sec.imageUrl}
                          alt={sec.type === 'image' ? sec.alt : sec.heading}
                          className={`w-full h-full ${fitMode === 'contain' ? 'object-contain' : 'object-cover'}`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                          No image uploaded
                        </div>
                      )}
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-slate-950/85 text-[10px] font-bold text-blue-300 inline-flex items-center gap-1">
                        <GripVertical className="w-3 h-3" />
                        <span>{sec.type === 'image' ? 'Image Block' : 'Image + Text'} #{idx + 1}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setFitForCard(sec.id, fitMode === 'cover' ? 'contain' : 'cover')}
                        className="absolute top-2 right-2 px-2 py-0.5 rounded bg-slate-950/85 text-[10px] font-bold text-slate-200 cursor-pointer"
                      >
                        {fitMode === 'cover' ? 'Cover' : 'Contain'} Preview
                      </button>
                    </div>
                    <div className="p-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const prevItem = imageSections[idx - 1];
                            if (prevItem) reorderSectionGroupById(sec.id, prevItem.id, subsetIds);
                          }}
                          className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === imageSections.length - 1}
                          onClick={() => {
                            const nextItem = imageSections[idx + 1];
                            if (nextItem) reorderSectionGroupById(sec.id, nextItem.id, subsetIds);
                          }}
                          className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <label className="min-h-[36px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-100 inline-flex items-center gap-1 cursor-pointer">
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Replace</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (!f) return;
                              void handleReplaceSinglePhoto(f, (url) =>
                                onMutatePage(page.id, (prev) => ({
                                  ...prev,
                                  sections: prev.sections.map((s) =>
                                    s.id === sec.id ? ({ ...s, imageUrl: url } as WebPageSection) : s
                                  ),
                                }))
                              );
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            onMutatePage(page.id, (prev) => ({
                              ...prev,
                              sections: prev.sections
                                .filter((s) => s.id !== sec.id)
                                .map((s, i) => ({ ...s, order: i + 1 })),
                            }))
                          }
                          className="min-h-[36px] px-2.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. PREMIUM VIDEO UPLOAD STUDIO (Cinema Amber/Emerald Studio Architecture)
 * ============================================================================ */
export interface VideoUploadStudioPanelProps {
  page: WebCarouselPage;
  onUpdatePage: (pageId: string, patch: Partial<WebCarouselPage>) => void;
  onMutatePage: (pageId: string, updater: (prev: WebCarouselPage) => WebCarouselPage) => void;
  showToast: (msg: string) => void;
}

export function VideoUploadStudioPanel({
  page,
  onUpdatePage,
  onMutatePage,
  showToast,
}: VideoUploadStudioPanelProps) {
  const [newBlockMode, setNewBlockMode] = useState<'video' | 'video_text'>('video');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [dragVideoId, setDragVideoId] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [progress, setProgress] = useState<UploadProgressState>({
    active: false,
    percent: 0,
    statusText: '',
    fileIndex: 0,
    totalFiles: 0,
  });
  const videoBatchInputRef = useRef<HTMLInputElement | null>(null);

  const videoSections = [...page.sections]
    .filter((s): s is WebVideoSection | WebVideoTextSection => s.type === 'video' || s.type === 'video_text')
    .sort((a, b) => a.order - b.order);

  const handleBatchVideoUpload = async (fileList: File[]) => {
    setValidationError(null);
    if (fileList.length === 0) return;

    const validFiles: File[] = [];
    for (const file of fileList) {
      const check = validateShowcaseMediaFile(file, 'video');
      if (!check.valid) {
        setValidationError(check.error || `Invalid video "${file.name}".`);
        showToast(check.error || `Invalid video "${file.name}".`);
        return;
      }
      validFiles.push(file);
    }

    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i];
      setProgress({
        active: true,
        percent: 4,
        statusText: `Uploading video ${i + 1} of ${validFiles.length}: ${file.name}`,
        fileIndex: i + 1,
        totalFiles: validFiles.length,
      });

      try {
        const videoUrl = await uploadFileToCloudinary(file, 'video', (pct, msg) => {
          setProgress({
            active: true,
            percent: pct,
            statusText: `${msg} (${i + 1}/${validFiles.length})`,
            fileIndex: i + 1,
            totalFiles: validFiles.length,
          });
        });

        const cleanTitle = file.name.replace(/\.[^.]+$/, '');
        onMutatePage(page.id, (prev) => {
          const created = createSectionTemplate(newBlockMode, prev.sections.length + 1);
          const hydrated =
            created.type === 'video'
              ? ({
                  ...created,
                  videoUrl,
                  title: cleanTitle,
                } as WebVideoSection)
              : ({
                  ...created,
                  videoUrl,
                  heading: cleanTitle,
                } as WebVideoTextSection);
          return {
            ...prev,
            sections: [...prev.sections, hydrated],
          };
        });
        showToast(`Uploaded video: ${file.name}`);
      } catch (err: any) {
        const msg = err?.message || `Video upload failed for ${file.name}`;
        setValidationError(msg);
        showToast(msg);
        break;
      }
    }

    setProgress({ active: false, percent: 0, statusText: '', fileIndex: 0, totalFiles: 0 });
  };

  const handleUploadSectionVideoOrPoster = async (
    file: File,
    kind: 'video' | 'image',
    onUrl: (url: string) => void
  ) => {
    setValidationError(null);
    const check = validateShowcaseMediaFile(file, kind);
    if (!check.valid) {
      setValidationError(check.error || `Invalid ${kind} "${file.name}".`);
      showToast(check.error || `Invalid ${kind} "${file.name}".`);
      return;
    }

    setProgress({
      active: true,
      percent: 6,
      statusText: `Uploading ${kind === 'video' ? 'video' : 'poster thumbnail'}: ${file.name}`,
      fileIndex: 1,
      totalFiles: 1,
    });
    try {
      const url = await uploadFileToCloudinary(file, kind, (pct, msg) => {
        setProgress({ active: true, percent: pct, statusText: msg, fileIndex: 1, totalFiles: 1 });
      });
      onUrl(url);
      showToast(`Uploaded ${file.name}`);
    } catch (err: any) {
      const msg = err?.message || `Upload failed for ${file.name}`;
      setValidationError(msg);
      showToast(msg);
    } finally {
      setProgress({ active: false, percent: 0, statusText: '', fileIndex: 0, totalFiles: 0 });
    }
  };

  const reorderVideoSections = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const subsetIds = videoSections.map((v) => v.id);
    const fromPos = subsetIds.indexOf(fromId);
    const toPos = subsetIds.indexOf(toId);
    if (fromPos < 0 || toPos < 0) return;

    const nextIds = [...subsetIds];
    const [moved] = nextIds.splice(fromPos, 1);
    nextIds.splice(toPos, 0, moved);

    onMutatePage(page.id, (prev) => {
      const sorted = [...prev.sections].sort((a, b) => a.order - b.order);
      const slotOrders = sorted
        .filter((s) => subsetIds.includes(s.id))
        .map((s) => s.order);
      const mapOrder = new Map<string, number>();
      nextIds.forEach((id, i) => mapOrder.set(id, slotOrders[i] ?? i + 1));

      return {
        ...prev,
        sections: sorted
          .map((s) => (mapOrder.has(s.id) ? { ...s, order: mapOrder.get(s.id)! } : s))
          .sort((a, b) => a.order - b.order)
          .map((s, i) => ({ ...s, order: i + 1 })),
      };
    });
  };

  return (
    <div
      data-video-upload-studio="true"
      className="rounded-2xl bg-[#0B0C14] border border-amber-500/35 p-4 sm:p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-500/25 pb-3.5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-sm font-black text-amber-300">
            <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
              <Film className="w-4 h-4" />
            </span>
            <span>Video Upload Studio</span>
          </div>
          <p className="text-xs text-slate-400">
            Separate cinema video studio supporting multi-video uploads, poster thumbnails, live inline video preview, drag-drop ordering &amp; Mini-Player controls.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            aria-label="New uploaded video block type"
            value={newBlockMode}
            onChange={(e) => setNewBlockMode(e.target.value as 'video' | 'video_text')}
            className="min-h-[42px] bg-[#141624] border border-slate-700 rounded-xl px-3 text-xs font-bold text-white"
          >
            <option value="video">Create: Video Showcase Block</option>
            <option value="video_text">Create: Video + Text Split</option>
          </select>

          <button
            type="button"
            onClick={() => videoBatchInputRef.current?.click()}
            disabled={progress.active}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-black inline-flex items-center gap-2 cursor-pointer"
          >
            <Video className="w-4 h-4" />
            <span>Upload Videos</span>
          </button>
        </div>
      </div>

      {/* Large Drag & Drop Cinema Video Upload Zone */}
      <div
        data-video-dropzone="true"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingFiles(true);
        }}
        onDragLeave={() => setIsDraggingFiles(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFiles(false);
          const dropped = e.dataTransfer?.files ? Array.from(e.dataTransfer.files) : [];
          void handleBatchVideoUpload(dropped);
        }}
        onClick={() => {
          if (!progress.active) videoBatchInputRef.current?.click();
        }}
        className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition cursor-pointer ${
          isDraggingFiles
            ? 'border-amber-400 bg-amber-950/35'
            : 'border-amber-500/40 bg-[#07080E] hover:border-amber-400 hover:bg-amber-950/15'
        }`}
      >
        <input
          ref={videoBatchInputRef}
          type="file"
          accept="video/*"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = e.target.files ? Array.from(e.target.files) : [];
            e.target.value = '';
            void handleBatchVideoUpload(files);
          }}
        />
        <div className="max-w-md mx-auto space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/35 mx-auto flex items-center justify-center text-amber-300">
            <Film className="w-6 h-6" />
          </div>
          <div className="text-sm font-black text-white">
            Drop MP4 / MOV / WebM videos here or tap to upload
          </div>
          <p className="text-xs text-slate-400">
            Batch video upload up to 50MB per video · Inline HTML5 playback + Mini-Player ready
          </p>
        </div>
      </div>

      {/* Progress & Validation Feedback */}
      {progress.active && (
        <div
          data-video-upload-progress="true"
          className="rounded-xl bg-amber-950/45 border border-amber-400/40 p-3.5 space-y-2"
        >
          <div className="flex items-center justify-between text-xs font-bold text-amber-200">
            <span className="inline-flex items-center gap-2 truncate">
              <Loader2 className="w-4 h-4 animate-spin text-amber-400 shrink-0" />
              <span className="truncate">{progress.statusText}</span>
            </span>
            <span className="tabular-nums shrink-0">{progress.percent}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-150"
              style={{ width: `${Math.max(4, Math.min(100, progress.percent))}%` }}
            />
          </div>
        </div>
      )}

      {validationError && (
        <div
          role="alert"
          data-video-validation-error="true"
          className="rounded-xl bg-rose-950/70 border border-rose-500/50 p-3 text-xs font-bold text-rose-200 flex items-start justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{validationError}</span>
          </span>
          <button
            type="button"
            onClick={() => setValidationError(null)}
            className="text-rose-300 hover:text-white underline text-[11px] shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Floating Mini-Player Studio Controls */}
      <div className="rounded-xl bg-[#121420] border border-slate-800 p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-extrabold text-sky-300 uppercase tracking-wider">
          <PictureInPicture2 className="w-4 h-4" />
          <span>Floating Video Mini-Player Behavior</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="min-h-[42px] px-3 rounded-lg bg-[#090A12] border border-slate-800 inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={page.miniPlayer.enabled}
              onChange={(e) =>
                onUpdatePage(page.id, {
                  miniPlayer: { ...page.miniPlayer, enabled: e.target.checked },
                })
              }
            />
            <span className="font-semibold">Enable Mini-Player</span>
          </label>
          <label className="min-h-[42px] px-3 rounded-lg bg-[#090A12] border border-slate-800 inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={page.miniPlayer.autoplayMutedWhenVisible}
              onChange={(e) =>
                onUpdatePage(page.id, {
                  miniPlayer: {
                    ...page.miniPlayer,
                    autoplayMutedWhenVisible: e.target.checked,
                  },
                })
              }
            />
            <span className="font-semibold">Muted Autoplay on Scroll</span>
          </label>
          <select
            aria-label="Floating Mini-Player default size"
            value={page.miniPlayer.defaultSize}
            onChange={(e) =>
              onUpdatePage(page.id, {
                miniPlayer: {
                  ...page.miniPlayer,
                  defaultSize: e.target.value as MiniPlayerSize,
                },
              })
            }
            className="min-h-[42px] bg-[#090A12] border border-slate-700 rounded-lg px-2.5 text-xs font-semibold text-white"
          >
            <option value="compact">Mini-Player: Compact</option>
            <option value="medium">Mini-Player: Medium</option>
            <option value="large">Mini-Player: Large</option>
          </select>
        </div>
      </div>

      {/* Video Blocks Stack with Inline Preview Players & Poster Thumbnail Manager */}
      {videoSections.length === 0 ? (
        <div className="p-6 rounded-xl border border-dashed border-slate-800 text-center text-xs text-slate-400">
          No video showcase blocks yet. Drop or select video files above to create interactive video sections.
        </div>
      ) : (
        <div className="space-y-4">
          {videoSections.map((vSec, idx) => {
            const labelVal = vSec.type === 'video' ? vSec.title : vSec.heading;
            return (
              <div
                key={vSec.id}
                draggable
                onDragStart={() => setDragVideoId(vSec.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragVideoId) reorderVideoSections(dragVideoId, vSec.id);
                  setDragVideoId(null);
                }}
                onDragEnd={() => setDragVideoId(null)}
                className="rounded-2xl bg-[#121420] border border-slate-800 p-3.5 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
              >
                {/* Left 7 Cols: Interactive Inline Video Preview Player */}
                <div className="lg:col-span-7 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-amber-300">
                    <span className="inline-flex items-center gap-1.5">
                      <GripVertical className="w-3.5 h-3.5" />
                      <span>
                        {vSec.type === 'video' ? 'Video Reel' : 'Video + Text Split'} #{idx + 1} (Order #{vSec.order})
                      </span>
                    </span>
                    <span className="text-slate-400">
                      {vSec.videoUrl ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Video Ready
                        </span>
                      ) : (
                        'No video uploaded'
                      )}
                    </span>
                  </div>

                  <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-slate-800">
                    {vSec.videoUrl ? (
                      <video
                        src={vSec.videoUrl}
                        poster={vSec.posterUrl || undefined}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover block"
                      />
                    ) : vSec.posterUrl ? (
                      <img
                        src={vSec.posterUrl}
                        alt={labelVal || 'Video poster'}
                        className="w-full h-full object-cover block"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
                        <Film className="w-6 h-6" />
                        <span>Upload a video file using Replace Video</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right 5 Cols: Poster Thumbnail, Playback Options & Ordering */}
                <div className="lg:col-span-5 space-y-3">
                  <input
                    type="text"
                    value={labelVal}
                    onChange={(e) =>
                      onMutatePage(page.id, (prev) => ({
                        ...prev,
                        sections: prev.sections.map((s) =>
                          s.id === vSec.id
                            ? s.type === 'video'
                              ? ({ ...s, title: e.target.value } as WebVideoSection)
                              : ({ ...s, heading: e.target.value } as WebVideoTextSection)
                            : s
                        ),
                      }))
                    }
                    placeholder="Video headline / title"
                    className="w-full min-h-[40px] bg-[#090A12] border border-slate-700 rounded-lg px-3 text-xs text-white font-semibold"
                  />

                  {/* Poster Thumbnail Card */}
                  <div className="rounded-xl bg-[#090A12] border border-slate-800 p-2.5 flex items-center gap-3">
                    {vSec.posterUrl ? (
                      <img
                        src={vSec.posterUrl}
                        alt="Video poster cover"
                        className="w-20 h-12 rounded-lg object-cover border border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-12 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-[10px] text-slate-500 shrink-0">
                        No Poster
                      </div>
                    )}
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-300">Poster Cover Thumbnail</div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <label className="min-h-[34px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-white inline-flex items-center gap-1 cursor-pointer">
                          <ImageIcon className="w-3 h-3" />
                          <span>{vSec.posterUrl ? 'Change Poster' : 'Upload Poster'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (!f) return;
                              void handleUploadSectionVideoOrPoster(f, 'image', (url) =>
                                onMutatePage(page.id, (prev) => ({
                                  ...prev,
                                  sections: prev.sections.map((s) =>
                                    s.id === vSec.id ? ({ ...s, posterUrl: url } as WebPageSection) : s
                                  ),
                                }))
                              );
                            }}
                          />
                        </label>
                        {vSec.posterUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              onMutatePage(page.id, (prev) => ({
                                ...prev,
                                sections: prev.sections.map((s) =>
                                  s.id === vSec.id ? ({ ...s, posterUrl: '' } as WebPageSection) : s
                                ),
                              }))
                            }
                            className="min-h-[34px] px-2 rounded-lg bg-slate-900 text-slate-300 hover:text-rose-300 text-[11px] font-bold cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Playback Mode & Autoplay Options */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {vSec.type === 'video' && (
                      <select
                        aria-label={`Video ${idx + 1} aspect mode`}
                        value={vSec.aspectMode}
                        onChange={(e) =>
                          onMutatePage(page.id, (prev) => ({
                            ...prev,
                            sections: prev.sections.map((s) =>
                              s.id === vSec.id
                                ? ({ ...s, aspectMode: e.target.value as VideoAspectMode } as WebVideoSection)
                                : s
                            ),
                          }))
                        }
                        className="min-h-[38px] bg-[#090A12] border border-slate-700 rounded-lg px-2 text-xs text-white"
                      >
                        <option value="compact">Aspect: Compact</option>
                        <option value="standard">Aspect: 16:9 Standard</option>
                        <option value="immersive">Aspect: 21:9 Immersive</option>
                      </select>
                    )}

                    <label className="min-h-[38px] px-2.5 rounded-lg bg-[#090A12] border border-slate-700 inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={vSec.autoplayMuted}
                        onChange={(e) =>
                          onMutatePage(page.id, (prev) => ({
                            ...prev,
                            sections: prev.sections.map((s) =>
                              s.id === vSec.id
                                ? ({ ...s, autoplayMuted: e.target.checked } as WebPageSection)
                                : s
                            ),
                          }))
                        }
                      />
                      <span>Autoplay Muted</span>
                    </label>
                  </div>

                  {/* Ordering, Visibility, Replace Video, Remove */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-slate-800">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const prevItem = videoSections[idx - 1];
                          if (prevItem) reorderVideoSections(vSec.id, prevItem.id);
                        }}
                        className="min-h-[38px] min-w-[38px] rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                        title="Move Video Earlier"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === videoSections.length - 1}
                        onClick={() => {
                          const nextItem = videoSections[idx + 1];
                          if (nextItem) reorderVideoSections(vSec.id, nextItem.id);
                        }}
                        className="min-h-[38px] min-w-[38px] rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-30 flex items-center justify-center cursor-pointer"
                        title="Move Video Later"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onMutatePage(page.id, (prev) => ({
                            ...prev,
                            sections: prev.sections.map((s) =>
                              s.id === vSec.id ? ({ ...s, isVisible: !s.isVisible } as WebPageSection) : s
                            ),
                          }))
                        }
                        className="min-h-[38px] px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {vSec.isVisible ? (
                          <Eye className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <label className="min-h-[38px] px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Replace Video</span>
                        <input
                          type="file"
                          accept="video/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            void handleUploadSectionVideoOrPoster(f, 'video', (url) =>
                              onMutatePage(page.id, (prev) => ({
                                ...prev,
                                sections: prev.sections.map((s) =>
                                  s.id === vSec.id ? ({ ...s, videoUrl: url } as WebPageSection) : s
                                ),
                              }))
                            );
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          onMutatePage(page.id, (prev) => ({
                            ...prev,
                            sections: prev.sections
                              .filter((s) => s.id !== vSec.id)
                              .map((s, i) => ({ ...s, order: i + 1 })),
                          }))
                        }
                        className="min-h-[38px] px-2.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-rose-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        title="Remove Video Block"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
