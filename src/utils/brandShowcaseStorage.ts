import { BrandShowcaseEntry, ShowcaseMediaItem } from '../types/brandShowcase';

const LOCAL_STORAGE_KEY = 'king_shop_brand_showcase_entries_v1';

let inMemoryEntries: BrandShowcaseEntry[] | null = null;

export function getStoredShowcaseEntries(): BrandShowcaseEntry[] {
  if (typeof window === 'undefined') {
    return inMemoryEntries || getDefaultShowcaseEntries();
  }
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const defaults = inMemoryEntries || getDefaultShowcaseEntries();
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch (err) {
    console.error('Failed to load brand showcase entries:', err);
  }
  return inMemoryEntries || getDefaultShowcaseEntries();
}

export const BRAND_SHOWCASE_UPDATED_EVENT = 'king_shop_showcases_updated';

export function saveStoredShowcaseEntries(entries: BrandShowcaseEntry[]): void {
  const sanitized = entries.map((entry) => ({
    ...entry,
    thumbnailUrl:
      typeof entry.thumbnailUrl === 'string' && !entry.thumbnailUrl.trim().toLowerCase().startsWith('blob:')
        ? entry.thumbnailUrl
        : '',
    mediaItems: Array.isArray(entry.mediaItems)
      ? entry.mediaItems
          .filter((item) => typeof item.url === 'string' && !item.url.trim().toLowerCase().startsWith('blob:'))
          .map((item, idx) => ({ ...item, order: idx + 1 }))
      : [],
  }));
  inMemoryEntries = sanitized;
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(sanitized));
    window.dispatchEvent(new CustomEvent(BRAND_SHOWCASE_UPDATED_EVENT));
  } catch (err) {
    console.error('Failed to save brand showcase entries:', err);
  }
}

function getDefaultShowcaseEntries(): BrandShowcaseEntry[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'showcase-samsung-s24',
      productId: 'samsung-galaxy-s24-ultra',
      brand: 'samsung',
      modelName: 'Galaxy S24 Ultra',
      brandName: 'Samsung',
      thumbnailUrl: 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=800&q=80',
      publishedAt: now,
      isPublished: true,
      carouselPosition: 1,
      mediaItems: [
        {
          id: 'media-s1-1',
          type: 'photo',
          url: 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?auto=format&fit=crop&w=1200&q=80',
          description: 'Titanium Grey premium finish with quad-camera sensor array and S-Pen dock.',
          order: 1,
        },
        {
          id: 'media-s1-2',
          type: 'photo',
          url: 'https://images.unsplash.com/photo-1580910051074-3eb694886505?auto=format&fit=crop&w=1200&q=80',
          description: 'Dynamic AMOLED 2X flat display with 120Hz adaptive refresh rate and Gorilla Armor glass.',
          order: 2,
        },
        {
          id: 'media-s1-3',
          type: 'video',
          url: 'https://assets.mixkit.co/videos/preview/mixkit-hands-holding-a-smartphone-with-a-green-screen-42999-large.mp4',
          description: 'Official Samsung Galaxy S24 Ultra hardware durability and titanium frame showcase.',
          videoSize: 'standard',
          order: 3,
        },
      ],
      moreModelsProductIds: ['samsung-galaxy-s24-plus', 'samsung-galaxy-a55', 'samsung-galaxy-z-fold5'],
    },
    {
      id: 'showcase-apple-iphone15',
      productId: 'apple-iphone-15-pro-max',
      brand: 'apple',
      modelName: 'iPhone 15 Pro Max',
      brandName: 'Apple',
      thumbnailUrl: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=800&q=80',
      publishedAt: new Date(Date.now() - 3600000).toISOString(),
      isPublished: true,
      carouselPosition: 2,
      mediaItems: [
        {
          id: 'media-a1-1',
          type: 'photo',
          url: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=1200&q=80',
          description: 'Aerospace-grade titanium design featuring the customizable Action Button and USB-C.',
          order: 1,
        },
        {
          id: 'media-a1-2',
          type: 'video',
          url: 'https://assets.mixkit.co/videos/preview/mixkit-woman-using-a-smartphone-in-a-neon-lit-room-41584-large.mp4',
          description: 'A17 Pro chip gaming performance and 5x Telephoto optical zoom capability demonstration.',
          videoSize: 'immersive',
          order: 2,
        },
      ],
      moreModelsProductIds: ['apple-iphone-15-pro', 'apple-iphone-14-pro', 'apple-iphone-13'],
    },
    {
      id: 'showcase-xiaomi-14',
      productId: 'xiaomi-14-ultra',
      brand: 'xiaomi',
      modelName: 'Xiaomi 14 Ultra',
      brandName: 'Xiaomi',
      thumbnailUrl: 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=800&q=80',
      publishedAt: new Date(Date.now() - 7200000).toISOString(),
      isPublished: true,
      carouselPosition: 3,
      mediaItems: [
        {
          id: 'media-x1-1',
          type: 'photo',
          url: 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=800&q=80',
          description: 'Leica Summilux optical lens system with variable aperture 1-inch sensor.',
          order: 1,
        },
        {
          id: 'media-x1-2',
          type: 'video',
          url: 'https://assets.mixkit.co/videos/preview/mixkit-close-up-of-hands-typing-on-a-smartphone-42998-large.mp4',
          description: 'Xiaomi 14 Ultra cinematic videography and professional photography masterclass.',
          videoSize: 'standard',
          order: 2,
        },
      ],
      moreModelsProductIds: ['xiaomi-14', 'xiaomi-redmi-note-13-pro', 'poco-x6-pro'],
    },
    {
      id: 'showcase-infinix-note40',
      productId: 'infinix-note-40-pro',
      brand: 'infinix',
      modelName: 'Infinix Note 40 Pro',
      brandName: 'Infinix',
      thumbnailUrl: 'https://images.unsplash.com/photo-1565849904461-04a58ad377e0?auto=format&fit=crop&w=800&q=80',
      publishedAt: new Date(Date.now() - 10800000).toISOString(),
      isPublished: true,
      carouselPosition: 4,
      mediaItems: [
        {
          id: 'media-i1-1',
          type: 'photo',
          url: 'https://images.unsplash.com/photo-1565849904461-04a58ad377e0?auto=format&fit=crop&w=800&q=80',
          description: 'Active Halo lighting and 100W All-Round FastCharge 2.0 with wireless MagCharge support.',
          order: 1,
        },
        {
          id: 'media-i1-2',
          type: 'video',
          url: 'https://assets.mixkit.co/videos/preview/mixkit-young-woman-looking-at-her-smartphone-in-a-cafe-41583-large.mp4',
          description: 'Infinix 3D curved 120Hz AMOLED display and gaming audio stereo speakers.',
          videoSize: 'compact',
          order: 2,
        },
      ],
      moreModelsProductIds: ['infinix-hot-40-pro', 'infinix-zero-30', 'tecno-camon-30-pro'],
    },
    // Previous history entries (preserving at least 10 previous positions below carousel)
    {
      id: 'showcase-history-1',
      productId: 'vivo-v30-pro',
      brand: 'vivo',
      modelName: 'Vivo V30 Pro',
      brandName: 'Vivo',
      thumbnailUrl: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80',
      publishedAt: new Date(Date.now() - 86400000).toISOString(),
      isPublished: true,
      carouselPosition: 5,
      mediaItems: [
        {
          id: 'media-h1-1',
          type: 'photo',
          url: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80',
          description: 'Zeiss professional portrait studio lighting and Slim 3D curved screen.',
          order: 1,
        },
      ],
      moreModelsProductIds: ['vivo-v30', 'vivo-y100'],
    },
    {
      id: 'showcase-history-2',
      productId: 'oppo-reno-11',
      brand: 'oppo',
      modelName: 'OPPO Reno 11 Pro',
      brandName: 'OPPO',
      thumbnailUrl: 'https://images.unsplash.com/photo-1567581935884-3349723552ca?auto=format&fit=crop&w=800&q=80',
      publishedAt: new Date(Date.now() - 172800000).toISOString(),
      isPublished: true,
      carouselPosition: 6,
      mediaItems: [
        {
          id: 'media-h2-1',
          type: 'photo',
          url: 'https://images.unsplash.com/photo-1567581935884-3349723552ca?auto=format&fit=crop&w=800&q=80',
          description: 'Ultra-clear portrait camera system with 80W SUPERVOOC flash charge.',
          order: 1,
        },
      ],
      moreModelsProductIds: ['oppo-reno-11', 'oppo-a79'],
    },
    {
      id: 'showcase-history-3',
      productId: 'google-pixel-8-pro',
      brand: 'google',
      modelName: 'Google Pixel 8 Pro',
      brandName: 'Google',
      thumbnailUrl: 'https://images.unsplash.com/photo-1585060544812-6b45742d762f?auto=format&fit=crop&w=800&q=80',
      publishedAt: new Date(Date.now() - 259200000).toISOString(),
      isPublished: true,
      carouselPosition: 7,
      mediaItems: [
        {
          id: 'media-h3-1',
          type: 'photo',
          url: 'https://images.unsplash.com/photo-1585060544812-6b45742d762f?auto=format&fit=crop&w=800&q=80',
          description: 'Google Tensor G3 AI processor with Magic Eraser and 7 years of software updates.',
          order: 1,
        },
      ],
      moreModelsProductIds: ['google-pixel-8', 'google-pixel-7a'],
    },
    {
      id: 'showcase-history-4',
      productId: 'realme-12-pro-plus',
      brand: 'realme',
      modelName: 'Realme 12 Pro+',
      brandName: 'Realme',
      thumbnailUrl: 'https://images.unsplash.com/photo-1546054454-aa26fe2b8761?auto=format&fit=crop&w=800&q=80',
      publishedAt: new Date(Date.now() - 345600000).toISOString(),
      isPublished: true,
      carouselPosition: 8,
      mediaItems: [
        {
          id: 'media-h4-1',
          type: 'photo',
          url: 'https://images.unsplash.com/photo-1546054454-aa26fe2b8761?auto=format&fit=crop&w=800&q=80',
          description: 'Periscope portrait camera with luxury watch-inspired design bezel.',
          order: 1,
        },
      ],
      moreModelsProductIds: ['realme-12', 'realme-c67'],
    },
    {
      id: 'showcase-history-5',
      productId: 'tecno-camon-30',
      brand: 'tecno',
      modelName: 'Tecno Camon 30 Premier',
      brandName: 'Tecno',
      thumbnailUrl: 'https://images.unsplash.com/photo-1526738549149-8e07eca6c147?auto=format&fit=crop&w=800&q=80',
      publishedAt: new Date(Date.now() - 432000000).toISOString(),
      isPublished: true,
      carouselPosition: 9,
      mediaItems: [
        {
          id: 'media-h5-1',
          type: 'photo',
          url: 'https://images.unsplash.com/photo-1526738549149-8e07eca6c147?auto=format&fit=crop&w=800&q=80',
          description: 'PolarAid 50MP Sony IMX890 OIS camera with classic rugged camera dial styling.',
          order: 1,
        },
      ],
      moreModelsProductIds: ['tecno-camon-30-pro', 'tecno-spark-20'],
    },
    {
      id: 'showcase-history-6',
      productId: 'nothing-phone-2',
      brand: 'nothing',
      modelName: 'Nothing Phone (2)',
      brandName: 'Nothing',
      thumbnailUrl: 'https://images.unsplash.com/photo-1512499617640-c74ae3a79d37?auto=format&fit=crop&w=800&q=80',
      publishedAt: new Date(Date.now() - 518400000).toISOString(),
      isPublished: true,
      carouselPosition: 10,
      mediaItems: [
        {
          id: 'media-h6-1',
          type: 'photo',
          url: 'https://images.unsplash.com/photo-1512499617640-c74ae3a79d37?auto=format&fit=crop&w=800&q=80',
          description: 'Glyph Interface with customizable light patterns and transparent minimalist back glass.',
          order: 1,
        },
      ],
      moreModelsProductIds: ['nothing-phone-2a', 'oneplus-12'],
    },
    {
      id: 'showcase-history-7',
      productId: 'oneplus-12',
      brand: 'oneplus',
      modelName: 'OnePlus 12',
      brandName: 'OnePlus',
      thumbnailUrl: 'https://images.unsplash.com/photo-1574944985070-8f3ebc6b79d2?auto=format&fit=crop&w=800&q=80',
      publishedAt: new Date(Date.now() - 604800000).toISOString(),
      isPublished: true,
      carouselPosition: 11,
      mediaItems: [
        {
          id: 'media-h7-1',
          type: 'photo',
          url: 'https://images.unsplash.com/photo-1574944985070-8f3ebc6b79d2?auto=format&fit=crop&w=800&q=80',
          description: 'Snapdragon 8 Gen 3 with 4th Gen Hasselblad Camera for Mobile and 5400 mAh battery.',
          order: 1,
        },
      ],
      moreModelsProductIds: ['oneplus-12r', 'oneplus-nord-4'],
    },
    {
      id: 'showcase-history-8',
      productId: 'samsung-z-fold5',
      brand: 'samsung',
      modelName: 'Galaxy Z Fold5',
      brandName: 'Samsung',
      thumbnailUrl: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=800&q=80',
      publishedAt: new Date(Date.now() - 691200000).toISOString(),
      isPublished: true,
      carouselPosition: 12,
      mediaItems: [
        {
          id: 'media-h8-1',
          type: 'photo',
          url: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=800&q=80',
          description: 'Flex Hinge foldable multi-window powerhouse with 7.6-inch Dynamic AMOLED 2X main screen.',
          order: 1,
        },
      ],
      moreModelsProductIds: ['samsung-z-flip5', 'samsung-galaxy-s24-ultra'],
    },
  ];
}
