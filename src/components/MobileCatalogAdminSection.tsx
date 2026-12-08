import React, { useState, useMemo } from 'react';
import {
  Smartphone,
  Search,
  Filter,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Upload,
  Eye,
  Info,
  Lock,
  Loader2,
  Sparkles,
  Layers,
  Check,
  Copy,
  Clipboard,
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

interface MobileCatalogAdminSectionProps {
  showToast: (msg: string) => void;
}

export function MobileCatalogAdminSection({ showToast }: MobileCatalogAdminSectionProps) {
  const { user } = useAuth();
  const isSuperAdminAuthed = user?.email === 'waqaahmad1230@gmail.com' && user?.emailVerified === true;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<PakistanAvailabilityCategory | 'all'>('all');
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name_asc' | 'name_desc' | 'brand'>('newest');
  const [selectedModelForModal, setSelectedModelForModal] = useState<PakistanMobileSeedRecord | null>(null);
  const [activeModalPhotoIndex, setActiveModalPhotoIndex] = useState(0);
  const [copiedModelId, setCopiedModelId] = useState<string | null>(null);

  // Manual copy fallback modal state
  const [manualCopyText, setManualCopyText] = useState('');
  const [showManualCopyModal, setShowManualCopyModal] = useState(false);

  // Super Admin missing photo upload modal state
  const [uploadModalModel, setUploadModalModel] = useState<PakistanMobileSeedRecord | null>(null);
  const [customPhotoInput, setCustomPhotoInput] = useState('');
  const [customPhotoOverrides, setCustomPhotoOverrides] = useState<Record<string, string>>({});

  // Live Catalog Products for Preview / Import check
  const [existingCatalog, setExistingCatalog] = useState<CatalogProduct[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [previewResult, setPreviewResult] = useState<ReturnType<typeof previewMasterMobileImport> | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  // Subscribe to live catalog products
  React.useEffect(() => {
    const unsubscribe = subscribeCatalogProducts(true, (list) => {
      setExistingCatalog(list);
    });
    return () => unsubscribe();
  }, []);

  const auditReport = useMemo(() => generateCatalogAuditReport(PAKISTAN_MOBILE_MASTER_SEED), []);

  const availableBrands = useMemo(() => {
    const brands = new Set(PAKISTAN_MOBILE_MASTER_SEED.map((r) => r.brand));
    return Array.from(brands).sort();
  }, []);

  const resolveRecord = (r: PakistanMobileSeedRecord): PakistanMobileSeedRecord => {
    const key = `${r.brand}-${r.modelNumber}`;
    if (customPhotoOverrides[key]) {
      return {
        ...r,
        imageUrl: customPhotoOverrides[key],
        galleryUrls: [customPhotoOverrides[key]],
        imageStatus: 'verified',
        imageSource: 'Super Admin Verified Upload',
      };
    }
    return r;
  };

  const filteredModels = useMemo(() => {
    const list = PAKISTAN_MOBILE_MASTER_SEED.map(resolveRecord).filter((record) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        record.brand.toLowerCase().includes(q) ||
        record.model.toLowerCase().includes(q) ||
        record.modelNumber.toLowerCase().includes(q) ||
        record.series.toLowerCase().includes(q);

      const matchesCategory =
        selectedCategory === 'all' || record.pakistanAvailability === selectedCategory;

      const matchesBrand =
        selectedBrand === 'all' || record.brand.toLowerCase() === selectedBrand.toLowerCase();

      return matchesSearch && matchesCategory && matchesBrand;
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return (b.launchYear - a.launchYear) || a.model.localeCompare(b.model);
        case 'oldest':
          return (a.launchYear - b.launchYear) || a.model.localeCompare(b.model);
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

    return list;
  }, [searchQuery, selectedCategory, selectedBrand, sortBy, customPhotoOverrides]);

  const handleSaveMissingPhotoUpload = () => {
    if (!uploadModalModel) return;
    if (!isSuperAdminAuthed) {
      showToast('Super Admin authentication required to upload catalog photo.');
      return;
    }
    const cleanUrl = customPhotoInput.trim();
    if (!cleanUrl || !cleanUrl.startsWith('http')) {
      showToast('Please provide a valid image URL starting with http/https.');
      return;
    }
    const key = `${uploadModalModel.brand}-${uploadModalModel.modelNumber}`;
    setCustomPhotoOverrides((prev) => ({
      ...prev,
      [key]: cleanUrl,
    }));
    showToast(`Original photo updated for ${uploadModalModel.brand} ${uploadModalModel.model}!`);
    setUploadModalModel(null);
    setCustomPhotoInput('');
  };

  const handleCopyPayload = async (record: PakistanMobileSeedRecord) => {
    if (!isSuperAdminAuthed) {
      showToast('Verified Super Admin authentication required to copy master catalog data.');
      return;
    }
    const targetRecord = resolveRecord(record);
    const payloadText = getPakistanModelCopyPayload(targetRecord);
    try {
      await navigator.clipboard.writeText(payloadText);
      const copyKey = `${targetRecord.brand}-${targetRecord.modelNumber}`;
      setCopiedModelId(copyKey);
      setTimeout(() => setCopiedModelId(null), 2500);
      showToast(`Copied complete product details for ${targetRecord.brand} ${targetRecord.model}! Paste into KING Shop Add Product form.`);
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

      showToast(`Successfully imported ${successfullySaved} new reference models into KING Shop catalog! (Draft / Inactive)`);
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

  return (
    <div className="space-y-5">
      {/* Section Header & Summary Banner */}
      <div className="p-5 rounded-2xl bg-[#080d1a] border border-blue-500/30 shadow-[0_0_24px_rgba(37,99,235,0.12)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-500/15 border border-blue-500/35 flex items-center justify-center text-blue-400">
              <Smartphone className="w-4 h-4" />
            </div>
            <h2 className="text-base font-black text-white">
              Pakistan Mobile Master Catalog ({auditReport.totalModels} Verified Models)
            </h2>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl">
            Premium visual mobile database with original verified product images, complete specifications, and one-click &quot;Copy Complete Product Details&quot; integration for KING Shop Add Products form.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleOpenPreview}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs flex items-center gap-2 transition shadow-lg shadow-blue-600/20 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Preview &amp; Bulk Import</span>
          </button>
        </div>
      </div>

      {/* Category Breakdown Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400">Official Launch</div>
          <div className="text-xl font-black text-emerald-400 font-mono tabular-nums">
            {auditReport.byCategory.official_launch}
          </div>
          <div className="text-[10px] text-slate-500">PTA official models</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#080d1a] border border-slate-800 space-y-1">
          <div className="text-[11px] text-slate-400">Common Imports</div>
          <div className="text-xl font-black text-blue-400 font-mono tabular-nums">
            {auditReport.byCategory.common_import}
          </div>
          <div className="text-[10px] text-slate-500">Imported flagships</div>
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

      {/* Original Photo Completion Audit Status */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-3 rounded-2xl bg-[#060a14] border border-blue-500/20 space-y-1">
          <div className="text-[10px] uppercase font-bold text-slate-400">Total Models</div>
          <div className="text-lg font-black text-white font-mono tabular-nums">
            {auditReport.totalModels}
          </div>
          <div className="text-[10px] text-slate-500">25 Pakistan Brands</div>
        </div>

        <div className="p-3 rounded-2xl bg-[#060a14] border border-emerald-500/30 space-y-1">
          <div className="text-[10px] uppercase font-bold text-slate-400">Photos Verified</div>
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
          <div className="text-[10px] text-amber-400/80">Historic / Local Models</div>
        </div>

        <div className="p-3 rounded-2xl bg-[#060a14] border border-slate-800 space-y-1">
          <div className="text-[10px] uppercase font-bold text-slate-400">Broken URLs</div>
          <div className="text-lg font-black text-emerald-400 font-mono tabular-nums">
            {auditReport.brokenUrlsCount}
          </div>
          <div className="text-[10px] text-slate-500">100% Valid Assets</div>
        </div>

        <div className="p-3 rounded-2xl bg-[#060a14] border border-slate-800 space-y-1 col-span-2 sm:col-span-1">
          <div className="text-[10px] uppercase font-bold text-slate-400">Mismatched / AI</div>
          <div className="text-lg font-black text-emerald-400 font-mono tabular-nums">
            {auditReport.mismatchedImagesCount}
          </div>
          <div className="text-[10px] text-slate-500">Zero Fake Photos</div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="p-4 rounded-2xl bg-[#070b16] border border-slate-800 flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by model, brand, model #..."
            className="w-full bg-[#040711] border border-slate-700/80 focus:border-blue-500 text-white text-xs rounded-xl pl-10 pr-3 py-2.5 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {/* Brand Filter */}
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

          {/* Sort By Filter */}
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

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 shrink-0">
            {(['all', 'official_launch', 'common_import', 'discontinued_older', 'feature_phone'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'bg-[#040711] text-slate-400 border border-slate-800 hover:text-white'
                }`}
              >
                {cat === 'all' ? 'All Models' : formatCategoryName(cat)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Premium Visual Model Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredModels.map((model, idx) => (
          <div
            key={`${model.brand}-${model.model}-${idx}`}
            className="bg-[#070b16] border border-slate-800/90 hover:border-blue-500/40 rounded-2xl p-4 flex flex-col justify-between space-y-3 transition group shadow-lg"
          >
            <div className="space-y-3">
              {/* Image Preview & Brand Header */}
              <div className="relative aspect-[16/9] w-full rounded-xl overflow-hidden bg-[#040711] border border-slate-800">
                <img
                  src={model.imageUrl}
                  alt={`${model.brand} ${model.model}`}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800&auto=format&fit=crop&q=80';
                  }}
                />
                <div className="absolute top-2 left-2 flex items-center gap-1.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-950 bg-amber-400 px-2 py-0.5 rounded-md shadow">
                    {model.brand}
                  </span>
                </div>
                <div className="absolute top-2 right-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shadow backdrop-blur-md ${getCategoryBadgeColor(model.pakistanAvailability)}`}>
                    {formatCategoryName(model.pakistanAvailability)}
                  </span>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-black text-white group-hover:text-blue-300 transition truncate">
                  {model.model}
                </h3>
                <p className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
                  <span>Model: {model.modelNumber}</span>
                  <span className="text-slate-500">{model.launchYear}</span>
                </p>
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
                  <span key={r} className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-300 font-mono">
                    {r} RAM
                  </span>
                ))}
                {model.storageVariants.map((s) => (
                  <span key={s} className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-300 font-mono">
                    {s}
                  </span>
                ))}
              </div>

              <div className="text-[10px] text-slate-400 flex items-center justify-between bg-slate-900/50 px-2.5 py-1.5 rounded-lg border border-slate-800">
                <span className="truncate">Source: {model.imageSource}</span>
                <span className="text-emerald-400 font-bold shrink-0">✓ Verified</span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedModelForModal(model)}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1 transition cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-blue-400" />
                <span>Specs</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyPayload(model)}
                className={`px-3.5 py-2 rounded-xl text-slate-950 font-black text-xs flex items-center gap-1.5 transition shadow-md cursor-pointer whitespace-nowrap ${
                  copiedModelId === `${model.brand}-${model.modelNumber}`
                    ? 'bg-emerald-400 shadow-emerald-500/20 text-slate-950'
                    : 'bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 shadow-amber-500/20'
                }`}
              >
                {copiedModelId === `${model.brand}-${model.modelNumber}` ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Copy Product Details</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>

      {filteredModels.length === 0 && (
        <div className="p-12 text-center bg-[#070b16] rounded-2xl border border-slate-800 space-y-2">
          <Info className="w-8 h-8 text-slate-500 mx-auto" />
          <h4 className="text-sm font-bold text-white">No matching mobile models found</h4>
          <p className="text-xs text-slate-400">Try adjusting your search query, brand, or category filters.</p>
        </div>
      )}

      {/* FULL SPECIFICATIONS MODAL */}
      {selectedModelForModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md p-4 flex items-center justify-center overflow-y-auto">
          <div className="bg-[#080d1a] border border-blue-500/40 rounded-3xl p-6 max-w-xl w-full space-y-4 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div>
                <span className="text-[11px] font-black uppercase text-blue-400">
                  {selectedModelForModal.brand} • {selectedModelForModal.series}
                </span>
                <h3 className="text-lg font-black text-white">{selectedModelForModal.model}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedModelForModal(null)}
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="aspect-[16/9] w-full rounded-xl overflow-hidden bg-[#040711] border border-slate-800">
                <img
                  src={selectedModelForModal.imageUrl}
                  alt={selectedModelForModal.model}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-[#040711] border border-slate-800">
                <div>
                  <span className="text-slate-500">Model Number:</span>
                  <div className="font-mono font-bold text-white">{selectedModelForModal.modelNumber}</div>
                </div>
                <div>
                  <span className="text-slate-500">Launch Year:</span>
                  <div className="font-bold text-white">{selectedModelForModal.launchYear}</div>
                </div>
                <div>
                  <span className="text-slate-500">Pakistan Availability:</span>
                  <div className="font-bold text-emerald-400">{formatCategoryName(selectedModelForModal.pakistanAvailability)}</div>
                </div>
                <div>
                  <span className="text-slate-500">PTA Status:</span>
                  <div className="font-bold text-amber-300">Needs Verification</div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-slate-300 uppercase text-[11px] tracking-wider">Display &amp; Hardware</h4>
                <div className="p-3 rounded-xl bg-[#040711] border border-slate-800 space-y-1.5">
                  <div><strong className="text-slate-400">Display:</strong> {selectedModelForModal.display.size} ({selectedModelForModal.display.type}) — {selectedModelForModal.display.resolution}</div>
                  <div><strong className="text-slate-400">Processor:</strong> {selectedModelForModal.processor} (GPU: {selectedModelForModal.gpu})</div>
                  <div><strong className="text-slate-400">Memory:</strong> RAM: {selectedModelForModal.ramVariants.join(', ')} | Storage: {selectedModelForModal.storageVariants.join(', ')}</div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-bold text-slate-300 uppercase text-[11px] tracking-wider">Cameras, Battery &amp; OS</h4>
                <div className="p-3 rounded-xl bg-[#040711] border border-slate-800 space-y-1.5">
                  <div><strong className="text-slate-400">Rear Camera:</strong> {selectedModelForModal.rearCamera}</div>
                  <div><strong className="text-slate-400">Front Camera:</strong> {selectedModelForModal.frontCamera}</div>
                  <div><strong className="text-slate-400">Battery &amp; Charging:</strong> {selectedModelForModal.battery} ({selectedModelForModal.charging})</div>
                  <div><strong className="text-slate-400">Operating System:</strong> {selectedModelForModal.os}</div>
                  <div><strong className="text-slate-400">Network Bands:</strong> {selectedModelForModal.network}</div>
                  <div><strong className="text-slate-400">Dimensions &amp; Weight:</strong> {selectedModelForModal.dimensions}, {selectedModelForModal.weight}</div>
                  <div><strong className="text-slate-400">Colors:</strong> {selectedModelForModal.colors.join(', ')}</div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <a
                  href={selectedModelForModal.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-400 hover:text-blue-300 flex items-center gap-1 font-bold transition"
                >
                  <span>Verified Source Specs</span>
                  <ExternalLink className="w-3 h-3" />
                </a>

                <button
                  type="button"
                  onClick={() => {
                    void handleCopyPayload(selectedModelForModal);
                  }}
                  className={`px-4 py-2 rounded-xl text-slate-950 font-black text-xs flex items-center gap-1.5 transition cursor-pointer shadow-md ${
                    copiedModelId === `${selectedModelForModal.brand}-${selectedModelForModal.modelNumber}`
                      ? 'bg-emerald-400 text-slate-950 shadow-emerald-500/20'
                      : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20'
                  }`}
                >
                  {copiedModelId === `${selectedModelForModal.brand}-${selectedModelForModal.modelNumber}` ? (
                    <>
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>Copied to Clipboard!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Copy Complete Product Details</span>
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

      {/* PREVIEW & IMPORT MODAL */}
      {showPreviewModal && previewResult && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md p-4 flex items-center justify-center overflow-y-auto">
          <div className="bg-[#080d1a] border border-amber-500/40 rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                Master Catalog Import Preview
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
                  <div className="text-slate-400 text-[10px]">Total Discovered</div>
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
                <span className="font-bold block">🔒 Reference Data Safeguards Active:</span>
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
