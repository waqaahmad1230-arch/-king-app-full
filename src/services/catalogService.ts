import { 
  collection, 
  getDocs, 
  doc, 
  getDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  onSnapshot, 
  query, 
  where,
  orderBy 
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { CatalogProduct, SpecialOffer } from '../types/catalog';
import { handleFirestoreError, OperationType } from './firestoreErrorHandler';
import {
  generateSpecialOfferWhatsAppUrl,
  buildSpecialOfferWhatsAppMessage,
  type SpecialOfferWhatsAppOptions,
} from '../utils/specialOffers';
import { openDirectWhatsAppChat } from '../utils/whatsappOrder';

export const KING_SHOP_WHATSAPP_NUMBER = '923258448284';
export const OWNER_WHATSAPP = '923258448284';

export const PRESET_VISUAL_COLORS: ReadonlyArray<{ name: string; hex: string }> = [
  { name: 'Black', hex: '#000000' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Red', hex: '#DC2626' },
  { name: 'Green', hex: '#16A34A' },
  { name: 'Gold', hex: '#D4AF37' },
  { name: 'Silver', hex: '#C0C0C0' },
  { name: 'Gray', hex: '#64748B' },
  { name: 'Purple', hex: '#9333EA' },
  { name: 'Pink', hex: '#EC4899' },
  { name: 'Orange', hex: '#EA580C' },
  { name: 'Teal', hex: '#0D9488' },
  { name: 'Navy', hex: '#1E3A8A' },
  { name: 'Natural Titanium', hex: '#A8A29E' },
];

const COMMON_COLOR_NAME_TO_HEX: Record<string, string> = {
  black: '#000000',
  white: '#FFFFFF',
  blue: '#2563EB',
  red: '#DC2626',
  green: '#16A34A',
  yellow: '#EAB308',
  purple: '#9333EA',
  violet: '#7C3AED',
  pink: '#EC4899',
  rose: '#F43F5E',
  'rose gold': '#E0BFB8',
  orange: '#EA580C',
  gold: '#D4AF37',
  silver: '#C0C0C0',
  gray: '#64748B',
  grey: '#64748B',
  titanium: '#8B8D8F',
  'natural titanium': '#A8A29E',
  'titanium black': '#1C1917',
  'titanium gray': '#6B7280',
  'titanium grey': '#6B7280',
  'titanium blue': '#3B5978',
  'titanium violet': '#5B4B6B',
  'titanium yellow': '#E5D38E',
  'desert titanium': '#C2A382',
  'desert gold': '#C9A978',
  midnight: '#111827',
  'midnight black': '#111827',
  'midnight blue': '#1E3A8A',
  starlight: '#F5F5F0',
  graphite: '#374151',
  'space black': '#18181B',
  'space gray': '#52525B',
  'space grey': '#52525B',
  obsidian: '#18181B',
  porcelain: '#F4F4F0',
  hazel: '#848C82',
  bay: '#7EB6D9',
  coral: '#F97316',
  mint: '#6EE7B7',
  lavender: '#C4B5FD',
  teal: '#0D9488',
  cyan: '#06B6D4',
  'sky blue': '#38BDF8',
  navy: '#1E3A8A',
  'navy blue': '#1E3A8A',
  'dark blue': '#1D4ED8',
  'light blue': '#60A5FA',
  'royal blue': '#1D4ED8',
  'ice blue': '#BAE6FD',
  maroon: '#7F1D1D',
  burgundy: '#881337',
  crimson: '#B91C1C',
  emerald: '#059669',
  'forest green': '#14532D',
  olive: '#65A30D',
  cream: '#FEFCE8',
  beige: '#E7E5D8',
  champagne: '#EFE1C6',
  bronze: '#B45309',
  copper: '#B87333',
  brown: '#78350F',
};

const COLOR_KEYWORD_FALLBACKS: Array<[string, string]> = [
  ['white', '#FFFFFF'],
  ['starlight', '#F5F5F0'],
  ['porcelain', '#F4F4F0'],
  ['cream', '#FEFCE8'],
  ['beige', '#E7E5D8'],
  ['black', '#000000'],
  ['obsidian', '#18181B'],
  ['midnight', '#111827'],
  ['graphite', '#374151'],
  ['navy', '#1E3A8A'],
  ['sky blue', '#38BDF8'],
  ['ice blue', '#BAE6FD'],
  ['blue', '#2563EB'],
  ['maroon', '#7F1D1D'],
  ['burgundy', '#881337'],
  ['crimson', '#B91C1C'],
  ['red', '#DC2626'],
  ['mint', '#6EE7B7'],
  ['emerald', '#059669'],
  ['green', '#16A34A'],
  ['gold', '#D4AF37'],
  ['rose', '#E0BFB8'],
  ['pink', '#EC4899'],
  ['lavender', '#C4B5FD'],
  ['violet', '#7C3AED'],
  ['purple', '#9333EA'],
  ['teal', '#0D9488'],
  ['cyan', '#06B6D4'],
  ['orange', '#EA580C'],
  ['coral', '#F97316'],
  ['yellow', '#EAB308'],
  ['silver', '#C0C0C0'],
  ['bronze', '#B45309'],
  ['copper', '#B87333'],
  ['brown', '#78350F'],
  ['gray', '#64748B'],
  ['grey', '#64748B'],
  ['titanium', '#8B8D8F'],
];

export function normalizeHexColor(raw?: string | null): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const shortMatch = /^#([0-9a-fA-F]{3})$/.exec(trimmed);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const fullMatch = /^#([0-9a-fA-F]{6})$/.exec(trimmed);
  if (fullMatch) {
    return `#${fullMatch[1].toUpperCase()}`;
  }
  return null;
}

export function isLightColorHex(hex: string): boolean {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return false;
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance >= 210;
}

export function inferColorNameFromHex(rawHex: string): string {
  const hex = normalizeHexColor(rawHex);
  if (!hex) return rawHex.trim();

  const exactPreset = PRESET_VISUAL_COLORS.find((p) => p.hex.toUpperCase() === hex);
  if (exactPreset) return exactPreset.name;

  if (hex === '#0000FF') return 'Blue';
  if (hex === '#FF0000') return 'Red';
  if (hex === '#00FF00' || hex === '#008000') return 'Green';
  if (hex === '#FFFF00') return 'Yellow';

  // Close visual match to primary palette
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  let best: { name: string; dist: number } | null = null;
  for (const preset of PRESET_VISUAL_COLORS) {
    const pr = parseInt(preset.hex.slice(1, 3), 16);
    const pg = parseInt(preset.hex.slice(3, 5), 16);
    const pb = parseInt(preset.hex.slice(5, 7), 16);
    const dist = Math.hypot(r - pr, g - pg, b - pb);
    if (dist <= 32 && (!best || dist < best.dist)) {
      best = { name: preset.name, dist };
    }
  }
  return best ? best.name : hex;
}

export function sanitizeColorHexMap(rawMap: unknown): Record<string, string> | undefined {
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return undefined;
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawMap as Record<string, unknown>)) {
    const key = String(k || '').trim();
    const hex = normalizeHexColor(typeof v === 'string' ? v : null);
    if (key && hex) {
      clean[key] = hex;
    }
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

export function resolveProductColorHex(
  colorName: string,
  colorHexMap?: Record<string, string>,
  explicitHex?: string
): string {
  const explicitValid = normalizeHexColor(explicitHex);
  if (explicitValid) return explicitValid;

  const trimmed = String(colorName || '').trim();
  if (!trimmed) return '#64748B';

  if (colorHexMap && typeof colorHexMap === 'object') {
    const direct = normalizeHexColor(colorHexMap[trimmed]);
    if (direct) return direct;
    const lowerTarget = trimmed.toLowerCase();
    for (const [k, v] of Object.entries(colorHexMap)) {
      if (k.trim().toLowerCase() === lowerTarget) {
        const mapped = normalizeHexColor(v);
        if (mapped) return mapped;
      }
    }
  }

  const inlineHex = normalizeHexColor(trimmed);
  if (inlineHex) return inlineHex;

  const lower = trimmed.toLowerCase();
  if (COMMON_COLOR_NAME_TO_HEX[lower]) {
    return COMMON_COLOR_NAME_TO_HEX[lower];
  }

  for (const [kw, hex] of COLOR_KEYWORD_FALLBACKS) {
    if (lower.includes(kw)) return hex;
  }

  return '#64748B';
}

/**
 * Subscribe to real-time catalog products list from Firestore catalog_products collection
 */
export function subscribeCatalogProducts(
  includeInactive: boolean,
  callback: (products: CatalogProduct[]) => void,
  onError?: (err: any) => void
): () => void {
  const colRef = collection(db, 'catalog_products');
  // When includeInactive = false, query with where("isActive", "==", true) to satisfy Firestore security rules
  const targetQuery = includeInactive 
    ? query(colRef)
    : query(colRef, where('isActive', '==', true));

  return onSnapshot(
    targetQuery,
    (snapshot) => {
      const list: CatalogProduct[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data({ serverTimestamps: 'estimate' });
        const item: CatalogProduct = {
          id: docSnap.id,
          name: data.name || 'KING Product',
          description: data.description || '',
          originalPrice: Number(data.originalPrice) || 0,
          discountPrice: data.discountPrice !== undefined && data.discountPrice !== null ? Number(data.discountPrice) : undefined,
          stock: Number(data.stock) || 0,
          category: data.category || 'General',
          imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls : [],
          videoUrls: Array.isArray(data.videoUrls) ? data.videoUrls : [],
          isActive: data.isActive !== false,
          createdAt: data.createdAt || new Date().toISOString(),
          updatedAt: data.updatedAt || new Date().toISOString(),

          // Integrated Mobile phone attributes
          brand: data.brand || undefined,
          model: data.model || undefined,
          ram: data.ram || undefined,
          storage: data.storage || undefined,
          color: data.color || undefined,
          colors: Array.isArray(data.colors)
            ? data.colors
                .filter((c: unknown) => typeof c === 'string' && c.trim().length > 0)
                .map((c: string) => c.trim())
            : undefined,
          ...(sanitizeColorHexMap(data.colorHexMap)
            ? { colorHexMap: sanitizeColorHexMap(data.colorHexMap) }
            : {}),
          condition: data.condition || undefined,
          ptaStatus: data.ptaStatus || undefined,
          warranty: data.warranty || undefined,
          tradeInEligible:
            data.tradeInEligible !== undefined ? Boolean(data.tradeInEligible) : undefined,
          tradeInEstimate:
            data.tradeInEstimate !== undefined &&
            data.tradeInEstimate !== null &&
            !isNaN(Number(data.tradeInEstimate))
              ? Number(data.tradeInEstimate)
              : undefined,
          installmentEligible: data.installmentEligible !== undefined ? Boolean(data.installmentEligible) : undefined,
          minDownPaymentPercent: data.minDownPaymentPercent !== undefined ? Number(data.minDownPaymentPercent) : undefined,
          allowedTenures: Array.isArray(data.allowedTenures) ? data.allowedTenures : undefined,
          variants: Array.isArray(data.variants)
            ? data.variants.map((v: any, idx: number) => ({
                id: typeof v?.id === 'string' && v.id.trim() ? v.id.trim() : `var_${docSnap.id}_${idx}`,
                ram: String(v?.ram || '').trim(),
                storage: String(v?.storage || '').trim(),
                price: Number(v?.price) || 0,
                stock: Math.max(0, Number(v?.stock) || 0),
                isActive: v?.isActive !== false,
                ...(typeof v?.color === 'string' && v.color.trim() ? { color: v.color.trim() } : {}),
                ...(normalizeHexColor(v?.colorHex) ? { colorHex: normalizeHexColor(v?.colorHex)! } : {}),
              }))
            : undefined,
          ...(Array.isArray(data.availableConditions)
            ? {
                availableConditions: data.availableConditions.filter(
                  (c: unknown) => c === 'new' || c === 'used'
                ),
              }
            : {}),
        } as CatalogProduct;

        if (includeInactive || item.isActive) {
          list.push(item);
        }
      });

      // Sort newest first
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      // Return strictly real items without demo mixing
      callback(list);
    },
    (err) => {
      console.warn('Notice: catalog_products snapshot notice:', err?.message || err);
      if (onError) onError(err);
      callback([]);
    }
  );
}

export const CATALOG_LAST_SEEN_KEY = 'king_catalog_last_seen';
export const CATALOG_SEEN_EVENT = 'king-catalog-seen';

export function getCatalogLastSeenAt(): string {
  if (typeof window === 'undefined') return '1970-01-01T00:00:00.000Z';
  try {
    return window.localStorage.getItem(CATALOG_LAST_SEEN_KEY) || '1970-01-01T00:00:00.000Z';
  } catch {
    return '1970-01-01T00:00:00.000Z';
  }
}

export function markCatalogAsSeen(timestamp: string = new Date().toISOString()): string {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CATALOG_LAST_SEEN_KEY, timestamp);
      window.dispatchEvent(new CustomEvent(CATALOG_SEEN_EVENT, { detail: { timestamp } }));
    } catch (err) {
      console.warn('Notice: failed to update catalog last seen timestamp:', err);
    }
  }
  return timestamp;
}

/**
 * Subscribe to count of active catalog_products added after lastSeenAtTimestamp
 */
export function subscribeNewCatalogProductCount(
  lastSeenAtTimestamp: string,
  callback: (count: number) => void,
  onError?: (err: any) => void
): () => void {
  const colRef = collection(db, 'catalog_products');
  const targetQuery = query(colRef, where('isActive', '==', true));

  return onSnapshot(
    targetQuery,
    (snapshot) => {
      let count = 0;
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (
          data.isActive !== false &&
          typeof data.createdAt === 'string' &&
          data.createdAt > lastSeenAtTimestamp
        ) {
          count += 1;
        }
      });
      callback(count);
    },
    (err) => {
      console.warn('Notice: catalog_products badge snapshot notice:', err?.message || err);
      if (onError) onError(err);
    }
  );
}

function getAdminUserEmail(): string | null {
  if (
    auth.currentUser &&
    auth.currentUser.email === 'waqaahmad1230@gmail.com' &&
    auth.currentUser.emailVerified === true
  ) {
    return auth.currentUser.email;
  }
  return null;
}

function sanitizeVariantsForFirestore(variants: unknown): Array<Record<string, any>> | undefined {
  if (!Array.isArray(variants)) return undefined;
  return variants
    .filter((v) => v && typeof v === 'object')
    .map((v: any, idx: number) => {
      const clean: Record<string, any> = {
        id: typeof v.id === 'string' && v.id.trim() ? v.id.trim() : `var_${Date.now()}_${idx}`,
        ram: String(v.ram || '').trim(),
        storage: String(v.storage || '').trim(),
        price: Math.max(0, Number(v.price) || 0),
        stock: Math.max(0, Math.floor(Number(v.stock) || 0)),
        isActive: v.isActive !== false,
      };
      if (typeof v.color === 'string' && v.color.trim()) {
        clean.color = v.color.trim();
      }
      const cleanHex = normalizeHexColor(v.colorHex);
      if (cleanHex) {
        clean.colorHex = cleanHex;
      }
      return clean;
    });
}

function stripUndefinedDeep(obj: Record<string, any>): Record<string, any> {
  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value === undefined) continue;
    cleaned[key] = value;
  }
  return cleaned;
}

/**
 * Save new catalog product to Firestore catalog_products collection
 */
export async function createCatalogProduct(
  productData: Omit<CatalogProduct, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const adminEmail = getAdminUserEmail();
  if (!adminEmail || adminEmail !== 'waqaahmad1230@gmail.com') {
    const errorMsg = 'Super Admin authentication required (waqaahmad1230@gmail.com with verified email). Please sign in first.';
    console.error('Catalog Error:', errorMsg);
    handleFirestoreError(new Error(errorMsg), OperationType.WRITE, 'catalog_products');
    throw new Error(errorMsg);
  }

  const now = new Date().toISOString();
  const payload: Record<string, any> = {
    name: productData.name.trim(),
    description: (productData.description || '').trim(),
    originalPrice: Number(productData.originalPrice),
    stock: Number(productData.stock),
    category: (productData.category || 'General').trim(),
    imageUrls: Array.isArray(productData.imageUrls) ? productData.imageUrls.slice(0, 4) : [],
    videoUrls: Array.isArray(productData.videoUrls) ? productData.videoUrls.slice(0, 4) : [],
    isActive: Boolean(productData.isActive),
    createdAt: now,
    updatedAt: now
  };

  if (productData.discountPrice !== undefined && productData.discountPrice !== null && !isNaN(Number(productData.discountPrice))) {
    payload.discountPrice = Number(productData.discountPrice);
  }

  // Preserve Mobile Smartphone attributes
  if (productData.brand) payload.brand = productData.brand.trim();
  if (productData.model) payload.model = productData.model.trim();
  if (productData.ram) payload.ram = productData.ram.trim();
  if (productData.storage) payload.storage = productData.storage.trim();
  if (productData.color) payload.color = productData.color.trim();
  if (Array.isArray(productData.colors)) {
    const cleanColors = Array.from(
      new Set(productData.colors.map((c) => String(c || '').trim()).filter(Boolean))
    );
    if (cleanColors.length > 0) payload.colors = cleanColors;
  }
  const cleanHexMap = sanitizeColorHexMap(productData.colorHexMap);
  if (cleanHexMap) payload.colorHexMap = cleanHexMap;
  if (productData.condition) payload.condition = productData.condition;
  if (productData.ptaStatus) payload.ptaStatus = productData.ptaStatus;
  if (productData.warranty) payload.warranty = productData.warranty.trim();
  if (productData.tradeInEligible !== undefined) {
    payload.tradeInEligible = Boolean(productData.tradeInEligible);
  }
  if (
    productData.tradeInEstimate !== undefined &&
    productData.tradeInEstimate !== null &&
    !isNaN(Number(productData.tradeInEstimate)) &&
    Number(productData.tradeInEstimate) > 0
  ) {
    payload.tradeInEstimate = Number(productData.tradeInEstimate);
  }
  const rawAvailConds = (productData as any).availableConditions;
  if (Array.isArray(rawAvailConds)) {
    const cleanConds = Array.from(new Set(rawAvailConds.filter((c: any) => c === 'new' || c === 'used')));
    if (cleanConds.length > 0) payload.availableConditions = cleanConds;
  }
  if (productData.installmentEligible !== undefined) payload.installmentEligible = Boolean(productData.installmentEligible);
  if (productData.minDownPaymentPercent !== undefined && !isNaN(Number(productData.minDownPaymentPercent))) {
    payload.minDownPaymentPercent = Number(productData.minDownPaymentPercent);
  }
  if (Array.isArray(productData.allowedTenures)) payload.allowedTenures = productData.allowedTenures;
  const cleanVariants = sanitizeVariantsForFirestore(productData.variants);
  if (cleanVariants) payload.variants = cleanVariants;

  // Immediately mark seen on the admin's own device so the admin does not get a badge for their own upload
  let prevLastSeen: string | null = null;
  if (typeof window !== 'undefined') {
    try {
      prevLastSeen = window.localStorage.getItem(CATALOG_LAST_SEEN_KEY);
    } catch {
      prevLastSeen = null;
    }
    markCatalogAsSeen(now);
  }

  try {
    const docRef = await addDoc(collection(db, 'catalog_products'), payload);
    return docRef.id;
  } catch (error) {
    if (typeof window !== 'undefined') {
      try {
        if (prevLastSeen !== null) {
          markCatalogAsSeen(prevLastSeen);
        } else {
          window.localStorage.removeItem(CATALOG_LAST_SEEN_KEY);
          window.dispatchEvent(
            new CustomEvent(CATALOG_SEEN_EVENT, { detail: { timestamp: '1970-01-01T00:00:00.000Z' } })
          );
        }
      } catch {
        // Ignore storage restore errors
      }
    }
    handleFirestoreError(error, OperationType.WRITE, 'catalog_products');
    throw error;
  }
}

/**
 * Update an existing catalog product document in Firestore
 */
export async function updateCatalogProduct(
  productId: string,
  productData: Partial<CatalogProduct>
): Promise<void> {
  const adminEmail = getAdminUserEmail();
  if (!adminEmail || adminEmail !== 'waqaahmad1230@gmail.com') {
    const errorMsg = 'Super Admin authentication required (waqaahmad1230@gmail.com with verified email). Please sign in first.';
    console.error('Catalog Error:', errorMsg);
    handleFirestoreError(new Error(errorMsg), OperationType.UPDATE, `catalog_products/${productId}`);
    throw new Error(errorMsg);
  }

  const docRef = doc(db, 'catalog_products', productId);
  const now = new Date().toISOString();

  const rawPayload: Record<string, any> = {
    ...productData,
    updatedAt: now
  };

  if (rawPayload.originalPrice !== undefined) rawPayload.originalPrice = Number(rawPayload.originalPrice);
  if (rawPayload.discountPrice !== undefined) {
    if (rawPayload.discountPrice !== null && !isNaN(Number(rawPayload.discountPrice))) {
      rawPayload.discountPrice = Number(rawPayload.discountPrice);
    } else {
      delete rawPayload.discountPrice;
    }
  }
  if (rawPayload.stock !== undefined) rawPayload.stock = Number(rawPayload.stock);
  if (Array.isArray(rawPayload.colors)) {
    rawPayload.colors = Array.from(
      new Set(rawPayload.colors.map((c: any) => String(c || '').trim()).filter(Boolean))
    );
  }
  if (rawPayload.colorHexMap !== undefined) {
    const cleanHexMap = sanitizeColorHexMap(rawPayload.colorHexMap);
    if (cleanHexMap) {
      rawPayload.colorHexMap = cleanHexMap;
    } else {
      delete rawPayload.colorHexMap;
    }
  }
  if (rawPayload.variants !== undefined) {
    const cleanVariants = sanitizeVariantsForFirestore(rawPayload.variants);
    if (cleanVariants) {
      rawPayload.variants = cleanVariants;
    } else {
      delete rawPayload.variants;
    }
  }
  if (Array.isArray(rawPayload.availableConditions)) {
    rawPayload.availableConditions = Array.from(
      new Set(rawPayload.availableConditions.filter((c: any) => c === 'new' || c === 'used'))
    );
  }
  if (rawPayload.tradeInEligible !== undefined) {
    rawPayload.tradeInEligible = Boolean(rawPayload.tradeInEligible);
  }
  if (rawPayload.tradeInEstimate !== undefined) {
    if (rawPayload.tradeInEstimate !== null && !isNaN(Number(rawPayload.tradeInEstimate)) && Number(rawPayload.tradeInEstimate) > 0) {
      rawPayload.tradeInEstimate = Number(rawPayload.tradeInEstimate);
    } else {
      rawPayload.tradeInEstimate = 0;
    }
  }

  delete rawPayload.id;
  const payload = stripUndefinedDeep(rawPayload);

  try {
    await updateDoc(docRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `catalog_products/${productId}`);
    throw error;
  }
}

/**
 * Quick toggle active status (publish / unpublish)
 */
export async function toggleProductActive(productId: string, currentIsActive: boolean): Promise<void> {
  const adminEmail = getAdminUserEmail();
  if (!adminEmail || adminEmail !== 'waqaahmad1230@gmail.com') {
    const errorMsg = 'Super Admin authentication required (waqaahmad1230@gmail.com with verified email). Please sign in first.';
    handleFirestoreError(new Error(errorMsg), OperationType.UPDATE, `catalog_products/${productId}`);
    throw new Error(errorMsg);
  }

  const docRef = doc(db, 'catalog_products', productId);
  try {
    await updateDoc(docRef, {
      isActive: !currentIsActive,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `catalog_products/${productId}`);
    throw error;
  }
}

/**
 * Delete product document from Firestore
 */
export async function deleteCatalogProduct(productId: string): Promise<void> {
  const adminEmail = getAdminUserEmail();
  if (!adminEmail || adminEmail !== 'waqaahmad1230@gmail.com') {
    const errorMsg = 'Super Admin authentication required (waqaahmad1230@gmail.com with verified email). Please sign in first.';
    handleFirestoreError(new Error(errorMsg), OperationType.DELETE, `catalog_products/${productId}`);
    throw new Error(errorMsg);
  }

  const docRef = doc(db, 'catalog_products', productId);
  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `catalog_products/${productId}`);
    throw error;
  }
}

export function buildWhatsAppOrderMessage(
  product: CatalogProduct,
  quantity = 1,
  variant?: {
    ram?: string;
    storage?: string;
    color?: string;
    condition?: string;
    tradeInSelected?: boolean;
    price?: number;
  }
): string {
  const qty = Math.max(1, Math.min(20, Math.floor(quantity || 1)));
  const effectivePrice =
    variant?.price !== undefined
      ? variant.price
      : product.discountPrice && product.discountPrice > 0
      ? product.discountPrice
      : product.originalPrice;
  const subtotal = effectivePrice * qty;

  const lines = [
    'Hello KING SHOP! 👑',
    'I want to order:',
    `🛍️ Product: ${product.name}`,
    `📦 Quantity: ${qty}`,
    `💰 Subtotal: Rs. ${subtotal.toLocaleString()}`,
    `🏷️ Category: ${product.category}`
  ];

  if (
    (product.category || '').toLowerCase() === 'mobiles' ||
    product.brand ||
    product.model ||
    product.ram ||
    product.storage ||
    variant?.ram ||
    variant?.storage ||
    variant?.color ||
    product.color
  ) {
    const specsList: string[] = [];
    if (product.brand || product.model) {
      specsList.push([product.brand, product.model].filter(Boolean).join(' '));
    }
    const color = variant?.color || product.color;
    if (color) specsList.push(`Color: ${color}`);

    const ram = variant?.ram || product.ram;
    const storage = variant?.storage || product.storage;
    if (ram && storage) {
      specsList.push(`${ram}/${storage}`);
    } else if (storage) {
      specsList.push(storage);
    } else if (ram) {
      specsList.push(ram);
    }

    const condition =
      variant?.condition === 'used'
        ? 'Used'
        : variant?.condition === 'new'
        ? 'Brand New (Box Pack)'
        : variant?.condition || (product.condition === 'used' ? 'Used' : 'Brand New (Box Pack)');
    if (condition) specsList.push(condition);

    if (variant?.tradeInSelected) {
      const est = Number(product.tradeInEstimate) || 0;
      specsList.push(est > 0 ? `Trade-in: Yes (Est. Rs. ${est.toLocaleString()})` : 'Trade-in: Yes');
    }

    if (product.ptaStatus) {
      specsList.push(product.ptaStatus === 'official_pta_approved' ? 'PTA Approved' : 'Non-PTA');
    }

    if (specsList.length > 0) {
      lines.push(`📱 Specs: ${specsList.join(' | ')}`);
    }
    if (product.warranty) {
      lines.push(`🛡️ Warranty: ${product.warranty}`);
    }
  }

  lines.push('Please confirm order!');
  return lines.join('\n');
}

/**
 * Helper to generate direct WhatsApp Order Link for a product (text-only, zero URLs)
 */
export function generateWhatsAppOrderUrl(
  product: CatalogProduct,
  customNumber?: string,
  useAppIntent = false,
  quantity = 1,
  variant?: {
    ram?: string;
    storage?: string;
    color?: string;
    condition?: string;
    tradeInSelected?: boolean;
    price?: number;
  }
): string {
  const phone = (customNumber || OWNER_WHATSAPP).replace(/[^0-9]/g, '');
  const message = buildWhatsAppOrderMessage(product, quantity, variant);
  const encoded = encodeURIComponent(message);
  if (useAppIntent) {
    return `whatsapp://send?phone=${phone}&text=${encoded}`;
  }
  return `https://wa.me/${phone}?text=${encoded}`;
}

/**
 * Direct WhatsApp chat redirect to owner (NO sharing popup, NO navigator.share, NO links in text)
 */
export function orderOnWhatsApp(
  product: CatalogProduct,
  customNumber?: string,
  quantity = 1,
  variant?: {
    ram?: string;
    storage?: string;
    color?: string;
    condition?: string;
    tradeInSelected?: boolean;
    price?: number;
  }
): void {
  if (typeof window === 'undefined') return;
  const message = buildWhatsAppOrderMessage(product, quantity, variant);
  const fallbackWebUrl = generateWhatsAppOrderUrl(product, customNumber, false, quantity, variant);
  openDirectWhatsAppChat({
    message,
    phoneNumber: customNumber || OWNER_WHATSAPP,
    fallbackWebUrl,
  });
}

export const handleOrderWhatsApp = orderOnWhatsApp;
export const openWhatsAppOrder = orderOnWhatsApp;

export function generateSpecialOfferOrderUrl(
  offer: SpecialOffer,
  options: SpecialOfferWhatsAppOptions = {},
  customNumber?: string
): string {
  return generateSpecialOfferWhatsAppUrl(offer, customNumber || OWNER_WHATSAPP, options);
}

export function orderSpecialOfferOnWhatsApp(
  offer: SpecialOffer,
  options: SpecialOfferWhatsAppOptions = {},
  customNumber?: string
): void {
  if (typeof window === 'undefined') return;
  const message = buildSpecialOfferWhatsAppMessage(offer, options);
  const fallbackWebUrl = generateSpecialOfferOrderUrl(offer, options, customNumber);
  openDirectWhatsAppChat({
    message,
    phoneNumber: customNumber || OWNER_WHATSAPP,
    fallbackWebUrl,
  });
}

