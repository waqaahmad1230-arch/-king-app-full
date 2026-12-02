export type MobileCondition = 'new' | 'used';
export type MobilePtaStatus = 'official_pta_approved' | 'non_pta';

export interface CatalogProduct {
  id: string;
  name: string;
  description: string;
  originalPrice: number;
  discountPrice?: number;
  stock: number;
  category: string;
  imageUrls: string[];
  videoUrls: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;

  // Integrated Mobile fields (when category === 'Mobiles')
  brand?: string;
  model?: string;
  ram?: string;
  storage?: string;
  color?: string;
  condition?: MobileCondition;
  ptaStatus?: MobilePtaStatus;
  warranty?: string;
  installmentEligible?: boolean;
  minDownPaymentPercent?: number;
  allowedTenures?: number[];
}

export type CatalogCategory = 'All' | 'Mobiles' | 'Gaming' | 'Audio' | 'Accessories' | 'Wearables' | string;

export type SpecialOfferMediaType = 'image' | 'video';

export interface SpecialOffer {
  id: string;
  title: string;
  shortDescription: string;
  description: string;
  imageUrl: string;
  mediaType?: SpecialOfferMediaType;
  videoUrl?: string;
  videoThumbnailUrl?: string;
  badgeText?: string;
  originalPrice?: number | null;
  discountedPrice?: number | null;
  isLimitedOffer?: boolean;
  productIds: string[];
  startAt?: string | null;
  endAt?: string | null;
  isActive: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

