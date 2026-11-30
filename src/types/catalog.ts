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
}

export type CatalogCategory = 'All' | 'Gaming' | 'Audio' | 'Accessories' | 'Wearables' | string;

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

