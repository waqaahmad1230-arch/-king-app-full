import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BrandShowcaseEntry, ShowcaseMediaItem } from '../types/brandShowcase';
import { CatalogProduct } from '../types/catalog';
import type { MobileDiscoveryResult } from '../types/mobileDiscovery';
import { BrandMobileShowcaseView } from './BrandMobileShowcaseView';
import {
  isTrustedPermanentMediaUrl,
  uploadFileToCloudinary,
  validateShowcaseMediaFile,
} from '../utils/cloudinaryUpload';
import {
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  ShieldCheck,
  Film,
  Image as ImageIcon,
  Upload,
  Loader2,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  Eye,
  X,
  RefreshCw,
} from 'lucide-react';

interface BrandShowcaseAdminSectionProps {
  entries: BrandShowcaseEntry[];
  catalogProducts: CatalogProduct[];
  masterModels?: MobileDiscoveryResult[];
  onSaveEntries: (entries: BrandShowcaseEntry[]) => void;
  isSuperAdminAuthed: boolean;
  onNotify?: (msg: string) => void;
}

interface PendingUploadItem {
  id: string;
  entryId: string;
  type: 'photo' | 'video';
  fileName: string;
  fileSizeBytes: number;
  previewObjectUrl: string;
  percent: number;
  statusText: string;
  error?: string;
}

interface SelectableModelOption {
  id: string;
  brand: string;
  modelName: string;
  thumbnailUrl: string;
  sourceLabel: string;
}

export const BrandShowcaseAdminSection: React.FC<BrandShowcaseAdminSectionProps> = ({
  entries,
  catalogProducts,
  masterModels = [],
  onSaveEntries,
  isSuperAdminAuthed,
  onNotify,
}) => {
  const [showcaseList, setShowcaseList] = useState<BrandShowcaseEntry[]>(entries);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(entries[0]?.id || null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pendingUploads, setPendingUploads] = useState<PendingUploadItem[]>([]);
  const [replacingMediaId, setReplacingMediaId] = useState<string | null>(null);
  const [replacePercent, setReplacePercent] = useState<number>(0);
  const [isUploadingThumbnail, setIsUploadingThumbnail] = useState(false);
  const [thumbnailPercent, setThumbnailPercent] = useState(0);
  const [previewShowcaseEntry, setPreviewShowcaseEntry] = useState<BrandShowcaseEntry | null>(null);
  const [selectedModelToCreateKey, setSelectedModelToCreateKey] = useState<string>('');
  const [pendingDeleteEntryId, setPendingDeleteEntryId] = useState<string | null>(null);

  const objectUrlsRef = useRef<Set<string>>(new Set());
  const showcaseListRef = useRef<BrandShowcaseEntry[]>(entries);

  useEffect(() => {
    showcaseListRef.current = entries;
    setShowcaseList(entries);
    setSelectedEntryId((prev) => {
      if (prev && entries.some((e) => e.id === prev)) return prev;
      return entries[0]?.id || null;
    });
  }, [entries]);

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      });
      objectUrlsRef.current.clear();
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    onNotify?.(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const selectableModelOptions = useMemo<SelectableModelOption[]>(() => {
    const map = new Map<string, SelectableModelOption>();

    for (const m of masterModels) {
      const id = m.syncedShopProductId || m.masterId || m.tempId;
      if (!id) continue;
      map.set(id, {
        id,
        brand: m.brand,
        modelName: `${m.brand} ${m.model}`.replace(/\s+/g, ' ').trim(),
        thumbnailUrl: m.imageUrl || '',
        sourceLabel:
          m.catalogOrigin === 'permanent_master'
            ? 'Permanent Master'
            : m.catalogOrigin === 'local_seed_55'
            ? '55 Seed Master'
            : 'Master',
      });
    }

    for (const p of catalogProducts) {
      if (!p?.id) continue;
      if (!map.has(p.id)) {
        map.set(p.id, {
          id: p.id,
          brand: p.brand || 'Samsung',
          modelName: p.name || p.model || 'Approved Model',
          thumbnailUrl: p.imageUrls?.[0] || '',
          sourceLabel: 'KING SHOP',
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => a.modelName.localeCompare(b.modelName));
  }, [masterModels, catalogProducts]);

  if (!isSuperAdminAuthed) {
    return (
      <div className="p-8 text-center bg-slate-950 rounded-3xl border border-red-500/30 space-y-3">
        <ShieldCheck className="w-8 h-8 text-red-400 mx-auto" />
        <h3 className="text-sm font-bold text-white">Super Admin Authorization Required</h3>
        <p className="text-xs text-slate-400">
          Only verified Super Admin (waqaahmad1230@gmail.com) can manage Brand Showcase entries and gallery media.
        </p>
      </div>
    );
  }

  const activeEntry = showcaseList.find((e) => e.id === selectedEntryId) || showcaseList[0];

  const commitListUpdate = (updater: (prev: BrandShowcaseEntry[]) => BrandShowcaseEntry[]) => {
    const next = updater(showcaseListRef.current);
    showcaseListRef.current = next;
    setShowcaseList(next);
    onSaveEntries(next);
  };

  const handleUpdateEntryField = (field: keyof BrandShowcaseEntry, value: any) => {
    if (!activeEntry) return;
    const entryId = activeEntry.id;
    commitListUpdate((prev) => prev.map((e) => (e.id === entryId ? { ...e, [field]: value } : e)));
    showToast(`Updated ${String(field)}`);
  };

  const handleLinkApprovedModel = (productId: string) => {
    if (!activeEntry) return;
    const matched = selectableModelOptions.find((o) => o.id === productId);
    if (!matched) return;
    const entryId = activeEntry.id;
    commitListUpdate((prev) =>
      prev.map((e) =>
        e.id === entryId
          ? {
              ...e,
              productId: matched.id,
              brand: matched.brand.toLowerCase(),
              brandName: matched.brand,
              modelName: matched.modelName,
              thumbnailUrl:
                isTrustedPermanentMediaUrl(e.thumbnailUrl) && e.thumbnailUrl
                  ? e.thumbnailUrl
                  : matched.thumbnailUrl,
            }
          : e
      )
    );
    showToast(`Linked showcase to ${matched.modelName}`);
  };

  const handleUploadGalleryFiles = async (
    event: React.ChangeEvent<HTMLInputElement>,
    mediaType: 'photo' | 'video'
  ) => {
    const fileList = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = '';
    if (!activeEntry || fileList.length === 0) return;

    const targetEntryId = activeEntry.id;
    const resourceType = mediaType === 'photo' ? 'image' : 'video';
    setUploadError(null);

    const validFiles: Array<{ file: File; pendingId: string; previewUrl: string }> = [];
    const errors: string[] = [];

    for (const file of fileList) {
      const validation = validateShowcaseMediaFile(file, resourceType);
      if (!validation.valid) {
        errors.push(validation.error || `Invalid file: ${file.name}`);
        continue;
      }

      const pendingId = `up-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      let previewUrl = '';
      try {
        if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          previewUrl = URL.createObjectURL(file);
          objectUrlsRef.current.add(previewUrl);
        }
      } catch {
        previewUrl = '';
      }

      validFiles.push({ file, pendingId, previewUrl });
    }

    if (errors.length > 0) {
      setUploadError(errors.join(' '));
      showToast(errors[0]);
    }

    if (validFiles.length === 0) return;

    setPendingUploads((prev) => [
      ...prev,
      ...validFiles.map((item) => ({
        id: item.pendingId,
        entryId: targetEntryId,
        type: mediaType,
        fileName: item.file.name,
        fileSizeBytes: item.file.size,
        previewObjectUrl: item.previewUrl,
        percent: 0,
        statusText: `Queued ${item.file.name}...`,
      })),
    ]);

    for (const item of validFiles) {
      try {
        const secureUrl = await uploadFileToCloudinary(item.file, resourceType, (percent, statusText) => {
          setPendingUploads((prev) =>
            prev.map((p) => (p.id === item.pendingId ? { ...p, percent, statusText } : p))
          );
        });

        if (!isTrustedPermanentMediaUrl(secureUrl)) {
          throw new Error(`Upload did not return a permanent HTTPS media URL for "${item.file.name}".`);
        }

        const newMediaItem: ShowcaseMediaItem = {
          id: `media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: mediaType,
          url: secureUrl,
          description: '',
          ...(mediaType === 'video' ? { videoSize: 'standard' as const } : {}),
          order: 1,
        };

        commitListUpdate((prev) =>
          prev.map((entry) => {
            if (entry.id !== targetEntryId) return entry;
            const nextMedia = [...entry.mediaItems, { ...newMediaItem, order: entry.mediaItems.length + 1 }];
            const nextThumbnail =
              mediaType === 'photo' && !isTrustedPermanentMediaUrl(entry.thumbnailUrl)
                ? secureUrl
                : entry.thumbnailUrl;
            return {
              ...entry,
              thumbnailUrl: nextThumbnail,
              mediaItems: nextMedia,
            };
          })
        );

        setPendingUploads((prev) => prev.filter((p) => p.id !== item.pendingId));
        if (item.previewUrl) {
          try {
            URL.revokeObjectURL(item.previewUrl);
            objectUrlsRef.current.delete(item.previewUrl);
          } catch {
            // ignore
          }
        }
        showToast(`Uploaded ${mediaType} "${item.file.name}" from device gallery.`);
      } catch (err: any) {
        const msg = err?.message || `Failed to upload ${item.file.name}.`;
        setUploadError(msg);
        setPendingUploads((prev) =>
          prev.map((p) =>
            p.id === item.pendingId ? { ...p, error: msg, statusText: 'Upload failed' } : p
          )
        );
        showToast(msg);
      }
    }
  };

  const handleDismissPendingUpload = (pendingId: string) => {
    setPendingUploads((prev) => {
      const found = prev.find((p) => p.id === pendingId);
      if (found?.previewObjectUrl) {
        try {
          URL.revokeObjectURL(found.previewObjectUrl);
          objectUrlsRef.current.delete(found.previewObjectUrl);
        } catch {
          // ignore
        }
      }
      return prev.filter((p) => p.id !== pendingId);
    });
  };

  const handleReplaceMediaFromGallery = async (
    event: React.ChangeEvent<HTMLInputElement>,
    media: ShowcaseMediaItem
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !activeEntry) return;

    const resourceType = media.type === 'photo' ? 'image' : 'video';
    const validation = validateShowcaseMediaFile(file, resourceType);
    if (!validation.valid) {
      const msg = validation.error || 'Unsupported file for replacement.';
      setUploadError(msg);
      showToast(msg);
      return;
    }

    const entryId = activeEntry.id;
    setUploadError(null);
    setReplacingMediaId(media.id);
    setReplacePercent(0);

    try {
      const secureUrl = await uploadFileToCloudinary(file, resourceType, (percent) => {
        setReplacePercent(percent);
      });
      if (!isTrustedPermanentMediaUrl(secureUrl)) {
        throw new Error('Replacement upload did not return a permanent HTTPS URL.');
      }
      commitListUpdate((prev) =>
        prev.map((entry) =>
          entry.id === entryId
            ? {
                ...entry,
                mediaItems: entry.mediaItems.map((m) =>
                  m.id === media.id ? { ...m, url: secureUrl } : m
                ),
              }
            : entry
        )
      );
      showToast(`Replaced ${media.type} with "${file.name}".`);
    } catch (err: any) {
      const msg = err?.message || `Failed to replace ${media.type}.`;
      setUploadError(msg);
      showToast(msg);
    } finally {
      setReplacingMediaId(null);
      setReplacePercent(0);
    }
  };

  const handleUploadThumbnailPhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !activeEntry) return;

    const validation = validateShowcaseMediaFile(file, 'image');
    if (!validation.valid) {
      const msg = validation.error || 'Invalid thumbnail photo.';
      setUploadError(msg);
      showToast(msg);
      return;
    }

    const entryId = activeEntry.id;
    setUploadError(null);
    setIsUploadingThumbnail(true);
    setThumbnailPercent(0);

    try {
      const secureUrl = await uploadFileToCloudinary(file, 'image', (pct) => setThumbnailPercent(pct));
      if (!isTrustedPermanentMediaUrl(secureUrl)) {
        throw new Error('Thumbnail upload did not return a permanent HTTPS URL.');
      }
      commitListUpdate((prev) =>
        prev.map((e) => (e.id === entryId ? { ...e, thumbnailUrl: secureUrl } : e))
      );
      showToast('Updated showcase cover photo from gallery.');
    } catch (err: any) {
      const msg = err?.message || 'Cover photo upload failed.';
      setUploadError(msg);
      showToast(msg);
    } finally {
      setIsUploadingThumbnail(false);
      setThumbnailPercent(0);
    }
  };

  const handleUpdateMedia = (mediaId: string, field: keyof ShowcaseMediaItem, value: any) => {
    if (!activeEntry) return;
    const entryId = activeEntry.id;
    commitListUpdate((prev) =>
      prev.map((e) =>
        e.id === entryId
          ? {
              ...e,
              mediaItems: e.mediaItems.map((m) => (m.id === mediaId ? { ...m, [field]: value } : m)),
            }
          : e
      )
    );
  };

  const handleMoveMedia = (mediaId: string, direction: 'up' | 'down') => {
    if (!activeEntry) return;
    const entryId = activeEntry.id;
    commitListUpdate((prev) =>
      prev.map((entry) => {
        if (entry.id !== entryId) return entry;
        const sorted = [...entry.mediaItems].sort((a, b) => a.order - b.order);
        const index = sorted.findIndex((m) => m.id === mediaId);
        if (index === -1) return entry;
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= sorted.length) return entry;
        const swapped = [...sorted];
        [swapped[index], swapped[targetIndex]] = [swapped[targetIndex], swapped[index]];
        return {
          ...entry,
          mediaItems: swapped.map((m, idx) => ({ ...m, order: idx + 1 })),
        };
      })
    );
    showToast('Reordered showcase media');
  };

  const handleDeleteMedia = (mediaId: string) => {
    if (!activeEntry) return;
    const entryId = activeEntry.id;
    commitListUpdate((prev) =>
      prev.map((entry) => {
        if (entry.id !== entryId) return entry;
        const remaining = entry.mediaItems
          .filter((m) => m.id !== mediaId)
          .sort((a, b) => a.order - b.order)
          .map((m, idx) => ({ ...m, order: idx + 1 }));
        return { ...entry, mediaItems: remaining };
      })
    );
    showToast('Removed media item from showcase');
  };

  const handleCreateNewShowcase = () => {
    const selectedOption =
      selectableModelOptions.find((o) => o.id === selectedModelToCreateKey) ||
      selectableModelOptions[0];

    const newEntry: BrandShowcaseEntry = {
      id: `showcase-${Date.now()}`,
      productId: selectedOption?.id || `model-${Date.now()}`,
      brand: selectedOption?.brand ? selectedOption.brand.toLowerCase() : 'samsung',
      modelName: selectedOption?.modelName || 'New Mobile Showcase',
      brandName: selectedOption?.brand || 'Samsung',
      thumbnailUrl:
        selectedOption?.thumbnailUrl && isTrustedPermanentMediaUrl(selectedOption.thumbnailUrl)
          ? selectedOption.thumbnailUrl
          : '',
      publishedAt: new Date().toISOString(),
      isPublished: false,
      carouselPosition: 1,
      mediaItems:
        selectedOption?.thumbnailUrl && isTrustedPermanentMediaUrl(selectedOption.thumbnailUrl)
          ? [
              {
                id: `media-${Date.now()}-1`,
                type: 'photo',
                url: selectedOption.thumbnailUrl,
                description: `${selectedOption.modelName} official catalog preview.`,
                order: 1,
              },
            ]
          : [],
      moreModelsProductIds: selectableModelOptions
        .filter((o) => o.id !== selectedOption?.id)
        .slice(0, 3)
        .map((o) => o.id),
    };

    commitListUpdate((prev) => [newEntry, ...prev]);
    setSelectedEntryId(newEntry.id);
    showToast(`Created draft showcase for ${newEntry.modelName}. Upload gallery media & preview before publishing.`);
  };

  const handleDeleteShowcaseEntry = (entryId: string) => {
    const remaining = showcaseListRef.current.filter((e) => e.id !== entryId);
    showcaseListRef.current = remaining;
    setShowcaseList(remaining);
    setSelectedEntryId((curr) => (curr === entryId ? remaining[0]?.id || null : curr));
    onSaveEntries(remaining);
    setPendingDeleteEntryId(null);
    showToast('Removed showcase entry');
  };

  const handleToggleMoreModel = (modelId: string) => {
    if (!activeEntry) return;
    const entryId = activeEntry.id;
    commitListUpdate((prev) =>
      prev.map((entry) => {
        if (entry.id !== entryId) return entry;
        const current = Array.isArray(entry.moreModelsProductIds) ? entry.moreModelsProductIds : [];
        const exists = current.includes(modelId);
        const nextIds = exists ? current.filter((id) => id !== modelId) : [...current, modelId];
        return { ...entry, moreModelsProductIds: nextIds };
      })
    );
  };

  const activePendingUploads = activeEntry
    ? pendingUploads.filter((p) => p.entryId === activeEntry.id)
    : [];

  const sortedMediaItems = activeEntry
    ? [...activeEntry.mediaItems].sort((a, b) => a.order - b.order)
    : [];

  return (
    <div className="space-y-6 bg-slate-950 p-5 sm:p-6 rounded-3xl border border-slate-800 text-slate-100 font-sans">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-white">
              Brand Showcase &amp; Home Carousel Manager
            </h2>
            <p className="text-xs text-slate-400">
              Manage carousel slots (1–4 active, 5+ chronological history), upload gallery photos/videos via Cloudinary, and preview before publishing.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectableModelOptions.length > 0 && (
            <select
              value={selectedModelToCreateKey}
              onChange={(e) => setSelectedModelToCreateKey(e.target.value)}
              aria-label="Select approved model for new showcase"
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white max-w-[220px]"
            >
              <option value="">Select model to showcase...</option>
              {selectableModelOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.modelName} ({opt.sourceLabel})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleCreateNewShowcase}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Showcase Entry</span>
          </button>
        </div>
      </div>

      {toastMessage && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {uploadError && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-rose-200 text-xs flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{uploadError}</span>
          </div>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-rose-300 hover:text-white p-0.5 cursor-pointer"
            aria-label="Dismiss upload error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
        {showcaseList.map((entry: BrandShowcaseEntry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setSelectedEntryId(entry.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 cursor-pointer ${
              entry.id === activeEntry?.id
                ? 'bg-blue-600 text-white shadow-md shadow-blue-900/40'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${entry.isPublished ? 'bg-emerald-400' : 'bg-amber-400'}`}
            />
            <span>{entry.modelName}</span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-slate-300">
              Pos: {entry.carouselPosition}
            </span>
          </button>
        ))}
      </div>

      {activeEntry ? (
        <div className="space-y-6 bg-slate-900/60 p-5 rounded-2xl border border-slate-800">
          {/* Model & Cover Configuration */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-4 space-y-2">
              <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center relative">
                {activeEntry.thumbnailUrl ? (
                  <img
                    src={activeEntry.thumbnailUrl}
                    alt={activeEntry.modelName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center p-4 space-y-1">
                    <ImageIcon className="w-7 h-7 text-slate-500 mx-auto" />
                    <div className="text-[11px] text-slate-400 font-bold">No Cover Photo</div>
                  </div>
                )}
                <span
                  className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                    activeEntry.isPublished
                      ? 'bg-emerald-500/90 text-slate-950'
                      : 'bg-amber-500/90 text-slate-950'
                  }`}
                >
                  {activeEntry.isPublished ? 'Published' : 'Draft'}
                </span>
              </div>

              <label className="w-full px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition">
                {isUploadingThumbnail ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Uploading Cover ({thumbnailPercent}%)...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5 text-blue-400" />
                    <span>Upload Cover Photo from Gallery</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/*"
                  disabled={isUploadingThumbnail}
                  onChange={handleUploadThumbnailPhoto}
                  className="hidden"
                />
              </label>
            </div>

            <div className="lg:col-span-8 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">Linked Catalog / Master Model</label>
                  <select
                    value={activeEntry.productId}
                    onChange={(e) => handleLinkApprovedModel(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs"
                  >
                    <option value={activeEntry.productId}>
                      Current: {activeEntry.modelName} ({activeEntry.productId})
                    </option>
                    {selectableModelOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.modelName} [{opt.sourceLabel}]
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">
                    Carousel Position (1–4 Active, 5+ History)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={activeEntry.carouselPosition}
                      onChange={(e) =>
                        handleUpdateEntryField('carouselPosition', Math.max(1, Number(e.target.value) || 1))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateEntryField(
                          'carouselPosition',
                          Math.max(1, Number(activeEntry.carouselPosition || 1) - 1)
                        )
                      }
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                      aria-label="Move carousel position earlier"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateEntryField(
                          'carouselPosition',
                          Math.min(30, Number(activeEntry.carouselPosition || 1) + 1)
                        )
                      }
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                      aria-label="Move carousel position later"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">Model Display Name</label>
                  <input
                    type="text"
                    value={activeEntry.modelName}
                    onChange={(e) => handleUpdateEntryField('modelName', e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">Brand Theme Name</label>
                  <input
                    type="text"
                    value={activeEntry.brandName}
                    onChange={(e) => {
                      const val = e.target.value;
                      commitListUpdate((prev) =>
                        prev.map((item) =>
                          item.id === activeEntry.id
                            ? { ...item, brandName: val, brand: val.trim().toLowerCase() }
                            : item
                        )
                      );
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-200">
                  <input
                    type="checkbox"
                    checked={activeEntry.isPublished}
                    onChange={(e) => handleUpdateEntryField('isPublished', e.target.checked)}
                    className="w-4 h-4 rounded border-slate-800 text-blue-600 focus:ring-0"
                  />
                  <span>Published on Home Showcase Carousel</span>
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewShowcaseEntry(activeEntry)}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview Before Publishing</span>
                  </button>

                  {pendingDeleteEntryId === activeEntry.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDeleteShowcaseEntry(activeEntry.id)}
                        className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs cursor-pointer"
                      >
                        Confirm Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteEntryId(null)}
                        className="px-2.5 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteEntryId(activeEntry.id)}
                      className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Showcase</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Direct Mobile Device Gallery Photo & Video Uploads */}
          <div className="space-y-4 pt-4 border-t border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                  Showcase Photos &amp; Videos ({sortedMediaItems.length})
                </h3>
                <p className="text-[11px] text-slate-400">
                  Direct gallery upload only (photos up to 10MB, videos up to 50MB) • Permanent Cloudinary CDN storage
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="px-3.5 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/40 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Upload Photos from Gallery</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/heic,image/*"
                    multiple
                    onChange={(e) => void handleUploadGalleryFiles(e, 'photo')}
                    className="hidden"
                  />
                </label>

                <label className="px-3.5 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/40 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer">
                  <Film className="w-3.5 h-3.5" />
                  <span>Upload Videos from Gallery</span>
                  <input
                    type="file"
                    accept="video/mp4,video/quicktime,video/webm,video/x-m4v,video/*"
                    multiple
                    onChange={(e) => void handleUploadGalleryFiles(e, 'video')}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Active / Transient Gallery Upload Queue */}
            {activePendingUploads.length > 0 && (
              <div className="space-y-2">
                {activePendingUploads.map((up) => (
                  <div
                    key={up.id}
                    className={`p-3 rounded-xl border flex items-center gap-3 ${
                      up.error
                        ? 'bg-rose-950/30 border-rose-500/40'
                        : 'bg-blue-950/20 border-blue-500/30'
                    }`}
                  >
                    <div className="w-14 h-14 rounded-lg overflow-hidden bg-black shrink-0 flex items-center justify-center">
                      {up.previewObjectUrl ? (
                        up.type === 'photo' ? (
                          <img
                            src={up.previewObjectUrl}
                            alt={up.fileName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <video src={up.previewObjectUrl} muted className="w-full h-full object-cover" />
                        )
                      ) : (
                        <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-white truncate">{up.fileName}</span>
                        <span className="font-mono text-[10px] text-slate-300 shrink-0">
                          {up.error ? 'Failed' : `${up.percent}%`}
                        </span>
                      </div>
                      {up.error ? (
                        <p className="text-[11px] text-rose-300">{up.error}</p>
                      ) : (
                        <>
                          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-500 transition-all duration-200"
                              style={{ width: `${up.percent}%` }}
                            />
                          </div>
                          <p className="text-[10px] text-slate-400">{up.statusText}</p>
                        </>
                      )}
                    </div>

                    {up.error && (
                      <button
                        type="button"
                        onClick={() => handleDismissPendingUpload(up.id)}
                        className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                        aria-label="Dismiss failed upload"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Uploaded Media List */}
            {sortedMediaItems.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-slate-700 text-center space-y-2">
                <Upload className="w-6 h-6 text-slate-500 mx-auto" />
                <div className="text-xs font-bold text-slate-300">No showcase media uploaded yet</div>
                <p className="text-[11px] text-slate-500">
                  Select multiple photos or videos directly from your device gallery above.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {sortedMediaItems.map((media, idx) => (
                  <div
                    key={media.id}
                    className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] uppercase font-mono ${
                            media.type === 'photo'
                              ? 'bg-blue-500/20 text-blue-300'
                              : 'bg-red-500/20 text-red-300'
                          }`}
                        >
                          {media.type}
                        </span>
                        <span className="text-slate-400 font-mono">Order #{media.order}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveMedia(media.id, 'up')}
                          className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
                          aria-label="Move media up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === sortedMediaItems.length - 1}
                          onClick={() => handleMoveMedia(media.id, 'down')}
                          className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
                          aria-label="Move media down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>

                        <label className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition">
                          {replacingMediaId === media.id ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin" />
                              <span>{replacePercent}%</span>
                            </>
                          ) : (
                            <>
                              <RefreshCw className="w-3 h-3 text-blue-400" />
                              <span>Replace from Gallery</span>
                            </>
                          )}
                          <input
                            type="file"
                            accept={
                              media.type === 'photo'
                                ? 'image/jpeg,image/png,image/webp,image/heic,image/*'
                                : 'video/mp4,video/quicktime,video/webm,video/x-m4v,video/*'
                            }
                            disabled={replacingMediaId === media.id}
                            onChange={(e) => void handleReplaceMediaFromGallery(e, media)}
                            className="hidden"
                          />
                        </label>

                        <button
                          type="button"
                          onClick={() => handleDeleteMedia(media.id)}
                          className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/20 transition cursor-pointer"
                          aria-label="Delete media"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                      <div className="sm:col-span-4 rounded-xl overflow-hidden bg-black border border-slate-800 aspect-video">
                        {media.type === 'photo' ? (
                          <img
                            src={media.url}
                            alt={media.description || activeEntry.modelName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <video
                            src={media.url}
                            controls
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>

                      <div className="sm:col-span-8 space-y-2.5">
                        {media.type === 'video' && (
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-slate-400">
                              Video Display Size
                            </label>
                            <select
                              value={media.videoSize || 'standard'}
                              onChange={(e) => handleUpdateMedia(media.id, 'videoSize', e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs"
                            >
                              <option value="compact">Compact</option>
                              <option value="standard">Standard (16:9)</option>
                              <option value="immersive">Immersive (21:9)</option>
                            </select>
                          </div>
                        )}

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-400">
                            Media Description (Shown under this {media.type})
                          </label>
                          <textarea
                            rows={2}
                            value={media.description}
                            onChange={(e) => handleUpdateMedia(media.id, 'description', e.target.value)}
                            placeholder={`Enter description for this ${media.type}...`}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Related More Models Selection */}
          {selectableModelOptions.length > 0 && (
            <div className="space-y-2 pt-4 border-t border-slate-800">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Related &quot;More Models&quot; Links ({activeEntry.moreModelsProductIds?.length || 0})
              </h4>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {selectableModelOptions
                  .filter((opt) => opt.id !== activeEntry.productId)
                  .slice(0, 24)
                  .map((opt) => {
                    const selected = activeEntry.moreModelsProductIds?.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleToggleMoreModel(opt.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                          selected
                            ? 'bg-blue-600/25 border-blue-500/50 text-blue-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {selected ? '✓ ' : '+ '}
                        {opt.modelName}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="p-8 text-center rounded-2xl border border-slate-800 bg-slate-900/50 text-xs text-slate-400">
          No brand showcase entries yet. Click &quot;New Showcase Entry&quot; above to create one.
        </div>
      )}

      {/* PREVIEW BEFORE PUBLISHING MODAL */}
      {previewShowcaseEntry && (
        <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md overflow-y-auto">
          <div className="sticky top-0 z-50 bg-slate-950/95 border-b border-slate-800 px-4 py-3 flex items-center justify-between">
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <Eye className="w-4 h-4 text-indigo-400" />
              <span>Admin Preview Mode — {previewShowcaseEntry.modelName}</span>
            </div>
            <button
              type="button"
              onClick={() => setPreviewShowcaseEntry(null)}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Close Preview</span>
            </button>
          </div>
          <BrandMobileShowcaseView
            entry={previewShowcaseEntry}
            catalogProducts={catalogProducts}
            allShowcaseEntries={showcaseList}
            onBack={() => setPreviewShowcaseEntry(null)}
            onSelectOtherShowcase={(other) => setPreviewShowcaseEntry(other)}
            onOrderNow={() => setPreviewShowcaseEntry(null)}
          />
        </div>
      )}
    </div>
  );
};
