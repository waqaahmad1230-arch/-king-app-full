import express from 'express';
import {
  getFirebaseAdminApp,
  verifyFirebaseBearerToken,
  isVerifiedSuperAdmin,
  scrubBasicSecretText,
} from './_lib/authCore.cjs';
// @ts-ignore
import * as shopCore from './_lib/shopCore.cjs';

const registerKingShopRoutes =
  (shopCore as any).registerKingShopRoutes || (shopCore as any).default?.registerKingShopRoutes;

let cachedApp: any = null;

function getCachedApp() {
  if (cachedApp) return cachedApp;

  const app = express();
  app.set('trust proxy', 1);

  const standardJsonParser = express.json({ limit: '16kb' });
  app.use((req: any, res: any, next: any) => {
    if (
      req.path === '/api/shop/admin/ai-scan-product' ||
      req.path === '/api/shop/admin/ai-scan-multi-models' ||
      req.path === '/api/shop/admin/save-scanned-catalog-models' ||
      req.path === '/api/shop/admin/web-carousels' ||
      req.path.startsWith('/api/shop/admin/mobile-discovery/')
    ) {
      return next();
    }
    if (req.body !== undefined && !req._body) {
      if (typeof req.body === 'string') {
        try {
          req.body = req.body.trim() ? JSON.parse(req.body) : {};
        } catch {
          return res.status(400).json({ error: { message: 'Malformed JSON request body.' } });
        }
      } else if (Buffer.isBuffer(req.body)) {
        try {
          const txt = req.body.toString('utf8').trim();
          req.body = txt ? JSON.parse(txt) : {};
        } catch {
          return res.status(400).json({ error: { message: 'Malformed JSON request body.' } });
        }
      }
      req._body = true;
      return next();
    }
    return standardJsonParser(req, res, next);
  });

  const { app: adminApp } = getFirebaseAdminApp();

  const authenticateFirebaseToken = async (req: any, res: any, next: any) => {
    try {
      const authHeader = req.headers?.authorization;
      if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: { message: 'Authentication required. Missing or invalid Bearer token.' } });
      }
      const caller = await verifyFirebaseBearerToken(authHeader);
      if (!caller || !caller.uid) {
        return res.status(401).json({ error: { message: 'Invalid or expired authentication token.' } });
      }
      req.user = caller;
      return next();
    } catch (err: any) {
      const safeErr = scrubBasicSecretText(err?.message || 'Authentication verification failed.');
      console.error('[/api/shop] Auth verification error:', safeErr);
      return res.status(401).json({ error: { message: 'Authentication verification failed.' } });
    }
  };

  const requireSuperAdmin = (req: any, res: any, next: any) => {
    const caller = req.user;
    if (!isVerifiedSuperAdmin(caller)) {
      return res.status(403).json({ error: { message: 'Access denied. Verified Super Admin privileges required.' } });
    }
    return next();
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

  // Ensure ALL Express API errors (e.g., payload too large, malformed JSON, upstream errors)
  // ALWAYS return structured JSON, never HTML or plain text.
  app.use((err: any, _req: any, res: any, next: any) => {
    if (res.headersSent) {
      return next(err);
    }
    const errType = String(err?.type || '');
    const status =
      errType === 'entity.too.large'
        ? 413
        : errType === 'entity.parse.failed' || err instanceof SyntaxError
        ? 400
        : typeof err?.status === 'number' && err.status >= 400 && err.status < 600
        ? err.status
        : 500;
    const message =
      errType === 'entity.too.large'
        ? 'Request payload exceeds server limit. Please select a smaller image.'
        : status === 400
        ? 'Malformed JSON request body.'
        : scrubBasicSecretText(err?.message || 'KING SHOP API server error.');

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.status(status).json({ error: { message } });
  });

  cachedApp = app;
  return cachedApp;
}

export default async function handler(req: any, res: any) {
  try {
    const parsedUrl = new URL(req.url || '/api/shop', 'https://localhost');
    const queryPath = req?.query?.path ?? parsedUrl.searchParams.get('path');
    if (queryPath) {
      const sub = Array.isArray(queryPath) ? queryPath.join('/') : String(queryPath);
      const cleanSub = sub.replace(/^\/+/, '');
      parsedUrl.searchParams.delete('path');
      const remainingSearch = parsedUrl.searchParams.toString();
      const qs = remainingSearch ? `?${remainingSearch}` : '';
      req.url = cleanSub ? `/api/shop/${cleanSub}${qs}` : `/api/shop${qs}`;
    } else if (req.url && !req.url.startsWith('/api/shop')) {
      req.url = `/api/shop${parsedUrl.pathname.replace(/^\/api\/shop/, '')}${parsedUrl.search}`;
    }

    const app = getCachedApp();
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      res.once('finish', done);
      res.once('close', done);
      app(req, res, (err: any) => {
        if (!res.headersSent) {
          const safeMsg = scrubBasicSecretText(err?.message || 'KING SHOP API route not found.');
          const status = err ? (typeof err?.status === 'number' ? err.status : 500) : 404;
          res.status(status).json({ error: { message: safeMsg } });
        }
        done();
      });
    });
  } catch (err: any) {
    const safeMsg = scrubBasicSecretText(err?.message || 'KING SHOP API server error.');
    console.error('[/api/shop] Unhandled error:', safeMsg);
    if (!res.headersSent) {
      return res.status(500).json({ error: { message: safeMsg } });
    }
  }
}
