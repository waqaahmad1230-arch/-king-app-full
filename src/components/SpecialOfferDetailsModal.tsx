import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  ChevronRight,
  Crown,
  Film,
  Image as ImageIcon,
  MessageCircle,
  Minus,
  Package,
  Plus,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { CatalogProduct, SpecialOffer } from '../types/catalog';
import { orderOnWhatsApp, orderSpecialOfferOnWhatsApp } from '../services/catalogService';
import {
  computeSavingsPercent,
  formatOfferValidityRange,
  resolveOfferPrimaryMedia,
  resolveOfferProducts,
  sanitizeImageUrl,
} from '../utils/specialOffers';
import KingSpecialOffersCarousel from './KingSpecialOffersCarousel';

interface SpecialOfferDetailsModalProps {
  offer: SpecialOffer | null;
  products: CatalogProduct[];
  onClose: () => void;
  onSelectProduct: (product: CatalogProduct) => void;
  onOrderProduct?: (product: CatalogProduct, quantity: number) => void;
  onOrderOffer?: (offer: SpecialOffer, linkedProducts: CatalogProduct[], quantity: number) => void;
  variant?: 'modal' | 'section';
  otherOffers?: SpecialOffer[];
  onSwitchOffer?: (offer: SpecialOffer) => void;
  onOrderOfferCard?: (offer: SpecialOffer) => void;
  serverNowMs?: number;
}

export default function SpecialOfferDetailsModal({
  offer,
  products,
  onClose,
  onSelectProduct,
  onOrderProduct,
  onOrderOffer,
  variant = 'modal',
  otherOffers = [],
  onSwitchOffer,
  onOrderOfferCard,
  serverNowMs,
}: SpecialOfferDetailsModalProps) {
  const [bannerFailed, setBannerFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [offerQty, setOfferQty] = useState(1);
  const [selectedTarget, setSelectedTarget] = useState<string>('offer');
  const [activeMediaView, setActiveMediaView] = useState<'image' | 'video'>('image');

  const media = useMemo(
    () =>
      offer
        ? resolveOfferPrimaryMedia(offer)
        : { hasImage: false, hasVideo: false, primaryType: 'image' as const, imageUrl: '', videoUrl: '', posterUrl: '' },
    [offer]
  );

  const { availableProducts, unavailableProductIds } = useMemo(() => {
    if (!offer) return { availableProducts: [], unavailableProductIds: [] };
    return resolveOfferProducts(offer.productIds, products, false);
  }, [offer, products]);

  useEffect(() => {
    setBannerFailed(false);
    setVideoFailed(false);
    setOfferQty(1);
    setActiveMediaView(media.hasVideo && (media.primaryType === 'video' || !media.hasImage) ? 'video' : 'image');
    if (availableProducts.length === 1) {
      setSelectedTarget(availableProducts[0].id);
    } else if (availableProducts.length > 1) {
      const firstInStock = availableProducts.find((p) => p.stock > 0);
      setSelectedTarget(firstInStock ? firstInStock.id : 'offer');
    } else {
      setSelectedTarget('offer');
    }
  }, [offer?.id, media.imageUrl, media.videoUrl, media.primaryType, media.hasImage, media.hasVideo, availableProducts]);

  useEffect(() => {
    if (!offer || variant !== 'modal') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [offer, onClose, variant]);

  if (!offer) return null;

  const validityLabel = formatOfferValidityRange(offer.startAt, offer.endAt);
  const offerSavingsPct = computeSavingsPercent(offer.originalPrice, offer.discountedPrice);
  const badge = (offer.badgeText || '').trim();
  const fullDescription = (offer.description || '').trim() || (offer.shortDescription || '').trim();

  const chosenProduct =
    selectedTarget !== 'offer'
      ? availableProducts.find((p) => p.id === selectedTarget) || null
      : null;

  const maxOrderQty = chosenProduct
    ? Math.min(20, Math.max(1, chosenProduct.stock || 1))
    : 20;

  const isChosenOutOfStock = Boolean(chosenProduct && chosenProduct.stock <= 0);

  const triggerProductWhatsAppOrder = (product: CatalogProduct, quantity = 1) => {
    if (product.stock <= 0) return;
    if (onOrderProduct) {
      onOrderProduct(product, quantity);
    } else {
      orderOnWhatsApp(product, undefined, quantity);
    }
  };

  const handleFooterWhatsAppOrder = () => {
    if (chosenProduct) {
      if (chosenProduct.stock <= 0) return;
      triggerProductWhatsAppOrder(chosenProduct, offerQty);
      return;
    }

    if (onOrderOffer) {
      onOrderOffer(offer, availableProducts, offerQty);
    } else {
      orderSpecialOfferOnWhatsApp(offer, {
        products: availableProducts,
        quantity: offerQty,
      });
    }
  };

  const showVideoStage =
    media.hasVideo && !videoFailed && (activeMediaView === 'video' || !media.hasImage || bannerFailed);
  const showImageStage = !showVideoStage && Boolean(media.imageUrl || media.posterUrl) && !bannerFailed;
  const stageImageSrc = media.imageUrl || media.posterUrl;

  const cardShell = (
    <div
      className={
        variant === 'section'
          ? 'w-full bg-[#090d18] border border-blue-500/30 rounded-3xl overflow-hidden flex flex-col shadow-2xl shadow-blue-950/30'
          : 'w-full max-w-md max-h-[92vh] bg-[#090d18] border border-blue-500/30 rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col shadow-2xl shadow-blue-950/50'
      }
    >
      {/* Responsive Uncropped Banner Image / Promo Video Stage */}
      <div className="relative w-full bg-[#070b14] shrink-0 flex items-center justify-center border-b border-white/5 overflow-hidden">
        {showVideoStage ? (
          <video
            key={media.videoUrl}
            src={media.videoUrl}
            poster={media.posterUrl || undefined}
            controls
            playsInline
            preload="metadata"
            onError={() => setVideoFailed(true)}
            className="w-full max-h-[38vh] sm:max-h-[320px] object-contain mx-auto bg-black"
          />
        ) : showImageStage ? (
          <img
            src={stageImageSrc}
            alt={offer.title}
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="w-full max-h-[38vh] sm:max-h-[320px] object-contain mx-auto"
          />
        ) : (
          <div className="w-full h-40 sm:h-44 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0f1f44] via-[#091229] to-[#1a1305]">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
              <Crown className="w-7 h-7 text-amber-400" />
            </div>
            <span className="text-[11px] font-black uppercase tracking-[0.22em] text-amber-300">
              KING SHOP SPECIAL OFFER
            </span>
          </div>
        )}

        {/* Photo / Video Switcher when offer has both */}
        {media.hasImage && media.hasVideo && !videoFailed && !bannerFailed && (
          <div className="absolute top-3 left-3 inline-flex items-center gap-1 p-1 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/15">
            <button
              type="button"
              onClick={() => setActiveMediaView('video')}
              className={`px-2 py-1 rounded-lg text-[10px] font-black inline-flex items-center gap-1 cursor-pointer transition ${
                activeMediaView === 'video'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Film className="w-3 h-3" />
              <span>Video</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveMediaView('image')}
              className={`px-2 py-1 rounded-lg text-[10px] font-black inline-flex items-center gap-1 cursor-pointer transition ${
                activeMediaView === 'image'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ImageIcon className="w-3 h-3" />
              <span>Photo</span>
            </button>
          </div>
        )}

        {/* Close Button (Modal mode only; Section mode uses KING SHOP sticky header + Back button) */}
        {variant === 'modal' && (
          <button
            type="button"
            aria-label="Close special offer"
            onClick={onClose}
            className="absolute top-3 right-3 w-10 h-10 rounded-full bg-slate-950/85 hover:bg-slate-900 border border-white/15 text-white flex items-center justify-center transition cursor-pointer shadow-lg"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Scrollable Details Body */}
      <div className={variant === 'section' ? 'p-4 sm:p-5 space-y-4' : 'flex-1 overflow-y-auto p-4 sm:p-5 space-y-4'}>
        <div className="space-y-2.5">
          {/* Promo & Limited Badges cleanly above title */}
          {(badge || offerSavingsPct || offer.isLimitedOffer) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(badge || offerSavingsPct) && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 text-[11px] font-black shadow-md">
                  <Tag className="w-3 h-3 shrink-0" />
                  <span>{badge || `${offerSavingsPct}% OFF`}</span>
                </span>
              )}
              {offer.isLimitedOffer && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950 border border-blue-400/40 text-blue-200 text-[10px] font-black uppercase tracking-wider">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  <span>Limited Offer</span>
                </span>
              )}
            </div>
          )}

          <h2
            id="special-offer-modal-title"
            className="text-lg sm:text-xl font-black text-white leading-tight"
          >
            {offer.title}
          </h2>

          {/* Offer Highlight Pricing & Validity Dates */}
          <div className="flex flex-wrap items-center gap-2.5">
            {typeof offer.discountedPrice === 'number' && offer.discountedPrice > 0 ? (
              <div className="inline-flex items-baseline gap-2 px-3 py-1 rounded-xl bg-amber-500/10 border border-amber-500/30">
                <span className="text-sm font-black text-amber-400">
                  Rs. {offer.discountedPrice.toLocaleString()}
                </span>
                {typeof offer.originalPrice === 'number' &&
                  offer.originalPrice > offer.discountedPrice && (
                    <span className="text-xs text-slate-400 line-through">
                      Rs. {offer.originalPrice.toLocaleString()}
                    </span>
                  )}
              </div>
            ) : typeof offer.originalPrice === 'number' && offer.originalPrice > 0 ? (
              <div className="inline-flex items-baseline px-3 py-1 rounded-xl bg-amber-500/10 border border-amber-500/30">
                <span className="text-sm font-black text-amber-400">
                  Rs. {offer.originalPrice.toLocaleString()}
                </span>
              </div>
            ) : null}

            {validityLabel && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-500/10 border border-blue-500/25 text-[11px] font-bold text-blue-200">
                <Calendar className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                <span>{validityLabel}</span>
              </div>
            )}
          </div>

          {fullDescription && (
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed whitespace-pre-line">
              {fullDescription}
            </p>
          )}
        </div>

        {/* Linked Catalog Products */}
        <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-amber-400">
              Included Products ({availableProducts.length})
            </h3>
            {availableProducts.length > 0 && (
              <span className="text-[10px] font-bold text-slate-400">
                Tap item for details or Order directly
              </span>
            )}
          </div>

          {unavailableProductIds.length > 0 && (
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-200">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                {unavailableProductIds.length} linked{' '}
                {unavailableProductIds.length === 1 ? 'product is' : 'products are'} no longer
                available in the catalog.
              </span>
            </div>
          )}

          {availableProducts.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[#0e1526] border border-slate-800 text-center space-y-1.5">
              <Package className="w-6 h-6 text-slate-500 mx-auto" />
              <p className="text-xs font-bold text-slate-300">
                Order this Special Offer directly via WhatsApp below.
              </p>
              <p className="text-[11px] text-slate-500">
                You can also browse individual items in the KING SHOP catalog.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {availableProducts.map((product) => {
                const hasProductDiscount =
                  typeof product.discountPrice === 'number' &&
                  product.discountPrice > 0 &&
                  product.discountPrice < product.originalPrice;
                const activePrice = hasProductDiscount
                  ? product.discountPrice!
                  : product.originalPrice;
                const productSavingsPct = hasProductDiscount
                  ? computeSavingsPercent(product.originalPrice, product.discountPrice)
                  : null;
                const productThumb = sanitizeImageUrl(product.imageUrls?.[0]);
                const outOfStock = product.stock <= 0;

                const openProductDetails = () => {
                  onClose();
                  onSelectProduct(product);
                };

                return (
                  <div
                    key={product.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`View product details for ${product.name}`}
                    onClick={openProductDetails}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openProductDetails();
                      }
                    }}
                    className="w-full text-left p-2.5 rounded-2xl bg-[#0e1628] hover:bg-[#131e36] border border-slate-800 hover:border-amber-400/50 transition flex items-center gap-3 active:scale-[0.99] cursor-pointer group focus:outline-none focus:ring-2 focus:ring-amber-400/60"
                  >
                    <div className="w-16 h-16 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                      {productThumb ? (
                        <img
                          src={productThumb}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain bg-slate-950"
                        />
                      ) : (
                        <Package className="w-6 h-6 text-slate-600" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                          {product.category}
                        </span>
                        {outOfStock && (
                          <span className="text-[10px] font-black text-rose-400">
                            • Out of stock
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-black text-white line-clamp-1 group-hover:text-amber-300 transition-colors">
                        {product.name}
                      </p>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black text-amber-400">
                          Rs. {activePrice.toLocaleString()}
                        </span>
                        {hasProductDiscount && (
                          <>
                            <span className="text-[10px] text-slate-400 line-through">
                              Rs. {product.originalPrice.toLocaleString()}
                            </span>
                            {productSavingsPct && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[9px] font-black">
                                Save {productSavingsPct}%
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={outOfStock}
                        aria-label={`Order ${product.name} on WhatsApp`}
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerProductWhatsAppOrder(product, 1);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-[10px] font-black whitespace-nowrap transition cursor-pointer disabled:cursor-not-allowed"
                      >
                        <MessageCircle className="w-3 h-3 shrink-0" />
                        <span>{outOfStock ? 'Sold Out' : 'Order'}</span>
                      </button>
                      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-amber-400 shrink-0" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Footer with Product Picker (if multi-product), Quantity & Prominent WhatsApp Order CTA */}
      <div className="p-3.5 border-t border-slate-800/80 bg-[#080c17] shrink-0 space-y-2.5">
        {availableProducts.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
            <button
              type="button"
              onClick={() => {
                setSelectedTarget('offer');
                setOfferQty(1);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold whitespace-nowrap shrink-0 border transition cursor-pointer ${
                selectedTarget === 'offer'
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              Full Offer
            </button>
            {availableProducts.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={p.stock <= 0}
                onClick={() => {
                  setSelectedTarget(p.id);
                  setOfferQty((q) => Math.min(q, Math.max(1, p.stock || 1)));
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold whitespace-nowrap shrink-0 border transition cursor-pointer disabled:opacity-40 ${
                  selectedTarget === p.id
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                {p.name.length > 22 ? `${p.name.slice(0, 22)}…` : p.name}
              </button>
            ))}
          </div>
        )}

        {/* Quantity Row */}
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#0e1526] border border-slate-800">
          <div className="min-w-0">
            <span className="text-[11px] font-bold text-slate-300 block truncate">
              {chosenProduct ? chosenProduct.name : offer.title}
            </span>
            {chosenProduct ? (
              <span className="text-[10px] font-black text-amber-400">
                Rs.{' '}
                {(
                  (chosenProduct.discountPrice &&
                  chosenProduct.discountPrice > 0 &&
                  chosenProduct.discountPrice < chosenProduct.originalPrice
                    ? chosenProduct.discountPrice
                    : chosenProduct.originalPrice) * offerQty
                ).toLocaleString()}
              </span>
            ) : typeof offer.discountedPrice === 'number' && offer.discountedPrice > 0 ? (
              <span className="text-[10px] font-black text-amber-400">
                Rs. {(offer.discountedPrice * offerQty).toLocaleString()}
              </span>
            ) : typeof offer.originalPrice === 'number' && offer.originalPrice > 0 ? (
              <span className="text-[10px] font-black text-amber-400">
                Rs. {(offer.originalPrice * offerQty).toLocaleString()}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-label="Decrease offer quantity"
              disabled={offerQty <= 1}
              onClick={() => setOfferQty((q) => Math.max(1, q - 1))}
              className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-white disabled:opacity-40 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-6 text-center text-xs font-black text-amber-300 tabular-nums">
              {offerQty}
            </span>
            <button
              type="button"
              aria-label="Increase offer quantity"
              disabled={offerQty >= maxOrderQty}
              onClick={() => setOfferQty((q) => Math.min(maxOrderQty, q + 1))}
              className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center text-white disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Primary WhatsApp Order + Back Row */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition cursor-pointer shrink-0"
          >
            Back
          </button>
          <button
            type="button"
            disabled={isChosenOutOfStock}
            onClick={handleFooterWhatsAppOrder}
            className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-emerald-900/35 flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer disabled:cursor-not-allowed"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>{isChosenOutOfStock ? 'Out of Stock' : 'Order via WhatsApp'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  if (variant === 'section') {
    return (
      <div className="space-y-4 animate-in fade-in duration-200">
        {cardShell}

        {otherOffers.length > 0 && onSwitchOffer && (
          <KingSpecialOffersCarousel
            offers={otherOffers}
            isLoading={false}
            nowMs={serverNowMs}
            onSelectOffer={onSwitchOffer}
            onOrderOffer={onOrderOfferCard}
            titleText="MORE SPECIAL OFFERS"
            subtitleText="Explore other live deals"
          />
        )}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="special-offer-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {cardShell}
    </div>
  );
}
