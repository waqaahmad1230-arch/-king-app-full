import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, beforeEach, describe, it } from 'node:test';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  registerKingShopRoutes,
  type VerifiedUser,
} from '../server/kingShopBackend.ts';
import {
  isForbiddenStockOrAiImageUrl,
  MOBILE_MASTER_COLLECTION,
  CATALOG_PRODUCTS_COLLECTION,
  type MobileDiscoveryAdapter,
  type PhotoDiscoveryAdapter,
} from '../server/mobileDiscoveryBackend.ts';
import { PAKISTAN_MOBILE_MASTER_SEED } from '../server/pakistanMobileSeed.ts';

const SUPER_ADMIN_EMAIL = 'waqaahmad1230@gmail.com';

const TEST_USERS: Record<string, VerifiedUser> = {
  'token-customer': { uid: 'cust_1', email: 'customer@example.com', emailVerified: true, name: 'Customer' },
  'token-unverified-admin': { uid: 'fake_admin', email: SUPER_ADMIN_EMAIL, emailVerified: false, name: 'Unverified' },
  'token-admin': { uid: 'super_admin_uid', email: SUPER_ADMIN_EMAIL, emailVerified: true, name: 'KING Super Admin' },
};

class InMemoryFirestore {
  private collections = new Map<string, Map<string, Record<string, any>>>();
  private txQueue: Promise<any> = Promise.resolve();
  private autoIdCounter = 0;

  clear() {
    this.collections.clear();
  }

  getCollectionSnapshot(name: string) {
    return Array.from(this.getColMap(name).entries()).map(([id, data]) => ({
      id,
      data: structuredClone(data),
    }));
  }

  private getColMap(name: string): Map<string, Record<string, any>> {
    let col = this.collections.get(name);
    if (!col) {
      col = new Map();
      this.collections.set(name, col);
    }
    return col;
  }

  private makeSnap(id: string, data: Record<string, any> | undefined) {
    const cloned = data ? structuredClone(data) : undefined;
    return {
      id,
      exists: Boolean(cloned),
      data: () => cloned,
    };
  }

  doc(colName: string, id?: string) {
    const docId = id || `auto_${++this.autoIdCounter}`;
    const self = this;
    return {
      id: docId,
      path: `${colName}/${docId}`,
      _col: colName,
      async get() {
        return self.makeSnap(docId, self.getColMap(colName).get(docId));
      },
      async set(data: Record<string, any>, opts?: { merge?: boolean }) {
        const map = self.getColMap(colName);
        if (opts?.merge && map.has(docId)) {
          map.set(docId, { ...map.get(docId)!, ...structuredClone(data) });
        } else {
          map.set(docId, structuredClone(data));
        }
      },
      async update(data: Record<string, any>) {
        const map = self.getColMap(colName);
        if (!map.has(docId)) throw new Error(`NOT_FOUND: ${colName}/${docId}`);
        map.set(docId, { ...map.get(docId)!, ...structuredClone(data) });
      },
      async delete() {
        self.getColMap(colName).delete(docId);
      },
    };
  }

  collection(colName: string) {
    const self = this;
    const filters: Array<{ field: string; op: string; val: any }> = [];
    let limitCount: number | null = null;
    const queryObj: any = {
      doc(id?: string) {
        return self.doc(colName, id);
      },
      where(field: string, op: string, val: any) {
        filters.push({ field, op, val });
        return queryObj;
      },
      orderBy() {
        return queryObj;
      },
      limit(n: number) {
        limitCount = n;
        return queryObj;
      },
      async get() {
        const map = self.getColMap(colName);
        let items = Array.from(map.entries()).map(([id, data]) => ({
          id,
          data: structuredClone(data),
        }));
        for (const f of filters) {
          if (f.op === '==') items = items.filter((item) => item.data[f.field] === f.val);
        }
        if (limitCount !== null) items = items.slice(0, limitCount);
        return {
          size: items.length,
          docs: items.map((i) => self.makeSnap(i.id, i.data)),
        };
      },
    };
    return queryObj;
  }

  async runTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
    const run = async () => {
      let wrote = false;
      const staged: Array<() => void> = [];
      const self = this;

      const tx = {
        async get(ref: any) {
          if (wrote) {
            throw new Error('Firestore transactions require all reads before writes.');
          }
          return self.makeSnap(ref.id, self.getColMap(ref._col).get(ref.id));
        },
        set(ref: any, data: Record<string, any>, opts?: { merge?: boolean }) {
          wrote = true;
          staged.push(() => {
            const map = self.getColMap(ref._col);
            if (opts?.merge && map.has(ref.id)) {
              map.set(ref.id, { ...map.get(ref.id)!, ...structuredClone(data) });
            } else {
              map.set(ref.id, structuredClone(data));
            }
          });
        },
        update(ref: any, data: Record<string, any>) {
          wrote = true;
          staged.push(() => {
            const map = self.getColMap(ref._col);
            if (!map.has(ref.id)) throw new Error(`NOT_FOUND: ${ref.path}`);
            map.set(ref.id, { ...map.get(ref.id)!, ...structuredClone(data) });
          });
        },
        delete(ref: any) {
          wrote = true;
          staged.push(() => self.getColMap(ref._col).delete(ref.id));
        },
      };

      const res = await fn(tx);
      for (const apply of staged) apply();
      return res;
    };

    const next = this.txQueue.then(run, run);
    this.txQueue = next.catch(() => {});
    return next;
  }
}

describe('Live Global Mobile Search, Photo Verification & Master Sync Tests', () => {
  const db = new InMemoryFirestore();
  let server: http.Server;
  let baseUrl = '';
  let mockSearchHandler: MobileDiscoveryAdapter;
  let mockPhotoHandler: PhotoDiscoveryAdapter;

  before(async () => {
    const app = express();
    const authenticateFirebaseToken = (req: Request, res: Response, next: NextFunction) => {
      const auth = String(req.headers.authorization || '');
      const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
      const user = TEST_USERS[token];
      if (!user) {
        return res.status(401).json({ error: { message: 'Authentication required' } });
      }
      (req as any).user = user;
      next();
    };
    const requireSuperAdmin = (req: Request, res: Response, next: NextFunction) => {
      const user = (req as any).user as VerifiedUser | undefined;
      if (!user || user.email !== SUPER_ADMIN_EMAIL || user.emailVerified !== true) {
        return res.status(403).json({ error: { message: 'Super Admin required' } });
      }
      next();
    };
    const passThroughLimiter = (_req: Request, _res: Response, next: NextFunction) => next();

    registerKingShopRoutes(
      app,
      null,
      authenticateFirebaseToken,
      requireSuperAdmin,
      passThroughLimiter,
      {
        dbOverride: db as any,
        nowProvider: () => new Date('2026-12-09T02:00:00.000Z'),
        mobileDiscoveryAdapter: (params) => mockSearchHandler(params),
        photoDiscoveryAdapter: (params) => mockPhotoHandler(params),
      }
    );

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(() => {
    db.clear();
    mockSearchHandler = async ({ query, page }) => {
      if (/ZetaPhone/i.test(query)) {
        return {
          found: false,
          models: [],
          hasMore: false,
          groundingModel: 'gemini-4-hydrogen',
          sources: [],
          webSearchQueries: ['ZetaPhone Ultra 9999X'],
        };
      }
      if (/Dcode/i.test(query)) {
        return {
          found: true,
          models: [
            {
              brand: 'Dcode',
              model: 'Cygnal 3 Pro',
              series: 'Cygnal Series',
              modelNumber: 'DC-CYG3P',
              aliases: ['Cygnal 3'],
              ramVariants: ['6GB', '8GB'],
              storageVariants: ['128GB'],
              display: { size: '6.52 inches', type: 'IPS LCD', resolution: '720 x 1600' },
              processor: 'MediaTek Helio G37',
              gpu: 'PowerVR GE8320',
              rearCamera: '50MP + 2MP',
              frontCamera: '8MP',
              battery: '5000 mAh',
              charging: '18W wired',
              os: 'Android 13',
              network: '4G LTE / Dual SIM',
              launchYear: 2024,
              pakistanAvailability: 'official_launch',
              warranty: '1 Year Dcode Pakistan Official',
              officialSourceUrl: 'https://dcode.pk/cygnal-3-pro',
            },
          ],
          hasMore: false,
          groundingModel: 'gemini-4-hydrogen',
          sources: [{ title: 'Dcode Pakistan', uri: 'https://dcode.pk/cygnal-3-pro', domain: 'dcode.pk' }],
          webSearchQueries: ['Dcode Cygnal 3 Pro specs Pakistan'],
        };
      }
      if (page === 1) {
        return {
          found: true,
          models: [
            {
              brand: 'Samsung',
              model: 'Galaxy S25 Ultra',
              series: 'Galaxy S Series',
              modelNumber: 'SM-S938B',
              aliases: ['S25 Ultra', 'SM-S938B/DS'],
              ramVariants: ['12GB', '16GB'],
              storageVariants: ['256GB', '512GB', '1TB'],
              display: { size: '6.9 inches', type: 'Dynamic LTPO AMOLED 2X', resolution: '1440 x 3120' },
              processor: 'Snapdragon 8 Elite (3 nm)',
              gpu: 'Adreno 830',
              rearCamera: '200MP + 50MP + 50MP + 10MP',
              frontCamera: '12MP',
              battery: '5000 mAh',
              charging: '45W wired',
              os: 'Android 15',
              network: '5G / Dual SIM',
              launchYear: 2025,
              pakistanAvailability: 'official_launch',
              warranty: 'Needs Verification',
              officialSourceUrl: 'https://www.samsung.com/pk/smartphones/galaxy-s25-ultra/',
            },
          ],
          hasMore: true,
          groundingModel: 'gemini-4-hydrogen',
          sources: [
            {
              title: 'Samsung Pakistan Official Specs',
              uri: 'https://www.samsung.com/pk/smartphones/galaxy-s25-ultra/',
              domain: 'samsung.com',
            },
          ],
          webSearchQueries: ['Samsung Galaxy S25 Ultra specs SM-S938B'],
        };
      }
      return {
        found: true,
        models: [
          {
            brand: 'Samsung',
            model: 'Galaxy S25 Edge',
            series: 'Galaxy S Series',
            modelNumber: 'SM-S937B',
            aliases: ['S25 Edge'],
            ramVariants: ['12GB'],
            storageVariants: ['256GB', '512GB'],
            display: { size: '6.7 inches', type: 'Dynamic LTPO AMOLED 2X', resolution: '1440 x 3120' },
            processor: 'Snapdragon 8 Elite',
            rearCamera: '200MP + 12MP',
            frontCamera: '12MP',
            battery: '3900 mAh',
            os: 'Android 15',
            network: '5G',
            launchYear: 2025,
            pakistanAvailability: 'common_import',
          },
        ],
        hasMore: false,
        groundingModel: 'gemini-4-hydrogen',
        sources: [{ title: 'Samsung Newsroom', uri: 'https://news.samsung.com/s25-edge', domain: 'news.samsung.com' }],
        webSearchQueries: ['Samsung Galaxy S25 Edge specs'],
      };
    };

    mockPhotoHandler = async ({ brand, model }) => {
      if (brand === 'Dcode') {
        return {
          status: 'image_missing',
          imageUrl: '',
          galleryUrls: [],
          sourcePageUrl: '',
          sourceDomain: '',
          licenseStatus: 'none',
          licenseName: 'None',
          modelMatchStatus: 'unmatched',
          attributionText: 'Original Product Photo Not Available',
        };
      }
      return {
        status: 'verified',
        imageUrl: `https://upload.wikimedia.org/wikipedia/commons/sample-${model.replace(/\s+/g, '-').toLowerCase()}.jpg`,
        galleryUrls: [`https://upload.wikimedia.org/wikipedia/commons/sample-${model.replace(/\s+/g, '-').toLowerCase()}.jpg`],
        sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:SamplePhone.jpg',
        sourceDomain: 'commons.wikimedia.org',
        licenseStatus: 'creative_commons',
        licenseName: 'CC BY-SA 4.0',
        modelMatchStatus: 'exact_match',
        attributionText: 'Wikimedia Commons (CC BY-SA 4.0)',
      };
    };
  });

  it('enforces Super Admin authentication and emailVerified on all discovery routes', async () => {
    const r1 = await fetch(`${baseUrl}/api/shop/admin/mobile-master/catalog`);
    assert.equal(r1.status, 401);

    const r2 = await fetch(`${baseUrl}/api/shop/admin/mobile-discovery/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-customer' },
      body: JSON.stringify({ query: 'Samsung S25 Ultra' }),
    });
    assert.equal(r2.status, 403);

    const r3 = await fetch(`${baseUrl}/api/shop/admin/mobile-discovery/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-unverified-admin' },
      body: JSON.stringify({ brand: 'Samsung', model: 'Galaxy S25 Ultra' }),
    });
    assert.equal(r3.status, 403);
  });

  it('discovers models beyond 55 local seed, supports pagination, and preserves 55 canonical seed count', async () => {
    const res1 = await fetch(`${baseUrl}/api/shop/admin/mobile-discovery/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-admin' },
      body: JSON.stringify({ query: 'Samsung Galaxy S25', page: 1 }),
    });
    assert.equal(res1.status, 200);
    const data1 = await res1.json();
    assert.equal(data1.ok, true);
    assert.equal(data1.providerStatus, 'ok');
    assert.equal(data1.liveDiscoveryResults.length, 1);
    assert.equal(data1.liveDiscoveryResults[0].model, 'Galaxy S25 Ultra');
    assert.equal(data1.liveDiscoveryResults[0].catalogOrigin, 'live_web_discovery');
    assert.equal(data1.liveDiscoveryResults[0].imageStatus, 'verified');
    assert.equal(data1.liveDiscoveryResults[0].imageAttribution.licenseStatus, 'creative_commons');
    assert.equal(data1.hasMore, true);

    // Page 2 pagination with excludeModels
    const res2 = await fetch(`${baseUrl}/api/shop/admin/mobile-discovery/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-admin' },
      body: JSON.stringify({
        query: 'Samsung Galaxy S25',
        page: 2,
        excludeModels: ['Samsung Galaxy S25 Ultra'],
      }),
    });
    assert.equal(res2.status, 200);
    const data2 = await res2.json();
    assert.equal(data2.liveDiscoveryResults.length, 1);
    assert.equal(data2.liveDiscoveryResults[0].model, 'Galaxy S25 Edge');
    assert.equal(data2.hasMore, false);
  });

  it('returns honest no_results for nonexistent models and surfaces 429 quota failures without fake fallbacks', async () => {
    const rMissing = await fetch(`${baseUrl}/api/shop/admin/mobile-discovery/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-admin' },
      body: JSON.stringify({ query: 'ZetaPhone Ultra 9999X', page: 1 }),
    });
    assert.equal(rMissing.status, 200);
    const missingData = await rMissing.json();
    assert.equal(missingData.providerStatus, 'no_results');
    assert.equal(missingData.liveDiscoveryResults.length, 0);

    // Quota error when zero local matches
    mockSearchHandler = async () => {
      throw Object.assign(new Error('RESOURCE_EXHAUSTED'), { status: 429 });
    };
    const rQuota = await fetch(`${baseUrl}/api/shop/admin/mobile-discovery/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-admin' },
      body: JSON.stringify({ query: 'Dcode Cygnal 3 Pro', page: 1 }),
    });
    assert.equal(rQuota.status, 429);
    const quotaJson = await rQuota.json();
    assert.equal(quotaJson.providerStatus, 'quota_exceeded');
    assert.equal(quotaJson.liveDiscoveryResults.length, 0);

    // Quota error when local 55 match exists still reports quota_exceeded honestly alongside localMatches
    const rLocalWithQuota = await fetch(`${baseUrl}/api/shop/admin/mobile-discovery/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-admin' },
      body: JSON.stringify({ query: 'Samsung Galaxy S24 Ultra', page: 1 }),
    });
    assert.equal(rLocalWithQuota.status, 200);
    const localWithQuotaJson = await rLocalWithQuota.json();
    assert.equal(localWithQuotaJson.providerStatus, 'quota_exceeded');
    assert.ok(localWithQuotaJson.localMatches.length >= 1);
    assert.equal(localWithQuotaJson.liveDiscoveryResults.length, 0);
  });

  it('blocks stock/AI image URLs and marks unmatched Pakistani local model photos honestly as image_missing', async () => {
    assert.equal(isForbiddenStockOrAiImageUrl('https://images.unsplash.com/photo-123.jpg'), true);
    assert.equal(isForbiddenStockOrAiImageUrl('https://images.pexels.com/photos/123.jpg'), true);
    assert.equal(isForbiddenStockOrAiImageUrl('https://fal.media/files/abc.png'), true);
    assert.equal(isForbiddenStockOrAiImageUrl('data:image/png;base64,AAAA'), true);
    assert.equal(isForbiddenStockOrAiImageUrl('https://res.cloudinary.com/xb0o3xwi/image/upload/v1/phone.jpg'), false);

    // Approve endpoint rejects Unsplash image URLs
    const badApprove = await fetch(`${baseUrl}/api/shop/admin/mobile-discovery/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-admin' },
      body: JSON.stringify({
        brand: 'Dcode',
        model: 'Cygnal 3 Pro',
        modelNumber: 'DC-CYG3P',
        imageUrl: 'https://images.unsplash.com/photo-1580910051074-3eb694886505?w=800',
      }),
    });
    assert.equal(badApprove.status, 400);

    // Live search for Dcode returns image_missing without fake photo
    const res = await fetch(`${baseUrl}/api/shop/admin/mobile-discovery/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-admin' },
      body: JSON.stringify({ query: 'Dcode Cygnal', page: 1 }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.liveDiscoveryResults.length, 1);
    assert.equal(data.liveDiscoveryResults[0].imageStatus, 'image_missing');
    assert.equal(data.liveDiscoveryResults[0].imageUrl, '');
  });

  it('approves discovered model into Permanent Master Catalog, syncs ONE inactive draft to KING SHOP, and is idempotent', async () => {
    const searchRes = await fetch(`${baseUrl}/api/shop/admin/mobile-discovery/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-admin' },
      body: JSON.stringify({ query: 'Samsung Galaxy S25 Ultra', page: 1 }),
    });
    const searchData = await searchRes.json();
    const discovered = searchData.liveDiscoveryResults[0];

    // First Approval
    const approveRes1 = await fetch(`${baseUrl}/api/shop/admin/mobile-discovery/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-admin' },
      body: JSON.stringify(discovered),
    });
    assert.equal(approveRes1.status, 200);
    const approve1 = await approveRes1.json();
    assert.equal(approve1.ok, true);
    assert.equal(approve1.masterSaved, true);
    assert.equal(approve1.alreadyInMaster, false);
    assert.equal(approve1.shopSyncAction, 'created_draft');
    assert.equal(approve1.updatedTotalMasterCount, PAKISTAN_MOBILE_MASTER_SEED.length + 1);

    // Inspect persisted Master & KING SHOP Draft in Firestore
    const masterDocs = db.getCollectionSnapshot(MOBILE_MASTER_COLLECTION);
    assert.equal(masterDocs.length, 1);
    assert.equal(masterDocs[0].data.model, 'Galaxy S25 Ultra');

    const shopDocs = db.getCollectionSnapshot(CATALOG_PRODUCTS_COLLECTION);
    assert.equal(shopDocs.length, 1);
    assert.equal(shopDocs[0].data.category, 'Mobiles');
    assert.equal(shopDocs[0].data.isActive, false);
    assert.equal(shopDocs[0].data.originalPrice, 0);
    assert.equal(shopDocs[0].data.stock, 0);
    assert.equal(shopDocs[0].data.ptaStatus, 'needs_verification');
    assert.equal(shopDocs[0].data.condition, 'needs_verification');
    assert.equal(shopDocs[0].data.referenceCatalogId, approve1.masterId);

    // Re-approving the exact same model is idempotent -> 0 duplicates
    const approveRes2 = await fetch(`${baseUrl}/api/shop/admin/mobile-discovery/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-admin' },
      body: JSON.stringify(discovered),
    });
    assert.equal(approveRes2.status, 200);
    const approve2 = await approveRes2.json();
    assert.equal(approve2.alreadyInMaster, true);
    assert.equal(approve2.masterSaved, false);
    assert.equal(approve2.shopSyncAction, 'already_synced');
    assert.equal(db.getCollectionSnapshot(MOBILE_MASTER_COLLECTION).length, 1);
    assert.equal(db.getCollectionSnapshot(CATALOG_PRODUCTS_COLLECTION).length, 1);

    // GET Master Catalog returns 55 seed + 1 permanent = 56 across reloads
    const catRes = await fetch(`${baseUrl}/api/shop/admin/mobile-master/catalog`, {
      headers: { Authorization: 'Bearer token-admin' },
    });
    assert.equal(catRes.status, 200);
    const catData = await catRes.json();
    assert.equal(catData.localSeedCount, 55);
    assert.equal(catData.permanentMasterCount, 1);
    assert.equal(catData.totalMasterCount, 56);
    assert.equal(catData.models.length, 56);
    const syncedModel = catData.models.find((m: any) => m.masterId === approve1.masterId);
    assert.ok(syncedModel);
    assert.equal(syncedModel.catalogOrigin, 'permanent_master');
    assert.equal(syncedModel.duplicateStatus.isInKingShop, true);
  });
});
