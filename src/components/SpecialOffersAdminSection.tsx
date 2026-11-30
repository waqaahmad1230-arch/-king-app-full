import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Loader2,
  Package,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CatalogProduct, SpecialOffer, SpecialOfferMediaType } from '../types/catalog';
import { subscribeCatalogProducts } from '../services/catalogService';
import {
  createSpecialOffer,
  deleteSpecialOffer,
  fetchServerClockNowMs,
  subscribeSpecialOffers,
  toggleSpecialOfferStatus,
  updateSpecialOffer,
  updateSpecialOfferOrder,
} from '../services/specialOffersService';
import { uploadFileToCloudinary, validateProductFile } from '../utils/cloudinaryUpload';
import { readMediaDurationSeconds } from '../utils/statusMediaUtils';
import {
  deriveOfferVideoPosterUrl,
  getOfferAdminDisplayStatus,
  resolveOfferPrimaryMedia,
  resolveOfferProducts,
  sanitizeImageUrl,
  sanitizeOfferMediaUrl,
  validateSpecialOfferDraft,
} from '../utils/specialOffers';
import { KingSpecialOfferCard } from './KingSpecialOfferCard';

interface SpecialOffersAdminSectionProps {
  isSuperAdminAuthed: boolean;
  showToast: (msg: string) => void;
  onOffersCountChange?: (count: number) => void;
}

type AdminStatusFilter = 'all' | 'active' | 'pending';

function toDateInputValue(isoOrDate?: string | null): string {
  if (!isoOrDate || typeof isoOrDate !== 'string') return '';
  const trimmed = isoOrDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

export function SpecialOffersAdminSection({
  isSuperAdminAuthed,
  showToast,
  onOffersCountChange,
}: SpecialOffersAdminSectionProps) {
  const [offers, setOffers] = useState<SpecialOffer[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>([]);
  const [isLoadingOffers, setIsLoadingOffers] = useState(true);
  const [statusFilter, setStatusFilter] = useState<AdminStatusFilter>('all');

  // Server-synced clock tracking so Pending/Active status matches backend enforcement
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState(0);
  const [clockTickMs, setClockTickMs] = useState(() => Date.now());
  const syncedNowMs = clockTickMs + serverClockOffsetMs;

  // Create / Edit Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [badgeText, setBadgeText] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [discountedPrice, setDiscountedPrice] = useState('');
  const [isLimitedOffer, setIsLimitedOffer] = useState(false);
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [displayOrder, setDisplayOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [productSearch, setProductSearch] = useState('');

  // Banner Photo Upload State
  const [existingImageUrl, setExistingImageUrl] = useState('');
  const [selectedBannerFile, setSelectedBannerFile] = useState<File | null>(null);
  const [bannerPreviewUrl, setBannerPreviewUrl] = useState('');

  // Promo Video Upload State
  const [existingVideoUrl, setExistingVideoUrl] = useState('');
  const [existingVideoThumbnailUrl, setExistingVideoThumbnailUrl] = useState('');
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState('');
  const [videoDurationLabel, setVideoDurationLabel] = useState('');
  const [mediaType, setMediaType] = useState<SpecialOfferMediaType>('image');

  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Quick Action / Delete Modal State
  const [busyOfferId, setBusyOfferId] = useState<string | null>(null);
  const [pendingDeleteOffer, setPendingDeleteOffer] = useState<{ id: string; title: string } | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isSuperAdminAuthed) {
      setOffers([]);
      setCatalogProducts([]);
      setIsLoadingOffers(false);
      return;
    }

    setIsLoadingOffers(true);
    const unsubOffers = subscribeSpecialOffers(
      true,
      (list) => {
        setOffers(list);
        onOffersCountChange?.(list.length);
        setIsLoadingOffers(false);
      },
      () => {
        setIsLoadingOffers(false);
      }
    );

    const unsubProducts = subscribeCatalogProducts(true, (list) => {
      setCatalogProducts(list);
    });

    const controller = new AbortController();
    const syncServerTime = async () => {
      try {
        const before = Date.now();
        const serverMs = await fetchServerClockNowMs(controller.signal);
        const after = Date.now();
        setServerClockOffsetMs(serverMs - Math.round((before + after) / 2));
        setClockTickMs(Date.now());
      } catch {
        // Fallback smoothly to current offset if offline
      }
    };
    void syncServerTime();

    const tickTimer = window.setInterval(() => {
      setClockTickMs(Date.now());
    }, 30_000);

    const serverSyncTimer = window.setInterval(() => {
      if (typeof document === 'undefined' || !document.hidden) {
        void syncServerTime();
      }
    }, 60_000);

    return () => {
      unsubOffers();
      unsubProducts();
      controller.abort();
      window.clearInterval(tickTimer);
      window.clearInterval(serverSyncTimer);
    };
  }, [isSuperAdminAuthed, onOffersCountChange]);

  useEffect(() => {
    return () => {
      if (bannerPreviewUrl && bannerPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(bannerPreviewUrl);
      }
    };
  }, [bannerPreviewUrl]);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl && videoPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(videoPreviewUrl);
      }
    };
  }, [videoPreviewUrl]);

  const clearPreviewBlob = () => {
    if (bannerPreviewUrl && bannerPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(bannerPreviewUrl);
    }
    setBannerPreviewUrl('');
    setSelectedBannerFile(null);
  };

  const clearVideoBlob = () => {
    if (videoPreviewUrl && videoPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(videoPreviewUrl);
    }
    setVideoPreviewUrl('');
    setSelectedVideoFile(null);
    setVideoDurationLabel('');
  };

  const resetForm = () => {
    clearPreviewBlob();
    clearVideoBlob();
    setEditingOfferId(null);
    setTitle('');
    setShortDescription('');
    setDescription('');
    setBadgeText('');
    setOriginalPrice('');
    setDiscountedPrice('');
    setIsLimitedOffer(false);
    setStartAt('');
    setEndAt('');
    setDisplayOrder(String(offers.length + 1));
    setIsActive(true);
    setSelectedProductIds([]);
    setProductSearch('');
    setExistingImageUrl('');
    setExistingVideoUrl('');
    setExistingVideoThumbnailUrl('');
    setMediaType('image');
    setUploadProgress(0);
    setUploadStatusText('');
    setFormError(null);
    setIsFormOpen(false);
  };

  const openCreateForm = () => {
    resetForm();
    setDisplayOrder(String(offers.length + 1));
    setIsFormOpen(true);
  };

  const openEditForm = (offer: SpecialOffer) => {
    clearPreviewBlob();
    clearVideoBlob();
    const cleanImg = sanitizeImageUrl(offer.imageUrl);
    const cleanVid = sanitizeOfferMediaUrl(offer.videoUrl);
    setEditingOfferId(offer.id);
    setTitle(offer.title || '');
    setShortDescription(offer.shortDescription || '');
    setDescription(offer.description || '');
    setBadgeText(offer.badgeText || '');
    setOriginalPrice(
      typeof offer.originalPrice === 'number' && offer.originalPrice > 0
        ? String(offer.originalPrice)
        : ''
    );
    setDiscountedPrice(
      typeof offer.discountedPrice === 'number' && offer.discountedPrice > 0
        ? String(offer.discountedPrice)
        : ''
    );
    setIsLimitedOffer(Boolean(offer.isLimitedOffer));
    setStartAt(toDateInputValue(offer.startAt));
    setEndAt(toDateInputValue(offer.endAt));
    setDisplayOrder(String(Number.isFinite(offer.displayOrder) ? offer.displayOrder : 0));
    setIsActive(offer.isActive !== false);
    setSelectedProductIds(Array.isArray(offer.productIds) ? offer.productIds : []);
    setProductSearch('');
    setExistingImageUrl(cleanImg);
    setExistingVideoUrl(cleanVid);
    setExistingVideoThumbnailUrl(sanitizeImageUrl(offer.videoThumbnailUrl));
    setMediaType(offer.mediaType === 'video' && cleanVid ? 'video' : !cleanImg && cleanVid ? 'video' : 'image');
    setUploadProgress(0);
    setUploadStatusText('');
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleBannerFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = validateProductFile(file, 'image');
    if (!validation.valid) {
      setFormError(validation.error || 'Please choose a valid image file under 10MB.');
      e.target.value = '';
      return;
    }

    clearPreviewBlob();
    const objectUrl = URL.createObjectURL(file);
    setSelectedBannerFile(file);
    setBannerPreviewUrl(objectUrl);
    if (!videoPreviewUrl && !existingVideoUrl) {
      setMediaType('image');
    }
    setFormError(null);
    e.target.value = '';
  };

  const handleVideoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    const validation = validateProductFile(file, 'video');
    if (!validation.valid) {
      setFormError(validation.error || 'Please choose a valid video file under 50MB.');
      return;
    }

    try {
      const durationSec = await readMediaDurationSeconds(file, 'video');
      if (!Number.isFinite(durationSec) || durationSec <= 0) {
        setFormError('Could not read video duration. Please choose another video file.');
        return;
      }
      if (durationSec > 180) {
        setFormError(
          `Promotional offer videos should be 3 minutes or shorter (selected video is ${Math.ceil(durationSec)}s).`
        );
        return;
      }
      clearVideoBlob();
      const objectUrl = URL.createObjectURL(file);
      setSelectedVideoFile(file);
      setVideoPreviewUrl(objectUrl);
      setVideoDurationLabel(`${Math.max(1, Math.round(durationSec))}s`);
      setMediaType('video');
      setFormError(null);
    } catch (err: any) {
      setFormError(err?.message || 'Unable to verify selected video file.');
    }
  };

  const toggleProductSelection = (productId: string) => {
    setSelectedProductIds((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 30) {
        showToast('Maximum 30 products allowed per offer.');
        return prev;
      }
      return [...prev, productId];
    });
  };

  const filteredCatalogProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return catalogProducts;
    return catalogProducts.filter(
      (p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
  }, [catalogProducts, productSearch]);

  const missingSelectedIds = useMemo(() => {
    const known = new Set(catalogProducts.map((p) => p.id));
    return selectedProductIds.filter((id) => !known.has(id));
  }, [catalogProducts, selectedProductIds]);

  const activePhotoStageUrl = bannerPreviewUrl || existingImageUrl;
  const activeVideoStageUrl = videoPreviewUrl || existingVideoUrl;

  const livePreviewOffer: SpecialOffer = useMemo(() => {
    const parsedOrig = originalPrice.trim() ? Number(originalPrice) : null;
    const parsedDisc = discountedPrice.trim() ? Number(discountedPrice) : null;
    const resolvedPreviewType: SpecialOfferMediaType =
      mediaType === 'video' && activeVideoStageUrl
        ? 'video'
        : !activePhotoStageUrl && activeVideoStageUrl
          ? 'video'
          : 'image';

    return {
      id: editingOfferId || 'preview-offer',
      title: title.trim() || 'Your Special Offer Title',
      shortDescription:
        shortDescription.trim() ||
        'Concise promotional summary appears here for KING SHOP shoppers.',
      description: description.trim(),
      imageUrl: activePhotoStageUrl,
      mediaType: resolvedPreviewType,
      videoUrl: activeVideoStageUrl || undefined,
      videoThumbnailUrl:
        activePhotoStageUrl ||
        deriveOfferVideoPosterUrl(existingVideoUrl, existingVideoThumbnailUrl) ||
        undefined,
      badgeText: badgeText.trim(),
      originalPrice: parsedOrig !== null && !Number.isNaN(parsedOrig) ? parsedOrig : null,
      discountedPrice: parsedDisc !== null && !Number.isNaN(parsedDisc) ? parsedDisc : null,
      isLimitedOffer,
      productIds: selectedProductIds,
      startAt: startAt.trim() || null,
      endAt: endAt.trim() || null,
      isActive,
      displayOrder: Number(displayOrder) || 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }, [
    editingOfferId,
    title,
    shortDescription,
    description,
    activePhotoStageUrl,
    activeVideoStageUrl,
    existingVideoUrl,
    existingVideoThumbnailUrl,
    mediaType,
    badgeText,
    originalPrice,
    discountedPrice,
    isLimitedOffer,
    selectedProductIds,
    startAt,
    endAt,
    isActive,
    displayOrder,
  ]);

  const livePreviewDisplayStatus = useMemo(
    () => getOfferAdminDisplayStatus(livePreviewOffer, syncedNowMs),
    [livePreviewOffer, syncedNowMs]
  );

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);

    const parsedOrig = originalPrice.trim() ? Number(originalPrice) : null;
    const parsedDisc = discountedPrice.trim() ? Number(discountedPrice) : null;
    const parsedOrder = displayOrder.trim() ? Number(displayOrder) : 0;

    const validation = validateSpecialOfferDraft({
      title,
      shortDescription,
      description,
      imageUrl: existingImageUrl,
      videoUrl: existingVideoUrl,
      videoThumbnailUrl: existingVideoThumbnailUrl,
      mediaType,
      originalPrice: parsedOrig,
      discountedPrice: parsedDisc,
      startAt: startAt.trim() || null,
      endAt: endAt.trim() || null,
      productIds: selectedProductIds,
    });

    if (!validation.valid) {
      setFormError(validation.error || 'Please check the offer fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      let finalImageUrl = sanitizeImageUrl(existingImageUrl);
      if (selectedBannerFile) {
        setUploadStatusText('Uploading promo banner photo...');
        setUploadProgress(15);
        finalImageUrl = await uploadFileToCloudinary(selectedBannerFile, 'image', (pct, text) => {
          setUploadProgress(pct);
          setUploadStatusText(text);
        });
      }

      let finalVideoUrl = sanitizeOfferMediaUrl(existingVideoUrl);
      if (selectedVideoFile) {
        setUploadStatusText('Uploading promo video...');
        setUploadProgress(10);
        finalVideoUrl = await uploadFileToCloudinary(selectedVideoFile, 'video', (pct, text) => {
          setUploadProgress(pct);
          setUploadStatusText(text);
        });
      }

      const finalVideoThumbnailUrl = finalVideoUrl
        ? deriveOfferVideoPosterUrl(finalVideoUrl, existingVideoThumbnailUrl || finalImageUrl)
        : '';

      const finalMediaType: SpecialOfferMediaType =
        mediaType === 'video' && finalVideoUrl
          ? 'video'
          : !finalImageUrl && finalVideoUrl
            ? 'video'
            : 'image';

      const payload = {
        title: title.trim(),
        shortDescription: shortDescription.trim(),
        description: description.trim(),
        imageUrl: finalImageUrl,
        mediaType: finalMediaType,
        videoUrl: finalVideoUrl,
        videoThumbnailUrl: finalVideoThumbnailUrl,
        badgeText: badgeText.trim(),
        originalPrice: parsedOrig,
        discountedPrice: parsedDisc,
        isLimitedOffer,
        productIds: selectedProductIds,
        startAt: startAt.trim() || null,
        endAt: endAt.trim() || null,
        isActive,
        displayOrder: Number.isFinite(parsedOrder) ? parsedOrder : 0,
      };

      if (editingOfferId) {
        await updateSpecialOffer(editingOfferId, payload);
        showToast('Special offer updated successfully.');
      } else {
        await createSpecialOffer(payload);
        showToast('Special offer saved successfully.');
      }
      resetForm();
    } catch (err: any) {
      const msg = err?.message || 'Failed to save special offer.';
      setFormError(msg);
      showToast(msg);
    } finally {
      setIsSubmitting(false);
      setUploadProgress(0);
      setUploadStatusText('');
    }
  };

  const handleToggleActive = async (offer: SpecialOffer) => {
    if (busyOfferId) return;
    setBusyOfferId(offer.id);
    try {
      await toggleSpecialOfferStatus(offer.id, !offer.isActive);
      showToast(
        offer.isActive
          ? `"${offer.title}" moved to Pending.`
          : `"${offer.title}" enabled in KING SHOP.`
      );
    } catch (err: any) {
      showToast(err?.message || 'Failed to toggle offer status.');
    } finally {
      setBusyOfferId(null);
    }
  };

  const handleMoveOffer = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= offers.length || busyOfferId) return;

    const currentOffer = offers[index];
    const swapOffer = offers[targetIdx];
    const currentOrder = Number(currentOffer.displayOrder) || index + 1;
    const swapOrder =
      Number(swapOffer.displayOrder) === currentOrder
        ? currentOrder + direction
        : Number(swapOffer.displayOrder) || targetIdx + 1;

    setBusyOfferId(currentOffer.id);
    try {
      await Promise.all([
        updateSpecialOfferOrder(currentOffer.id, swapOrder),
        updateSpecialOfferOrder(swapOffer.id, currentOrder),
      ]);
      showToast('Offer display order updated.');
    } catch (err: any) {
      showToast(err?.message || 'Failed to update offer order.');
    } finally {
      setBusyOfferId(null);
    }
  };

  const confirmDeleteOffer = async () => {
    if (!pendingDeleteOffer || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteSpecialOffer(pendingDeleteOffer.id);
      showToast(`Deleted "${pendingDeleteOffer.title}".`);
      if (editingOfferId === pendingDeleteOffer.id) {
        resetForm();
      }
      setPendingDeleteOffer(null);
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete special offer.');
    } finally {
      setIsDeleting(false);
    }
  };

  const activeLiveCount = useMemo(
    () => offers.filter((o) => !getOfferAdminDisplayStatus(o, syncedNowMs).isPending).length,
    [offers, syncedNowMs]
  );

  const pendingCount = offers.length - activeLiveCount;

  const displayedOffers = useMemo(() => {
    if (statusFilter === 'all') return offers;
    return offers.filter((offer) => {
      const info = getOfferAdminDisplayStatus(offer, syncedNowMs);
      return statusFilter === 'active' ? !info.isPending : info.isPending;
    });
  }, [offers, statusFilter, syncedNowMs]);

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="p-4 bg-[#080d1a] border border-blue-500/25 rounded-2xl flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-black text-white">KING SHOP Special Offers</h3>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {offers.length} total • {activeLiveCount} Active • {pendingCount} Pending (server-time scheduled)
          </p>
        </div>

        <button
          type="button"
          onClick={() => (isFormOpen ? resetForm() : openCreateForm())}
          className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0"
        >
          {isFormOpen ? (
            <>
              <X className="w-4 h-4" />
              <span>Close Editor</span>
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" />
              <span>Create Special Offer</span>
            </>
          )}
        </button>
      </div>

      {/* Status Filter Tabs (All / Active / Pending) */}
      {!isLoadingOffers && offers.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          {(
            [
              { id: 'all', label: `All (${offers.length})` },
              { id: 'active', label: `Active (${activeLiveCount})` },
              { id: 'pending', label: `Pending (${pendingCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black border transition cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-[#080d1a] text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Create / Edit Special Offer Form + Live Preview */}
      {isFormOpen && (
        <form
          onSubmit={handleSaveOffer}
          className="p-4 bg-[#080d1a] border border-amber-500/30 rounded-2xl space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h4 className="text-sm font-black text-white">
              {editingOfferId ? 'Edit / Republish Special Offer' : 'Create New Special Offer'}
            </h4>
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {editingOfferId && livePreviewDisplayStatus.status === 'pending_expired' && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                This offer automatically moved to <strong>Pending (Expired)</strong> after its expiry date. Update dates or clear expiry below, then save to republish it.
              </span>
            </div>
          )}

          {/* Live Card Preview */}
          <div className="p-3.5 rounded-2xl bg-[#050811] border border-slate-800 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-blue-300">
                Live Customer Card Preview
              </span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                  !livePreviewDisplayStatus.isPending
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                }`}
              >
                {!livePreviewDisplayStatus.isPending
                  ? 'Active (Visible in Carousel)'
                  : livePreviewDisplayStatus.label}
              </span>
            </div>
            <div className="max-w-[330px] mx-auto">
              <KingSpecialOfferCard offer={livePreviewOffer} isFeatured />
            </div>
          </div>

          {/* Promo Photo + Video Upload Controls */}
          <div className="space-y-3 p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
            <div>
              <label className="block text-xs font-black text-slate-200">
                Promotional Media (Photo &amp; Video — Cloudinary CDN)
              </label>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Upload a banner photo, a promo video (up to 50MB), or both. Existing carousel dimensions remain unchanged.
              </p>
            </div>

            {/* Hidden File Inputs */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleBannerFileChange}
              className="hidden"
            />
            <input
              ref={videoInputRef}
              type="file"
              accept="video/*"
              onChange={(e) => void handleVideoFileChange(e)}
              className="hidden"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Photo Upload Controls */}
              <div className="p-3 rounded-xl bg-[#080d1a] border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-white flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-blue-400" />
                    Banner Photo
                  </span>
                  {activePhotoStageUrl && (
                    <span className="text-[10px] text-emerald-400 font-bold">Attached</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-xs font-bold text-blue-200 flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{activePhotoStageUrl ? 'Replace Photo' : 'Upload Photo'}</span>
                  </button>

                  {activePhotoStageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        clearPreviewBlob();
                        setExistingImageUrl('');
                        if (activeVideoStageUrl) {
                          setMediaType('video');
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Video Upload Controls */}
              <div className="p-3 rounded-xl bg-[#080d1a] border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-white flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 text-amber-400" />
                    Promo Video
                  </span>
                  {activeVideoStageUrl && (
                    <span className="text-[10px] text-amber-300 font-bold">
                      {videoDurationLabel ? `Ready (${videoDurationLabel})` : 'Attached'}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => videoInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-bold text-amber-200 flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{activeVideoStageUrl ? 'Replace Video' : 'Upload Video'}</span>
                  </button>

                  {activeVideoStageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        clearVideoBlob();
                        setExistingVideoUrl('');
                        setExistingVideoThumbnailUrl('');
                        setMediaType('image');
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Cover preference when both photo and video are provided */}
            {activePhotoStageUrl && activeVideoStageUrl && (
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#080d1a] border border-slate-800">
                <span className="text-[11px] font-bold text-slate-300">
                  Primary Media Opened First:
                </span>
                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-900 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setMediaType('image')}
                    className={`px-2.5 py-1 rounded-md text-[10px] font-black cursor-pointer ${
                      mediaType === 'image' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaType('video')}
                    className={`px-2.5 py-1 rounded-md text-[10px] font-black cursor-pointer ${
                      mediaType === 'video' ? 'bg-amber-500 text-slate-950' : 'text-slate-300'
                    }`}
                  >
                    Video
                  </button>
                </div>
              </div>
            )}

            {/* Video Preview inside Editor when attached */}
            {activeVideoStageUrl && (
              <div className="rounded-xl overflow-hidden bg-black border border-slate-800">
                <video
                  src={activeVideoStageUrl}
                  poster={
                    activePhotoStageUrl ||
                    deriveOfferVideoPosterUrl(existingVideoUrl, existingVideoThumbnailUrl) ||
                    undefined
                  }
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full max-h-44 object-contain mx-auto"
                />
              </div>
            )}

            {uploadProgress > 0 && uploadProgress < 100 && (
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-blue-300 font-bold">
                  <span>{uploadStatusText || 'Uploading...'}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Core Text Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="block text-xs font-bold text-slate-200">
                Offer Title *
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Weekend Cyber Gaming Flash Sale"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-500 text-xs text-white outline-none"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="block text-xs font-bold text-slate-200">
                Short Description (shown on carousel card)
              </label>
              <input
                type="text"
                maxLength={180}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="e.g., Save big on RGB headsets, keyboards & accessories"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-500 text-xs text-white outline-none"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="block text-xs font-bold text-slate-200">
                Full Detailed Description (shown when opened)
              </label>
              <textarea
                rows={3}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain the deal terms, included products, and why shoppers shouldn't miss it..."
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-500 text-xs text-white outline-none resize-y"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-200">
                Discount / Promo Badge (Optional)
              </label>
              <input
                type="text"
                maxLength={40}
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                placeholder="e.g., UP TO 30% OFF"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-500 text-xs text-white outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-200">
                Display Order (1 = First)
              </label>
              <input
                type="number"
                min={0}
                max={999}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-500 text-xs text-white outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-200">
                Optional Original Price (Rs.)
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={originalPrice}
                onChange={(e) => setOriginalPrice(e.target.value)}
                placeholder="Leave blank if multi-item"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-500 text-xs text-white outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-200">
                Optional Discounted Price (Rs.)
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={discountedPrice}
                onChange={(e) => setDiscountedPrice(e.target.value)}
                placeholder="Optional offer price"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-500 text-xs text-white outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-200">
                Start Date (Optional — Pending until date)
              </label>
              <input
                type="date"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-500 text-xs text-white outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-200">
                Expiry Date (Optional — Auto-Pending after date)
              </label>
              <input
                type="date"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-500 text-xs text-white outline-none"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
              <div>
                <p className="text-xs font-bold text-white">Enable / Publish Offer</p>
                <p className="text-[10px] text-slate-400">
                  Live when between start and expiry dates; otherwise Pending
                </p>
              </div>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 accent-amber-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
              <div>
                <p className="text-xs font-bold text-white">Mark as Limited Offer</p>
                <p className="text-[10px] text-slate-400">Shows Limited indicator on card &amp; details</p>
              </div>
              <input
                type="checkbox"
                checked={isLimitedOffer}
                onChange={(e) => setIsLimitedOffer(e.target.checked)}
                className="w-4 h-4 accent-blue-500 cursor-pointer"
              />
            </label>
          </div>

          {/* Multi-Select Linked Catalog Products */}
          <div className="space-y-2.5 p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h5 className="text-xs font-black text-white">
                  Link Existing KING SHOP Products ({selectedProductIds.length}/30)
                </h5>
                <p className="text-[10px] text-slate-400">
                  Customers tapping a linked product go straight to its existing product &amp; WhatsApp order page.
                </p>
              </div>
            </div>

            {missingSelectedIds.length > 0 && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1.5">
                <p className="text-[11px] font-bold text-amber-300">
                  {missingSelectedIds.length} linked product ID(s) no longer exist in catalog:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {missingSelectedIds.map((missingId) => (
                    <button
                      key={missingId}
                      type="button"
                      onClick={() => toggleProductSelection(missingId)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 border border-amber-500/40 text-[10px] text-amber-200 hover:bg-rose-950 cursor-pointer"
                    >
                      <span>Remove deleted ({missingId.slice(0, 8)}…)</span>
                      <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search products by name or category..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#080d1a] border border-slate-800 text-xs text-white outline-none focus:border-blue-500"
              />
            </div>

            {catalogProducts.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">
                No catalog products found yet. Add products in Products &amp; Catalog first.
              </p>
            ) : (
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {filteredCatalogProducts.map((product) => {
                  const isChecked = selectedProductIds.includes(product.id);
                  const thumb = sanitizeImageUrl(product.imageUrls?.[0]);
                  const activePrice =
                    typeof product.discountPrice === 'number' &&
                    product.discountPrice > 0 &&
                    product.discountPrice < product.originalPrice
                      ? product.discountPrice
                      : product.originalPrice;

                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => toggleProductSelection(product.id)}
                      className={`w-full text-left p-2 rounded-xl border transition flex items-center gap-2.5 cursor-pointer ${
                        isChecked
                          ? 'bg-amber-500/10 border-amber-500/50'
                          : 'bg-[#080d1a] border-slate-800/80 hover:border-slate-700'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          isChecked
                            ? 'bg-amber-500 border-amber-400 text-slate-950'
                            : 'border-slate-600 bg-slate-900'
                        }`}
                      >
                        {isChecked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                      </div>

                      <div className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Package className="w-4 h-4 text-slate-600" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-white truncate">{product.name}</p>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400">
                          <span>{product.category}</span>
                          <span>•</span>
                          <span className="text-amber-400 font-bold">
                            Rs. {activePrice.toLocaleString()}
                          </span>
                          {product.isActive === false && (
                            <span className="text-rose-400 font-bold">(Inactive)</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-500/20 transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving Special Offer...</span>
              </>
            ) : (
              <span>{editingOfferId ? 'Save & Update Offer' : 'Publish Special Offer'}</span>
            )}
          </button>
        </form>
      )}

      {/* Existing Special Offers List */}
      {isLoadingOffers ? (
        <div className="p-8 rounded-2xl bg-[#080d1a] border border-slate-800 flex items-center justify-center gap-2 text-xs text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
          <span>Loading special offers...</span>
        </div>
      ) : offers.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#080d1a] border border-slate-800 text-center space-y-2">
          <Tag className="w-7 h-7 text-slate-600 mx-auto" />
          <p className="text-xs font-bold text-white">No special offers created yet</p>
          <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
            Create promotional offer cards with photos, videos, schedules, and linked catalog products to feature directly below KING Coins &amp; Rewards.
          </p>
        </div>
      ) : displayedOffers.length === 0 ? (
        <div className="p-6 rounded-2xl bg-[#080d1a] border border-slate-800 text-center space-y-1.5">
          <Clock className="w-6 h-6 text-slate-500 mx-auto" />
          <p className="text-xs font-bold text-white">
            No {statusFilter === 'active' ? 'Active' : 'Pending'} offers
          </p>
          <p className="text-[11px] text-slate-400">
            Switch tabs above or adjust dates on an existing offer.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {displayedOffers.map((offer) => {
            const fullIndex = offers.findIndex((o) => o.id === offer.id);
            const displayStatus = getOfferAdminDisplayStatus(offer, syncedNowMs);
            const mediaInfo = resolveOfferPrimaryMedia(offer);
            const safeThumb = mediaInfo.imageUrl || mediaInfo.posterUrl;
            const { availableProducts, unavailableProductIds } = resolveOfferProducts(
              offer.productIds,
              catalogProducts,
              true
            );
            const isBusy = busyOfferId === offer.id;

            const statusBadge =
              displayStatus.status === 'active'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : displayStatus.status === 'pending_scheduled'
                  ? 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                  : displayStatus.status === 'pending_expired'
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : 'bg-slate-800 text-slate-300 border-slate-700';

            return (
              <div
                key={offer.id}
                className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800 hover:border-blue-500/30 transition flex flex-col sm:flex-row gap-3.5 items-start sm:items-center"
              >
                {/* Media Thumbnail */}
                <div className="relative w-full sm:w-28 h-24 sm:h-20 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                  {safeThumb ? (
                    <img
                      src={safeThumb}
                      alt={offer.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  ) : mediaInfo.hasVideo ? (
                    <video
                      src={mediaInfo.videoUrl}
                      preload="metadata"
                      muted
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <ImageIcon className="w-6 h-6 text-slate-600" />
                  )}

                  {mediaInfo.hasVideo && (
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-slate-950/90 border border-amber-400/40 text-amber-300 text-[9px] font-black inline-flex items-center gap-0.5">
                      <Play className="w-2.5 h-2.5 fill-amber-400" />
                      Video
                    </span>
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-black uppercase ${statusBadge}`}>
                      {displayStatus.label}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-[10px] font-bold text-slate-300">
                      Order #{offer.displayOrder}
                    </span>
                    {offer.badgeText && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold text-amber-300">
                        {offer.badgeText}
                      </span>
                    )}
                    {offer.isLimitedOffer && (
                      <span className="px-2 py-0.5 rounded-md bg-blue-500/15 border border-blue-500/30 text-[10px] font-bold text-blue-200">
                        Limited
                      </span>
                    )}
                  </div>

                  <h4 className="text-sm font-black text-white truncate">{offer.title}</h4>
                  {offer.shortDescription && (
                    <p className="text-[11px] text-slate-400 line-clamp-1">
                      {offer.shortDescription}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-400">
                    <span>
                      {availableProducts.length} linked{' '}
                      {availableProducts.length === 1 ? 'product' : 'products'}
                    </span>
                    {unavailableProductIds.length > 0 && (
                      <span className="text-amber-400 font-bold">
                        • {unavailableProductIds.length} deleted item(s)
                      </span>
                    )}
                    {(offer.startAt || offer.endAt) && (
                      <span className="inline-flex items-center gap-1 text-blue-300">
                        <Calendar className="w-3 h-3" />
                        {toDateInputValue(offer.startAt) || 'Now'} →{' '}
                        {toDateInputValue(offer.endAt) || 'No expiry'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    title="Move Up"
                    disabled={fullIndex <= 0 || isBusy}
                    onClick={() => void handleMoveOffer(fullIndex, -1)}
                    className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Move Down"
                    disabled={fullIndex === -1 || fullIndex >= offers.length - 1 || isBusy}
                    onClick={() => void handleMoveOffer(fullIndex, 1)}
                    className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title={offer.isActive ? 'Move to Pending' : 'Enable Offer'}
                    disabled={isBusy}
                    onClick={() => void handleToggleActive(offer)}
                    className={`p-2 rounded-xl border transition cursor-pointer ${
                      offer.isActive
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    {offer.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  {displayStatus.isPending ? (
                    <button
                      type="button"
                      title="Edit Dates & Republish"
                      onClick={() => openEditForm(offer)}
                      className="px-2.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-[10px] font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Edit / Republish</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      title="Edit Offer"
                      onClick={() => openEditForm(offer)}
                      className="p-2 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-300 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="Delete Offer"
                    onClick={() => setPendingDeleteOffer({ id: offer.id, title: offer.title })}
                    className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* In-App Delete Confirmation Modal */}
      {pendingDeleteOffer && (
        <div
          className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete special offer"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#0a1020] border border-rose-500/30 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-black text-white">Delete Special Offer?</h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Are you sure you want to delete{' '}
                  <span className="font-bold text-white">"{pendingDeleteOffer.title}"</span>? This removes the promo card from KING SHOP.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setPendingDeleteOffer(null)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void confirmDeleteOffer()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-black text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete Offer</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
