import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { registerKingShopRoutes, type VerifiedUser } from '../server/kingShopBackend.ts';
import WebCarouselPageView from '../src/components/WebCarouselPageView.tsx';
import {
  MAX_COMPANY_BRAND_BANNER_PHOTOS,
  MAX_FULL_IMAGE_SCREEN_ITEMS,
  clampMiniPlayerPosition,
  createDefaultWebCarouselSystemState,
  createSectionTemplate,
  filterPublishedWebCarouselState,
  resolveActiveBrandBannerSlides,
  sanitizeBrandCover,
  sanitizeWebCarouselPage,
  sanitizeWebCarouselSystemState,
} from '../src/utils/webCarousel.ts';
import type { WebFullImageScreenSection, WebPageSectionType } from '../src/types/webCarousel.ts';

const SUPER_ADMIN_EMAIL = 'waqaahmad1230@gmail.com';

function createInMemoryFirestore() {
  const store = new Map<string, Map<string, Record<string, any>>>();

  const ensureCollection = (name: string) => {
    if (!store.has(name)) {
      store.set(name, new Map());
    }
    return store.get(name)!;
  };

  return {
    reset() {
      store.clear();
    },
    getCollectionMap(name: string) {
      return ensureCollection(name);
    },
    collection(collectionName: string) {
      const col = ensureCollection(collectionName);
      return {
        async get() {
          const docs = Array.from(col.entries()).map(([id, data]) => ({
            id,
            exists: true,
            data: () => structuredClone(data),
          }));
          return { docs, size: docs.length };
        },
        doc(docId: string) {
          return {
            id: docId,
            async get() {
              const found = col.get(docId);
              return {
                id: docId,
                exists: Boolean(found),
                data: () => (found ? structuredClone(found) : undefined),
              };
            },
            async set(data: Record<string, any>) {
              col.set(docId, structuredClone(data));
            },
            async update(data: Record<string, any>) {
              const existing = col.get(docId) || {};
              col.set(docId, { ...existing, ...structuredClone(data) });
            },
            async delete() {
              col.delete(docId);
            },
          };
        },
      };
    },
  };
}

describe('KING SHOP Web-Style Carousel & Landing Page System', () => {
  const db = createInMemoryFirestore();
  let server: http.Server;
  let baseUrl = '';

  const tokenUsers: Record<string, VerifiedUser> = {
    'super-admin-token': {
      uid: 'uid_super_admin',
      email: SUPER_ADMIN_EMAIL,
      emailVerified: true,
      name: 'Super Admin',
    },
    'unverified-super-admin-token': {
      uid: 'uid_unverified_admin',
      email: SUPER_ADMIN_EMAIL,
      emailVerified: false,
      name: 'Unverified Admin',
    },
    'customer-token': {
      uid: 'uid_customer',
      email: 'customer@example.com',
      emailVerified: true,
      name: 'Customer User',
    },
  };

  before(async () => {
    const app = express();
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.path === '/api/shop/admin/web-carousels') return next();
      return express.json({ limit: '16kb' })(req, res, next);
    });

    const authenticateFirebaseToken = (req: Request, res: Response, next: NextFunction) => {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: { message: 'Authentication required' } });
      }
      const token = authHeader.slice('Bearer '.length).trim();
      const user = tokenUsers[token];
      if (!user) {
        return res.status(401).json({ error: { message: 'Invalid token' } });
      }
      (req as any).user = user;
      return next();
    };

    const requireSuperAdmin = (req: Request, res: Response, next: NextFunction) => {
      const caller = (req as any).user as VerifiedUser | undefined;
      if (!caller || caller.email !== SUPER_ADMIN_EMAIL || caller.emailVerified !== true) {
        return res.status(403).json({ error: { message: 'Verified Super Admin privileges required' } });
      }
      return next();
    };

    registerKingShopRoutes(
      app,
      null,
      authenticateFirebaseToken,
      requireSuperAdmin,
      (_req, _res, next) => next(),
      {
        dbOverride: db as any,
        nowProvider: () => new Date('2026-06-15T10:00:00.000Z'),
      }
    );

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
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
    db.reset();
  });

  it('supports all 9 flexible custom section types and sanitizes blob/unsafe URLs', () => {
    const sectionTypes: WebPageSectionType[] = [
      'image',
      'video',
      'image_text',
      'video_text',
      'heading_description',
      'promo_banner',
      'horizontal_carousel',
      'photo_gallery',
      'custom_content',
    ];
    const sections = sectionTypes.map((type, idx) => createSectionTemplate(type, idx + 1));
    assert.equal(sections.length, 9);

    const sanitized = sanitizeWebCarouselSystemState({
      carousels: [
        {
          id: 'c1',
          title: 'Test Carousel',
          displayOrder: 1,
          isVisible: true,
          isPublished: true,
          autoSlide: false,
          items: [
            {
              id: 'i1',
              carouselId: 'c1',
              title: 'Card 1',
              thumbnailUrl: 'blob:http://localhost:3000/abc',
              order: 1,
              isVisible: true,
              isPublished: true,
              pageId: 'p1',
            },
          ],
        },
      ],
      pages: [
        {
          id: 'p1',
          title: 'Page 1',
          isPublished: true,
          brandCover: {
            companyName: 'KING',
            heading: 'Hero',
            imageUrl: 'javascript:alert(1)',
            overlayOpacity: 2.5,
          },
          sections: [
            ...sections,
            {
              id: 'bad_gal',
              type: 'photo_gallery',
              order: 10,
              isVisible: true,
              isPublished: true,
              title: 'Gallery',
              description: '',
              images: [
                { id: 'b1', url: 'blob:http://localhost/tmp', title: 'Bad', description: '' },
                { id: 'g1', url: 'https://res.cloudinary.com/xb0o3xwi/image/upload/v1/ok.jpg', title: 'Good', description: 'Clean' },
              ],
            },
          ],
        },
      ],
    });

    assert.equal(sanitized.carousels[0].items[0].thumbnailUrl, '');
    assert.equal(sanitized.pages[0].brandCover.imageUrl, '');
    assert.equal(sanitized.pages[0].brandCover.overlayOpacity, 0.9);
    const galSection = sanitized.pages[0].sections.find((s) => s.id === 'bad_gal');
    assert.ok(galSection && galSection.type === 'photo_gallery');
    assert.equal(galSection.images.length, 1);
    assert.equal(galSection.images[0].id, 'g1');
  });

  it('filters hidden/unpublished carousels, items, pages, and sections while preserving display order', () => {
    const base = createDefaultWebCarouselSystemState();
    const extraPage = structuredClone(base.pages[0]);
    extraPage.id = 'page_draft';
    extraPage.isPublished = false;

    const visiblePage = structuredClone(base.pages[0]);
    visiblePage.id = 'page_live';
    visiblePage.sections = [
      { ...createSectionTemplate('heading_description', 1), id: 's_live', isVisible: true, isPublished: true },
      { ...createSectionTemplate('image', 2), id: 's_hidden', isVisible: false, isPublished: true },
      { ...createSectionTemplate('promo_banner', 3), id: 's_draft', isVisible: true, isPublished: false },
    ];

    const filtered = filterPublishedWebCarouselState({
      updatedAt: base.updatedAt,
      pages: [visiblePage, extraPage],
      carousels: [
        {
          ...base.carousels[0],
          id: 'c_second',
          displayOrder: 2,
          items: [
            { ...base.carousels[0].items[0], id: 'it_live', pageId: 'page_live', order: 1, isVisible: true, isPublished: true },
            { ...base.carousels[0].items[0], id: 'it_draft_page', pageId: 'page_draft', order: 2, isVisible: true, isPublished: true },
            { ...base.carousels[0].items[0], id: 'it_hidden', pageId: 'page_live', order: 3, isVisible: false, isPublished: true },
          ],
        },
        {
          ...base.carousels[0],
          id: 'c_hidden',
          displayOrder: 1,
          isVisible: false,
        },
      ],
    });

    assert.equal(filtered.carousels.length, 1);
    assert.equal(filtered.carousels[0].id, 'c_second');
    assert.equal(filtered.carousels[0].items.map((i) => i.id).join(','), 'it_live');
    assert.equal(filtered.pages.length, 1);
    assert.equal(filtered.pages[0].sections.map((s) => s.id).join(','), 's_live');
  });

  it('clamps draggable floating mini-player position strictly inside safe viewport boundaries', () => {
    const clampedTopLeft = clampMiniPlayerPosition({
      x: -50,
      y: -10,
      playerWidth: 276,
      playerHeight: 196,
      viewportWidth: 390,
      viewportHeight: 844,
    });
    assert.equal(clampedTopLeft.x, 12);
    assert.equal(clampedTopLeft.y, 68);

    const clampedBottomRight = clampMiniPlayerPosition({
      x: 999,
      y: 999,
      playerWidth: 276,
      playerHeight: 196,
      viewportWidth: 390,
      viewportHeight: 844,
    });
    assert.equal(clampedBottomRight.x, 390 - 276 - 12);
    assert.equal(clampedBottomRight.y, 844 - 196 - 84);
  });

  it('normalizes Brand Cover alignment, fit, height, and visibility options cleanly', () => {
    const cover = sanitizeBrandCover({
      companyName: 'TEST BRAND',
      heading: 'Launch Banner',
      bannerHeight: 'hero',
      imageFit: 'contain',
      imagePosition: 'top',
      textAlign: 'center',
      textPlacement: 'center',
      showCompanyName: false,
      ctaActionType: 'whatsapp',
      ctaDestination: 'Order details',
    });
    assert.equal(cover.bannerHeight, 'hero');
    assert.equal(cover.imageFit, 'contain');
    assert.equal(cover.imagePosition, 'top');
    assert.equal(cover.textAlign, 'center');
    assert.equal(cover.textPlacement, 'center');
    assert.equal(cover.showCompanyName, false);
    assert.equal(cover.ctaActionType, 'whatsapp');
  });

  it('enforces Super Admin RBAC and blob rejection on /api/shop/admin/web-carousels', async () => {
    const unauthRes = await fetch(`${baseUrl}/api/shop/admin/web-carousels`);
    assert.equal(unauthRes.status, 401);

    const customerRes = await fetch(`${baseUrl}/api/shop/admin/web-carousels`, {
      headers: { Authorization: 'Bearer customer-token' },
    });
    assert.equal(customerRes.status, 403);

    const unverifiedRes = await fetch(`${baseUrl}/api/shop/admin/web-carousels`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer unverified-super-admin-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(createDefaultWebCarouselSystemState()),
    });
    assert.equal(unverifiedRes.status, 403);

    const blobPayload = createDefaultWebCarouselSystemState();
    blobPayload.carousels[0].items[0].thumbnailUrl = 'blob:https://example.com/temp-id';
    const blobRejectRes = await fetch(`${baseUrl}/api/shop/admin/web-carousels`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer super-admin-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(blobPayload),
    });
    assert.equal(blobRejectRes.status, 400);
  });

  it('saves verified Super Admin configuration, records audit log, and exposes published-only public feed', async () => {
    const initialPublic = await fetch(`${baseUrl}/api/shop/web-carousels`).then((r) => r.json());
    assert.equal(initialPublic.success, true);
    assert.equal(initialPublic.source, 'default');
    assert.ok(initialPublic.data.carousels.length >= 1);

    const nextState = createDefaultWebCarouselSystemState();
    const draftCarousel = structuredClone(nextState.carousels[0]);
    draftCarousel.id = 'wc_hidden_draft';
    draftCarousel.title = 'Internal Draft Carousel';
    draftCarousel.isPublished = false;
    nextState.carousels.push(draftCarousel);

    const putRes = await fetch(`${baseUrl}/api/shop/admin/web-carousels`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer super-admin-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(nextState),
    });
    assert.equal(putRes.status, 200);
    const putJson = await putRes.json();
    assert.equal(putJson.success, true);
    assert.equal(putJson.data.carousels.length, 2);

    const publicAfter = await fetch(`${baseUrl}/api/shop/web-carousels`).then((r) => r.json());
    assert.equal(publicAfter.source, 'firestore');
    assert.equal(publicAfter.data.carousels.length, 1);
    assert.equal(publicAfter.data.carousels[0].id, 'wc_brand_experiences');

    const adminAfter = await fetch(`${baseUrl}/api/shop/admin/web-carousels`, {
      headers: { Authorization: 'Bearer super-admin-token' },
    }).then((r) => r.json());
    assert.equal(adminAfter.source, 'firestore');
    assert.equal(adminAfter.data.carousels.length, 2);

    const auditEntries = Array.from(db.getCollectionMap('king_shop_admin_audit').values());
    assert.equal(auditEntries.some((entry) => entry.action === 'web_carousels_updated'), true);
  });

  it('preserves existing KING SHOP storefront components and Super Admin sections cleanly', () => {
    const catalogSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CatalogView.tsx'),
      'utf8'
    );
    const adminSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SecretAdminPanel.tsx'),
      'utf8'
    );
    const pageViewSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/WebCarouselPageView.tsx'),
      'utf8'
    );

    assert.match(catalogSource, /KingSpecialOffersCarousel/);
    assert.match(catalogSource, /KingMobileTypesCarousel/);
    assert.match(catalogSource, /WebCarouselsSection/);
    assert.match(catalogSource, /WebCarouselPageView/);
    assert.match(catalogSource, /handleBackFromWebCarouselPage/);

    assert.match(adminSource, /WebCarouselAdminSection/);
    assert.match(adminSource, /MobileCatalogAdminSection/);
    assert.match(adminSource, /SpecialOffersAdminSection/);
    assert.match(adminSource, /CatalogAdminSection/);

    // Ensure no window.open / window.alert in the new page view
    assert.doesNotMatch(pageViewSource, /window\.open\(/);
    assert.doesNotMatch(pageViewSource, /window\.alert\(/);
  });

  it('renders Featured Editions horizontal carousel with full-box cover images, one shared description above, and no repeated per-card captions', () => {
    const sampleState = createDefaultWebCarouselSystemState();
    const flagshipPage = sampleState.pages[0];
    // Add an item with a destination URL to verify link preservation
    const carouselSection = flagshipPage.sections.find((s) => s.type === 'horizontal_carousel');
    assert.ok(carouselSection && carouselSection.type === 'horizontal_carousel');
    carouselSection.items[0].ctaUrl = 'https://example.com/studio-pro';

    const markup = renderToStaticMarkup(
      React.createElement(WebCarouselPageView, {
        page: flagshipPage,
        onBack: () => {},
      })
    );

    const sectionMatch = markup.match(
      /<section[^>]*>(?:(?!<\/section>)[\s\S])*?Featured Editions[\s\S]*?<\/section>/
    );
    assert.ok(sectionMatch, 'Expected Featured Editions section in rendered markup');
    const featuredSectionMarkup = sectionMatch[0];

    // One shared heading & one shared description above the carousel
    const headings = featuredSectionMarkup.match(/<h3[^>]*>[\s\S]*?<\/h3>/g) || [];
    const descriptions = featuredSectionMarkup.match(/<p[^>]*>[\s\S]*?<\/p>/g) || [];
    assert.equal(headings.length, 1);
    assert.match(headings[0], />Featured Editions</);
    assert.equal(descriptions.length, 1);
    assert.match(descriptions[0], />Swipe through flagship finishes &amp; kits</);

    // Every horizontal card fills its full box (object-cover object-center) with consistent aspect-[4/3]
    assert.match(featuredSectionMarkup, /overflow-x-auto snap-x snap-mandatory/);
    const cards = featuredSectionMarkup.match(/data-horizontal-carousel-card="true"/g) || [];
    assert.equal(cards.length, carouselSection.items.length);
    const cardBoxes = featuredSectionMarkup.match(/aspect-\[4\/3\][^"]*overflow-hidden/g) || [];
    assert.equal(cardBoxes.length, carouselSection.items.length);
    const fullBoxImgs =
      featuredSectionMarkup.match(/class="block w-full h-full object-cover object-center[^"]*"/g) || [];
    assert.equal(fullBoxImgs.length, carouselSection.items.length);

    // Preserves overlaid badge and link on item with ctaUrl while removing repeated card titles/subtitles below cards
    assert.match(featuredSectionMarkup, />Flagship</);
    assert.match(featuredSectionMarkup, /href="https:\/\/example\.com\/studio-pro"/);
    assert.doesNotMatch(featuredSectionMarkup, /<h4/);
    assert.doesNotMatch(featuredSectionMarkup, />Studio Monitor Pro</);
    assert.doesNotMatch(featuredSectionMarkup, /Lossless wired \+ Bluetooth 5\.4 wireless/);
    assert.doesNotMatch(featuredSectionMarkup, />Everyday Travel Case</);
    assert.doesNotMatch(featuredSectionMarkup, /Crushproof shell/);
    assert.doesNotMatch(featuredSectionMarkup, />Minimalist Desk Dock</);
    assert.doesNotMatch(featuredSectionMarkup, /Weighted aluminum stand/);
  });

  it('renders WebCarouselPageView as a continuous web page without outer section card wrappers while preserving Brand Cover, Mini-Player, and Photo Gallery', () => {
    const sampleState = createDefaultWebCarouselSystemState();
    const basePage = sampleState.pages[0];
    // Ensure page includes auto-aspect image, video, photo gallery, custom_content, and promo_banner
    const combinedPage = {
      ...basePage,
      sections: [
        ...basePage.sections,
        {
          id: 'sec_auto_img',
          type: 'image' as const,
          order: 10,
          isVisible: true,
          isPublished: true,
          backgroundColor: '#FFFFFF',
          textColor: '#0F172A',
          imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80',
          alt: 'Natural aspect visual',
          caption: 'Natural aspect caption',
          aspectRatio: 'auto' as const,
          fullWidth: true,
        },
        {
          id: 'sec_custom_flow',
          type: 'custom_content' as const,
          order: 11,
          isVisible: true,
          isPublished: true,
          backgroundColor: '#FFFFFF',
          textColor: '#0F172A',
          eyebrow: 'Studio Craft',
          heading: 'Continuous Editorial Story',
          body: 'Direct webpage typography without outer boxed cards.',
          backgroundImageUrl: '',
          accentColor: '#1D4ED8',
          padding: 'comfortable' as const,
          ctaText: 'Browse Shop',
          ctaUrl: '',
        },
      ],
    };

    const markup = renderToStaticMarkup(
      React.createElement(WebCarouselPageView, {
        page: combinedPage,
        onBack: () => {},
      })
    );

    // Brand Cover stays first and top return bar (Back / Studio / Shop) is omitted
    assert.match(markup, /aria-label="Brand Cover Hero Banner"/);
    assert.doesNotMatch(markup, /Back to KING SHOP/);
    assert.doesNotMatch(markup, />Shop</);
    // Zero rounded-3xl card containers anywhere in WebCarouselPageView
    assert.doesNotMatch(markup, /rounded-3xl/);

    // Super Admin preview mode still retains Close Preview control
    const previewMarkup = renderToStaticMarkup(
      React.createElement(WebCarouselPageView, {
        page: combinedPage,
        isPreviewMode: true,
        onBack: () => {},
      })
    );
    assert.match(previewMarkup, /Close Preview/);

    // Every <section> tag itself has no outer card border/shadow classes
    const sectionOpenTags = markup.match(/<section[^>]*>/g) || [];
    assert.ok(sectionOpenTags.length >= 6);
    for (const tag of sectionOpenTags) {
      assert.doesNotMatch(tag, /border-slate-200/);
      assert.doesNotMatch(tag, /shadow-sm/);
      assert.doesNotMatch(tag, /shadow-md/);
    }

    // Preserves auto-aspect direct image, video Mini-Player, and Photo Gallery controls
    assert.match(markup, /class="w-full h-auto block"/);
    assert.match(markup, /Mini-Player/);
    assert.match(markup, /Save Image/);
    assert.match(markup, /Save Link/);
  });

  it('manages up to 5 Company Brand Banner photos with enable/order/sanitization and fallback', () => {
    const cover = sanitizeBrandCover({
      companyName: 'KING FLAGSHIP',
      heading: 'Multi-Slide Hero',
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/fallback.jpg',
      bannerPhotos: [
        { id: 'b2', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/slide2.jpg', order: 2, enabled: true, objectPosition: 'top' },
        { id: 'b_bad', imageUrl: 'blob:http://localhost/temp-banner', order: 1, enabled: true },
        { id: 'b1', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/slide1.jpg', order: 1, enabled: true },
        { id: 'b3', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/slide3.jpg', order: 3, enabled: false },
        { id: 'b4', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/slide4.jpg', order: 4, enabled: true },
        { id: 'b5', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/slide5.jpg', order: 5, enabled: true },
        { id: 'b6', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/slide6.jpg', order: 6, enabled: true },
      ],
    });

    assert.equal(cover.bannerPhotos?.length, MAX_COMPANY_BRAND_BANNER_PHOTOS);
    assert.equal(cover.bannerPhotos?.map((p) => p.id).join(','), 'b1,b2,b3,b4,b5');
    assert.equal(cover.imageUrl, 'https://res.cloudinary.com/demo/image/upload/v1/fallback.jpg');

    const activeSlides = resolveActiveBrandBannerSlides(cover, 'Multi-Slide Hero');
    assert.equal(activeSlides.map((s) => s.id).join(','), 'b1,b2,b4,b5');
    assert.equal(activeSlides[1].objectPosition, 'top');

    const legacyOnly = sanitizeBrandCover({
      heading: 'Single Legacy Cover',
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/legacy.jpg',
      bannerPhotos: [{ id: 'disabled_only', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/off.jpg', order: 1, enabled: false }],
    });
    const fallbackSlides = resolveActiveBrandBannerSlides(legacyOnly);
    assert.equal(fallbackSlides.length, 1);
    assert.equal(fallbackSlides[0].id, 'brand_cover_primary');
  });

  it('renders only ONE active Company Brand Banner slide with smooth fade transition, static single-photo mode, and 4-second visibility/reduced-motion handling', () => {
    const sampleState = createDefaultWebCarouselSystemState();
    const basePage = structuredClone(sampleState.pages[0]);

    // 4 enabled + 1 disabled slides
    basePage.brandCover.bannerPhotos = [
      { id: 's1', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/b1.jpg', order: 1, enabled: true, alt: 'Banner 1' },
      { id: 's2', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/b2.jpg', order: 2, enabled: true, alt: 'Banner 2' },
      { id: 's3', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/b3.jpg', order: 3, enabled: false, alt: 'Banner 3 Disabled' },
      { id: 's4', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/b4.jpg', order: 4, enabled: true, alt: 'Banner 4' },
      { id: 's5', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/b5.jpg', order: 5, enabled: true, alt: 'Banner 5' },
    ];

    const multiMarkup = renderToStaticMarkup(
      React.createElement(WebCarouselPageView, { page: basePage, onBack: () => {} })
    );
    const activeSlides = multiMarkup.match(/data-brand-banner-slide="true"[^>]*data-active="true"/g) || [];
    const inactiveSlides = multiMarkup.match(/data-brand-banner-slide="true"[^>]*data-active="false"/g) || [];
    assert.equal(activeSlides.length, 1);
    assert.equal(inactiveSlides.length, 3);
    assert.match(multiMarkup, /transition-opacity duration-700 ease-in-out/);
    assert.doesNotMatch(multiMarkup, /Banner 3 Disabled/);
    // Preserves existing Company Brand Cover heading & CTA overlay
    assert.match(multiMarkup, /Precision Sound &amp; Everyday Tech/);
    assert.match(multiMarkup, /Explore Collection/);

    // Single photo mode renders statically without unnecessary transition animation
    const singlePage = structuredClone(basePage);
    singlePage.brandCover.bannerPhotos = [
      { id: 'only1', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/only1.jpg', order: 1, enabled: true, alt: 'Single Banner' },
    ];
    const singleMarkup = renderToStaticMarkup(
      React.createElement(WebCarouselPageView, { page: singlePage, onBack: () => {} })
    );
    assert.equal((singleMarkup.match(/data-brand-banner-slide="true"/g) || []).length, 1);
    assert.doesNotMatch(singleMarkup, /transition-opacity duration-700/);

    const pageViewSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/WebCarouselPageView.tsx'),
      'utf8'
    );
    assert.match(pageViewSource, /4000/);
    assert.match(pageViewSource, /visibilitychange/);
    assert.match(pageViewSource, /prefers-reduced-motion: reduce/);
  });

  it('caps Full Image Screen to 4 independent full-screen sections and renders them edge-to-edge in configured order without cards or modals', () => {
    const sanitizedPage = sanitizeWebCarouselPage({
      id: 'page_full_screens',
      title: 'Full Screen Lookbook',
      isPublished: true,
      brandCover: {
        companyName: 'KING',
        heading: 'Lookbook Hero',
        bannerPhotos: [
          { id: 'banner_only', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/banner.jpg', order: 1, enabled: true },
        ],
      },
      sections: [
        { ...createSectionTemplate('heading_description', 1), id: 'sec_intro', heading: 'First Heading' },
        { ...createSectionTemplate('full_image_screen', 2), id: 'fs_1', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/fs1.jpg', alt: 'Full Screen One', objectFit: 'cover', objectPosition: 'top' },
        { ...createSectionTemplate('video', 3), id: 'sec_mid_video', title: 'Middle Video' },
        { ...createSectionTemplate('full_image_screen', 4), id: 'fs_2', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/fs2.jpg', alt: 'Full Screen Two', objectFit: 'contain', objectPosition: 'center' },
        { ...createSectionTemplate('full_image_screen', 5), id: 'fs_3', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/fs3.jpg', alt: 'Full Screen Three' },
        { ...createSectionTemplate('full_image_screen', 6), id: 'fs_4', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/fs4.jpg', alt: 'Full Screen Four' },
        { ...createSectionTemplate('full_image_screen', 7), id: 'fs_5_over_cap', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/fs5.jpg', alt: 'Full Screen Five' },
      ],
    });

    assert.ok(sanitizedPage);
    const fullScreenSections = sanitizedPage.sections.filter((s) => s.type === 'full_image_screen');
    assert.equal(fullScreenSections.length, MAX_FULL_IMAGE_SCREEN_ITEMS);
    assert.equal(fullScreenSections.some((s) => s.id === 'fs_5_over_cap'), false);
    // Independent from Brand Banner
    assert.equal(sanitizedPage.brandCover.bannerPhotos?.length, 1);

    const markup = renderToStaticMarkup(
      React.createElement(WebCarouselPageView, { page: sanitizedPage, onBack: () => {} })
    );

    const fsMatches = markup.match(/<section[^>]*data-full-image-screen="true"[^>]*>[\s\S]*?<\/section>/g) || [];
    assert.equal(fsMatches.length, 4);
    assert.match(fsMatches[0], /h-\[100svh\][^"]*object-cover object-top/);
    assert.match(fsMatches[1], /h-\[100svh\][^"]*object-contain object-center/);
    // Edge-to-edge full width with zero rounded/card/button wrappers
    for (const block of fsMatches) {
      assert.match(block, /class="w-full p-0 m-0 overflow-hidden bg-slate-950"/);
      assert.doesNotMatch(block, /<button/);
      assert.doesNotMatch(block, /rounded-/);
      assert.doesNotMatch(block, /shadow-/);
    }

    // Configured section order preserved relative to heading & video
    const idxIntro = markup.indexOf('First Heading');
    const idxFs1 = markup.indexOf('Full Screen One');
    const idxVideo = markup.indexOf('Middle Video');
    const idxFs2 = markup.indexOf('Full Screen Two');
    assert.ok(idxIntro < idxFs1 && idxFs1 < idxVideo && idxVideo < idxFs2);
  });

  it('persists Company Brand Banner and Full Image Screen via Super Admin API and exposes enabled-only items publicly', async () => {
    const nextState = createDefaultWebCarouselSystemState();
    const targetPage = nextState.pages[0];
    targetPage.brandCover.bannerPhotos = [
      { id: 'p1', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/p1.jpg', order: 1, enabled: true },
      { id: 'p2', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/p2.jpg', order: 2, enabled: false },
      { id: 'p3', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/p3.jpg', order: 3, enabled: true },
    ];
    targetPage.sections.push(
      {
        ...(createSectionTemplate('full_image_screen', targetPage.sections.length + 1) as WebFullImageScreenSection),
        id: 'fs_live',
        imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/fs_live.jpg',
        isVisible: true,
        isPublished: true,
      },
      {
        ...(createSectionTemplate('full_image_screen', targetPage.sections.length + 2) as WebFullImageScreenSection),
        id: 'fs_hidden',
        imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/fs_hidden.jpg',
        isVisible: false,
        isPublished: true,
      }
    );

    const putRes = await fetch(`${baseUrl}/api/shop/admin/web-carousels`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer super-admin-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(nextState),
    });
    assert.equal(putRes.status, 200);

    const adminJson = await fetch(`${baseUrl}/api/shop/admin/web-carousels`, {
      headers: { Authorization: 'Bearer super-admin-token' },
    }).then((r) => r.json());
    const adminPage = adminJson.data.pages[0];
    assert.equal(adminPage.brandCover.bannerPhotos.length, 3);
    assert.equal(
      adminPage.sections.filter((s: any) => s.type === 'full_image_screen').length,
      2
    );

    const publicJson = await fetch(`${baseUrl}/api/shop/web-carousels`).then((r) => r.json());
    const publicPage = publicJson.data.pages[0];
    assert.equal(
      publicPage.brandCover.bannerPhotos.map((b: any) => b.id).join(','),
      'p1,p3'
    );
    const publicFullScreens = publicPage.sections.filter((s: any) => s.type === 'full_image_screen');
    assert.equal(publicFullScreens.length, 1);
    assert.equal(publicFullScreens[0].id, 'fs_live');
  });

  it('exposes exact Company Brand Banner and Full Image Screen controls inside Super Admin WebCarouselAdminSection', () => {
    const adminSectionSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/WebCarouselAdminSection.tsx'),
      'utf8'
    );
    assert.match(adminSectionSource, /Company Brand Banner/);
    assert.match(adminSectionSource, /Full Image Screen/);
    assert.match(adminSectionSource, /MAX_COMPANY_BRAND_BANNER_PHOTOS/);
    assert.match(adminSectionSource, /MAX_FULL_IMAGE_SCREEN_ITEMS/);
    assert.match(adminSectionSource, /uploadFileToCloudinary/);
    assert.match(adminSectionSource, /setPreviewPage/);
    assert.match(adminSectionSource, /saveAdminWebCarousels/);
  });
});
