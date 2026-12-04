import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Coins,
  Save,
  RefreshCw,
  Ticket,
  Activity,
  Gamepad2,
  Target,
  ShieldCheck,
  Loader2,
  ShoppingBag,
  Crown,
  DollarSign,
  Clock,
  CheckCircle2,
  XCircle,
  Sparkles,
  ShieldAlert,
  RotateCcw,
  Smartphone,
  Plus,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Search,
  ImageIcon,
  Upload,
  Film,
  Camera,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  fetchKingShopAdminOverview,
  updateKingShopAdminSettings,
  updateKingShopCouponStatus,
  verifyAdminOrder,
  adjustAdminUserWallet,
  overrideAdminUserVip,
  type KingShopAdminOverview,
  type KingShopAdminSettingsPayload,
  type KingShopCoupon,
  type KingShopTransaction,
  type KingShopOrderSummary,
  type KingShopAdminVipProfileSummary,
  type KingShopAdminAuditEntry,
  type VipTierId,
} from '../services/kingShopFrontendService';
import {
  subscribeCatalogProducts,
  createCatalogProduct,
  updateCatalogProduct,
  deleteCatalogProduct,
  toggleProductActive,
} from '../services/catalogService';
import { type CatalogProduct } from '../types/catalog';
import { uploadFileToCloudinary, validateProductFile } from '../utils/cloudinaryUpload';

export type KingShopAdminTab = 'settings' | 'orders' | 'vip' | 'wallet' | 'coupons' | 'audit';
export type RewardsSettingsSubTab =
  | 'welcome'
  | 'streak'
  | 'limits'
  | 'redeem'
  | 'games'
  | 'missions'
  | 'achievements'
  | 'vip'
  | 'mobiles';

export const REWARD_VALIDATION_LIMITS = {
  graceDays: { min: 0, max: 3 },
  globalDailyEarnCap: { min: 25, max: 5000 },
  sourceDailyCaps: {
    checkin: { min: 10, max: 2000 },
    game: { min: 10, max: 2000 },
    mission: { min: 10, max: 2000 },
    achievement: { min: 10, max: 3000 },
  },
  descriptionMaxLength: 140,
} as const;

function stableValueEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, idx) => stableValueEqual(item, b[idx]));
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const objA = a as Record<string, unknown>;
    const objB = b as Record<string, unknown>;
    const keysA = Object.keys(objA).filter((k) => objA[k] !== undefined);
    const keysB = Object.keys(objB).filter((k) => objB[k] !== undefined);
    if (keysA.length !== keysB.length) return false;
    return keysA.every((key) => Object.prototype.hasOwnProperty.call(objB, key) && stableValueEqual(objA[key], objB[key]));
  }
  return false;
}

export function hasUnsavedRewardSettingsChanges(
  settings: KingShopAdminSettingsPayload | null,
  savedSnapshot: KingShopAdminSettingsPayload | null,
  streakScheduleDraft: string
): boolean {
  if (!settings || !savedSnapshot) return false;
  const savedScheduleDraft = (
    savedSnapshot.streakConfig?.schedule || [20, 25, 35, 40, 50, 60, 100]
  ).join(', ');
  if (streakScheduleDraft.trim() !== savedScheduleDraft.trim()) {
    return true;
  }
  return !stableValueEqual(settings, savedSnapshot);
}

export interface KingShopSettingsActionsHandle {
  saveSettings: () => Promise<boolean>;
  discardChanges: () => void;
}

interface KingShopAdminSectionProps {
  isSuperAdminAuthed: boolean;
  showToast: (msg: string) => void;
  allowedTabs?: KingShopAdminTab[];
  initialTab?: KingShopAdminTab;
  controlledTab?: KingShopAdminTab;
  hideTabBar?: boolean;
  hideHeader?: boolean;
  rewardsSubTabsMode?: boolean;
  sharedOverview?: KingShopAdminOverview | null;
  onSharedOverviewChange?: (overview: KingShopAdminOverview) => void;
  onDirtyChange?: (isDirty: boolean) => void;
  actionsRef?: React.MutableRefObject<KingShopSettingsActionsHandle | null>;
}

export function KingShopAdminSection({
  isSuperAdminAuthed,
  showToast,
  allowedTabs,
  initialTab,
  controlledTab,
  hideTabBar = false,
  hideHeader = false,
  rewardsSubTabsMode = false,
  sharedOverview,
  onSharedOverviewChange,
  onDirtyChange,
  actionsRef,
}: KingShopAdminSectionProps) {
  const effectiveAllowedTabs: KingShopAdminTab[] =
    allowedTabs && allowedTabs.length > 0
      ? allowedTabs
      : ['settings', 'orders', 'vip', 'wallet', 'coupons', 'audit'];
  const defaultTab: KingShopAdminTab =
    controlledTab ||
    (initialTab && effectiveAllowedTabs.includes(initialTab) ? initialTab : effectiveAllowedTabs[0]);

  const [internalActiveTab, setInternalActiveTab] = useState<KingShopAdminTab>(defaultTab);
  const activeTab = controlledTab ?? internalActiveTab;
  const setActiveTab = (tab: KingShopAdminTab) => {
    setInternalActiveTab(tab);
  };
  const [rewardsSubTab, setRewardsSubTab] = useState<RewardsSettingsSubTab>('welcome');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [settings, setSettings] = useState<KingShopAdminSettingsPayload | null>(
    sharedOverview?.settings ?? null
  );
  const [savedSettingsSnapshot, setSavedSettingsSnapshot] = useState<KingShopAdminSettingsPayload | null>(
    sharedOverview?.settings ?? null
  );
  const [streakScheduleDraft, setStreakScheduleDraft] = useState<string>(
    (sharedOverview?.settings?.streakConfig?.schedule || [20, 25, 35, 40, 50, 60, 100]).join(', ')
  );
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<KingShopTransaction[]>(sharedOverview?.transactions || []);
  const [coupons, setCoupons] = useState<KingShopCoupon[]>(sharedOverview?.coupons || []);
  const [orders, setOrders] = useState<KingShopOrderSummary[]>(sharedOverview?.orders || []);
  const [vipProfiles, setVipProfiles] = useState<KingShopAdminVipProfileSummary[]>(
    sharedOverview?.vipProfiles || []
  );
  const [auditLogs, setAuditLogs] = useState<KingShopAdminAuditEntry[]>(sharedOverview?.auditLogs || []);

  // Filters & State for Sub-sections
  const [couponFilter, setCouponFilter] = useState<'all' | 'active' | 'reserved' | 'used' | 'expired'>('all');
  const [orderFilter, setOrderFilter] = useState<
    'all' | 'pending_whatsapp' | 'confirmed' | 'cancelled' | 'refunded' | 'reservation_expired'
  >('all');
  const [updatingCouponId, setUpdatingCouponId] = useState<string | null>(null);

  // Order action state
  const [orderActionLoading, setOrderActionLoading] = useState<string | null>(null);
  const [orderActionNote, setOrderActionNote] = useState<Record<string, string>>({});
  const [orderRefundAmount, setOrderRefundAmount] = useState<Record<string, number>>({});

  // VIP manual override state
  const [vipOverrideUid, setVipOverrideUid] = useState('');
  const [vipOverrideTier, setVipOverrideTier] = useState<'auto' | VipTierId>('gold');
  const [vipOverrideReason, setVipOverrideReason] = useState('');
  const [vipOverrideSubmitting, setVipOverrideSubmitting] = useState(false);

  // Wallet adjustment state
  const [walletAdjustUid, setWalletAdjustUid] = useState('');
  const [walletAdjustAmount, setWalletAdjustAmount] = useState<number>(100);
  const [walletAdjustReason, setWalletAdjustReason] = useState('');
  const [walletAdjustIncludeWeekly, setWalletAdjustIncludeWeekly] = useState(false);
  const [walletAdjustSubmitting, setWalletAdjustSubmitting] = useState(false);

  // Mobile Management State
  const [mobileProducts, setMobileProducts] = useState<CatalogProduct[]>([]);
  const [mobileLoading, setMobileLoading] = useState(false);
  const [mobileError, setMobileError] = useState<string | null>(null);
  const [mobileSearchQuery, setMobileSearchQuery] = useState('');
  const [isMobileModalOpen, setIsMobileModalOpen] = useState(false);
  const [editingMobileId, setEditingMobileId] = useState<string | null>(null);
  const [mobileForm, setMobileForm] = useState({
    brand: '',
    model: '',
    ram: '8GB',
    storage: '128GB',
    color: '',
    ptaStatus: 'official_pta_approved' as const,
    condition: 'new' as const,
    warranty: '1 Year Official Warranty',
    originalPrice: 150000,
    discountPrice: 139999,
    stock: 10,
    description: '',
    isActive: true,
  });

  // Mobile Direct Media Upload State (Photos max 4 <=10MB, Videos max 4 <=50MB)
  const [existingMobileImageUrls, setExistingMobileImageUrls] = useState<string[]>([]);
  const [existingMobileVideoUrls, setExistingMobileVideoUrls] = useState<string[]>([]);
  const [selectedMobilePhotoFiles, setSelectedMobilePhotoFiles] = useState<File[]>([]);
  const [selectedMobileVideoFiles, setSelectedMobileVideoFiles] = useState<File[]>([]);
  const [mobilePhotoPreviewUrls, setMobilePhotoPreviewUrls] = useState<string[]>([]);
  const [isMobileUploading, setIsMobileUploading] = useState(false);
  const [mobileUploadProgress, setMobileUploadProgress] = useState(0);
  const [mobileUploadStatusText, setMobileUploadStatusText] = useState('');
  const [mobileUploadError, setMobileUploadError] = useState<string | null>(null);

  // Hidden File Input Refs
  const mobilePhotoInputRef = useRef<HTMLInputElement>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement>(null);
  const mobileVideoInputRef = useRef<HTMLInputElement>(null);

  // Generate and cleanup local object preview URLs safely
  useEffect(() => {
    const urls = selectedMobilePhotoFiles.map((file) => {
      try {
        return URL.createObjectURL(file);
      } catch {
        return '';
      }
    });
    setMobilePhotoPreviewUrls(urls);
    return () => {
      urls.forEach((url) => {
        if (url) {
          try {
            URL.revokeObjectURL(url);
          } catch {
            // ignore
          }
        }
      });
    };
  }, [selectedMobilePhotoFiles]);

  const formatMediaSize = (bytes: number): string => {
    if (bytes < 1024 * 1024) {
      return `${Math.round(bytes / 1024)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleMobilePhotoSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    setMobileUploadError(null);

    const currentTotal = existingMobileImageUrls.length + selectedMobilePhotoFiles.length;
    if (currentTotal + files.length > 4) {
      showToast(`Maximum 4 photos allowed per smartphone! (${currentTotal}/4 already added)`);
      return;
    }

    const validFiles: File[] = [];
    for (const f of files) {
      const v = validateProductFile(f, 'image');
      if (!v.valid) {
        showToast(v.error || 'Invalid photo format');
        return;
      }
      validFiles.push(f);
    }

    setSelectedMobilePhotoFiles((prev) => [...prev, ...validFiles].slice(0, 4 - existingMobileImageUrls.length));
    if (mobilePhotoInputRef.current) mobilePhotoInputRef.current.value = '';
    if (mobileCameraInputRef.current) mobileCameraInputRef.current.value = '';
  };

  const handleMobileVideoSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    setMobileUploadError(null);

    const currentTotal = existingMobileVideoUrls.length + selectedMobileVideoFiles.length;
    if (currentTotal + files.length > 4) {
      showToast(`Maximum 4 videos allowed per smartphone! (${currentTotal}/4 already added)`);
      return;
    }

    const validFiles: File[] = [];
    for (const f of files) {
      const v = validateProductFile(f, 'video');
      if (!v.valid) {
        showToast(v.error || 'Invalid video format');
        return;
      }
      validFiles.push(f);
    }

    setSelectedMobileVideoFiles((prev) => [...prev, ...validFiles].slice(0, 4 - existingMobileVideoUrls.length));
    if (mobileVideoInputRef.current) mobileVideoInputRef.current.value = '';
  };

  const handleRemoveExistingMobileImage = (index: number) => {
    setExistingMobileImageUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRemoveSelectedMobilePhoto = (index: number) => {
    setSelectedMobilePhotoFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRemoveExistingMobileVideo = (index: number) => {
    setExistingMobileVideoUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRemoveSelectedMobileVideo = (index: number) => {
    setSelectedMobileVideoFiles((prev) => prev.filter((_, i) => i !== index));
  };

  useEffect(() => {
    if (activeTab === 'settings' && rewardsSubTab === 'mobiles' && isSuperAdminAuthed) {
      setMobileLoading(true);
      const unsubscribe = subscribeCatalogProducts(
        true,
        (prods) => {
          const mobiles = prods.filter(
            (p) => (p.category || '').toLowerCase() === 'mobiles'
          );
          setMobileProducts(mobiles);
          setMobileLoading(false);
          setMobileError(null);
        },
        (err) => {
          setMobileError(err?.message || 'Failed to load mobile inventory.');
          setMobileLoading(false);
        }
      );
      return () => {
        unsubscribe();
      };
    }
  }, [activeTab, rewardsSubTab, isSuperAdminAuthed]);

  const openNewMobileModal = () => {
    setEditingMobileId(null);
    setMobileForm({
      brand: 'Samsung',
      model: 'Galaxy S24 Ultra',
      ram: '12GB',
      storage: '256GB',
      color: 'Titanium Gray',
      ptaStatus: 'official_pta_approved' as const,
      condition: 'new' as const,
      warranty: '1 Year Official Warranty',
      originalPrice: 329999,
      discountPrice: 299999,
      stock: 8,
      description: 'Official PTA approved flagship smartphone with Snapdragon 8 Gen 3, dynamic AMOLED 2X display, and pro-grade camera system.',
      isActive: true,
    });
    setExistingMobileImageUrls([]);
    setExistingMobileVideoUrls([]);
    setSelectedMobilePhotoFiles([]);
    setSelectedMobileVideoFiles([]);
    setMobileUploadError(null);
    setMobileUploadProgress(0);
    setMobileUploadStatusText('');
    setIsMobileModalOpen(true);
  };

  const openEditMobileModal = (prod: CatalogProduct) => {
    setEditingMobileId(prod.id);
    setMobileForm({
      brand: prod.brand || prod.name.split(' ')[0] || '',
      model: prod.model || prod.name || '',
      ram: prod.ram || '8GB',
      storage: prod.storage || '128GB',
      color: prod.color || '',
      ptaStatus: (prod.ptaStatus as any) || 'official_pta_approved',
      condition: (prod.condition as any) || 'new',
      warranty: prod.warranty || '1 Year Official Warranty',
      originalPrice: prod.originalPrice || 150000,
      discountPrice: prod.discountPrice || 0,
      stock: prod.stock || 10,
      description: prod.description || '',
      isActive: prod.isActive !== false,
    });
    setExistingMobileImageUrls(prod.imageUrls ? [...prod.imageUrls] : []);
    setExistingMobileVideoUrls(prod.videoUrls ? [...prod.videoUrls] : []);
    setSelectedMobilePhotoFiles([]);
    setSelectedMobileVideoFiles([]);
    setMobileUploadError(null);
    setMobileUploadProgress(0);
    setMobileUploadStatusText('');
    setIsMobileModalOpen(true);
  };

  const saveCatalogProduct = createCatalogProduct;

  const handleSaveMobileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mobileForm.brand.trim() || !mobileForm.model.trim()) {
      showToast('Please provide mobile brand and model.');
      return;
    }
    if (mobileForm.originalPrice <= 0) {
      showToast('Original price must be greater than zero.');
      return;
    }

    const totalPhotos = existingMobileImageUrls.length + selectedMobilePhotoFiles.length;
    if (totalPhotos < 1) {
      showToast('Please select at least 1 product photo from Gallery or Camera.');
      return;
    }

    setMobileUploadError(null);
    setIsMobileUploading(true);
    setMobileUploadProgress(5);
    setMobileUploadStatusText('Preparing media upload...');

    const productName = `${mobileForm.brand.trim()} ${mobileForm.model.trim()} ${mobileForm.ram} ${mobileForm.storage} ${mobileForm.color}`.trim();
    const existingProd = editingMobileId ? mobileProducts.find((p) => p.id === editingMobileId) : null;

    try {
      // Step 1: Upload new photos to Cloudinary incrementally
      const uploadedPhotos: string[] = [];
      const totalPhotosToUpload = selectedMobilePhotoFiles.length;

      for (let i = 0; i < totalPhotosToUpload; i++) {
        const file = selectedMobilePhotoFiles[i];
        const photoNum = i + 1;
        setMobileUploadStatusText(`Uploading photo ${photoNum} of ${totalPhotosToUpload}: ${file.name}...`);

        const uploadedUrl = await uploadFileToCloudinary(file, 'image', (percent) => {
          const overall = 10 + Math.round(((i + percent / 100) / Math.max(1, totalPhotosToUpload)) * 40);
          setMobileUploadProgress(overall);
          setMobileUploadStatusText(`Uploading photo ${photoNum} of ${totalPhotosToUpload}: ${file.name} (${percent}%)`);
        });

        uploadedPhotos.push(uploadedUrl);
      }

      // Step 2: Upload new videos to Cloudinary incrementally
      const uploadedVideos: string[] = [];
      const totalVideosToUpload = selectedMobileVideoFiles.length;

      for (let j = 0; j < totalVideosToUpload; j++) {
        const file = selectedMobileVideoFiles[j];
        const videoNum = j + 1;
        setMobileUploadStatusText(`Uploading video ${videoNum} of ${totalVideosToUpload}: ${file.name}...`);

        const uploadedUrl = await uploadFileToCloudinary(file, 'video', (percent) => {
          const overall = 50 + Math.round(((j + percent / 100) / Math.max(1, totalVideosToUpload)) * 40);
          setMobileUploadProgress(overall);
          setMobileUploadStatusText(`Uploading video ${videoNum} of ${totalVideosToUpload}: ${file.name} (${percent}%)`);
        });

        uploadedVideos.push(uploadedUrl);
      }

      setMobileUploadProgress(92);
      setMobileUploadStatusText('Saving product document to Firestore database...');

      const finalImageUrls = [...existingMobileImageUrls, ...uploadedPhotos].slice(0, 4);
      const finalVideoUrls = [...existingMobileVideoUrls, ...uploadedVideos].slice(0, 4);

      const payload = {
        ...(existingProd
          ? {
              installmentEligible: existingProd.installmentEligible,
              minDownPaymentPercent: existingProd.minDownPaymentPercent,
              allowedTenures: existingProd.allowedTenures,
            }
          : {}),
        name: productName,
        description: mobileForm.description.trim() || `${mobileForm.brand} ${mobileForm.model} smartphone.`,
        originalPrice: Number(mobileForm.originalPrice),
        discountPrice: mobileForm.discountPrice > 0 ? Number(mobileForm.discountPrice) : undefined,
        stock: Number(mobileForm.stock) || 0,
        category: 'Mobiles',
        imageUrls: finalImageUrls,
        videoUrls: finalVideoUrls,
        isActive: Boolean(mobileForm.isActive),
        brand: mobileForm.brand.trim(),
        model: mobileForm.model.trim(),
        ram: mobileForm.ram.trim(),
        storage: mobileForm.storage.trim(),
        color: mobileForm.color.trim(),
        ptaStatus: mobileForm.ptaStatus as any,
        condition: mobileForm.condition as any,
        warranty: mobileForm.warranty.trim(),
      };

      if (editingMobileId) {
        await updateCatalogProduct(editingMobileId, payload);
        showToast(`Mobile "${productName}" updated successfully!`);
      } else {
        await saveCatalogProduct(payload);
        showToast(`Mobile "${productName}" published to Home & Catalog!`);
      }

      setIsMobileModalOpen(false);
      setEditingMobileId(null);
      setSelectedMobilePhotoFiles([]);
      setSelectedMobileVideoFiles([]);
      setExistingMobileImageUrls([]);
      setExistingMobileVideoUrls([]);
    } catch (err: any) {
      const errMsg = err?.message || 'Failed to upload media or save product.';
      setMobileUploadError(errMsg);
      showToast(errMsg);
      // NOTE: Existing media in Firestore and state is NOT deleted or lost
    } finally {
      setIsMobileUploading(false);
    }
  };

  const requestDeleteMobileProduct = (prod: CatalogProduct) => {
    setPendingConfirm({
      title: `Delete Smartphone "${prod.name}"?`,
      message: 'This will permanently remove this mobile product from Home, Catalog and Firestore.',
      confirmLabel: 'Delete Product',
      tone: 'rose',
      onConfirm: async () => {
        await deleteCatalogProduct(prod.id);
        showToast('Mobile product deleted.');
      },
    });
  };

  const handleToggleMobileActiveStatus = async (prod: CatalogProduct) => {
    try {
      await toggleProductActive(prod.id, prod.isActive !== false);
      showToast(`Mobile product ${prod.isActive ? 'unpublished' : 'published'} successfully.`);
    } catch (err: any) {
      showToast(err?.message || 'Failed to toggle publication status.');
    }
  };

  const filteredMobileProducts = mobileProducts.filter((p) => {
    const q = mobileSearchQuery.toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      (p.brand && p.brand.toLowerCase().includes(q)) ||
      (p.model && p.model.toLowerCase().includes(q)) ||
      (p.storage && p.storage.toLowerCase().includes(q)) ||
      (p.ram && p.ram.toLowerCase().includes(q))
    );
  });

  // Shared In-App Confirmation Modal State
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'emerald' | 'rose' | 'purple' | 'amber';
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const applyOverviewData = useCallback((data: KingShopAdminOverview) => {
    setSettings(data.settings);
    setSavedSettingsSnapshot(data.settings);
    setStreakScheduleDraft(
      (data.settings?.streakConfig?.schedule || [20, 25, 35, 40, 50, 60, 100]).join(', ')
    );
    setSettingsError(null);
    setTransactions(data.transactions || []);
    setCoupons(data.coupons || []);
    setOrders(data.orders || []);
    setVipProfiles(data.vipProfiles || []);
    setAuditLogs(data.auditLogs || []);
  }, []);

  const loadOverview = useCallback(async () => {
    if (!isSuperAdminAuthed) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchKingShopAdminOverview();
      applyOverviewData(data);
      onSharedOverviewChange?.(data);
    } catch (err: any) {
      const msg = err?.message || 'Failed to load KING Shop Rewards admin data.';
      setLoadError(msg);
      showToast(msg);
    } finally {
      setLoading(false);
    }
  }, [applyOverviewData, isSuperAdminAuthed, onSharedOverviewChange, showToast]);

  useEffect(() => {
    if (sharedOverview) {
      applyOverviewData(sharedOverview);
    }
  }, [applyOverviewData, sharedOverview]);

  useEffect(() => {
    if (isSuperAdminAuthed && !sharedOverview) {
      void loadOverview();
    }
  }, [isSuperAdminAuthed, loadOverview, sharedOverview]);

  const isSettingsDirty = hasUnsavedRewardSettingsChanges(
    settings,
    savedSettingsSnapshot,
    streakScheduleDraft
  );

  useEffect(() => {
    onDirtyChange?.(isSettingsDirty);
  }, [isSettingsDirty, onDirtyChange]);

  useEffect(() => {
    return () => {
      onDirtyChange?.(false);
    };
  }, [onDirtyChange]);

  const handleDiscardSettings = useCallback(() => {
    if (!savedSettingsSnapshot) return;
    setSettings(savedSettingsSnapshot);
    setStreakScheduleDraft(
      (savedSettingsSnapshot.streakConfig?.schedule || [20, 25, 35, 40, 50, 60, 100]).join(', ')
    );
    setSettingsError(null);
    showToast('Unsaved reward setting changes discarded.');
  }, [savedSettingsSnapshot, showToast]);

  const performSaveSettings = useCallback(async (): Promise<boolean> => {
    if (!settings || saving) return false;

    const parsedSchedule = streakScheduleDraft
      .split(',')
      .map((v) => Number(v.trim()))
      .filter((v) => v !== 0 && !Number.isNaN(v));
    if (
      parsedSchedule.length !== 7 ||
      parsedSchedule.some((v) => !Number.isInteger(v) || v < 1 || v > 1000)
    ) {
      const errMsg = '7-Day Streak Schedule must contain exactly 7 whole numbers between 1 and 1000.';
      setSettingsError(errMsg);
      showToast(errMsg);
      return false;
    }

    const graceDaysVal = settings.streakConfig?.graceDays ?? 0;
    if (
      !Number.isInteger(graceDaysVal) ||
      graceDaysVal < REWARD_VALIDATION_LIMITS.graceDays.min ||
      graceDaysVal > REWARD_VALIDATION_LIMITS.graceDays.max
    ) {
      const errMsg = `Grace Days must be a whole number between ${REWARD_VALIDATION_LIMITS.graceDays.min} and ${REWARD_VALIDATION_LIMITS.graceDays.max}.`;
      setSettingsError(errMsg);
      showToast(errMsg);
      return false;
    }

    const globalCapVal = settings.economyConfig?.globalDailyEarnCap ?? 600;
    if (
      !Number.isInteger(globalCapVal) ||
      globalCapVal < REWARD_VALIDATION_LIMITS.globalDailyEarnCap.min ||
      globalCapVal > REWARD_VALIDATION_LIMITS.globalDailyEarnCap.max
    ) {
      const errMsg = `Global Daily Earn Cap must be a whole number between ${REWARD_VALIDATION_LIMITS.globalDailyEarnCap.min} and ${REWARD_VALIDATION_LIMITS.globalDailyEarnCap.max}.`;
      setSettingsError(errMsg);
      showToast(errMsg);
      return false;
    }

    const sourceCaps = settings.economyConfig?.sourceDailyCaps;
    if (sourceCaps) {
      const checks: Array<[keyof typeof REWARD_VALIDATION_LIMITS.sourceDailyCaps, string, number]> = [
        ['checkin', 'Check-in Cap', sourceCaps.checkin],
        ['game', 'Arcade Games Cap', sourceCaps.game],
        ['mission', 'Missions Cap', sourceCaps.mission],
        ['achievement', 'Achievements Cap', sourceCaps.achievement],
      ];
      for (const [key, label, value] of checks) {
        const bounds = REWARD_VALIDATION_LIMITS.sourceDailyCaps[key];
        if (!Number.isInteger(value) || value < bounds.min || value > bounds.max) {
          const errMsg = `${label} must be a whole number between ${bounds.min} and ${bounds.max}.`;
          setSettingsError(errMsg);
          showToast(errMsg);
          return false;
        }
      }
    }

    const tiers = settings.vipConfig?.tiers;
    if (tiers) {
      const order: VipTierId[] = ['silver', 'gold', 'platinum', 'diamond'];
      for (let i = 1; i < order.length; i++) {
        if (tiers[order[i]].minSpend < tiers[order[i - 1]].minSpend) {
          const errMsg = `VIP tier minSpend must be ascending (${tiers[order[i - 1]].label} <= ${tiers[order[i]].label}).`;
          setSettingsError(errMsg);
          showToast(errMsg);
          return false;
        }
      }
    }

    setSettingsError(null);
    setSaving(true);
    try {
      const payload: KingShopAdminSettingsPayload = {
        ...settings,
        streakConfig: {
          ...settings.streakConfig,
          schedule: parsedSchedule,
        },
      };
      const res = await updateKingShopAdminSettings(payload);
      setSettings(res.settings);
      setSavedSettingsSnapshot(res.settings);
      setStreakScheduleDraft(
        (res.settings?.streakConfig?.schedule || parsedSchedule).join(', ')
      );
      if (sharedOverview) {
        onSharedOverviewChange?.({ ...sharedOverview, settings: res.settings });
      }
      showToast('KING Shop reward settings saved successfully!');
      return true;
    } catch (err: any) {
      const msg = err?.message || 'Failed to save reward settings.';
      setSettingsError(msg);
      showToast(msg);
      return false;
    } finally {
      setSaving(false);
    }
  }, [
    onSharedOverviewChange,
    saving,
    settings,
    sharedOverview,
    showToast,
    streakScheduleDraft,
  ]);

  useEffect(() => {
    if (!actionsRef) return;
    actionsRef.current = {
      saveSettings: performSaveSettings,
      discardChanges: handleDiscardSettings,
    };
    return () => {
      actionsRef.current = null;
    };
  }, [actionsRef, handleDiscardSettings, performSaveSettings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await performSaveSettings();
  };

  const executeCouponStatusChange = async (
    couponId: string,
    nextStatus: 'active' | 'used' | 'revoked',
    orderRef?: string
  ) => {
    setUpdatingCouponId(couponId);
    try {
      await updateKingShopCouponStatus(couponId, nextStatus, orderRef);
      await loadOverview();
      showToast(`Coupon marked ${nextStatus}.`);
    } catch (err: any) {
      showToast(err?.message || 'Coupon update failed.');
    } finally {
      setUpdatingCouponId(null);
    }
  };

  const requestCouponStatusChange = (
    coupon: KingShopCoupon,
    nextStatus: 'active' | 'used' | 'revoked'
  ) => {
    setPendingConfirm({
      title: `Change Coupon ${coupon.code} to "${nextStatus.toUpperCase()}"?`,
      message:
        nextStatus === 'revoked'
          ? 'Revoking this voucher immediately blocks the customer from redeeming it at checkout.'
          : nextStatus === 'used'
            ? 'Marking this voucher used closes any pending reservation and prevents reuse.'
            : 'Restoring this voucher to active allows the customer to apply it again.',
      confirmLabel: `Mark ${nextStatus}`,
      tone: nextStatus === 'revoked' ? 'rose' : nextStatus === 'used' ? 'amber' : 'emerald',
      onConfirm: () => executeCouponStatusChange(coupon.id, nextStatus, coupon.reservedOrderRef || undefined),
    });
  };

  const executeOrderVerification = async (
    orderRef: string,
    action: 'confirm_paid' | 'cancel' | 'refund'
  ) => {
    setOrderActionLoading(orderRef);
    try {
      const note = orderActionNote[orderRef]?.trim() || '';
      const refundAmount = orderRefundAmount[orderRef];
      await verifyAdminOrder({
        orderRef,
        action,
        note: note || undefined,
        refundAmount: action === 'refund' && typeof refundAmount === 'number' ? refundAmount : undefined,
      });
      showToast(`Order ${orderRef} updated: ${action.replace('_', ' ').toUpperCase()}`);
      await loadOverview();
    } catch (err: any) {
      showToast(err?.message || `Failed to process order action.`);
    } finally {
      setOrderActionLoading(null);
    }
  };

  const requestOrderVerification = (
    order: KingShopOrderSummary,
    action: 'confirm_paid' | 'cancel' | 'refund'
  ) => {
    const rawRefund = orderRefundAmount[order.orderRef];
    if (action === 'refund' && typeof rawRefund === 'number') {
      if (
        !Number.isFinite(rawRefund) ||
        !Number.isInteger(rawRefund) ||
        rawRefund < 0 ||
        rawRefund > order.finalTotal ||
        (order.finalTotal > 0 && rawRefund <= 0)
      ) {
        showToast(
          order.finalTotal === 0
            ? 'Refund amount must be Rs. 0 for a Rs. 0 voucher-covered order.'
            : `Enter a whole refund amount between Rs. 1 and Rs. ${order.finalTotal.toLocaleString()}.`
        );
        return;
      }
    }

    const effectiveRefund = typeof rawRefund === 'number' ? rawRefund : order.finalTotal;
    setPendingConfirm({
      title:
        action === 'confirm_paid'
          ? `Confirm Payment for ${order.orderRef}?`
          : action === 'cancel'
            ? `Cancel Order ${order.orderRef}?`
            : `Process Refund for ${order.orderRef}?`,
      message:
        action === 'confirm_paid'
          ? `This marks Rs. ${order.finalTotal.toLocaleString()} as paid and adds verified spend toward the customer's VIP tier.`
          : action === 'cancel'
            ? 'This cancels the pending order and releases any reserved coupon hold.'
            : `This refunds Rs. ${effectiveRefund.toLocaleString()} and deducts verified VIP spend if previously counted.`,
      confirmLabel:
        action === 'confirm_paid' ? 'Confirm Paid' : action === 'cancel' ? 'Cancel Order' : 'Process Refund',
      tone: action === 'confirm_paid' ? 'emerald' : action === 'cancel' ? 'rose' : 'purple',
      onConfirm: () => executeOrderVerification(order.orderRef, action),
    });
  };

  const executeVipOverride = async () => {
    setVipOverrideSubmitting(true);
    try {
      await overrideAdminUserVip({
        targetUid: vipOverrideUid.trim(),
        tier: vipOverrideTier,
        reason: vipOverrideReason.trim(),
      });
      showToast(`VIP tier for UID ${vipOverrideUid.trim().slice(0, 8)} set to ${vipOverrideTier}.`);
      setVipOverrideUid('');
      setVipOverrideReason('');
      await loadOverview();
    } catch (err: any) {
      showToast(err?.message || 'VIP tier override failed.');
    } finally {
      setVipOverrideSubmitting(false);
    }
  };

  const handleVipOverrideSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vipOverrideUid.trim() || vipOverrideReason.trim().length < 3) {
      showToast('Please provide target UID and a reason with at least 3 characters.');
      return;
    }
    setPendingConfirm({
      title: `Override VIP Tier to "${vipOverrideTier.toUpperCase()}"?`,
      message: `Target UID: ${vipOverrideUid.trim()}. Audit reason: "${vipOverrideReason.trim()}".`,
      confirmLabel: 'Apply Override',
      tone: 'amber',
      onConfirm: executeVipOverride,
    });
  };

  const executeWalletAdjust = async () => {
    setWalletAdjustSubmitting(true);
    try {
      const res = await adjustAdminUserWallet({
        targetUid: walletAdjustUid.trim(),
        amount: walletAdjustAmount,
        reason: walletAdjustReason.trim(),
        includeInWeekly: walletAdjustIncludeWeekly,
      });
      showToast(`Wallet adjusted: ${res.amount >= 0 ? `+${res.amount}` : res.amount} Coins. New balance: ${res.balance}`);
      setWalletAdjustUid('');
      setWalletAdjustReason('');
      await loadOverview();
    } catch (err: any) {
      showToast(err?.message || 'Wallet adjustment failed.');
    } finally {
      setWalletAdjustSubmitting(false);
    }
  };

  const handleWalletAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletAdjustUid.trim() || walletAdjustReason.trim().length < 3) {
      showToast('Please provide target UID and an audit reason (min 3 chars).');
      return;
    }
    if (walletAdjustAmount === 0 || Number.isNaN(walletAdjustAmount) || !Number.isInteger(walletAdjustAmount)) {
      showToast('Adjustment amount must be a non-zero whole number.');
      return;
    }
    setPendingConfirm({
      title: `${walletAdjustAmount >= 0 ? 'Credit' : 'Debit'} ${Math.abs(walletAdjustAmount).toLocaleString()} Coins?`,
      message: `Target UID: ${walletAdjustUid.trim()}. Audit reason: "${walletAdjustReason.trim()}".`,
      confirmLabel: walletAdjustAmount >= 0 ? 'Credit Coins' : 'Debit Coins',
      tone: walletAdjustAmount >= 0 ? 'emerald' : 'rose',
      onConfirm: executeWalletAdjust,
    });
  };

  const filteredCoupons = coupons.filter((c) =>
    couponFilter === 'all' ? true : c.status === couponFilter
  );

  const filteredOrders = orders.filter((o) =>
    orderFilter === 'all' ? true : o.status === orderFilter
  );

  return (
    <div className={`${hideHeader ? 'space-y-3' : 'pt-4 mt-4 border-t border-slate-800 space-y-3'}`}>
      {/* Admin Header */}
      {!hideHeader && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Coins className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-xs font-black text-amber-300 uppercase tracking-wider">
                KING Coins &amp; Rewards Controls
              </h4>
              <p className="text-[10px] text-slate-400">
                Economy Caps, Streak, Arcade, Orders, VIP &amp; Security Audits
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!isSuperAdminAuthed || loading}
            onClick={() => void loadOverview()}
            className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-amber-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      )}

      {!isSuperAdminAuthed ? (
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Sign in with verified Super Admin Google account above to manage KING Coins settings and transactions.</span>
        </div>
      ) : (
        <>
          {/* Admin Sub-tabs Navigation */}
          {!hideTabBar && effectiveAllowedTabs.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto bg-[#050a14] p-1 rounded-xl border border-slate-800 scrollbar-none">
              {effectiveAllowedTabs.includes('settings') && (
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className={`py-1.5 px-3 rounded-lg text-[11px] font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
                    activeTab === 'settings' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Settings
                </button>
              )}
              {effectiveAllowedTabs.includes('orders') && (
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className={`py-1.5 px-3 rounded-lg text-[11px] font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
                    activeTab === 'orders' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Orders ({orders.length})
                </button>
              )}
              {effectiveAllowedTabs.includes('vip') && (
                <button
                  type="button"
                  onClick={() => setActiveTab('vip')}
                  className={`py-1.5 px-3 rounded-lg text-[11px] font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
                    activeTab === 'vip' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  VIP Loyalty
                </button>
              )}
              {effectiveAllowedTabs.includes('wallet') && (
                <button
                  type="button"
                  onClick={() => setActiveTab('wallet')}
                  className={`py-1.5 px-3 rounded-lg text-[11px] font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
                    activeTab === 'wallet' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Wallet Adj
                </button>
              )}
              {effectiveAllowedTabs.includes('coupons') && (
                <button
                  type="button"
                  onClick={() => setActiveTab('coupons')}
                  className={`py-1.5 px-3 rounded-lg text-[11px] font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
                    activeTab === 'coupons' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Coupons ({coupons.length})
                </button>
              )}
              {effectiveAllowedTabs.includes('audit') && (
                <button
                  type="button"
                  onClick={() => setActiveTab('audit')}
                  className={`py-1.5 px-3 rounded-lg text-[11px] font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
                    activeTab === 'audit' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Audit &amp; Logs
                </button>
              )}
            </div>
          )}

          {loading && !settings ? (
            <div className="py-6 text-center">
              <Loader2 className="w-5 h-5 animate-spin text-amber-400 mx-auto" />
            </div>
          ) : loadError && !settings ? (
            <div className="p-4 rounded-xl bg-rose-950/30 border border-rose-500/40 text-center space-y-2">
              <p className="text-xs font-bold text-rose-300">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadOverview()}
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-[11px] font-black cursor-pointer"
              >
                Retry Loading Admin Data
              </button>
            </div>
          ) : null}

          {/* ==================================================================== */}
          {/* TAB 1: REWARD SETTINGS, ECONOMY CAPS, STREAK & GAME POLICIES       */}
          {/* ==================================================================== */}
          {activeTab === 'settings' && settings && (
            <div className="space-y-3">
              {(rewardsSubTabsMode || !hideTabBar) && (
                <div className="flex items-center gap-1.5 overflow-x-auto bg-[#050a14] p-1 rounded-xl border border-slate-800 scrollbar-none">
                  {(
                    [
                      { id: 'welcome', label: 'Welcome & Daily' },
                      { id: 'streak', label: 'Streak Rewards' },
                      { id: 'limits', label: 'Coin Limits' },
                      { id: 'redeem', label: 'Redeem Catalog' },
                      { id: 'games', label: 'Mini-Games' },
                      { id: 'missions', label: 'Missions' },
                      { id: 'achievements', label: 'Achievements' },
                      { id: 'vip', label: 'VIP Rules' },
                      { id: 'mobiles', label: 'Mobile Management' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setRewardsSubTab(st.id)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                        rewardsSubTab === st.id
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              )}

              {rewardsSubTab === 'mobiles' ? (
                <div className="space-y-3 p-4 rounded-xl bg-[#050a14] border border-slate-800">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                    <div>
                      <h5 className="text-xs font-black text-amber-300 flex items-center gap-1.5 uppercase">
                        <Smartphone className="w-4 h-4 text-cyan-400" /> Dedicated Smartphone Inventory Management
                      </h5>
                      <p className="text-[10px] text-slate-400">
                        Products published here instantly synchronize with KING App Home, Catalog Mobiles category, and Product Details with unified document IDs.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openNewMobileModal}
                      className="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-110 shrink-0"
                    >
                      <Plus className="w-4 h-4" /> Add New Smartphone
                    </button>
                  </div>

                  {/* Search and Filter */}
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search by brand, model, RAM, storage..."
                        value={mobileSearchQuery}
                        onChange={(e) => setMobileSearchQuery(e.target.value)}
                        className="w-full bg-[#091122] border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500"
                      />
                    </div>
                  </div>

                  {/* Mobile Products List */}
                  {mobileLoading ? (
                    <div className="py-8 text-center">
                      <Loader2 className="w-6 h-6 animate-spin text-amber-400 mx-auto" />
                    </div>
                  ) : mobileError ? (
                    <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200 text-center font-bold">
                      {mobileError}
                    </div>
                  ) : filteredMobileProducts.length === 0 ? (
                    <div className="p-8 rounded-xl bg-[#091122] border border-slate-800 text-center space-y-2">
                      <Smartphone className="w-8 h-8 text-slate-600 mx-auto" />
                      <p className="text-xs font-bold text-slate-300">No mobile products found in catalog.</p>
                      <p className="text-[10px] text-slate-500">Click &quot;Add New Smartphone&quot; above to publish your first device.</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
                      {filteredMobileProducts.map((p) => {
                        const effectivePrice = p.discountPrice && p.discountPrice > 0 ? p.discountPrice : p.originalPrice;
                        return (
                          <div
                            key={p.id}
                            className="p-3 rounded-xl bg-[#091122] border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={p.imageUrls?.[0] || 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800&auto=format&fit=crop&q=80'}
                                alt={p.name}
                                className="w-12 h-12 rounded-lg object-cover border border-slate-700 shrink-0 bg-slate-900"
                              />
                              <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-white text-xs truncate">{p.name}</span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                                      p.isActive !== false
                                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                        : 'bg-neutral-800 text-slate-400 border border-neutral-700'
                                    }`}
                                  >
                                    {p.isActive !== false ? 'Published' : 'Draft'}
                                  </span>
                                  {p.ptaStatus && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-500/20 text-cyan-300">
                                      {p.ptaStatus === 'official_pta_approved' ? 'PTA Approved' : 'Non-PTA'}
                                    </span>
                                  )}
                                  {p.condition && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/20 text-amber-300">
                                      {p.condition === 'used' ? 'Used' : 'Brand New'}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  {p.ram && p.storage && <span>RAM/Storage: {p.ram} / {p.storage}</span>}
                                  {p.color && <span>Color: {p.color}</span>}
                                  <span>Stock: {p.stock} units</span>
                                  <span className="font-black text-emerald-300">Rs. {effectivePrice.toLocaleString()}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                              <button
                                type="button"
                                onClick={() => handleToggleMobileActiveStatus(p)}
                                title={p.isActive !== false ? 'Unpublish' : 'Publish'}
                                className={`p-2 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                                  p.isActive !== false
                                    ? 'bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-300'
                                    : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-emerald-300'
                                }`}
                              >
                                {p.isActive !== false ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditMobileModal(p)}
                                className="p-2 rounded-lg bg-[#050a14] hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                                title="Edit Smartphone"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => requestDeleteMobileProduct(p)}
                                className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 cursor-pointer"
                                title="Delete Smartphone"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Add/Edit Mobile Modal */}
                  {isMobileModalOpen && (
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="mobile-modal-title"
                      onClick={() => setIsMobileModalOpen(false)}
                      className="fixed inset-0 z-[200] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
                    >
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-xl bg-[#0b1222] border-2 border-amber-500/50 rounded-2xl p-5 space-y-4 shadow-2xl my-8 max-h-[90vh] overflow-y-auto"
                      >
                        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                          <h4 id="mobile-modal-title" className="text-sm font-black text-amber-300 flex items-center gap-2">
                            <Smartphone className="w-4 h-4 text-cyan-400" />
                            {editingMobileId ? 'Edit Smartphone Product' : 'Add New Smartphone to Catalog'}
                          </h4>
                          <button
                            type="button"
                            onClick={() => setIsMobileModalOpen(false)}
                            className="text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>

                        <form onSubmit={handleSaveMobileSubmit} className="space-y-3">
                          {/* Hidden File Inputs for Gallery / Camera / Video */}
                          <input
                            type="file"
                            ref={mobilePhotoInputRef}
                            accept="image/*"
                            multiple
                            onChange={handleMobilePhotoSelection}
                            className="hidden"
                          />
                          <input
                            type="file"
                            ref={mobileCameraInputRef}
                            accept="image/*"
                            capture="environment"
                            onChange={handleMobilePhotoSelection}
                            className="hidden"
                          />
                          <input
                            type="file"
                            ref={mobileVideoInputRef}
                            accept="video/*"
                            multiple
                            onChange={handleMobileVideoSelection}
                            className="hidden"
                          />

                          {/* Upload Error Banner */}
                          {mobileUploadError && (
                            <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/60 flex items-start gap-2.5 text-xs text-rose-200">
                              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                              <div className="flex-1 space-y-0.5">
                                <p className="font-bold">Media Upload or Save Error</p>
                                <p className="text-[11px] text-rose-300">{mobileUploadError}</p>
                              </div>
                            </div>
                          )}

                          {/* Upload Progress Indicator */}
                          {isMobileUploading && (
                            <div className="p-3 rounded-xl bg-gradient-to-r from-amber-500/15 via-yellow-500/15 to-cyan-500/15 border border-amber-500/50 space-y-2">
                              <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                                <span className="flex items-center gap-2">
                                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                                  {mobileUploadStatusText || 'Uploading media...'}
                                </span>
                                <span className="font-mono text-cyan-300 font-black">{mobileUploadProgress}%</span>
                              </div>
                              <div className="w-full bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-700">
                                <div
                                  className="bg-gradient-to-r from-amber-400 via-yellow-400 to-cyan-400 h-full rounded-full transition-all duration-300"
                                  style={{ width: `${mobileUploadProgress}%` }}
                                />
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Brand *</label>
                              <input
                                type="text"
                                placeholder="e.g. Samsung, Apple, Xiaomi"
                                value={mobileForm.brand}
                                onChange={(e) => setMobileForm({ ...mobileForm, brand: e.target.value })}
                                required
                                className="w-full mt-1 bg-[#091122] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Model *</label>
                              <input
                                type="text"
                                placeholder="e.g. Galaxy S24 Ultra, iPhone 15 Pro"
                                value={mobileForm.model}
                                onChange={(e) => setMobileForm({ ...mobileForm, model: e.target.value })}
                                required
                                className="w-full mt-1 bg-[#091122] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase">RAM</label>
                              <input
                                type="text"
                                placeholder="e.g. 8GB, 12GB, 16GB"
                                value={mobileForm.ram}
                                onChange={(e) => setMobileForm({ ...mobileForm, ram: e.target.value })}
                                className="w-full mt-1 bg-[#091122] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Storage</label>
                              <input
                                type="text"
                                placeholder="e.g. 128GB, 256GB, 512GB"
                                value={mobileForm.storage}
                                onChange={(e) => setMobileForm({ ...mobileForm, storage: e.target.value })}
                                className="w-full mt-1 bg-[#091122] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Colour</label>
                              <input
                                type="text"
                                placeholder="e.g. Titanium Gray"
                                value={mobileForm.color}
                                onChange={(e) => setMobileForm({ ...mobileForm, color: e.target.value })}
                                className="w-full mt-1 bg-[#091122] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase">PTA Status</label>
                              <select
                                value={mobileForm.ptaStatus}
                                onChange={(e) => setMobileForm({ ...mobileForm, ptaStatus: e.target.value as any })}
                                className="w-full mt-1 bg-[#091122] border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white font-bold"
                              >
                                <option value="official_pta_approved">PTA Approved</option>
                                <option value="non_pta">Non-PTA</option>
                              </select>
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Condition</label>
                              <select
                                value={mobileForm.condition}
                                onChange={(e) => setMobileForm({ ...mobileForm, condition: e.target.value as any })}
                                className="w-full mt-1 bg-[#091122] border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white font-bold"
                              >
                                <option value="new">Brand New</option>
                                <option value="used">Used / 9.9/10</option>
                              </select>
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Stock Units</label>
                              <input
                                type="number"
                                min={0}
                                max={1000}
                                value={mobileForm.stock}
                                onChange={(e) => setMobileForm({ ...mobileForm, stock: Number(e.target.value) || 0 })}
                                className="w-full mt-1 bg-[#091122] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white font-bold"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Original Price (PKR) *</label>
                              <input
                                type="number"
                                min={100}
                                max={5000000}
                                value={mobileForm.originalPrice}
                                onChange={(e) => setMobileForm({ ...mobileForm, originalPrice: Number(e.target.value) || 0 })}
                                required
                                className="w-full mt-1 bg-[#091122] border border-slate-700 rounded-lg px-3 py-2 text-xs text-amber-300 font-bold"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-bold text-slate-400 uppercase">Discount Price (PKR)</label>
                              <input
                                type="number"
                                min={0}
                                max={5000000}
                                placeholder="Optional sale price"
                                value={mobileForm.discountPrice}
                                onChange={(e) => setMobileForm({ ...mobileForm, discountPrice: Number(e.target.value) || 0 })}
                                className="w-full mt-1 bg-[#091122] border border-slate-700 rounded-lg px-3 py-2 text-xs text-emerald-300 font-bold"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-slate-400 uppercase">Warranty Information</label>
                            <input
                              type="text"
                              placeholder="e.g. 1 Year Official Brand Warranty"
                              value={mobileForm.warranty}
                              onChange={(e) => setMobileForm({ ...mobileForm, warranty: e.target.value })}
                              className="w-full mt-1 bg-[#091122] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                            />
                          </div>

                          {/* 1. PHOTO GALLERY & CAMERA PICKER (1-4 Photos) */}
                          <div className="space-y-2 pt-2 border-t border-slate-800">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-black text-amber-300 flex items-center gap-1.5 uppercase">
                                <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                                Smartphone Photos (Min 1, Max 4) *
                              </label>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {existingMobileImageUrls.length + selectedMobilePhotoFiles.length} / 4 photos
                              </span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {/* Existing Remote Photos */}
                              {existingMobileImageUrls.map((url, idx) => (
                                <div key={`existing-img-${idx}`} className="relative aspect-square rounded-xl overflow-hidden border border-amber-500/50 bg-slate-950 group">
                                  <img src={url} alt="" className="w-full h-full object-cover" />
                                  <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-amber-500/80 text-slate-950">
                                    SAVED
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isMobileUploading}
                                    onClick={() => handleRemoveExistingMobileImage(idx)}
                                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-rose-600/90 hover:bg-rose-600 text-white flex items-center justify-center text-xs shadow-md transition cursor-pointer"
                                    title="Remove photo"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}

                              {/* Selected Local Photos */}
                              {selectedMobilePhotoFiles.map((file, idx) => (
                                <div key={`selected-img-${idx}`} className="relative aspect-square rounded-xl overflow-hidden border border-cyan-500 bg-slate-950 group">
                                  {mobilePhotoPreviewUrls[idx] ? (
                                    <img src={mobilePhotoPreviewUrls[idx]} alt={file.name} className="w-full h-full object-cover" />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center bg-slate-900">
                                      <ImageIcon className="w-6 h-6 text-cyan-400" />
                                    </div>
                                  )}
                                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent p-1.5">
                                    <p className="text-[9px] font-bold text-white truncate">{file.name}</p>
                                    <div className="flex items-center justify-between text-[8px] text-cyan-300 font-mono">
                                      <span>{formatMediaSize(file.size)}</span>
                                      <span className="font-black uppercase text-amber-300">NEW</span>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={isMobileUploading}
                                    onClick={() => handleRemoveSelectedMobilePhoto(idx)}
                                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-rose-600/90 hover:bg-rose-600 text-white flex items-center justify-center text-xs shadow-md transition cursor-pointer"
                                    title="Remove photo"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}

                              {/* Add Photo Buttons if < 4 */}
                              {existingMobileImageUrls.length + selectedMobilePhotoFiles.length < 4 && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isMobileUploading}
                                    onClick={() => mobilePhotoInputRef.current?.click()}
                                    className="aspect-square rounded-xl border-2 border-dashed border-slate-700 hover:border-amber-400 bg-slate-900/60 flex flex-col items-center justify-center gap-1.5 text-slate-400 hover:text-amber-300 transition cursor-pointer p-2 disabled:opacity-50"
                                  >
                                    <Upload className="w-5 h-5 text-amber-400" />
                                    <span className="text-[10px] font-black uppercase text-center">Gallery Photos</span>
                                    <span className="text-[8px] text-slate-500">Max 10MB</span>
                                  </button>

                                  <button
                                    type="button"
                                    disabled={isMobileUploading}
                                    onClick={() => mobileCameraInputRef.current?.click()}
                                    className="aspect-square rounded-xl border-2 border-dashed border-slate-700 hover:border-cyan-400 bg-slate-900/60 flex flex-col items-center justify-center gap-1.5 text-slate-400 hover:text-cyan-300 transition cursor-pointer p-2 disabled:opacity-50"
                                  >
                                    <Camera className="w-5 h-5 text-cyan-400" />
                                    <span className="text-[10px] font-black uppercase text-center">Open Camera</span>
                                    <span className="text-[8px] text-slate-500">Snap Photo</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          {/* 2. PRODUCT VIDEO GALLERY PICKER (0-4 Videos) */}
                          <div className="space-y-2 pt-2 border-t border-slate-800">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-black text-cyan-300 flex items-center gap-1.5 uppercase">
                                <Film className="w-3.5 h-3.5 text-cyan-400" />
                                Product Videos (Optional, Max 4)
                              </label>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {existingMobileVideoUrls.length + selectedMobileVideoFiles.length} / 4 videos
                              </span>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                              {/* Existing Remote Videos */}
                              {existingMobileVideoUrls.map((url, idx) => (
                                <div key={`existing-vid-${idx}`} className="relative aspect-square rounded-xl overflow-hidden border border-cyan-500/50 bg-slate-950 group flex items-center justify-center">
                                  <video src={url} className="w-full h-full object-cover" />
                                  <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-cyan-500/80 text-slate-950">
                                    SAVED
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isMobileUploading}
                                    onClick={() => handleRemoveExistingMobileVideo(idx)}
                                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-rose-600/90 hover:bg-rose-600 text-white flex items-center justify-center text-xs shadow-md transition cursor-pointer"
                                    title="Remove video"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}

                              {/* Selected Local Videos */}
                              {selectedMobileVideoFiles.map((file, idx) => (
                                <div key={`selected-vid-${idx}`} className="relative aspect-square rounded-xl overflow-hidden border border-cyan-400 bg-slate-950 p-2 flex flex-col justify-between">
                                  <div className="flex items-center justify-center flex-1">
                                    <Film className="w-7 h-7 text-cyan-400" />
                                  </div>
                                  <div className="bg-slate-900/90 rounded p-1 space-y-0.5">
                                    <p className="text-[9px] font-bold text-white truncate">{file.name}</p>
                                    <div className="flex items-center justify-between text-[8px] text-cyan-300 font-mono">
                                      <span>{formatMediaSize(file.size)}</span>
                                      <span className="font-black uppercase text-amber-300">NEW</span>
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={isMobileUploading}
                                    onClick={() => handleRemoveSelectedMobileVideo(idx)}
                                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-rose-600/90 hover:bg-rose-600 text-white flex items-center justify-center text-xs shadow-md transition cursor-pointer"
                                    title="Remove video"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}

                              {/* Add Video Button if < 4 */}
                              {existingMobileVideoUrls.length + selectedMobileVideoFiles.length < 4 && (
                                <button
                                  type="button"
                                  disabled={isMobileUploading}
                                  onClick={() => mobileVideoInputRef.current?.click()}
                                  className="aspect-square rounded-xl border-2 border-dashed border-slate-700 hover:border-cyan-400 bg-slate-900/60 flex flex-col items-center justify-center gap-1.5 text-slate-400 hover:text-cyan-300 transition cursor-pointer p-2 disabled:opacity-50"
                                >
                                  <Film className="w-5 h-5 text-cyan-400" />
                                  <span className="text-[10px] font-black uppercase text-center">Add Video</span>
                                  <span className="text-[8px] text-slate-500">Max 50MB</span>
                                </button>
                              )}
                            </div>
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-slate-400 uppercase">Description &amp; Specifications Summary</label>
                            <textarea
                              rows={3}
                              placeholder="Detailed smartphone specifications, display, processor, battery, etc."
                              value={mobileForm.description}
                              onChange={(e) => setMobileForm({ ...mobileForm, description: e.target.value })}
                              className="w-full mt-1 bg-[#091122] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
                            />
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <label className="flex items-center gap-2 text-xs text-white font-bold cursor-pointer">
                              <input
                                type="checkbox"
                                checked={mobileForm.isActive}
                                onChange={(e) => setMobileForm({ ...mobileForm, isActive: e.target.checked })}
                                className="rounded border-slate-700"
                              />
                              Publish Immediately (Visible on Home &amp; Catalog)
                            </label>
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                            <button
                              type="button"
                              disabled={isMobileUploading}
                              onClick={() => setIsMobileModalOpen(false)}
                              className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-slate-300 hover:text-white cursor-pointer disabled:opacity-50"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={isMobileUploading}
                              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              {isMobileUploading ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Uploading Media...</span>
                                </>
                              ) : (
                                <>
                                  <Save className="w-3.5 h-3.5" />
                                  <span>{editingMobileId ? 'Update Smartphone' : 'Publish Smartphone'}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSaveSettings} className="space-y-3">

              {/* Program Master Status */}
              {(!rewardsSubTabsMode || rewardsSubTab === 'welcome') && (
              <div className="p-3 rounded-xl bg-[#050a14] border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-white">Rewards Program Master Status</span>
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.rewardsEnabled}
                      onChange={(e) =>
                        setSettings({ ...settings, rewardsEnabled: e.target.checked })
                      }
                      className="rounded border-slate-700"
                    />
                    Enabled
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400">Welcome Bonus Coins</label>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={settings.welcomeBonusCoins}
                      onChange={(e) =>
                        setSettings({ ...settings, welcomeBonusCoins: Number(e.target.value) || 0 })
                      }
                      className="w-full mt-0.5 bg-[#091122] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-400">Daily Base Check-In Coins</label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={settings.dailyCheckinCoins}
                      onChange={(e) =>
                        setSettings({ ...settings, dailyCheckinCoins: Number(e.target.value) || 1 })
                      }
                      className="w-full mt-0.5 bg-[#091122] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
              )}

              {/* Economy & Anti-Inflation Daily Caps */}
              {(!rewardsSubTabsMode || rewardsSubTab === 'limits') && (
              <div className="p-3 rounded-xl bg-[#050a14] border border-slate-800 space-y-2.5">
                <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5" /> Economy &amp; Anti-Inflation Daily Caps
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-400">
                    Global Daily Earn Cap (25–5000 coins/day)
                  </label>
                  <input
                    type="number"
                    min={REWARD_VALIDATION_LIMITS.globalDailyEarnCap.min}
                    max={REWARD_VALIDATION_LIMITS.globalDailyEarnCap.max}
                    value={settings.economyConfig?.globalDailyEarnCap ?? 700}
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      setSettings({
                        ...settings,
                        economyConfig: {
                          ...settings.economyConfig,
                          globalDailyEarnCap: Number.isFinite(parsed) ? Math.round(parsed) : 0,
                          sourceDailyCaps: settings.economyConfig?.sourceDailyCaps || {
                            checkin: 150,
                            game: 400,
                            mission: 200,
                            achievement: 500,
                          },
                        },
                      });
                    }}
                    className="w-full mt-0.5 bg-[#091122] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-amber-300 font-bold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] text-slate-400">Check-in Cap (10–2000)</label>
                    <input
                      type="number"
                      min={REWARD_VALIDATION_LIMITS.sourceDailyCaps.checkin.min}
                      max={REWARD_VALIDATION_LIMITS.sourceDailyCaps.checkin.max}
                      value={settings.economyConfig?.sourceDailyCaps?.checkin ?? 150}
                      onChange={(e) => {
                        const parsed = Number(e.target.value);
                        setSettings({
                          ...settings,
                          economyConfig: {
                            ...settings.economyConfig,
                            sourceDailyCaps: {
                              ...settings.economyConfig.sourceDailyCaps,
                              checkin: Number.isFinite(parsed) ? Math.round(parsed) : 0,
                            },
                          },
                        });
                      }}
                      className="w-full bg-[#091122] border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">Arcade Games Cap (10–2000)</label>
                    <input
                      type="number"
                      min={REWARD_VALIDATION_LIMITS.sourceDailyCaps.game.min}
                      max={REWARD_VALIDATION_LIMITS.sourceDailyCaps.game.max}
                      value={settings.economyConfig?.sourceDailyCaps?.game ?? 400}
                      onChange={(e) => {
                        const parsed = Number(e.target.value);
                        setSettings({
                          ...settings,
                          economyConfig: {
                            ...settings.economyConfig,
                            sourceDailyCaps: {
                              ...settings.economyConfig.sourceDailyCaps,
                              game: Number.isFinite(parsed) ? Math.round(parsed) : 0,
                            },
                          },
                        });
                      }}
                      className="w-full bg-[#091122] border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">Missions Cap (10–2000)</label>
                    <input
                      type="number"
                      min={REWARD_VALIDATION_LIMITS.sourceDailyCaps.mission.min}
                      max={REWARD_VALIDATION_LIMITS.sourceDailyCaps.mission.max}
                      value={settings.economyConfig?.sourceDailyCaps?.mission ?? 200}
                      onChange={(e) => {
                        const parsed = Number(e.target.value);
                        setSettings({
                          ...settings,
                          economyConfig: {
                            ...settings.economyConfig,
                            sourceDailyCaps: {
                              ...settings.economyConfig.sourceDailyCaps,
                              mission: Number.isFinite(parsed) ? Math.round(parsed) : 0,
                            },
                          },
                        });
                      }}
                      className="w-full bg-[#091122] border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">Achievements Cap (10–3000)</label>
                    <input
                      type="number"
                      min={REWARD_VALIDATION_LIMITS.sourceDailyCaps.achievement.min}
                      max={REWARD_VALIDATION_LIMITS.sourceDailyCaps.achievement.max}
                      value={settings.economyConfig?.sourceDailyCaps?.achievement ?? 500}
                      onChange={(e) => {
                        const parsed = Number(e.target.value);
                        setSettings({
                          ...settings,
                          economyConfig: {
                            ...settings.economyConfig,
                            sourceDailyCaps: {
                              ...settings.economyConfig.sourceDailyCaps,
                              achievement: Number.isFinite(parsed) ? Math.round(parsed) : 0,
                            },
                          },
                        });
                      }}
                      className="w-full bg-[#091122] border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
              )}

              {/* Streak Configuration */}
              {(!rewardsSubTabsMode || rewardsSubTab === 'streak') && (
              <div className="p-3 rounded-xl bg-[#050a14] border border-slate-800 space-y-2.5">
                <div className="text-xs font-black text-amber-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Progressive Streak &amp; Timezone
                  </span>
                  <label className="flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.streakConfig?.useProgressiveSchedule ?? true}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          streakConfig: {
                            ...settings.streakConfig,
                            useProgressiveSchedule: e.target.checked,
                          },
                        })
                      }
                    />
                    Progressive
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] text-slate-400">Timezone</label>
                    <input
                      type="text"
                      value={settings.streakConfig?.timezone || 'Asia/Karachi'}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          streakConfig: {
                            ...settings.streakConfig,
                            timezone: e.target.value || 'Asia/Karachi',
                          },
                        })
                      }
                      className="w-full bg-[#091122] border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">Day 7 Bonus</label>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={settings.streakConfig?.day7BonusCoins ?? 50}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          streakConfig: {
                            ...settings.streakConfig,
                            day7BonusCoins: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-full bg-[#091122] border border-slate-700 rounded-lg px-2 py-1 text-xs text-amber-300 font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">Grace Days (0–3)</label>
                    <input
                      type="number"
                      min={REWARD_VALIDATION_LIMITS.graceDays.min}
                      max={REWARD_VALIDATION_LIMITS.graceDays.max}
                      value={settings.streakConfig?.graceDays ?? 1}
                      onChange={(e) => {
                        const parsed = Number(e.target.value);
                        setSettings({
                          ...settings,
                          streakConfig: {
                            ...settings.streakConfig,
                            graceDays: Number.isFinite(parsed)
                              ? Math.max(
                                  REWARD_VALIDATION_LIMITS.graceDays.min,
                                  Math.min(REWARD_VALIDATION_LIMITS.graceDays.max, Math.round(parsed))
                                )
                              : 0,
                          },
                        });
                      }}
                      className="w-full bg-[#091122] border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-slate-400">Missed Day Policy</label>
                    <select
                      value={
                        settings.streakConfig?.missedDayResetPolicy === 'reset_to_1'
                          ? 'reset_to_day_1'
                          : settings.streakConfig?.missedDayResetPolicy || 'decrement_by_one'
                      }
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          streakConfig: {
                            ...settings.streakConfig,
                            missedDayResetPolicy: e.target.value as any,
                          },
                        })
                      }
                      className="w-full bg-[#091122] border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                    >
                      <option value="decrement_by_one">Decrement by 1</option>
                      <option value="reset_to_day_1">Reset to 1 (Day 1)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-slate-400">
                    7-Day Schedule Coins (Days 1–7 comma-separated)
                  </label>
                  <input
                    type="text"
                    value={streakScheduleDraft}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setStreakScheduleDraft(raw);
                      const vals = raw
                        .split(',')
                        .map((v) => Number(v.trim()))
                        .filter((v) => Number.isInteger(v) && v >= 1 && v <= 1000);
                      if (vals.length === 7) {
                        setSettings({
                          ...settings,
                          streakConfig: {
                            ...settings.streakConfig,
                            schedule: vals,
                          },
                        });
                        setSettingsError(null);
                      }
                    }}
                    className="w-full mt-0.5 bg-[#091122] border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-amber-300 font-mono"
                  />
                </div>
              </div>
              )}

              {/* Mini-Games Configuration */}
              {(!rewardsSubTabsMode || rewardsSubTab === 'games') && (
              <div className="p-3 rounded-xl bg-[#050a14] border border-slate-800 space-y-2">
                <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                  <Gamepad2 className="w-3.5 h-3.5" /> KING Arcade 5 Games Limits
                </div>

                {/* Spin */}
                <div className="p-2 rounded-lg bg-[#091122] border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label className="flex items-center gap-2 font-bold text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.games.spin.enabled}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            games: {
                              ...settings.games,
                              spin: { ...settings.games.spin, enabled: e.target.checked },
                            },
                          })
                        }
                      />
                      Lucky Spin
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-400">Plays/Day:</span>
                      <input
                        type="number"
                        min={1}
                        max={25}
                        value={settings.games.spin.maxDailyPlays}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            games: {
                              ...settings.games,
                              spin: { ...settings.games.spin, maxDailyPlays: Number(e.target.value) || 1 },
                            },
                          })
                        }
                        className="w-12 bg-[#050a14] border border-slate-700 rounded px-1.5 py-0.5 text-xs text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Quiz & Puzzle */}
                {(['quiz', 'puzzle'] as const).map((gKey) => (
                  <div
                    key={gKey}
                    className="p-2 rounded-lg bg-[#091122] border border-slate-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <label className="flex items-center gap-2 font-bold text-white cursor-pointer capitalize">
                      <input
                        type="checkbox"
                        checked={settings.games[gKey].enabled}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            games: {
                              ...settings.games,
                              [gKey]: { ...settings.games[gKey], enabled: e.target.checked },
                            },
                          })
                        }
                      />
                      KING {gKey}
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="text-[10px] text-slate-400 flex items-center gap-1">
                        Plays:
                        <input
                          type="number"
                          min={1}
                          max={25}
                          value={settings.games[gKey].maxDailyPlays}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              games: {
                                ...settings.games,
                                [gKey]: { ...settings.games[gKey], maxDailyPlays: Number(e.target.value) || 1 },
                              },
                            })
                          }
                          className="w-12 bg-[#050a14] border border-slate-700 rounded px-1.5 py-0.5 text-xs text-white"
                        />
                      </label>
                      <label className="text-[10px] text-slate-400 flex items-center gap-1">
                        Coins:
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={settings.games[gKey].rewardCoins}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              games: {
                                ...settings.games,
                                [gKey]: { ...settings.games[gKey], rewardCoins: Number(e.target.value) || 1 },
                              },
                            })
                          }
                          className="w-14 bg-[#050a14] border border-slate-700 rounded px-1.5 py-0.5 text-xs text-amber-300 font-bold"
                        />
                      </label>
                    </div>
                  </div>
                ))}

                {/* Scratch & Win */}
                {settings.games.scratch && (
                  <div className="p-2 rounded-lg bg-[#091122] border border-slate-800 flex items-center justify-between gap-2 text-xs">
                    <label className="flex items-center gap-2 font-bold text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.games.scratch.enabled}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            games: {
                              ...settings.games,
                              scratch: { ...settings.games.scratch, enabled: e.target.checked },
                            },
                          })
                        }
                      />
                      Scratch &amp; Win (3x3)
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="text-[10px] text-slate-400 flex items-center gap-1">
                        Plays:
                        <input
                          type="number"
                          min={1}
                          max={25}
                          value={settings.games.scratch.maxDailyPlays}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              games: {
                                ...settings.games,
                                scratch: { ...settings.games.scratch, maxDailyPlays: Number(e.target.value) || 1 },
                              },
                            })
                          }
                          className="w-12 bg-[#050a14] border border-slate-700 rounded px-1.5 py-0.5 text-xs text-white"
                        />
                      </label>
                      <label className="text-[10px] text-slate-400 flex items-center gap-1">
                        Max:
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={settings.games.scratch.maxCoins}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              games: {
                                ...settings.games,
                                scratch: { ...settings.games.scratch, maxCoins: Number(e.target.value) || 1 },
                              },
                            })
                          }
                          className="w-14 bg-[#050a14] border border-slate-700 rounded px-1.5 py-0.5 text-xs text-amber-300 font-bold"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Memory Match */}
                {settings.games.memory && (
                  <div className="p-2 rounded-lg bg-[#091122] border border-slate-800 flex items-center justify-between gap-2 text-xs">
                    <label className="flex items-center gap-2 font-bold text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.games.memory.enabled}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            games: {
                              ...settings.games,
                              memory: { ...settings.games.memory, enabled: e.target.checked },
                            },
                          })
                        }
                      />
                      Memory Match (12 cards)
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="text-[10px] text-slate-400 flex items-center gap-1">
                        Plays:
                        <input
                          type="number"
                          min={1}
                          max={25}
                          value={settings.games.memory.maxDailyPlays}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              games: {
                                ...settings.games,
                                memory: { ...settings.games.memory, maxDailyPlays: Number(e.target.value) || 1 },
                              },
                            })
                          }
                          className="w-12 bg-[#050a14] border border-slate-700 rounded px-1.5 py-0.5 text-xs text-white"
                        />
                      </label>
                      <label className="text-[10px] text-slate-400 flex items-center gap-1">
                        Coins:
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={settings.games.memory.rewardCoins}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              games: {
                                ...settings.games,
                                memory: { ...settings.games.memory, rewardCoins: Number(e.target.value) || 1 },
                              },
                            })
                          }
                          className="w-14 bg-[#050a14] border border-slate-700 rounded px-1.5 py-0.5 text-xs text-amber-300 font-bold"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
              )}

              {/* VIP Settings & Downgrade Policy */}
              {settings.vipConfig && (!rewardsSubTabsMode || rewardsSubTab === 'vip') && (
                <div className="p-3 rounded-xl bg-[#050a14] border border-slate-800 space-y-2.5">
                  <div className="text-xs font-black text-amber-300 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5" /> VIP Loyalty Program Settings
                    </span>
                    <label className="flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.vipConfig.enabled}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            vipConfig: { ...settings.vipConfig, enabled: e.target.checked },
                          })
                        }
                      />
                      Enabled
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="text-[10px] text-slate-400">Downgrade Policy</label>
                      <select
                        value={settings.vipConfig.downgradePolicy || 'never'}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            vipConfig: {
                              ...settings.vipConfig,
                              downgradePolicy: e.target.value as any,
                            },
                          })
                        }
                        className="w-full bg-[#091122] border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                      >
                        <option value="never">Never Downgrade (Lifetime Peak)</option>
                        <option value="recalculate_on_refund">Recalculate on Refund</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400">Max Multiplier Cap (0–25%)</label>
                      <input
                        type="number"
                        min={0}
                        max={25}
                        value={settings.vipConfig.maxMultiplierPercent ?? 25}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          setSettings({
                            ...settings,
                            vipConfig: {
                              ...settings.vipConfig,
                              maxMultiplierPercent: Number.isFinite(parsed)
                                ? Math.max(0, Math.min(25, Math.round(parsed)))
                                : 0,
                            },
                          });
                        }}
                        className="w-full bg-[#091122] border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="text-[10px] font-black text-slate-400 uppercase">
                      Tier Minimum Spend (PKR) &amp; Multiplier
                    </div>
                    {(['silver', 'gold', 'platinum', 'diamond'] as const).map((tKey) => {
                      const tier = settings.vipConfig?.tiers?.[tKey];
                      if (!tier) return null;
                      return (
                        <div
                          key={tKey}
                          className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 p-1.5 rounded-lg bg-[#091122] border border-slate-800 text-xs"
                        >
                          <span className="font-bold text-white capitalize w-20">{tier.label}</span>
                          <div className="flex items-center gap-2 flex-wrap">
                            <label className="text-[10px] text-slate-400 flex items-center gap-1">
                              Spend:
                              <input
                                type="number"
                                min={100}
                                max={10000000}
                                value={tier.minSpend}
                                onChange={(e) =>
                                  setSettings({
                                    ...settings,
                                    vipConfig: {
                                      ...settings.vipConfig,
                                      tiers: {
                                        ...settings.vipConfig.tiers,
                                        [tKey]: { ...tier, minSpend: Math.max(0, Number(e.target.value) || 0) },
                                      },
                                    },
                                  })
                                }
                                className="w-20 bg-[#050a14] border border-slate-700 rounded px-1.5 py-0.5 text-xs text-white text-right"
                              />
                            </label>
                            <label className="text-[10px] text-slate-400 flex items-center gap-1">
                              Bonus %:
                              <input
                                type="number"
                                min={0}
                                max={25}
                                value={tier.multiplierPercent}
                                onChange={(e) => {
                                  const parsed = Number(e.target.value);
                                  setSettings({
                                    ...settings,
                                    vipConfig: {
                                      ...settings.vipConfig,
                                      tiers: {
                                        ...settings.vipConfig.tiers,
                                        [tKey]: {
                                          ...tier,
                                          multiplierPercent: Number.isFinite(parsed)
                                            ? Math.max(0, Math.min(25, Math.round(parsed)))
                                            : 0,
                                        },
                                      },
                                    },
                                  });
                                }}
                                className="w-12 bg-[#050a14] border border-slate-700 rounded px-1.5 py-0.5 text-xs text-amber-300 font-bold text-right"
                              />
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Redeem Catalog Tiers */}
              {(!rewardsSubTabsMode || rewardsSubTab === 'redeem') && (
              <div className="p-3 rounded-xl bg-[#050a14] border border-slate-800 space-y-2">
                <div className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                  <Ticket className="w-3.5 h-3.5" /> Redeem Catalog Tiers
                </div>
                <div className="space-y-2">
                  {Object.values(settings.rewardsCatalog).map((r) => (
                    <div
                      key={r.id}
                      className="text-xs bg-[#091122] p-2.5 rounded-lg border border-slate-800 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={r.enabled}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                rewardsCatalog: {
                                  ...settings.rewardsCatalog,
                                  [r.id]: { ...r, enabled: e.target.checked },
                                },
                              })
                            }
                          />
                          <span className="font-bold text-white truncate">{r.title}</span>
                        </label>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <span className="text-[10px] text-slate-400">Cost (Coins)</span>
                          <input
                            type="number"
                            min={10}
                            max={100000}
                            value={r.cost}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                rewardsCatalog: {
                                  ...settings.rewardsCatalog,
                                  [r.id]: { ...r, cost: Number(e.target.value) || 10 },
                                },
                              })
                            }
                            className="w-full bg-[#050a14] border border-slate-700 rounded px-2 py-1 text-xs text-emerald-300 font-bold"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400">Min Order (Rs.)</span>
                          <input
                            type="number"
                            min={0}
                            max={1000000}
                            value={r.minOrderAmount ?? 0}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                rewardsCatalog: {
                                  ...settings.rewardsCatalog,
                                  [r.id]: { ...r, minOrderAmount: Math.max(0, Number(e.target.value) || 0) },
                                },
                              })
                            }
                            className="w-full bg-[#050a14] border border-slate-700 rounded px-2 py-1 text-xs text-cyan-300 font-bold"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400">Valid (Days)</span>
                          <input
                            type="number"
                            min={1}
                            max={365}
                            value={r.expiryDays ?? 30}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                rewardsCatalog: {
                                  ...settings.rewardsCatalog,
                                  [r.id]: { ...r, expiryDays: Math.max(1, Number(e.target.value) || 30) },
                                },
                              })
                            }
                            className="w-full bg-[#050a14] border border-slate-700 rounded px-2 py-1 text-xs text-amber-300 font-bold"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              )}

              {/* Missions Configuration */}
              {settings.missions && (!rewardsSubTabsMode || rewardsSubTab === 'missions') && (
                <div className="p-3 rounded-xl bg-[#050a14] border border-slate-800 space-y-2">
                  <div className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5" /> Daily &amp; Weekly Missions ({Object.keys(settings.missions).length})
                  </div>
                  <div className="space-y-2">
                    {Object.entries(settings.missions).map(([mKey, m]) => (
                      <div
                        key={mKey}
                        className="p-2.5 rounded-lg bg-[#091122] border border-slate-800 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(m.enabled)}
                              onChange={(e) =>
                                setSettings({
                                  ...settings,
                                  missions: {
                                    ...settings.missions,
                                    [mKey]: { ...m, enabled: e.target.checked },
                                  },
                                })
                              }
                            />
                            <span className="font-bold text-white truncate">{m.title}</span>
                          </label>
                          <span className="text-[10px] font-mono text-slate-400 uppercase shrink-0">
                            {m.period || 'daily'}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div className="sm:col-span-2">
                            <span className="text-[10px] text-slate-400">Description</span>
                            <input
                              type="text"
                              maxLength={REWARD_VALIDATION_LIMITS.descriptionMaxLength}
                              value={m.desc}
                              onChange={(e) =>
                                setSettings({
                                  ...settings,
                                  missions: {
                                    ...settings.missions,
                                    [mKey]: { ...m, desc: e.target.value },
                                  },
                                })
                              }
                              className="w-full bg-[#050a14] border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400">Reward Coins (1–500)</span>
                            <input
                              type="number"
                              min={1}
                              max={500}
                              value={m.coins}
                              onChange={(e) =>
                                setSettings({
                                  ...settings,
                                  missions: {
                                    ...settings.missions,
                                    [mKey]: { ...m, coins: Math.max(1, Number(e.target.value) || 1) },
                                  },
                                })
                              }
                              className="w-full bg-[#050a14] border border-slate-700 rounded px-2 py-1 text-xs text-amber-300 font-bold tabular-nums"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Achievements Configuration */}
              {settings.achievements && (!rewardsSubTabsMode || rewardsSubTab === 'achievements') && (
                <div className="p-3 rounded-xl bg-[#050a14] border border-slate-800 space-y-2">
                  <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Milestone Achievements ({Object.keys(settings.achievements).length})
                  </div>
                  <div className="space-y-2">
                    {Object.entries(settings.achievements).map(([aKey, a]) => (
                      <div
                        key={aKey}
                        className="p-2.5 rounded-lg bg-[#091122] border border-slate-800 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(a.enabled)}
                              onChange={(e) =>
                                setSettings({
                                  ...settings,
                                  achievements: {
                                    ...settings.achievements,
                                    [aKey]: { ...a, enabled: e.target.checked },
                                  },
                                })
                              }
                            />
                            <span className="font-bold text-white truncate">{a.title}</span>
                          </label>
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">
                            {a.metric}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <span className="text-[10px] text-slate-400">Description</span>
                            <input
                              type="text"
                              maxLength={REWARD_VALIDATION_LIMITS.descriptionMaxLength}
                              value={a.desc}
                              onChange={(e) =>
                                setSettings({
                                  ...settings,
                                  achievements: {
                                    ...settings.achievements,
                                    [aKey]: { ...a, desc: e.target.value },
                                  },
                                })
                              }
                              className="w-full bg-[#050a14] border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400">Target</span>
                            <input
                              type="number"
                              min={1}
                              max={1000000}
                              value={a.target}
                              onChange={(e) =>
                                setSettings({
                                  ...settings,
                                  achievements: {
                                    ...settings.achievements,
                                    [aKey]: { ...a, target: Math.max(1, Number(e.target.value) || 1) },
                                  },
                                })
                              }
                              className="w-full bg-[#050a14] border border-slate-700 rounded px-2 py-1 text-xs text-cyan-300 font-bold tabular-nums"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400">Reward Coins</span>
                            <input
                              type="number"
                              min={1}
                              max={2000}
                              value={a.rewardCoins}
                              onChange={(e) =>
                                setSettings({
                                  ...settings,
                                  achievements: {
                                    ...settings.achievements,
                                    [aKey]: { ...a, rewardCoins: Math.max(1, Number(e.target.value) || 1) },
                                  },
                                })
                              }
                              className="w-full bg-[#050a14] border border-slate-700 rounded px-2 py-1 text-xs text-amber-300 font-bold tabular-nums"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {settingsError && (
                <div className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200 font-bold">
                  {settingsError}
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving || !savedSettingsSnapshot}
                  onClick={handleDiscardSettings}
                  className="px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-110 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Save All Reward Settings</span>
                </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* ==================================================================== */}
          {/* TAB 2: VERIFIED WHATSAPP ORDERS & ORDER LIFECYCLE CONTROLS         */}
          {/* ==================================================================== */}
          {activeTab === 'orders' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <div>
                  <span className="font-bold">Strict Order Verification Rule: </span>
                  WhatsApp link click alone NEVER verifies a purchase. Only manually clicking &quot;Confirm Paid&quot; below after verifying payment in your bank/easypaisa ledger credits the customer&apos;s VIP spend.
                </div>
              </div>

              {/* Order Filter Bar */}
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
                {(['all', 'pending_whatsapp', 'confirmed', 'cancelled', 'refunded', 'reservation_expired'] as const).map((statusKey) => (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => setOrderFilter(statusKey)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase cursor-pointer shrink-0 transition ${
                      orderFilter === statusKey
                        ? 'bg-amber-500/20 border border-amber-400/60 text-amber-200'
                        : 'bg-[#050a14] border border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {statusKey.replace('_', ' ')}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {filteredOrders.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6 bg-[#050a14] rounded-xl border border-slate-800">
                    No orders match this status filter.
                  </p>
                ) : (
                  filteredOrders.map((o) => {
                    const isProcessing = orderActionLoading === o.orderRef;
                    return (
                      <div
                        key={o.id}
                        className="p-3 rounded-xl bg-[#050a14] border border-slate-800 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-black text-amber-300 flex items-center gap-1.5">
                            <ShoppingBag className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                            {o.orderRef}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                              o.status === 'confirmed'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : o.status === 'pending_whatsapp'
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                  : o.status === 'cancelled'
                                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                    : o.status === 'refunded'
                                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                      : 'bg-neutral-800 text-slate-400'
                            }`}
                          >
                            {o.status.replace('_', ' ')}
                          </span>
                        </div>

                        <div className="text-[11px] text-white font-medium">{o.itemSummary}</div>

                        <div className="text-[10px] text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span>Customer: {o.uidPrefix}...</span>
                          <span>Subtotal: Rs.{o.subtotal.toLocaleString()}</span>
                          {o.couponCode && (
                            <span className="text-cyan-300 font-mono">
                              Coupon {o.couponCode} (-Rs.{o.discountAmount.toLocaleString()})
                            </span>
                          )}
                          <span className="font-black text-emerald-300">
                            Payable: Rs.{o.finalTotal.toLocaleString()}
                          </span>
                          {o.refundedAmount && o.refundedAmount > 0 ? (
                            <span className="text-purple-300 font-bold">
                              Refunded: Rs.{o.refundedAmount.toLocaleString()}
                            </span>
                          ) : null}
                          {o.vipCounted && (
                            <span className="text-amber-300 font-bold flex items-center gap-0.5">
                              <Crown className="w-2.5 h-2.5" /> VIP Spend Counted
                            </span>
                          )}
                        </div>

                        {o.verifiedAt && (
                          <div className="text-[9px] text-slate-500">
                            Verified by: {o.verifiedBy || 'Admin'} at {new Date(o.verifiedAt).toLocaleString()}
                            {o.verifiedNote ? ` • Note: ${o.verifiedNote}` : ''}
                          </div>
                        )}

                        {/* Order Verification Controls */}
                        {o.status === 'pending_whatsapp' && (
                          <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                            <input
                              type="text"
                              placeholder="Optional audit verification note..."
                              value={orderActionNote[o.orderRef] || ''}
                              onChange={(e) =>
                                setOrderActionNote({
                                  ...orderActionNote,
                                  [o.orderRef]: e.target.value,
                                })
                              }
                              className="w-full bg-[#091122] border border-slate-700 rounded px-2 py-1 text-[11px] text-white"
                            />
                            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                              <button
                                type="button"
                                disabled={isProcessing}
                                onClick={() => requestOrderVerification(o, 'confirm_paid')}
                                className="flex-1 py-1.5 px-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                              >
                                {isProcessing ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                                Confirm Paid &amp; Add VIP Spend
                              </button>
                              <button
                                type="button"
                                disabled={isProcessing}
                                onClick={() => requestOrderVerification(o, 'cancel')}
                                className="py-1.5 px-2.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                              >
                                <XCircle className="w-3 h-3" />
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Refund option for confirmed orders */}
                        {o.status === 'confirmed' && (
                          <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                              <input
                                type="number"
                                min={o.finalTotal === 0 ? 0 : 1}
                                max={o.finalTotal}
                                placeholder={`Refund (max Rs.${o.finalTotal})`}
                                value={orderRefundAmount[o.orderRef] ?? o.finalTotal}
                                onChange={(e) => {
                                  const parsed = Number(e.target.value);
                                  setOrderRefundAmount({
                                    ...orderRefundAmount,
                                    [o.orderRef]: Number.isFinite(parsed) ? Math.round(parsed) : 0,
                                  });
                                }}
                                className="w-full sm:w-32 bg-[#091122] border border-slate-700 rounded px-2 py-1 text-[11px] text-purple-300 font-bold"
                              />
                              <input
                                type="text"
                                placeholder="Audit note for refund reason..."
                                value={orderActionNote[o.orderRef] || ''}
                                onChange={(e) =>
                                  setOrderActionNote({
                                    ...orderActionNote,
                                    [o.orderRef]: e.target.value,
                                  })
                                }
                                className="flex-1 bg-[#091122] border border-slate-700 rounded px-2 py-1 text-[11px] text-white"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => requestOrderVerification(o, 'refund')}
                              className="w-full py-1.5 px-2 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-300 font-bold text-[10px] flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                            >
                              {isProcessing ? <Loader2 className="w-3 h-3 animate-spin" /> : <DollarSign className="w-3 h-3" />}
                              Process Verified Refund (Deducts VIP Spend)
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ==================================================================== */}
          {/* TAB 3: VIP PROFILES & MANUAL VIP TIER OVERRIDE                     */}
          {/* ==================================================================== */}
          {activeTab === 'vip' && (
            <div className="space-y-3">
              {/* Manual VIP Override Form */}
              <form onSubmit={handleVipOverrideSubmit} className="p-3 rounded-xl bg-[#050a14] border border-slate-800 space-y-2.5">
                <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5" /> Manual VIP Tier Override
                </div>
                <p className="text-[10px] text-slate-400">
                  Instantly set or remove a customer&apos;s VIP tier. Requires a non-empty audit reason.
                </p>

                <div className="space-y-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400">Target User UID</label>
                    <input
                      type="text"
                      placeholder="e.g. alice_uid_123 or paste customer UID"
                      value={vipOverrideUid}
                      onChange={(e) => setVipOverrideUid(e.target.value)}
                      className="w-full mt-0.5 bg-[#091122] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400">Target VIP Tier</label>
                      <select
                        value={vipOverrideTier}
                        onChange={(e) => setVipOverrideTier(e.target.value as any)}
                        className="w-full mt-0.5 bg-[#091122] border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white capitalize font-bold"
                      >
                        <option value="auto">Auto (Reset to spend calculation)</option>
                        <option value="bronze">Bronze</option>
                        <option value="silver">Silver</option>
                        <option value="gold">Gold</option>
                        <option value="platinum">Platinum</option>
                        <option value="diamond">Diamond</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-400">Mandatory Audit Reason</label>
                      <input
                        type="text"
                        placeholder="e.g. VIP Influencer, Customer service upgrade"
                        value={vipOverrideReason}
                        onChange={(e) => setVipOverrideReason(e.target.value)}
                        className="w-full mt-0.5 bg-[#091122] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={vipOverrideSubmitting}
                    className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {vipOverrideSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>Apply VIP Tier Override</span>
                  </button>
                </div>
              </form>

              {/* VIP Profiles List */}
              <div className="space-y-2">
                <div className="text-xs font-black text-white flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-cyan-400" /> Active VIP Customer Profiles ({vipProfiles.length})
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {vipProfiles.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4 bg-[#050a14] rounded-xl border border-slate-800">
                      No customer VIP profiles recorded yet.
                    </p>
                  ) : (
                    vipProfiles.map((v) => (
                      <div
                        key={v.uid}
                        className="p-2.5 rounded-xl bg-[#050a14] border border-slate-800 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-white text-[11px]">{v.uidPrefix}...</span>
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-amber-500/20 text-amber-300">
                              {v.tierLabel || v.tier}
                            </span>
                            {v.manualOverrideTier && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-cyan-500/20 text-cyan-300">
                                Override: {v.manualOverrideTier}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Verified Spend: Rs.{v.verifiedSpendTotal.toLocaleString()} • Orders: {v.verifiedOrderCount}
                            {v.manualOverrideReason ? ` • &quot;${v.manualOverrideReason}&quot;` : ''}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setVipOverrideUid(v.uid);
                            setVipOverrideTier(v.tier);
                          }}
                          className="px-2 py-1 rounded bg-[#091122] hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300 cursor-pointer"
                        >
                          Select
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================================================================== */}
          {/* TAB 4: MANUAL WALLET COIN ADJUSTMENT                               */}
          {/* ==================================================================== */}
          {activeTab === 'wallet' && (
            <div className="space-y-3">
              <form onSubmit={handleWalletAdjustSubmit} className="p-3 rounded-xl bg-[#050a14] border border-slate-800 space-y-2.5">
                <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5" /> Manual Wallet Coin Adjustment
                </div>
                <p className="text-[10px] text-slate-400">
                  Credit or debit user coins directly. Adjustments are logged to audit records and ledger. Negative balance is automatically prevented.
                </p>

                <div className="space-y-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400">Target Customer UID</label>
                    <input
                      type="text"
                      placeholder="e.g. alice_uid_123 or paste user UID"
                      value={walletAdjustUid}
                      onChange={(e) => setWalletAdjustUid(e.target.value)}
                      className="w-full mt-0.5 bg-[#091122] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400">Coins Amount (+ or -)</label>
                      <input
                        type="number"
                        placeholder="e.g. 250 or -100"
                        value={walletAdjustAmount}
                        onChange={(e) => setWalletAdjustAmount(Number(e.target.value) || 0)}
                        className="w-full mt-0.5 bg-[#091122] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-amber-300 font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400">Audit Reason (min 3 chars)</label>
                      <input
                        type="text"
                        placeholder="e.g. VIP courtesy credit, Fraud reversal"
                        value={walletAdjustReason}
                        onChange={(e) => setWalletAdjustReason(e.target.value)}
                        className="w-full mt-0.5 bg-[#091122] border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={walletAdjustIncludeWeekly}
                        onChange={(e) => setWalletAdjustIncludeWeekly(e.target.checked)}
                        className="rounded border-slate-700"
                      />
                      <span>Include in Weekly Leaderboard Score</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={walletAdjustSubmitting}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {walletAdjustSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>Submit Wallet Adjustment</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ==================================================================== */}
          {/* TAB 5: ISSUED COUPONS & RESERVATIONS                               */}
          {/* ==================================================================== */}
          {activeTab === 'coupons' && (
            <div className="space-y-2">
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
                {(['all', 'active', 'reserved', 'used', 'expired'] as const).map((statusKey) => (
                  <button
                    key={statusKey}
                    type="button"
                    onClick={() => setCouponFilter(statusKey)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase cursor-pointer shrink-0 transition ${
                      couponFilter === statusKey
                        ? 'bg-cyan-500/20 border border-cyan-400/60 text-cyan-200'
                        : 'bg-[#050a14] border border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {statusKey}
                  </button>
                ))}
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {filteredCoupons.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4 bg-[#050a14] rounded-xl border border-slate-800">
                    No matching coupons in this view.
                  </p>
                ) : (
                  filteredCoupons.map((c) => {
                    const orderRefDisplay = c.usedOrderRef || c.reservedOrderRef || c.orderRef;
                    return (
                      <div
                        key={c.id}
                        className="p-2.5 rounded-xl bg-[#050a14] border border-slate-800 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-white truncate">{c.title}</span>
                            {c.status === 'reserved' && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-black uppercase">
                                Reserved
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-amber-300">{c.code}</div>
                          <div className="text-[10px] text-slate-500 truncate">
                            UID: {c.uid.slice(0, 8)}... • {c.cost} coins
                            {(c.minOrderAmount ?? 0) > 0 ? ` • Min Rs.${c.minOrderAmount}` : ''}
                            {orderRefDisplay ? ` • Ref ${orderRefDisplay}` : ''}
                            {c.reservedUntil && c.status === 'reserved'
                              ? ` • Hold until ${new Date(c.reservedUntil).toLocaleTimeString()}`
                              : c.expiresAt
                                ? ` • Exp ${new Date(c.expiresAt).toLocaleDateString()}`
                                : ''}
                          </div>
                        </div>
                        {c.status === 'expired' || c.status === 'used' ? (
                          <span
                            className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase shrink-0 ${
                              c.status === 'expired'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                : 'bg-neutral-800 text-slate-400 border border-neutral-700'
                            }`}
                          >
                            {c.status}
                          </span>
                        ) : (
                          <select
                            aria-label={`Change status for coupon ${c.code}`}
                            value={c.status}
                            disabled={updatingCouponId === c.id}
                            onChange={(e) => {
                              const next = e.target.value;
                              if ((next === 'active' || next === 'used' || next === 'revoked') && next !== c.status) {
                                requestCouponStatusChange(c, next);
                              }
                            }}
                            className="bg-[#091122] border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-bold text-white cursor-pointer shrink-0"
                          >
                            {c.status === 'reserved' && (
                              <option value="reserved" disabled>
                                reserved
                              </option>
                            )}
                            <option value="active">active</option>
                            <option value="used">used</option>
                            <option value="revoked">revoked</option>
                          </select>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ==================================================================== */}
          {/* TAB 6: SECURITY AUDIT LOGS & TRANSACTION LEDGER                    */}
          {/* ==================================================================== */}
          {activeTab === 'audit' && (
            <div className="space-y-3">
              {/* Security Audit Records */}
              <div className="space-y-2">
                <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> Security &amp; Admin Audit Trail ({auditLogs.length})
                </div>

                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {auditLogs.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-3 bg-[#050a14] rounded-xl border border-slate-800">
                      No admin audit logs recorded yet.
                    </p>
                  ) : (
                    auditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-2 rounded-lg bg-[#050a14] border border-slate-800 text-xs space-y-0.5"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono font-bold text-cyan-300 uppercase">{log.action}</span>
                          <span className="text-[10px] text-slate-500">
                            {new Date(log.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          Target: {log.targetType} ({log.targetId || log.targetUid || log.orderRef || 'N/A'})
                          {log.amount !== undefined ? ` • Amount: ${log.amount}` : ''}
                          {log.tier ? ` • Tier: ${log.tier}` : ''}
                        </div>
                        {(log.reason || log.note) && (
                          <div className="text-[10px] text-slate-300 italic">
                            &quot;{log.reason || log.note}&quot; — {log.actorEmail || 'Admin'}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Transactions Ledger */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="text-xs font-black text-white flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-cyan-400" /> Recent Coin Ledger ({transactions.length})
                </div>

                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {transactions.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-4 bg-[#050a14] rounded-xl border border-slate-800">
                      No coin transactions recorded yet.
                    </p>
                  ) : (
                    transactions.map((tx) => (
                      <div
                        key={tx.id}
                        className="p-2.5 rounded-xl bg-[#050a14] border border-slate-800 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate flex items-center gap-1.5">
                            <Activity className="w-3 h-3 text-cyan-400 shrink-0" />
                            <span className="truncate">{tx.title}</span>
                          </div>
                          <div className="text-[10px] text-slate-500">
                            UID: {tx.uid.slice(0, 8)}... • {tx.type} • {new Date(tx.createdAt).toLocaleTimeString()}
                          </div>
                        </div>
                        <span
                          className={`font-black shrink-0 ${
                            tx.coins >= 0 ? 'text-amber-400' : 'text-rose-400'
                          }`}
                        >
                          {tx.coins >= 0 ? `+${tx.coins}` : tx.coins}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* In-App Admin Action Confirmation Dialog */}
      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="kingshop-admin-confirm-title"
          onClick={() => !confirmBusy && setPendingConfirm(null)}
          className="fixed inset-0 z-[190] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#0b1222] border border-amber-500/40 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 id="kingshop-admin-confirm-title" className="text-sm font-black text-white">
                  {pendingConfirm.title}
                </h4>
                <p className="text-xs text-slate-300 mt-1">{pendingConfirm.message}</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setPendingConfirm(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-slate-300 hover:text-white cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    await pendingConfirm.onConfirm();
                    setPendingConfirm(null);
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  pendingConfirm.tone === 'rose'
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : pendingConfirm.tone === 'purple'
                      ? 'bg-purple-600 hover:bg-purple-500 text-white'
                      : pendingConfirm.tone === 'emerald'
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                {confirmBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{pendingConfirm.confirmLabel}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
