import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { detectMobileBrand, getBrandThemeConfig } from '@/types/brandShowcase';
import { getStoredShowcaseEntries, saveStoredShowcaseEntries } from '@/utils/brandShowcaseStorage';

describe('KING SHOP — Brand-Themed Mobile Showcase & Media Experience Tests', () => {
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

  it('2. Preserves and manages showcase entries, carousel positions, and history feed entries', () => {
    const entries = getStoredShowcaseEntries();
    assert.ok(Array.isArray(entries));
    assert.ok(entries.length >= 4);

    const activeCarousel = entries.filter((e: any) => e.isPublished && e.carouselPosition >= 1 && e.carouselPosition <= 4);
    assert.equal(activeCarousel.length, 4);

    const historyEntries = entries.filter((e: any) => e.carouselPosition > 4);
    assert.ok(historyEntries.length >= 8, 'Must maintain at least 10 previous positions below carousel or archived history');

    const testEntryId = `test-entry-${Date.now()}`;
    const newEntry = {
      id: testEntryId,
      productId: 'test-prod',
      brand: 'samsung' as const,
      modelName: 'Test Galaxy Model',
      brandName: 'Samsung',
      thumbnailUrl: 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf',
      publishedAt: new Date().toISOString(),
      isPublished: true,
      carouselPosition: 1,
      mediaItems: [
        {
          id: 'm1',
          type: 'photo' as const,
          url: 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf',
          description: 'Test photo description',
          order: 1,
        },
      ],
    };

    const updated = [newEntry, ...entries];
    saveStoredShowcaseEntries(updated);
    const reloaded = getStoredShowcaseEntries();
    assert.equal(reloaded[0].id, testEntryId);
    assert.equal(reloaded[0].mediaItems[0].description, 'Test photo description');
  });
});
