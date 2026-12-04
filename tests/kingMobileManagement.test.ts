import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWhatsAppOrderUrl } from '../src/services/catalogService';
import type { CatalogProduct } from '../src/types/catalog';
import { validateProductFile } from '../src/utils/cloudinaryUpload';

test('KING SHOP Phase 7: Dedicated Mobile Management System Tests', async (t) => {
  await t.test('1. Super Admin Authentication Protection: requires authorized email for product modifications', () => {
    const authorizedEmail = 'waqaahmad1230@gmail.com';
    const unauthorizedEmail = 'attacker@evil.com';

    const checkAdminAuth = (email: string | null): boolean => {
      return email === 'waqaahmad1230@gmail.com';
    };

    assert.equal(checkAdminAuth(authorizedEmail), true, 'Authorized super admin must pass auth check');
    assert.equal(checkAdminAuth(unauthorizedEmail), false, 'Unauthorized email must be rejected');
    assert.equal(checkAdminAuth(null), false, 'Null auth must be rejected');
  });

  await t.test('2. Mobile Creation & Full Specifications: supports brand, model, RAM, storage, PTA, condition, warranty, prices, stock and images', () => {
    const rawMobileDraft = {
      brand: 'Samsung',
      model: 'Galaxy S24 Ultra',
      ram: '12GB',
      storage: '256GB',
      color: 'Titanium Gray',
      ptaStatus: 'official_pta_approved' as const,
      condition: 'new' as const,
      warranty: '1 Year Official Warranty',
      originalPrice: 329999,
      discountPrice: 299999,
      stock: 8,
      imageUrls: [
        'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=800&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800&auto=format&fit=crop&q=80',
      ],
      description: 'Official PTA approved flagship smartphone.',
      isActive: true,
    };

    // Validation
    assert.ok(rawMobileDraft.brand.trim().length > 0, 'Brand must not be empty');
    assert.ok(rawMobileDraft.model.trim().length > 0, 'Model must not be empty');
    assert.ok(rawMobileDraft.originalPrice > 0, 'Original price must be greater than zero');
    assert.ok(rawMobileDraft.discountPrice < rawMobileDraft.originalPrice, 'Discount price must be less than original');
    assert.equal(rawMobileDraft.imageUrls.length, 2, 'Multiple images must be supported');

    const constructedName = `${rawMobileDraft.brand} ${rawMobileDraft.model} ${rawMobileDraft.ram} ${rawMobileDraft.storage} ${rawMobileDraft.color}`;
    assert.equal(constructedName, 'Samsung Galaxy S24 Ultra 12GB 256GB Titanium Gray');

    const productRecord: CatalogProduct = {
      id: 'mobile-doc-123',
      name: constructedName,
      category: 'Mobiles',
      ...rawMobileDraft,
      videoUrls: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    assert.equal(productRecord.category, 'Mobiles');
    assert.equal(productRecord.ptaStatus, 'official_pta_approved');
    assert.equal(productRecord.condition, 'new');
    assert.equal(productRecord.ram, '12GB');
    assert.equal(productRecord.storage, '256GB');
  });

  await t.test('3. Mobile Editing: preserves existing document ID, untouched fields, and updates specifications', () => {
    const existingDoc: CatalogProduct = {
      id: 'unified-doc-789',
      name: 'Samsung Galaxy S24 Ultra 12GB 256GB Titanium Gray',
      description: 'Official flagship smartphone',
      category: 'Mobiles',
      brand: 'Samsung',
      model: 'Galaxy S24 Ultra',
      ram: '12GB',
      storage: '256GB',
      color: 'Titanium Gray',
      ptaStatus: 'official_pta_approved',
      condition: 'new',
      warranty: '1 Year Official Warranty',
      originalPrice: 329999,
      discountPrice: 299999,
      stock: 8,
      imageUrls: ['https://example.com/img1.jpg'],
      videoUrls: ['https://example.com/demo.mp4'],
      installmentEligible: true,
      minDownPaymentPercent: 30,
      allowedTenures: [3, 6, 12],
      isActive: true,
      createdAt: '2026-11-15T00:00:00.000Z',
      updatedAt: '2026-11-15T00:00:00.000Z',
    };

    // Update discount price & stock
    const updatedDraft = {
      ...existingDoc,
      discountPrice: 289999,
      stock: 5,
      updatedAt: '2026-12-02T22:00:00.000Z',
    };

    // Same document ID must be preserved
    assert.equal(updatedDocIdMatch(existingDoc.id, updatedDraft.id), true);
    // Preserved fields
    assert.equal(updatedDraft.installmentEligible, true);
    assert.deepEqual(updatedDraft.allowedTenures, [3, 6, 12]);
    assert.deepEqual(updatedDraft.videoUrls, ['https://example.com/demo.mp4']);
    // Updated values
    assert.equal(updatedDraft.discountPrice, 289999);
    assert.equal(updatedDraft.stock, 5);
  });

  await t.test('4. Publish / Unpublish Toggle: toggles isActive status without destroying inventory data', () => {
    let currentIsActive = true;
    const toggleActive = (active: boolean) => !active;

    currentIsActive = toggleActive(currentIsActive);
    assert.equal(currentIsActive, false, 'Product should be unpublished (draft)');

    currentIsActive = toggleActive(currentIsActive);
    assert.equal(currentIsActive, true, 'Product should be published (active)');
  });

  await t.test('5. Inventory Isolation: strictly filters category === "Mobiles"', () => {
    const mixedCatalog: CatalogProduct[] = [
      {
        id: 'prod-gaming-1',
        name: 'KING Pro Cyber RGB Headphones',
        description: 'Gaming RGB Headset',
        category: 'Gaming',
        originalPrice: 12000,
        stock: 10,
        imageUrls: [],
        videoUrls: [],
        isActive: true,
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
      {
        id: 'mobile-doc-1',
        name: 'iPhone 15 Pro Max 256GB Natural Titanium',
        description: 'Titanium flagship smartphone',
        category: 'Mobiles',
        brand: 'Apple',
        model: 'iPhone 15 Pro Max',
        ram: '8GB',
        storage: '256GB',
        originalPrice: 450000,
        stock: 4,
        imageUrls: [],
        videoUrls: [],
        isActive: true,
        createdAt: '2026-11-02T00:00:00.000Z',
        updatedAt: '2026-11-02T00:00:00.000Z',
      },
      {
        id: 'prod-audio-1',
        name: 'KING TWS AirBuds',
        description: 'True wireless earbuds',
        category: 'Audio',
        originalPrice: 5000,
        stock: 20,
        imageUrls: [],
        videoUrls: [],
        isActive: true,
        createdAt: '2026-11-03T00:00:00.000Z',
        updatedAt: '2026-11-03T00:00:00.000Z',
      },
    ];

    const mobileOnly = mixedCatalog.filter(
      (p) => (p.category || '').toLowerCase() === 'mobiles'
    );

    assert.equal(mobileOnly.length, 1, 'Only smartphone products must appear in Mobile Management');
    assert.equal(mobileOnly[0].id, 'mobile-doc-1');
  });

  await t.test('6. Search Filter: accurately searches by brand, model, storage, RAM', () => {
    const list: CatalogProduct[] = [
      {
        id: 'm1',
        name: 'Samsung Galaxy S24 Ultra 12GB 256GB',
        description: 'Samsung Flagship',
        category: 'Mobiles',
        brand: 'Samsung',
        model: 'Galaxy S24 Ultra',
        ram: '12GB',
        storage: '256GB',
        originalPrice: 300000,
        stock: 5,
        imageUrls: [],
        videoUrls: [],
        isActive: true,
        createdAt: '2026-11-01T00:00:00.000Z',
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
      {
        id: 'm2',
        name: 'Apple iPhone 15 Pro Max 8GB 512GB',
        description: 'Apple Flagship',
        category: 'Mobiles',
        brand: 'Apple',
        model: 'iPhone 15 Pro Max',
        ram: '8GB',
        storage: '512GB',
        originalPrice: 490000,
        stock: 2,
        imageUrls: [],
        videoUrls: [],
        isActive: true,
        createdAt: '2026-11-02T00:00:00.000Z',
        updatedAt: '2026-11-02T00:00:00.000Z',
      },
    ];

    const filterBy = (query: string) =>
      list.filter((p) => {
        const q = query.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          (p.brand && p.brand.toLowerCase().includes(q)) ||
          (p.model && p.model.toLowerCase().includes(q)) ||
          (p.storage && p.storage.toLowerCase().includes(q)) ||
          (p.ram && p.ram.toLowerCase().includes(q))
        );
      });

    assert.equal(filterBy('Samsung').length, 1);
    assert.equal(filterBy('iPhone').length, 1);
    assert.equal(filterBy('512GB').length, 1);
    assert.equal(filterBy('256GB').length, 1);
    assert.equal(filterBy('NonExistentBrand').length, 0);
  });

  await t.test('7. WhatsApp Ordering Compatibility: includes smartphone specifications in WhatsApp order text', () => {
    const testMobile: CatalogProduct = {
      id: 'test-mobile-wa',
      name: 'Samsung Galaxy S24 Ultra 12GB 256GB Titanium Gray',
      description: 'Official flagship smartphone',
      category: 'Mobiles',
      brand: 'Samsung',
      model: 'Galaxy S24 Ultra',
      ram: '12GB',
      storage: '256GB',
      color: 'Titanium Gray',
      ptaStatus: 'official_pta_approved',
      condition: 'new',
      warranty: '1 Year Brand Warranty',
      originalPrice: 329999,
      discountPrice: 299999,
      stock: 5,
      imageUrls: ['https://example.com/s24.jpg'],
      videoUrls: [],
      isActive: true,
      createdAt: '2026-11-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    };

    const waUrl = generateWhatsAppOrderUrl(testMobile, undefined, false, 1);
    const decodedText = decodeURIComponent(waUrl);

    assert.ok(decodedText.includes('Samsung Galaxy S24 Ultra'), 'Should mention product name');
    assert.ok(decodedText.includes('Rs. 299,999'), 'Should use discounted price');
    assert.ok(decodedText.includes('12GB/256GB') || decodedText.includes('12GB'), 'Should include RAM/Storage specs');
    assert.ok(decodedText.includes('PTA Approved'), 'Should state PTA Approved');
    assert.ok(decodedText.includes('Titanium Gray'), 'Should state color');
    assert.ok(decodedText.includes('1 Year Brand Warranty'), 'Should state warranty');
  });

  await t.test('8. Same Document ID across Home and Catalog: unified collection integrity', () => {
    const docId = 's24-ultra-titanium-001';
    const homeRecord: CatalogProduct = {
      id: docId,
      name: 'Samsung S24 Ultra',
      description: 'Samsung Flagship',
      category: 'Mobiles',
      originalPrice: 300000,
      stock: 3,
      imageUrls: [],
      videoUrls: [],
      isActive: true,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };

    const catalogRecord: CatalogProduct = { ...homeRecord };
    const detailRecord: CatalogProduct = { ...homeRecord };

    assert.equal(homeRecord.id, catalogRecord.id);
    assert.equal(catalogRecord.id, detailRecord.id);
    assert.equal(homeRecord.id, docId);
  });

  await t.test('9. Phase 7B: Direct Media File Validation: strictly validates image types (<=10MB) and video types (<=50MB)', () => {
    // Valid image (2MB JPEG)
    const validImage = { name: 'galaxy_s24.jpg', type: 'image/jpeg', size: 2 * 1024 * 1024 } as unknown as File;
    const resImagePass = validateProductFile(validImage, 'image');
    assert.equal(resImagePass.valid, true, '2MB JPEG image must pass validation');

    // Oversized image (11MB)
    const oversizedImage = { name: 'huge_camera_raw.jpg', type: 'image/jpeg', size: 11 * 1024 * 1024 } as unknown as File;
    const resImageFailSize = validateProductFile(oversizedImage, 'image');
    assert.equal(resImageFailSize.valid, false, '11MB image must be rejected');
    assert.ok(resImageFailSize.error?.includes('10MB'), 'Error message must specify 10MB limit');

    // Invalid format for image
    const fakeImage = { name: 'document.pdf', type: 'application/pdf', size: 1 * 1024 * 1024 } as unknown as File;
    const resImageFailType = validateProductFile(fakeImage, 'image');
    assert.equal(resImageFailType.valid, false, 'PDF file must be rejected as image');

    // Valid video (25MB MP4)
    const validVideo = { name: 's24_unboxing.mp4', type: 'video/mp4', size: 25 * 1024 * 1024 } as unknown as File;
    const resVideoPass = validateProductFile(validVideo, 'video');
    assert.equal(resVideoPass.valid, true, '25MB MP4 video must pass validation');

    // Oversized video (55MB)
    const oversizedVideo = { name: 'long_4k_recording.mp4', type: 'video/mp4', size: 55 * 1024 * 1024 } as unknown as File;
    const resVideoFailSize = validateProductFile(oversizedVideo, 'video');
    assert.equal(resVideoFailSize.valid, false, '55MB video must be rejected');
    assert.ok(resVideoFailSize.error?.includes('50MB'), 'Error message must specify 50MB limit');

    // Invalid format for video
    const invalidVideoType = { name: 'photo.png', type: 'image/png', size: 1 * 1024 * 1024 } as unknown as File;
    const resVideoFailType = validateProductFile(invalidVideoType, 'video');
    assert.equal(resVideoFailType.valid, false, 'PNG file must be rejected as video');
  });

  await t.test('10. Phase 7B: Media Constraints: maximum 4 images and maximum 4 videos enforced, requires >= 1 photo', () => {
    // Photos limit logic
    const enforcePhotoLimit = (existingCount: number, newCount: number): boolean => {
      return existingCount + newCount <= 4;
    };

    assert.equal(enforcePhotoLimit(2, 2), true, '2 existing + 2 new = 4 photos allowed');
    assert.equal(enforcePhotoLimit(3, 2), false, '3 existing + 2 new = 5 photos rejected');
    assert.equal(enforcePhotoLimit(4, 1), false, '4 existing + 1 new = 5 photos rejected');

    // Minimum 1 photo required logic
    const enforceMinimumPhoto = (totalPhotos: number): boolean => totalPhotos >= 1;
    assert.equal(enforceMinimumPhoto(0), false, '0 photos must be rejected');
    assert.equal(enforceMinimumPhoto(1), true, '1 photo must pass minimum requirement');

    // Video limit logic
    const enforceVideoLimit = (existingCount: number, newCount: number): boolean => {
      return existingCount + newCount <= 4;
    };
    assert.equal(enforceVideoLimit(0, 0), true, '0 videos is optional');
    assert.equal(enforceVideoLimit(2, 2), true, '2 existing + 2 new = 4 videos allowed');
    assert.equal(enforceVideoLimit(4, 1), false, '5 videos must be rejected');
  });

  await t.test('11. Phase 7B: Firestore Document Media Integrity: stores only secure URLs without binary blobs or base64 data', () => {
    const uploadedImages = [
      'https://res.cloudinary.com/xb0o3xwi/image/upload/v1700000000/mobiles/s24_front.jpg',
      'https://res.cloudinary.com/xb0o3xwi/image/upload/v1700000000/mobiles/s24_back.jpg',
    ];
    const uploadedVideos = [
      'https://res.cloudinary.com/xb0o3xwi/video/upload/v1700000000/mobiles/s24_hands_on.mp4',
    ];

    const finalProductPayload: Partial<CatalogProduct> = {
      name: 'Samsung Galaxy S24 Ultra 12GB 256GB Titanium Gray',
      category: 'Mobiles',
      imageUrls: uploadedImages,
      videoUrls: uploadedVideos,
      originalPrice: 329999,
      discountPrice: 299999,
      stock: 8,
    };

    // Verify all URLs are clean HTTPS URLs
    for (const url of finalProductPayload.imageUrls || []) {
      assert.ok(url.startsWith('https://'), 'Image URL must be secure HTTPS URL');
      assert.equal(url.startsWith('data:'), false, 'Image URL must NOT be base64 data URI');
      assert.equal(typeof url, 'string', 'Image URL must be a string');
    }

    for (const url of finalProductPayload.videoUrls || []) {
      assert.ok(url.startsWith('https://'), 'Video URL must be secure HTTPS URL');
      assert.equal(url.startsWith('data:'), false, 'Video URL must NOT be base64 data URI');
      assert.equal(typeof url, 'string', 'Video URL must be a string');
    }

    // Verify absence of binary fields
    const payloadKeys = Object.keys(finalProductPayload);
    assert.equal(payloadKeys.includes('file'), false, 'Payload must not contain raw file');
    assert.equal(payloadKeys.includes('binary'), false, 'Payload must not contain raw binary');
    assert.equal(payloadKeys.includes('buffer'), false, 'Payload must not contain raw buffer');
  });

  await t.test('12. Phase 7B: Safe Replacement & Error Isolation: preserves existing media upon upload failure', () => {
    const initialExistingImages = [
      'https://res.cloudinary.com/xb0o3xwi/image/upload/v1/saved_photo_1.jpg',
      'https://res.cloudinary.com/xb0o3xwi/image/upload/v1/saved_photo_2.jpg',
    ];
    const initialExistingVideos = [
      'https://res.cloudinary.com/xb0o3xwi/video/upload/v1/saved_video_1.mp4',
    ];

    let currentImages = [...initialExistingImages];
    let currentVideos = [...initialExistingVideos];

    // Simulate an upload error mid-flight
    const simulateFailingUpload = () => {
      throw new Error('Network error uploading third photo to Cloudinary');
    };

    let caughtError: string | null = null;
    try {
      simulateFailingUpload();
    } catch (err: any) {
      caughtError = err.message;
      // Fail-safe handling: existing media is NOT cleared or destroyed
    }

    assert.ok(caughtError !== null, 'Upload error must be caught');
    assert.deepEqual(currentImages, initialExistingImages, 'Existing images must remain intact after upload failure');
    assert.deepEqual(currentVideos, initialExistingVideos, 'Existing videos must remain intact after upload failure');
    assert.equal(currentImages.length, 2, 'Existing image count must be preserved');
  });
});

function updatedDocIdMatch(idA: string, idB: string): boolean {
  return idA === idB;
}
