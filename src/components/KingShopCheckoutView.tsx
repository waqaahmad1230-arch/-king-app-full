import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  User,
  Phone,
  MapPin,
  Building2,
  FileText,
  CreditCard,
  Coins,
  Ticket,
  CheckCircle2,
  AlertCircle,
  Loader2,
  MessageCircle,
  ShieldCheck,
  Send,
  Package,
  Truck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getCartItemKey, type CartItem } from "../context/CartContext";
import {
  createCodOrder,
  createVerifiedWhatsAppCheckout,
  fetchCustomerProfile,
  validateCheckoutCoupon,
  type CouponValidationResponse,
  type KingShopCoupon,
  type KingShopCustomerOrder,
} from "../services/kingShopFrontendService";
import { openDirectWhatsAppChat } from "../utils/whatsappOrder";

interface KingShopCheckoutViewProps {
  items: CartItem[];
  isCartCheckout: boolean;
  availableCoupons: KingShopCoupon[];
  onBack: () => void;
  onOrderConfirmed: (order: KingShopCustomerOrder) => void;
  onViewOrders: () => void;
  onContinueShopping: () => void;
}

export default function KingShopCheckoutView({
  items,
  isCartCheckout,
  availableCoupons,
  onBack,
  onOrderConfirmed,
  onViewOrders,
  onContinueShopping,
}: KingShopCheckoutViewProps) {
  const { user, openAuthModal } = useAuth();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [profileLoaded, setProfileLoaded] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<"cod" | "whatsapp">("cod");
  const [couponInput, setCouponInput] = useState("");
  const [appliedQuote, setAppliedQuote] = useState<CouponValidationResponse | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [idempKey, setIdempKey] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState<KingShopCustomerOrder | null>(null);
  const [whatsappPendingRef, setWhatsappPendingRef] = useState<{
    orderRef: string;
    finalTotal: number;
    couponCode: string;
  } | null>(null);

  const lineInputs = useMemo(
    () =>
      items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        ...(item.variantId ? { variantId: item.variantId } : {}),
        ...(item.color ? { color: item.color } : {}),
        ...(item.ram ? { ram: item.ram } : {}),
        ...(item.storage ? { storage: item.storage } : {}),
        ...(item.condition ? { condition: item.condition } : {}),
        ...(item.tradeInSelected ? { tradeInSelected: true } : {}),
      })),
    [items]
  );

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [items]
  );

  const totalQty = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const finalTotal = appliedQuote ? appliedQuote.finalTotal : subtotal;

  // Load saved customer profile when signed in
  useEffect(() => {
    if (!user) {
      setProfileLoaded(false);
      return;
    }
    let cancelled = false;
    void fetchCustomerProfile()
      .then(({ profile }) => {
        if (cancelled) return;
        setFullName((prev) => prev || profile.fullName || user.displayName || "");
        setPhone((prev) => prev || profile.phone || "");
        setCity((prev) => prev || profile.city || "");
        setAddress((prev) => prev || profile.address || "");
        setDeliveryNotes((prev) => prev || profile.deliveryNotes || "");
        setProfileLoaded(true);
      })
      .catch(() => {
        if (!cancelled) {
          setFullName((prev) => prev || user.displayName || "");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleApplyCoupon = async (overrideCode?: string) => {
    const code = (overrideCode ?? couponInput).trim().toUpperCase();
    setCouponError(null);
    setIdempKey("");

    if (!code) {
      setAppliedQuote(null);
      return;
    }
    if (!user) {
      setCouponError("Please sign in to validate and apply your KING Coins voucher.");
      openAuthModal("login");
      return;
    }
    if (lineInputs.length === 0) return;

    setIsValidatingCoupon(true);
    try {
      const quote = await validateCheckoutCoupon(code, lineInputs);
      setCouponInput(quote.coupon.code);
      setAppliedQuote(quote);
    } catch (err: any) {
      setAppliedQuote(null);
      setCouponError(err?.message || "Invalid or ineligible voucher code.");
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const formatItemConfigParts = (it: {
    color?: string;
    ram?: string;
    storage?: string;
    condition?: string;
    tradeInSelected?: boolean;
  }) => {
    const parts: string[] = [];
    if (it.color) parts.push(`Color: ${it.color}`);
    if (it.ram || it.storage) {
      parts.push([it.ram ? `${it.ram} RAM` : "", it.storage ? `${it.storage} ROM` : ""].filter(Boolean).join(" / "));
    }
    if (it.condition) {
      parts.push(it.condition === "used" ? "Used" : "Brand New (Box Pack)");
    }
    if (it.tradeInSelected) {
      parts.push("Trade-in Requested");
    }
    return parts;
  };

  const buildPlainCartWhatsAppMessage = () => {
    const lines = [
      "Hello KING SHOP! 👑",
      "I want to place an order:",
      ...items.map((it) => {
        const specs = formatItemConfigParts(it);
        const specLine = specs.length > 0 ? `\n  📱 ${specs.join(" | ")}` : "";
        return `🛍️ ${it.name} (x${it.quantity} @ Rs. ${it.unitPrice.toLocaleString()}) — Rs. ${(it.unitPrice * it.quantity).toLocaleString()}${specLine}`;
      }),
      `💰 Total: Rs. ${finalTotal.toLocaleString()}`,
      ...(fullName.trim() ? [`👤 Name: ${fullName.trim()}`] : []),
      ...(phone.trim() ? [`📞 Phone: ${phone.trim()}`] : []),
      ...(city.trim() || address.trim()
        ? [`📍 Address: ${[address.trim(), city.trim()].filter(Boolean).join(", ")}`]
        : []),
      ...(deliveryNotes.trim() ? [`📝 Notes: ${deliveryNotes.trim()}`] : []),
      "Please confirm my order!",
    ];
    return lines.join("\n");
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || items.length === 0) return;
    setSubmitError(null);

    if (paymentMethod === "whatsapp") {
      const activeCode = (appliedQuote?.coupon.code || couponInput).trim().toUpperCase();
      if (!user) {
        if (activeCode) {
          setSubmitError("Please sign in to attach a KING Coins voucher to your order.");
          openAuthModal("login");
          return;
        }
        openDirectWhatsAppChat({
          message: buildPlainCartWhatsAppMessage(),
          phoneNumber: "923258448284",
        });
        return;
      }

      setIsSubmitting(true);
      try {
        const key = idempKey || `wa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        if (!idempKey) setIdempKey(key);
        const res = await createVerifiedWhatsAppCheckout({
          items: lineInputs,
          couponCode: activeCode || undefined,
          idempotencyKey: key,
        });
        setWhatsappPendingRef({
          orderRef: res.orderRef,
          finalTotal: res.finalTotal,
          couponCode: res.couponCode,
        });
        const customerInfoLines = [
          ...(fullName.trim() ? [`👤 Name: ${fullName.trim()}`] : []),
          ...(phone.trim() ? [`📞 Phone: ${phone.trim()}`] : []),
          ...(city.trim() || address.trim()
            ? [`📍 Address: ${[address.trim(), city.trim()].filter(Boolean).join(", ")}`]
            : []),
          ...(deliveryNotes.trim() ? [`📝 Notes: ${deliveryNotes.trim()}`] : []),
        ];
        const baseMsg = res.whatsappMessage || buildPlainCartWhatsAppMessage();
        const finalMsg =
          customerInfoLines.length > 0 && res.whatsappMessage
            ? `${baseMsg}\n${customerInfoLines.join("\n")}`
            : baseMsg;
        const updatedFallbackUrl = `https://wa.me/923258448284?text=${encodeURIComponent(finalMsg)}`;
        openDirectWhatsAppChat({
          message: finalMsg,
          fallbackWebUrl: updatedFallbackUrl,
          phoneNumber: "923258448284",
        });
      } catch (err: any) {
        setSubmitError(err?.message || "Failed to initiate verified WhatsApp order.");
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Cash on Delivery (COD) requires authenticated account and validated delivery fields
    if (!user) {
      setSubmitError("Please sign in to place a Cash on Delivery order and receive your real Order ID.");
      openAuthModal("login");
      return;
    }

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanCity = city.trim();
    const cleanAddress = address.trim();

    if (cleanName.length < 2) {
      setSubmitError("Please enter your full name.");
      return;
    }
    if (cleanPhone.replace(/\D/g, "").length < 7) {
      setSubmitError("Please enter a valid phone number.");
      return;
    }
    if (cleanAddress.length < 6) {
      setSubmitError("Please enter your complete delivery address.");
      return;
    }

    setIsSubmitting(true);
    try {
      const key = idempKey || `cod_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      if (!idempKey) setIdempKey(key);

      const res = await createCodOrder({
        items: lineInputs,
        customerName: cleanName,
        customerPhone: cleanPhone,
        deliveryAddress: cleanAddress,
        city: cleanCity,
        deliveryNotes: deliveryNotes.trim(),
        couponCode: (appliedQuote?.coupon.code || "").trim().toUpperCase(),
        idempotencyKey: key,
      });

      if (!res?.success || !res?.order?.orderRef) {
        throw new Error("Order could not be confirmed by server. Please try again.");
      }

      setConfirmedOrder(res.order);
      onOrderConfirmed(res.order);
    } catch (err: any) {
      setSubmitError(err?.message || "Could not complete Cash on Delivery order.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="min-h-[80vh] bg-[#F8FAFC] flex flex-col animate-in fade-in duration-200 pb-6">
        <div className="bg-[#1D4ED8] text-white px-4 py-3.5 rounded-2xl shadow-md flex items-center gap-3 mb-4">
          <CheckCircle2 className="w-6 h-6 text-emerald-300 shrink-0" />
          <div>
            <h2 className="text-base font-extrabold">Order Confirmed!</h2>
            <p className="text-xs text-blue-100">Your Cash on Delivery order has been saved.</p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="text-center space-y-2 pb-4 border-b border-slate-100">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Verified Order ID
            </div>
            <div className="text-xl font-black text-[#1D4ED8] font-mono tracking-tight">
              {confirmedOrder.orderRef}
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-50 border border-blue-200 text-[#1D4ED8] text-xs font-extrabold">
              <Truck className="w-3.5 h-3.5" />
              <span>Pending Cash on Delivery</span>
            </span>
          </div>

          {/* Ordered Items Breakdown */}
          <div className="space-y-2 border-b border-slate-100 pb-3">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Ordered Items
            </div>
            {(confirmedOrder.items || []).map((rawIt, idx) => {
              const it = rawIt as any;
              const specs = formatItemConfigParts({
                color: it.color || it.mobileSpecs?.color,
                ram: it.ram || it.mobileSpecs?.ram,
                storage: it.storage || it.mobileSpecs?.storage,
                condition: it.condition || it.mobileSpecs?.condition,
                tradeInSelected: Boolean(it.tradeInSelected),
              });
              return (
                <div
                  key={`${confirmedOrder.orderRef}-${it.productId}-${idx}`}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      {it.name} × {it.quantity}
                    </span>
                    <span className="font-extrabold text-[#1D4ED8] tabular-nums shrink-0">
                      Rs. {Number(it.lineTotal || 0).toLocaleString()}
                    </span>
                  </div>
                  {specs.length > 0 && (
                    <div className="text-[11px] font-semibold text-slate-600">
                      {specs.join(" • ")}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Customer</span>
              <span className="font-bold text-slate-900 text-right">{confirmedOrder.customerName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Phone</span>
              <span className="font-bold text-slate-900 text-right">{confirmedOrder.customerPhone}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Delivery Address</span>
              <span className="font-bold text-slate-900 text-right max-w-[65%]">
                {[confirmedOrder.deliveryAddress, confirmedOrder.city].filter(Boolean).join(", ")}
              </span>
            </div>
            {confirmedOrder.deliveryNotes && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Notes</span>
                <span className="font-medium text-slate-700 text-right max-w-[65%]">
                  {confirmedOrder.deliveryNotes}
                </span>
              </div>
            )}
            {confirmedOrder.discountAmount > 0 && (
              <div className="flex justify-between gap-2 text-emerald-700">
                <span>Voucher Discount ({confirmedOrder.couponCode})</span>
                <span className="font-extrabold tabular-nums">
                  - Rs. {confirmedOrder.discountAmount.toLocaleString()}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2 pt-2 border-t border-slate-100 text-sm font-extrabold text-slate-900">
              <span>Payable on Delivery</span>
              <span className="text-[#1D4ED8] tabular-nums">
                Rs. {confirmedOrder.finalTotal.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={onViewOrders}
              className="w-full min-h-[46px] py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-extrabold text-xs uppercase tracking-wider shadow-sm transition cursor-pointer"
            >
              View Order History &amp; Status
            </button>
            <button
              type="button"
              onClick={onContinueShopping}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handlePlaceOrder} className="space-y-4 pb-8 animate-in fade-in duration-200">
      {/* Royal Blue Order Now Header (matches reference Screen 3) */}
      <div className="bg-[#1D4ED8] text-white px-4 py-3 rounded-2xl shadow-md flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go Back"
            className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-base font-extrabold leading-tight">Order Now</h2>
            <p className="text-[11px] text-blue-100">
              {isCartCheckout ? `Cart Checkout (${totalQty} items)` : "Fast Express Checkout"}
            </p>
          </div>
        </div>
        <span className="text-xs font-extrabold bg-white/15 px-2.5 py-1 rounded-lg tabular-nums">
          Rs. {finalTotal.toLocaleString()}
        </span>
      </div>

      {/* Item Summary Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm space-y-2.5">
        {items.map((item) => {
          const specParts = formatItemConfigParts(item);
          return (
            <div key={getCartItemKey(item)} className="flex items-center gap-3">
              <div className="w-16 h-16 rounded-xl bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    loading="lazy"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Package className="w-6 h-6 text-slate-400" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <h3 className="text-sm font-extrabold text-slate-900 line-clamp-1">{item.name}</h3>
                {specParts.length > 0 && (
                  <div className="text-[11px] font-bold text-[#1D4ED8] leading-snug">
                    {specParts.join(" • ")}
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-xs text-slate-500 tabular-nums">
                    Rs. {item.unitPrice.toLocaleString()} × {item.quantity}
                  </span>
                  <span className="text-sm font-extrabold text-[#1D4ED8] tabular-nums">
                    Rs. {(item.unitPrice * item.quantity).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Your Details Form Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-[#1D4ED8]" />
            <h3 className="text-sm font-extrabold text-slate-900">Your Details</h3>
          </div>
          {profileLoaded && (
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
              Saved profile loaded
            </span>
          )}
        </div>

        {!user && paymentMethod === "cod" && (
          <div className="p-3 rounded-xl bg-[#EFF6FF] border border-blue-200 flex items-center justify-between gap-2">
            <p className="text-[11px] text-slate-700 leading-snug">
              Sign in so your real Order ID and tracking history are saved to your account.
            </p>
            <button
              type="button"
              onClick={() => openAuthModal("login")}
              className="px-3 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-extrabold shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </div>
        )}

        <div className="space-y-3">
          <div>
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-1">
              <User className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>Full Name</span>
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your name"
              required={paymentMethod === "cod"}
              className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:border-[#1D4ED8] focus:bg-white rounded-xl px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                <Phone className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>Phone Number</span>
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03XX XXXXXXX"
                required={paymentMethod === "cod"}
                className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:border-[#1D4ED8] focus:bg-white rounded-xl px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-1">
                <Building2 className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>City</span>
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Lahore, Karachi"
                className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:border-[#1D4ED8] focus:bg-white rounded-xl px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-1">
              <MapPin className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>Delivery Address</span>
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House / Street / Area / Landmark"
              required={paymentMethod === "cod"}
              className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:border-[#1D4ED8] focus:bg-white rounded-xl px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-1">
              <FileText className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>Delivery Notes (Optional)</span>
            </label>
            <input
              type="text"
              value={deliveryNotes}
              onChange={(e) => setDeliveryNotes(e.target.value)}
              placeholder="Preferred delivery time or call instructions"
              className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:border-[#1D4ED8] focus:bg-white rounded-xl px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition"
            />
          </div>
        </div>
      </div>

      {/* Payment Method Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-[#1D4ED8]" />
          <h3 className="text-sm font-extrabold text-slate-900">Payment Method</h3>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setPaymentMethod("cod")}
            className={`w-full text-left p-3 rounded-xl border transition flex items-center justify-between gap-3 cursor-pointer ${
              paymentMethod === "cod"
                ? "bg-[#EFF6FF] border-[#1D4ED8] ring-2 ring-blue-100"
                : "bg-white border-slate-200 hover:border-blue-300"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                  paymentMethod === "cod" ? "border-[#1D4ED8]" : "border-slate-300"
                }`}
              >
                {paymentMethod === "cod" && <div className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8]" />}
              </div>
              <div>
                <div className="text-xs font-extrabold text-slate-900">Cash on Delivery (COD)</div>
                <div className="text-[11px] text-slate-500">
                  Pay cash at your doorstep upon receiving your order
                </div>
              </div>
            </div>
            <Truck className="w-4 h-4 text-[#1D4ED8] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setPaymentMethod("whatsapp")}
            className={`w-full text-left p-3 rounded-xl border transition flex items-center justify-between gap-3 cursor-pointer ${
              paymentMethod === "whatsapp"
                ? "bg-[#EFF6FF] border-[#1D4ED8] ring-2 ring-blue-100"
                : "bg-white border-slate-200 hover:border-blue-300"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                  paymentMethod === "whatsapp" ? "border-[#1D4ED8]" : "border-slate-300"
                }`}
              >
                {paymentMethod === "whatsapp" && (
                  <div className="w-2.5 h-2.5 rounded-full bg-[#1D4ED8]" />
                )}
              </div>
              <div>
                <div className="text-xs font-extrabold text-slate-900">WhatsApp Order Confirmation</div>
                <div className="text-[11px] text-slate-500">
                  Confirm directly with KING SHOP on WhatsApp (+92 325 8448284)
                </div>
              </div>
            </div>
            <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          </button>
        </div>

        {/* KING Coins Voucher / Discount Box */}
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-[#1D4ED8]" />
              <span>KING Coins / Voucher Code (Optional)</span>
            </span>
            {appliedQuote && (
              <button
                type="button"
                onClick={() => {
                  setCouponInput("");
                  setAppliedQuote(null);
                  setCouponError(null);
                  setIdempKey("");
                }}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => {
                setCouponInput(e.target.value.toUpperCase());
                setAppliedQuote(null);
                setCouponError(null);
                setIdempKey("");
              }}
              placeholder="Enter voucher code (e.g. KING-...)"
              className="flex-1 min-w-0 min-h-[42px] bg-slate-50 border border-slate-200 focus:border-[#1D4ED8] rounded-xl px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none"
            />
            <button
              type="button"
              disabled={isValidatingCoupon || !couponInput.trim()}
              onClick={() => void handleApplyCoupon()}
              className="min-h-[42px] px-4 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#1D4ED8] font-extrabold text-xs transition shrink-0 disabled:opacity-40 cursor-pointer"
            >
              {isValidatingCoupon ? <Loader2 className="w-4 h-4 animate-spin" /> : "Apply"}
            </button>
          </div>

          {availableCoupons.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
              {availableCoupons.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={isValidatingCoupon || isSubmitting}
                  onClick={() => {
                    setCouponInput(c.code);
                    void handleApplyCoupon(c.code);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono font-bold shrink-0 cursor-pointer transition ${
                    appliedQuote?.coupon.code === c.code
                      ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                      : "bg-slate-50 border-slate-200 text-[#1D4ED8] hover:border-blue-300"
                  }`}
                >
                  <Ticket className="w-3 h-3 shrink-0" />
                  <span>{c.title} ({c.code})</span>
                </button>
              ))}
            </div>
          )}

          {couponError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{couponError}</span>
            </div>
          )}

          {appliedQuote && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-bold tabular-nums">Rs. {appliedQuote.subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>{appliedQuote.freeDelivery ? "Voucher Benefit" : "Verified Discount"}</span>
                <span className="font-extrabold tabular-nums">
                  {appliedQuote.freeDelivery
                    ? "FREE DELIVERY"
                    : `- Rs. ${appliedQuote.discountAmount.toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-emerald-200 font-extrabold text-slate-900">
                <span>Final Payable</span>
                <span className="text-[#1D4ED8] tabular-nums">
                  Rs. {appliedQuote.finalTotal.toLocaleString()}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {whatsappPendingRef && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1">
          <div className="font-extrabold">
            WhatsApp Order Created: {whatsappPendingRef.orderRef}
          </div>
          <p className="text-[11px] text-emerald-800">
            Total Rs. {whatsappPendingRef.finalTotal.toLocaleString()} — Complete your message in WhatsApp or manage this order in Profile &gt; Orders.
          </p>
        </div>
      )}

      {submitError && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Primary Place Order CTA */}
      <button
        type="submit"
        disabled={isSubmitting || items.length === 0}
        className="w-full min-h-[50px] py-3.5 px-5 rounded-2xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-sm shadow-lg shadow-blue-700/25 flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer disabled:cursor-not-allowed"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Submitting Order...</span>
          </>
        ) : paymentMethod === "cod" ? (
          <>
            <Send className="w-4 h-4" />
            <span>Place Order • Rs. {finalTotal.toLocaleString()}</span>
          </>
        ) : (
          <>
            <MessageCircle className="w-4 h-4" />
            <span>Send Order via WhatsApp</span>
          </>
        )}
      </button>

      <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500">
        <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
        <span>100% Secure Checkout • Verified Stock &amp; Pricing</span>
      </div>
    </form>
  );
}
