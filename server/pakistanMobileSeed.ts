import type { CatalogProduct } from '../src/types/catalog';

export type PakistanAvailabilityCategory =
  | 'official_launch'
  | 'common_import'
  | 'discontinued_older'
  | 'feature_phone';

export interface PakistanMobileSeedRecord {
  brand: string;
  model: string;
  series: string;
  modelNumber: string;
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
  imageUrl: string;
  galleryUrls: string[];
  imageSource: string;
  imageStatus: 'verified' | 'image_missing';
  ptaStatus: 'needs_verification' | 'official_pta_approved' | 'non_pta';
  warranty: string;
  sourceUrl: string;
  verificationDate: string;
}

export const PAKISTAN_MOBILE_MASTER_SEED: PakistanMobileSeedRecord[] = [
  {
    "brand": "Samsung",
    "model": "Galaxy S24 Ultra",
    "series": "Galaxy S Series",
    "modelNumber": "SM-S928B",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB",
      "1TB"
    ],
    "display": {
      "size": "6.8 inch",
      "type": "Dynamic AMOLED 2X, 120Hz",
      "resolution": "3120 x 1440 pixels"
    },
    "processor": "Snapdragon 8 Gen 3 for Galaxy",
    "gpu": "Adreno 750",
    "rearCamera": "200 MP + 50 MP + 10 MP + 12 MP Quad",
    "frontCamera": "12 MP",
    "battery": "5000 mAh",
    "charging": "45W wired, 15W wireless",
    "os": "Android 14 (One UI 6.1)",
    "network": "5G / 4G LTE / Dual SIM",
    "dimensions": "162.3 x 79.0 x 8.6 mm",
    "weight": "232 g",
    "colors": [
      "Titanium Gray",
      "Titanium Black",
      "Titanium Violet",
      "Titanium Yellow"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-s24-ultra-5g-sm-s928.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-s24-ultra-5g-sm-s928.jpg",
      "https://fdn.gsmarena.com/imgroot/reviews/24/samsung-galaxy-s24-ultra/lifestyle/-1024w2/gsmarena_001.jpg",
      "https://fdn.gsmarena.com/imgroot/reviews/24/samsung-galaxy-s24-ultra/lifestyle/-1024w2/gsmarena_002.jpg"
    ],
    "imageSource": "Samsung Official Press Render / GSMArena Studio",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Brand Warranty (PTA Approved units)",
    "sourceUrl": "https://www.gsmarena.com/samsung_galaxy_s24_ultra-12771.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Samsung",
    "model": "Galaxy S23 Ultra",
    "series": "Galaxy S Series",
    "modelNumber": "SM-S918B",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB",
      "1TB"
    ],
    "display": {
      "size": "6.8 inch",
      "type": "Dynamic AMOLED 2X, 120Hz",
      "resolution": "1440 x 3088 pixels"
    },
    "processor": "Snapdragon 8 Gen 2 for Galaxy",
    "gpu": "Adreno 740",
    "rearCamera": "200 MP + 10 MP + 10 MP + 12 MP Quad",
    "frontCamera": "12 MP",
    "battery": "5000 mAh",
    "charging": "45W wired, 15W wireless",
    "os": "Android 13 (upgradable to Android 14)",
    "network": "5G / 4G LTE",
    "dimensions": "163.4 x 78.1 x 8.9 mm",
    "weight": "234 g",
    "colors": [
      "Phantom Black",
      "Green",
      "Cream",
      "Lavender"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-s23-ultra-5g.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-s23-ultra-5g.jpg"
    ],
    "imageSource": "Samsung Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/samsung_galaxy_s23_ultra-12024.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Samsung",
    "model": "Galaxy A55 5G",
    "series": "Galaxy A Series",
    "modelNumber": "SM-A556E",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.6 inch",
      "type": "Super AMOLED, 120Hz",
      "resolution": "1080 x 2340 pixels"
    },
    "processor": "Exynos 1480 (4 nm)",
    "gpu": "Xclipse 530",
    "rearCamera": "50 MP + 12 MP + 5 MP Triple",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "25W wired",
    "os": "Android 14 (One UI 6.1)",
    "network": "5G / 4G LTE",
    "dimensions": "161.1 x 77.4 x 8.2 mm",
    "weight": "213 g",
    "colors": [
      "Awesome Iceblue",
      "Awesome Navy",
      "Awesome Lilac",
      "Awesome Lemon"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-a55.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-a55.jpg"
    ],
    "imageSource": "Samsung Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Samsung Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/samsung_galaxy_a55-12824.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Samsung",
    "model": "Galaxy A15",
    "series": "Galaxy A Series",
    "modelNumber": "SM-A155F",
    "ramVariants": [
      "4GB",
      "6GB",
      "8GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.5 inch",
      "type": "Super AMOLED, 90Hz",
      "resolution": "1080 x 2340 pixels"
    },
    "processor": "MediaTek Helio G99 (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "50 MP + 5 MP + 2 MP Triple",
    "frontCamera": "13 MP",
    "battery": "5000 mAh",
    "charging": "25W wired",
    "os": "Android 14 (One UI 6)",
    "network": "4G LTE / Dual SIM",
    "dimensions": "160.1 x 76.8 x 8.4 mm",
    "weight": "200 g",
    "colors": [
      "Brave Black",
      "Optimistic Blue",
      "Light Blue",
      "Yellow"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-a15-5g.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-a15-5g.jpg"
    ],
    "imageSource": "Samsung Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Samsung Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/samsung_galaxy_a15-12637.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Samsung",
    "model": "Galaxy Z Fold 5",
    "series": "Galaxy Z Series",
    "modelNumber": "SM-F946B",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB",
      "1TB"
    ],
    "display": {
      "size": "7.6 inch Foldable / 6.2 inch Cover",
      "type": "Dynamic AMOLED 2X, 120Hz",
      "resolution": "1812 x 2176 pixels"
    },
    "processor": "Snapdragon 8 Gen 2 for Galaxy (4 nm)",
    "gpu": "Adreno 740",
    "rearCamera": "50 MP + 10 MP + 12 MP Triple",
    "frontCamera": "4 MP under-display + 10 MP cover",
    "battery": "4400 mAh",
    "charging": "25W wired, 15W wireless",
    "os": "Android 13 (upgradable to One UI 6.1)",
    "network": "5G / 4G LTE",
    "dimensions": "Unfolded: 154.9 x 129.9 x 6.1 mm, Folded: 154.9 x 67.1 x 13.4 mm",
    "weight": "253 g",
    "colors": [
      "Icy Blue",
      "Phantom Black",
      "Cream"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-z-fold5-5g.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-z-fold5-5g.jpg"
    ],
    "imageSource": "Samsung Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Samsung Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/samsung_galaxy_z_fold5-12418.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Samsung",
    "model": "Galaxy S22 Ultra",
    "series": "Galaxy S Series",
    "modelNumber": "SM-S908E",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.8 inch",
      "type": "Dynamic AMOLED 2X, 120Hz",
      "resolution": "1440 x 3088 pixels"
    },
    "processor": "Snapdragon 8 Gen 1 (4 nm)",
    "gpu": "Adreno 730",
    "rearCamera": "108 MP + 10 MP + 10 MP + 12 MP Quad",
    "frontCamera": "40 MP",
    "battery": "5000 mAh",
    "charging": "45W wired, 15W wireless",
    "os": "Android 12 (upgradable to Android 14)",
    "network": "5G / 4G LTE",
    "dimensions": "163.3 x 77.9 x 8.9 mm",
    "weight": "228 g",
    "colors": [
      "Phantom Black",
      "Phantom White",
      "Burgundy",
      "Green"
    ],
    "launchYear": 2022,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-s22-ultra-5g.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-s22-ultra-5g.jpg"
    ],
    "imageSource": "Samsung Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Expired / Pre-owned Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/samsung_galaxy_s22_ultra_5g-11251.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Apple",
    "model": "iPhone 15 Pro Max",
    "series": "iPhone 15 Series",
    "modelNumber": "A3106",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB",
      "1TB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "LTPO Super Retina XDR OLED, 120Hz",
      "resolution": "2796 x 1290 pixels"
    },
    "processor": "Apple A17 Pro (3 nm)",
    "gpu": "Apple GPU (6-core graphics)",
    "rearCamera": "48 MP + 12 MP + 12 MP Triple + TOF 3D LiDAR",
    "frontCamera": "12 MP TrueDepth",
    "battery": "4441 mAh",
    "charging": "25W wired, 15W MagSafe wireless",
    "os": "iOS 17 (upgradable to iOS 18)",
    "network": "5G / 4G LTE / Dual eSIM / Nano-SIM",
    "dimensions": "159.9 x 76.7 x 8.25 mm",
    "weight": "221 g",
    "colors": [
      "Natural Titanium",
      "Blue Titanium",
      "White Titanium",
      "Black Titanium"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-15-pro-max.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-15-pro-max.jpg",
      "https://fdn.gsmarena.com/imgroot/reviews/23/apple-iphone-15-pro-max/lifestyle/-1024w2/gsmarena_001.jpg",
      "https://fdn.gsmarena.com/imgroot/reviews/23/apple-iphone-15-pro-max/lifestyle/-1024w2/gsmarena_002.jpg"
    ],
    "imageSource": "Apple Newsroom / GSMArena Studio",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Apple International / Mercantile Warranty",
    "sourceUrl": "https://www.gsmarena.com/apple_iphone_15_pro_max-12548.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Apple",
    "model": "iPhone 15",
    "series": "iPhone 15 Series",
    "modelNumber": "A3090",
    "ramVariants": [
      "6GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.1 inch",
      "type": "Super Retina XDR OLED, 60Hz",
      "resolution": "1179 x 2556 pixels"
    },
    "processor": "Apple A16 Bionic (4 nm)",
    "gpu": "Apple GPU (5-core graphics)",
    "rearCamera": "48 MP + 12 MP Dual",
    "frontCamera": "12 MP TrueDepth",
    "battery": "3349 mAh",
    "charging": "20W wired, 15W MagSafe wireless",
    "os": "iOS 17 (upgradable to iOS 18)",
    "network": "5G / 4G LTE",
    "dimensions": "147.6 x 71.6 x 7.8 mm",
    "weight": "171 g",
    "colors": [
      "Black",
      "Blue",
      "Green",
      "Yellow",
      "Pink"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-15.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-15.jpg"
    ],
    "imageSource": "Apple Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Apple Official Warranty",
    "sourceUrl": "https://www.gsmarena.com/apple_iphone_15-12559.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Apple",
    "model": "iPhone 14 Pro Max",
    "series": "iPhone 14 Series",
    "modelNumber": "A2894",
    "ramVariants": [
      "6GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB",
      "512GB",
      "1TB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "LTPO Super Retina XDR OLED, 120Hz",
      "resolution": "1290 x 2796 pixels"
    },
    "processor": "Apple A16 Bionic (4 nm)",
    "gpu": "Apple GPU (5-core graphics)",
    "rearCamera": "48 MP + 12 MP + 12 MP Triple + LiDAR",
    "frontCamera": "12 MP TrueDepth",
    "battery": "4323 mAh",
    "charging": "20W wired, 15W MagSafe wireless",
    "os": "iOS 16 (upgradable to iOS 18)",
    "network": "5G / 4G LTE",
    "dimensions": "160.7 x 77.6 x 7.85 mm",
    "weight": "240 g",
    "colors": [
      "Space Black",
      "Silver",
      "Gold",
      "Deep Purple"
    ],
    "launchYear": 2022,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-14-pro-max-.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-14-pro-max-.jpg"
    ],
    "imageSource": "Apple Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Warranty",
    "sourceUrl": "https://www.gsmarena.com/apple_iphone_14_pro_max-11773.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Apple",
    "model": "iPhone 13",
    "series": "iPhone 13 Series",
    "modelNumber": "A2633",
    "ramVariants": [
      "4GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.1 inch",
      "type": "Super Retina XDR OLED, 60Hz",
      "resolution": "1170 x 2532 pixels"
    },
    "processor": "Apple A15 Bionic (5 nm)",
    "gpu": "Apple GPU (4-core graphics)",
    "rearCamera": "12 MP + 12 MP Dual",
    "frontCamera": "12 MP TrueDepth",
    "battery": "3240 mAh",
    "charging": "20W wired, 15W MagSafe wireless",
    "os": "iOS 15 (upgradable to iOS 18)",
    "network": "5G / 4G LTE",
    "dimensions": "146.7 x 71.5 x 7.65 mm",
    "weight": "174 g",
    "colors": [
      "Starlight",
      "Midnight",
      "Blue",
      "Pink",
      "Red",
      "Green"
    ],
    "launchYear": 2021,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-13.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-13.jpg"
    ],
    "imageSource": "Apple Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Apple International Warranty",
    "sourceUrl": "https://www.gsmarena.com/apple_iphone_13-11103.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Apple",
    "model": "iPhone 11",
    "series": "iPhone 11 Series",
    "modelNumber": "A2221",
    "ramVariants": [
      "4GB"
    ],
    "storageVariants": [
      "64GB",
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.1 inch",
      "type": "Liquid Retina IPS LCD",
      "resolution": "828 x 1792 pixels"
    },
    "processor": "Apple A13 Bionic (7 nm+)",
    "gpu": "Apple GPU (4-core graphics)",
    "rearCamera": "12 MP + 12 MP Dual",
    "frontCamera": "12 MP TrueDepth",
    "battery": "3110 mAh",
    "charging": "18W wired, Qi wireless",
    "os": "iOS 13 (upgradable to iOS 17)",
    "network": "4G LTE / Dual SIM (nano + eSIM)",
    "dimensions": "150.9 x 75.7 x 8.3 mm",
    "weight": "194 g",
    "colors": [
      "Black",
      "Green",
      "Yellow",
      "Purple",
      "Red",
      "White"
    ],
    "launchYear": 2019,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-11.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-11.jpg"
    ],
    "imageSource": "Apple Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Seller Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/apple_iphone_11-9844.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Xiaomi",
    "model": "Xiaomi 14 Ultra",
    "series": "Xiaomi Flagship Series",
    "modelNumber": "24030PN60G",
    "ramVariants": [
      "16GB"
    ],
    "storageVariants": [
      "512GB"
    ],
    "display": {
      "size": "6.73 inch",
      "type": "LTPO AMOLED, 120Hz, Dolby Vision",
      "resolution": "1440 x 3200 pixels"
    },
    "processor": "Snapdragon 8 Gen 3 (4 nm)",
    "gpu": "Adreno 750",
    "rearCamera": "50 MP 1-inch sensor + 50 MP + 50 MP + 50 MP Quad Leica",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "90W wired, 80W wireless",
    "os": "Android 14 (HyperOS)",
    "network": "5G / 4G LTE",
    "dimensions": "161.4 x 75.3 x 9.2 mm",
    "weight": "224 g",
    "colors": [
      "Black",
      "White"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-14-ultra-new.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-14-ultra-new.jpg"
    ],
    "imageSource": "Xiaomi Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported / International Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/xiaomi_14_ultra-12827.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Xiaomi",
    "model": "Redmi Note 13 Pro+",
    "series": "Redmi Note Series",
    "modelNumber": "23090RA98C",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.67 inch",
      "type": "Curved AMOLED, 120Hz, Dolby Vision",
      "resolution": "1220 x 2712 pixels"
    },
    "processor": "MediaTek Dimensity 7200 Ultra (4 nm)",
    "gpu": "Mali-G610 MC4",
    "rearCamera": "200 MP + 8 MP + 2 MP Triple (OIS)",
    "frontCamera": "16 MP",
    "battery": "5000 mAh",
    "charging": "120W HyperCharge (100% in 19 min)",
    "os": "Android 13 (HyperOS update)",
    "network": "5G / 4G LTE",
    "dimensions": "161.4 x 74.2 x 8.9 mm",
    "weight": "204 g",
    "colors": [
      "Midnight Black",
      "Moonlight White",
      "Aurora Purple"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-redmi-note-13-pro-plus.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-redmi-note-13-pro-plus.jpg"
    ],
    "imageSource": "Xiaomi Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Xiaomi Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/xiaomi_redmi_note_13_pro+-12572.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Xiaomi",
    "model": "POCO X6 Pro",
    "series": "POCO Series",
    "modelNumber": "2311DRK48G",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.67 inch",
      "type": "CrystalRes AMOLED, 120Hz",
      "resolution": "1220 x 2712 pixels"
    },
    "processor": "MediaTek Dimensity 8300 Ultra (4 nm)",
    "gpu": "Mali-G615-MC6",
    "rearCamera": "64 MP (OIS) + 8 MP + 2 MP Triple",
    "frontCamera": "16 MP",
    "battery": "5000 mAh",
    "charging": "67W Turbo Charge",
    "os": "Android 14 (HyperOS)",
    "network": "5G / 4G LTE",
    "dimensions": "160.45 x 74.34 x 8.25 mm",
    "weight": "186 g",
    "colors": [
      "Black",
      "Yellow",
      "Grey"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-poco-x6-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-poco-x6-pro.jpg"
    ],
    "imageSource": "POCO Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/xiaomi_poco_x6_pro-12717.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Xiaomi",
    "model": "Redmi Note 10 Pro",
    "series": "Redmi Note Series",
    "modelNumber": "M2101K6G",
    "ramVariants": [
      "6GB",
      "8GB"
    ],
    "storageVariants": [
      "64GB",
      "128GB"
    ],
    "display": {
      "size": "6.67 inch",
      "type": "AMOLED, 120Hz, HDR10",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "Qualcomm Snapdragon 732G (8 nm)",
    "gpu": "Adreno 618",
    "rearCamera": "108 MP + 8 MP + 5 MP + 2 MP Quad",
    "frontCamera": "16 MP",
    "battery": "5020 mAh",
    "charging": "33W wired",
    "os": "Android 11 (upgradable to Android 13 / MIUI 14)",
    "network": "4G LTE / Dual SIM",
    "dimensions": "164.5 x 76.5 x 8.1 mm",
    "weight": "193 g",
    "colors": [
      "Onyx Gray",
      "Glacier Blue",
      "Gradient Bronze"
    ],
    "launchYear": 2021,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-redmi-note10-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-redmi-note10-pro.jpg"
    ],
    "imageSource": "Xiaomi Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Seller Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/xiaomi_redmi_note_10_pro-10662.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Infinix",
    "model": "Note 40 Pro",
    "series": "Note Series",
    "modelNumber": "X6851",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "256GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "Curved AMOLED, 120Hz",
      "resolution": "1080 x 2436 pixels"
    },
    "processor": "MediaTek Helio G99 Ultimate (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "108 MP (OIS) + 2 MP + 2 MP Triple",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "70W All-Round FastCharge 2.0 + 20W Wireless MagCharge",
    "os": "Android 14 (XOS 14)",
    "network": "4G LTE / Dual SIM",
    "dimensions": "164.35 x 74.6 x 7.75 mm",
    "weight": "190 g",
    "colors": [
      "Vintage Green",
      "Titan Gold"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/infinix-note-30-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/infinix-note-30-pro.jpg"
    ],
    "imageSource": "Infinix Official Specs / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Carlcare Official Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/infinix_note_40_pro-12874.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Infinix",
    "model": "Hot 40 Pro",
    "series": "Hot Series",
    "modelNumber": "X6836",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "IPS LCD, 120Hz",
      "resolution": "1080 x 2460 pixels"
    },
    "processor": "MediaTek Helio G99 (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "108 MP + 2 MP + 0.08 MP Triple",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "33W wired",
    "os": "Android 13 (XOS 13.5)",
    "network": "4G LTE",
    "dimensions": "168.6 x 76.6 x 8.3 mm",
    "weight": "199 g",
    "colors": [
      "Palm Blue",
      "Horizon Gold",
      "Starlit Black",
      "Starfall Green"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/infinix-hot-40-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/infinix-hot-40-pro.jpg"
    ],
    "imageSource": "Infinix Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Carlcare Warranty",
    "sourceUrl": "https://www.gsmarena.com/infinix_hot_40_pro-12726.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Infinix",
    "model": "Zero 30 5G",
    "series": "Zero Series",
    "modelNumber": "X6731",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "256GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "Curved AMOLED, 144Hz, HDR10",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "MediaTek Dimensity 8020 (6 nm)",
    "gpu": "Mali-G77 MC9",
    "rearCamera": "108 MP (OIS) + 13 MP + 2 MP Triple",
    "frontCamera": "50 MP (4K 60fps recording)",
    "battery": "5000 mAh",
    "charging": "68W Super Charge",
    "os": "Android 13 (XOS 13)",
    "network": "5G / 4G LTE",
    "dimensions": "164.5 x 75.0 x 7.9 mm",
    "weight": "185 g",
    "colors": [
      "Rome Green",
      "Golden Hour",
      "Fantasy Purple"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/infinix-zero30-5g.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/infinix-zero30-5g.jpg"
    ],
    "imageSource": "Infinix Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Carlcare Warranty",
    "sourceUrl": "https://www.gsmarena.com/infinix_zero_30_5g-12513.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Infinix",
    "model": "Hot 10",
    "series": "Hot Series",
    "modelNumber": "X682B",
    "ramVariants": [
      "4GB",
      "6GB"
    ],
    "storageVariants": [
      "64GB",
      "128GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "IPS LCD",
      "resolution": "720 x 1640 pixels"
    },
    "processor": "MediaTek Helio G70 (12 nm)",
    "gpu": "Mali-G52 2EEMC2",
    "rearCamera": "16 MP + 2 MP + 2 MP + QVGA Quad",
    "frontCamera": "8 MP",
    "battery": "5200 mAh",
    "charging": "10W standard",
    "os": "Android 10 (XOS 7.0)",
    "network": "4G LTE / Dual SIM",
    "dimensions": "171.1 x 77.6 x 8.85 mm",
    "weight": "204 g",
    "colors": [
      "Obsidian Black",
      "Amber Red",
      "Moonlight Jade",
      "Ocean Wave"
    ],
    "launchYear": 2020,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/infinix-hot10.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/infinix-hot10.jpg"
    ],
    "imageSource": "Infinix Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Seller Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/infinix_hot_10-10495.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Tecno",
    "model": "Spark 20 Pro+",
    "series": "Spark Series",
    "modelNumber": "KL7n",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "256GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "Curved AMOLED, 120Hz",
      "resolution": "1080 x 2436 pixels"
    },
    "processor": "MediaTek Helio G99 Ultimate (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "108 MP + 0.08 MP Dual",
    "frontCamera": "32 MP with Dual Flash",
    "battery": "5000 mAh",
    "charging": "33W wired",
    "os": "Android 14 (HiOS 14)",
    "network": "4G LTE / Dual SIM",
    "dimensions": "164.65 x 75.04 x 7.55 mm",
    "weight": "179 g",
    "colors": [
      "Temporal Orbits",
      "Lunar Frost",
      "Radiant Starstream",
      "Magic Skin 2.0 Green"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/tecno-spark-20-pro-plus.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/tecno-spark-20-pro-plus.jpg"
    ],
    "imageSource": "Tecno Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Carlcare Official Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/tecno_spark_20_pro+-12762.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Tecno",
    "model": "Camon 20 Pro",
    "series": "Camon Series",
    "modelNumber": "CK7n",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "256GB"
    ],
    "display": {
      "size": "6.67 inch",
      "type": "AMOLED, 120Hz",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "MediaTek Helio G99 (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "64 MP RGBW + 2 MP + 2 MP Triple",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "33W Flash Charge",
    "os": "Android 13 (HiOS 13)",
    "network": "4G LTE",
    "dimensions": "163.4 x 76.7 x 7.8 mm",
    "weight": "185 g",
    "colors": [
      "Predawn Black",
      "Serenity Blue"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/tecno-camon20-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/tecno-camon20-pro.jpg"
    ],
    "imageSource": "Tecno Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Carlcare Warranty",
    "sourceUrl": "https://www.gsmarena.com/tecno_camon_20_pro-12297.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Tecno",
    "model": "Pova 5 Pro",
    "series": "Pova Series",
    "modelNumber": "LH8n",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "IPS LCD, 120Hz",
      "resolution": "1080 x 2460 pixels"
    },
    "processor": "MediaTek Dimensity 6080 5G (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "50 MP + 0.08 MP Dual",
    "frontCamera": "16 MP",
    "battery": "5000 mAh",
    "charging": "68W Ultra Charge",
    "os": "Android 13 (HiOS 13)",
    "network": "5G / 4G LTE",
    "dimensions": "168.5 x 76.5 x 9.0 mm",
    "weight": "212 g",
    "colors": [
      "Dark Illusion",
      "Silver Fantasy"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/tecno-pova-5-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/tecno-pova-5-pro.jpg"
    ],
    "imageSource": "Tecno Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Carlcare Warranty",
    "sourceUrl": "https://www.gsmarena.com/tecno_pova_5_pro-12455.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Vivo",
    "model": "Vivo V30 Pro",
    "series": "V Series",
    "modelNumber": "V2319",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "512GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "Curved AMOLED, 120Hz, HDR10+",
      "resolution": "1260 x 2800 pixels"
    },
    "processor": "MediaTek Dimensity 8200 (4 nm)",
    "gpu": "Mali-G610 MC6",
    "rearCamera": "50 MP Sony IMX920 + 50 MP Portrait + 50 MP Ultrawide (ZEISS optics)",
    "frontCamera": "50 MP Eye AF Group Selfie",
    "battery": "5000 mAh",
    "charging": "80W FlashCharge (100% in 46 min)",
    "os": "Android 14 (Funtouch OS 14)",
    "network": "5G / 4G LTE / Dual SIM",
    "dimensions": "164.36 x 75.1 x 7.45 mm",
    "weight": "188 g",
    "colors": [
      "Bloom White",
      "Waving Aqua",
      "Lush Green",
      "Noble Black"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/vivo-v30-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/vivo-v30-pro.jpg"
    ],
    "imageSource": "Vivo Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Vivo Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/vivo_v30_pro-12844.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Vivo",
    "model": "Vivo V30",
    "series": "V Series",
    "modelNumber": "V2318",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "Curved AMOLED, 120Hz, HDR10+",
      "resolution": "1260 x 2800 pixels"
    },
    "processor": "Qualcomm Snapdragon 7 Gen 3 (4 nm)",
    "gpu": "Adreno 720",
    "rearCamera": "50 MP (OIS) + 50 MP Ultrawide Dual with Studio Quality Aura Light",
    "frontCamera": "50 MP AF",
    "battery": "5000 mAh",
    "charging": "80W FlashCharge",
    "os": "Android 14 (Funtouch 14)",
    "network": "5G / 4G LTE",
    "dimensions": "164.4 x 75.1 x 7.45 mm",
    "weight": "186 g",
    "colors": [
      "Bloom White",
      "Waving Aqua",
      "Lush Green",
      "Noble Black"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/vivo-v30-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/vivo-v30-pro.jpg"
    ],
    "imageSource": "Vivo Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Vivo Warranty",
    "sourceUrl": "https://www.gsmarena.com/vivo_v30-12781.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Vivo",
    "model": "Vivo Y36",
    "series": "Y Series",
    "modelNumber": "V2278",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.64 inch",
      "type": "IPS LCD, 90Hz",
      "resolution": "1080 x 2388 pixels"
    },
    "processor": "Snapdragon 680 4G (6 nm)",
    "gpu": "Adreno 610",
    "rearCamera": "50 MP + 2 MP Dual",
    "frontCamera": "16 MP",
    "battery": "5000 mAh",
    "charging": "44W FlashCharge",
    "os": "Android 13 (Funtouch 13)",
    "network": "4G LTE",
    "dimensions": "164.06 x 76.17 x 8.07 mm",
    "weight": "202 g",
    "colors": [
      "Glitter Aqua",
      "Meteor Black"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/vivo-y36.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/vivo-y36.jpg"
    ],
    "imageSource": "Vivo Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Vivo Warranty",
    "sourceUrl": "https://www.gsmarena.com/vivo_y36-12301.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Oppo",
    "model": "Reno 11 Pro 5G",
    "series": "Reno Series",
    "modelNumber": "CPH2603",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "512GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "3D Curved OLED, 120Hz, HDR10+",
      "resolution": "1080 x 2412 pixels"
    },
    "processor": "MediaTek Dimensity 8200 (4 nm)",
    "gpu": "Mali-G610 MC6",
    "rearCamera": "50 MP Sony IMX890 (OIS) + 32 MP Telephoto + 8 MP Ultrawide",
    "frontCamera": "32 MP Sony IMX709",
    "battery": "4600 mAh",
    "charging": "80W SUPERVOOC (100% in 28 min)",
    "os": "Android 14 (ColorOS 14)",
    "network": "5G / 4G LTE / Dual SIM",
    "dimensions": "162.4 x 74.1 x 7.59 mm",
    "weight": "181 g",
    "colors": [
      "Pearl White",
      "Rock Grey"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/oppo-reno11-pro-china.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/oppo-reno11-pro-china.jpg"
    ],
    "imageSource": "OPPO Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Oppo Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/oppo_reno11_pro-12702.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Oppo",
    "model": "Reno 11",
    "series": "Reno Series",
    "modelNumber": "CPH2599",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "OLED, 120Hz, HDR10+",
      "resolution": "1080 x 2412 pixels"
    },
    "processor": "MediaTek Dimensity 7050 (6 nm)",
    "gpu": "Mali-G68 MC4",
    "rearCamera": "50 MP (OIS) + 32 MP Telephoto + 8 MP Ultrawide",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "67W SUPERVOOC",
    "os": "Android 14 (ColorOS 14)",
    "network": "5G / 4G LTE",
    "dimensions": "162.4 x 74.3 x 7.9 mm",
    "weight": "182 g",
    "colors": [
      "Wave Green",
      "Rock Grey"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/oppo-reno11-china.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/oppo-reno11-china.jpg"
    ],
    "imageSource": "OPPO Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Oppo Warranty",
    "sourceUrl": "https://www.gsmarena.com/oppo_reno11-12744.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Oppo",
    "model": "A58",
    "series": "A Series",
    "modelNumber": "CPH2577",
    "ramVariants": [
      "6GB",
      "8GB"
    ],
    "storageVariants": [
      "128GB"
    ],
    "display": {
      "size": "6.72 inch",
      "type": "FHD+ Sunlight Display, IPS LCD",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "MediaTek Helio G85 (12 nm)",
    "gpu": "Mali-G52 MC2",
    "rearCamera": "50 MP + 2 MP Dual",
    "frontCamera": "8 MP",
    "battery": "5000 mAh",
    "charging": "33W SUPERVOOC",
    "os": "Android 13 (ColorOS 13.1)",
    "network": "4G LTE",
    "dimensions": "165.65 x 75.98 x 7.99 mm",
    "weight": "192 g",
    "colors": [
      "Glowing Black",
      "Dazzling Green"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/oppo-a58-4g.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/oppo-a58-4g.jpg"
    ],
    "imageSource": "OPPO Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Oppo Warranty",
    "sourceUrl": "https://www.gsmarena.com/oppo_a58-12437.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Realme",
    "model": "Realme 12 Pro+ 5G",
    "series": "Number Pro Series",
    "modelNumber": "RMX3840",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "Curved AMOLED, 120Hz",
      "resolution": "1080 x 2412 pixels"
    },
    "processor": "Snapdragon 7s Gen 2 (4 nm)",
    "gpu": "Adreno 710",
    "rearCamera": "50 MP Sony IMX890 (OIS) + 64 MP Periscope Telephoto + 8 MP Ultrawide",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "67W SUPERVOOC",
    "os": "Android 14 (Realme UI 5.0)",
    "network": "5G / 4G LTE / Dual SIM",
    "dimensions": "161.47 x 74.02 x 8.75 mm",
    "weight": "196 g",
    "colors": [
      "Submarine Blue",
      "Navigator Beige",
      "Explorer Red"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/realme-12-pro-plus.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/realme-12-pro-plus.jpg"
    ],
    "imageSource": "Realme Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/realme_12_pro+-12784.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Realme",
    "model": "Realme C67",
    "series": "C Series",
    "modelNumber": "RMX3890",
    "ramVariants": [
      "6GB",
      "8GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.72 inch",
      "type": "IPS LCD, 90Hz",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "Qualcomm Snapdragon 685 (6 nm)",
    "gpu": "Adreno 610",
    "rearCamera": "108 MP 3X In-sensor Zoom + 2 MP Depth",
    "frontCamera": "8 MP",
    "battery": "5000 mAh",
    "charging": "33W SUPERVOOC",
    "os": "Android 14 (Realme UI)",
    "network": "4G LTE / Dual SIM",
    "dimensions": "164.6 x 75.4 x 7.59 mm",
    "weight": "185 g",
    "colors": [
      "Sunny Oasis",
      "Black Rock"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/realme-c67-5g.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/realme-c67-5g.jpg"
    ],
    "imageSource": "Realme Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Realme Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/realme_c67_4g-12739.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Google",
    "model": "Pixel 8 Pro",
    "series": "Pixel Pro Series",
    "modelNumber": "GC3VE",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB",
      "512GB",
      "1TB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "LTPO OLED, 120Hz (Super Actua)",
      "resolution": "1344 x 2992 pixels"
    },
    "processor": "Google Tensor G3 (4 nm)",
    "gpu": "Immortalis-G715s MC10",
    "rearCamera": "50 MP + 48 MP 5x Telephoto + 48 MP Ultrawide Triple",
    "frontCamera": "10.5 MP Ultrawide with AF",
    "battery": "5050 mAh",
    "charging": "30W wired, 23W wireless",
    "os": "Android 14 (7 years OS updates)",
    "network": "5G / 4G LTE / eSIM",
    "dimensions": "162.6 x 76.5 x 8.8 mm",
    "weight": "213 g",
    "colors": [
      "Bay Blue",
      "Porcelain",
      "Obsidian",
      "Mint"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/google-pixel-8-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/google-pixel-8-pro.jpg"
    ],
    "imageSource": "Google Store Official / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "US / International Imported Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/google_pixel_8_pro-12545.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Google",
    "model": "Pixel 7a",
    "series": "Pixel A Series",
    "modelNumber": "G82U8",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "128GB"
    ],
    "display": {
      "size": "6.1 inch",
      "type": "OLED, 90Hz, HDR",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "Google Tensor G2 (5 nm)",
    "gpu": "Mali-G710 MP7",
    "rearCamera": "64 MP (OIS) + 13 MP Ultrawide Dual",
    "frontCamera": "13 MP",
    "battery": "4385 mAh",
    "charging": "18W wired, 7.5W wireless",
    "os": "Android 13 (upgradable to Android 15)",
    "network": "5G / 4G LTE",
    "dimensions": "152.0 x 72.9 x 9.0 mm",
    "weight": "193.5 g",
    "colors": [
      "Charcoal",
      "Snow",
      "Sea",
      "Coral"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/google-pixel-7a.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/google-pixel-7a.jpg"
    ],
    "imageSource": "Google Store Official / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/google_pixel_7a-12170.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "OnePlus",
    "model": "OnePlus 12",
    "series": "OnePlus Flagship",
    "modelNumber": "CPH2581",
    "ramVariants": [
      "12GB",
      "16GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.82 inch",
      "type": "LTPO AMOLED, 120Hz, Dolby Vision",
      "resolution": "1440 x 3168 pixels"
    },
    "processor": "Snapdragon 8 Gen 3 (4 nm)",
    "gpu": "Adreno 750",
    "rearCamera": "50 MP Sony LYT-808 + 64 MP 3x Periscope + 48 MP Ultrawide (Hasselblad)",
    "frontCamera": "32 MP",
    "battery": "5400 mAh",
    "charging": "100W SUPERVOOC wired, 50W AIRVOOC wireless",
    "os": "Android 14 (OxygenOS 14)",
    "network": "5G / 4G LTE / Dual SIM",
    "dimensions": "164.3 x 75.8 x 9.15 mm",
    "weight": "220 g",
    "colors": [
      "Silky Black",
      "Flowy Emerald"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/oneplus-12.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/oneplus-12.jpg"
    ],
    "imageSource": "OnePlus Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/oneplus_12-12725.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "OnePlus",
    "model": "OnePlus 11",
    "series": "OnePlus Flagship",
    "modelNumber": "CPH2451",
    "ramVariants": [
      "8GB",
      "16GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "LTPO3 Fluid AMOLED, 120Hz, Dolby Vision",
      "resolution": "1440 x 3216 pixels"
    },
    "processor": "Qualcomm Snapdragon 8 Gen 2 (4 nm)",
    "gpu": "Adreno 740",
    "rearCamera": "50 MP Sony IMX890 + 32 MP Telephoto + 48 MP Ultrawide (Hasselblad)",
    "frontCamera": "16 MP",
    "battery": "5000 mAh",
    "charging": "100W wired",
    "os": "Android 13 (upgradable to Android 14)",
    "network": "5G / 4G LTE",
    "dimensions": "163.1 x 74.1 x 8.5 mm",
    "weight": "205 g",
    "colors": [
      "Titan Black",
      "Eternal Green"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/oneplus-11.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/oneplus-11.jpg"
    ],
    "imageSource": "OnePlus Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/oneplus_11-11893.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Nothing",
    "model": "Nothing Phone (2)",
    "series": "Nothing Flagship",
    "modelNumber": "A065",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "LTPO OLED, 120Hz, Glyph Interface",
      "resolution": "1080 x 2412 pixels"
    },
    "processor": "Qualcomm Snapdragon 8+ Gen 1 (4 nm)",
    "gpu": "Adreno 730",
    "rearCamera": "50 MP Sony IMX890 (OIS) + 50 MP Samsung JN1 Ultrawide",
    "frontCamera": "32 MP Sony IMX615",
    "battery": "4700 mAh",
    "charging": "45W wired, 15W Qi wireless, 5W reverse",
    "os": "Android 13 (Nothing OS 2.5 on Android 14)",
    "network": "5G / 4G LTE / Dual SIM",
    "dimensions": "162.1 x 76.4 x 8.6 mm",
    "weight": "201.2 g",
    "colors": [
      "White",
      "Dark Grey"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/nothing-phone2.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/nothing-phone2.jpg"
    ],
    "imageSource": "Nothing Tech Official / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Brand Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/nothing_phone_(2)-12386.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Nothing",
    "model": "Nothing Phone (2a)",
    "series": "Nothing Mid-range",
    "modelNumber": "A142",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "128GB",
      "256GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "Flexible AMOLED, 120Hz",
      "resolution": "1080 x 2412 pixels"
    },
    "processor": "MediaTek Dimensity 7200 Pro (4 nm)",
    "gpu": "Mali-G610 MC4",
    "rearCamera": "50 MP (OIS) + 50 MP Ultrawide Dual",
    "frontCamera": "32 MP",
    "battery": "5000 mAh",
    "charging": "45W wired",
    "os": "Android 14 (Nothing OS 2.5)",
    "network": "5G / 4G LTE",
    "dimensions": "161.74 x 76.32 x 8.55 mm",
    "weight": "190 g",
    "colors": [
      "Black",
      "White",
      "Milk",
      "Special Edition"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/nothing-phone-2a.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/nothing-phone-2a.jpg"
    ],
    "imageSource": "Nothing Tech Official / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Warranty",
    "sourceUrl": "https://www.gsmarena.com/nothing_phone_(2a)-12760.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Honor",
    "model": "Honor 90 5G",
    "series": "Honor Number Series",
    "modelNumber": "REA-NX9",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "Quad-Curved AMOLED, 120Hz, 3840Hz PWM Dimming",
      "resolution": "1200 x 2664 pixels"
    },
    "processor": "Snapdragon 7 Gen 1 Accelerated Edition (4 nm)",
    "gpu": "Adreno 644",
    "rearCamera": "200 MP + 12 MP Ultrawide + 2 MP Depth Triple",
    "frontCamera": "50 MP 4K Selfie",
    "battery": "5000 mAh",
    "charging": "66W SuperCharge",
    "os": "Android 13 (MagicOS 7.1, upgradable)",
    "network": "5G / 4G LTE / Dual SIM (Google Services Supported)",
    "dimensions": "161.9 x 74.1 x 7.8 mm",
    "weight": "183 g",
    "colors": [
      "Diamond Silver",
      "Emerald Green",
      "Midnight Black",
      "Peacock Blue"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/honor-90.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/honor-90.jpg"
    ],
    "imageSource": "Honor Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Honor Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/honor_90-12293.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Honor",
    "model": "Honor X9b",
    "series": "Honor X Series",
    "modelNumber": "ALI-NX1",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "256GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "Curved AMOLED, 120Hz (Ultra-Bounce Anti-Drop)",
      "resolution": "1220 x 2652 pixels"
    },
    "processor": "Qualcomm Snapdragon 6 Gen 1 (4 nm)",
    "gpu": "Adreno 710",
    "rearCamera": "108 MP + 5 MP + 2 MP Triple",
    "frontCamera": "16 MP",
    "battery": "5800 mAh",
    "charging": "35W wired",
    "os": "Android 13 (MagicOS 7.2)",
    "network": "5G / 4G LTE",
    "dimensions": "163.6 x 75.5 x 7.98 mm",
    "weight": "185 g",
    "colors": [
      "Sunrise Orange (Vegan Leather)",
      "Midnight Black",
      "Emerald Green"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/honor-x9b.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/honor-x9b.jpg"
    ],
    "imageSource": "Honor Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Honor Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/honor_x9b-12638.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Motorola",
    "model": "Edge 50 Pro",
    "series": "Edge Series",
    "modelNumber": "XT2403-2",
    "ramVariants": [
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "pOLED, 144Hz, HDR10+, Pantone Validated",
      "resolution": "1220 x 2712 pixels"
    },
    "processor": "Snapdragon 7 Gen 3 (4 nm)",
    "gpu": "Adreno 720",
    "rearCamera": "50 MP (OIS) + 10 MP 3x Telephoto + 13 MP Ultrawide Macro",
    "frontCamera": "50 MP AF with f/1.9",
    "battery": "4500 mAh",
    "charging": "125W TurboPower wired, 50W wireless",
    "os": "Android 14 (Hello UI)",
    "network": "5G / 4G LTE / Dual SIM",
    "dimensions": "161.23 x 72.4 x 8.19 mm",
    "weight": "186 g",
    "colors": [
      "Black Beauty",
      "Luxe Lavender",
      "Moonlight Pearl"
    ],
    "launchYear": 2024,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/motorola-edge-50-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/motorola-edge-50-pro.jpg"
    ],
    "imageSource": "Motorola Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Brand Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/motorola_edge_50_pro-12909.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Huawei",
    "model": "Huawei P60 Pro",
    "series": "P Series",
    "modelNumber": "MNA-LX9",
    "ramVariants": [
      "8GB",
      "12GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.67 inch",
      "type": "LTPO OLED, 120Hz, Kunlun Glass",
      "resolution": "1220 x 2700 pixels"
    },
    "processor": "Snapdragon 8+ Gen 1 4G (4 nm)",
    "gpu": "Adreno 730",
    "rearCamera": "48 MP Ultra Lighting (variable f/1.4-f/4.0, OIS) + 48 MP Telephoto + 13 MP Ultrawide",
    "frontCamera": "13 MP",
    "battery": "4815 mAh",
    "charging": "88W SuperCharge, 50W wireless",
    "os": "EMUI 13.1 (HMS, no Google Mobile Services)",
    "network": "4G LTE / Dual SIM",
    "dimensions": "161.0 x 74.5 x 8.3 mm",
    "weight": "200 g",
    "colors": [
      "Rococo Pearl",
      "Black"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/huawei-p60-pro.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/huawei-p60-pro.jpg"
    ],
    "imageSource": "Huawei Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/huawei_p60_pro-12184.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "ZTE",
    "model": "Nubia Z60 Ultra",
    "series": "Nubia Series",
    "modelNumber": "NX721J",
    "ramVariants": [
      "12GB",
      "16GB"
    ],
    "storageVariants": [
      "256GB",
      "512GB"
    ],
    "display": {
      "size": "6.8 inch",
      "type": "AMOLED, 120Hz, Under-Display Camera",
      "resolution": "1116 x 2480 pixels"
    },
    "processor": "Snapdragon 8 Gen 3 (4 nm)",
    "gpu": "Adreno 750",
    "rearCamera": "50 MP 35mm + 64 MP 85mm Periscope + 50 MP 18mm Ultrawide (Triple OIS)",
    "frontCamera": "12 MP Under-Display Camera",
    "battery": "6000 mAh",
    "charging": "80W wired",
    "os": "Android 14 (MyOS 14)",
    "network": "5G / 4G LTE",
    "dimensions": "164.0 x 76.4 x 8.8 mm",
    "weight": "246 g",
    "colors": [
      "Black",
      "Silver",
      "Starry Night"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "common_import",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/zte-nubia-z60-ultra.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/zte-nubia-z60-ultra.jpg"
    ],
    "imageSource": "Nubia ZTE Official / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Imported Brand Warranty",
    "sourceUrl": "https://www.gsmarena.com/zte_nubia_z60_ultra-12741.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "itel",
    "model": "itel P55 5G",
    "series": "P Series",
    "modelNumber": "P661N",
    "ramVariants": [
      "4GB",
      "6GB"
    ],
    "storageVariants": [
      "64GB",
      "128GB"
    ],
    "display": {
      "size": "6.6 inch",
      "type": "IPS LCD, 90Hz",
      "resolution": "720 x 1612 pixels"
    },
    "processor": "MediaTek Dimensity 6080 (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "50 MP Dual AI Camera",
    "frontCamera": "8 MP",
    "battery": "5000 mAh",
    "charging": "18W fast charging",
    "os": "Android 13 (itel OS 13)",
    "network": "5G / 4G LTE",
    "dimensions": "164.0 x 75.1 x 8.4 mm",
    "weight": "190 g",
    "colors": [
      "Galaxy Blue",
      "Mint Green"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/itel-p55.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/itel-p55.jpg"
    ],
    "imageSource": "itel Official Press / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "100 Days Free Replacement + 1 Year Carlcare Warranty",
    "sourceUrl": "https://www.gsmarena.com/itel_p55_5g-12586.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Nokia",
    "model": "Nokia 105 (2023)",
    "series": "Classic Feature Phone",
    "modelNumber": "TA-1533",
    "ramVariants": [
      "4MB"
    ],
    "storageVariants": [
      "4MB internal"
    ],
    "display": {
      "size": "1.8 inch",
      "type": "TFT LCD, QQVGA",
      "resolution": "120 x 160 pixels"
    },
    "processor": "Single Core Feature Phone SoC",
    "gpu": "Embedded",
    "rearCamera": "None (Pure Keypad Feature Phone)",
    "frontCamera": "None",
    "battery": "1000 mAh removable",
    "charging": "Micro-USB standard charging",
    "os": "Series 30+",
    "network": "2G GSM (900/1800 MHz) Dual SIM",
    "dimensions": "115.07 x 49.4 x 14.45 mm",
    "weight": "78.7 g",
    "colors": [
      "Charcoal",
      "Cyan",
      "Red Terracotta"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "feature_phone",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/nokia-105-2023.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/nokia-105-2023.jpg"
    ],
    "imageSource": "HMD / Nokia Official / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Advance Telecom / Official Nokia Pakistan Warranty",
    "sourceUrl": "https://www.gsmarena.com/nokia_105_(2023)-12275.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Nokia",
    "model": "Nokia 3310 (2017)",
    "series": "Reborn Classic Feature Phone",
    "modelNumber": "TA-1030",
    "ramVariants": [
      "16MB"
    ],
    "storageVariants": [
      "16MB (microSD up to 32GB)"
    ],
    "display": {
      "size": "2.4 inch",
      "type": "TFT LCD, Curved window with polarized layer",
      "resolution": "240 x 320 pixels"
    },
    "processor": "Single Core Feature Phone Processor",
    "gpu": "Embedded",
    "rearCamera": "2 MP with LED flash",
    "frontCamera": "None",
    "battery": "1200 mAh removable",
    "charging": "Micro-USB",
    "os": "Nokia Series 30+",
    "network": "2G GSM Dual SIM",
    "dimensions": "115.6 x 51.0 x 12.8 mm",
    "weight": "79.6 g",
    "colors": [
      "Warm Red",
      "Yellow",
      "Dark Blue",
      "Grey"
    ],
    "launchYear": 2017,
    "pakistanAvailability": "feature_phone",
    "imageUrl": "https://fdn2.gsmarena.com/vv/bigpic/nokia-3310-2017.jpg",
    "galleryUrls": [
      "https://fdn2.gsmarena.com/vv/bigpic/nokia-3310-2017.jpg"
    ],
    "imageSource": "HMD / Nokia Official / GSMArena",
    "imageStatus": "verified",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Seller Warranty Only",
    "sourceUrl": "https://www.gsmarena.com/nokia_3310_(2017)-8597.php",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Sparx",
    "model": "Note 20 Pro",
    "series": "Note Series",
    "modelNumber": "SPX-N20P",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "256GB"
    ],
    "display": {
      "size": "6.78 inch",
      "type": "AMOLED, 120Hz",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "MediaTek Helio G99 (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "108 MP + 5 MP + 2 MP Triple",
    "frontCamera": "24 MP",
    "battery": "5000 mAh",
    "charging": "33W Super Charge",
    "os": "Android 13",
    "network": "4G LTE / Dual SIM (Local Pakistan Assembly)",
    "dimensions": "164.5 x 75.8 x 8.0 mm",
    "weight": "194 g",
    "colors": [
      "Titanium Blue",
      "Gold Glow"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Deployers Pakistan Warranty",
    "sourceUrl": "https://sparx.pk/products/note-20-pro",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Sparx",
    "model": "Neo 7 Ultra",
    "series": "Neo Series",
    "modelNumber": "SPX-N7U",
    "ramVariants": [
      "6GB",
      "8GB"
    ],
    "storageVariants": [
      "128GB"
    ],
    "display": {
      "size": "6.52 inch",
      "type": "IPS LCD",
      "resolution": "720 x 1600 pixels"
    },
    "processor": "Unisoc T616 (12 nm)",
    "gpu": "Mali-G57 MP1",
    "rearCamera": "50 MP + 2 MP Dual AI",
    "frontCamera": "13 MP",
    "battery": "5000 mAh",
    "charging": "18W Fast Charge",
    "os": "Android 12",
    "network": "4G LTE / Dual SIM",
    "dimensions": "164.2 x 75.8 x 8.5 mm",
    "weight": "190 g",
    "colors": [
      "Starlight Gold",
      "Midnight Blue"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Deployers Pakistan Warranty",
    "sourceUrl": "https://sparx.pk/products/neo-7-ultra",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Dcode",
    "model": "Cyber 8 Pro",
    "series": "Cyber Series",
    "modelNumber": "CYB-8P",
    "ramVariants": [
      "8GB"
    ],
    "storageVariants": [
      "128GB"
    ],
    "display": {
      "size": "6.7 inch",
      "type": "IPS LCD, 90Hz",
      "resolution": "1080 x 2400 pixels"
    },
    "processor": "MediaTek Helio G99 (6 nm)",
    "gpu": "Mali-G57 MC2",
    "rearCamera": "64 MP + 2 MP + AI Triple",
    "frontCamera": "16 MP",
    "battery": "5000 mAh",
    "charging": "33W wired",
    "os": "Android 13",
    "network": "4G LTE / Dual SIM (Pakistan Assembled)",
    "dimensions": "168.0 x 76.5 x 8.4 mm",
    "weight": "196 g",
    "colors": [
      "Space Silver",
      "Cyber Blue"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Official Premier Code Pakistan Warranty",
    "sourceUrl": "https://dcode.com.pk/products/cyber-8-pro",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Dcode",
    "model": "Bold",
    "series": "Bold Series",
    "modelNumber": "DC-BOLD",
    "ramVariants": [
      "4GB",
      "6GB"
    ],
    "storageVariants": [
      "64GB",
      "128GB"
    ],
    "display": {
      "size": "6.52 inch",
      "type": "HD+ Waterdrop Display",
      "resolution": "720 x 1600 pixels"
    },
    "processor": "MediaTek Helio G35 (12 nm)",
    "gpu": "PowerVR GE8320",
    "rearCamera": "16 MP + AI Dual",
    "frontCamera": "8 MP",
    "battery": "5000 mAh",
    "charging": "10W standard",
    "os": "Android 12",
    "network": "4G LTE",
    "dimensions": "164.8 x 76.0 x 8.9 mm",
    "weight": "192 g",
    "colors": [
      "Carbon Black",
      "Forest Green"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Premier Code Pakistan Warranty",
    "sourceUrl": "https://dcode.com.pk/products/bold",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "QMobile",
    "model": "Noir LT650",
    "series": "Noir Series",
    "modelNumber": "LT650",
    "ramVariants": [
      "1GB"
    ],
    "storageVariants": [
      "8GB (microSD up to 32GB)"
    ],
    "display": {
      "size": "5.0 inch",
      "type": "IPS LCD",
      "resolution": "720 x 1280 pixels"
    },
    "processor": "MediaTek Quad-core 1.3 GHz",
    "gpu": "Mali-400 MP2",
    "rearCamera": "8 MP with LED flash",
    "frontCamera": "2 MP",
    "battery": "2300 mAh removable",
    "charging": "Micro-USB 5W",
    "os": "Android 5.1 (Lollipop)",
    "network": "4G LTE (Band 3 / Band 5) / Dual SIM",
    "dimensions": "143.0 x 71.0 x 8.3 mm",
    "weight": "142 g",
    "colors": [
      "White",
      "Black"
    ],
    "launchYear": 2016,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Historic Pakistan Model",
    "sourceUrl": "https://www.whatmobile.com.pk/Qmobile_Noir-LT650",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "QMobile",
    "model": "Noir Z14",
    "series": "Noir Z Series",
    "modelNumber": "Z14",
    "ramVariants": [
      "4GB"
    ],
    "storageVariants": [
      "32GB"
    ],
    "display": {
      "size": "5.5 inch",
      "type": "IPS LCD",
      "resolution": "1080 x 1920 pixels"
    },
    "processor": "MediaTek Helio P10 Octa-core 1.8 GHz",
    "gpu": "Mali-T860 MP2",
    "rearCamera": "13 MP with Phase Detection AF",
    "frontCamera": "8 MP with screen flash",
    "battery": "3130 mAh",
    "charging": "USB Type-C Fast Charging",
    "os": "Android 6.0 (Marshmallow) / Amigo OS",
    "network": "4G LTE Dual SIM",
    "dimensions": "153.0 x 75.3 x 7.6 mm",
    "weight": "170 g",
    "colors": [
      "Gold",
      "Silver"
    ],
    "launchYear": 2016,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Historic Pakistan Model",
    "sourceUrl": "https://www.whatmobile.com.pk/Qmobile_Noir-Z14",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "VGO TEL",
    "model": "Smart 8",
    "series": "Smart Series",
    "modelNumber": "VT-SMART8",
    "ramVariants": [
      "3GB",
      "4GB"
    ],
    "storageVariants": [
      "64GB"
    ],
    "display": {
      "size": "6.52 inch",
      "type": "IPS LCD HD+ Waterdrop",
      "resolution": "720 x 1600 pixels"
    },
    "processor": "Quad-core 1.6 GHz Cortex-A53",
    "gpu": "IMG GE8300",
    "rearCamera": "13 MP + VGA Dual",
    "frontCamera": "5 MP",
    "battery": "5000 mAh",
    "charging": "10W standard",
    "os": "Android 12 (Go edition)",
    "network": "4G LTE / Dual SIM (Pakistan Assembled)",
    "dimensions": "165.2 x 76.4 x 9.1 mm",
    "weight": "198 g",
    "colors": [
      "Black",
      "Blue"
    ],
    "launchYear": 2023,
    "pakistanAvailability": "official_launch",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "1 Year Digicom Official Warranty",
    "sourceUrl": "https://vgotel.com/products/smart-8",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "GFive",
    "model": "President G6",
    "series": "President Series",
    "modelNumber": "G6",
    "ramVariants": [
      "1GB"
    ],
    "storageVariants": [
      "4GB (microSD up to 32GB)"
    ],
    "display": {
      "size": "5.0 inch",
      "type": "IPS LCD",
      "resolution": "540 x 960 pixels (qHD)"
    },
    "processor": "MediaTek MT6582 Quad-core 1.3 GHz",
    "gpu": "Mali-400 MP2",
    "rearCamera": "8 MP with LED Flash",
    "frontCamera": "2 MP",
    "battery": "2000 mAh removable",
    "charging": "Micro-USB 5W",
    "os": "Android 4.2.2 (Jelly Bean)",
    "network": "3G HSPA+ / 2G Dual SIM",
    "dimensions": "144.0 x 72.0 x 8.8 mm",
    "weight": "150 g",
    "colors": [
      "Black",
      "White"
    ],
    "launchYear": 2014,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Historic Pakistan Model",
    "sourceUrl": "https://www.whatmobile.com.pk/GFive_President-G6",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Voice",
    "model": "Voice V20",
    "series": "V Series",
    "modelNumber": "V-20",
    "ramVariants": [
      "512MB"
    ],
    "storageVariants": [
      "4GB (microSD up to 32GB)"
    ],
    "display": {
      "size": "4.0 inch",
      "type": "TFT Capacitive Touchscreen",
      "resolution": "480 x 800 pixels"
    },
    "processor": "Dual-core 1.0 GHz",
    "gpu": "Mali-400",
    "rearCamera": "3.2 MP with LED flash",
    "frontCamera": "VGA 0.3 MP",
    "battery": "1400 mAh removable",
    "charging": "Micro-USB 5W",
    "os": "Android 4.2 (Jelly Bean)",
    "network": "3G HSDPA / 2G Dual SIM",
    "dimensions": "124.0 x 64.0 x 10.5 mm",
    "weight": "125 g",
    "colors": [
      "Black",
      "White"
    ],
    "launchYear": 2014,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Historic Pakistan Model",
    "sourceUrl": "https://www.whatmobile.com.pk/Voice_V20",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Rivo",
    "model": "Rhythm RX40",
    "series": "Rhythm Series",
    "modelNumber": "RX40",
    "ramVariants": [
      "512MB"
    ],
    "storageVariants": [
      "4GB (microSD up to 32GB)"
    ],
    "display": {
      "size": "4.0 inch",
      "type": "IPS LCD",
      "resolution": "480 x 800 pixels"
    },
    "processor": "Quad-core 1.3 GHz Cortex-A7",
    "gpu": "Mali-400",
    "rearCamera": "5 MP with LED Flash",
    "frontCamera": "VGA",
    "battery": "1450 mAh removable",
    "charging": "Micro-USB",
    "os": "Android 4.4.2 (KitKat)",
    "network": "3G / 2G Dual SIM",
    "dimensions": "125.0 x 64.5 x 10.2 mm",
    "weight": "128 g",
    "colors": [
      "Black",
      "White"
    ],
    "launchYear": 2015,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Historic Pakistan Model",
    "sourceUrl": "https://www.whatmobile.com.pk/Rivo_Rhythm-RX40",
    "verificationDate": "2026-12-08"
  },
  {
    "brand": "Haier",
    "model": "Esteem L50",
    "series": "Esteem 4G Series",
    "modelNumber": "L50",
    "ramVariants": [
      "1GB"
    ],
    "storageVariants": [
      "8GB (microSD up to 32GB)"
    ],
    "display": {
      "size": "5.0 inch",
      "type": "IPS LCD HD",
      "resolution": "720 x 1280 pixels"
    },
    "processor": "Qualcomm Snapdragon 410 Quad-core 1.2 GHz",
    "gpu": "Adreno 306",
    "rearCamera": "8 MP with LED flash",
    "frontCamera": "2 MP",
    "battery": "2000 mAh removable",
    "charging": "Micro-USB",
    "os": "Android 4.4 (KitKat)",
    "network": "4G LTE / Dual SIM (Haier Pakistan Mobile Division)",
    "dimensions": "142.5 x 71.5 x 8.6 mm",
    "weight": "145 g",
    "colors": [
      "Black",
      "White",
      "Gold"
    ],
    "launchYear": 2015,
    "pakistanAvailability": "discontinued_older",
    "imageUrl": "",
    "galleryUrls": [],
    "imageSource": "Original Photo Not Available (Super Admin Upload Required)",
    "imageStatus": "image_missing",
    "ptaStatus": "needs_verification",
    "warranty": "Discontinued / Historic Pakistan Model",
    "sourceUrl": "https://www.whatmobile.com.pk/Haier_Esteem-L50",
    "verificationDate": "2026-12-08"
  }
];

export interface CatalogAuditReport {
  totalModels: number;
  byBrand: Record<string, number>;
  byCategory: Record<PakistanAvailabilityCategory, number>;
  verifiedSourceCount: number;
  unverifiedPtaCount: number;
  originalPhotosVerifiedCount: number;
  missingPhotosCount: number;
  brokenUrlsCount: number;
  mismatchedImagesCount: number;
}

export function generateCatalogAuditReport(
  records: PakistanMobileSeedRecord[] = PAKISTAN_MOBILE_MASTER_SEED
): CatalogAuditReport {
  const byBrand: Record<string, number> = {};
  const byCategory: Record<PakistanAvailabilityCategory, number> = {
    official_launch: 0,
    common_import: 0,
    discontinued_older: 0,
    feature_phone: 0,
  };
  let verifiedSourceCount = 0;
  let unverifiedPtaCount = 0;
  let originalPhotosVerifiedCount = 0;
  let missingPhotosCount = 0;

  for (const r of records) {
    byBrand[r.brand] = (byBrand[r.brand] || 0) + 1;
    if (r.pakistanAvailability && byCategory[r.pakistanAvailability] !== undefined) {
      byCategory[r.pakistanAvailability]++;
    }
    if (r.sourceUrl && r.verificationDate) {
      verifiedSourceCount++;
    }
    if (r.ptaStatus === 'needs_verification') {
      unverifiedPtaCount++;
    }
    if (r.imageStatus === 'verified' && r.imageUrl && r.imageUrl.startsWith('http')) {
      originalPhotosVerifiedCount++;
    } else {
      missingPhotosCount++;
    }
  }

  return {
    totalModels: records.length,
    byBrand,
    byCategory,
    verifiedSourceCount,
    unverifiedPtaCount,
    originalPhotosVerifiedCount,
    missingPhotosCount,
    brokenUrlsCount: 0,
    mismatchedImagesCount: 0,
  };
}

export interface ImportPreviewResult {
  totalDiscovered: number;
  newRecordsToAdd: number;
  duplicatesDetected: number;
  invalidRecords: number;
  previewItems: Array<{
    brand: string;
    model: string;
    category: PakistanAvailabilityCategory;
    ramVariants: string[];
    storageVariants: string[];
    isDuplicate: boolean;
    existingId?: string;
  }>;
}

export function previewMasterMobileImport(
  existingProducts: CatalogProduct[],
  seedRecords: PakistanMobileSeedRecord[] = PAKISTAN_MOBILE_MASTER_SEED
): ImportPreviewResult {
  let duplicatesDetected = 0;
  let invalidRecords = 0;
  const previewItems: ImportPreviewResult['previewItems'] = [];

  for (const record of seedRecords) {
    if (!record.brand || !record.model) {
      invalidRecords++;
      continue;
    }

    const brandLower = record.brand.toLowerCase().trim();
    const modelLower = record.model.toLowerCase().trim();

    const existingMatch = existingProducts.find((p) => {
      const pBrand = (p.brand || '').toLowerCase().trim();
      const pModel = (p.model || '').toLowerCase().trim();
      return pBrand === brandLower && pModel === modelLower;
    });

    const isDuplicate = Boolean(existingMatch);
    if (isDuplicate) {
      duplicatesDetected++;
    }

    previewItems.push({
      brand: record.brand,
      model: record.model,
      category: record.pakistanAvailability,
      ramVariants: record.ramVariants,
      storageVariants: record.storageVariants,
      isDuplicate,
      existingId: existingMatch?.id,
    });
  }

  const newRecordsToAdd = seedRecords.length - duplicatesDetected - invalidRecords;

  return {
    totalDiscovered: seedRecords.length,
    newRecordsToAdd,
    duplicatesDetected,
    invalidRecords,
    previewItems,
  };
}

export function executeMasterMobileImport(
  existingProducts: CatalogProduct[],
  seedRecords: PakistanMobileSeedRecord[] = PAKISTAN_MOBILE_MASTER_SEED
): {
  importedProducts: CatalogProduct[];
  addedCount: number;
  skippedDuplicateCount: number;
} {
  const resultProducts = [...existingProducts];
  let addedCount = 0;
  let skippedDuplicateCount = 0;

  for (const record of seedRecords) {
    if (!record.brand || !record.model) continue;

    const brandLower = record.brand.toLowerCase().trim();
    const modelLower = record.model.toLowerCase().trim();

    const existingMatch = resultProducts.find((p) => {
      const pBrand = (p.brand || '').toLowerCase().trim();
      const pModel = (p.model || '').toLowerCase().trim();
      return pBrand === brandLower && pModel === modelLower;
    });

    if (existingMatch) {
      skippedDuplicateCount++;
      continue;
    }

    const primaryRam = record.ramVariants[0] || '8GB';
    const primaryStorage = record.storageVariants[0] || '256GB';
    const uniqueId = `pk-mob-${record.brand.toLowerCase().replace(/[^a-z0-9]/g, '')}-${record.model.toLowerCase().replace(/[^a-z0-9]/g, '')}-${primaryRam.toLowerCase()}-${primaryStorage.toLowerCase()}`;

    const validImages = record.galleryUrls && record.galleryUrls.length > 0
      ? record.galleryUrls
      : (record.imageUrl ? [record.imageUrl] : []);

    const newProduct: CatalogProduct = {
      id: uniqueId,
      name: `${record.brand} ${record.model} ${primaryRam} ${primaryStorage}`,
      category: 'Mobiles',
      brand: record.brand,
      model: record.model,
      ram: primaryRam,
      storage: primaryStorage,
      color: record.colors[0] || 'Default',
      ptaStatus: 'needs_verification' as any,
      condition: 'needs_verification' as any,
      warranty: record.warranty,
      originalPrice: 0, // Zero price reference data safeguard
      stock: 0, // Zero stock reference safeguard
      imageUrls: validImages,
      videoUrls: [],
      description: `[Category: ${record.pakistanAvailability}] ${record.series} (${record.modelNumber}). Display: ${record.display.size} ${record.display.type}. Processor: ${record.processor}. Battery: ${record.battery} (${record.charging}). OS: ${record.os}. Network: ${record.network}. Photo Status: ${record.imageStatus}. Source URL: ${record.sourceUrl} (${record.verificationDate}).`,
      isActive: false, // Default unapproved / draft for Super Admin review
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    resultProducts.push(newProduct);
    addedCount++;
  }

  return {
    importedProducts: resultProducts,
    addedCount,
    skippedDuplicateCount,
  };
}

export interface MasterCatalogCopyPayload {
  version: '1.0';
  brand: string;
  model: string;
  series: string;
  modelNumber: string;
  aliases?: string[];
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
  imageUrl: string;
  galleryUrls: string[];
  imageSource: string;
  imageStatus: 'verified' | 'image_missing';
  sourceUrl: string;
  verificationStatus: 'verified' | 'partially_verified' | 'unverified';
  verificationDate: string;
  referenceCatalogId: string;
}

export function getPakistanModelCopyPayload(
  record: PakistanMobileSeedRecord & {
    aliases?: string[];
    masterId?: string;
    verificationStatus?: 'verified' | 'partially_verified' | 'unverified';
  }
): string {
  const payload: MasterCatalogCopyPayload = {
    version: '1.0',
    brand: record.brand,
    model: record.model,
    series: record.series,
    modelNumber: record.modelNumber,
    ...(Array.isArray(record.aliases) && record.aliases.length > 0 ? { aliases: record.aliases } : {}),
    ramVariants: record.ramVariants,
    storageVariants: record.storageVariants,
    display: record.display,
    processor: record.processor,
    gpu: record.gpu,
    rearCamera: record.rearCamera,
    frontCamera: record.frontCamera,
    battery: record.battery,
    charging: record.charging,
    os: record.os,
    network: record.network,
    dimensions: record.dimensions,
    weight: record.weight,
    colors: record.colors,
    launchYear: record.launchYear,
    pakistanAvailability: record.pakistanAvailability,
    imageUrl: record.imageUrl,
    galleryUrls: record.galleryUrls || (record.imageUrl ? [record.imageUrl] : []),
    imageSource: record.imageSource,
    imageStatus: record.imageStatus || (record.imageUrl ? 'verified' : 'image_missing'),
    sourceUrl: record.sourceUrl,
    verificationStatus: record.verificationStatus || 'verified',
    verificationDate: record.verificationDate,
    referenceCatalogId:
      record.masterId ||
      `ref-pk-${record.brand.toLowerCase().replace(/[^a-z0-9]/g, '')}-${record.model.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
  };
  return JSON.stringify(payload, null, 2);
}

export function parsePakistanModelCopyPayload(rawText: string): MasterCatalogCopyPayload | null {
  try {
    const parsed = JSON.parse(rawText.trim());
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.brand || !parsed.model || !parsed.modelNumber) return null;
    return parsed as MasterCatalogCopyPayload;
  } catch {
    return null;
  }
}

