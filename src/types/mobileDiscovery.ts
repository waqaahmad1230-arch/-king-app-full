import type { PakistanAvailabilityCategory } from '../../server/pakistanMobileSeed';

export type MobileSpecVerificationStatus = 'verified' | 'needs_verification' | 'not_found';

export type MobilePhotoLicenseStatus =
  | 'official_oem'
  | 'creative_commons'
  | 'public_domain'
  | 'admin_uploaded'
  | 'unverified'
  | 'none';

export type MobilePhotoMatchStatus =
  | 'exact_match'
  | 'likely_match'
  | 'admin_verified'
  | 'unmatched';

export interface MobileImageAttribution {
  status: 'verified' | 'image_missing';
  imageUrl: string;
  galleryUrls: string[];
  sourcePageUrl: string;
  sourceDomain: string;
  licenseStatus: MobilePhotoLicenseStatus;
  licenseName: string;
  modelMatchStatus: MobilePhotoMatchStatus;
  attributionText: string;
}

export interface GroundingSourceLink {
  title: string;
  uri: string;
  domain: string;
}

export interface MobileDuplicateStatus {
  isInLocal55: boolean;
  isInPermanentMaster: boolean;
  isInKingShop: boolean;
  existingMasterId?: string;
  existingShopProductId?: string;
  existingShopProductName?: string;
}

export type MobileCatalogOrigin =
  | 'local_seed_55'
  | 'permanent_master'
  | 'live_web_discovery';

export interface MobileDiscoveryResult {
  tempId: string;
  catalogOrigin: MobileCatalogOrigin;
  masterId: string;
  brand: string;
  model: string;
  series: string;
  modelNumber: string;
  aliases: string[];
  ramVariants: string[];
  storageVariants: string[];
  display: {
    size: string;
    type: string;
    resolution: string;
  };
  processor: string;
  gpu: string;
  rearCamera: string;
  frontCamera: string;
  battery: string;
  charging: string;
  os: string;
  network: string;
  dimensions: string;
  weight: string;
  colors: string[];
  launchYear: number;
  pakistanAvailability: PakistanAvailabilityCategory;
  warranty: string;
  ptaStatus: 'needs_verification' | 'official_pta_approved' | 'non_pta';
  imageUrl: string;
  galleryUrls: string[];
  imageSource: string;
  imageStatus: 'verified' | 'image_missing';
  imageAttribution: MobileImageAttribution;
  sourceUrl: string;
  sources: GroundingSourceLink[];
  webSearchQueries: string[];
  dataProvider: string;
  retrievalDate: string;
  verificationDate: string;
  verificationStatus: 'verified' | 'partially_verified' | 'unverified';
  specsVerification: Record<string, MobileSpecVerificationStatus>;
  duplicateStatus: MobileDuplicateStatus;
  approvedAt?: string;
  approvedBy?: string;
  syncedShopProductId?: string;
}

export type LiveDiscoveryProviderStatus =
  | 'ok'
  | 'local_only'
  | 'no_results'
  | 'quota_exceeded'
  | 'api_not_configured'
  | 'provider_error'
  | 'timeout';

export interface MobileDiscoverySearchResponse {
  ok: boolean;
  query: string;
  page: number;
  localMatches: MobileDiscoveryResult[];
  permanentMasterMatches: MobileDiscoveryResult[];
  liveDiscoveryResults: MobileDiscoveryResult[];
  providerStatus: LiveDiscoveryProviderStatus;
  providerMessage: string;
  hasMore: boolean;
  groundingModel?: string;
  webSearchQueries?: string[];
  error?: {
    code: string;
    message: string;
  };
}

export interface PermanentMasterCatalogResponse {
  ok: boolean;
  localSeedCount: number;
  permanentMasterCount: number;
  totalMasterCount: number;
  models: MobileDiscoveryResult[];
}

export interface ApproveDiscoveredModelResponse {
  ok: boolean;
  masterId: string;
  masterSaved: boolean;
  alreadyInMaster: boolean;
  shopProductId: string;
  shopSyncAction: 'created_draft' | 'already_synced';
  updatedTotalMasterCount: number;
  approvedRecord: MobileDiscoveryResult;
}
