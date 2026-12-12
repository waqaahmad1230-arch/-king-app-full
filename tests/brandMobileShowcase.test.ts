import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { detectMobileBrand, getBrandThemeConfig } from '../src/types/brandShowcase';
import { getStoredShowcaseEntries, saveStoredShowcaseEntries } from '../src/utils/brandShowcaseStorage';
import {
  inferGalleryMediaType,
  isTrustedPermanentMediaUrl,
  validateShowcaseMediaFile,
} from '../src/utils/cloudinaryUpload';

describe('KING SHOP — Brand-Themed Mobile Showcase & Relocation Tests', () => {
  it('1. Automatically detects mobile brands correctly and maps to brand theme configurations', () => {
    assert.equal(detectMobileBrand('Samsung Galaxy S24'), 'samsung');
    assert.equal(detectMobileBrand('Apple iPhone 15 Pro'), 'apple');
    assert.equal(detectMobileBrand('Xiaomi 14 Ultra'), 'xiaomi');
    assert.equal(detectMobileBrand('Infinix Note 40'), 'infinix');
    assert.equal(detectMobileBrand('Tecno Camon 30'), 'tecno');
    assert.equal(detectMobileBrand('Vivo V30'), 'vivo');
    assert.equal(detectMobileBrand('OPPO Reno 11'), 'oppo');
    assert.equal(detectMobileBrand('Google Pixel 8'), 'google');
    assert.equal(detectMobileBrand('OnePlus 12'), 'oneplus');
    assert.equal(detectMobileBrand('Nothing Phone 2'), 'nothing');
    assert.equal(detectMobileBrand('Unknown Brand X'), 'other');

    const samsungTheme = getBrandThemeConfig('Samsung');
    assert.equal(samsungTheme.brandKey, 'samsung');
    assert.ok(samsungTheme.displayName.includes('Samsung'));

    const appleTheme = getBrandThemeConfig('Apple');
    assert.equal(appleTheme.brandKey, 'apple');

    const xiaomiTheme = getBrandThemeConfig('Xiaomi');
    assert.equal(xiaomiTheme.brandKey, 'xiaomi');
  });

  it('2. Preserves showcase entries, carousel positions, history feed, and strips temporary blob URLs on save', () => {
    const entries = getStoredShowcaseEntries();
    assert.ok(Array.isArray(entries));
    assert.ok(entries.length >= 4);

    const activeCarousel = entries.filter(
      (e: any) => e.isPublished && e.carouselPosition >= 1 && e.carouselPosition <= 4
    );
    assert.equal(activeCarousel.length, 4);

    const historyEntries = entries.filter((e: any) => e.carouselPosition > 4);
    assert.ok(historyEntries.length >= 8, 'Must preserve chronological archived positions below carousel');

    const testEntryId = `test-entry-${Date.now()}`;
    const newEntry = {
      id: testEntryId,
      productId: 'test-prod',
      brand: 'samsung' as const,
      modelName: 'Test Galaxy Model',
      brandName: 'Samsung',
      thumbnailUrl: 'https://res.cloudinary.com/xb0o3xwi/image/upload/v1/sample.jpg',
      publishedAt: new Date().toISOString(),
      isPublished: true,
      carouselPosition: 1,
      mediaItems: [
        {
          id: 'm1',
          type: 'photo' as const,
          url: 'https://res.cloudinary.com/xb0o3xwi/image/upload/v1/sample.jpg',
          description: 'Test photo description',
          order: 1,
        },
        {
          id: 'm-blob-invalid',
          type: 'photo' as const,
          url: 'blob:http://localhost:3000/temporary-local-preview',
          description: 'Should never persist',
          order: 2,
        },
      ],
    };

    const updated = [newEntry, ...entries];
    saveStoredShowcaseEntries(updated);
    const reloaded = getStoredShowcaseEntries();
    assert.equal(reloaded[0].id, testEntryId);
    assert.equal(reloaded[0].mediaItems.length, 1, 'Transient blob URLs must never persist');
    assert.equal(reloaded[0].mediaItems[0].description, 'Test photo description');

    // Restore original entries so in-memory state stays clean
    saveStoredShowcaseEntries(entries);
  });

  it('3. Validates direct gallery photo and video files safely and rejects unsafe URLs/formats', () => {
    assert.equal(inferGalleryMediaType({ type: 'image/jpeg', name: 'phone.jpg' }), 'image');
    assert.equal(inferGalleryMediaType({ type: '', name: 'camera-roll.heic' }), 'image');
    assert.equal(inferGalleryMediaType({ type: 'video/mp4', name: 'unboxing.mp4' }), 'video');
    assert.equal(inferGalleryMediaType({ type: '', name: 'clip.mov' }), 'video');
    assert.equal(inferGalleryMediaType({ type: 'image/svg+xml', name: 'xss.svg' }), 'unsupported');

    assert.equal(
      validateShowcaseMediaFile({ type: 'image/png', name: 'box.png', size: 1024 }, 'image').valid,
      true
    );
    assert.equal(
      validateShowcaseMediaFile({ type: 'image/png', name: 'empty.png', size: 0 }, 'image').valid,
      false
    );
    assert.equal(
      validateShowcaseMediaFile(
        { type: 'image/jpeg', name: 'huge.jpg', size: 11 * 1024 * 1024 },
        'image'
      ).valid,
      false
    );
    assert.equal(
      validateShowcaseMediaFile(
        { type: 'video/mp4', name: 'too-big.mp4', size: 55 * 1024 * 1024 },
        'video'
      ).valid,
      false
    );
    assert.equal(
      validateShowcaseMediaFile({ type: 'video/mp4', name: 'clip.mp4', size: 5 * 1024 * 1024 }, 'video')
        .valid,
      true
    );

    assert.equal(
      isTrustedPermanentMediaUrl('https://res.cloudinary.com/xb0o3xwi/image/upload/v1/demo.jpg'),
      true
    );
    assert.equal(isTrustedPermanentMediaUrl('blob:http://localhost:3000/123'), false);
    assert.equal(isTrustedPermanentMediaUrl('data:image/png;base64,abc'), false);
    assert.equal(isTrustedPermanentMediaUrl('javascript:alert(1)'), false);
  });

  it('4. Relocates BrandShowcaseAdminSection inside MobileCatalogAdminSection and removes it from Shop & Add Products', () => {
    const mobileAdminSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/MobileCatalogAdminSection.tsx'),
      'utf8'
    );
    const secretAdminSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/SecretAdminPanel.tsx'),
      'utf8'
    );
    const catalogAdminSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/CatalogAdminSection.tsx'),
      'utf8'
    );

    assert.ok(mobileAdminSrc.includes('BrandShowcaseAdminSection'));
    assert.ok(mobileAdminSrc.includes("activeCatalogTab === 'brand_showcases'"));
    assert.equal(secretAdminSrc.includes("brand_showcases"), false);
    assert.equal(catalogAdminSrc.includes('BrandShowcase'), false);
  });
});
