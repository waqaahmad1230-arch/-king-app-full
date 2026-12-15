import React, { useState, useEffect, useRef } from 'react';
import { 
  ShoppingBag, 
  Plus, 
  Trash2, 
  Edit3, 
  Eye, 
  EyeOff, 
  Upload, 
  X, 
  Loader2, 
  Check, 
  AlertCircle, 
  Image as ImageIcon, 
  Film,
  Package,
  Sparkles,
  Clipboard,
  ShieldCheck,
} from 'lucide-react';
import { CatalogProduct, CatalogProductVariant } from '../types/catalog';
import { 
  subscribeCatalogProducts, 
  createCatalogProduct, 
  updateCatalogProduct, 
  deleteCatalogProduct, 
  toggleProductActive,
  PRESET_VISUAL_COLORS,
  normalizeHexColor,
  inferColorNameFromHex,
  resolveProductColorHex,
  isLightColorHex,
  sanitizeColorHexMap,
} from '../services/catalogService';
import { uploadFileToCloudinary, validateProductFile } from '../utils/cloudinaryUpload';
import { parsePakistanModelCopyPayload, type MasterCatalogCopyPayload } from '../../server/pakistanMobileSeed';
import {
  AI_SCANNER_ALLOWED_MIMES,
  AI_SCANNER_MAX_FILE_BYTES,
  extractAiScanApiErrorMessage,
  parseAiScanHttpResponse,
  resolveImageMimeFromFile,
  type ScannedProductData,
  type ScannedSpecificationItem,
} from '../utils/aiProductScanner';
import { useAuth } from '../context/AuthContext';
import { KingShopAdminSection } from './KingShopAdminSection';

interface CatalogAdminSectionProps {
  showToast: (msg: string) => void;
  hideRewardsSection?: boolean;
  hideAuthBanner?: boolean;
  onProductsCountChange?: (count: number) => void;
}

export function CatalogAdminSection({
  showToast,
  hideRewardsSection = false,
  hideAuthBanner = false,
  onProductsCountChange,
}: CatalogAdminSectionProps) {
  const { user, loginWithGoogle } = useAuth();
  const isSuperAdminAuthed = user?.email === 'waqaahmad1230@gmail.com' && user?.emailVerified === true;

  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form & Modal States
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Gaming');
  const [description, setDescription] = useState('');
  const [originalPrice, setOriginalPrice] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [isActive, setIsActive] = useState(true);

  // Mobile Phone Specifications (when category === 'Mobiles')
  const [mobileBrand, setMobileBrand] = useState('Apple');
  const [mobileModel, setMobileModel] = useState('');
  const [mobileRam, setMobileRam] = useState('8GB');
  const [mobileStorage, setMobileStorage] = useState('256GB');
  const [mobileColor, setMobileColor] = useState('');
  const [mobileColors, setMobileColors] = useState<string[]>([]);
  const [mobileColorHexMap, setMobileColorHexMap] = useState<Record<string, string>>({});
  const [newColorInput, setNewColorInput] = useState('');
  const [pickerColorHex, setPickerColorHex] = useState<string>('#000000');
  const [editingColorKey, setEditingColorKey] = useState<string | null>(null);
  const [mobileCondition, setMobileCondition] = useState<'new' | 'used' | ''>('new');
  const [availableConditions, setAvailableConditions] = useState<Array<'new' | 'used'>>([]);
  const [mobilePtaStatus, setMobilePtaStatus] = useState<'official_pta_approved' | 'non_pta' | ''>('official_pta_approved');
  const [mobileWarranty, setMobileWarranty] = useState('1 Year Official Brand Warranty');
  const [mobileInstallmentEligible, setMobileInstallmentEligible] = useState(true);
  const [tradeInEligible, setTradeInEligible] = useState(false);
  const [tradeInEstimate, setTradeInEstimate] = useState('');

  // Color + RAM + ROM Variants (Separate combinations & pricing)
  const [variants, setVariants] = useState<CatalogProductVariant[]>([]);
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [newVariantColor, setNewVariantColor] = useState('');
  const [newVariantRam, setNewVariantRam] = useState('8GB');
  const [customVariantRam, setCustomVariantRam] = useState('');
  const [newVariantStorage, setNewVariantStorage] = useState('128GB');
  const [customVariantStorage, setCustomVariantStorage] = useState('');
  const [newVariantPrice, setNewVariantPrice] = useState('');
  const [newVariantStock, setNewVariantStock] = useState('10');
  const [newVariantActive, setNewVariantActive] = useState(true);

  // Existing Uploaded Media URLs (when editing)
  const [existingImageUrls, setExistingImageUrls] = useState<string[]>([]);
  const [existingVideoUrls, setExistingVideoUrls] = useState<string[]>([]);

  // Newly Selected Local Files from Gallery
  const [selectedPhotoFiles, setSelectedPhotoFiles] = useState<File[]>([]);
  const [photoPreviewUrls, setPhotoPreviewUrls] = useState<string[]>([]);
  const [selectedVideoFiles, setSelectedVideoFiles] = useState<File[]>([]);
  const [pendingDeleteProduct, setPendingDeleteProduct] = useState<{ id: string; name: string } | null>(null);
  const [isDeletingProduct, setIsDeletingProduct] = useState(false);

  // Upload & Save Progress
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatusText, setUploadStatusText] = useState('');

  // Hidden File Inputs
  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  // AI Product Scanner (Super Admin Only)
  const [isAiScanning, setIsAiScanning] = useState(false);
  const [aiScanError, setAiScanError] = useState<string | null>(null);
  const [aiScanSuccess, setAiScanSuccess] = useState<string | null>(null);
  const [aiConfidenceNote, setAiConfidenceNote] = useState<string | null>(null);
  const [aiVerificationFields, setAiVerificationFields] = useState<string[]>([]);
  const [aiExtractedSpecs, setAiExtractedSpecs] = useState<ScannedSpecificationItem[]>([]);
  const aiScanInputRef = useRef<HTMLInputElement>(null);

  const handleAiScanFile = async (file: File) => {
    if (!isSuperAdminAuthed || !user) {
      const msg = 'Super Admin authentication (verified waqaahmad1230@gmail.com) is required.';
      setAiScanError(msg);
      showToast(msg);
      return;
    }

    const resolvedMime = resolveImageMimeFromFile(file);
    if (!(AI_SCANNER_ALLOWED_MIMES as readonly string[]).includes(resolvedMime)) {
      const msg = 'Unsupported photo format. Please select a JPG, PNG, or WebP image.';
      setAiScanError(msg);
      showToast(msg);
      return;
    }

    if (file.size <= 0 || file.size > AI_SCANNER_MAX_FILE_BYTES) {
      const msg = 'Photo must be 4MB or smaller for AI scanning.';
      setAiScanError(msg);
      showToast(msg);
      return;
    }

    setIsAiScanning(true);
    setAiScanError(null);
    setAiScanSuccess(null);
    setAiConfidenceNote(null);
    setAiVerificationFields([]);
    setAiExtractedSpecs([]);

    try {
      const readRawBase64 = () =>
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const res = typeof reader.result === 'string' ? reader.result : '';
            const match = res.match(/^data:[^;]+;base64,(.+)$/);
            const cleaned = (match ? match[1] : res).replace(/\s+/g, '');
            if (!cleaned) {
              reject(new Error('Selected image file appears empty.'));
              return;
            }
            resolve(cleaned);
          };
          reader.onerror = () => reject(new Error('Failed to read selected image file.'));
          reader.readAsDataURL(file);
        });

      let sendMime = resolvedMime;
      let base64Data = await readRawBase64();

      // Keep JSON payload well below Vercel's 4.5MB serverless body limit (~2.8MB max base64 chars)
      if (base64Data.length > 2_600_000 && typeof document !== 'undefined' && typeof Image !== 'undefined') {
        try {
          const objectUrl = URL.createObjectURL(file);
          try {
            const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
              const img = new Image();
              img.onload = () => resolve(img);
              img.onerror = () => reject(new Error('Image decode failed'));
              img.src = objectUrl;
            });
            const maxDim = 1600;
            const scale = Math.min(1, maxDim / Math.max(imgEl.width || 1, imgEl.height || 1));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round((imgEl.width || 1) * scale));
            canvas.height = Math.max(1, Math.round((imgEl.height || 1) * scale));
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
              const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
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
          // Keep original base64 if browser canvas re-encoding is unavailable
        }
      }

      const token = await user.getIdToken();
      const requestBodyJson = JSON.stringify({
        imageBase64: base64Data,
        mimeType: sendMime,
        categoryHint: category,
      });

      const executeScanRequest = async () => {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = controller ? setTimeout(() => controller.abort(), 58_000) : null;
        try {
          const response = await fetch('/api/shop/admin/ai-scan-product', {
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
          return parseAiScanHttpResponse({
            status: response.status,
            contentType,
            rawText,
          });
        } finally {
          if (timeoutId) clearTimeout(timeoutId);
        }
      };

      const waitForServerWarmupOnce = async () => {
        for (let probe = 0; probe < 3; probe++) {
          await new Promise((resolve) => setTimeout(resolve, 1200));
          try {
            const healthRes = await fetch('/_healthz', { method: 'GET', cache: 'no-store' });
            const healthCt = String(healthRes.headers.get('content-type') || '').toLowerCase();
            if (healthRes.ok && !healthCt.includes('text/html')) {
              return;
            }
          } catch {
            // Continue waiting up to ~3.6s for server warmup
          }
        }
      };

      let parsedResponse = await executeScanRequest();
      if (parsedResponse.ok === false && parsedResponse.retryableWarmup) {
        await waitForServerWarmupOnce();
        parsedResponse = await executeScanRequest();
      }

      if (parsedResponse.ok === false) {
        throw new Error(parsedResponse.error);
      }

      const scanned = parsedResponse.data;

      if (scanned.name) setName(scanned.name);
      if (scanned.category) setCategory(scanned.category);
      if (scanned.description) setDescription(scanned.description);

      if (typeof scanned.suggestedOriginalPrice === 'number' && scanned.suggestedOriginalPrice > 0) {
        setOriginalPrice(String(scanned.suggestedOriginalPrice));
      } else {
        setOriginalPrice('');
      }

      const nextCategory = (scanned.category || category || '').trim().toLowerCase();
      if (
        nextCategory === 'mobiles' ||
        scanned.brand ||
        scanned.model ||
        scanned.ram ||
        scanned.storage
      ) {
        setMobileBrand(scanned.brand || '');
        setMobileModel(scanned.model || '');
        setMobileRam(scanned.ram || '');
        setMobileStorage(scanned.storage || '');
        const scannedCol = (scanned.color || '').trim();
        setMobileColor(scannedCol);
        setMobileColors(scannedCol ? [scannedCol] : []);
        setMobileColorHexMap(scannedCol ? { [scannedCol]: resolveProductColorHex(scannedCol) } : {});
        setMobileWarranty(scanned.warranty || '');
        setMobileCondition(
          scanned.condition === 'new' || scanned.condition === 'used' ? scanned.condition : ''
        );
        setMobilePtaStatus(
          scanned.ptaStatus === 'official_pta_approved' || scanned.ptaStatus === 'non_pta'
            ? scanned.ptaStatus
            : ''
        );
      }

      setAiConfidenceNote(scanned.confidenceNote || null);
      setAiVerificationFields(
        Array.isArray(scanned.fieldsNeedingVerification) ? scanned.fieldsNeedingVerification : []
      );
      setAiExtractedSpecs(Array.isArray(scanned.specifications) ? scanned.specifications : []);

      // Keep the admin's real photo in the form preview without duplicating or exceeding 4 photos
      setSelectedPhotoFiles((prev) => {
        const alreadyIncluded = prev.some(
          (f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified
        );
        if (alreadyIncluded || existingImageUrls.length + prev.length >= 4) {
          return prev;
        }
        return [...prev, file];
      });

      const needsReviewCount = Array.isArray(scanned.fieldsNeedingVerification)
        ? scanned.fieldsNeedingVerification.length
        : 0;
      const successMsg =
        needsReviewCount > 0
          ? `Details extracted from photo. Please verify ${needsReviewCount} unconfirmed field(s) below before publishing.`
          : 'Product details extracted from photo! Review before publishing.';
      setAiScanSuccess(successMsg);
      showToast('AI Scan complete — please review extracted details.');
    } catch (err: any) {
      const safeMessage = extractAiScanApiErrorMessage(
        err,
        0,
        'Failed to scan product image. Please try again.'
      );
      console.error('AI Scan error:', safeMessage);
      setAiScanError(safeMessage);
      showToast(safeMessage);
    } finally {
      setIsAiScanning(false);
    }
  };

  // Paste Master Catalog Data State & Handlers
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pastedJsonText, setPastedJsonText] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [pendingPastedPayload, setPendingPastedPayload] = useState<MasterCatalogCopyPayload | null>(null);
  const [showPastePreviewModal, setShowPastePreviewModal] = useState(false);

  const handlePasteMasterCatalogPayload = (jsonString: string) => {
    setPasteError(null);
    const parsed = parsePakistanModelCopyPayload(jsonString);
    if (!parsed) {
      setPasteError('Invalid or corrupted Master Catalog JSON payload. Ensure you copied valid structured mobile data.');
      showToast('Invalid Master Catalog payload.');
      return;
    }

    setPendingPastedPayload(parsed);
    setShowPastePreviewModal(true);
  };

  const handleConfirmApplyMasterPayload = () => {
    if (!pendingPastedPayload) return;
    const p = pendingPastedPayload;

    const primaryRam = p.ramVariants[0] || '8GB';
    const primaryStorage = p.storageVariants[0] || '256GB';

    setName(`${p.brand} ${p.model} ${primaryRam} ${primaryStorage}`.trim());
    setCategory('Mobiles');
    setMobileBrand(p.brand);
    setMobileModel(p.model);
    setMobileRam(primaryRam);
    setMobileStorage(primaryStorage);
    const masterColors = Array.from(new Set((p.colors || []).map((c) => c.trim()).filter(Boolean)));
    setMobileColor(masterColors[0] || '');
    setMobileColors(masterColors);
    const masterHexMap: Record<string, string> = {};
    masterColors.forEach((col) => {
      masterHexMap[col] = resolveProductColorHex(col);
    });
    setMobileColorHexMap(masterHexMap);
    setDescription(`[Master Catalog: ${p.referenceCatalogId}] Series: ${p.series} (${p.modelNumber}). Display: ${p.display.size} ${p.display.type} (${p.display.resolution}). Processor: ${p.processor} (GPU: ${p.gpu}). Rear Camera: ${p.rearCamera}. Front Camera: ${p.frontCamera}. Battery: ${p.battery} (${p.charging}). OS: ${p.os}. Network: ${p.network}. Dimensions: ${p.dimensions}, ${p.weight}. Colors: ${p.colors.join(', ')}. Verified Specs: ${p.sourceUrl} (${p.verificationDate}).`);
    
    // Load verified product image into existing photo gallery interface without re-uploading
    setExistingImageUrls(p.imageUrl ? [p.imageUrl] : []);

    // STRICT SAFEGUARD: Master catalog NEVER invents sale price, discount, stock, condition, or PTA approval!
    // These must be set or verified explicitly by Super Admin.
    setMobilePtaStatus('');
    setMobileCondition('');

    setShowPastePreviewModal(false);
    setShowPasteModal(false);
    setPastedJsonText('');
    setPendingPastedPayload(null);
    showToast(`Master catalog specifications loaded for ${p.brand} ${p.model}! Please select PTA Status, Condition, Price and Stock.`);
  };

  const handleClipboardPasteClick = async () => {
    if (!isSuperAdminAuthed) {
      showToast('Verified Super Admin authentication required.');
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (text && (text.includes('referenceCatalogId') || text.includes('modelNumber'))) {
        const parsed = parsePakistanModelCopyPayload(text);
        if (parsed) {
          setPendingPastedPayload(parsed);
          setShowPastePreviewModal(true);
          return;
        }
      }
    } catch {
      // Clipboard read blocked, open manual paste modal
    }
    setShowPasteModal(true);
  };

  // Real-time listener for ALL products (including inactive drafts)
  useEffect(() => {
    setIsLoading(true);
    const unsubscribe = subscribeCatalogProducts(true, (list) => {
      setProducts(list);
      onProductsCountChange?.(list.length);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [onProductsCountChange]);

  useEffect(() => {
    const urls = selectedPhotoFiles.map((file) => URL.createObjectURL(file));
    setPhotoPreviewUrls(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [selectedPhotoFiles]);

  const resetForm = () => {
    setEditingProductId(null);
    setName('');
    setCategory('Gaming');
    setDescription('');
    setOriginalPrice('');
    setDiscountPrice('');
    setStock('10');
    setIsActive(true);
    setMobileBrand('Apple');
    setMobileModel('');
    setMobileRam('8GB');
    setMobileStorage('256GB');
    setMobileColor('');
    setMobileColors([]);
    setMobileColorHexMap({});
    setNewColorInput('');
    setPickerColorHex('#000000');
    setEditingColorKey(null);
    setMobileCondition('new');
    setAvailableConditions([]);
    setMobilePtaStatus('official_pta_approved');
    setMobileWarranty('1 Year Official Brand Warranty');
    setMobileInstallmentEligible(true);
    setTradeInEligible(false);
    setTradeInEstimate('');
    setVariants([]);
    setEditingVariantId(null);
    setNewVariantColor('');
    setNewVariantRam('8GB');
    setCustomVariantRam('');
    setNewVariantStorage('128GB');
    setCustomVariantStorage('');
    setNewVariantPrice('');
    setNewVariantStock('10');
    setNewVariantActive(true);
    setExistingImageUrls([]);
    setExistingVideoUrls([]);
    setSelectedPhotoFiles([]);
    setSelectedVideoFiles([]);
    setIsSubmitting(false);
    setUploadProgress(0);
    setUploadStatusText('');
    setAiScanError(null);
    setAiScanSuccess(null);
    setAiConfidenceNote(null);
    setAiVerificationFields([]);
    setAiExtractedSpecs([]);
  };

  const handleOpenAddForm = () => {
    resetForm();
    setIsFormOpen(true);
  };

  const handleOpenEditForm = (product: CatalogProduct) => {
    resetForm();
    setEditingProductId(product.id);
    setName(product.name);
    setCategory(product.category);
    setDescription(product.description);
    setOriginalPrice(product.originalPrice.toString());
    setDiscountPrice(product.discountPrice ? product.discountPrice.toString() : '');
    setStock(product.stock.toString());
    setIsActive(product.isActive);
    setMobileBrand(product.brand || 'Apple');
    setMobileModel(product.model || '');
    setMobileRam(product.ram || '8GB');
    setMobileStorage(product.storage || '256GB');
    const derivedColors = Array.from(
      new Set([
        ...(Array.isArray(product.colors) ? product.colors : []),
        ...(product.color ? [product.color] : []),
        ...((product.variants || []).map((v) => v.color).filter(Boolean) as string[]),
      ].map((c) => c.trim()).filter(Boolean))
    );
    setMobileColor(product.color || derivedColors[0] || '');
    setMobileColors(derivedColors);
    const loadedHexMap: Record<string, string> = {};
    if (product.colorHexMap) {
      Object.entries(product.colorHexMap).forEach(([k, v]) => {
        const cleanKey = k.trim();
        const cleanHex = normalizeHexColor(v);
        if (cleanKey && cleanHex) {
          loadedHexMap[cleanKey] = cleanHex;
        }
      });
    }
    (product.variants || []).forEach((v) => {
      const vc = (v.color || '').trim();
      const vh = normalizeHexColor(v.colorHex);
      if (vc && vh && !loadedHexMap[vc]) {
        loadedHexMap[vc] = vh;
      }
    });
    derivedColors.forEach((col) => {
      if (!loadedHexMap[col]) {
        loadedHexMap[col] = resolveProductColorHex(col, loadedHexMap);
      }
    });
    setMobileColorHexMap(loadedHexMap);
    setNewVariantColor(derivedColors[0] || '');
    setMobileCondition(product.condition || 'new');
    const rawConds = Array.isArray((product as any).availableConditions)
      ? ((product as any).availableConditions as Array<'new' | 'used'>)
      : [];
    setAvailableConditions(rawConds);
    setMobilePtaStatus(product.ptaStatus || 'official_pta_approved');
    setMobileWarranty(product.warranty || '1 Year Official Brand Warranty');
    setMobileInstallmentEligible(product.installmentEligible !== undefined ? product.installmentEligible : true);
    setTradeInEligible(Boolean(product.tradeInEligible));
    setTradeInEstimate(
      product.tradeInEstimate !== undefined && product.tradeInEstimate > 0
        ? String(product.tradeInEstimate)
        : ''
    );
    setVariants(
      (product.variants || []).map((v, idx) => {
        const vc = (v.color || '').trim();
        const vHex = normalizeHexColor(v.colorHex) || (vc ? loadedHexMap[vc] : undefined);
        return {
          ...v,
          id: v.id || `var_${product.id}_${idx}`,
          isActive: v.isActive !== false,
          ...(vHex ? { colorHex: vHex } : {}),
        };
      })
    );
    setExistingImageUrls(product.imageUrls || []);
    setExistingVideoUrls(product.videoUrls || []);
    setIsFormOpen(true);
  };

  // Select Photos from Gallery
  const handlePhotoSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    
    // Check total photos (existing + newly selected) <= 4
    const currentTotal = existingImageUrls.length + selectedPhotoFiles.length;
    if (currentTotal + files.length > 4) {
      showToast('Maximum 4 photos allowed per product!');
      return;
    }

    // Validate each file
    const validFiles: File[] = [];
    for (const f of files) {
      const v = validateProductFile(f, 'image');
      if (!v.valid) {
        showToast(v.error || 'Invalid photo format');
        return;
      }
      validFiles.push(f);
    }

    setSelectedPhotoFiles(prev => [...prev, ...validFiles].slice(0, 4 - existingImageUrls.length));
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  // Select Videos from Gallery
  const handleVideoSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);

    const currentTotal = existingVideoUrls.length + selectedVideoFiles.length;
    if (currentTotal + files.length > 4) {
      showToast('Maximum 4 videos allowed per product!');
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

    setSelectedVideoFiles(prev => [...prev, ...validFiles].slice(0, 4 - existingVideoUrls.length));
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  // Remove existing photo URL
  const handleRemoveExistingImage = (index: number) => {
    setExistingImageUrls(prev => prev.filter((_, i) => i !== index));
  };

  // Remove selected local photo file
  const handleRemoveSelectedPhoto = (index: number) => {
    setSelectedPhotoFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Remove existing video URL
  const handleRemoveExistingVideo = (index: number) => {
    setExistingVideoUrls(prev => prev.filter((_, i) => i !== index));
  };

  // Remove selected local video file
  const handleRemoveSelectedVideo = (index: number) => {
    setSelectedVideoFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Handle Submit Form
  const handleSubmitProduct = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isSuperAdminAuthed || !user) {
      try {
        showToast('Verified Super Admin Firebase Auth required: Signing in...');
        await loginWithGoogle();
        return;
      } catch {
        showToast('Super Admin Google sign-in required to publish products.');
        return;
      }
    }

    if (!name.trim()) {
      showToast('Please enter a product name!');
      return;
    }

    if (category.trim().toLowerCase() === 'mobiles') {
      if (!mobileBrand.trim() || !mobilePtaStatus || !mobileCondition) {
        showToast('Please verify smartphone Brand, PTA Status, and Condition before publishing.');
        return;
      }
    }

    const origPriceNum = parseFloat(originalPrice);
    if (isNaN(origPriceNum) || origPriceNum <= 0) {
      showToast('Please enter a valid original price!');
      return;
    }

    const totalPhotos = existingImageUrls.length + selectedPhotoFiles.length;
    if (totalPhotos < 1) {
      showToast('Please select at least 1 product photo from gallery!');
      return;
    }

    setIsSubmitting(true);
    setUploadProgress(5);
    setUploadStatusText('Preparing media upload...');

    try {
      // Step 1: Upload photos incrementally
      const currentImages = [...existingImageUrls];
      const remainingPhotos = [...selectedPhotoFiles];
      const totalPhotosToUpload = remainingPhotos.length;

      for (let i = 0; i < totalPhotosToUpload; i++) {
        const file = remainingPhotos[0];
        const photoNum = i + 1;
        setUploadStatusText(`Uploading photo ${photoNum} of ${totalPhotosToUpload}: ${file.name}...`);

        const uploadedUrl = await uploadFileToCloudinary(file, 'image', (percent) => {
          const overall = 10 + Math.round(((i + percent / 100) / Math.max(1, totalPhotosToUpload)) * 40);
          setUploadProgress(overall);
          setUploadStatusText(`Uploading photo ${photoNum} of ${totalPhotosToUpload}: ${file.name} (${percent}%)`);
        });

        currentImages.push(uploadedUrl);
        setExistingImageUrls([...currentImages].slice(0, 4));
        setSelectedPhotoFiles(prev => prev.filter(f => f !== file));
        remainingPhotos.shift();
      }

      // Step 2: Upload videos incrementally
      const currentVideos = [...existingVideoUrls];
      const remainingVideos = [...selectedVideoFiles];
      const totalVideosToUpload = remainingVideos.length;

      for (let j = 0; j < totalVideosToUpload; j++) {
        const file = remainingVideos[0];
        const videoNum = j + 1;
        setUploadStatusText(`Uploading video ${videoNum} of ${totalVideosToUpload}: ${file.name}...`);

        const uploadedUrl = await uploadFileToCloudinary(file, 'video', (percent) => {
          const overall = 50 + Math.round(((j + percent / 100) / Math.max(1, totalVideosToUpload)) * 40);
          setUploadProgress(overall);
          setUploadStatusText(`Uploading video ${videoNum} of ${totalVideosToUpload}: ${file.name} (${percent}%)`);
        });

        currentVideos.push(uploadedUrl);
        setExistingVideoUrls([...currentVideos].slice(0, 4));
        setSelectedVideoFiles(prev => prev.filter(f => f !== file));
        remainingVideos.shift();
      }

      setUploadProgress(92);
      setUploadStatusText('Saving product document to Firestore database...');

      const discPriceNum = discountPrice ? parseFloat(discountPrice) : undefined;
      const baseStockNum = parseInt(stock, 10) || 0;
      const variantStockTotal = variants
        .filter((v) => v.isActive !== false)
        .reduce((sum, v) => sum + Math.max(0, Math.floor(Number(v.stock) || 0)), 0);
      const effectiveStock = variants.length > 0 ? variantStockTotal : baseStockNum;
      const normalizedColors = Array.from(
        new Set(
          [
            ...mobileColors,
            ...(mobileColor.trim() ? [mobileColor.trim()] : []),
            ...(variants.map((v) => v.color || '').filter(Boolean)),
          ]
            .map((c) => c.trim())
            .filter(Boolean)
        )
      );
      const primaryColor = mobileColor.trim() || normalizedColors[0] || '';
      const rawColorHexMap: Record<string, string> = {};
      normalizedColors.forEach((colName) => {
        const variantExplicitHex = variants.find(
          (v) =>
            v.color &&
            v.color.trim().toLowerCase() === colName.toLowerCase() &&
            normalizeHexColor(v.colorHex)
        )?.colorHex;
        const resolved =
          normalizeHexColor(mobileColorHexMap[colName]) ||
          normalizeHexColor(variantExplicitHex) ||
          resolveProductColorHex(colName, mobileColorHexMap);
        if (resolved) {
          rawColorHexMap[colName] = resolved;
        }
      });
      const colorHexMapToSave = sanitizeColorHexMap(rawColorHexMap);
      const variantsToSave = variants.map((v) => {
        const vc = (v.color || '').trim();
        const mappedHex =
          normalizeHexColor(v.colorHex) ||
          (vc && colorHexMapToSave ? colorHexMapToSave[vc] || resolveProductColorHex(vc, colorHexMapToSave) : undefined);
        return {
          ...v,
          ...(vc ? { color: vc } : {}),
          ...(vc && mappedHex ? { colorHex: mappedHex } : {}),
        };
      });
      const estNum = tradeInEstimate ? parseFloat(tradeInEstimate) : 0;

      const productPayload: Record<string, any> = {
        name: name.trim(),
        description: description.trim(),
        originalPrice: origPriceNum,
        discountPrice: discPriceNum && !isNaN(discPriceNum) ? discPriceNum : undefined,
        stock: effectiveStock,
        category: category.trim() || 'General',
        imageUrls: currentImages.slice(0, 4),
        videoUrls: currentVideos.slice(0, 4),
        isActive: Boolean(isActive),
        tradeInEligible: Boolean(tradeInEligible),
        tradeInEstimate: tradeInEligible && !isNaN(estNum) && estNum > 0 ? Math.round(estNum) : 0,
      };

      if (normalizedColors.length > 0 || editingProductId) {
        productPayload.colors = normalizedColors;
        productPayload.colorHexMap = colorHexMapToSave || {};
      }
      if (primaryColor) {
        productPayload.color = primaryColor;
      }
      if (availableConditions.length > 0 || editingProductId) {
        productPayload.availableConditions = availableConditions;
      }

      if (category.trim().toLowerCase() === 'mobiles') {
        productPayload.brand = mobileBrand.trim();
        productPayload.model = mobileModel.trim();
        productPayload.ram = mobileRam.trim();
        productPayload.storage = mobileStorage.trim();
        productPayload.color = primaryColor;
        productPayload.condition = mobileCondition;
        productPayload.ptaStatus = mobilePtaStatus;
        productPayload.warranty = mobileWarranty.trim();
        productPayload.installmentEligible = Boolean(mobileInstallmentEligible);
        productPayload.minDownPaymentPercent = 25;
        productPayload.allowedTenures = [3, 6, 9, 12];
      }

      if (variantsToSave.length > 0 || editingProductId) {
        productPayload.variants = variantsToSave;
      }

      if (editingProductId) {
        await updateCatalogProduct(editingProductId, productPayload);
        showToast('Product updated successfully! 🛍️');
      } else {
        await createCatalogProduct(productPayload as any);
        showToast('Product created and published to Catalog! 🛍️');
      }

      setIsFormOpen(false);
      resetForm();
    } catch (err: any) {
      console.error('Error saving catalog product:', err);
      showToast(`Error: ${err.message || 'Failed to save product'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Delete Product (In-App Confirmation)
  const handleDeleteProduct = (productId: string, productName: string) => {
    setPendingDeleteProduct({ id: productId, name: productName });
  };

  const confirmDeleteProduct = async () => {
    if (!pendingDeleteProduct || isDeletingProduct) return;
    setIsDeletingProduct(true);
    try {
      await deleteCatalogProduct(pendingDeleteProduct.id);
      showToast(`Deleted "${pendingDeleteProduct.name}"`);
      setPendingDeleteProduct(null);
    } catch (err: any) {
      console.error('Error deleting product:', err);
      showToast(`Delete failed: ${err.message}`);
    } finally {
      setIsDeletingProduct(false);
    }
  };

  // Handle Quick Toggle Active
  const handleTogglePublish = async (productId: string, currentStatus: boolean, productName: string) => {
    try {
      await toggleProductActive(productId, currentStatus);
      showToast(`${currentStatus ? 'Unpublished' : 'Published'}: "${productName}"`);
    } catch (err: any) {
      console.error('Error toggling product active status:', err);
      showToast(`Status update failed: ${err.message}`);
    }
  };

  return (
    <div className="p-4 bg-[#080d1a] border border-blue-500/25 rounded-2xl space-y-4">
      
      {/* Section Header */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800/90">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-400 shrink-0">
            <ShoppingBag className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-white truncate">
              Catalog Products Manager
            </h3>
            <p className="text-[11px] text-slate-400 truncate">Manage KING Shop Inventory, Media &amp; Pricing</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenAddForm}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black text-xs flex items-center gap-1 hover:brightness-110 active:scale-95 transition shadow-md shadow-amber-500/20 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Firebase Auth Status Indicator for Super Admin */}
      {!hideAuthBanner && (
        <div className={`p-3 rounded-xl border flex items-center justify-between text-xs font-bold ${
          isSuperAdminAuthed 
            ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
            : 'bg-amber-500/10 border-amber-500/40 text-amber-300'
        }`}>
          <div className="flex items-center gap-2">
            {isSuperAdminAuthed ? (
              <>
                <Check className="w-4 h-4 text-emerald-400 shrink-0 stroke-[3]" />
                <span>Firebase Auth: Signed in as Super Admin ({user?.email})</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Firebase Auth Needed for Writes (waqaahmad1230@gmail.com)</span>
              </>
            )}
          </div>

          {!isSuperAdminAuthed && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await loginWithGoogle();
                } catch (e: any) {
                  showToast(`Auth notice: ${e?.message || 'Login closed'}`);
                }
              }}
              className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 font-black text-[11px] hover:bg-amber-400 transition cursor-pointer shrink-0"
            >
              Sign in as Admin
            </button>
          )}
        </div>
      )}

      {/* Hidden File Inputs for Phone Gallery Selection */}
      <input
        type="file"
        ref={photoInputRef}
        accept="image/*"
        multiple
        onChange={handlePhotoSelection}
        className="hidden"
      />
      <input
        type="file"
        ref={videoInputRef}
        accept="video/*"
        multiple
        onChange={handleVideoSelection}
        className="hidden"
      />

      {/* ADD / EDIT PRODUCT MODAL */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md p-4 flex items-center justify-center overflow-y-auto">
          <div className="bg-[#091122] border border-amber-500/40 rounded-3xl p-5 max-w-lg w-full space-y-4 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            
            {/* Form Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h4 className="text-sm font-black text-white flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-amber-400" />
                {editingProductId ? 'Edit Catalog Product' : 'Add New Product to Catalog'}
              </h4>

              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                disabled={isSubmitting}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* AI Product Scanner (Super Admin Only) */}
            {isSuperAdminAuthed && (
              <div className="p-3 bg-gradient-to-r from-amber-500/10 via-amber-600/5 to-transparent border border-amber-500/30 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-black text-amber-300">AI Product Scanner (Super Admin)</span>
                  </div>
                  <input
                    ref={aiScanInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleAiScanFile(file);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isAiScanning || isSubmitting}
                    onClick={() => aiScanInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black flex items-center gap-1.5 transition disabled:opacity-50 cursor-pointer shadow-md shadow-amber-500/20"
                  >
                    {isAiScanning ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Scanning...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3 h-3" />
                        <span>Scan Photo with AI</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Upload any product photo (JPG, PNG, WebP up to 4MB). Gemini extracts visible product details and flags unconfirmed specs for your review.
                </p>
                {aiScanSuccess && (
                  <div className="text-[10px] text-emerald-400 font-bold flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{aiScanSuccess}</span>
                  </div>
                )}
                {aiConfidenceNote && (
                  <p className="text-[10px] text-slate-300 bg-slate-900/70 border border-slate-800 rounded-xl px-2.5 py-1.5 leading-relaxed">
                    {aiConfidenceNote}
                  </p>
                )}
                {aiVerificationFields.length > 0 && (
                  <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[10px] text-amber-200 space-y-1">
                    <span className="font-black block">Needs Super Admin Verification:</span>
                    <div className="flex flex-wrap gap-1">
                      {aiVerificationFields.map((field) => (
                        <span
                          key={field}
                          className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/30 font-bold text-amber-200"
                        >
                          {field}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {aiExtractedSpecs.length > 0 && (
                  <div className="p-2 rounded-xl bg-[#050a14] border border-slate-800 space-y-1">
                    <span className="text-[10px] font-bold text-slate-300 block">
                      Detected Specifications Checklist
                    </span>
                    <div className="grid grid-cols-2 gap-1 text-[10px]">
                      {aiExtractedSpecs.map((spec, idx) => (
                        <div
                          key={`${spec.label}-${idx}`}
                          className="px-2 py-1 rounded bg-slate-900/80 border border-slate-800/80 flex items-center justify-between gap-1"
                        >
                          <span className="text-slate-400 truncate">{spec.label}:</span>
                          <span
                            className={`font-bold truncate ${
                              spec.status === 'verified'
                                ? 'text-emerald-300'
                                : 'text-amber-300'
                            }`}
                          >
                            {spec.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {aiScanError && (
                  <div className="text-[10px] text-red-300 bg-red-950/50 border border-red-500/30 rounded-xl px-2.5 py-1.5 font-bold flex items-start gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-400" />
                    <span>{aiScanError}</span>
                  </div>
                )}
              </div>
            )}

            {/* Master Catalog Paste Data (Super Admin Only) */}
            {isSuperAdminAuthed && (
              <div className="p-3 bg-gradient-to-r from-blue-500/10 via-indigo-500/5 to-transparent border border-blue-500/30 rounded-2xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Clipboard className="w-4 h-4 text-blue-400 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-xs font-black text-blue-300 block truncate">Paste Master Catalog Data</span>
                    <span className="text-[10px] text-slate-400 block truncate">Auto-fill specs &amp; images from copied master record</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleClipboardPasteClick()}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-black flex items-center gap-1.5 transition cursor-pointer shadow-md shadow-blue-600/20 shrink-0 whitespace-nowrap"
                >
                  <Clipboard className="w-3 h-3" />
                  <span>Paste Master Data</span>
                </button>
              </div>
            )}

            {/* Form Inputs */}
            <form onSubmit={handleSubmitProduct} className="space-y-3">
              
              {/* Product Name */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300">Product Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. KING Pro Cyber Gaming Headphones RGB"
                  className="w-full bg-[#050a14] border border-slate-700 focus:border-amber-400 text-white text-xs rounded-xl px-3 py-2 focus:outline-none"
                />
              </div>

              {/* Category & Stock */}
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">Category *</label>
                    <input
                      type="text"
                      required
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      placeholder="e.g. Mobiles, Gaming, Audio"
                      className="w-full bg-[#050a14] border border-slate-700 focus:border-amber-400 text-white text-xs rounded-xl px-3 py-2 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-300">Stock Quantity *</label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      placeholder="e.g. 15"
                      className="w-full bg-[#050a14] border border-slate-700 focus:border-amber-400 text-white text-xs rounded-xl px-3 py-2 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Quick Category Selector Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {['Mobiles', 'Gaming', 'Audio', 'Accessories', 'Wearables'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer shrink-0 ${
                        category.toLowerCase() === cat.toLowerCase()
                          ? 'bg-amber-500 text-slate-950 font-black shadow-sm'
                          : 'bg-[#121622] text-slate-400 border border-slate-800 hover:text-white'
                      }`}
                    >
                      {cat === 'Mobiles' ? '📱 Mobiles' : cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* KING MOBILE — Smartphone Specifications (Shown only when category === 'Mobiles') */}
              {category.trim().toLowerCase() === 'mobiles' && (
                <div className="p-3 bg-[#060c18] border border-blue-500/30 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between pb-1.5 border-b border-blue-500/20">
                    <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                      📱 KING MOBILE Specifications
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                      Mobile Category Active
                    </span>
                  </div>

                  {/* Brand & Model */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-300">Brand *</label>
                      <select
                        value={mobileBrand}
                        onChange={(e) => setMobileBrand(e.target.value)}
                        className="w-full bg-[#0a1222] border border-slate-700 focus:border-amber-400 text-white text-xs rounded-xl px-2.5 py-2 focus:outline-none"
                      >
                        <option value="">Needs Verification — Select Brand</option>
                        {mobileBrand &&
                          !['Apple', 'Samsung', 'Xiaomi', 'Infinix', 'Tecno', 'Vivo', 'Oppo', 'Realme', 'Google', 'OnePlus', 'Other'].includes(mobileBrand) && (
                            <option value={mobileBrand}>{mobileBrand}</option>
                          )}
                        <option value="Apple">Apple</option>
                        <option value="Samsung">Samsung</option>
                        <option value="Xiaomi">Xiaomi / Redmi</option>
                        <option value="Infinix">Infinix</option>
                        <option value="Tecno">Tecno</option>
                        <option value="Vivo">Vivo</option>
                        <option value="Oppo">Oppo</option>
                        <option value="Realme">Realme</option>
                        <option value="Google">Google Pixel</option>
                        <option value="OnePlus">OnePlus</option>
                        <option value="Other">Other Brand</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-300">Model Name</label>
                      <input
                        type="text"
                        value={mobileModel}
                        onChange={(e) => setMobileModel(e.target.value)}
                        placeholder="Needs verification (e.g. iPhone 15 Pro Max)"
                        className="w-full bg-[#0a1222] border border-slate-700 focus:border-amber-400 text-white text-xs rounded-xl px-2.5 py-2 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* RAM & Storage */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-300">RAM</label>
                      <select
                        value={mobileRam}
                        onChange={(e) => setMobileRam(e.target.value)}
                        className="w-full bg-[#0a1222] border border-slate-700 focus:border-amber-400 text-white text-xs rounded-xl px-2.5 py-2 focus:outline-none"
                      >
                        <option value="">Needs Verification</option>
                        {mobileRam && !['4GB', '6GB', '8GB', '12GB', '16GB', 'Other'].includes(mobileRam) && (
                          <option value={mobileRam}>{mobileRam}</option>
                        )}
                        <option value="4GB">4GB</option>
                        <option value="6GB">6GB</option>
                        <option value="8GB">8GB</option>
                        <option value="12GB">12GB</option>
                        <option value="16GB">16GB</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-300">Internal Storage</label>
                      <select
                        value={mobileStorage}
                        onChange={(e) => setMobileStorage(e.target.value)}
                        className="w-full bg-[#0a1222] border border-slate-700 focus:border-amber-400 text-white text-xs rounded-xl px-2.5 py-2 focus:outline-none"
                      >
                        <option value="">Needs Verification</option>
                        {mobileStorage && !['64GB', '128GB', '256GB', '512GB', '1TB'].includes(mobileStorage) && (
                          <option value={mobileStorage}>{mobileStorage}</option>
                        )}
                        <option value="64GB">64GB</option>
                        <option value="128GB">128GB</option>
                        <option value="256GB">256GB</option>
                        <option value="512GB">512GB</option>
                        <option value="1TB">1TB</option>
                      </select>
                    </div>
                  </div>

                  {/* Color & Warranty */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-300">Primary / Default Color</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          title="Pick primary color swatch"
                          value={
                            mobileColor.trim()
                              ? resolveProductColorHex(mobileColor, mobileColorHexMap)
                              : '#000000'
                          }
                          onChange={(e) => {
                            const hex = normalizeHexColor(e.target.value) || '#000000';
                            const currentName = mobileColor.trim() || inferColorNameFromHex(hex);
                            setMobileColor(currentName);
                            setMobileColorHexMap((prev) => ({ ...prev, [currentName]: hex }));
                            if (!mobileColors.some((c) => c.toLowerCase() === currentName.toLowerCase())) {
                              setMobileColors((prev) => [...prev, currentName]);
                            }
                          }}
                          className="w-8 h-8 rounded-lg bg-[#0a1222] border border-slate-700 p-0.5 cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={mobileColor}
                          onChange={(e) => setMobileColor(e.target.value)}
                          placeholder="Auto from swatch or custom label"
                          className="w-full min-w-0 bg-[#0a1222] border border-slate-700 focus:border-amber-400 text-white text-xs rounded-xl px-2.5 py-2 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-300">Warranty Details</label>
                      <input
                        type="text"
                        value={mobileWarranty}
                        onChange={(e) => setMobileWarranty(e.target.value)}
                        placeholder="Needs verification (if not on box)"
                        className="w-full bg-[#0a1222] border border-slate-700 focus:border-amber-400 text-white text-xs rounded-xl px-2.5 py-2 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Visual Color Picker & Multi-Color Manager */}
                  <div className="p-2.5 rounded-xl bg-[#0a1222] border border-slate-700/80 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold text-slate-300">
                        Visual Color Options ({mobileColors.length})
                      </span>
                      <span className="text-[9px] text-slate-400">
                        Pick color swatches &amp; save HEX values
                      </span>
                    </div>

                    {/* Selected Color Swatches List */}
                    {mobileColors.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {mobileColors.map((col) => {
                          const swatchHex = resolveProductColorHex(col, mobileColorHexMap);
                          const isLight = isLightColorHex(swatchHex);
                          const isEditingCol = editingColorKey === col;
                          return (
                            <div
                              key={`admin-col-${col}`}
                              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-bold text-white ${
                                isEditingCol
                                  ? 'bg-amber-500/15 border-amber-400'
                                  : 'bg-slate-900 border-slate-700'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`w-4 h-4 rounded-full shrink-0 ${
                                  isLight ? 'border border-slate-400' : 'border border-white/25'
                                }`}
                                style={{ backgroundColor: swatchHex }}
                              />
                              <span>{col}</span>
                              <span className="text-[9px] font-mono text-slate-400">{swatchHex}</span>
                              <button
                                type="button"
                                title={`Edit ${col} color`}
                                onClick={() => {
                                  setEditingColorKey(col);
                                  setNewColorInput(col);
                                  setPickerColorHex(swatchHex);
                                }}
                                className="text-slate-400 hover:text-amber-300 cursor-pointer ml-0.5"
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                title={`Remove ${col}`}
                                onClick={() => {
                                  const remainingColors = mobileColors.filter((c) => c !== col);
                                  setMobileColors(remainingColors);
                                  setMobileColorHexMap((prev) => {
                                    const next = { ...prev };
                                    delete next[col];
                                    return next;
                                  });
                                  if (mobileColor.trim().toLowerCase() === col.toLowerCase()) {
                                    setMobileColor(remainingColors[0] || '');
                                  }
                                  if (newVariantColor === col) setNewVariantColor('');
                                  if (editingColorKey === col) {
                                    setEditingColorKey(null);
                                    setNewColorInput('');
                                  }
                                }}
                                className="text-slate-400 hover:text-rose-400 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Quick Visual Palette */}
                    <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">
                          Quick Palette Swatches
                        </span>
                        {editingColorKey && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingColorKey(null);
                              setNewColorInput('');
                              setPickerColorHex('#000000');
                            }}
                            className="text-[9px] text-amber-300 hover:underline cursor-pointer"
                          >
                            Cancel Edit
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {PRESET_VISUAL_COLORS.map((preset) => {
                          const isSelectedPreset =
                            pickerColorHex.toUpperCase() === preset.hex.toUpperCase();
                          const isLight = isLightColorHex(preset.hex);
                          return (
                            <button
                              key={`preset-${preset.hex}`}
                              type="button"
                              title={`${preset.name} (${preset.hex})`}
                              aria-label={`Select ${preset.name} (${preset.hex})`}
                              onClick={() => {
                                setPickerColorHex(preset.hex);
                                setNewColorInput(preset.name);
                              }}
                              className={`w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer ${
                                isSelectedPreset
                                  ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-[#0a1222] scale-110'
                                  : 'hover:scale-105'
                              } ${isLight ? 'border-2 border-slate-400' : 'border border-white/25'}`}
                              style={{ backgroundColor: preset.hex }}
                            >
                              {isSelectedPreset && (
                                <Check
                                  className={`w-3.5 h-3.5 stroke-[3] ${
                                    isLight ? 'text-slate-900' : 'text-white'
                                  }`}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Native Visual Color Input + Label + Add/Save */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#050a14] border border-slate-700 cursor-pointer shrink-0">
                        <input
                          type="color"
                          aria-label="Custom visual color picker"
                          value={normalizeHexColor(pickerColorHex) || '#000000'}
                          onChange={(e) => {
                            const hex = normalizeHexColor(e.target.value) || '#000000';
                            setPickerColorHex(hex);
                            if (!editingColorKey) {
                              setNewColorInput(inferColorNameFromHex(hex));
                            } else if (!newColorInput.trim()) {
                              setNewColorInput(inferColorNameFromHex(hex));
                            }
                          }}
                          className="w-6 h-6 rounded border-0 bg-transparent p-0 cursor-pointer"
                        />
                        <span className="text-[10px] font-mono font-bold text-slate-200">
                          {normalizeHexColor(pickerColorHex) || '#000000'}
                        </span>
                      </label>

                      <input
                        type="text"
                        value={newColorInput}
                        onChange={(e) => setNewColorInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const resolvedHex = normalizeHexColor(pickerColorHex) || '#000000';
                            const finalName = newColorInput.trim() || inferColorNameFromHex(resolvedHex);
                            if (!finalName) return;

                            if (editingColorKey) {
                              const prevKey = editingColorKey;
                              setMobileColors((prev) =>
                                prev.map((c) => (c === prevKey ? finalName : c))
                              );
                              setMobileColorHexMap((prev) => {
                                const next = { ...prev };
                                if (prevKey !== finalName) delete next[prevKey];
                                next[finalName] = resolvedHex;
                                return next;
                              });
                              if (mobileColor.trim().toLowerCase() === prevKey.toLowerCase()) {
                                setMobileColor(finalName);
                              }
                              if (newVariantColor.trim().toLowerCase() === prevKey.toLowerCase()) {
                                setNewVariantColor(finalName);
                              }
                              setVariants((prev) =>
                                prev.map((v) =>
                                  v.color && v.color.trim().toLowerCase() === prevKey.toLowerCase()
                                    ? { ...v, color: finalName, colorHex: resolvedHex }
                                    : v
                                )
                              );
                              setEditingColorKey(null);
                              setNewColorInput('');
                              return;
                            }

                            if (!mobileColors.some((c) => c.toLowerCase() === finalName.toLowerCase())) {
                              setMobileColors((prev) => [...prev, finalName]);
                            }
                            setMobileColorHexMap((prev) => ({ ...prev, [finalName]: resolvedHex }));
                            if (!mobileColor.trim()) setMobileColor(finalName);
                            if (!newVariantColor) setNewVariantColor(finalName);
                            setNewColorInput('');
                          }
                        }}
                        placeholder="Color label (auto from picker or custom)"
                        className="flex-1 min-w-[140px] bg-[#050a14] border border-slate-700 text-white text-[11px] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-amber-400"
                      />

                      <button
                        type="button"
                        onClick={() => {
                          const resolvedHex = normalizeHexColor(pickerColorHex) || '#000000';
                          const finalName = newColorInput.trim() || inferColorNameFromHex(resolvedHex);
                          if (!finalName) {
                            showToast('Pick a color swatch or enter a color label');
                            return;
                          }

                          if (editingColorKey) {
                            const prevKey = editingColorKey;
                            const duplicateOther = mobileColors.some(
                              (c) => c !== prevKey && c.toLowerCase() === finalName.toLowerCase()
                            );
                            if (duplicateOther) {
                              showToast(`Color "${finalName}" already exists`);
                              return;
                            }
                            setMobileColors((prev) =>
                              prev.map((c) => (c === prevKey ? finalName : c))
                            );
                            setMobileColorHexMap((prev) => {
                              const next = { ...prev };
                              if (prevKey !== finalName) delete next[prevKey];
                              next[finalName] = resolvedHex;
                              return next;
                            });
                            if (mobileColor.trim().toLowerCase() === prevKey.toLowerCase()) {
                              setMobileColor(finalName);
                            }
                            if (newVariantColor.trim().toLowerCase() === prevKey.toLowerCase()) {
                              setNewVariantColor(finalName);
                            }
                            setVariants((prev) =>
                              prev.map((v) =>
                                v.color && v.color.trim().toLowerCase() === prevKey.toLowerCase()
                                  ? { ...v, color: finalName, colorHex: resolvedHex }
                                  : v
                              )
                            );
                            setEditingColorKey(null);
                            setNewColorInput('');
                            showToast(`Updated color "${finalName}" (${resolvedHex})`);
                            return;
                          }

                          const existingMatch = mobileColors.find(
                            (c) => c.toLowerCase() === finalName.toLowerCase()
                          );
                          if (existingMatch) {
                            setMobileColorHexMap((prev) => ({
                              ...prev,
                              [existingMatch]: resolvedHex,
                            }));
                            setVariants((prev) =>
                              prev.map((v) =>
                                v.color && v.color.trim().toLowerCase() === existingMatch.toLowerCase()
                                  ? { ...v, colorHex: resolvedHex }
                                  : v
                              )
                            );
                            showToast(`Updated "${existingMatch}" swatch to ${resolvedHex}`);
                            setNewColorInput('');
                            return;
                          }

                          setMobileColors((prev) => [...prev, finalName]);
                          setMobileColorHexMap((prev) => ({ ...prev, [finalName]: resolvedHex }));
                          if (!mobileColor.trim()) setMobileColor(finalName);
                          if (!newVariantColor) setNewVariantColor(finalName);
                          setNewColorInput('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] cursor-pointer shrink-0"
                      >
                        {editingColorKey ? 'Save Color' : '+ Add Color'}
                      </button>
                    </div>
                  </div>

                  {/* PTA Status & Condition */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-300">PTA Status *</label>
                      <select
                        value={mobilePtaStatus}
                        onChange={(e) => setMobilePtaStatus(e.target.value as any)}
                        className={`w-full bg-[#0a1222] border text-white text-xs rounded-xl px-2.5 py-2 focus:outline-none ${
                          !mobilePtaStatus ? 'border-amber-500/70' : 'border-slate-700 focus:border-amber-400'
                        }`}
                      >
                        <option value="">Needs Verification — Select PTA Status</option>
                        <option value="official_pta_approved">Official PTA Approved 🛡️</option>
                        <option value="non_pta">Non-PTA / Physical SIM / eSIM</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-300">Default Condition *</label>
                      <select
                        value={mobileCondition}
                        onChange={(e) => setMobileCondition(e.target.value as any)}
                        className={`w-full bg-[#0a1222] border text-white text-xs rounded-xl px-2.5 py-2 focus:outline-none ${
                          !mobileCondition ? 'border-amber-500/70' : 'border-slate-700 focus:border-amber-400'
                        }`}
                      >
                        <option value="">Needs Verification — Select Condition</option>
                        <option value="new">Brand New (Box Pack / Sealed)</option>
                        <option value="used">Used / Pre-Owned</option>
                      </select>
                    </div>
                  </div>

                  {/* Selectable Customer Condition & Trade-in Settings */}
                  <div className="p-2.5 rounded-xl bg-[#0a1222] border border-slate-700/80 space-y-2">
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold text-slate-300 block">
                        Customer-Selectable Condition Options (Shown only if checked)
                      </span>
                      <div className="flex flex-wrap gap-3 text-[11px] text-slate-200">
                        {(['new', 'used'] as const).map((condKey) => {
                          const checked = availableConditions.includes(condKey);
                          return (
                            <label key={condKey} className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setAvailableConditions((prev) => Array.from(new Set([...prev, condKey])));
                                  } else {
                                    setAvailableConditions((prev) => prev.filter((c) => c !== condKey));
                                  }
                                }}
                                className="w-3.5 h-3.5 rounded border-slate-600 text-amber-500 cursor-pointer"
                              />
                              <span>{condKey === 'new' ? 'Brand New (Box Pack)' : 'Used / Pre-Owned'}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-1.5 border-t border-slate-800 space-y-1.5">
                      <label className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={tradeInEligible}
                          onChange={(e) => setTradeInEligible(e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-600 text-amber-500 cursor-pointer"
                        />
                        <span>Enable Trade-in Option for Customers</span>
                      </label>
                      {tradeInEligible && (
                        <div>
                          <label className="text-[10px] text-slate-400 block mb-0.5">
                            Estimated Trade-in Value Note (Rs., optional)
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={tradeInEstimate}
                            onChange={(e) => setTradeInEstimate(e.target.value)}
                            placeholder="e.g. 25000 (informational estimate only)"
                            className="w-full bg-[#050a14] border border-slate-700 text-white text-[11px] rounded-lg px-2.5 py-1.5"
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Installment Eligibility Note */}
                  <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-200/90 leading-relaxed">
                    💡 <strong>Installment / Qist Readiness:</strong> Phase 1 cash checkout is fully active. Qist metadata (25-30% down-payment, 3/6/9/12 months) will be stored and activated in Phase 2 upon financing partner onboarding.
                  </div>
                </div>
              )}

              {/* Pricing (Original & Discount) */}
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-300">Original Price (Rs.) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(e.target.value)}
                    placeholder="e.g. 12500"
                    className="w-full bg-[#050a14] border border-slate-700 focus:border-amber-400 text-white text-xs rounded-xl px-3 py-2 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-amber-300">Discount Price (Rs.)</label>
                  <input
                    type="number"
                    min="1"
                    value={discountPrice}
                    onChange={(e) => setDiscountPrice(e.target.value)}
                    placeholder="Optional e.g. 8999"
                    className="w-full bg-[#050a14] border border-amber-500/40 focus:border-amber-400 text-amber-300 font-bold text-xs rounded-xl px-3 py-2 focus:outline-none"
                  />
                </div>
              </div>

              {/* Color + RAM + ROM Combinations Manager */}
              <div className="p-3 bg-[#060c18] border border-blue-500/30 rounded-2xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-amber-300">
                    Color + RAM + ROM Variants &amp; Pricing
                  </span>
                  <span className="text-[10px] text-slate-400">{variants.length} combination(s)</span>
                </div>
                <p className="text-[10px] text-slate-400">
                  Configure independent selling prices, stock, and availability for each valid Color + RAM + ROM combination. Only configured combinations are selectable by customers.
                </p>

                {variants.length > 0 && (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                    {variants.map((v) => {
                      const isInactive = v.isActive === false;
                      const isEditingThis = editingVariantId === v.id;
                      return (
                        <div
                          key={v.id}
                          className={`p-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                            isEditingThis
                              ? 'bg-amber-500/10 border-amber-500/50'
                              : isInactive
                              ? 'bg-slate-950/80 border-slate-800/60 opacity-70'
                              : 'bg-slate-900 border-slate-800'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="text-white font-bold flex flex-wrap items-center gap-1.5">
                              {v.color && (() => {
                                const vHex = resolveProductColorHex(v.color, mobileColorHexMap, v.colorHex);
                                return (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-500/20 border border-blue-500/30 text-blue-200 text-[10px]">
                                    <span
                                      aria-hidden="true"
                                      className={`w-2.5 h-2.5 rounded-full inline-block shrink-0 ${
                                        isLightColorHex(vHex)
                                          ? 'border border-slate-400'
                                          : 'border border-white/25'
                                      }`}
                                      style={{ backgroundColor: vHex }}
                                    />
                                    <span>{v.color}</span>
                                  </span>
                                );
                              })()}
                              <span>
                                {v.ram} RAM + {v.storage} ROM
                              </span>
                              <span className="text-amber-400">Rs. {v.price.toLocaleString()}</span>
                            </div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-2">
                              <span>Stock: {v.stock}</span>
                              <span className={isInactive ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
                                {isInactive ? 'Disabled / Unavailable' : 'Available'}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              title={isInactive ? 'Enable variant' : 'Disable variant'}
                              onClick={() =>
                                setVariants((prev) =>
                                  prev.map((item) =>
                                    item.id === v.id ? { ...item, isActive: item.isActive === false } : item
                                  )
                                )
                              }
                              className={`p-1 rounded-lg border cursor-pointer ${
                                isInactive
                                  ? 'bg-slate-800 border-slate-700 text-slate-400'
                                  : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                              }`}
                            >
                              {isInactive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              title="Edit combination"
                              onClick={() => {
                                setEditingVariantId(v.id);
                                setNewVariantColor(v.color || '');
                                const ramPresets = ['2GB', '3GB', '4GB', '6GB', '8GB', '12GB', '16GB', '24GB'];
                                if (ramPresets.includes(v.ram)) {
                                  setNewVariantRam(v.ram);
                                  setCustomVariantRam('');
                                } else {
                                  setNewVariantRam('CUSTOM');
                                  setCustomVariantRam(v.ram);
                                }
                                const romPresets = ['16GB', '32GB', '64GB', '128GB', '256GB', '512GB', '1TB'];
                                if (romPresets.includes(v.storage)) {
                                  setNewVariantStorage(v.storage);
                                  setCustomVariantStorage('');
                                } else {
                                  setNewVariantStorage('CUSTOM');
                                  setCustomVariantStorage(v.storage);
                                }
                                setNewVariantPrice(String(v.price));
                                setNewVariantStock(String(v.stock));
                                setNewVariantActive(v.isActive !== false);
                              }}
                              className="p-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-amber-300 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Delete combination"
                              onClick={() => {
                                setVariants((prev) => prev.filter((item) => item.id !== v.id));
                                if (editingVariantId === v.id) setEditingVariantId(null);
                              }}
                              className="text-red-400 hover:text-red-300 p-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Add / Edit Combination Inputs */}
                <div className="p-2 rounded-xl bg-[#050a14] border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black text-slate-300 uppercase">
                      {editingVariantId ? 'Editing Selected Variant' : 'Add Variant Combination'}
                    </span>
                    {editingVariantId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVariantId(null);
                          setNewVariantPrice('');
                          setNewVariantStock('10');
                          setNewVariantActive(true);
                        }}
                        className="text-[10px] text-slate-400 hover:text-white cursor-pointer"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 flex items-center gap-1.5">
                        <span>Color (Optional)</span>
                        {newVariantColor.trim() && (
                          <span
                            aria-hidden="true"
                            className="w-2.5 h-2.5 rounded-full inline-block border border-white/30"
                            style={{
                              backgroundColor: resolveProductColorHex(
                                newVariantColor,
                                mobileColorHexMap
                              ),
                            }}
                          />
                        )}
                      </label>
                      {mobileColors.length > 0 ? (
                        <select
                          value={newVariantColor}
                          onChange={(e) => setNewVariantColor(e.target.value)}
                          className="w-full bg-[#0a1222] border border-slate-700 text-white text-[11px] rounded-lg px-2 py-1.5"
                        >
                          <option value="">All / No Specific Color</option>
                          {mobileColors.map((col) => (
                            <option key={`vcol-${col}`} value={col}>
                              {col} ({resolveProductColorHex(col, mobileColorHexMap)})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={newVariantColor}
                          onChange={(e) => setNewVariantColor(e.target.value)}
                          placeholder="Add color swatch above or label"
                          className="w-full bg-[#0a1222] border border-slate-700 text-white text-[11px] rounded-lg px-2 py-1.5"
                        />
                      )}
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-400">RAM</label>
                      <select
                        value={newVariantRam}
                        onChange={(e) => setNewVariantRam(e.target.value)}
                        className="w-full bg-[#0a1222] border border-slate-700 text-white text-[11px] rounded-lg px-2 py-1.5"
                      >
                        <option value="2GB">2GB</option>
                        <option value="3GB">3GB</option>
                        <option value="4GB">4GB</option>
                        <option value="6GB">6GB</option>
                        <option value="8GB">8GB</option>
                        <option value="12GB">12GB</option>
                        <option value="16GB">16GB</option>
                        <option value="24GB">24GB</option>
                        <option value="CUSTOM">Custom RAM...</option>
                      </select>
                      {newVariantRam === 'CUSTOM' && (
                        <input
                          type="text"
                          value={customVariantRam}
                          onChange={(e) => setCustomVariantRam(e.target.value)}
                          placeholder="e.g. 48MB"
                          className="w-full mt-1 bg-[#0a1222] border border-slate-700 text-white text-[11px] rounded-lg px-2 py-1"
                        />
                      )}
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-slate-400">ROM / Storage</label>
                      <select
                        value={newVariantStorage}
                        onChange={(e) => setNewVariantStorage(e.target.value)}
                        className="w-full bg-[#0a1222] border border-slate-700 text-white text-[11px] rounded-lg px-2 py-1.5"
                      >
                        <option value="16GB">16GB</option>
                        <option value="32GB">32GB</option>
                        <option value="64GB">64GB</option>
                        <option value="128GB">128GB</option>
                        <option value="256GB">256GB</option>
                        <option value="512GB">512GB</option>
                        <option value="1TB">1TB</option>
                        <option value="CUSTOM">Custom ROM...</option>
                      </select>
                      {newVariantStorage === 'CUSTOM' && (
                        <input
                          type="text"
                          value={customVariantStorage}
                          onChange={(e) => setCustomVariantStorage(e.target.value)}
                          placeholder="e.g. 2TB"
                          className="w-full mt-1 bg-[#0a1222] border border-slate-700 text-white text-[11px] rounded-lg px-2 py-1"
                        />
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 items-end">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400">Price (Rs.)</label>
                      <input
                        type="number"
                        min="1"
                        value={newVariantPrice}
                        onChange={(e) => setNewVariantPrice(e.target.value)}
                        placeholder="e.g. 52999"
                        className="w-full bg-[#0a1222] border border-slate-700 text-white text-[11px] rounded-lg px-2 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400">Stock</label>
                      <input
                        type="number"
                        min="0"
                        value={newVariantStock}
                        onChange={(e) => setNewVariantStock(e.target.value)}
                        placeholder="10"
                        className="w-full bg-[#0a1222] border border-slate-700 text-white text-[11px] rounded-lg px-2 py-1.5"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="inline-flex items-center gap-1 text-[10px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newVariantActive}
                          onChange={(e) => setNewVariantActive(e.target.checked)}
                          className="w-3 h-3 rounded border-slate-600 text-amber-500"
                        />
                        <span>Available</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const effRam = (newVariantRam === 'CUSTOM' ? customVariantRam : newVariantRam).trim();
                          const effStorage = (newVariantStorage === 'CUSTOM' ? customVariantStorage : newVariantStorage).trim();
                          const effColor = newVariantColor.trim();
                          if (!effRam || !effStorage) {
                            showToast('Select or enter valid RAM and ROM');
                            return;
                          }
                          const p = parseFloat(newVariantPrice);
                          if (isNaN(p) || p <= 0) {
                            showToast('Enter valid price for combination');
                            return;
                          }
                          const parsedStock = parseInt(newVariantStock, 10);
                          const s = isNaN(parsedStock) || parsedStock < 0 ? 0 : parsedStock;
                          const effColorHex = effColor
                            ? resolveProductColorHex(effColor, mobileColorHexMap)
                            : undefined;
                          if (effColor && !mobileColors.some((c) => c.toLowerCase() === effColor.toLowerCase())) {
                            setMobileColors((prev) => [...prev, effColor]);
                            if (effColorHex) {
                              setMobileColorHexMap((prev) => ({ ...prev, [effColor]: effColorHex }));
                            }
                            if (!mobileColor.trim()) setMobileColor(effColor);
                          }

                          const nextVariant: CatalogProductVariant = {
                            id:
                              editingVariantId ||
                              `var_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                            ram: effRam,
                            storage: effStorage,
                            price: Math.round(p),
                            stock: s,
                            isActive: Boolean(newVariantActive),
                            ...(effColor ? { color: effColor } : {}),
                            ...(effColor && effColorHex ? { colorHex: effColorHex } : {}),
                          };

                          const matchesTuple = (item: CatalogProductVariant) =>
                            (item.color || '').trim().toLowerCase() === effColor.toLowerCase() &&
                            item.ram.trim().toLowerCase() === effRam.toLowerCase() &&
                            item.storage.trim().toLowerCase() === effStorage.toLowerCase();

                          if (editingVariantId) {
                            setVariants((prev) =>
                              prev
                                .filter((item) => item.id === editingVariantId || !matchesTuple(item))
                                .map((item) => (item.id === editingVariantId ? nextVariant : item))
                            );
                            setEditingVariantId(null);
                            showToast(`Updated ${[effColor, effRam, effStorage].filter(Boolean).join(' + ')}`);
                          } else {
                            setVariants((prev) => [...prev.filter((v) => !matchesTuple(v)), nextVariant]);
                            showToast(`Added ${[effColor, effRam, effStorage].filter(Boolean).join(' + ')}`);
                          }
                          setNewVariantPrice('');
                        }}
                        className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] transition cursor-pointer whitespace-nowrap"
                      >
                        {editingVariantId ? 'Save Edit' : '+ Add Comb.'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-300">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Enter detailed product description..."
                  className="w-full bg-[#050a14] border border-slate-700 focus:border-amber-400 text-white text-xs rounded-xl px-3 py-2 focus:outline-none resize-none"
                />
              </div>

              {/* MEDIA PICKERS SECTION */}
              <div className="space-y-3 pt-2 border-t border-slate-800">
                
                {/* 1. PHOTO GALLERY PICKER (1-4 Photos) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                      Product Photos (Min 1, Max 4) *
                    </label>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {existingImageUrls.length + selectedPhotoFiles.length} / 4
                    </span>
                  </div>

                  {/* Photo Thumbnails Preview Grid */}
                  <div className="grid grid-cols-4 gap-2">
                    {/* Existing Uploaded Photos */}
                    {existingImageUrls.map((url, idx) => (
                      <div key={`exist-img-${idx}`} className="relative aspect-square rounded-xl overflow-hidden border border-amber-500/50 bg-slate-950">
                        {url ? <img src={url} alt="" className="w-full h-full object-cover" /> : null}
                        <button
                          type="button"
                          onClick={() => handleRemoveExistingImage(idx)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center text-xs shadow cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}

                    {/* Selected Local Photos */}
                    {selectedPhotoFiles.map((_, idx) => (
                      <div key={`select-img-${idx}`} className="relative aspect-square rounded-xl overflow-hidden border border-cyan-500 bg-slate-950">
                        {photoPreviewUrls[idx] && (
                          <img src={photoPreviewUrls[idx]} alt={`New photo ${idx + 1}`} className="w-full h-full object-cover" />
                        )}
                        <span className="absolute bottom-0 inset-x-0 bg-cyan-950/90 text-[8px] font-bold text-center text-cyan-300 py-0.5">
                          NEW
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSelectedPhoto(idx)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center text-xs shadow cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}

                    {/* Add Photo Button */}
                    {existingImageUrls.length + selectedPhotoFiles.length < 4 && (
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="aspect-square rounded-xl border-2 border-dashed border-slate-700 hover:border-amber-400 bg-slate-900/60 flex flex-col items-center justify-center gap-1 text-slate-400 hover:text-amber-300 transition cursor-pointer"
                      >
                        <Upload className="w-4 h-4 text-amber-400" />
                        <span className="text-[9px] font-bold">Select Photo</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 2. VIDEO GALLERY PICKER (0-4 Videos) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-cyan-300 flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5 text-cyan-400" />
                      Product Videos (Optional, Max 4)
                    </label>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {existingVideoUrls.length + selectedVideoFiles.length} / 4
                    </span>
                  </div>

                  {/* Video Thumbnails Preview Grid */}
                  <div className="grid grid-cols-4 gap-2">
                    {/* Existing Uploaded Videos */}
                    {existingVideoUrls.map((url, idx) => (
                      <div key={`exist-vid-${idx}`} className="relative aspect-square rounded-xl overflow-hidden border border-cyan-500/50 bg-slate-950 flex items-center justify-center p-1">
                        {url ? <video src={url} className="w-full h-full object-cover rounded-lg" /> : null}
                        <button
                          type="button"
                          onClick={() => handleRemoveExistingVideo(idx)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center text-xs shadow cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}

                    {/* Selected Local Videos */}
                    {selectedVideoFiles.map((file, idx) => (
                      <div key={`select-vid-${idx}`} className="relative aspect-square rounded-xl overflow-hidden border border-cyan-400 bg-slate-950 flex flex-col items-center justify-center p-1 text-center">
                        <Film className="w-5 h-5 text-cyan-400" />
                        <span className="text-[8px] font-bold text-cyan-200 truncate max-w-full px-1">
                          {file.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSelectedVideo(idx)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 text-white flex items-center justify-center text-xs shadow cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}

                    {/* Add Video Button */}
                    {existingVideoUrls.length + selectedVideoFiles.length < 4 && (
                      <button
                        type="button"
                        onClick={() => videoInputRef.current?.click()}
                        className="aspect-square rounded-xl border-2 border-dashed border-slate-700 hover:border-cyan-400 bg-slate-900/60 flex flex-col items-center justify-center gap-1 text-slate-400 hover:text-cyan-300 transition cursor-pointer"
                      >
                        <Upload className="w-4 h-4 text-cyan-400" />
                        <span className="text-[9px] font-bold">Select Video</span>
                      </button>
                    )}
                  </div>
                </div>

              </div>

              {/* Published Toggle */}
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="isActiveToggle"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-700 text-amber-500 focus:ring-amber-400 cursor-pointer"
                />
                <label htmlFor="isActiveToggle" className="text-xs font-bold text-slate-200 cursor-pointer">
                  Publish product immediately to Catalog
                </label>
              </div>

              {/* Upload Progress Indicator */}
              {isSubmitting && (
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                    <span className="flex items-center gap-1.5">
                      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                      {uploadStatusText || 'Saving product...'}
                    </span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-800">
                    <div 
                      className="bg-gradient-to-r from-amber-500 to-yellow-400 h-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Submit Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white font-bold text-xs transition cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 font-black text-xs hover:brightness-110 active:scale-95 transition shadow-lg shadow-amber-500/30 cursor-pointer flex items-center gap-1.5"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Uploading & Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 stroke-[3]" />
                      <span>{editingProductId ? 'Update Product' : 'Publish Product'}</span>
                    </>
                  )}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* Manual Paste Master Catalog Data Modal */}
      {showPasteModal && (
        <div className="fixed inset-0 z-[160] bg-black/80 backdrop-blur-md p-4 flex items-center justify-center overflow-y-auto">
          <div className="bg-[#080d1a] border border-blue-500/40 rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Clipboard className="w-4 h-4 text-blue-400" />
                Paste Master Catalog JSON Payload
              </h3>
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Paste the structured product JSON copied from the Mobile Master Catalog:
            </p>
            <textarea
              value={pastedJsonText}
              onChange={(e) => setPastedJsonText(e.target.value)}
              rows={8}
              placeholder='{"brand": "Samsung", "model": "Galaxy S24 Ultra", ...}'
              className="w-full bg-[#040711] border border-slate-700 text-blue-300 font-mono text-[11px] rounded-xl p-3 focus:outline-none"
            />
            {pasteError && (
              <p className="text-xs text-rose-400 font-bold">{pasteError}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handlePasteMasterCatalogPayload(pastedJsonText)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs cursor-pointer"
              >
                Preview Master Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Review Master Catalog Data Before Applying (Preview Modal) */}
      {showPastePreviewModal && pendingPastedPayload && (
        <div className="fixed inset-0 z-[170] bg-black/85 backdrop-blur-md p-4 flex items-center justify-center overflow-y-auto">
          <div className="bg-[#091122] border border-blue-500/50 rounded-3xl p-5 max-w-lg w-full space-y-4 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-black text-white">Review Master Catalog Data Before Applying</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPastePreviewModal(false)}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Product Header & Image */}
              <div className="flex gap-3 p-3 rounded-2xl bg-[#040711] border border-slate-800">
                <div className="w-20 h-20 rounded-xl bg-slate-900 overflow-hidden shrink-0 border border-slate-800">
                  {pendingPastedPayload.imageUrl ? (
                    <img
                      src={pendingPastedPayload.imageUrl}
                      alt={pendingPastedPayload.model}
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-black uppercase text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded">
                      {pendingPastedPayload.brand}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {pendingPastedPayload.modelNumber}
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-white truncate">
                    {pendingPastedPayload.model}
                  </h4>
                  <p className="text-[11px] text-slate-400 truncate">
                    {pendingPastedPayload.series} • {pendingPastedPayload.launchYear}
                  </p>
                </div>
              </div>

              {/* Verified Specs Checklist */}
              <div className="p-3 rounded-2xl bg-[#040711] border border-slate-800 space-y-1.5">
                <span className="font-bold text-slate-300 block text-[11px]">Verified Specifications to Auto-Fill:</span>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  <div><span className="text-slate-500">Display:</span> <span className="text-slate-200 font-semibold">{pendingPastedPayload.display.size}</span></div>
                  <div><span className="text-slate-500">Processor:</span> <span className="text-slate-200 font-semibold truncate block">{pendingPastedPayload.processor}</span></div>
                  <div><span className="text-slate-500">Rear Cam:</span> <span className="text-slate-200 font-semibold truncate block">{pendingPastedPayload.rearCamera}</span></div>
                  <div><span className="text-slate-500">Battery:</span> <span className="text-slate-200 font-semibold">{pendingPastedPayload.battery}</span></div>
                  <div><span className="text-slate-500">RAM:</span> <span className="text-blue-300 font-semibold">{pendingPastedPayload.ramVariants.join(', ')}</span></div>
                  <div><span className="text-slate-500">Storage:</span> <span className="text-blue-300 font-semibold">{pendingPastedPayload.storageVariants.join(', ')}</span></div>
                </div>
              </div>

              {/* Safeguards & Unverified Flags Banner */}
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[11px] space-y-1 text-amber-200">
                <span className="font-black flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                  Mandatory Super Admin Review Checklist:
                </span>
                <ul className="list-disc pl-4 space-y-0.5 text-[10px] text-amber-200/90 leading-relaxed">
                  <li><strong>PTA Approval:</strong> Must be verified per device IMEI. NOT marked PTA Approved automatically.</li>
                  <li><strong>Condition:</strong> Must be selected as New or Pre-Owned.</li>
                  <li><strong>Sale Price &amp; Stock:</strong> Master data does not invent sale prices or inventory. Please enter manually.</li>
                </ul>
              </div>

              {/* Existing Values Warning */}
              {(name.trim() || mobileModel.trim()) && (
                <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-[10px] text-blue-300">
                  ℹ️ Applying this master record will update the current phone specifications and load the verified product photo into your gallery. Existing price and stock values will be preserved.
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPastePreviewModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white font-bold text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmApplyMasterPayload}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs flex items-center gap-1.5 transition shadow-lg shadow-blue-600/30 cursor-pointer"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>Confirm &amp; Apply Master Data</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRODUCTS TABLE / LIST */}
      {isLoading ? (
        <div className="py-8 text-center space-y-2">
          <Loader2 className="w-6 h-6 animate-spin text-amber-400 mx-auto" />
          <p className="text-xs font-bold text-slate-400">Syncing catalog inventory...</p>
        </div>
      ) : products.length === 0 ? (
        <div className="p-4 text-center bg-[#050a14] border border-slate-800 rounded-xl space-y-2">
          <p className="text-xs text-slate-400">No products created yet.</p>
          <button
            type="button"
            onClick={handleOpenAddForm}
            className="text-xs font-bold text-amber-400 underline hover:text-amber-300"
          >
            + Add First Product
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {products.map((product) => (
            <div
              key={product.id}
              className={`p-3 rounded-2xl border flex items-center justify-between gap-3 transition ${
                product.isActive 
                  ? 'bg-[#050a14] border-slate-800' 
                  : 'bg-slate-950/80 border-slate-800/50 opacity-75'
              }`}
            >
              {/* Product Thumbnail & Details */}
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                  {product.imageUrls[0] ? (
                    <img
                      src={product.imageUrls[0]}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package className="w-5 h-5 text-slate-600" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-xs font-bold text-white truncate">
                      {product.name}
                    </h4>
                    {!product.isActive && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                        Draft
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-400">
                    <span className="text-amber-400 font-bold">
                      {product.variants && product.variants.length > 0
                        ? (() => {
                            const activePrices = product.variants
                              .filter((v) => v.isActive !== false && v.price > 0)
                              .map((v) => v.price);
                            const prices = activePrices.length > 0 ? activePrices : product.variants.map((v) => v.price);
                            const minP = Math.min(...prices);
                            const maxP = Math.max(...prices);
                            return minP === maxP
                              ? `Rs. ${minP.toLocaleString()}`
                              : `Rs. ${minP.toLocaleString()} – Rs. ${maxP.toLocaleString()}`;
                          })()
                        : `Rs. ${(product.discountPrice || product.originalPrice).toLocaleString()}`}
                    </span>
                    <span>
                      • Stock:{' '}
                      {product.variants && product.variants.length > 0
                        ? product.variants
                            .filter((v) => v.isActive !== false)
                            .reduce((s, v) => s + Math.max(0, Number(v.stock) || 0), 0)
                        : product.stock}
                    </span>
                    {product.variants && product.variants.length > 0 && (
                      <span className="text-cyan-300 font-semibold">• {product.variants.length} Variants</span>
                    )}
                    <span>• {product.imageUrls.length} Photos, {product.videoUrls.length} Videos</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1.5 shrink-0">
                {/* Publish/Unpublish Toggle */}
                <button
                  type="button"
                  onClick={() => handleTogglePublish(product.id, product.isActive, product.name)}
                  title={product.isActive ? 'Unpublish Product' : 'Publish Product'}
                  className={`p-1.5 rounded-xl border transition cursor-pointer ${
                    product.isActive 
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20' 
                      : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  {product.isActive ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>

                {/* Edit Button */}
                <button
                  type="button"
                  onClick={() => handleOpenEditForm(product)}
                  title="Edit Product"
                  className="p-1.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-amber-300 hover:border-amber-500/50 transition cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>

                {/* Delete Button */}
                <button
                  type="button"
                  onClick={() => handleDeleteProduct(product.id, product.name)}
                  title="Delete Product"
                  className="p-1.5 rounded-xl bg-red-950/40 border border-red-500/30 text-red-400 hover:bg-red-900/60 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

            </div>
          ))}
        </div>
      )}

      {/* Phase 9: KING Coins & Rewards Admin Controls */}
      {!hideRewardsSection && (
        <KingShopAdminSection isSuperAdminAuthed={isSuperAdminAuthed} showToast={showToast} />
      )}

      {/* In-App Product Delete Confirmation Dialog */}
      {pendingDeleteProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-delete-confirm-title"
          onClick={() => !isDeletingProduct && setPendingDeleteProduct(null)}
          className="fixed inset-0 z-[180] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#0b1222] border border-rose-500/40 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 id="catalog-delete-confirm-title" className="text-sm font-black text-white">
                  Delete Catalog Product?
                </h4>
                <p className="text-xs text-slate-300 mt-1">
                  This will permanently remove <span className="font-bold text-amber-300">&quot;{pendingDeleteProduct.name}&quot;</span> from the catalog.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isDeletingProduct}
                onClick={() => setPendingDeleteProduct(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-slate-300 hover:text-white cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingProduct}
                onClick={() => void confirmDeleteProduct()}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-black text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDeletingProduct ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
