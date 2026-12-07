import React from "react";
import {
  ShoppingBag,
  Trash2,
  Minus,
  Plus,
  ArrowRight,
  ShieldCheck,
  Package,
  AlertCircle,
} from "lucide-react";
import { useCart } from "../context/CartContext";

interface KingShopCartViewProps {
  onBrowseHome: () => void;
  onProceedToCheckout: () => void;
}

export default function KingShopCartView({
  onBrowseHome,
  onProceedToCheckout,
}: KingShopCartViewProps) {
  const { items, totalItemsCount, subtotal, updateQuantity, removeItem, clearCart } = useCart();

  const totalSavings = items.reduce((sum, item) => {
    const orig = Number(item.originalPrice) || item.unitPrice;
    if (orig > item.unitPrice) {
      return sum + (orig - item.unitPrice) * item.quantity;
    }
    return sum;
  }, 0);

  const hasOutOfStockItem = items.some((item) => (item.maxStock ?? 0) <= 0);

  return (
    <div className="space-y-4 pb-6 animate-in fade-in duration-200">
      {/* Page Header Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-700 shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-slate-900 truncate">Your Cart</h2>
            <p className="text-xs text-slate-500">
              {totalItemsCount === 0
                ? "No items added yet"
                : `${totalItemsCount} ${totalItemsCount === 1 ? "item" : "items"} ready for checkout`}
            </p>
          </div>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-xs font-bold transition cursor-pointer shrink-0 min-h-[40px]"
          >
            Clear All
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-700 mx-auto">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-extrabold text-slate-900">Your Cart is Empty</h3>
            <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
              Add smartphones, electronics, or accessories from KING SHOP to place a Cash on Delivery or WhatsApp order.
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowseHome}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-extrabold shadow-md shadow-blue-700/20 active:scale-[0.98] transition cursor-pointer min-h-[44px]"
          >
            <span>Browse Products</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <>
          {hasOutOfStockItem && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>
                One or more items in your cart are currently out of stock. Remove unavailable items before placing your order.
              </span>
            </div>
          )}

          {/* Cart Items */}
          <div className="space-y-3">
            {items.map((item) => {
              const limit = Math.max(1, Math.min(20, item.maxStock || 1));
              const isOutOfStock = (item.maxStock ?? 0) <= 0;
              const specsSummary = [
                item.brand,
                item.ram && item.storage ? `${item.ram}/${item.storage}` : item.storage || item.ram,
                item.ptaStatus
                  ? item.ptaStatus === "official_pta_approved"
                    ? "PTA"
                    : "Non-PTA"
                  : "",
              ]
                .filter(Boolean)
                .join(" • ");

              return (
                <div
                  key={item.productId}
                  className="bg-white border border-slate-200 rounded-2xl p-3 shadow-sm flex gap-3 items-start"
                >
                  <div className="w-20 h-20 rounded-xl bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        loading="lazy"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Package className="w-7 h-7 text-slate-400" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 line-clamp-2 leading-snug">
                          {item.name}
                        </h3>
                        {specsSummary ? (
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate">{specsSummary}</p>
                        ) : (
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate">{item.category}</p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        aria-label={`Remove ${item.name}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div>
                        <div className="text-sm font-extrabold text-[#1D4ED8] tabular-nums">
                          Rs. {(item.unitPrice * item.quantity).toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums">
                          Rs. {item.unitPrice.toLocaleString()} each
                          {isOutOfStock ? (
                            <span className="ml-1.5 text-rose-600 font-bold">• Out of Stock</span>
                          ) : (
                            <span className="ml-1.5 text-emerald-700 font-semibold">
                              • {item.maxStock} available
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-1">
                        <button
                          type="button"
                          aria-label={`Decrease quantity for ${item.name}`}
                          disabled={item.quantity <= 1}
                          onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                          className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-extrabold text-slate-900 tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity for ${item.name}`}
                          disabled={isOutOfStock || item.quantity >= limit}
                          onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                          className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Order Summary Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Order Summary
            </h3>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>Items Subtotal ({totalItemsCount})</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  Rs. {subtotal.toLocaleString()}
                </span>
              </div>
              {totalSavings > 0 && (
                <div className="flex items-center justify-between text-emerald-700">
                  <span>Catalog Discount Savings</span>
                  <span className="font-extrabold tabular-nums">
                    - Rs. {totalSavings.toLocaleString()}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-slate-600">
                <span>KING Voucher / Coins Coupon</span>
                <span className="font-semibold text-blue-700">Apply at checkout</span>
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-sm font-extrabold text-slate-900">
                <span>Estimated Payable</span>
                <span className="text-base text-[#1D4ED8] tabular-nums">
                  Rs. {subtotal.toLocaleString()}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={hasOutOfStockItem}
              onClick={onProceedToCheckout}
              className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-sm shadow-md shadow-blue-700/20 flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 pt-0.5">
              <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Cash on Delivery &amp; Official KING SHOP Support</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
