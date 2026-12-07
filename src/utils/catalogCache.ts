import type { CatalogProduct, SpecialOffer } from '../types/catalog';

const PRODUCTS_CACHE_KEY = 'king_shop_catalog_cache_v1';
const OFFERS_CACHE_KEY = 'king_shop_offers_cache_v1';

interface CachedPayload<T> {
  updatedAt: string;
  items: T[];
}

export function saveCachedProducts(products: CatalogProduct[]): void {
  if (typeof window === 'undefined' || !Array.isArray(products)) return;
  try {
    const payload: CachedPayload<CatalogProduct> = {
      updatedAt: new Date().toISOString(),
      items: products.slice(0, 120),
    };
    window.localStorage.setItem(PRODUCTS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedProducts(): { items: CatalogProduct[]; updatedAt: string | null } {
  if (typeof window === 'undefined') return { items: [], updatedAt: null };
  try {
    const raw = window.localStorage.getItem(PRODUCTS_CACHE_KEY);
    if (!raw) return { items: [], updatedAt: null };
    const parsed = JSON.parse(raw) as CachedPayload<CatalogProduct>;
    if (!parsed || !Array.isArray(parsed.items)) return { items: [], updatedAt: null };
    return { items: parsed.items, updatedAt: parsed.updatedAt || null };
  } catch {
    return { items: [], updatedAt: null };
  }
}

export function saveCachedSpecialOffers(offers: SpecialOffer[]): void {
  if (typeof window === 'undefined' || !Array.isArray(offers)) return;
  try {
    const payload: CachedPayload<SpecialOffer> = {
      updatedAt: new Date().toISOString(),
      items: offers.slice(0, 40),
    };
    window.localStorage.setItem(OFFERS_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedSpecialOffers(): SpecialOffer[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OFFERS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CachedPayload<SpecialOffer>;
    return Array.isArray(parsed?.items) ? parsed.items : [];
  } catch {
    return [];
  }
}
