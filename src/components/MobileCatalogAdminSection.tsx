import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Smartphone,
  Search,
  ExternalLink,
  ShieldCheck,
  Upload,
  Eye,
  Info,
  Loader2,
  Sparkles,
  Check,
  Copy,
  Clipboard,
  Globe,
  AlertTriangle,
  ImageOff,
  CheckCircle2,
  RefreshCw,
  Trash2,
  Plus,
  Layers,
} from 'lucide-react';
import {
  PAKISTAN_MOBILE_MASTER_SEED,
  generateCatalogAuditReport,
  previewMasterMobileImport,
  executeMasterMobileImport,
  getPakistanModelCopyPayload,
  type PakistanMobileSeedRecord,
  type PakistanAvailabilityCategory,
} from '../../server/pakistanMobileSeed';
import { subscribeCatalogProducts, createCatalogProduct } from '../services/catalogService';
import { useAuth } from '../context/AuthContext';
import { CatalogProduct } from '../types/catalog';
import { uploadFileToCloudinary } from '../utils/cloudinaryUpload';
import { BrandShowcaseAdminSection } from './BrandShowcaseAdminSection';
import { BrandShowcaseEntry } from '../types/brandShowcase';
import { getStoredShowcaseEntries, saveStoredShowcaseEntries } from '../utils/brandShowcaseStorage';
import {
  AI_SCANNER_ALLOWED_MIMES,
  AI_SCANNER_MAX_FILE_BYTES,
  NOT_VERIFIED_LABEL,
  computeMultiModelVerificationFields,
  extractAiScanApiErrorMessage,
  parseMultiModelScanHttpResponse,
  resolveImageMimeFromFile,
  type ScannedCatalogModelRecord,
} from '../utils/aiProductScanner';
import type {
  ApproveDiscoveredModelResponse,
  LiveDiscoveryProviderStatus,
  MobileDiscoveryResult,
  MobileDiscoverySearchResponse,
  MobileSpecVerificationStatus,
  PermanentMasterCatalogResponse,
} from '../types/mobileDiscovery';

interface MobileCatalogAdminSectionProps {
  showToast: (msg: string) => void;
}

function seedToDiscoveryFallback(seed: PakistanMobileSeedRecord): MobileDiscoveryResult {
  const masterId = `ref-pk-${seed.brand.toLowerCase().replace(/[^a-z0-9]/g, '')}-${seed.model.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
  const hasPhoto = Boolean(seed.imageUrl) && seed.imageStatus === 'verified';
  return {
    tempId: masterId,
    catalogOrigin: 'local_seed_55',
    masterId,
    brand: seed.brand,
    model: seed.model,
    series: seed.series,
    modelNumber: seed.modelNumber,
    aliases: [],
    ramVariants: seed.ramVariants,
    storageVariants: seed.storageVariants,
    display: seed.display,
    processor: seed.processor,
    gpu: seed.gpu,
    rearCamera: seed.rearCamera,
    frontCamera: seed.frontCamera,
    battery: seed.battery,
    charging: seed.charging,
    os: seed.os,
    network: seed.network,
    dimensions: seed.dimensions,
    weight: seed.weight,
    colors: seed.colors,
    launchYear: seed.launchYear,
    pakistanAvailability: seed.pakistanAvailability,
    warranty: seed.warranty,
    ptaStatus: 'needs_verification',
    imageUrl: hasPhoto ? seed.imageUrl : '',
    galleryUrls: hasPhoto ? (seed.galleryUrls?.length ? seed.galleryUrls : [seed.imageUrl]) : [],
    imageSource: seed.imageSource,
    imageStatus: hasPhoto ? 'verified' : 'image_missing',
    imageAttribution: {
      status: hasPhoto ? 'verified' : 'image_missing',
      imageUrl: hasPhoto ? seed.imageUrl : '',
      galleryUrls: hasPhoto ? (seed.galleryUrls?.length ? seed.galleryUrls : [seed.imageUrl]) : [],
      sourcePageUrl: seed.sourceUrl,
      sourceDomain: hasPhoto ? 'commons.wikimedia.org' : '',
      licenseStatus: hasPhoto ? 'creative_commons' : 'none',
      licenseName: hasPhoto ? seed.imageSource : 'None',
      modelMatchStatus: hasPhoto ? 'exact_match' : 'unmatched',
      attributionText: hasPhoto
        ? seed.imageSource
        : 'Original Product Photo Not Available — Super Admin may upload an official verified photo.',
    },
    sourceUrl: seed.sourceUrl,
    sources: seed.sourceUrl
      ? [
          {
            title: `${seed.brand} ${seed.model} Specifications`,
            uri: seed.sourceUrl,
            domain: 'seed-catalog',
          },
        ]
      : [],
    webSearchQueries: [],
    dataProvider: 'KING SHOP Local Seed Catalog (55 Models)',
    retrievalDate: seed.verificationDate,
    verificationDate: seed.verificationDate,
    verificationStatus: 'verified',
    specsVerification: {
      display: 'verified',
      processor: 'verified',
      rearCamera: 'verified',
      frontCamera: 'verified',
      battery: 'verified',
      os: 'verified',
      network: 'verified',
    },
    duplicateStatus: {
      isInLocal55: true,
      isInPermanentMaster: false,
      isInKingShop: false,
      existingMasterId: masterId,
    },
  };
}

function getSpecStatusBadgeClass(status?: MobileSpecVerificationStatus) {
  if (status === 'verified') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  if (status === 'not_found') return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
}

function formatSpecStatusLabel(status?: MobileSpecVerificationStatus) {
  if (status === 'verified') return 'Verified';
  if (status === 'not_found') return 'Not Found';
  return 'Needs Verification';
}

export function MobileCatalogAdminSection({ showToast }: MobileCatalogAdminSectionProps) {
  const { user } = useAuth();
  const isSuperAdminAuthed = user?.email === 'waqaahmad1230@gmail.com' && user?.emailVerified === true;

  // Local Seed (55) + Permanent Master (king_shop_mobile_master) state
  const [masterCatalogModels, setMasterCatalogModels] = useState<MobileDiscoveryResult[]>(() =>
    PAKISTAN_MOBILE_MASTER_SEED.map(seedToDiscoveryFallback)
  );
  const [permanentMasterCount, setPermanentMasterCount] = useState(0);
  const [isLoadingMaster, setIsLoadingMaster] = useState(false);

  // Filters & Sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<PakistanAvailabilityCategory | 'all'>('all');
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name_asc' | 'name_desc' | 'brand'>('newest');

  // Live Gemini Search Grounding state
  const [isSearchingLive, setIsSearchingLive] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [liveResults, setLiveResults] = useState<MobileDiscoveryResult[]>([]);
  const [liveProviderStatus, setLiveProviderStatus] = useState<LiveDiscoveryProviderStatus | 'idle'>('idle');
  const [liveProviderMessage, setLiveProviderMessage] = useState<string>(
    'Ready for live global search beyond 55 local models using Gemini Google Search Grounding.'
  );
  const [liveGroundingModel, setLiveGroundingModel] = useState<string>('');
  const [liveWebQueries, setLiveWebQueries] = useState<string[]>([]);
  const [liveSearchPage, setLiveSearchPage] = useState(1);
  const [liveHasMore, setLiveHasMore] = useState(false);
  const [lastLiveQuery, setLastLiveQuery] = useState('');

  // Verification Preview & Approval Modal state
  const [reviewDraft, setReviewDraft] = useState<MobileDiscoveryResult | null>(null);
  const [aliasesInputText, setAliasesInputText] = useState('');
  const [ramInputText, setRamInputText] = useState('');
  const [storageInputText, setStorageInputText] = useState('');
  const [isApproving, setIsApproving] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');

  // Copy state
  const [copiedModelId, setCopiedModelId] = useState<string | null>(null);
  const [manualCopyText, setManualCopyText] = useState('');
  const [showManualCopyModal, setShowManualCopyModal] = useState(false);

  // Sub-navigation inside Mobile Master Catalog (Catalog + Multi-Model AI Scanner + Brand Showcases)
  const [activeCatalogTab, setActiveCatalogTab] = useState<'catalog' | 'multi_scan' | 'brand_showcases'>('catalog');

  // Relocated Brand Showcases state (using shared localStorage key)
  const [showcaseEntries, setShowcaseEntries] = useState<BrandShowcaseEntry[]>(() =>
    getStoredShowcaseEntries()
  );

  // Multi-Model AI Photo Scanner state
  const [scanNotes, setScanNotes] = useState('');
  const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);
  const [isMultiScanning, setIsMultiScanning] = useState(false);
  const [multiScanError, setMultiScanError] = useState<string | null>(null);
  const [multiScanStatusMessage, setMultiScanStatusMessage] = useState<string | null>(null);
  const [scannedReviewList, setScannedReviewList] = useState<ScannedCatalogModelRecord[]>([]);
  const [isSavingScanned, setIsSavingScanned] = useState(false);
  const [savedScannedModels, setSavedScannedModels] = useState<ScannedCatalogModelRecord[]>([]);
  const [isLoadingSavedScanned, setIsLoadingSavedScanned] = useState(false);

  // Live Catalog Products for Bulk Seed Import & duplicate visibility
  const [existingCatalog, setExistingCatalog] = useState<CatalogProduct[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [previewResult, setPreviewResult] = useState<ReturnType<typeof previewMasterMobileImport> | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeCatalogProducts(true, (list) => {
      setExistingCatalog(list);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    return () => {
      if (scanPreviewUrl) {
        try {
          URL.revokeObjectURL(scanPreviewUrl);
        } catch {
          // ignore
        }
      }
    };
  }, [scanPreviewUrl]);

  const loadMasterCatalog = useCallback(async () => {
    if (!user || !isSuperAdminAuthed) return;
    setIsLoadingMaster(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/shop/admin/mobile-master/catalog', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) return;
      const json = (await res.json()) as PermanentMasterCatalogResponse;
      if (json.ok && Array.isArray(json.models)) {
        setMasterCatalogModels(json.models);
        setPermanentMasterCount(json.permanentMasterCount);
      }
    } catch {
      // Keep local seed fallback silently if backend unavailable
    } finally {
      setIsLoadingMaster(false);
    }
  }, [user, isSuperAdminAuthed]);

  useEffect(() => {
    void loadMasterCatalog();
  }, [loadMasterCatalog]);

  const loadSavedScannedModels = useCallback(async () => {
    if (!user || !isSuperAdminAuthed) return;
    setIsLoadingSavedScanned(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/shop/admin/scanned-catalog-models', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) return;
      const json = await res.json().catch(() => ({}));
      if (json?.success && Array.isArray(json.models)) {
        setSavedScannedModels(json.models);
      }
    } catch {
      // ignore offline background load
    } finally {
      setIsLoadingSavedScanned(false);
    }
  }, [user, isSuperAdminAuthed]);

  useEffect(() => {
    void loadSavedScannedModels();
  }, [loadSavedScannedModels]);

  const handleSaveShowcaseEntries = (updated: BrandShowcaseEntry[]) => {
    setShowcaseEntries(updated);
    saveStoredShowcaseEntries(updated);
  };

  const handleMultiModelPhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!isSuperAdminAuthed || !user) {
      const msg = 'Verified Super Admin authentication required for Multi-Model AI Photo Scanner.';
      setMultiScanError(msg);
      showToast(msg);
      return;
    }

    const resolvedMime = resolveImageMimeFromFile(file);
    if (!(AI_SCANNER_ALLOWED_MIMES as readonly string[]).includes(resolvedMime)) {
      const msg = 'Unsupported image format. Please choose a JPG, PNG, or WebP photo.';
      setMultiScanError(msg);
      showToast(msg);
      return;
    }

    if (file.size <= 0) {
      const msg = 'Selected photo is empty or unreadable.';
      setMultiScanError(msg);
      showToast(msg);
      return;
    }

    setMultiScanError(null);
    setMultiScanStatusMessage(null);
    setIsMultiScanning(true);

    if (scanPreviewUrl) {
      try {
        URL.revokeObjectURL(scanPreviewUrl);
      } catch {
        // ignore
      }
    }
    try {
      setScanPreviewUrl(URL.createObjectURL(file));
    } catch {
      setScanPreviewUrl(null);
    }

    try {
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected photo.'));
        reader.readAsDataURL(file);
      });

      let base64Data = rawDataUrl.includes(',') ? rawDataUrl.split(',')[1] : rawDataUrl;
      let sendMime = resolvedMime;

      if (file.size > 3.2 * 1024 * 1024 || base64Data.length > 4.2 * 1024 * 1024) {
        try {
          const objectUrl = URL.createObjectURL(file);
          try {
            const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
              const img = new Image();
              img.onload = () => resolve(img);
              img.onerror = () => reject(new Error('Image decode failed'));
              img.src = objectUrl;
            });
            const maxDim = 1800;
            const scale = Math.min(1, maxDim / Math.max(imgEl.width || 1, imgEl.height || 1));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round((imgEl.width || 1) * scale));
            canvas.height = Math.max(1, Math.round((imgEl.height || 1) * scale));
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
              const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.86);
              const compressedB64 = compressedDataUrl.split(',')[1] || '';
              if (compressedB64 && compressedB64.length < base64Data.length) {
                base64Data = compressedB64;
                sendMime = 'image/jpeg';
              }
            }
          } finally {
            URL.revokeObjectURL(objectUrl);
          }
        } catch {
          // Keep original encoding if canvas resize is unavailable
        }
      }

      if (base64Data.length > AI_SCANNER_MAX_FILE_BYTES * 1.4) {
        throw new Error('Selected photo still exceeds 4MB limit after compression. Try a smaller photo.');
      }

      const token = await user.getIdToken();
      const requestBodyJson = JSON.stringify({
        imageBase64: base64Data,
        mimeType: sendMime,
        notes: scanNotes.trim(),
      });

      const executeRequest = async () => {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = controller ? setTimeout(() => controller.abort(), 58_000) : null;
        try {
          const response = await fetch('/api/shop/admin/ai-scan-multi-models', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: requestBodyJson,
            ...(controller ? { signal: controller.signal } : {}),
          });
          const contentType = response.headers.get('content-type');
          const rawText = await response.text();
          return parseMultiModelScanHttpResponse({
            status: response.status,
            contentType,
            rawText,
          });
        } finally {
          if (timeoutId) clearTimeout(timeoutId);
        }
      };

      let parsed = await executeRequest();
      if (parsed.ok === false && parsed.retryableWarmup) {
        for (let probe = 0; probe < 3; probe++) {
          await new Promise((resolve) => setTimeout(resolve, 1200));
          try {
            const h = await fetch('/_healthz', { method: 'GET', cache: 'no-store' });
            const ct = String(h.headers.get('content-type') || '').toLowerCase();
            if (h.ok && !ct.includes('text/html')) break;
          } catch {
            // continue waiting
          }
        }
        parsed = await executeRequest();
      }

      if (parsed.ok === false) {
        throw new Error(parsed.error);
      }

      setScannedReviewList(parsed.models);
      const statusMsg =
        parsed.message ||
        (parsed.models.length > 0
          ? `Extracted ${parsed.models.length} mobile record(s) with ${parsed.model || 'gemini-4-hydrogen'}. Review carefully before saving.`
          : 'No readable mobile models detected in this photo.');
      setMultiScanStatusMessage(statusMsg);
      showToast(statusMsg);
    } catch (err: any) {
      const safeErr = extractAiScanApiErrorMessage(
        err,
        0,
        'Multi-Model AI scan failed. Please check the photo or try again.'
      );
      setMultiScanError(safeErr);
      showToast(safeErr);
    } finally {
      setIsMultiScanning(false);
    }
  };

  const handleUpdateScannedField = (
    tempId: string,
    field: keyof ScannedCatalogModelRecord,
    value: any
  ) => {
    setScannedReviewList((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        const next = { ...item, [field]: value };
        if (field === 'ram') {
          next.ramVariants = value && value !== NOT_VERIFIED_LABEL ? [String(value)] : [NOT_VERIFIED_LABEL];
        }
        if (field === 'storage') {
          next.storageVariants =
            value && value !== NOT_VERIFIED_LABEL ? [String(value)] : [NOT_VERIFIED_LABEL];
        }
        next.fieldsNeedingVerification = computeMultiModelVerificationFields(next);
        return next;
      })
    );
  };

  const handleSplitScannedVariant = (source: ScannedCatalogModelRecord) => {
    const clone: ScannedCatalogModelRecord = {
      ...structuredClone(source),
      tempId: `${source.tempId}-v-${Date.now().toString(36)}`,
      ram: NOT_VERIFIED_LABEL,
      storage: NOT_VERIFIED_LABEL,
      variant: NOT_VERIFIED_LABEL,
      ramVariants: [NOT_VERIFIED_LABEL],
      storageVariants: [NOT_VERIFIED_LABEL],
    };
    clone.fieldsNeedingVerification = computeMultiModelVerificationFields(clone);
    setScannedReviewList((prev) => {
      const idx = prev.findIndex((r) => r.tempId === source.tempId);
      if (idx === -1) return [...prev, clone];
      const next = [...prev];
      next.splice(idx + 1, 0, clone);
      return next;
    });
    showToast(`Added editable variant row for ${source.brand} ${source.model}`);
  };

  const handleRemoveScannedDraft = (tempId: string) => {
    setScannedReviewList((prev) => prev.filter((item) => item.tempId !== tempId));
  };

  const handleSaveAllScannedModels = async () => {
    if (!isSuperAdminAuthed || !user || scannedReviewList.length === 0) return;
    setIsSavingScanned(true);
    setMultiScanError(null);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/shop/admin/save-scanned-catalog-models', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ models: scannedReviewList }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || `Failed saving reviewed models (HTTP ${res.status}).`);
      }
      const msg =
        json.message ||
        `Saved ${json.savedCount || 0} scanned catalog draft(s) (${json.skippedDuplicateCount || 0} skipped as existing drafts).`;
      setMultiScanStatusMessage(msg);
      showToast(msg);
      if ((json.savedCount || 0) > 0) {
        setScannedReviewList([]);
      }
      await loadSavedScannedModels();
    } catch (err: any) {
      const safeErr = err?.message || 'Failed to save reviewed models.';
      setMultiScanError(safeErr);
      showToast(safeErr);
    } finally {
      setIsSavingScanned(false);
    }
  };

  const handleDeleteSavedScannedDraft = async (savedId: string) => {
    if (!isSuperAdminAuthed || !user || !savedId) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/shop/admin/scanned-catalog-models/${encodeURIComponent(savedId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Delete failed');
      setSavedScannedModels((prev) => prev.filter((item) => item.savedId !== savedId && item.tempId !== savedId));
      showToast('Removed scanned review draft.');
    } catch {
      showToast('Could not delete scanned review draft.');
    }
  };

  const auditReport = useMemo(() => generateCatalogAuditReport(PAKISTAN_MOBILE_MASTER_SEED), []);
  const totalMasterModelsCount = masterCatalogModels.length;

  const availableBrands = useMemo(() => {
    const brands = new Set([
      ...masterCatalogModels.map((r) => r.brand),
      ...liveResults.map((r) => r.brand),
    ]);
    return Array.from(brands).sort();
  }, [masterCatalogModels, liveResults]);

  const handleTriggerLiveSearch = async (targetPage = 1) => {
    const cleanQuery = searchQuery.trim();
    if (cleanQuery.length < 2) {
      showToast('Enter at least 2 characters (brand, model, model #, or alias) to search.');
      return;
    }
    if (!isSuperAdminAuthed || !user) {
      showToast('Verified Super Admin authentication required for Live Global Mobile Search.');
      return;
    }

    const isPagination = targetPage > 1;
    if (isPagination) {
      setIsLoadingMore(true);
    } else {
      setIsSearchingLive(true);
      setLiveHasMore(false);
      setLiveSearchPage(1);
    }

    try {
      const token = await user.getIdToken();
      const excludeModels = isPagination
        ? liveResults.map((m) => `${m.brand} ${m.model}`.trim())
        : [];

      const res = await fetch('/api/shop/admin/mobile-discovery/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          query: cleanQuery,
          page: targetPage,
          excludeModels,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as Partial<MobileDiscoverySearchResponse> & {
        error?: { code?: string; message?: string };
      };

      const status = data.providerStatus || (res.ok ? 'ok' : 'provider_error');
      const message =
        data.providerMessage ||
        data.error?.message ||
        'Unable to query Live Gemini Search Grounding right now.';

      setLiveProviderStatus(status);
      setLiveProviderMessage(message);
      setLiveGroundingModel(data.groundingModel || '');
      setLiveWebQueries(Array.isArray(data.webSearchQueries) ? data.webSearchQueries : []);
      setLastLiveQuery(cleanQuery);

      const incoming = Array.isArray(data.liveDiscoveryResults) ? data.liveDiscoveryResults : [];
      if (isPagination) {
        setLiveResults((prev) => {
          const seen = new Set(prev.map((p) => p.masterId));
          const merged = [...prev];
          for (const item of incoming) {
            if (!seen.has(item.masterId)) {
              seen.add(item.masterId);
              merged.push(item);
            }
          }
          return merged;
        });
      } else {
        setLiveResults(incoming);
      }
      setLiveSearchPage(targetPage);
      setLiveHasMore(Boolean(data.hasMore) && incoming.length > 0);

      if (status === 'quota_exceeded') {
        showToast('Gemini Search Grounding quota reached — check AI Vault / quota.');
      } else if (status === 'api_not_configured') {
        showToast('No Gemini API key configured in Admin AI Vault.');
      } else if (incoming.length > 0) {
        showToast(`Discovered ${incoming.length} live mobile model(s) beyond Master Catalog!`);
      }
    } catch (err: any) {
      setLiveProviderStatus('provider_error');
      setLiveProviderMessage(err?.message || 'Network error contacting live search backend.');
      showToast('Live global search request failed.');
    } finally {
      setIsSearchingLive(false);
      setIsLoadingMore(false);
    }
  };

  const openVerificationModal = (record: MobileDiscoveryResult) => {
    setReviewDraft(structuredClone(record));
    setAliasesInputText((record.aliases || []).join(', '));
    setRamInputText((record.ramVariants || []).join(', '));
    setStorageInputText((record.storageVariants || []).join(', '));
    setUploadProgressText('');
  };

  const handleUploadOfficialPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !reviewDraft) return;
    if (!isSuperAdminAuthed) {
      showToast('Verified Super Admin authentication required.');
      return;
    }

    setIsUploadingPhoto(true);
    setUploadProgressText('Starting Cloudinary upload...');
    try {
      const secureUrl = await uploadFileToCloudinary(file, 'image', (_pct, statusText) => {
        setUploadProgressText(statusText);
      });
      setReviewDraft((prev) =>
        prev
          ? {
              ...prev,
              imageUrl: secureUrl,
              galleryUrls: [secureUrl],
              imageStatus: 'verified',
              imageSource: 'Super Admin Uploaded Official Asset',
              imageAttribution: {
                status: 'verified',
                imageUrl: secureUrl,
                galleryUrls: [secureUrl],
                sourcePageUrl: secureUrl,
                sourceDomain: 'res.cloudinary.com',
                licenseStatus: 'admin_uploaded',
                licenseName: 'Super Admin Uploaded Official Asset',
                modelMatchStatus: 'admin_verified',
                attributionText: 'Verified Super Admin Cloudinary upload',
              },
            }
          : null
      );
      showToast('Official photo uploaded to Cloudinary! Click Verify & Approve to save permanently.');
    } catch (err: any) {
      showToast(`Photo upload failed: ${err?.message || 'Upload error'}`);
    } finally {
      setIsUploadingPhoto(false);
      setUploadProgressText('');
    }
  };

  const handleApproveToMasterAndShop = async () => {
    if (!reviewDraft) return;
    if (!isSuperAdminAuthed || !user) {
      showToast('Verified Super Admin authentication required.');
      return;
    }

    const parsedAliases = aliasesInputText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedRam = ramInputText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedStorage = storageInputText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: MobileDiscoveryResult = {
      ...reviewDraft,
      aliases: parsedAliases,
      ramVariants: parsedRam.length > 0 ? parsedRam : ['Needs Verification'],
      storageVariants: parsedStorage.length > 0 ? parsedStorage : ['Needs Verification'],
    };

    setIsApproving(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/shop/admin/mobile-discovery/approve', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as Partial<ApproveDiscoveredModelResponse> & {
        error?: { message?: string };
      };

      if (!res.ok || !data.ok) {
        throw new Error(data.error?.message || 'Approval failed.');
      }

      // Remove newly approved item from ephemeral liveResults list & refresh master catalog
      setLiveResults((prev) =>
        prev.filter((item) => item.tempId !== reviewDraft.tempId && item.masterId !== data.masterId)
      );
      await loadMasterCatalog();
      setReviewDraft(null);

      const syncNote =
        data.shopSyncAction === 'created_draft'
          ? `New KING SHOP draft created (${data.shopProductId})`
          : `Already synced in KING SHOP (${data.shopProductId})`;
      showToast(
        `Approved ${payload.brand} ${payload.model}! Total Master Models: ${data.updatedTotalMasterCount}. ${syncNote}.`
      );
    } catch (err: any) {
      showToast(`Approval failed: ${err?.message || 'Unknown error'}`);
    } finally {
      setIsApproving(false);
    }
  };

  // Filtered display combining Live Web Discoveries (on top if present) + Permanent Master + Local 55
  const filteredModels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qTokens = q.split(/\s+/).filter(Boolean);

    const matchesLocalFilters = (record: MobileDiscoveryResult, isLiveItem: boolean) => {
      const matchesCategory =
        selectedCategory === 'all' || record.pakistanAvailability === selectedCategory;
      const matchesBrand =
        selectedBrand === 'all' || record.brand.toLowerCase() === selectedBrand.toLowerCase();
      if (!matchesCategory || !matchesBrand) return false;
      if (isLiveItem || !q) return true;

      const haystack = [
        record.brand,
        record.model,
        record.modelNumber,
        record.series,
        ...(record.aliases || []),
        record.processor,
      ]
        .join(' ')
        .toLowerCase();
      return qTokens.every((tok) => haystack.includes(tok));
    };

    const masterFiltered = masterCatalogModels.filter((r) => matchesLocalFilters(r, false));
    const liveFiltered = liveResults.filter((r) => matchesLocalFilters(r, true));

    const sortList = (list: MobileDiscoveryResult[]) => {
      return [...list].sort((a, b) => {
        switch (sortBy) {
          case 'newest':
            return b.launchYear - a.launchYear || a.model.localeCompare(b.model);
          case 'oldest':
            return a.launchYear - b.launchYear || a.model.localeCompare(b.model);
          case 'name_asc':
            return a.model.localeCompare(b.model);
          case 'name_desc':
            return b.model.localeCompare(a.model);
          case 'brand':
            return a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model);
          default:
            return 0;
        }
      });
    };

    return [...sortList(liveFiltered), ...sortList(masterFiltered)];
  }, [masterCatalogModels, liveResults, searchQuery, selectedCategory, selectedBrand, sortBy]);

  const handleCopyPayload = async (record: MobileDiscoveryResult) => {
    if (!isSuperAdminAuthed) {
      showToast('Verified Super Admin authentication required to copy master catalog data.');
      return;
    }
    const payloadText = getPakistanModelCopyPayload(record as any);
    try {
      await navigator.clipboard.writeText(payloadText);
      const copyKey = `${record.brand}-${record.modelNumber}-${record.masterId}`;
      setCopiedModelId(copyKey);
      setTimeout(() => setCopiedModelId(null), 2500);
      showToast(
        `Copied complete product details for ${record.brand} ${record.model}! Paste into KING Shop Add Product form.`
      );
    } catch {
      setManualCopyText(payloadText);
      setShowManualCopyModal(true);
    }
  };

  const handleOpenPreview = () => {
    if (!isSuperAdminAuthed) {
      showToast('Verified Super Admin authentication required for catalog import.');
      return;
    }
    const preview = previewMasterMobileImport(existingCatalog, PAKISTAN_MOBILE_MASTER_SEED);
    setPreviewResult(preview);
    setShowPreviewModal(true);
  };

  const handleExecuteImport = async () => {
    if (!isSuperAdminAuthed || !user) {
      showToast('Super Admin access required.');
      return;
    }
    setIsImporting(true);
    try {
      const { importedProducts } = executeMasterMobileImport(existingCatalog, PAKISTAN_MOBILE_MASTER_SEED);
      const newItems = importedProducts.slice(existingCatalog.length);
      let successfullySaved = 0;

      for (const item of newItems) {
        try {
          await createCatalogProduct({
            name: item.name,
            category: item.category,
            brand: item.brand,
            model: item.model,
            ram: item.ram,
            storage: item.storage,
            color: item.color,
            ptaStatus: item.ptaStatus,
            condition: item.condition,
            warranty: item.warranty,
            originalPrice: 0,
            stock: 0,
            imageUrls: item.imageUrls,
            videoUrls: item.videoUrls,
            description: item.description,
            isActive: false,
          });
          successfullySaved++;
        } catch (e) {
          console.warn('Failed to save imported seed product:', item.name, e);
        }
      }

      showToast(
        `Successfully imported ${successfullySaved} new reference models into KING Shop catalog! (Draft / Inactive)`
      );
      setShowPreviewModal(false);
    } catch (err: any) {
      showToast(`Import failed: ${err?.message || 'Unknown error'}`);
    } finally {
      setIsImporting(false);
    }
  };

  const getCategoryBadgeColor = (cat: PakistanAvailabilityCategory) => {
    switch (cat) {
      case 'official_launch':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
      case 'common_import':
        return 'bg-blue-500/15 text-blue-300 border-blue-500/30';
      case 'discontinued_older':
        return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
      case 'feature_phone':
        return 'bg-purple-500/15 text-purple-300 border-purple-500/30';
      default:
        return 'bg-slate-500/15 text-slate-300 border-slate-500/30';
    }
  };

  const formatCategoryName = (cat: PakistanAvailabilityCategory) => {
    switch (cat) {
      case 'official_launch':
        return 'Official Launch';
      case 'common_import':
        return 'Common Import';
      case 'discontinued_older':
        return 'Discontinued / Older';
      case 'feature_phone':
        return 'Feature Phone';
      default:
        return cat;
    }
  };

  const isProviderErrorState =
    liveProviderStatus === 'quota_exceeded' ||
    liveProviderStatus === 'api_not_configured' ||
    liveProviderStatus === 'provider_error' ||
    liveProviderStatus === 'timeout';

  return (
    <div className="space-y-5">
      {/* Section Header & Summary Banner */}
      <div className="p-5 rounded-2xl bg-[#080d1a] border border-blue-500/30 shadow-[0_0_24px_rgba(37,99,235,0.12)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="w-8 h-8 rounded-xl bg-blue-500/15 border border-blue-500/35 flex items-center justify-center text-blue-400">
              <Smartphone className="w-4 h-4" />
            </div>
            <h2 className="text-base font-black text-white">
              Pakistan Mobile Master Catalog ({totalMasterModelsCount} Total Models)
            </h2>
            {permanentMasterCount > 0 && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                55 Seed + {permanentMasterCount} Approved
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Live global smartphone &amp; feature phone discovery powered by Gemini Google Search Grounding + Wikimedia/OEM photo verification. Approve any new model to save permanently &amp; auto-sync an inactive draft into KING SHOP.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadMasterCatalog()}
            disabled={isLoadingMaster}
            className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingMaster ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
          <button
            type="button"
            onClick={handleOpenPreview}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs flex items-center gap-2 transition shadow-lg shadow-blue-600/20 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Bulk Import 55 Seed</span>
          </button>
        </div>
      </div>

      {/* Internal Super Admin Mobile Master Catalog Sub-Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto bg-[#080d1a] p-1.5 rounded-xl border border-slate-800 scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveCatalogTab('catalog')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
            activeCatalogTab === 'catalog'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Catalog &amp; Live Discovery ({totalMasterModelsCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveCatalogTab('multi_scan')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
            activeCatalogTab === 'multi_scan'
              ? 'bg-amber-500 text-slate-950 shadow-sm font-black'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>AI Multi-Model Scanner</span>
          {scannedReviewList.length > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-black/30 text-[10px] font-mono">
              {scannedReviewList.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveCatalogTab('brand_showcases')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer ${
            activeCatalogTab === 'brand_showcases'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Brand Showcases &amp; Carousel ({showcaseEntries.length})</span>
        </button>
      </div>

      {activeCatalogTab === 'brand_showcases' && (
        <BrandShowcaseAdminSection
          entries={showcaseEntries}
          catalogProducts={existingCatalog}
          masterModels={masterCatalogModels}
          onSaveEntries={handleSaveShowcaseEntries}
          isSuperAdminAuthed={isSuperAdminAuthed}
          onNotify={showToast}
        />
      )}

      {activeCatalogTab === 'multi_scan' && (
        <div className="space-y-5">
          {/* Multi-Model AI Scanner Upload & Controls */}
          <div className="p-5 rounded-2xl bg-[#080d1a] border border-amber-500/30 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>Super Admin Multi-Model Catalog Photo Scanner</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                  Scan a single photo of multiple phones, retail boxes, or distributor sheets using Gemini (gemini-4-hydrogen). Separate RAM/storage variants are split automatically, unprinted specs default to &quot;Not Verified&quot;, and prices/stock are never invented.
                </p>
              </div>

              <label className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs flex items-center gap-2 transition shadow-lg cursor-pointer shrink-0">
                {isMultiScanning ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Scanning Photo...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    <span>Upload Photo from Gallery</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  disabled={isMultiScanning || isSavingScanned}
                  onChange={(e) => void handleMultiModelPhotoSelected(e)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
              <div className="md:col-span-2">
                <label className="text-[11px] font-bold text-slate-400 block mb-1">
                  Optional Scan Context (e.g., &quot;retail boxes&quot;, &quot;distributor sheet&quot;)
                </label>
                <input
                  type="text"
                  value={scanNotes}
                  onChange={(e) => setScanNotes(e.target.value)}
                  maxLength={180}
                  placeholder="Optional hint for better variant grouping..."
                  className="w-full px-3 py-2 rounded-xl bg-[#040711] border border-slate-800 text-white text-xs"
                />
              </div>
              {scanPreviewUrl && (
                <div className="aspect-[16/9] rounded-xl overflow-hidden bg-black border border-slate-800 max-h-24 ml-auto w-full">
                  <img
                    src={scanPreviewUrl}
                    alt="Scanned catalog preview"
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
            </div>

            {multiScanError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{multiScanError}</span>
              </div>
            )}

            {multiScanStatusMessage && !multiScanError && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{multiScanStatusMessage}</span>
              </div>
            )}
          </div>

          {/* Pending Review Cards */}
          {scannedReviewList.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#080d1a] p-4 rounded-2xl border border-slate-800">
                <div>
                  <h4 className="text-xs font-black text-white uppercase tracking-wider">
                    Review Detected Models &amp; Variants ({scannedReviewList.length})
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Edit any field, remove false entries, split extra RAM/storage variants, then save all reviewed records. Price &amp; stock stay unset until live publishing.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isSavingScanned}
                  onClick={() => void handleSaveAllScannedModels()}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs flex items-center gap-1.5 transition shadow-lg disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {isSavingScanned ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving Review Queue...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Save All Reviewed Models ({scannedReviewList.length})</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {scannedReviewList.map((rec, idx) => (
                  <div
                    key={rec.tempId}
                    className={`p-4 rounded-2xl border space-y-3 ${
                      rec.duplicateStatus?.isDuplicate
                        ? 'bg-amber-950/15 border-amber-500/40'
                        : 'bg-[#070b16] border-slate-800'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 text-[10px] font-mono">
                          #{idx + 1}
                        </span>
                        {rec.duplicateStatus?.isInLocal55 && (
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                            In 55 Seed
                          </span>
                        )}
                        {rec.duplicateStatus?.isInPermanentMaster && (
                          <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[10px] font-bold">
                            In Permanent Master
                          </span>
                        )}
                        {rec.duplicateStatus?.isInKingShop && (
                          <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-bold">
                            In KING SHOP
                          </span>
                        )}
                        {rec.duplicateStatus?.isInPreviouslyScanned && (
                          <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold">
                            Previously Scanned
                          </span>
                        )}
                        {!rec.duplicateStatus?.isDuplicate && (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                            New Detection
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSplitScannedVariant(rec)}
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Split Variant</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveScannedDraft(rec.tempId)}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                          aria-label="Remove scanned entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      {(
                        [
                          ['brand', 'Brand'],
                          ['model', 'Model'],
                          ['modelNumber', 'Model #'],
                          ['ram', 'RAM'],
                          ['storage', 'Storage'],
                          ['color', 'Color'],
                          ['display', 'Display'],
                          ['camera', 'Camera'],
                          ['battery', 'Battery'],
                          ['processor', 'Processor'],
                          ['os', 'OS'],
                          ['warranty', 'Warranty'],
                        ] as const
                      ).map(([fieldKey, label]) => {
                        const val = String(rec[fieldKey] || '');
                        const isUnverified = val === NOT_VERIFIED_LABEL;
                        return (
                          <div key={fieldKey}>
                            <label className="text-[10px] font-bold text-slate-400 flex items-center justify-between mb-0.5">
                              <span>{label}</span>
                              {isUnverified && (
                                <span className="text-[9px] text-amber-400 font-normal">
                                  Not Verified
                                </span>
                              )}
                            </label>
                            <input
                              type="text"
                              value={val}
                              onChange={(e) =>
                                handleUpdateScannedField(rec.tempId, fieldKey, e.target.value)
                              }
                              className={`w-full px-2 py-1.5 rounded-lg bg-[#040711] border text-xs ${
                                isUnverified
                                  ? 'border-amber-500/40 text-amber-200'
                                  : 'border-slate-800 text-white'
                              }`}
                            />
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-0.5">
                          PTA Status
                        </label>
                        <select
                          value={rec.ptaStatus}
                          onChange={(e) =>
                            handleUpdateScannedField(rec.tempId, 'ptaStatus', e.target.value)
                          }
                          className="w-full px-2 py-1.5 rounded-lg bg-[#040711] border border-slate-800 text-white text-xs"
                        >
                          <option value="needs_verification">Needs Verification</option>
                          <option value="official_pta_approved">Official PTA Approved</option>
                          <option value="non_pta">Non-PTA</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-400 block mb-0.5">
                          Condition
                        </label>
                        <select
                          value={rec.condition}
                          onChange={(e) =>
                            handleUpdateScannedField(rec.tempId, 'condition', e.target.value)
                          }
                          className="w-full px-2 py-1.5 rounded-lg bg-[#040711] border border-slate-800 text-white text-xs"
                        >
                          <option value="needs_verification">Needs Verification</option>
                          <option value="new">New (Sealed)</option>
                          <option value="used">Used (Pre-Owned)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Saved Scanned Catalog Drafts */}
          <div className="p-4 rounded-2xl bg-[#080d1a] border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black text-white uppercase tracking-wider">
                Saved Scanned Catalog Drafts ({savedScannedModels.length})
              </h4>
              <button
                type="button"
                disabled={isLoadingSavedScanned}
                onClick={() => void loadSavedScannedModels()}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${isLoadingSavedScanned ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {savedScannedModels.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No saved multi-model scan drafts yet. Upload a catalog/box photo above to scan models.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {savedScannedModels.map((item) => (
                  <div
                    key={item.savedId || item.tempId}
                    className="p-3 rounded-xl bg-[#040711] border border-slate-800 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-black text-white">
                          {item.brand} {item.model}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-blue-300">
                          {item.ram} / {item.storage}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        Model #: {item.modelNumber} • Color: {item.color}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Needs Verification: {item.fieldsNeedingVerification?.join(', ') || 'Price, Stock'}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        void handleDeleteSavedScannedDraft(item.savedId || item.tempId)
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                      aria-label="Delete saved draft"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeCatalogTab === 'catalog' && (
        <>

      {/* Category Breakdown Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400">Official Launch</div>
          <div className="text-xl font-black text-emerald-400 font-mono tabular-nums">
            {auditReport.byCategory.official_launch}
          </div>
          <div className="text-[10px] text-slate-500">Seed baseline</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400">Common Imports</div>
          <div className="text-xl font-black text-blue-400 font-mono tabular-nums">
            {auditReport.byCategory.common_import}
          </div>
          <div className="text-[10px] text-slate-500">Seed baseline</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400">Discontinued / Older</div>
          <div className="text-xl font-black text-amber-400 font-mono tabular-nums">
            {auditReport.byCategory.discontinued_older}
          </div>
          <div className="text-[10px] text-slate-500">Classic &amp; legacy models</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400">Feature Phones</div>
          <div className="text-xl font-black text-purple-400 font-mono tabular-nums">
            {auditReport.byCategory.feature_phone}
          </div>
          <div className="text-[10px] text-slate-500">Keypad &amp; flip phones</div>
        </div>
      </div>

      {/* Original Photo Completion & Master Status */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-3 rounded-2xl bg-[#060a14] border border-blue-500/20 space-y-1">
          <div className="text-[10px] uppercase font-bold text-slate-400">Master Catalog</div>
          <div className="text-lg font-black text-white font-mono tabular-nums">
            {totalMasterModelsCount}
          </div>
          <div className="text-[10px] text-slate-500">55 Seed + {permanentMasterCount} Approved</div>
        </div>

        <div className="p-3 rounded-2xl bg-[#060a14] border border-emerald-500/30 space-y-1">
          <div className="text-[10px] uppercase font-bold text-slate-400">Seed Verified Photos</div>
          <div className="text-lg font-black text-emerald-400 font-mono tabular-nums">
            {auditReport.originalPhotosVerifiedCount}
          </div>
          <div className="text-[10px] text-emerald-400/80">Original Photos</div>
        </div>

        <div className="p-3 rounded-2xl bg-[#060a14] border border-amber-500/30 space-y-1">
          <div className="text-[10px] uppercase font-bold text-slate-400">Missing Photos</div>
          <div className="text-lg font-black text-amber-400 font-mono tabular-nums">
            {auditReport.missingPhotosCount}
          </div>
          <div className="text-[10px] text-amber-400/80">No Fake Fallbacks</div>
        </div>

        <div className="p-3 rounded-2xl bg-[#060a14] border border-purple-500/30 space-y-1">
          <div className="text-[10px] uppercase font-bold text-slate-400">Live Web Found</div>
          <div className="text-lg font-black text-purple-400 font-mono tabular-nums">
            {liveResults.length}
          </div>
          <div className="text-[10px] text-purple-300/80">Pending Review</div>
        </div>

        <div className="p-3 rounded-2xl bg-[#060a14] border border-slate-800 space-y-1 col-span-2 sm:col-span-1">
          <div className="text-[10px] uppercase font-bold text-slate-400">Fake / AI Photos</div>
          <div className="text-lg font-black text-emerald-400 font-mono tabular-nums">0</div>
          <div className="text-[10px] text-slate-500">Strictly Blocked</div>
        </div>
      </div>

      {/* Live Global Search & Provider Status Banner */}
      <div
        className={`p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs ${
          isProviderErrorState
            ? 'bg-rose-950/30 border-rose-500/40'
            : liveResults.length > 0
            ? 'bg-purple-950/20 border-purple-500/40'
            : 'bg-[#070b16] border-slate-800'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
              isProviderErrorState
                ? 'bg-rose-500/15 border border-rose-500/30 text-rose-400'
                : 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'
            }`}
          >
            {isProviderErrorState ? <AlertTriangle className="w-4 h-4" /> : <Globe className="w-4 h-4" />}
          </div>
          <div>
            <div className="font-bold text-white flex items-center gap-2 flex-wrap">
              <span>Live Global Mobile Discovery (Gemini Search Grounding)</span>
              {liveResults.length > 0 && (
                <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  {liveResults.length} Live Discovery Result(s)
                </span>
              )}
              {liveGroundingModel && (
                <span className="text-[10px] px-2 py-0.5 rounded-md font-mono bg-slate-800 text-slate-300 border border-slate-700">
                  {liveGroundingModel}
                </span>
              )}
            </div>
            <p className={`text-[11px] mt-0.5 ${isProviderErrorState ? 'text-rose-200' : 'text-slate-400'}`}>
              {liveProviderMessage}
            </p>
            {liveWebQueries.length > 0 && (
              <p className="text-[10px] text-slate-500 mt-1 font-mono truncate max-w-2xl">
                Search Queries: {liveWebQueries.join(' • ')}
              </p>
            )}
          </div>
        </div>
        <div className="text-[11px] font-mono text-slate-400 shrink-0">
          Status:{' '}
          <span
            className={`font-bold uppercase ${
              isProviderErrorState
                ? 'text-rose-400'
                : liveProviderStatus === 'ok'
                ? 'text-emerald-400'
                : 'text-amber-300'
            }`}
          >
            {liveProviderStatus}
          </span>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="p-4 rounded-2xl bg-[#070b16] border border-slate-800 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleTriggerLiveSearch(1);
          }}
          className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between"
        >
          <div className="relative flex-1 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any global model, Pakistani brand (Dcode, Sparx, Vgotel), model # or alias..."
                className="w-full bg-[#040711] border border-slate-700/80 focus:border-blue-500 text-white text-xs rounded-xl pl-10 pr-3 py-2.5 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isSearchingLive || searchQuery.trim().length < 2}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-black text-xs flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isSearchingLive ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Searching Web...</span>
                </>
              ) : (
                <>
                  <Globe className="w-3.5 h-3.5" />
                  <span>Search Live Web</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="bg-[#040711] border border-slate-700/80 text-white text-xs rounded-xl px-3 py-2.5 focus:outline-none"
            >
              <option value="all">All Brands ({availableBrands.length})</option>
              {availableBrands.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-[#040711] border border-slate-700/80 text-white text-xs rounded-xl px-3 py-2.5 focus:outline-none"
            >
              <option value="newest">Year: Newest</option>
              <option value="oldest">Year: Oldest</option>
              <option value="name_asc">Name: A to Z</option>
              <option value="name_desc">Name: Z to A</option>
              <option value="brand">Brand: A to Z</option>
            </select>
          </div>
        </form>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {(['all', 'official_launch', 'common_import', 'discontinued_older', 'feature_phone'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-[#040711] text-slate-400 border border-slate-800 hover:text-white'
                }`}
              >
                {cat === 'all' ? 'All Categories' : formatCategoryName(cat)}
              </button>
            )
          )}
        </div>
      </div>

      {/* Model Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredModels.map((model, idx) => {
          const isLive = model.catalogOrigin === 'live_web_discovery';
          const isPermanent = model.catalogOrigin === 'permanent_master';
          const copyKey = `${model.brand}-${model.modelNumber}-${model.masterId}`;
          return (
            <div
              key={`${model.tempId}-${idx}`}
              className={`bg-[#070b16] border rounded-2xl p-4 flex flex-col justify-between space-y-3 transition group shadow-lg ${
                isLive
                  ? 'border-purple-500/40 hover:border-purple-400'
                  : isPermanent
                  ? 'border-emerald-500/35 hover:border-emerald-400'
                  : 'border-slate-800/90 hover:border-blue-500/40'
              }`}
            >
              <div className="space-y-3">
                {/* Image Preview OR Explicit Non-<img> Missing Photo Placeholder */}
                <div className="relative aspect-[16/9] w-full rounded-xl overflow-hidden bg-[#040711] border border-slate-800">
                  {model.imageStatus === 'verified' && model.imageUrl ? (
                    <img
                      src={model.imageUrl}
                      alt={`${model.brand} ${model.model}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-center p-3 bg-gradient-to-br from-slate-900 to-[#040711]">
                      <ImageOff className="w-7 h-7 text-amber-400/80" />
                      <span className="text-[11px] font-bold text-amber-300">
                        Original Photo Not Available
                      </span>
                      <span className="text-[10px] text-slate-500">
                        No fake/stock images shown • Click Verify to upload
                      </span>
                    </div>
                  )}

                  <div className="absolute top-2 left-2 flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-950 bg-amber-400 px-2 py-0.5 rounded-md shadow">
                      {model.brand}
                    </span>
                    {isLive ? (
                      <span className="text-[9px] font-black bg-purple-600 text-white px-2 py-0.5 rounded-md shadow">
                        Live Web Discovery
                      </span>
                    ) : isPermanent ? (
                      <span className="text-[9px] font-black bg-emerald-600 text-white px-2 py-0.5 rounded-md shadow">
                        Permanent Master
                      </span>
                    ) : (
                      <span className="text-[9px] font-black bg-blue-600/90 text-white px-2 py-0.5 rounded-md shadow">
                        Local Master (55)
                      </span>
                    )}
                    {model.duplicateStatus?.isInKingShop && (
                      <span className="text-[9px] font-black bg-emerald-400 text-slate-950 px-2 py-0.5 rounded-md shadow">
                        In KING SHOP
                      </span>
                    )}
                  </div>

                  <div className="absolute top-2 right-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shadow backdrop-blur-md ${getCategoryBadgeColor(
                        model.pakistanAvailability
                      )}`}
                    >
                      {formatCategoryName(model.pakistanAvailability)}
                    </span>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-black text-white group-hover:text-blue-300 transition truncate">
                    {model.model}
                  </h3>
                  <p className="text-[11px] font-mono text-slate-400 flex items-center justify-between gap-2">
                    <span className="truncate">Model #: {model.modelNumber}</span>
                    <span className="text-slate-500 shrink-0">{model.launchYear}</span>
                  </p>
                  {model.aliases && model.aliases.length > 0 && (
                    <p className="text-[10px] text-purple-300/90 mt-0.5 truncate">
                      Aliases: {model.aliases.join(', ')}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300 bg-[#040711] p-2.5 rounded-xl border border-slate-800/80">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Display:</span>
                    <span className="font-semibold truncate block">{model.display.size}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Processor:</span>
                    <span className="font-semibold truncate block">{model.processor}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Camera:</span>
                    <span className="font-semibold truncate block">{model.rearCamera}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Battery:</span>
                    <span className="font-semibold truncate block">{model.battery}</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1">
                  {model.ramVariants.map((r) => (
                    <span
                      key={r}
                      className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-300 font-mono"
                    >
                      {r} RAM
                    </span>
                  ))}
                  {model.storageVariants.map((s) => (
                    <span
                      key={s}
                      className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-300 font-mono"
                    >
                      {s}
                    </span>
                  ))}
                </div>

                <div className="text-[10px] text-slate-400 flex items-center justify-between gap-2 bg-slate-900/50 px-2.5 py-1.5 rounded-lg border border-slate-800">
                  <span className="truncate">{model.dataProvider}</span>
                  <span
                    className={`font-bold shrink-0 ${
                      model.imageStatus === 'verified' ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {model.imageStatus === 'verified' ? '✓ Photo Verified' : 'Image Missing'}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => openVerificationModal(model)}
                  className={`px-3 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition cursor-pointer ${
                    isLive
                      ? 'bg-purple-600 hover:bg-purple-500 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  {isLive ? <ShieldCheck className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-blue-400" />}
                  <span>{isLive ? 'Verify & Approve' : 'Specs / Sync'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyPayload(model)}
                  className={`px-3.5 py-2 rounded-xl text-slate-950 font-black text-xs flex items-center gap-1.5 transition shadow-md cursor-pointer whitespace-nowrap ${
                    copiedModelId === copyKey
                      ? 'bg-emerald-400 shadow-emerald-500/20 text-slate-950'
                      : 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 shadow-amber-500/20'
                  }`}
                >
                  {copiedModelId === copyKey ? (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Copy Details</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination Load More for Live Search Results */}
      {liveHasMore && lastLiveQuery && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            disabled={isLoadingMore}
            onClick={() => void handleTriggerLiveSearch(liveSearchPage + 1)}
            className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-black text-xs flex items-center gap-2 transition cursor-pointer disabled:opacity-50 shadow-lg"
          >
            {isLoadingMore ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading Additional Web Results...</span>
              </>
            ) : (
              <>
                <Globe className="w-4 h-4" />
                <span>Load More Web Results (Page {liveSearchPage + 1})</span>
              </>
            )}
          </button>
        </div>
      )}

      {filteredModels.length === 0 && (
        <div className="p-10 text-center bg-[#070b16] rounded-2xl border border-slate-800 space-y-3">
          <Info className="w-8 h-8 text-slate-500 mx-auto" />
          <h4 className="text-sm font-bold text-white">No local Master Catalog matches for this filter</h4>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Click &quot;Search Live Web&quot; above to search billions of global mobile models beyond the local Master Catalog.
          </p>
          {searchQuery.trim().length >= 2 && (
            <button
              type="button"
              disabled={isSearchingLive}
              onClick={() => void handleTriggerLiveSearch(1)}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Search Live Web for &quot;{searchQuery.trim()}&quot;</span>
            </button>
          )}
        </div>
      )}
        </>
      )}

      {/* VERIFICATION PREVIEW & APPROVAL MODAL */}
      {reviewDraft && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md p-4 flex items-center justify-center overflow-y-auto">
          <div className="bg-[#080d1a] border border-purple-500/40 rounded-3xl p-6 max-w-2xl w-full space-y-4 shadow-2xl my-8 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between pb-3 border-b border-slate-800 gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-black uppercase text-blue-400">
                    {reviewDraft.brand} • {reviewDraft.series}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {reviewDraft.catalogOrigin === 'live_web_discovery'
                      ? 'Live Web Discovery'
                      : reviewDraft.catalogOrigin === 'permanent_master'
                      ? 'Permanent Master'
                      : 'Local Seed (55)'}
                  </span>
                </div>
                <h3 className="text-lg font-black text-white mt-0.5">{reviewDraft.model}</h3>
              </div>
              <button
                type="button"
                disabled={isApproving}
                onClick={() => setReviewDraft(null)}
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Duplicate & Sync Status Banner */}
              <div className="p-3 rounded-xl bg-[#040711] border border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-200 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Duplicate &amp; KING SHOP Sync Check</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Local 55: {reviewDraft.duplicateStatus?.isInLocal55 ? 'Present' : 'New'} • Permanent Master:{' '}
                    {reviewDraft.duplicateStatus?.isInPermanentMaster ? 'Saved' : 'New'} • KING SHOP:{' '}
                    {reviewDraft.duplicateStatus?.isInKingShop
                      ? `Synced (${reviewDraft.duplicateStatus.existingShopProductName || reviewDraft.duplicateStatus.existingShopProductId})`
                      : 'Will Create 1 Inactive Draft (Price: 0, Stock: 0)'}
                  </div>
                </div>
              </div>

              {/* Photo Verification & Super Admin Upload */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#040711] border border-slate-800">
                  {reviewDraft.imageStatus === 'verified' && reviewDraft.imageUrl ? (
                    <img
                      src={reviewDraft.imageUrl}
                      alt={`${reviewDraft.brand} ${reviewDraft.model}`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 p-3 text-center">
                      <ImageOff className="w-7 h-7 text-amber-400" />
                      <span className="text-[11px] font-bold text-amber-300">Original Photo Not Available</span>
                      <span className="text-[10px] text-slate-500">
                        Upload official OEM / box photo below if available.
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-[#040711] border border-slate-800 space-y-2 flex flex-col justify-between">
                  <div className="space-y-1 text-[11px]">
                    <div className="font-bold text-slate-200">Photo License &amp; Attribution</div>
                    <div className="text-slate-400">
                      License: <span className="text-white">{reviewDraft.imageAttribution.licenseName}</span>
                    </div>
                    <div className="text-slate-400">
                      Match: <span className="text-white">{reviewDraft.imageAttribution.modelMatchStatus}</span>
                    </div>
                    <div className="text-slate-400 truncate">
                      Domain: <span className="text-white">{reviewDraft.imageAttribution.sourceDomain || 'None'}</span>
                    </div>
                    {reviewDraft.imageAttribution.sourcePageUrl && (
                      <a
                        href={reviewDraft.imageAttribution.sourcePageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-400 hover:text-blue-300 inline-flex items-center gap-1 font-bold"
                      >
                        <span>View Image Source Page</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <label className="w-full px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer transition">
                    {isUploadingPhoto ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{uploadProgressText || 'Uploading...'}</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5 text-amber-400" />
                        <span>Upload Official Photo (Cloudinary)</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isUploadingPhoto || isApproving}
                      onChange={handleUploadOfficialPhoto}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Editable Core Identifiers & Variants */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-[#040711] border border-slate-800">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Brand</label>
                  <input
                    type="text"
                    value={reviewDraft.brand}
                    onChange={(e) => setReviewDraft({ ...reviewDraft, brand: e.target.value })}
                    className="w-full bg-[#080d1a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Exact Model Name</label>
                  <input
                    type="text"
                    value={reviewDraft.model}
                    onChange={(e) => setReviewDraft({ ...reviewDraft, model: e.target.value })}
                    className="w-full bg-[#080d1a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Model Number</label>
                  <input
                    type="text"
                    value={reviewDraft.modelNumber}
                    onChange={(e) => setReviewDraft({ ...reviewDraft, modelNumber: e.target.value })}
                    className="w-full bg-[#080d1a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Aliases (comma separated)</label>
                  <input
                    type="text"
                    value={aliasesInputText}
                    onChange={(e) => setAliasesInputText(e.target.value)}
                    placeholder="e.g. S25 Ultra, SM-S938"
                    className="w-full bg-[#080d1a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">RAM Variants (comma separated)</label>
                  <input
                    type="text"
                    value={ramInputText}
                    onChange={(e) => setRamInputText(e.target.value)}
                    className="w-full bg-[#080d1a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Storage Variants (comma separated)</label>
                  <input
                    type="text"
                    value={storageInputText}
                    onChange={(e) => setStorageInputText(e.target.value)}
                    className="w-full bg-[#080d1a] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                  />
                </div>
              </div>

              {/* Specifications with Field Verification Badges */}
              <div className="p-3 rounded-xl bg-[#040711] border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-300 uppercase text-[10px] tracking-wider">
                    Verified Hardware Specifications
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {reviewDraft.dataProvider} • Retrieved {reviewDraft.retrievalDate.slice(0, 10)}
                  </span>
                </div>

                {[
                  {
                    key: 'display',
                    label: 'Display',
                    value: `${reviewDraft.display.size} (${reviewDraft.display.type}) — ${reviewDraft.display.resolution}`,
                  },
                  { key: 'processor', label: 'Processor', value: `${reviewDraft.processor} (GPU: ${reviewDraft.gpu})` },
                  { key: 'rearCamera', label: 'Rear Camera', value: reviewDraft.rearCamera },
                  { key: 'frontCamera', label: 'Front Camera', value: reviewDraft.frontCamera },
                  { key: 'battery', label: 'Battery & Charging', value: `${reviewDraft.battery} (${reviewDraft.charging})` },
                  { key: 'os', label: 'Operating System', value: reviewDraft.os },
                  { key: 'network', label: 'Network', value: reviewDraft.network },
                ].map((spec) => {
                  const status = reviewDraft.specsVerification?.[spec.key];
                  return (
                    <div
                      key={spec.key}
                      className="flex items-center justify-between gap-2 py-1 border-b border-slate-800/60 last:border-b-0"
                    >
                      <div className="text-slate-300 min-w-0">
                        <strong className="text-slate-400">{spec.label}:</strong>{' '}
                        <span className="break-words">{spec.value}</span>
                      </div>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${getSpecStatusBadgeClass(
                          status
                        )}`}
                      >
                        {formatSpecStatusLabel(status)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Grounded Source Links */}
              {reviewDraft.sources && reviewDraft.sources.length > 0 && (
                <div className="p-3 rounded-xl bg-[#040711] border border-slate-800 space-y-1.5">
                  <div className="font-bold text-slate-300 text-[10px] uppercase tracking-wider">
                    Grounded Web Sources ({reviewDraft.sources.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {reviewDraft.sources.map((src, idx) => (
                      <a
                        key={`${src.uri}-${idx}`}
                        href={src.uri}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-blue-400 hover:text-blue-300 inline-flex items-center gap-1 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800"
                      >
                        <span className="truncate max-w-[200px]">{src.title || src.domain || 'Source'}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Approval Safeguard Note */}
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200">
                Approving saves this verified model permanently to the Master Catalog and creates at most ONE unpublished KING SHOP draft (originalPrice: 0, stock: 0, PTA: Needs Verification).
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => void handleCopyPayload(reviewDraft)}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy JSON Payload</span>
                </button>

                <button
                  type="button"
                  disabled={isApproving || isUploadingPhoto}
                  onClick={() => void handleApproveToMasterAndShop()}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs flex items-center gap-1.5 transition shadow-lg shadow-emerald-500/20 disabled:opacity-50 cursor-pointer"
                >
                  {isApproving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving &amp; Syncing...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4 stroke-[2.5]" />
                      <span>Verify &amp; Approve + Sync Draft</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MANUAL COPY FALLBACK MODAL */}
      {showManualCopyModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md p-4 flex items-center justify-center overflow-y-auto">
          <div className="bg-[#080d1a] border border-amber-500/40 rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Clipboard className="w-4 h-4 text-amber-400" />
                Manual Copy Payload (Clipboard Unavailable)
              </h3>
              <button
                type="button"
                onClick={() => setShowManualCopyModal(false)}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Copy the structured payload below and paste it into the KING Shop Add Product form:
            </p>
            <textarea
              readOnly
              value={manualCopyText}
              rows={8}
              className="w-full bg-[#040711] border border-slate-700 text-amber-300 font-mono text-[11px] rounded-xl p-3 focus:outline-none select-all"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(manualCopyText).catch(() => {});
                  showToast('Copied to clipboard successfully!');
                  setShowManualCopyModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
              >
                Copy to Clipboard &amp; Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PREVIEW & BULK SEED IMPORT MODAL */}
      {showPreviewModal && previewResult && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md p-4 flex items-center justify-center overflow-y-auto">
          <div className="bg-[#080d1a] border border-amber-500/40 rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                Seed Catalog Bulk Import Preview
              </h3>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                disabled={isImporting}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-3 rounded-xl bg-[#040711] border border-slate-800">
                  <div className="text-slate-400 text-[10px]">Total Seed</div>
                  <div className="text-lg font-black text-white">{previewResult.totalDiscovered}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#040711] border border-slate-800">
                  <div className="text-slate-400 text-[10px]">New to Import</div>
                  <div className="text-lg font-black text-emerald-400">{previewResult.newRecordsToAdd}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#040711] border border-slate-800">
                  <div className="text-slate-400 text-[10px]">Duplicates Skipped</div>
                  <div className="text-lg font-black text-amber-400">{previewResult.duplicatesDetected}</div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 space-y-1">
                <span className="font-bold block">Reference Data Safeguards Active:</span>
                <p className="text-[10px] text-amber-200/80 leading-relaxed">
                  Imported models are created as inactive drafts with zero price and zero stock. They will not appear as purchasable customer products until Super Admin reviews and publishes them.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(false)}
                  disabled={isImporting}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isImporting || previewResult.newRecordsToAdd === 0}
                  onClick={() => void handleExecuteImport()}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer shadow-md shadow-amber-500/20"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Importing...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>Approve &amp; Import {previewResult.newRecordsToAdd} Models</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
