import React from "react";
import {
  X,
  Bell,
  MessageCircle,
  ShieldCheck,
  Truck,
  RotateCcw,
  Ticket,
  Package,
  ExternalLink,
  HelpCircle,
} from "lucide-react";
import { openDirectWhatsAppChat } from "../utils/whatsappOrder";
import type { KingShopCustomerOrder, KingShopCoupon } from "../services/kingShopFrontendService";
import type { SpecialOffer } from "../types/catalog";

interface KingShopSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: KingShopCustomerOrder[];
  availableCoupons: KingShopCoupon[];
  specialOffers: SpecialOffer[];
  isSignedIn: boolean;
  onOpenSignIn: () => void;
  onOpenOrders: () => void;
  onSelectOffer: (offer: SpecialOffer) => void;
}

export default function KingShopSupportModal({
  isOpen,
  onClose,
  orders,
  availableCoupons,
  specialOffers,
  isSignedIn,
  onOpenSignIn,
  onOpenOrders,
  onSelectOffer,
}: KingShopSupportModalProps) {
  if (!isOpen) return null;

  const recentOrders = orders.slice(0, 4);
  const activeCoupons = availableCoupons.filter((c) => c.status === "active").slice(0, 3);
  const liveOffers = specialOffers.slice(0, 3);

  const handleOpenSupportChat = () => {
    openDirectWhatsAppChat({
      phoneNumber: "923258448284",
      message: "Hello KING SHOP Support! I need assistance with my order or a product inquiry.",
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ks-notifications-support-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[130] bg-slate-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
    >
      <div className="w-full max-w-md max-h-[90vh] bg-white rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col">
        {/* Royal Blue Header */}
        <div className="bg-[#1D4ED8] text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h2 id="ks-notifications-support-title" className="text-sm font-extrabold truncate">
                Updates &amp; Support
              </h2>
              <p className="text-[11px] text-blue-100 truncate">
                Real order alerts, active vouchers &amp; customer help
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Updates and Support"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F8FAFC]">
          {/* Order Alerts */}
          <section className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>Order Status Updates</span>
              </h3>
              {isSignedIn && orders.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOrders();
                  }}
                  className="text-[11px] font-bold text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  All Orders
                </button>
              )}
            </div>

            {!isSignedIn ? (
              <div className="p-3 rounded-xl bg-[#EFF6FF] border border-blue-100 flex items-center justify-between gap-2">
                <p className="text-xs text-slate-700">
                  Sign in to view real updates on your orders and vouchers.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSignIn();
                  }}
                  className="px-3 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-bold shrink-0 cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            ) : recentOrders.length === 0 ? (
              <p className="text-xs text-slate-500 py-1">
                No order notifications yet. Orders you place will appear here with real backend status.
              </p>
            ) : (
              <div className="space-y-2">
                {recentOrders.map((o) => (
                  <button
                    key={o.orderRef}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenOrders();
                    }}
                    className="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 transition flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        Order {o.orderRef}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {o.items.length} {o.items.length === 1 ? "item" : "items"} • Rs. {o.finalTotal.toLocaleString()}
                      </div>
                    </div>
                    <span className="text-[10px] font-extrabold px-2 py-1 rounded-lg bg-blue-50 text-[#1D4ED8] border border-blue-200 uppercase shrink-0">
                      {o.status.replace(/_/g, " ")}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Active Vouchers */}
          {activeCoupons.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2 shadow-sm">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                <Ticket className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>Your Active KING Vouchers</span>
              </h3>
              <div className="space-y-1.5">
                {activeCoupons.map((coupon) => (
                  <div
                    key={coupon.id}
                    className="p-2.5 rounded-xl bg-[#EFF6FF] border border-blue-100 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{coupon.title}</div>
                      <div className="text-[10px] font-mono font-bold text-[#1D4ED8]">{coupon.code}</div>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md shrink-0">
                      Ready
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Live Special Offers */}
          {liveOffers.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2 shadow-sm">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                Live Special Offers
              </h3>
              <div className="space-y-1.5">
                {liveOffers.map((offer) => (
                  <button
                    key={offer.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectOffer(offer);
                    }}
                    className="w-full text-left p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50/70 border border-slate-200 transition flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{offer.title}</div>
                      {offer.shortDescription && (
                        <div className="text-[11px] text-slate-500 truncate">{offer.shortDescription}</div>
                      )}
                    </div>
                    <span className="text-[11px] font-extrabold text-[#1D4ED8] shrink-0">View</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* 24/7 Support & Buyer Protection */}
          <section className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-3 shadow-sm">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>KING SHOP Customer Support</span>
            </h3>

            <div className="grid grid-cols-1 gap-2 text-xs text-slate-600">
              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <Truck className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">Cash on Delivery Across Pakistan</div>
                  <p className="text-[11px] text-slate-500">
                    Pay cash at your doorstep when your verified KING SHOP parcel arrives.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <RotateCcw className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">Easy Order Cancellation</div>
                  <p className="text-[11px] text-slate-500">
                    Cancel any pending COD or WhatsApp order anytime from your Profile &gt; Orders tab.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <ShieldCheck className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">Authentic Inventory &amp; PTA Transparency</div>
                  <p className="text-[11px] text-slate-500">
                    Every phone lists verified PTA status, condition, storage, and official warranty terms.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenSupportChat}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span className="whitespace-nowrap">WhatsApp Support • +92 325 8448284</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
