export type BrandBannerHeight = 'compact' | 'medium' | 'tall' | 'hero';
export type BrandCoverImagePosition = 'center' | 'top' | 'bottom' | 'left' | 'right';
export type BrandCoverImageFit = 'cover' | 'contain';
export type BrandCoverTextAlign = 'left' | 'center' | 'right';
export type BrandCoverTextPlacement = 'top' | 'center' | 'bottom';
export type BrandCoverCtaActionType =
  | 'none'
  | 'scroll_to_sections'
  | 'open_catalog'
  | 'external_url'
  | 'whatsapp'
  | 'scroll_to_section';

export interface CompanyBrandBannerPhoto {
  id: string;
  imageUrl: string;
  order: number;
  enabled: boolean;
  alt?: string;
  objectPosition?: BrandCoverImagePosition;
}

export interface BrandCoverConfig {
  companyName: string;
  heading: string;
  subtitle: string;
  imageUrl: string;
  bannerPhotos?: CompanyBrandBannerPhoto[];
  ctaText: string;
  ctaActionType: BrandCoverCtaActionType;
  ctaDestination: string;
  bannerHeight: BrandBannerHeight;
  imagePosition: BrandCoverImagePosition;
  imageFit: BrandCoverImageFit;
  textAlign: BrandCoverTextAlign;
  textPlacement: BrandCoverTextPlacement;
  showCompanyName: boolean;
  showHeading: boolean;
  showSubtitle: boolean;
  overlayColor: string;
  overlayOpacity: number;
  backgroundColor: string;
  textColor: string;
}

export type WebPageSectionType =
  | 'image'
  | 'full_image_screen'
  | 'video'
  | 'image_text'
  | 'video_text'
  | 'heading_description'
  | 'promo_banner'
  | 'horizontal_carousel'
  | 'photo_gallery'
  | 'custom_content';

export type VideoAspectMode = 'compact' | 'standard' | 'immersive';
export type MiniPlayerSize = 'compact' | 'medium' | 'large';

export interface WebPageSectionBase {
  id: string;
  type: WebPageSectionType;
  order: number;
  isVisible: boolean;
  isPublished: boolean;
  backgroundColor?: string;
  textColor?: string;
}

export interface WebImageSection extends WebPageSectionBase {
  type: 'image';
  imageUrl: string;
  caption: string;
  alt: string;
  aspectRatio: 'wide' | 'square' | 'portrait' | 'auto';
  fullWidth: boolean;
}

export interface WebFullImageScreenSection extends WebPageSectionBase {
  type: 'full_image_screen';
  imageUrl: string;
  alt: string;
  objectFit: BrandCoverImageFit;
  objectPosition: BrandCoverImagePosition;
}

export interface WebVideoSection extends WebPageSectionBase {
  type: 'video';
  videoUrl: string;
  posterUrl: string;
  title: string;
  caption: string;
  autoplayMuted: boolean;
  aspectMode: VideoAspectMode;
}

export interface WebImageTextSection extends WebPageSectionBase {
  type: 'image_text';
  heading: string;
  body: string;
  imageUrl: string;
  layout: 'image_left' | 'image_right';
  ctaText: string;
  ctaUrl: string;
}

export interface WebVideoTextSection extends WebPageSectionBase {
  type: 'video_text';
  heading: string;
  body: string;
  videoUrl: string;
  posterUrl: string;
  layout: 'video_left' | 'video_right';
  autoplayMuted: boolean;
  aspectMode: VideoAspectMode;
}

export interface WebHeadingDescriptionSection extends WebPageSectionBase {
  type: 'heading_description';
  eyebrow: string;
  heading: string;
  description: string;
  align: 'left' | 'center' | 'right';
}

export interface WebPromoBannerSection extends WebPageSectionBase {
  type: 'promo_banner';
  eyebrow: string;
  heading: string;
  body: string;
  imageUrl: string;
  ctaText: string;
  ctaActionType: 'none' | 'open_catalog' | 'external_url' | 'whatsapp';
  ctaDestination: string;
  accentColor: string;
}

export interface HorizontalCarouselCardItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  imageUrl: string;
  ctaText: string;
  ctaUrl: string;
}

export interface WebHorizontalCarouselSection extends WebPageSectionBase {
  type: 'horizontal_carousel';
  title: string;
  subtitle: string;
  items: HorizontalCarouselCardItem[];
}

export interface MiniGalleryPhotoItem {
  id: string;
  url: string;
  title: string;
  description: string;
}

export interface WebPhotoGallerySection extends WebPageSectionBase {
  type: 'photo_gallery';
  title: string;
  description: string;
  images: MiniGalleryPhotoItem[];
}

export interface WebCustomContentSection extends WebPageSectionBase {
  type: 'custom_content';
  eyebrow: string;
  heading: string;
  body: string;
  backgroundImageUrl: string;
  accentColor: string;
  padding: 'compact' | 'comfortable' | 'spacious';
  ctaText: string;
  ctaUrl: string;
}

export type WebPageSection =
  | WebImageSection
  | WebFullImageScreenSection
  | WebVideoSection
  | WebImageTextSection
  | WebVideoTextSection
  | WebHeadingDescriptionSection
  | WebPromoBannerSection
  | WebHorizontalCarouselSection
  | WebPhotoGallerySection
  | WebCustomContentSection;

export interface MiniPlayerConfig {
  enabled: boolean;
  defaultSize: MiniPlayerSize;
  autoplayMutedWhenVisible: boolean;
}

export interface PageMiniGalleryConfig {
  enabled: boolean;
  title: string;
  description: string;
  images: MiniGalleryPhotoItem[];
}

export type WebPageDesignStyleId =
  | 'default'
  | 'modern_minimal'
  | 'premium_luxury'
  | 'editorial_magazine'
  | 'modern_technology'
  | 'bold_creative'
  | 'clean_business'
  | 'fashion_showcase'
  | 'product_showcase'
  | 'modern_magazine'
  | 'elegant_brand'
  | 'royal_atelier'
  | 'vogue_studio'
  | 'cinema_pro'
  | 'editorial_pro'
  | 'tech_vision'
  | 'signature'
  | 'creative_flow'
  | 'gallery_master'
  | 'immersive_pro'
  | 'prestige'
  | 'airborne_reveal';

export type WebPageAnimationStyleId = 'premium_scroll_reveal' | 'airborne_reveal';

export interface WebPageSocialLinks {
  facebook?: string;
  instagram?: string;
  youtube?: string;
  tiktok?: string;
}

export interface WebCarouselPage {
  id: string;
  slug: string;
  title: string;
  linkedProductId?: string;
  orderLink?: string;
  orderUrl?: string;
  brandName?: string;
  designStyle?: WebPageDesignStyleId;
  previousDesignStyle?: WebPageDesignStyleId;
  animationStyle?: WebPageAnimationStyleId;
  brandCover: BrandCoverConfig;
  sections: WebPageSection[];
  miniPlayer: MiniPlayerConfig;
  miniGallery: PageMiniGalleryConfig;
  socialLinks?: WebPageSocialLinks;
  pageBackgroundColor: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WebCarouselItem {
  id: string;
  carouselId: string;
  title: string;
  subtitle: string;
  badgeText: string;
  thumbnailUrl: string;
  order: number;
  isVisible: boolean;
  isPublished: boolean;
  pageId: string;
}

export interface WebCarousel {
  id: string;
  title: string;
  subtitle: string;
  displayOrder: number;
  isVisible: boolean;
  isPublished: boolean;
  autoSlide: boolean;
  items: WebCarouselItem[];
  createdAt: string;
  updatedAt: string;
}

export interface WebCarouselSystemState {
  carousels: WebCarousel[];
  pages: WebCarouselPage[];
  updatedAt: string;
}
