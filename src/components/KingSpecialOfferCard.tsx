import React, { useEffect, useState } from 'react';
import { ChevronRight, Clock, Crown, MessageCircle, Play, Sparkles, Tag } from 'lucide-react';
import { SpecialOffer } from '../types/catalog';
import {
  computeSavingsPercent,
  formatOfferDateLabel,
  resolveOfferPrimaryMedia,
} from '../utils/specialOffers';

interface KingSpecialOfferCardProps {
  offer: SpecialOffer;
  onClick?: () => void;
  onOrderOffer?: (offer: SpecialOffer) => void;
  className?: string;
  isFeatured?: boolean;
}

export function KingSpecialOfferCard({
  offer,
  onClick,
  onOrderOffer,
  className = '',
  isFeatured = false,
}: KingSpecialOfferCardProps) {
  const media = resolveOfferPrimaryMedia(offer);
  const displayPosterUrl =
    media.primaryType === 'image'
      ? media.imageUrl || media.posterUrl
      : media.posterUrl;
  const [imageFailed, setImageFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
    setVideoFailed(false);
  }, [displayPosterUrl, media.videoUrl]);

  const showRealImage = Boolean(displayPosterUrl) && !imageFailed;
  const showFallbackVideoFrame =
    !showRealImage && media.primaryType === 'video' && Boolean(media.videoUrl) && !videoFailed;
  const endLabel = formatOfferDateLabel(offer.endAt);
  const savingsPct = computeSavingsPercent(offer.originalPrice, offer.discountedPrice);
  const badge = (offer.badgeText || '').trim();
  const hasPrice =
    typeof offer.discountedPrice === 'number' && offer.discountedPrice > 0
      ? true
      : typeof offer.originalPrice === 'number' && offer.originalPrice > 0;
  const linkedCount = Array.isArray(offer.productIds) ? offer.productIds.length : 0;

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onClick) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={onClick ? `View offer: ${offer.title}` : undefined}
      onClick={onClick}
      onKeyDown={handleCardKeyDown}
      className={`group relative text-left rounded-3xl overflow-hidden bg-white border transition-all duration-300 flex flex-col focus:outline-none focus:ring-2 focus:ring-blue-500/50 ${
        onClick ? 'active:scale-[0.985] cursor-pointer' : ''
      } ${
        isFeatured
          ? 'border-blue-500/60 shadow-[0_8px_24px_rgba(37,99,235,0.14)]'
          : 'border-slate-200 hover:border-blue-400 shadow-[0_4px_16px_rgba(15,23,42,0.06)]'
      } ${className}`}
    >
      {/* Subtle Ambient Rim Glow */}
      <div className="pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-blue-400/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-10 -left-10 w-28 h-28 rounded-full bg-blue-200/20 blur-2xl" />

      {/* Promotional Artwork Area — unchanged h-40 sm:h-44 w-full & uncropped object-contain */}
      <div className="relative h-40 sm:h-44 w-full overflow-hidden bg-[#070b14] flex items-center justify-center border-b border-slate-100">
        {showRealImage ? (
          <img
            src={displayPosterUrl}
            alt={offer.title}
            referrerPolicy="no-referrer" loading="lazy"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-contain bg-[#EFF6FF]"
          />
        ) : showFallbackVideoFrame ? (
          <video
            src={media.videoUrl}
            preload="metadata"
            muted
            playsInline
            onError={() => setVideoFailed(true)}
            className="w-full h-full object-contain pointer-events-none"
          />
        ) : (
          <div className="w-full h-full relative flex items-center justify-center bg-gradient-to-br from-blue-600 via-blue-700 to-blue-800">
            {/* Branded Decorative SVG Mesh */}
            <svg
              aria-hidden="true"
              viewBox="0 0 320 160"
              className="absolute inset-0 w-full h-full opacity-35"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id={`king-offer-grid-${offer.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.35" />
                </linearGradient>
              </defs>
              <circle cx="275" cy="28" r="56" fill={`url(#king-offer-grid-${offer.id})`} />
              <circle cx="42" cy="140" r="48" fill={`url(#king-offer-grid-${offer.id})`} />
            </svg>
            <div className="relative flex flex-col items-center gap-1.5 text-center px-4">
              <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center shadow-inner">
                <Crown className="w-5 h-5 text-white" />
              </div>
              <span className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-blue-100">
                KING SHOP EXCLUSIVE
              </span>
            </div>
          </div>
        )}

        {/* Top Left Discount / Promo Badge */}
        {(badge || savingsPct) && (
          <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-700 text-white text-[10px] font-extrabold tracking-wide shadow-md shadow-blue-900/20">
            <Tag className="w-3 h-3 shrink-0" />
            <span className="truncate max-w-[150px]">
              {badge || `${savingsPct}% OFF`}
            </span>
          </div>
        )}

        {/* Top Right Limited Offer Flag */}
        {offer.isLimitedOffer && (
          <div className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/95 backdrop-blur-md border border-blue-200 text-blue-700 text-[10px] font-extrabold uppercase tracking-wider shadow-sm">
            <Sparkles className="w-2.5 h-2.5 text-blue-600 shrink-0" />
            <span>Limited</span>
          </div>
        )}

        {/* Compact Video Indicator when offer includes a promo video */}
        {media.hasVideo && (
          <div className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-700/95 backdrop-blur-md border border-blue-400/40 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-md">
            <Play className="w-2.5 h-2.5 fill-white text-white shrink-0" />
            <span>Video</span>
          </div>
        )}
      </div>

      {/* Concise Content Area */}
      <div className="relative flex-1 p-3.5 pt-2.5 flex flex-col justify-between gap-2.5">
        <div className="space-y-1">
          <h3 className="text-sm font-extrabold text-slate-900 leading-snug line-clamp-1 group-hover:text-blue-700 transition-colors">
            {offer.title}
          </h3>
          {offer.shortDescription ? (
            <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">
              {offer.shortDescription}
            </p>
          ) : offer.description ? (
            <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">
              {offer.description}
            </p>
          ) : null}
        </div>

        {/* Footer Row: Price / Validity + Independent View Offer & WhatsApp Order Actions */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
            {hasPrice ? (
              <div className="flex items-baseline gap-1.5">
                {typeof offer.discountedPrice === 'number' && offer.discountedPrice > 0 ? (
                  <>
                    <span className="text-xs font-extrabold text-blue-700 whitespace-nowrap tabular-nums">
                      Rs. {offer.discountedPrice.toLocaleString()}
                    </span>
                    {typeof offer.originalPrice === 'number' &&
                      offer.originalPrice > offer.discountedPrice && (
                        <span className="text-[10px] text-slate-400 line-through tabular-nums whitespace-nowrap">
                          Rs. {offer.originalPrice.toLocaleString()}
                        </span>
                      )}
                  </>
                ) : typeof offer.originalPrice === 'number' && offer.originalPrice > 0 ? (
                  <span className="text-xs font-extrabold text-blue-700 whitespace-nowrap tabular-nums">
                    Rs. {offer.originalPrice.toLocaleString()}
                  </span>
                ) : null}
              </div>
            ) : endLabel ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 whitespace-nowrap">
                <Clock className="w-3 h-3 text-blue-600 shrink-0" />
                Ends {endLabel}
              </span>
            ) : linkedCount > 0 ? (
              <span className="text-[10px] font-bold text-slate-600 whitespace-nowrap">
                {linkedCount} {linkedCount === 1 ? 'Item' : 'Items'}
              </span>
            ) : (
              <span className="text-[10px] font-bold text-blue-700 whitespace-nowrap">
                KING Exclusive
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-blue-700 group-hover:text-blue-800 whitespace-nowrap">
              <span>View Offer</span>
              <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </span>

            {onOrderOffer && (
              <button
                type="button"
                aria-label={`Order ${offer.title} on WhatsApp`}
                onClick={(e) => {
                  e.stopPropagation();
                  onOrderOffer(offer);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-extrabold whitespace-nowrap shadow-sm shadow-blue-600/20 active:scale-95 transition cursor-pointer"
              >
                <MessageCircle className="w-3 h-3 shrink-0" />
                <span>Order</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
