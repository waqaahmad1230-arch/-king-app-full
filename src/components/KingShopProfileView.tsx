import React, { useEffect, useState } from "react";
import {
  User,
  Package,
  MapPin,
  LogOut,
  LogIn,
  Clock,
  CheckCircle2,
  XCircle,
  Truck,
  Coins,
  HelpCircle,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Save,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  cancelCustomerOrder,
  fetchCustomerProfile,
  saveCustomerProfile,
  type CustomerProfilePayload,
  type KingShopCustomerOrder,
} from "../services/kingShopFrontendService";

interface KingShopProfileViewProps {
  orders: KingShopCustomerOrder[];
  isLoadingOrders: boolean;
  ordersError: string | null;
  onRefreshOrders: () => void;
  onBrowseHome: () => void;
  onOpenRewards: () => void;
  onOpenSupport: () => void;
}

const EMPTY_PROFILE: CustomerProfilePayload = {
  fullName: "",
  phone: "",
  city: "",
  address: "",
  deliveryNotes: "",
};

function getOrderStatusBadge(status: string) {
  switch (status) {
    case "pending_cod":
      return { label: "Pending COD", cls: "bg-blue-50 text-[#1D4ED8] border-blue-200" };
    case "pending_whatsapp":
      return { label: "Pending WhatsApp", cls: "bg-sky-50 text-sky-700 border-sky-200" };
    case "paid":
    case "confirmed":
      return { label: "Confirmed", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    case "cancelled":
      return { label: "Cancelled", cls: "bg-rose-50 text-rose-700 border-rose-200" };
    case "refunded":
      return { label: "Refunded", cls: "bg-slate-100 text-slate-700 border-slate-200" };
    default:
      return {
        label: status.replace(/_/g, " "),
        cls: "bg-slate-100 text-slate-700 border-slate-200",
      };
  }
}

export default function KingShopProfileView({
  orders,
  isLoadingOrders,
  ordersError,
  onRefreshOrders,
  onBrowseHome,
  onOpenRewards,
  onOpenSupport,
}: KingShopProfileViewProps) {
  const { user, openAuthModal, logout } = useAuth();
  const [subTab, setSubTab] = useState<"orders" | "address">("orders");
  const [expandedOrderRef, setExpandedOrderRef] = useState<string | null>(null);
  const [cancellingRef, setCancellingRef] = useState<string | null>(null);
  const [confirmCancelRef, setConfirmCancelRef] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [profile, setProfile] = useState<CustomerProfilePayload>(EMPTY_PROFILE);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  useEffect(() => {
    if (!user) {
      setProfile(EMPTY_PROFILE);
      return;
    }
    let cancelled = false;
    setIsLoadingProfile(true);
    void fetchCustomerProfile()
      .then(({ profile: loaded }) => {
        if (!cancelled) setProfile(loaded);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoadingProfile(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isSavingProfile) return;
    setActionMsg(null);
    setIsSavingProfile(true);
    try {
      const res = await saveCustomerProfile(profile);
      setProfile(res.profile);
      setActionMsg({ type: "ok", text: "Delivery profile saved for faster checkouts." });
    } catch (err: any) {
      setActionMsg({ type: "err", text: err?.message || "Failed to save delivery profile." });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleCancelOrder = async (orderRef: string) => {
    if (!orderRef || cancellingRef) return;
    setActionMsg(null);
    setCancellingRef(orderRef);
    try {
      await cancelCustomerOrder(orderRef);
      setConfirmCancelRef(null);
      setActionMsg({ type: "ok", text: `Order ${orderRef} cancelled and stock/voucher restored.` });
      onRefreshOrders();
    } catch (err: any) {
      setActionMsg({ type: "err", text: err?.message || "Could not cancel order." });
    } finally {
      setCancellingRef(null);
    }
  };

  if (!user) {
    return (
      <div className="space-y-4 pb-8 animate-in fade-in duration-200">
        <div className="bg-white border border-slate-200 rounded-3xl p-6 text-center shadow-sm space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-[#EFF6FF] border border-blue-200 flex items-center justify-center text-[#1D4ED8] mx-auto">
            <User className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-slate-900">Your KING SHOP Account</h2>
            <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
              Sign in or create an account to track Cash on Delivery orders, save delivery details, and claim KING Coins rewards.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => openAuthModal("login")}
              className="flex-1 min-h-[46px] py-3 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-md shadow-blue-700/20 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => openAuthModal("signup")}
              className="flex-1 min-h-[46px] py-3 px-4 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#1D4ED8] text-xs font-extrabold cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onOpenRewards}
            className="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-4 text-left space-y-1.5 shadow-sm cursor-pointer"
          >
            <Coins className="w-5 h-5 text-[#1D4ED8]" />
            <div className="text-xs font-extrabold text-slate-900">KING Rewards</div>
            <div className="text-[11px] text-slate-500">Coins, bonuses &amp; VIP</div>
          </button>
          <button
            type="button"
            onClick={onOpenSupport}
            className="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-4 text-left space-y-1.5 shadow-sm cursor-pointer"
          >
            <HelpCircle className="w-5 h-5 text-[#1D4ED8]" />
            <div className="text-xs font-extrabold text-slate-900">24/7 Support</div>
            <div className="text-[11px] text-slate-500">Help &amp; WhatsApp chat</div>
          </button>
        </div>
      </div>
    );
  }

  const displayName = user.displayName || profile.fullName || user.email?.split("@")[0] || "Customer";

  return (
    <div className="space-y-4 pb-8 animate-in fade-in duration-200">
      {/* Signed-In Account Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[#1D4ED8] text-white font-extrabold text-lg flex items-center justify-center shrink-0 shadow-sm">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
              {displayName}
            </h2>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
            <div className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 mt-0.5">
              <ShieldCheck className="w-3 h-3" />
              <span>Verified Customer</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void logout()}
          aria-label="Sign Out"
          className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 min-h-[40px]"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Quick Action Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onOpenRewards}
          className="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-3 text-left flex items-center gap-2.5 shadow-sm cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
            <Coins className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-900 truncate">KING Coins</div>
            <div className="text-[10px] text-slate-500 truncate">Wallet &amp; Vouchers</div>
          </div>
        </button>
        <button
          type="button"
          onClick={onOpenSupport}
          className="bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-3 text-left flex items-center gap-2.5 shadow-sm cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
            <HelpCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-900 truncate">Alerts &amp; Help</div>
            <div className="text-[10px] text-slate-500 truncate">WhatsApp Support</div>
          </div>
        </button>
      </div>

      {/* Sub-Tabs */}
      <div className="bg-white border border-slate-200 rounded-2xl p-1 flex gap-1 shadow-sm">
        <button
          type="button"
          onClick={() => setSubTab("orders")}
          className={`flex-1 min-h-[42px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            subTab === "orders"
              ? "bg-[#1D4ED8] text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>My Orders ({orders.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab("address")}
          className={`flex-1 min-h-[42px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            subTab === "address"
              ? "bg-[#1D4ED8] text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>Delivery Profile</span>
        </button>
      </div>

      {actionMsg && (
        <div
          className={`p-3 rounded-2xl border text-xs flex items-center gap-2 ${
            actionMsg.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {actionMsg.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{actionMsg.text}</span>
        </div>
      )}

      {subTab === "orders" ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Order History &amp; Tracking
            </h3>
            <button
              type="button"
              onClick={onRefreshOrders}
              disabled={isLoadingOrders}
              className="text-xs font-bold text-[#1D4ED8] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isLoadingOrders ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>

          {ordersError && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{ordersError}</span>
            </div>
          )}

          {isLoadingOrders && orders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
              <Loader2 className="w-6 h-6 text-[#1D4ED8] animate-spin mx-auto" />
              <p className="text-xs text-slate-500 font-semibold">Loading your orders...</p>
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-3xl p-8 text-center space-y-3 shadow-sm">
              <Package className="w-10 h-10 text-blue-600 mx-auto opacity-80" />
              <div className="space-y-1">
                <h4 className="text-sm font-extrabold text-slate-900">No Orders Yet</h4>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  Orders placed via Cash on Delivery or verified WhatsApp checkout appear here.
                </p>
              </div>
              <button
                type="button"
                onClick={onBrowseHome}
                className="px-4 py-2.5 rounded-xl bg-[#1D4ED8] text-white text-xs font-extrabold cursor-pointer"
              >
                Shop Now
              </button>
            </div>
          ) : (
            orders.map((order) => {
              const badge = getOrderStatusBadge(order.status);
              const isExpanded = expandedOrderRef === order.orderRef;
              const isPending =
                order.status === "pending_cod" || order.status === "pending_whatsapp";

              return (
                <div
                  key={order.orderRef}
                  className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm space-y-2.5"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedOrderRef(isExpanded ? null : order.orderRef)
                    }
                    className="w-full text-left flex items-start justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black font-mono text-slate-900">
                          {order.orderRef}
                        </span>
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {order.items.length} {order.items.length === 1 ? "item" : "items"} •{" "}
                        {order.paymentMethod === "cod" ? "Cash on Delivery" : "WhatsApp Order"} •{" "}
                        {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : ""}
                      </div>
                    </div>

                    <div className="text-right shrink-0 flex items-center gap-1.5">
                      <div>
                        <div className="text-sm font-extrabold text-[#1D4ED8] tabular-nums">
                          Rs. {order.finalTotal.toLocaleString()}
                        </div>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="pt-2.5 border-t border-slate-100 space-y-3 text-xs">
                      {/* Order Timeline Bar */}
                      <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-[11px]">
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Placed
                        </span>
                        <span className="h-[1px] flex-1 bg-slate-200" />
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            order.status === "cancelled"
                              ? "text-rose-600"
                              : order.status === "paid" || order.status === "confirmed"
                                ? "text-emerald-700"
                                : "text-[#1D4ED8]"
                          }`}
                        >
                          {order.status === "cancelled" ? (
                            <XCircle className="w-3.5 h-3.5" />
                          ) : order.status === "paid" || order.status === "confirmed" ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          {badge.label}
                        </span>
                      </div>

                      {/* Items */}
                      <div className="space-y-1.5">
                        {order.items.map((it, idx) => (
                          <div
                            key={`${order.orderRef}-${it.productId}-${idx}`}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="text-slate-700 truncate">
                              {it.name} <span className="text-slate-400">×{it.quantity}</span>
                            </span>
                            <span className="font-bold text-slate-900 tabular-nums shrink-0">
                              Rs. {it.lineTotal.toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Totals & Address */}
                      <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-slate-100 space-y-1 text-[11px]">
                        <div className="flex justify-between text-slate-500">
                          <span>Subtotal</span>
                          <span className="tabular-nums font-semibold">
                            Rs. {order.subtotal.toLocaleString()}
                          </span>
                        </div>
                        {order.discountAmount > 0 && (
                          <div className="flex justify-between text-emerald-700">
                            <span>Voucher ({order.couponCode || "Applied"})</span>
                            <span className="tabular-nums font-bold">
                              - Rs. {order.discountAmount.toLocaleString()}
                            </span>
                          </div>
                        )}
                        {order.deliveryAddress && (
                          <div className="pt-1 text-slate-600">
                            <span className="font-bold text-slate-800">Deliver to: </span>
                            {[order.customerName, order.customerPhone, order.deliveryAddress, order.city]
                              .filter(Boolean)
                              .join(" • ")}
                          </div>
                        )}
                      </div>

                      {/* Pending Cancellation */}
                      {isPending && (
                        <div>
                          {confirmCancelRef === order.orderRef ? (
                            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-rose-800">
                                Cancel this pending order?
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelRef(null)}
                                  className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                                >
                                  Keep
                                </button>
                                <button
                                  type="button"
                                  disabled={cancellingRef === order.orderRef}
                                  onClick={() => void handleCancelOrder(order.orderRef)}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                >
                                  {cancellingRef === order.orderRef ? "Cancelling..." : "Confirm Cancel"}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelRef(order.orderRef)}
                              className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Cancel Pending Order</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Saved Delivery Profile
            </h3>
            {isLoadingProfile && <Loader2 className="w-4 h-4 text-[#1D4ED8] animate-spin" />}
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Full Name</label>
            <input
              type="text"
              value={profile.fullName}
              onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
              placeholder="Enter full name"
              required
              className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:border-[#1D4ED8] rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Phone Number</label>
              <input
                type="tel"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                placeholder="03XX XXXXXXX"
                required
                className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:border-[#1D4ED8] rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">City</label>
              <input
                type="text"
                value={profile.city}
                onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                placeholder="e.g. Lahore"
                className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:border-[#1D4ED8] rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">Delivery Address</label>
            <input
              type="text"
              value={profile.address}
              onChange={(e) => setProfile({ ...profile, address: e.target.value })}
              placeholder="House / Street / Sector / Area"
              required
              className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:border-[#1D4ED8] rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">
              Default Delivery Instructions (Optional)
            </label>
            <input
              type="text"
              value={profile.deliveryNotes}
              onChange={(e) => setProfile({ ...profile, deliveryNotes: e.target.value })}
              placeholder="e.g. Call before delivery"
              className="w-full min-h-[44px] bg-slate-50 border border-slate-200 focus:border-[#1D4ED8] rounded-xl px-3 py-2 text-sm text-slate-900 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSavingProfile}
            className="w-full min-h-[46px] py-3 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            {isSavingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isSavingProfile ? "Saving..." : "Save Delivery Profile"}</span>
          </button>
        </form>
      )}
    </div>
  );
}
