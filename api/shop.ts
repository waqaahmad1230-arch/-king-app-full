import express from 'express';
import {
  getFirebaseAdminApp,
  verifyFirebaseBearerToken,
  isVerifiedSuperAdmin,
  scrubBasicSecretText,
} from './_lib/authCore.cjs';
// @ts-ignore
import * as shopCore from './_lib/shopCore.cjs';

const registerKingShopRoutes = (shopCore as any).registerKingShopRoutes;

let cachedApp: any = null;

function getCachedApp() {
  if (cachedApp) return cachedApp;

  const app = express();
  app.set('trust proxy', 1);
  const standardJsonParser = express.json({ limit: '16kb' });
  app.use((req, res, next) => {
    if (req.path === '/api/shop/admin/ai-scan-product') {
      return next();
    }
    return standardJsonParser(req, res, next);
  });

  const { app: adminApp } = getFirebaseAdminApp();

  const authenticateFirebaseToken = async (req: any, res: any, next: any) => {
    const authHeader = req.headers?.authorization;
    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: { message: 'Authentication required. Missing or invalid Bearer token.' } });
    }
    const caller = await verifyFirebaseBearerToken(authHeader);
    if (!caller || !caller.uid) {
      return res.status(401).json({ error: { message: 'Invalid or expired authentication token.' } });
    }
    req.user = caller;
    next();
  };

  const requireSuperAdmin = (req: any, res: any, next: any) => {
    const caller = req.user;
    if (!isVerifiedSuperAdmin(caller)) {
      return res.status(403).json({ error: { message: 'Access denied. Verified Super Admin privileges required.' } });
    }
    next();
  };

  const generalApiRateLimiter = (_req: any, _res: any, next: any) => {
    next();
  };

  if (typeof registerKingShopRoutes === 'function') {
    registerKingShopRoutes(
      app,
      adminApp,
      authenticateFirebaseToken,
      requireSuperAdmin,
      generalApiRateLimiter
    );
  } else {
    console.error('[/api/shop] registerKingShopRoutes is not a function in shopCore.cjs');
  }

  cachedApp = app;
  return cachedApp;
}

export default async function handler(req: any, res: any) {
  try {
    const queryPath = req?.query?.path;
    if (queryPath) {
      const sub = Array.isArray(queryPath) ? queryPath.join('/') : String(queryPath);
      const cleanSub = sub.replace(/^\/+/, '');
      if (cleanSub) {
        req.url = `/api/shop/${cleanSub}`;
      } else {
        req.url = '/api/shop';
      }
    } else if (req.url && !req.url.startsWith('/api/shop')) {
      const parsed = new URL(req.url, 'https://localhost');
      req.url = `/api/shop${parsed.pathname.replace(/^\/api\/shop/, '')}${parsed.search}`;
    }

    const app = getCachedApp();
    return app(req, res);
  } catch (err: any) {
    const safeMsg = scrubBasicSecretText(err?.message || 'KING SHOP API server error.');
    console.error('[/api/shop] Unhandled error:', safeMsg);
    return res.status(500).json({ error: { message: safeMsg } });
  }
}
