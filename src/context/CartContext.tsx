import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { CatalogProduct } from '../types/catalog';

export interface CartItem {
  productId: string;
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
}

interface CartContextValue {
  items: CartItem[];
  totalItemsCount: number;
  subtotal: number;
  addItem: (product: CatalogProduct, quantity?: number) => { ok: boolean; reason?: string };
  updateQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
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

  const addItem = useCallback((product: CatalogProduct, quantity = 1): { ok: boolean; reason?: string } => {
    const stock = Math.max(0, Math.floor(Number(product.stock) || 0));
    if (stock <= 0 || product.isActive === false) {
      return { ok: false, reason: 'This product is currently out of stock.' };
    }
    const maxAllowed = Math.min(20, stock);
    const reqQty = Math.max(1, Math.floor(quantity || 1));
    const unitPrice = resolveProductUnitPrice(product);
    if (unitPrice <= 0) {
      return { ok: false, reason: 'Invalid product pricing.' };
    }

    let cappedNotice: string | undefined;
    setItems((prev) => {
      const idx = prev.findIndex((entry) => entry.productId === product.id);
      if (idx >= 0) {
        const existing = prev[idx];
        const nextQty = Math.min(maxAllowed, existing.quantity + reqQty);
        if (existing.quantity + reqQty > maxAllowed) {
          cappedNotice = `Only ${maxAllowed} units available right now.`;
        }
        const next = [...prev];
        next[idx] = {
          ...existing,
          name: product.name,
          category: product.category,
          imageUrl: product.imageUrls?.[0] || existing.imageUrl || '',
          unitPrice,
          originalPrice: Math.round(Number(product.originalPrice) || unitPrice),
          quantity: nextQty,
          maxStock: maxAllowed,
        };
        return next;
      }

      const initialQty = Math.min(maxAllowed, reqQty);
      if (reqQty > maxAllowed) {
        cappedNotice = `Only ${maxAllowed} units available right now.`;
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          category: product.category,
          imageUrl: product.imageUrls?.[0] || '',
          unitPrice,
          originalPrice: Math.round(Number(product.originalPrice) || unitPrice),
          quantity: initialQty,
          maxStock: maxAllowed,
          brand: product.brand,
          model: product.model,
          ram: product.ram,
          storage: product.storage,
          color: product.color,
          ptaStatus: product.ptaStatus,
          condition: product.condition,
          warranty: product.warranty,
        },
      ];
    });

    return { ok: true, reason: cappedNotice };
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    const qty = Math.floor(quantity);
    setItems((prev) => {
      if (qty <= 0) {
        return prev.filter((item) => item.productId !== productId);
      }
      return prev.map((item) => {
        if (item.productId !== productId) return item;
        const limit = Math.max(1, Math.min(20, item.maxStock || 20));
        return { ...item, quantity: Math.max(1, Math.min(limit, qty)) };
      });
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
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
        const stock = Math.max(0, Math.floor(Number(live.stock) || 0));
        const unitPrice = resolveProductUnitPrice(live);
        const maxStock = Math.min(20, stock);
        const clampedQty = stock > 0 ? Math.min(item.quantity, maxStock) : item.quantity;
        if (
          live.name !== item.name ||
          unitPrice !== item.unitPrice ||
          maxStock !== item.maxStock ||
          clampedQty !== item.quantity ||
          (live.imageUrls?.[0] || '') !== item.imageUrl
        ) {
          changed = true;
          return {
            ...item,
            name: live.name,
            category: live.category,
            imageUrl: live.imageUrls?.[0] || item.imageUrl,
            unitPrice,
            originalPrice: Math.round(Number(live.originalPrice) || unitPrice),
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
