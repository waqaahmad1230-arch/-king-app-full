import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PAKISTAN_MOBILE_MASTER_SEED,
  generateCatalogAuditReport,
  previewMasterMobileImport,
  executeMasterMobileImport,
  getPakistanModelCopyPayload,
  parsePakistanModelCopyPayload,
} from '../server/pakistanMobileSeed';
import type { CatalogProduct } from '../src/types/catalog';

test('KING SHOP Phase 18B: Expanded Pakistan Mobile Master Catalog Audit & Seed Tests', async (t) => {
  await t.test('1. Master Dataset Completeness & Category Distribution Audit', () => {
    const report = generateCatalogAuditReport(PAKISTAN_MOBILE_MASTER_SEED);
    
    assert.ok(report.totalModels >= 45, 'Should contain 45+ comprehensive Pakistan market models');
    assert.ok(report.byCategory.official_launch > 0, 'Must include official launch models');
    assert.ok(report.byCategory.common_import > 0, 'Must include common import models');
    assert.ok(report.byCategory.discontinued_older > 0, 'Must include discontinued/older models');
    assert.ok(report.byCategory.feature_phone > 0, 'Must include feature phones');
    assert.equal(report.verifiedSourceCount, report.totalModels, 'Every record must have verified source URL and date');
    assert.equal(report.unverifiedPtaCount, report.totalModels, 'Every record must have unverified PTA status');
  });

  await t.test('2. Reference Data Safeguards: zero price, zero stock, and unverified status', () => {
    const existing: CatalogProduct[] = [];
    const importResult = executeMasterMobileImport(existing, PAKISTAN_MOBILE_MASTER_SEED);

    assert.equal(importResult.addedCount, PAKISTAN_MOBILE_MASTER_SEED.length);
    for (const prod of importResult.importedProducts) {
      assert.equal(prod.category, 'Mobiles');
      assert.equal(prod.originalPrice, 0, 'Reference data must not have invented prices');
      assert.equal(prod.stock, 0, 'Reference data must not have purchasable stock');
      assert.equal(prod.ptaStatus, 'needs_verification');
      assert.equal(prod.isActive, false, 'Imported reference models must start inactive for Super Admin review');
    }
  });

  await t.test('3. Idempotent Duplicate Detection & Prevention: running import twice creates zero duplicates', () => {
    const existing: CatalogProduct[] = [];
    const firstImport = executeMasterMobileImport(existing, PAKISTAN_MOBILE_MASTER_SEED);
    assert.equal(firstImport.addedCount, PAKISTAN_MOBILE_MASTER_SEED.length);

    const secondImport = executeMasterMobileImport(firstImport.importedProducts, PAKISTAN_MOBILE_MASTER_SEED);
    assert.equal(secondImport.addedCount, 0, 'Second run must add 0 duplicate records');
    assert.equal(secondImport.skippedDuplicateCount, PAKISTAN_MOBILE_MASTER_SEED.length);
    assert.equal(secondImport.importedProducts.length, firstImport.importedProducts.length);
  });

  await t.test('4. Preview Import: accurately calculates discovered, new, and duplicate records', () => {
    const existing: CatalogProduct[] = [
      {
        id: 'existing-1',
        name: 'Samsung Galaxy S24 Ultra 12GB 256GB',
        description: 'Samsung Flagship',
        category: 'Mobiles',
        brand: 'Samsung',
        model: 'Galaxy S24 Ultra',
        originalPrice: 300000,
        stock: 5,
        imageUrls: [],
        videoUrls: [],
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const preview = previewMasterMobileImport(existing, PAKISTAN_MOBILE_MASTER_SEED);
    assert.equal(preview.totalDiscovered, PAKISTAN_MOBILE_MASTER_SEED.length);
    assert.equal(preview.duplicatesDetected, 1, 'Galaxy S24 Ultra should be detected as duplicate');
    assert.equal(preview.newRecordsToAdd, PAKISTAN_MOBILE_MASTER_SEED.length - 1);
  });

  await t.test('5. Copy Product Payload generation and validation', () => {
    const sampleRecord = PAKISTAN_MOBILE_MASTER_SEED[0];
    const payloadJson = getPakistanModelCopyPayload(sampleRecord);
    assert.ok(payloadJson.length > 0);

    const parsed = parsePakistanModelCopyPayload(payloadJson);
    assert.ok(parsed !== null);
    assert.equal(parsed?.brand, sampleRecord.brand);
    assert.equal(parsed?.model, sampleRecord.model);
    assert.equal(parsed?.modelNumber, sampleRecord.modelNumber);
    assert.equal(parsed?.version, '1.0');
    assert.equal(parsed?.verificationStatus, 'verified');
    assert.ok(parsed?.referenceCatalogId.includes('ref-pk-'));
  });

  await t.test('6. All 55 master models generate valid, parseable copy payloads with non-empty specs and verified/missing photo status', () => {
    assert.equal(PAKISTAN_MOBILE_MASTER_SEED.length, 55, 'Master catalog must contain exactly 55 models');
    for (const record of PAKISTAN_MOBILE_MASTER_SEED) {
      const json = getPakistanModelCopyPayload(record);
      const parsed = parsePakistanModelCopyPayload(json);
      assert.ok(parsed, `Failed to parse payload for ${record.brand} ${record.model}`);
      assert.equal(parsed.brand, record.brand);
      assert.equal(parsed.model, record.model);
      assert.equal(parsed.modelNumber, record.modelNumber);
      if (parsed.imageStatus === 'verified') {
        assert.ok(parsed.imageUrl.startsWith('http'), `Missing valid image URL for ${record.brand} ${record.model}`);
        assert.ok(parsed.galleryUrls.length > 0, `Missing gallery for ${record.brand} ${record.model}`);
      } else {
        assert.equal(parsed.imageStatus, 'image_missing');
        assert.equal(parsed.imageUrl, '');
      }
      assert.ok(parsed.sourceUrl.startsWith('http'), `Missing valid source URL for ${record.brand} ${record.model}`);
      assert.ok(parsed.ramVariants.length > 0);
      assert.ok(parsed.storageVariants.length > 0);
      // Ensure sale data is absent from master payloads
      assert.equal((parsed as any).originalPrice, undefined, 'Master payload must never contain sale price');
      assert.equal((parsed as any).stock, undefined, 'Master payload must never contain stock quantity');
    }
  });

  await t.test('7. Corrupted, incomplete, or manipulated payloads are safely rejected by parser', () => {
    assert.equal(parsePakistanModelCopyPayload(''), null);
    assert.equal(parsePakistanModelCopyPayload('invalid-json'), null);
    assert.equal(parsePakistanModelCopyPayload('{}'), null);
    assert.equal(parsePakistanModelCopyPayload(JSON.stringify({ brand: 'Samsung' })), null);
    assert.equal(parsePakistanModelCopyPayload(JSON.stringify({ brand: 'Samsung', model: 'S24' })), null); // missing modelNumber
  });

  await t.test('8. Image Authenticity & Original Photo Verification Audit: 55 models, 44 verified photos, 11 missing photos, 0 broken, 0 mismatched', () => {
    const report = generateCatalogAuditReport(PAKISTAN_MOBILE_MASTER_SEED);
    assert.equal(report.totalModels, 55, 'Total catalog count must equal exactly 55');
    assert.equal(report.originalPhotosVerifiedCount, 44, 'Exactly 44 models must have verified genuine manufacturer photography');
    assert.equal(report.missingPhotosCount, 11, 'Exactly 11 local/discontinued models must be cleanly classified as image_missing');
    assert.equal(report.brokenUrlsCount, 0, 'Zero broken URLs');
    assert.equal(report.mismatchedImagesCount, 0, 'Zero generic stock / mismatched images');
    assert.equal(Object.keys(report.byBrand).length, 25, 'Catalog must span 25 unique Pakistan-market brands');
  });
});
