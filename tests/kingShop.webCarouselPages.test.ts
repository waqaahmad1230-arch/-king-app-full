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
import WebDesignGalleryModal, { WebDesignStyleThumbnail } from '../src/components/WebDesignGalleryModal.tsx';
import {
  PhotoUploadStudioPanel,
  VideoUploadStudioPanel,
} from '../src/components/WebCarouselMediaStudios.tsx';
import {
  MAX_COMPANY_BRAND_BANNER_PHOTOS,
  MAX_FULL_IMAGE_SCREEN_ITEMS,
  applyWebPageAnimationStyle,
  applyWebPageDesignStyle,
  clampMiniPlayerPosition,
  createDefaultWebCarouselSystemState,
  createSectionTemplate,
  doesProductMatchShowcaseBrand,
  filterPublishedWebCarouselState,
  getMoreModelsForShowcase,
  resolveActiveBrandBannerSlides,
  resolveLinkedShowcaseProduct,
  resolveShowcaseAnimationStyle,
  resolveShowcaseBrandName,
  resolveShowcaseOrderDestination,
  restorePreviousWebPageDesignStyle,
  sanitizeBrandCover,
  sanitizeWebCarouselPage,
  sanitizeWebCarouselSystemState,
  sanitizeWebPageAnimationStyleId,
  sanitizeWebPageSocialLinks,
  sanitizeWebSocialUrl,
} from '../src/utils/webCarousel.ts';
import {
  ORIGINAL_WEB_PAGE_DESIGN_STYLES,
  PRO_WEB_PAGE_DESIGN_STYLES,
  WEB_PAGE_DESIGN_STYLES,
  buildSampleShowcasePreviewPage,
  getWebPageDesignTheme,
} from '../src/utils/webDesignStyles.ts';
import { validateShowcaseMediaFile } from '../src/utils/cloudinaryUpload.ts';
import {
  WEB_DESIGN_MOTION_PROFILES,
  attachAirborneParallax,
  attachScrollRevealObserver,
  getDesignMotionProfile,
  getMotionCssVariables,
  resolveRevealBehavior,
} from '../src/utils/scrollReveal.ts';
import type {
  WebFullImageScreenSection,
  WebPageAnimationStyleId,
  WebPageSectionType,
  WebVideoSection,
} from '../src/types/webCarousel.ts';
import type { CatalogProduct } from '../src/types/catalog.ts';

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

  it('renders Collection Highlights / Featured Editions horizontal carousel with full automatic object-contain fitting inside preserved card boxes, one shared description above, and no repeated per-card captions', () => {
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

    // Every horizontal card preserves exact box size (w-[230px] sm:w-[260px] aspect-[4/3] rounded-2xl) and fits full image cleanly (object-contain object-center)
    assert.match(featuredSectionMarkup, /overflow-x-auto snap-x snap-mandatory/);
    const cards = featuredSectionMarkup.match(/data-horizontal-carousel-card="true"/g) || [];
    assert.equal(cards.length, carouselSection.items.length);
    const cardBoxes =
      featuredSectionMarkup.match(/w-\[230px\] sm:w-\[260px\] aspect-\[4\/3\] snap-start rounded-2xl border border-slate-200 bg-slate-100 overflow-hidden/g) || [];
    assert.equal(cardBoxes.length, carouselSection.items.length);
    const containedImgs =
      featuredSectionMarkup.match(/class="block w-full h-full object-contain object-center[^"]*"/g) || [];
    assert.equal(containedImgs.length, carouselSection.items.length);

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

    // Preserves auto-aspect direct image, video Mini-Player, and Photo Gallery thumbnail controls while removing Save Image & Save Link
    assert.match(markup, /class="w-full h-auto block"/);
    assert.match(markup, /Mini-Player/);
    assert.match(markup, /Photo Gallery/);
    assert.match(markup, /aria-label="Show /);
    assert.doesNotMatch(markup, /Save Image/);
    assert.doesNotMatch(markup, /Save Photo/);
    assert.doesNotMatch(markup, /Save Link/);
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
    assert.match(adminSectionSource, /Linked Product \(BUY NOW Button\)/);
    assert.match(adminSectionSource, /Order Link \/ URL \(BUY NOW Button\)/);
    assert.match(adminSectionSource, /Company \/ Brand \(MORE MODELS Button\)/);
  });

  it('renders BUY NOW and MORE MODELS action buttons in a fixed viewport bottom action bar on WebCarouselPageView and omits Save Image / Save Link buttons', () => {
    const sampleState = createDefaultWebCarouselSystemState();
    const page = structuredClone(sampleState.pages[0]);
    page.linkedProductId = 'prod_samsung_s25';
    page.brandName = 'Samsung';

    const markup = renderToStaticMarkup(
      React.createElement(WebCarouselPageView, { page, onBack: () => {} })
    );

    const heroIdx = markup.indexOf('aria-label="Brand Cover Hero Banner"');
    const actionsIdx = markup.indexOf('data-showcase-top-actions="true"');
    assert.ok(heroIdx >= 0 && actionsIdx > heroIdx);

    const actionsMatch = markup.match(/data-showcase-top-actions="true"[\s\S]*?<\/div><\/div>/);
    assert.ok(actionsMatch);
    assert.match(actionsMatch[0], />BUY NOW</);
    assert.match(actionsMatch[0], />MORE MODELS</);

    // Ensure Save Image & Save Link are completely absent while gallery switcher & captions stay intact
    assert.doesNotMatch(markup, /Save Image/);
    assert.doesNotMatch(markup, /Save Photo/);
    assert.doesNotMatch(markup, /Save Link/);
    assert.match(markup, /Photo Gallery/);
  });

  it('resolves exact linkedProductId for BUY NOW checkout without falling back to unrelated catalog items', () => {
    const sampleProducts: CatalogProduct[] = [
      {
        id: 'prod_first_unrelated',
        name: 'Apple iPhone 15 Pro',
        description: 'Flagship phone',
        category: 'Mobiles',
        brand: 'Apple',
        model: 'iPhone 15 Pro',
        originalPrice: 350000,
        stock: 5,
        imageUrls: ['https://res.cloudinary.com/demo/image/upload/v1/iphone.jpg'],
        videoUrls: [],
        isActive: true,
        createdAt: '2026-06-01T00:00:00.000Z',
        updatedAt: '2026-06-01T00:00:00.000Z',
      },
      {
        id: 'prod_samsung_s24',
        name: 'Samsung Galaxy S24 Ultra',
        description: 'Titanium',
        category: 'Mobiles',
        brand: 'Samsung',
        model: 'Galaxy S24 Ultra',
        originalPrice: 320000,
        stock: 3,
        imageUrls: ['https://res.cloudinary.com/demo/image/upload/v1/s24.jpg'],
        videoUrls: [],
        isActive: true,
        createdAt: '2026-06-02T00:00:00.000Z',
        updatedAt: '2026-06-02T00:00:00.000Z',
      },
      {
        id: 'prod_out_of_stock',
        name: 'Samsung Galaxy Z Fold 5',
        description: 'Foldable',
        category: 'Mobiles',
        brand: 'Samsung',
        model: 'Galaxy Z Fold 5',
        originalPrice: 410000,
        stock: 0,
        imageUrls: [],
        videoUrls: [],
        isActive: true,
        createdAt: '2026-06-03T00:00:00.000Z',
        updatedAt: '2026-06-03T00:00:00.000Z',
      },
    ];

    const exact = resolveLinkedShowcaseProduct({ linkedProductId: 'prod_samsung_s24' }, sampleProducts);
    assert.equal(exact.product?.id, 'prod_samsung_s24');
    assert.equal(exact.reason, undefined);

    // Must never fall back to products[0] when unlinked, missing, or out of stock
    const notLinked = resolveLinkedShowcaseProduct({ linkedProductId: '' }, sampleProducts);
    assert.equal(notLinked.product, null);
    assert.equal(notLinked.reason, 'not_linked');

    const missing = resolveLinkedShowcaseProduct({ linkedProductId: 'prod_missing_id' }, sampleProducts);
    assert.equal(missing.product, null);
    assert.equal(missing.reason, 'not_found');

    const outOfStock = resolveLinkedShowcaseProduct({ linkedProductId: 'prod_out_of_stock' }, sampleProducts);
    assert.equal(outOfStock.product?.id, 'prod_out_of_stock');
    assert.equal(outOfStock.reason, 'out_of_stock');
  });

  it('resolves configured BUY NOW order links with query parameters preserved, linked product fallback, and clear unconfigured reporting', () => {
    const sampleProducts: CatalogProduct[] = [
      {
        id: 'prod_galaxy_ultra',
        name: 'Samsung Galaxy Ultra',
        description: 'Flagship device',
        category: 'Mobiles',
        brand: 'Samsung',
        originalPrice: 320000,
        stock: 5,
        imageUrls: [],
        videoUrls: [],
        isActive: true,
        createdAt: '2026-06-01T00:00:00.000Z',
        updatedAt: '2026-06-01T00:00:00.000Z',
      },
    ];

    // 1. Direct external order link with query parameters preserved
    const directUrl = 'https://kingshop.pk/order/checkout?sku=s24-ultra&color=titanium-black&ref=brand_showcase_hero';
    const destDirect = resolveShowcaseOrderDestination(
      { orderLink: directUrl, linkedProductId: 'prod_galaxy_ultra' },
      sampleProducts
    );
    assert.equal(destDirect.type, 'external_url');
    assert.equal(destDirect.url, directUrl);

    // 2. Direct internal route with query parameters preserved
    const internalRoute = '/checkout?productId=prod_galaxy_ultra&coupon=SUMMER2026&source=web_gallery';
    const destInternal = resolveShowcaseOrderDestination(
      { orderLink: internalRoute },
      sampleProducts
    );
    assert.equal(destInternal.type, 'internal_route');
    assert.equal(destInternal.url, internalRoute);

    // 3. WhatsApp order destination preserved
    const waLink = 'whatsapp://send?phone=923258448284&text=Order%20Samsung';
    const destWa = resolveShowcaseOrderDestination({ orderLink: waLink });
    assert.equal(destWa.type, 'whatsapp');
    assert.equal(destWa.url, waLink);

    // 4. Linked product fallback when orderLink is not specified
    const destLinked = resolveShowcaseOrderDestination(
      { orderLink: '', linkedProductId: 'prod_galaxy_ultra' },
      sampleProducts
    );
    assert.equal(destLinked.type, 'catalog_product');
    assert.equal(destLinked.productId, 'prod_galaxy_ultra');
    assert.equal(destLinked.product?.name, 'Samsung Galaxy Ultra');

    // 5. Unconfigured showcase reports 'not_configured' and never invents dummy URLs or redirects
    const destEmpty = resolveShowcaseOrderDestination(
      { orderLink: '', linkedProductId: '' },
      sampleProducts
    );
    assert.equal(destEmpty.type, 'none');
    assert.equal(destEmpty.reason, 'not_configured');
    assert.equal(destEmpty.url, undefined);

    // 6. Renders data-order-destination on the BUY NOW button cleanly
    const sampleState = createDefaultWebCarouselSystemState();
    const testPage = structuredClone(sampleState.pages[0]);
    testPage.orderLink = directUrl;
    const markupWithLink = renderToStaticMarkup(
      React.createElement(WebCarouselPageView, { page: testPage, onBack: () => {} })
    );
    assert.match(markupWithLink, new RegExp(`data-order-destination="${directUrl.replace(/[?&]/g, '.*?')}"`));
    assert.match(markupWithLink, />BUY NOW</);
    assert.match(markupWithLink, />MORE MODELS</);
  });

  it('filters MORE MODELS strictly to available models from the same company/brand and excludes unrelated brands', () => {
    const sampleProducts: CatalogProduct[] = [
      {
        id: 'sam_s24',
        name: 'Samsung Galaxy S24 Ultra',
        description: 'Linked hero model',
        category: 'Mobiles',
        brand: 'Samsung',
        model: 'S24 Ultra',
        originalPrice: 320000,
        stock: 4,
        imageUrls: [],
        videoUrls: [],
        isActive: true,
        createdAt: '2026-06-01T00:00:00.000Z',
        updatedAt: '2026-06-01T00:00:00.000Z',
      },
      {
        id: 'sam_a55',
        name: 'Samsung Galaxy A55 5G',
        description: 'Available Samsung model',
        category: 'Mobiles',
        brand: 'Samsung',
        model: 'A55',
        originalPrice: 125000,
        stock: 7,
        imageUrls: [],
        videoUrls: [],
        isActive: true,
        createdAt: '2026-06-02T00:00:00.000Z',
        updatedAt: '2026-06-02T00:00:00.000Z',
      },
      {
        id: 'sam_s23_oos',
        name: 'Samsung Galaxy S23',
        description: 'Out of stock model',
        category: 'Mobiles',
        brand: 'Samsung',
        model: 'S23',
        originalPrice: 210000,
        stock: 0,
        imageUrls: [],
        videoUrls: [],
        isActive: true,
        createdAt: '2026-06-03T00:00:00.000Z',
        updatedAt: '2026-06-03T00:00:00.000Z',
      },
      {
        id: 'app_15',
        name: 'Apple iPhone 15',
        description: 'Unrelated Apple model',
        category: 'Mobiles',
        brand: 'Apple',
        model: 'iPhone 15',
        originalPrice: 295000,
        stock: 6,
        imageUrls: [],
        videoUrls: [],
        isActive: true,
        createdAt: '2026-06-04T00:00:00.000Z',
        updatedAt: '2026-06-04T00:00:00.000Z',
      },
      {
        id: 'vivo_v30',
        name: 'Vivo V30 Pro',
        description: 'Unrelated Vivo model',
        category: 'Mobiles',
        brand: 'Vivo',
        model: 'V30 Pro',
        originalPrice: 145000,
        stock: 3,
        imageUrls: [],
        videoUrls: [],
        isActive: true,
        createdAt: '2026-06-05T00:00:00.000Z',
        updatedAt: '2026-06-05T00:00:00.000Z',
      },
    ];

    const page = sanitizeWebCarouselPage({
      id: 'page_samsung_showcase',
      title: 'Galaxy S24 Showcase',
      linkedProductId: 'sam_s24',
      brandName: '',
      brandCover: { companyName: 'SAMSUNG OFFICIAL', heading: 'S24 Series' },
    })!;

    assert.equal(resolveShowcaseBrandName(page, sampleProducts), 'Samsung');
    const result = getMoreModelsForShowcase(page, sampleProducts);
    assert.equal(result.brand, 'Samsung');
    assert.deepEqual(
      result.items.map((p) => p.id),
      ['sam_a55']
    );
    assert.equal(doesProductMatchShowcaseBrand(sampleProducts[3], 'Samsung'), false);
    assert.equal(doesProductMatchShowcaseBrand(sampleProducts[4], 'Samsung'), false);

    // Check CatalogView wires BUY NOW, MORE MODELS, and Back to Showcase cleanly
    const catalogSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CatalogView.tsx'),
      'utf8'
    );
    assert.match(catalogSource, /handleBuyNowFromShowcase/);
    assert.match(catalogSource, /handleMoreModelsFromShowcase/);
    assert.match(catalogSource, /Back to Showcase/);
    assert.match(catalogSource, /resolveLinkedShowcaseProduct/);
    assert.match(catalogSource, /doesProductMatchShowcaseBrand/);
  });

  it('renders WEB DESIGN GALLERY with all 21 selectable website design styles grouped into Original Designs (10) and Pro Designs (11)', () => {
    assert.equal(ORIGINAL_WEB_PAGE_DESIGN_STYLES.length, 10);
    assert.equal(PRO_WEB_PAGE_DESIGN_STYLES.length, 11);
    assert.equal(WEB_PAGE_DESIGN_STYLES.length, 21);
    const expectedStyleNames = [
      'Modern Minimal',
      'Premium Luxury',
      'Editorial Magazine',
      'Modern Technology',
      'Bold Creative',
      'Clean Business',
      'Fashion Showcase',
      'Product Showcase',
      'Modern Magazine',
      'Elegant Brand Website',
      'Royal Atelier',
      'Vogue Studio',
      'Cinema Pro',
      'Editorial Pro',
      'Tech Vision',
      'Signature',
      'Creative Flow',
      'Gallery Master',
      'Immersive Pro',
      'Prestige',
      'Airborne Reveal',
    ];
    for (const expectedName of expectedStyleNames) {
      assert.ok(
        WEB_PAGE_DESIGN_STYLES.some((s) => s.name === expectedName),
        `Expected design style "${expectedName}" to exist`
      );
    }

    const baseState = createDefaultWebCarouselSystemState();
    const galleryMarkup = renderToStaticMarkup(
      React.createElement(WebDesignGalleryModal, {
        isOpen: true,
        page: baseState.pages[0],
        onClose: () => {},
        onApplyDesign: () => {},
        onRestorePreviousDesign: () => {},
      })
    );

    assert.match(galleryMarkup, /WEB DESIGN GALLERY/);
    assert.match(galleryMarkup, /data-design-group="original"/);
    assert.match(galleryMarkup, />Original Designs</);
    assert.match(galleryMarkup, /data-design-group="pro"/);
    assert.match(galleryMarkup, />Pro Designs</);
    for (const style of WEB_PAGE_DESIGN_STYLES) {
      assert.match(galleryMarkup, new RegExp(`data-design-style-card="${style.id}"`));
      assert.match(galleryMarkup, new RegExp(`data-design-thumbnail="${style.id}"`));
    }

    // Confirm folder is integrated directly in WebCarouselAdminSection (not a separate admin menu)
    const adminSectionSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/WebCarouselAdminSection.tsx'),
      'utf8'
    );
    const secretAdminSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/SecretAdminPanel.tsx'),
      'utf8'
    );
    assert.match(adminSectionSource, /WEB DESIGN GALLERY/);
    assert.match(adminSectionSource, /WebDesignGalleryModal/);
    assert.match(adminSectionSource, /handleApplyDesignStyle/);
    assert.match(adminSectionSource, /handleRestorePreviousDesignStyle/);
    assert.doesNotMatch(secretAdminSource, /WEB DESIGN GALLERY/);
  });

  it('applies, switches, and restores design styles non-destructively while keeping all existing page content, media, links, and other pages untouched', () => {
    const initialState = createDefaultWebCarouselSystemState();
    assert.ok(initialState.pages.length >= 2);

    const targetPageBefore = structuredClone(initialState.pages[0]);
    targetPageBefore.linkedProductId = 'prod_exact_123';
    targetPageBefore.brandName = 'Samsung';
    targetPageBefore.brandCover.bannerPhotos = [
      { id: 'bp1', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/bp1.jpg', order: 1, enabled: true },
      { id: 'bp2', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/bp2.jpg', order: 2, enabled: true },
    ];
    targetPageBefore.sections.push({
      ...(createSectionTemplate('full_image_screen', targetPageBefore.sections.length + 1) as WebFullImageScreenSection),
      id: 'fs_preserve_1',
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/fs_preserve.jpg',
      isVisible: true,
      isPublished: true,
    });
    initialState.pages[0] = targetPageBefore;
    const otherPageSnapshot = JSON.stringify(initialState.pages[1]);

    // Step 1: Apply Premium Luxury to page 0
    const afterLuxury = applyWebPageDesignStyle(initialState, targetPageBefore.id, 'premium_luxury');
    const luxuryPage = afterLuxury.pages[0];
    assert.equal(luxuryPage.designStyle, 'premium_luxury');
    assert.equal(luxuryPage.previousDesignStyle, 'default');
    // Other pages remain 100% untouched
    assert.equal(JSON.stringify(afterLuxury.pages[1]), otherPageSnapshot);

    // Every piece of page 0 content, media, links & settings stays identical
    assert.equal(luxuryPage.title, targetPageBefore.title);
    assert.equal(luxuryPage.linkedProductId, 'prod_exact_123');
    assert.equal(luxuryPage.brandName, 'Samsung');
    assert.equal(luxuryPage.isPublished, targetPageBefore.isPublished);
    assert.deepEqual(luxuryPage.brandCover, targetPageBefore.brandCover);
    assert.deepEqual(luxuryPage.sections, targetPageBefore.sections);
    assert.deepEqual(luxuryPage.miniPlayer, targetPageBefore.miniPlayer);
    assert.deepEqual(luxuryPage.miniGallery, targetPageBefore.miniGallery);
    assert.equal(luxuryPage.pageBackgroundColor, targetPageBefore.pageBackgroundColor);

    // Step 2: Switch to Modern Technology without losing any content
    const afterTech = applyWebPageDesignStyle(afterLuxury, targetPageBefore.id, 'modern_technology');
    assert.equal(afterTech.pages[0].designStyle, 'modern_technology');
    assert.equal(afterTech.pages[0].previousDesignStyle, 'premium_luxury');
    assert.deepEqual(afterTech.pages[0].sections, targetPageBefore.sections);

    // Step 3: Restore previous design (back to Premium Luxury)
    const afterRestore = restorePreviousWebPageDesignStyle(afterTech, targetPageBefore.id);
    assert.equal(afterRestore.pages[0].designStyle, 'premium_luxury');
    assert.equal(afterRestore.pages[0].previousDesignStyle, 'modern_technology');
    assert.deepEqual(afterRestore.pages[0].brandCover, targetPageBefore.brandCover);
    assert.deepEqual(afterRestore.pages[0].sections, targetPageBefore.sections);
  });

  it('persists selected designStyle per page across server save/reload and renders themed WebCarouselPageView cleanly', async () => {
    const nextState = createDefaultWebCarouselSystemState();
    const styledState = applyWebPageDesignStyle(nextState, nextState.pages[0].id, 'editorial_magazine');
    assert.equal(styledState.pages[1].designStyle, undefined);

    const putRes = await fetch(`${baseUrl}/api/shop/admin/web-carousels`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer super-admin-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(styledState),
    });
    assert.equal(putRes.status, 200);

    // Simulate reload: fetch admin & public state back
    const adminReload = await fetch(`${baseUrl}/api/shop/admin/web-carousels`, {
      headers: { Authorization: 'Bearer super-admin-token' },
    }).then((r) => r.json());
    const reloadedPage0 = adminReload.data.pages[0];
    const reloadedPage1 = adminReload.data.pages[1];

    assert.equal(reloadedPage0.designStyle, 'editorial_magazine');
    assert.equal(reloadedPage0.previousDesignStyle, 'default');
    assert.equal(reloadedPage1.designStyle, 'default');

    const publicReload = await fetch(`${baseUrl}/api/shop/web-carousels`).then((r) => r.json());
    const publicPage0 = publicReload.data.pages[0];
    assert.equal(publicPage0.designStyle, 'editorial_magazine');

    // Render live page with editorial_magazine style & preview override
    const editorialTheme = getWebPageDesignTheme('editorial_magazine');
    const editorialMarkup = renderToStaticMarkup(
      React.createElement(WebCarouselPageView, {
        page: publicPage0,
        onBack: () => {},
      })
    );
    assert.match(editorialMarkup, /data-design-style="editorial_magazine"/);
    assert.match(editorialMarkup, new RegExp(editorialTheme.canvasBg.replace('#', '#'), 'i'));
    assert.match(editorialMarkup, /Precision Sound &amp; Everyday Tech/);
    assert.doesNotMatch(editorialMarkup, /data-viewport-bottom-action-bar="true"/);
    assert.doesNotMatch(editorialMarkup, />BUY NOW</);
    assert.doesNotMatch(editorialMarkup, />MORE MODELS</);

    // Live non-destructive preview override renders dark Modern Technology without changing page object
    const techPreviewMarkup = renderToStaticMarkup(
      React.createElement(WebCarouselPageView, {
        page: publicPage0,
        designStyleOverride: 'modern_technology',
        onBack: () => {},
      })
    );
    assert.match(techPreviewMarkup, /data-design-style="modern_technology"/);
    assert.match(techPreviewMarkup, /#090D16/i);
    assert.match(techPreviewMarkup, /Precision Sound &amp; Everyday Tech/);
  });

  it('renders 21 structurally distinct thumbnail layouts with real sample assets in WEB DESIGN GALLERY', () => {
    const thumbStructuralSignatures = new Set<string>();

    for (const style of WEB_PAGE_DESIGN_STYLES) {
      const thumbHtml = renderToStaticMarkup(
        React.createElement(WebDesignStyleThumbnail, { theme: style })
      );
      assert.match(
        thumbHtml,
        new RegExp(`data-design-thumbnail="${style.id}"`),
        `Expected thumbnail marker for ${style.id}`
      );
      assert.match(
        thumbHtml,
        new RegExp(`data-thumb-layout="${style.layoutArchetype}"`),
        `Expected unique layout archetype marker for ${style.id}`
      );
      assert.match(thumbHtml, /\/assets\/web-gallery\/(minimal|luxury|tech|fashion)\.jpg/);

      // Strip color/font styles so signature proves structural DOM/grid/layout differences
      const structuralFingerprint = thumbHtml
        .replace(/style="[^"]*"/g, '')
        .replace(/data-design-thumbnail="[^"]*"/g, '')
        .replace(/data-thumb-layout="[^"]*"/g, '')
        .replace(/src="[^"]*"/g, '')
        .replace(/alt="[^"]*"/g, '');
      assert.equal(
        thumbStructuralSignatures.has(structuralFingerprint),
        false,
        `Thumbnail ${style.id} must not share an identical HTML layout skeleton with another style`
      );
      thumbStructuralSignatures.add(structuralFingerprint);
    }

    assert.equal(thumbStructuralSignatures.size, 21);
  });

  it('renders all 21 live website layout templates with the same sample page content and proves structurally different layouts while preserving all media, sections, and non-sticky actions', () => {
    const baseState = createDefaultWebCarouselSystemState();
    const richSamplePage = structuredClone(baseState.pages[0]);
    richSamplePage.linkedProductId = 'prod_flagship_aura';
    richSamplePage.brandName = 'Aura';
    richSamplePage.brandCover.bannerPhotos = [
      { id: 'bp_1', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/bp_1.jpg', order: 1, enabled: true },
      { id: 'bp_2', imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/bp_2.jpg', order: 2, enabled: true },
    ];
    richSamplePage.sections.push(
      {
        ...(createSectionTemplate('image', richSamplePage.sections.length + 1) as any),
        id: 'sec_sample_extra_img',
        imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/extra_img.jpg',
        caption: 'Precision acoustic detail study',
        isVisible: true,
        isPublished: true,
      },
      {
        ...(createSectionTemplate('custom_content', richSamplePage.sections.length + 2) as any),
        id: 'sec_sample_custom_block',
        eyebrow: 'ATELIER BLOCK',
        heading: 'Custom Brand Block Showcase',
        body: 'Bespoke materials and verified Pakistan delivery.',
        ctaText: 'View Specifications',
        ctaUrl: 'https://example.com/specs',
        isVisible: true,
        isPublished: true,
      },
      {
        ...(createSectionTemplate('full_image_screen', richSamplePage.sections.length + 3) as WebFullImageScreenSection),
        id: 'sec_sample_full_screen',
        imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/full_screen_visual.jpg',
        alt: 'Full-screen anchor photo',
        objectFit: 'cover',
        objectPosition: 'center',
        isVisible: true,
        isPublished: true,
      }
    );

    const renderedLayoutFingerprints = new Map<string, string>();

    for (const style of WEB_PAGE_DESIGN_STYLES) {
      const markup = renderToStaticMarkup(
        React.createElement(WebCarouselPageView, {
          page: richSamplePage,
          designStyleOverride: style.id,
          onBack: () => {},
        })
      );

      // Unique layout template root marker
      assert.match(markup, new RegExp(`data-layout-template="${style.id}"`));

      // Preserves all content, sections, Company Brand Banner slides, Full Image Screen, Collection Highlights, Custom Brand Block, and Gallery
      assert.match(markup, /Precision Sound &amp; Everyday Tech/);
      assert.match(markup, /Engineered for Clarity Across Every Setting/);
      assert.match(markup, /Adaptive Noise Control Meets Effortless Comfort/);
      assert.match(markup, /Custom Brand Block Showcase/);
      assert.match(markup, /href="https:\/\/example\.com\/specs"/);
      assert.match(markup, /data-brand-banner-slide="true"/);
      assert.match(markup, /data-full-image-screen="true"/);
      assert.match(markup, /w-\[230px\] sm:w-\[260px\] aspect-\[4\/3\]/);
      assert.match(markup, /object-contain object-center/);
      assert.match(markup, /Studio Lookbook Gallery/);

      // Removes bottom white padding & fixed BUY NOW / MORE MODELS overlay from all 10 website designs
      assert.match(markup, /\bpb-0\b/);
      assert.doesNotMatch(markup, /\bpb-36\b/);
      assert.doesNotMatch(markup, /data-viewport-bottom-action-bar="true"/);
      assert.doesNotMatch(markup, />BUY NOW</);
      assert.doesNotMatch(markup, />MORE MODELS</);

      // Strip layout identifier attributes & style to prove genuine structural DOM differences
      const strippedLayout = markup
        .replace(/style="[^"]*"/g, '')
        .replace(/data-design-style="[^"]*"/g, '')
        .replace(/data-animation-style="[^"]*"/g, '')
        .replace(/data-layout-template="[^"]*"/g, '')
        .replace(/data-layout-header="[^"]*"/g, '')
        .replace(/data-layout-footer="[^"]*"/g, '')
        .replace(/data-gallery-layout="[^"]*"/g, '')
        .replace(/aria-label="[^"]*"/g, '');
      assert.match(markup, new RegExp(`<nav[^>]*data-layout-header="${style.id}"`));
      assert.match(markup, new RegExp(`<footer[^>]*data-layout-footer="${style.id}"`));
      assert.doesNotMatch(markup, /Back to KING SHOP/);
      assert.doesNotMatch(markup, />Shop</);

      for (const [prevStyle, prevLayout] of renderedLayoutFingerprints.entries()) {
        assert.notEqual(
          strippedLayout,
          prevLayout,
          `Layout ${style.id} rendered identical structure to ${prevStyle}`
        );
      }
      renderedLayoutFingerprints.set(style.id, strippedLayout);
    }

    assert.equal(renderedLayoutFingerprints.size, 21);
  });

  it('builds identical full-length sample website content across all 21 templates and renders complete header-to-footer sections without missing media or text', () => {
    const sparseSeedPage = sanitizeWebCarouselPage({
      id: 'page_gallery_demo',
      title: 'Aurelia Flagship',
      linkedProductId: 'prod_aurelia_1',
      brandName: 'Aurelia',
      brandCover: { companyName: 'AURELIA STUDIO', heading: 'Demo Heading' },
      sections: [],
    })!;

    const demoFingerprints = new Map<string, string>();

    for (const style of WEB_PAGE_DESIGN_STYLES) {
      const samplePage = buildSampleShowcasePreviewPage(sparseSeedPage, style);
      // Sample content must stay identical across all 10 templates so users compare layout & composition fairly
      assert.equal(samplePage.brandCover.companyName, 'AURELIA STUDIO');
      assert.equal(samplePage.brandCover.heading, 'Precision Craft & Everyday Flagship Design');
      assert.equal(samplePage.sections.length, 9);

      const sampleMarkup = renderToStaticMarkup(
        React.createElement(WebCarouselPageView, {
          page: samplePage,
          designStyleOverride: style.id,
          onBack: () => {},
        })
      );

      // Top navigation -> Hero -> Photo/Video splits -> Custom Block -> Highlights -> Full Image Screen -> Promo Banner -> Photo Gallery -> Bottom Footer
      assert.match(sampleMarkup, new RegExp(`<nav[^>]*data-layout-header="${style.id}"`));
      assert.match(sampleMarkup, /Precision Craft &amp; Everyday Flagship Design/);
      assert.match(sampleMarkup, /Built Around Tactile Form and Clear Hierarchy/);
      assert.match(sampleMarkup, /Signature Surface Finish &amp; Acoustic Balance/);
      assert.match(sampleMarkup, /In Motion: Studio Assembly &amp; Acoustic Test/);
      assert.match(sampleMarkup, /Inspect acoustic chamber tuning, hinge endurance cycles, and tactile finishing across the complete flagship showcase reel\./);
      assert.match(sampleMarkup, /Flagship Campaign Film/);
      assert.match(sampleMarkup, /Certified Quality &amp; Official Warranty/);
      assert.match(sampleMarkup, /Collection Highlights/);
      assert.match(sampleMarkup, /w-\[230px\] sm:w-\[260px\] aspect-\[4\/3\]/);
      assert.match(sampleMarkup, /object-contain object-center/);
      assert.match(sampleMarkup, /data-full-image-screen="true"/);
      assert.match(sampleMarkup, /Verified Nationwide Delivery &amp; Direct Checkout/);
      assert.match(sampleMarkup, /Studio Lookbook Gallery/);
      assert.match(sampleMarkup, new RegExp(`<footer[^>]*data-layout-footer="${style.id}"`));

      const stripped = sampleMarkup
        .replace(/style="[^"]*"/g, '')
        .replace(/data-design-style="[^"]*"/g, '')
        .replace(/data-animation-style="[^"]*"/g, '')
        .replace(/data-layout-template="[^"]*"/g, '')
        .replace(/data-layout-header="[^"]*"/g, '')
        .replace(/data-layout-footer="[^"]*"/g, '')
        .replace(/data-gallery-layout="[^"]*"/g, '')
        .replace(/aria-label="[^"]*"/g, '');
      for (const [prevId, prevMarkup] of demoFingerprints.entries()) {
        assert.notEqual(
          stripped,
          prevMarkup,
          `Full demo website for ${style.id} collided structurally with ${prevId}`
        );
      }
      demoFingerprints.set(style.id, stripped);
    }

    assert.equal(demoFingerprints.size, 21);
  });

  it('applies, saves, reloads, switches, and restores every one of the 21 styles per page without mutating content or other pages', async () => {
    let workingState = sanitizeWebCarouselSystemState(createDefaultWebCarouselSystemState());
    const targetPageId = workingState.pages[0].id;
    const baselineOtherPageJson = JSON.stringify(sanitizeWebCarouselPage(workingState.pages[1], 1));
    const baselineContentSnapshot = {
      title: workingState.pages[0].title,
      brandCover: structuredClone(workingState.pages[0].brandCover),
      sections: structuredClone(workingState.pages[0].sections),
      miniPlayer: structuredClone(workingState.pages[0].miniPlayer),
      miniGallery: structuredClone(workingState.pages[0].miniGallery),
    };

    for (const style of WEB_PAGE_DESIGN_STYLES) {
      const expectedPrev = workingState.pages[0].designStyle || 'default';
      workingState = applyWebPageDesignStyle(workingState, targetPageId, style.id);

      const putRes = await fetch(`${baseUrl}/api/shop/admin/web-carousels`, {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer super-admin-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(workingState),
      });
      assert.equal(putRes.status, 200);

      const reloadAdmin = await fetch(`${baseUrl}/api/shop/admin/web-carousels`, {
        headers: { Authorization: 'Bearer super-admin-token' },
      }).then((r) => r.json());

      const reloadedTarget = reloadAdmin.data.pages[0];
      assert.equal(reloadedTarget.designStyle, style.id);
      assert.equal(reloadedTarget.previousDesignStyle, expectedPrev);
      assert.equal(reloadedTarget.title, baselineContentSnapshot.title);
      assert.deepEqual(reloadedTarget.sections, baselineContentSnapshot.sections);
      assert.deepEqual(reloadedTarget.miniPlayer, baselineContentSnapshot.miniPlayer);
      assert.deepEqual(reloadedTarget.miniGallery, baselineContentSnapshot.miniGallery);
      assert.equal(reloadAdmin.data.pages[1].designStyle, 'default');
      assert.equal(JSON.stringify(reloadAdmin.data.pages[1]), baselineOtherPageJson);
    }

    // Restore previous design from the 21st style (airborne_reveal -> prestige)
    workingState = restorePreviousWebPageDesignStyle(workingState, targetPageId);
    assert.equal(workingState.pages[0].designStyle, 'prestige');
    assert.equal(workingState.pages[0].previousDesignStyle, 'airborne_reveal');
  });

  it('sanitizes social media footer links, preserves them across style changes, and persists via Super Admin API', async () => {
    assert.equal(sanitizeWebSocialUrl('javascript:alert(1)'), '');
    assert.equal(sanitizeWebSocialUrl('data:text/html,foo'), '');
    assert.equal(sanitizeWebSocialUrl('/catalog'), '');
    assert.equal(sanitizeWebSocialUrl('#top'), '');
    assert.equal(sanitizeWebSocialUrl('facebook.com/kingshop'), 'https://facebook.com/kingshop');
    assert.equal(sanitizeWebSocialUrl('https://instagram.com/kingshop'), 'https://instagram.com/kingshop');

    const cleaned = sanitizeWebPageSocialLinks({
      facebook: 'facebook.com/kingshop.official',
      instagram: '  ',
      youtube: 'https://youtube.com/@kingshop',
      tiktok: 'javascript:alert(1)',
    });
    assert.deepEqual(cleaned, {
      facebook: 'https://facebook.com/kingshop.official',
      youtube: 'https://youtube.com/@kingshop',
    });

    const state = createDefaultWebCarouselSystemState();
    state.pages[0].socialLinks = {
      facebook: 'https://facebook.com/kingshop',
      instagram: 'https://instagram.com/kingshop',
      youtube: '',
      tiktok: 'https://tiktok.com/@kingshop',
    };

    const putRes = await fetch(`${baseUrl}/api/shop/admin/web-carousels`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer super-admin-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(state),
    });
    assert.equal(putRes.status, 200);

    const publicJson = await fetch(`${baseUrl}/api/shop/web-carousels`).then((r) => r.json());
    assert.deepEqual(publicJson.data.pages[0].socialLinks, {
      facebook: 'https://facebook.com/kingshop',
      instagram: 'https://instagram.com/kingshop',
      tiktok: 'https://tiktok.com/@kingshop',
    });

    const styled = applyWebPageDesignStyle(publicJson.data, publicJson.data.pages[0].id, 'product_showcase');
    assert.deepEqual(styled.pages[0].socialLinks, publicJson.data.pages[0].socialLinks);

    const adminSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/WebCarouselAdminSection.tsx'),
      'utf8'
    );
    assert.match(adminSource, /Social Media Footer/);
    assert.match(adminSource, /Facebook URL/);
    assert.match(adminSource, /Instagram URL/);
    assert.match(adminSource, /YouTube URL/);
    assert.match(adminSource, /TikTok URL/);
  });

  it('renders only configured social media footer icons safely across Default and all 10 design styles', () => {
    const baseState = createDefaultWebCarouselSystemState();
    const emptyPage = structuredClone(baseState.pages[0]);
    delete emptyPage.socialLinks;

    // 1. Empty configuration -> zero social icons rendered anywhere (including default + all 10 styles)
    for (const styleId of ['default', ...WEB_PAGE_DESIGN_STYLES.map((s) => s.id)] as const) {
      const markup = renderToStaticMarkup(
        React.createElement(WebCarouselPageView, {
          page: emptyPage,
          designStyleOverride: styleId,
          onBack: () => {},
        })
      );
      assert.doesNotMatch(markup, /data-social-footer-bar="true"/, `Empty socialLinks rendered bar in ${styleId}`);
      assert.doesNotMatch(markup, /data-social-icon=/, `Empty socialLinks rendered icon in ${styleId}`);
    }

    // 2. Partial configuration (Facebook + TikTok only) -> renders strictly Facebook & TikTok with SVG + rel="noopener noreferrer"
    const partialPage = structuredClone(emptyPage);
    partialPage.socialLinks = {
      facebook: 'https://facebook.com/kingshop',
      tiktok: 'https://tiktok.com/@kingshop',
    };

    for (const styleId of ['default', ...WEB_PAGE_DESIGN_STYLES.map((s) => s.id)] as const) {
      const markup = renderToStaticMarkup(
        React.createElement(WebCarouselPageView, {
          page: partialPage,
          designStyleOverride: styleId,
          onBack: () => {},
        })
      );
      assert.match(markup, /data-social-footer-bar="true"/, `Expected social footer bar in ${styleId}`);
      assert.match(markup, /data-social-icon="facebook"/, `Expected facebook icon in ${styleId}`);
      assert.match(markup, /data-social-icon="tiktok"/, `Expected tiktok icon in ${styleId}`);
      assert.doesNotMatch(markup, /data-social-icon="instagram"/, `Unconfigured instagram rendered in ${styleId}`);
      assert.doesNotMatch(markup, /data-social-icon="youtube"/, `Unconfigured youtube rendered in ${styleId}`);
      assert.match(markup, /href="https:\/\/facebook\.com\/kingshop"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
      assert.match(markup, /href="https:\/\/tiktok\.com\/@kingshop"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);

      const footerMatches = markup.match(/<footer[^>]*data-layout-footer[^>]*>[\s\S]*?<\/footer>/g) || [];
      assert.equal(footerMatches.length, 1, `Expected single normal footer in ${styleId}`);
      assert.doesNotMatch(footerMatches[0], /\b(sticky|fixed)\b/);
    }
  });

  it('differentiates section-level framing (image media style, video stage, full-image-screen, promo banner, gallery) across all 21 website designs', () => {
    const seedPage = sanitizeWebCarouselPage({
      id: 'page_section_variants',
      title: 'Section Variants Test',
      linkedProductId: 'prod_1',
      brandName: 'KingShop',
      brandCover: { companyName: 'KING', heading: 'Showcase' },
      sections: [],
    })!;

    const imageMediaStyles = new Set<string>();
    const videoStages = new Set<string>();
    const screenStyles = new Set<string>();
    const promoLayouts = new Set<string>();
    const galleryLayouts = new Set<string>();

    for (const style of WEB_PAGE_DESIGN_STYLES) {
      const demoPage = buildSampleShowcasePreviewPage(seedPage, style);
      const html = renderToStaticMarkup(
        React.createElement(WebCarouselPageView, {
          page: demoPage,
          designStyleOverride: style.id,
          onBack: () => {},
        })
      );

      const imMatch = html.match(/data-image-media-style="([^"]+)"/);
      const vMatch = html.match(/data-video-stage="([^"]+)"/);
      const fsMatch = html.match(/data-screen-style="([^"]+)"/);
      const pMatch = html.match(/data-promo-layout="([^"]+)"/);
      const gMatch = html.match(/data-gallery-layout="([^"]+)"/);

      assert.ok(imMatch, `Missing data-image-media-style in ${style.id}`);
      assert.ok(vMatch, `Missing data-video-stage in ${style.id}`);
      assert.ok(fsMatch, `Missing data-screen-style in ${style.id}`);
      assert.ok(pMatch, `Missing data-promo-layout in ${style.id}`);
      assert.ok(gMatch, `Missing data-gallery-layout in ${style.id}`);

      imageMediaStyles.add(imMatch[1]);
      videoStages.add(vMatch[1]);
      screenStyles.add(fsMatch[1]);
      promoLayouts.add(pMatch[1]);
      galleryLayouts.add(gMatch[1]);

      // Must prevent horizontal overflow & avoid legacy anti-slop left stripe borders
      assert.match(html, /overflow-x-clip/);
      assert.doesNotMatch(html, /border-l-4/);
      assert.doesNotMatch(html, /border-l-2/);
    }

    assert.equal(imageMediaStyles.size, 21);
    assert.equal(videoStages.size, 21);
    assert.equal(screenStyles.size, 21);
    assert.equal(promoLayouts.size, 21);
    assert.equal(galleryLayouts.size, 21);
  });

  it('integrates LOGIN and SHARE KING SHOP inside each layout header and removes bottom white space, CatalogView 4-tab nav, and BUY NOW / MORE MODELS from all 10 website designs while preserving default layout action buttons', () => {
    const sampleState = createDefaultWebCarouselSystemState();
    const seedPage = sampleState.pages[0];

    const pageViewSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/WebCarouselPageView.tsx'),
      'utf8'
    );
    const layoutsSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/WebCarouselLayouts.tsx'),
      'utf8'
    );
    const catalogViewSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/CatalogView.tsx'),
      'utf8'
    );

    // Verify top corner menu is NOT rendered as a standalone fixed overlay in WebCarouselPageView
    assert.doesNotMatch(pageViewSource, /ShowcaseTopCornerMenu/);
    assert.doesNotMatch(pageViewSource, /data-showcase-corner-menu="true"/);

    // Verify bottom action container (when shown on default layout) has NO full-width stretched bar, border, backdrop-blur, or dark background
    const bottomBarMatch = pageViewSource.match(/data-viewport-bottom-action-bar="true"[^>]*>/);
    assert.ok(bottomBarMatch);
    assert.doesNotMatch(bottomBarMatch[0], /left-0 right-0/);
    assert.doesNotMatch(bottomBarMatch[0], /bg-black/);
    assert.doesNotMatch(bottomBarMatch[0], /backdrop-blur/);
    assert.doesNotMatch(bottomBarMatch[0], /border-t/);
    assert.doesNotMatch(bottomBarMatch[0], /shadow-/);

    // Verify CatalogView hides 4-tab bottom navigation & bottom padding on the 10 website designs
    assert.match(catalogViewSource, /isViewingThemedWebDesign/);
    assert.match(catalogViewSource, /!isViewingThemedWebDesign && \(\s*<nav\s+aria-label="KING SHOP Navigation"/);
    assert.match(catalogViewSource, /isViewingThemedWebDesign \? "pb-0" : "min-h-screen pb-\[76px\]"/);

    // Verify native header auth/share controls & handlers live in WebCarouselLayouts
    assert.match(layoutsSource, /ShowcaseHeaderAuthShareControls/);
    assert.match(layoutsSource, /data-showcase-corner-menu="true"/);
    assert.match(layoutsSource, /aria-label="KING SHOP showcase menu"/);
    assert.match(layoutsSource, /data-menu-item="login"/);
    assert.match(layoutsSource, />LOGIN</);
    assert.match(layoutsSource, /data-menu-item="share"/);
    assert.match(layoutsSource, />SHARE KING SHOP</);
    assert.match(layoutsSource, /navigator\.share/);
    assert.match(layoutsSource, /navigator\.clipboard\.writeText/);
    assert.match(layoutsSource, /onOpenAuth/);

    // Verify default layout still renders clean single BUY NOW and MORE MODELS buttons
    const defaultSeed = structuredClone(seedPage);
    defaultSeed.designStyle = 'default';
    defaultSeed.linkedProductId = 'prod_samsung_s25';
    const defaultHtml = renderToStaticMarkup(
      React.createElement(WebCarouselPageView, {
        page: defaultSeed,
        designStyleOverride: 'default',
        onBack: () => {},
      })
    );
    assert.equal((defaultHtml.match(/>BUY NOW</g) || []).length, 1);
    assert.equal((defaultHtml.match(/>MORE MODELS</g) || []).length, 1);

    // Verify rendered output across all 10 styles removes white bottom space and bottom BUY NOW / MORE MODELS overlay
    for (const style of WEB_PAGE_DESIGN_STYLES) {
      const demoPage = buildSampleShowcasePreviewPage(seedPage, style);
      demoPage.linkedProductId = 'prod_samsung_s25';
      const html = renderToStaticMarkup(
        React.createElement(WebCarouselPageView, {
          page: demoPage,
          designStyleOverride: style.id,
          onBack: () => {},
        })
      );

      // Header must contain the integrated corner menu, LOGIN, and SHARE KING SHOP inside <nav>
      const navMatch = html.match(
        new RegExp(`<nav[^>]*data-layout-header="${style.id}"[\\s\\S]*?<\\/nav>`)
      );
      assert.ok(navMatch, `Missing <nav data-layout-header="${style.id}">`);
      assert.match(navMatch[0], /data-showcase-corner-menu="true"/);
      assert.match(navMatch[0], /aria-label="KING SHOP showcase menu"/);
      assert.match(navMatch[0], /data-menu-item="login"/);
      assert.match(navMatch[0], />LOGIN</);
      assert.match(navMatch[0], /data-menu-item="share"/);
      assert.match(navMatch[0], />SHARE KING SHOP</);

      // No bottom white gap or fixed BUY NOW / MORE MODELS action bar on any of the 10 website designs
      assert.match(html, /\bpb-0\b/, `Expected pb-0 without bottom gap in ${style.id}`);
      assert.doesNotMatch(html, /\bpb-36\b/, `Unexpected pb-36 bottom gap in ${style.id}`);
      assert.doesNotMatch(html, /data-viewport-bottom-action-bar="true"/, `Unexpected bottom action bar in ${style.id}`);
      assert.doesNotMatch(html, />BUY NOW</, `Unexpected BUY NOW button in ${style.id}`);
      assert.doesNotMatch(html, />MORE MODELS</, `Unexpected MORE MODELS button in ${style.id}`);
    }
  });

  it('provides distinct motion profiles, progressive fallback/reduced-motion safety, and section-by-section scroll reveal attributes across default and all 10 website designs without wrapping fixed buttons or header controls', () => {
    // 1. Every design style + default has a registered profile and distinct motion signature
    const allDesignIds = ['default', ...WEB_PAGE_DESIGN_STYLES.map((s) => s.id)] as const;
    const motionSignatures = new Set<string>();
    for (const styleId of allDesignIds) {
      const profile = getDesignMotionProfile(styleId);
      assert.equal(profile.id, styleId);
      assert.ok(WEB_DESIGN_MOTION_PROFILES[styleId]);
      assert.ok(profile.durationMs >= 400 && profile.durationMs <= 1200);
      assert.ok(profile.mediaDurationMs >= profile.durationMs);
      assert.ok(profile.staggerStepMs >= 50);

      const cssVars = getMotionCssVariables(profile);
      assert.equal(cssVars['--ks-reveal-duration'], `${profile.durationMs}ms`);
      assert.equal(cssVars['--ks-reveal-media-duration'], `${profile.mediaDurationMs}ms`);
      assert.equal(cssVars['--ks-reveal-ease'], profile.easing);
      assert.equal(cssVars['--ks-reveal-y'], profile.distanceY);
      assert.equal(cssVars['--ks-reveal-x'], profile.distanceX);
      assert.equal(cssVars['--ks-reveal-photo-scale'], String(profile.photoScale));
      assert.equal(cssVars['--ks-reveal-stagger'], `${profile.staggerStepMs}ms`);

      motionSignatures.add(
        `${profile.durationMs}|${profile.mediaDurationMs}|${profile.easing}|${profile.distanceY}|${profile.distanceX}|${profile.photoScale}|${profile.staggerStepMs}|${profile.clipReveal}`
      );
    }
    assert.equal(motionSignatures.size, allDesignIds.length);
    assert.equal(WEB_DESIGN_MOTION_PROFILES.bold_creative.distanceX, '-16px');
    assert.equal(WEB_DESIGN_MOTION_PROFILES.premium_luxury.clipReveal, true);
    assert.equal(WEB_DESIGN_MOTION_PROFILES.fashion_showcase.clipReveal, true);
    assert.equal(WEB_DESIGN_MOTION_PROFILES.editorial_magazine.clipReveal, true);
    assert.equal(WEB_DESIGN_MOTION_PROFILES.modern_minimal.clipReveal, false);
    assert.equal(WEB_DESIGN_MOTION_PROFILES.modern_technology.clipReveal, false);

    // 2. Reduced motion & no-IntersectionObserver fail-safe decisions
    assert.equal(
      resolveRevealBehavior({ prefersReducedMotion: true, hasIntersectionObserver: true }),
      'reduced_motion'
    );
    assert.equal(
      resolveRevealBehavior({ prefersReducedMotion: false, hasIntersectionObserver: false }),
      'fallback_visible'
    );
    assert.equal(
      resolveRevealBehavior({ prefersReducedMotion: false, hasIntersectionObserver: true }),
      'observer_active'
    );

    // 3. Observer attachment helper: fallback/reduced-motion & active IO lifecycle
    const createMockElement = (top: number, bottom: number) => {
      const attrs: Record<string, string> = {};
      return {
        attrs,
        setAttribute(k: string, v: string) {
          attrs[k] = v;
        },
        getAttribute(k: string) {
          return attrs[k];
        },
        getBoundingClientRect() {
          return { top, bottom } as DOMRect;
        },
      } as unknown as HTMLElement & { attrs: Record<string, string> };
    };

    const elAboveFold = createMockElement(20, 220);
    const elBelowFold = createMockElement(1400, 1800);
    const mockContainer = {
      querySelectorAll() {
        return [elAboveFold, elBelowFold];
      },
    } as unknown as HTMLElement;

    // 3a. Reduced motion sets visible immediately without creating IO
    const reducedResult = attachScrollRevealObserver(mockContainer, { prefersReducedMotion: true });
    assert.equal(reducedResult.mode, 'reduced_motion');
    assert.equal(reducedResult.observedCount, 0);
    assert.equal(elAboveFold.attrs['data-reveal-state'], 'visible');
    assert.equal(elBelowFold.attrs['data-reveal-state'], 'visible');

    // 3b. Active IntersectionObserver toggles pending -> visible -> pending -> disconnects cleanly
    const origIO = globalThis.IntersectionObserver;
    let ioCallback: IntersectionObserverCallback | undefined;
    let disconnected = false;
    const observedTargets: Element[] = [];
    globalThis.IntersectionObserver = class MockIntersectionObserver {
      constructor(cb: IntersectionObserverCallback) {
        ioCallback = cb;
      }
      observe(target: Element) {
        observedTargets.push(target);
      }
      unobserve() {}
      disconnect() {
        disconnected = true;
      }
      takeRecords() {
        return [];
      }
      readonly root = null;
      readonly rootMargin = '';
      readonly thresholds = [0];
    } as unknown as typeof IntersectionObserver;

    try {
      const activeResult = attachScrollRevealObserver(mockContainer, { prefersReducedMotion: false });
      assert.equal(activeResult.mode, 'observer_active');
      assert.equal(activeResult.observedCount, 2);
      assert.equal(observedTargets.length, 2);
      assert.equal(elBelowFold.attrs['data-reveal-state'], 'pending');

      const invokeIo = ioCallback as IntersectionObserverCallback | undefined;
      assert.ok(invokeIo, 'Expected IntersectionObserver callback to be registered');

      // Simulate scrolling below-fold element into viewport
      invokeIo(
        [
          {
            target: elBelowFold,
            isIntersecting: true,
            intersectionRatio: 0.25,
            boundingClientRect: { top: 300, bottom: 700 } as DOMRectReadOnly,
          } as unknown as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver
      );
      assert.equal(elBelowFold.attrs['data-reveal-state'], 'visible');

      // Simulate scrolling back up past top threshold -> resets to pending for replay
      invokeIo(
        [
          {
            target: elBelowFold,
            isIntersecting: false,
            intersectionRatio: 0,
            boundingClientRect: { top: 1100, bottom: 1500 } as DOMRectReadOnly,
          } as unknown as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver
      );
      assert.equal(elBelowFold.attrs['data-reveal-state'], 'pending');

      activeResult.disconnect();
      assert.equal(disconnected, true);
    } finally {
      globalThis.IntersectionObserver = origIO;
    }

    // 4. Rendered Showcase Pages across default + all 10 designs emit reveal attributes cleanly
    const sampleState = createDefaultWebCarouselSystemState();
    const seedPage = sampleState.pages[0];

    for (const styleId of allDesignIds) {
      const styleMeta = WEB_PAGE_DESIGN_STYLES.find((s) => s.id === styleId);
      const pageForStyle = styleMeta ? buildSampleShowcasePreviewPage(seedPage, styleMeta) : structuredClone(seedPage);
      pageForStyle.designStyle = styleId;
      pageForStyle.linkedProductId = 'prod_samsung_s25';
      pageForStyle.socialLinks = {
        instagram: 'https://instagram.com/kingshop',
        youtube: 'https://youtube.com/@kingshop',
      };
      const fullImageSection = createSectionTemplate('full_image_screen') as WebFullImageScreenSection;
      fullImageSection.imageUrl = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=1200';
      fullImageSection.alt = 'Hero Full Screen Test Visual';

      const imageSection = createSectionTemplate('image');
      if (imageSection.type === 'image') {
        imageSection.imageUrl = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=1200';
      }

      const imageTextSection = createSectionTemplate('image_text');
      if (imageTextSection.type === 'image_text') {
        imageTextSection.imageUrl = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=1200';
      }

      const carouselSection = createSectionTemplate('horizontal_carousel');
      if (carouselSection.type === 'horizontal_carousel') {
        carouselSection.items = [
          {
            id: 'c_item_1',
            title: 'Studio Edition',
            subtitle: 'Flagship finish',
            badge: 'NEW',
            imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800',
            ctaText: 'View Model',
            ctaUrl: 'https://example.com/studio',
          },
          {
            id: 'c_item_2',
            title: 'Carbon Travel',
            subtitle: 'Lightweight build',
            badge: 'LIMITED',
            imageUrl: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=800',
            ctaText: '',
            ctaUrl: '',
          },
        ];
      }

      const gallerySection = createSectionTemplate('photo_gallery');
      if (gallerySection.type === 'photo_gallery') {
        gallerySection.images = [
          {
            id: 'gal_test_1',
            url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800',
            title: 'Gallery View 1',
            description: 'Angle 1',
          },
          {
            id: 'gal_test_2',
            url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800',
            title: 'Gallery View 2',
            description: 'Angle 2',
          },
        ];
      }

      pageForStyle.sections = [
        createSectionTemplate('heading_description'),
        imageSection,
        createSectionTemplate('video'),
        imageTextSection,
        createSectionTemplate('video_text'),
        createSectionTemplate('custom_content'),
        fullImageSection,
        createSectionTemplate('promo_banner'),
        carouselSection,
        gallerySection,
      ];

      const html = renderToStaticMarkup(
        React.createElement(WebCarouselPageView, {
          page: pageForStyle,
          designStyleOverride: styleId,
          onBack: () => {},
        })
      );

      const expectedProfile = getDesignMotionProfile(styleId);
      assert.match(html, /\bks-reveal-root\b/, `Missing ks-reveal-root in ${styleId}`);
      assert.ok(html.includes(`data-motion-style="${styleId}"`), `Missing data-motion-style in ${styleId}`);
      assert.ok(
        html.includes(`data-reveal-clip="${expectedProfile.clipReveal ? 'true' : 'false'}"`),
        `Missing data-reveal-clip in ${styleId}`
      );
      assert.ok(
        html.includes(`--ks-reveal-duration:${expectedProfile.durationMs}ms`),
        `Missing --ks-reveal-duration CSS var in ${styleId}`
      );
      assert.match(html, /data-reveal="hero-media"/, `Missing hero-media reveal in ${styleId}`);
      assert.match(html, /data-reveal="photo"/, `Missing photo reveal in ${styleId}`);
      assert.match(html, /data-reveal="video"/, `Missing video reveal in ${styleId}`);
      assert.match(html, /data-reveal="full-screen"/, `Missing full-screen reveal in ${styleId}`);
      assert.match(html, /data-reveal="card"/, `Missing card reveal in ${styleId}`);
      assert.match(html, /data-reveal="gallery-item"/, `Missing gallery-item reveal in ${styleId}`);
      assert.match(html, /data-reveal="text"/, `Missing text reveal in ${styleId}`);
      assert.match(html, /data-reveal="footer"/, `Missing footer reveal in ${styleId}`);

      if (styleId === 'bold_creative') {
        assert.match(html, /data-reveal="directional"/);
      }

      // Fixed BUY NOW / MORE MODELS action bar (on default layout) must NEVER be hidden behind a reveal element;
      // the 10 website designs omit it completely
      if (styleId === 'default') {
        const actionBarFragment = html.match(
          /<div[^>]*data-viewport-bottom-action-bar="true"[\s\S]*?<\/div>/
        );
        assert.ok(actionBarFragment, `Missing fixed bottom action bar in ${styleId}`);
        assert.doesNotMatch(actionBarFragment[0], /data-reveal=/);
      } else {
        assert.doesNotMatch(html, /data-viewport-bottom-action-bar="true"/);
      }

      // Native header menu nav must stay always visible without data-reveal on <nav>
      const navOpenTag = html.match(new RegExp(`<nav[^>]*data-layout-header="${styleId}"[^>]*>`));
      if (navOpenTag) {
        assert.doesNotMatch(navOpenTag[0], /data-reveal=/);
      }
    }
  });

  it('renders distinct Photo Upload Studio and Video Upload Studio panels with batch dropzones, inline preview, poster controls, focal framing, ordering & media file validation', () => {
    const state = createDefaultWebCarouselSystemState();
    const page = structuredClone(state.pages[0]);
    page.brandCover.bannerPhotos = [
      {
        id: 'banner_test_1',
        imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/banner1.jpg',
        order: 1,
        enabled: true,
        alt: 'Banner 1',
        objectPosition: 'top',
      },
    ];
    const vSection = createSectionTemplate('video', page.sections.length + 1) as WebVideoSection;
    vSection.videoUrl = 'https://res.cloudinary.com/demo/video/upload/v1/showcase.mp4';
    vSection.posterUrl = 'https://res.cloudinary.com/demo/image/upload/v1/poster.jpg';
    vSection.title = 'Flagship Film';
    page.sections.push(vSection);

    const photoStudioMarkup = renderToStaticMarkup(
      React.createElement(PhotoUploadStudioPanel, {
        page,
        onUpdatePage: () => {},
        onMutatePage: () => {},
        showToast: () => {},
      })
    );

    assert.match(photoStudioMarkup, /data-photo-upload-studio="true"/);
    assert.match(photoStudioMarkup, /Photo Upload Studio/);
    assert.match(photoStudioMarkup, /data-photo-dropzone="true"/);
    assert.match(photoStudioMarkup, /data-photo-studio-target="brand_banner"/);
    assert.match(photoStudioMarkup, /data-photo-studio-target="full_screen"/);
    assert.match(photoStudioMarkup, /data-photo-studio-target="mini_gallery"/);
    assert.match(photoStudioMarkup, /data-photo-studio-target="image_sections"/);
    assert.match(photoStudioMarkup, /Cover Preview/);
    assert.match(photoStudioMarkup, /Focus: Top/);
    assert.match(photoStudioMarkup, /draggable="true"/);
    assert.match(photoStudioMarkup, /Replace/);
    assert.match(photoStudioMarkup, /Remove/);

    const videoStudioMarkup = renderToStaticMarkup(
      React.createElement(VideoUploadStudioPanel, {
        page,
        onUpdatePage: () => {},
        onMutatePage: () => {},
        showToast: () => {},
      })
    );

    assert.match(videoStudioMarkup, /data-video-upload-studio="true"/);
    assert.match(videoStudioMarkup, /Video Upload Studio/);
    assert.match(videoStudioMarkup, /data-video-dropzone="true"/);
    assert.match(videoStudioMarkup, /<video[^>]*controls/);
    assert.match(videoStudioMarkup, /poster="https:\/\/res\.cloudinary\.com\/demo\/image\/upload\/v1\/poster\.jpg"/);
    assert.match(videoStudioMarkup, /Change Poster/);
    assert.match(videoStudioMarkup, /Replace Video/);
    assert.match(videoStudioMarkup, /Autoplay Muted/);
    assert.match(videoStudioMarkup, /Enable Mini-Player/);
    assert.match(videoStudioMarkup, /draggable="true"/);

    // Confirm both studios are integrated as separate sub-tabs inside WebCarouselAdminSection
    const adminSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/WebCarouselAdminSection.tsx'),
      'utf8'
    );
    assert.match(adminSource, /PhotoUploadStudioPanel/);
    assert.match(adminSource, /VideoUploadStudioPanel/);
    assert.match(adminSource, /Photo Upload Studio/);
    assert.match(adminSource, /Video Upload Studio/);

    // File validation helper enforces format & size limits accurately
    assert.equal(
      validateShowcaseMediaFile({ name: 'hero.webp', type: 'image/webp', size: 1024 * 1024 }, 'image').valid,
      true
    );
    assert.equal(
      validateShowcaseMediaFile({ name: 'oversized.jpg', type: 'image/jpeg', size: 12 * 1024 * 1024 }, 'image').valid,
      false
    );
    assert.equal(
      validateShowcaseMediaFile({ name: 'vector.svg', type: 'image/svg+xml', size: 2048 }, 'image').valid,
      false
    );
    assert.equal(
      validateShowcaseMediaFile({ name: 'reel.mp4', type: 'video/mp4', size: 10 * 1024 * 1024 }, 'video').valid,
      true
    );
    assert.equal(
      validateShowcaseMediaFile({ name: 'huge.mp4', type: 'video/mp4', size: 55 * 1024 * 1024 }, 'video').valid,
      false
    );
    assert.equal(
      validateShowcaseMediaFile({ name: 'photo.jpg', type: 'image/jpeg', size: 2048 }, 'video').valid,
      false
    );
  });

  it('keeps Premium Scroll Reveal and Airborne Reveal separate, supports independent per-page animation selection without overwriting content, and attaches reduced-motion-safe parallax', () => {
    // 1. Animation IDs & resolution helpers
    assert.equal(sanitizeWebPageAnimationStyleId('airborne_reveal'), 'airborne_reveal');
    assert.equal(sanitizeWebPageAnimationStyleId('premium_scroll_reveal'), 'premium_scroll_reveal');
    assert.equal(sanitizeWebPageAnimationStyleId('unknown_value'), 'premium_scroll_reveal');

    const baseState = createDefaultWebCarouselSystemState();
    const targetPage = structuredClone(baseState.pages[0]);
    targetPage.designStyle = 'royal_atelier';
    targetPage.linkedProductId = 'prod_royal_99';
    targetPage.brandName = 'Royal';
    baseState.pages[0] = targetPage;

    // Existing 20 designs resolve to premium_scroll_reveal unless explicitly changed
    assert.equal(resolveShowcaseAnimationStyle(targetPage), 'premium_scroll_reveal');

    // Design 21 defaults to airborne_reveal when no explicit override is stored
    assert.equal(
      resolveShowcaseAnimationStyle({ designStyle: 'airborne_reveal', animationStyle: undefined }),
      'airborne_reveal'
    );

    // 2. Switching animationStyle per page preserves designStyle, sections, media, links, and other pages
    const otherPageJson = JSON.stringify(baseState.pages[1]);
    const withAirborne = applyWebPageAnimationStyle(
      baseState,
      targetPage.id,
      'airborne_reveal' as WebPageAnimationStyleId
    );
    const updatedPage = withAirborne.pages[0];
    assert.equal(updatedPage.animationStyle, 'airborne_reveal');
    assert.equal(updatedPage.designStyle, 'royal_atelier');
    assert.equal(updatedPage.linkedProductId, 'prod_royal_99');
    assert.deepEqual(updatedPage.sections, targetPage.sections);
    assert.deepEqual(updatedPage.brandCover, targetPage.brandCover);
    assert.equal(JSON.stringify(withAirborne.pages[1]), otherPageJson);

    // Switching back to premium_scroll_reveal leaves layout & content intact
    const withPremium = applyWebPageAnimationStyle(
      withAirborne,
      targetPage.id,
      'premium_scroll_reveal'
    );
    assert.equal(withPremium.pages[0].animationStyle, 'premium_scroll_reveal');
    assert.equal(withPremium.pages[0].designStyle, 'royal_atelier');
    assert.deepEqual(withPremium.pages[0].sections, targetPage.sections);

    // 3. Rendered output separates Premium Scroll Reveal vs Airborne Reveal cleanly
    const richRoyalWithAirborne = buildSampleShowcasePreviewPage(
      updatedPage,
      getWebPageDesignTheme('royal_atelier')
    );
    richRoyalWithAirborne.designStyle = 'royal_atelier';
    richRoyalWithAirborne.animationStyle = 'airborne_reveal';

    const airborneOnRoyalHtml = renderToStaticMarkup(
      React.createElement(WebCarouselPageView, {
        page: richRoyalWithAirborne,
        onBack: () => {},
      })
    );
    assert.match(airborneOnRoyalHtml, /data-design-style="royal_atelier"/);
    assert.match(airborneOnRoyalHtml, /data-animation-style="airborne_reveal"/);
    assert.match(airborneOnRoyalHtml, /data-reveal="video"/);

    // Compare against same layout on Premium Scroll Reveal
    const richRoyalWithPremium = structuredClone(richRoyalWithAirborne);
    richRoyalWithPremium.animationStyle = 'premium_scroll_reveal';
    const premiumOnRoyalHtml = renderToStaticMarkup(
      React.createElement(WebCarouselPageView, {
        page: richRoyalWithPremium,
        onBack: () => {},
      })
    );
    assert.match(premiumOnRoyalHtml, /data-design-style="royal_atelier"/);
    assert.match(premiumOnRoyalHtml, /data-animation-style="premium_scroll_reveal"/);

    // Design 21 standalone layout emits airborne parallax markers and clean structure
    const airbornePage = buildSampleShowcasePreviewPage(
      targetPage,
      getWebPageDesignTheme('airborne_reveal')
    );
    airbornePage.designStyle = 'airborne_reveal';
    airbornePage.animationStyle = 'airborne_reveal';
    const airborneLayoutHtml = renderToStaticMarkup(
      React.createElement(WebCarouselPageView, {
        page: airbornePage,
        designStyleOverride: 'airborne_reveal',
        onBack: () => {},
      })
    );
    assert.match(airborneLayoutHtml, /data-layout-template="airborne_reveal"/);
    assert.match(airborneLayoutHtml, /data-animation-style="airborne_reveal"/);
    assert.match(airborneLayoutHtml, /data-airborne-parallax="true"/);

    // 4. Parallax helper respects disabled & reduced-motion modes without leaving listeners
    const removedProps: string[] = [];
    const mockTarget = {
      getAttribute: () => 'visible',
      getBoundingClientRect: () => ({ top: 100, height: 300, bottom: 400 }),
      style: {
        setProperty() {},
        removeProperty(prop: string) {
          removedProps.push(prop);
        },
      },
    } as unknown as HTMLElement;
    const mockContainer = {
      querySelectorAll: () => [mockTarget],
    } as unknown as HTMLElement;

    const disabledParallax = attachAirborneParallax(mockContainer, {
      enabled: false,
      prefersReducedMotion: false,
    });
    assert.equal(disabledParallax.active, false);
    assert.ok(removedProps.includes('--ks-air-parallax-y'));

    const reducedParallax = attachAirborneParallax(mockContainer, {
      enabled: true,
      prefersReducedMotion: true,
    });
    assert.equal(reducedParallax.active, false);

    // 5. CSS keeps Premium Scroll Reveal rules intact and scopes Airborne Reveal 3D floating motion separately
    const indexCss = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf8');
    assert.match(indexCss, /\.ks-reveal-root\[data-animation-style='airborne_reveal'\]/);
    assert.match(indexCss, /perspective\(1200px\)/);
    assert.match(indexCss, /rotateX\(/);
    assert.match(indexCss, /--ks-air-parallax-y/);

    // 6. Super Admin builder exposes independent Animation Style selector
    const adminSource = fs.readFileSync(
      path.join(process.cwd(), 'src/components/WebCarouselAdminSection.tsx'),
      'utf8'
    );
    assert.match(adminSource, /data-animation-style-select="true"/);
    assert.match(adminSource, /handleApplyAnimationStyle/);
    assert.match(adminSource, /Premium Scroll Reveal/);
    assert.match(adminSource, /Airborne Reveal/);
  });
});




