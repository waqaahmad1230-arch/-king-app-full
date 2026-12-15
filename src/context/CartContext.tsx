import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { CatalogProduct } from '../types/catalog';

export interface CartItem {
  productId: string;
  variantId?: string;
  name: string;
  category: string;
  imageUrl: string;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  maxStock: number;
  brand?: string;
  model?: string;
  ram?: string;
  storage?: string;
  color?: string;
  ptaStatus?: 'official_pta_approved' | 'non_pta';
  condition?: 'new' | 'used';
  warranty?: string;
  tradeInSelected?: boolean;
}

export interface CartSelectionOptions {
  variant?: {
    id: string;
    ram: string;
    storage: string;
    price: number;
    stock: number;
    isActive?: boolean;
    color?: string;
  } | null;
  color?: string;
  ram?: string;
  storage?: string;
  condition?: 'new' | 'used';
  tradeInSelected?: boolean;
}

export function getCartItemKey(
  item: Pick<
    CartItem,
    'productId' | 'variantId' | 'color' | 'ram' | 'storage' | 'condition' | 'tradeInSelected'
  >
): string {
  return [
    item.productId,
    item.variantId || '',
    (item.color || '').trim().toLowerCase(),
    (item.ram || '').trim().toLowerCase(),
    (item.storage || '').trim().toLowerCase(),
    (item.condition || '').trim().toLowerCase(),
    item.tradeInSelected ? 'tradein' : '',
  ].join('::');
}

interface CartContextValue {
  items: CartItem[];
  totalItemsCount: number;
  subtotal: number;
  addItem: (
    product: CatalogProduct,
    quantity?: number,
    selection?: CartSelectionOptions
  ) => { ok: boolean; reason?: string };
  updateQuantity: (productIdOrKey: string, quantity: number) => void;
  removeItem: (productIdOrKey: string) => void;
  clearCart: () => void;
  syncWithCatalog: (products: CatalogProduct[]) => void;
}

const CART_STORAGE_KEY = 'king_shop_cart_v1';

const CartContext = createContext<CartContextValue | null>(null);

export function resolveProductUnitPrice(product: CatalogProduct): number {
  const orig = Math.max(0, Number(product.originalPrice) || 0);
  const disc = Number(product.discountPrice);
  return Number.isFinite(disc) && disc > 0 && disc < orig ? Math.round(disc) : Math.round(orig);
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x) => x && typeof x.productId === 'string') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  }, [items]);

  const addItem = useCallback(
    (
      product: CatalogProduct,
      quantity = 1,
      selection?: CartSelectionOptions
    ): { ok: boolean; reason?: string } => {
      if (product.isActive === false) {
        return { ok: false, reason: 'This product is currently unavailable.' };
      }

      const activeVar = selection?.variant || null;
      if (activeVar && activeVar.isActive === false) {
        return { ok: false, reason: 'This selected combination is currently unavailable.' };
      }

      const rawStock = activeVar ? Number(activeVar.stock) : Number(product.stock);
      const stock = Math.max(0, Math.floor(rawStock || 0));
      if (stock <= 0) {
        return { ok: false, reason: 'This selection is currently out of stock.' };
      }

      const maxAllowed = Math.min(20, stock);
      const reqQty = Math.max(1, Math.floor(quantity || 1));
      const unitPrice = activeVar
        ? Math.round(Number(activeVar.price) || 0)
        : resolveProductUnitPrice(product);
      if (unitPrice <= 0) {
        return { ok: false, reason: 'Invalid product pricing.' };
      }

      const resolvedOriginalPrice = activeVar
        ? unitPrice
        : Math.round(Number(product.originalPrice) || unitPrice);
      const resolvedColor = (selection?.color || activeVar?.color || product.color || '').trim() || undefined;
      const resolvedRam = (selection?.ram || activeVar?.ram || product.ram || '').trim() || undefined;
      const resolvedStorage = (selection?.storage || activeVar?.storage || product.storage || '').trim() || undefined;
      const resolvedCondition = selection?.condition || product.condition;
      const resolvedTradeIn = Boolean(selection?.tradeInSelected && product.tradeInEligible);

      const candidateEntry: CartItem = {
        productId: product.id,
        variantId: activeVar?.id,
        name: product.name,
        category: product.category,
        imageUrl: product.imageUrls?.[0] || '',
        unitPrice,
        originalPrice: resolvedOriginalPrice,
        quantity: Math.min(maxAllowed, reqQty),
        maxStock: maxAllowed,
        brand: product.brand,
        model: product.model,
        ram: resolvedRam,
        storage: resolvedStorage,
        color: resolvedColor,
        ptaStatus: product.ptaStatus,
        condition: resolvedCondition,
        warranty: product.warranty,
        ...(resolvedTradeIn ? { tradeInSelected: true } : {}),
      };
      const candidateKey = getCartItemKey(candidateEntry);

      let cappedNotice: string | undefined;
      setItems((prev) => {
        const idx = prev.findIndex((entry) => getCartItemKey(entry) === candidateKey);
        if (idx >= 0) {
          const existing = prev[idx];
          const nextQty = Math.min(maxAllowed, existing.quantity + reqQty);
          if (existing.quantity + reqQty > maxAllowed) {
            cappedNotice = `Only ${maxAllowed} units available right now.`;
          }
          const next = [...prev];
          next[idx] = {
            ...existing,
            ...candidateEntry,
            imageUrl: product.imageUrls?.[0] || existing.imageUrl || '',
            quantity: nextQty,
          };
          return next;
        }

        if (reqQty > maxAllowed) {
          cappedNotice = `Only ${maxAllowed} units available right now.`;
        }
        return [...prev, candidateEntry];
      });

      return { ok: true, reason: cappedNotice };
    },
    []
  );

  const updateQuantity = useCallback((productIdOrKey: string, quantity: number) => {
    const qty = Math.floor(quantity);
    setItems((prev) => {
      if (qty <= 0) {
        return prev.filter(
          (item) => getCartItemKey(item) !== productIdOrKey && item.productId !== productIdOrKey
        );
      }
      return prev.map((item) => {
        if (getCartItemKey(item) !== productIdOrKey && item.productId !== productIdOrKey) {
          return item;
        }
        const limit = Math.max(1, Math.min(20, item.maxStock || 20));
        return { ...item, quantity: Math.max(1, Math.min(limit, qty)) };
      });
    });
  }, []);

  const removeItem = useCallback((productIdOrKey: string) => {
    setItems((prev) =>
      prev.filter(
        (item) => getCartItemKey(item) !== productIdOrKey && item.productId !== productIdOrKey
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const syncWithCatalog = useCallback((products: CatalogProduct[]) => {
    if (!Array.isArray(products) || products.length === 0) return;
    const byId = new Map(products.map((p) => [p.id, p]));
    setItems((prev) => {
      if (prev.length === 0) return prev;
      let changed = false;
      const next = prev.map((item) => {
        const live = byId.get(item.productId);
        if (!live) return item;

        const liveVariants = Array.isArray(live.variants) ? live.variants : [];
        let matchedVar: NonNullable<CatalogProduct['variants']>[number] | undefined;
        let isVariantItem = false;

        if (liveVariants.length > 0 && (item.variantId || item.ram || item.storage || item.color)) {
          isVariantItem = true;
          const hasColorVariants = liveVariants.some((v) => Boolean(v.color && v.color.trim()));
          matchedVar =
            (item.variantId ? liveVariants.find((v) => v.id === item.variantId) : undefined) ||
            liveVariants.find((v) => {
              const colorOk =
                !hasColorVariants ||
                !item.color ||
                !v.color ||
                v.color.trim().toLowerCase() === item.color.trim().toLowerCase();
              const ramOk = !item.ram || v.ram.trim().toLowerCase() === item.ram.trim().toLowerCase();
              const romOk =
                !item.storage || v.storage.trim().toLowerCase() === item.storage.trim().toLowerCase();
              return colorOk && ramOk && romOk;
            });
        }

        const stock =
          live.isActive === false
            ? 0
            : isVariantItem
            ? matchedVar && matchedVar.isActive !== false
              ? Math.max(0, Math.floor(Number(matchedVar.stock) || 0))
              : 0
            : Math.max(0, Math.floor(Number(live.stock) || 0));

        const unitPrice =
          isVariantItem && matchedVar
            ? Math.round(Number(matchedVar.price) || 0)
            : isVariantItem
            ? item.unitPrice
            : resolveProductUnitPrice(live);

        const nextOriginalPrice = isVariantItem
          ? unitPrice
          : Math.round(Number(live.originalPrice) || unitPrice);

        const maxStock = Math.min(20, stock);
        const clampedQty = stock > 0 ? Math.min(item.quantity, maxStock) : item.quantity;
        const nextVariantId = matchedVar?.id || item.variantId;

        if (
          live.name !== item.name ||
          unitPrice !== item.unitPrice ||
          nextOriginalPrice !== item.originalPrice ||
          maxStock !== item.maxStock ||
          clampedQty !== item.quantity ||
          nextVariantId !== item.variantId ||
          (live.imageUrls?.[0] || '') !== item.imageUrl
        ) {
          changed = true;
          return {
            ...item,
            variantId: nextVariantId,
            name: live.name,
            category: live.category,
            imageUrl: live.imageUrls?.[0] || item.imageUrl,
            unitPrice,
            originalPrice: nextOriginalPrice,
            maxStock,
            quantity: clampedQty,
          };
        }
        return item;
      });
      return changed ? next : prev;
    });
  }, []);

  const totalItemsCount = useMemo(
    () => items.reduce((sum, item) => sum + Math.max(0, item.quantity), 0),
    [items]
  );

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalItemsCount,
      subtotal,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      syncWithCatalog,
    }),
    [items, totalItemsCount, subtotal, addItem, updateQuantity, removeItem, clearCart, syncWithCatalog]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
