import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  Timestamp,
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import { SpecialOffer, SpecialOfferMediaType } from '../types/catalog';
import { handleFirestoreError, OperationType } from './firestoreErrorHandler';
import {
  deriveOfferVideoPosterUrl,
  getVisibleSpecialOffers,
  parseOfferBoundaryMs,
  sanitizeImageUrl,
  sanitizeOfferMediaUrl,
  sortSpecialOffers,
  validateSpecialOfferDraft,
} from '../utils/specialOffers';

export const SPECIAL_OFFERS_COLLECTION = 'king_shop_special_offers';
const AUTHORIZED_ADMIN_EMAIL = 'waqaahmad1230@gmail.com';

function assertSuperAdmin(path: string): void {
  const currentUser = auth.currentUser;
  const adminEmail = currentUser?.email || null;
  if (!adminEmail || adminEmail !== AUTHORIZED_ADMIN_EMAIL || currentUser?.emailVerified === false) {
    const errorMsg = `Super Admin authentication required (${AUTHORIZED_ADMIN_EMAIL}). Please sign in first.`;
    handleFirestoreError(new Error(errorMsg), OperationType.WRITE, path);
  }
}

export type SpecialOfferPayloadInput = Omit<SpecialOffer, 'id' | 'createdAt' | 'updatedAt'>;

function buildSanitizedOfferPayload(
  input: SpecialOfferPayloadInput,
  timestamps: { createdAt?: string; updatedAt: string }
): Record<string, unknown> {
  const validation = validateSpecialOfferDraft(input);
  if (!validation.valid) {
    throw new Error(validation.error || 'Invalid special offer data.');
  }

  const cleanProductIds = Array.from(
    new Set(
      (Array.isArray(input.productIds) ? input.productIds : [])
        .map((id) => (typeof id === 'string' ? id.trim() : ''))
        .filter((id) => /^[a-zA-Z0-9_-]{1,128}$/.test(id))
    )
  ).slice(0, 30);

  const originalPrice =
    input.originalPrice !== undefined &&
    input.originalPrice !== null &&
    !Number.isNaN(Number(input.originalPrice))
      ? Number(input.originalPrice)
      : null;

  const discountedPrice =
    input.discountedPrice !== undefined &&
    input.discountedPrice !== null &&
    !Number.isNaN(Number(input.discountedPrice))
      ? Number(input.discountedPrice)
      : null;

  const startAtClean = input.startAt && input.startAt.trim() ? input.startAt.trim() : null;
  const endAtClean = input.endAt && input.endAt.trim() ? input.endAt.trim() : null;
  const startMs = parseOfferBoundaryMs(startAtClean, 'start');
  const endMs = parseOfferBoundaryMs(endAtClean, 'end');

  const cleanImageUrl = sanitizeImageUrl(input.imageUrl);
  const cleanVideoUrl = sanitizeOfferMediaUrl(input.videoUrl);
  const cleanVideoThumbnailUrl = cleanVideoUrl
    ? deriveOfferVideoPosterUrl(cleanVideoUrl, input.videoThumbnailUrl)
    : '';
  const mediaType: SpecialOfferMediaType =
    input.mediaType === 'video' && cleanVideoUrl
      ? 'video'
      : !cleanImageUrl && cleanVideoUrl
        ? 'video'
        : 'image';

  const payload: Record<string, unknown> = {
    title: input.title.trim(),
    shortDescription: (input.shortDescription || '').trim(),
    description: (input.description || '').trim(),
    imageUrl: cleanImageUrl,
    mediaType,
    videoUrl: cleanVideoUrl,
    videoThumbnailUrl: cleanVideoThumbnailUrl,
    badgeText: (input.badgeText || '').trim().slice(0, 40),
    originalPrice,
    discountedPrice,
    isLimitedOffer: Boolean(input.isLimitedOffer),
    productIds: cleanProductIds,
    startAt: startAtClean,
    endAt: endAtClean,
    effectiveStartAt: startMs !== null ? Timestamp.fromMillis(startMs) : null,
    effectiveEndAt: endMs !== null ? Timestamp.fromMillis(endMs) : null,
    isActive: Boolean(input.isActive),
    displayOrder: Number.isFinite(Number(input.displayOrder)) ? Number(input.displayOrder) : 0,
    updatedAt: timestamps.updatedAt,
  };

  if (timestamps.createdAt) {
    payload.createdAt = timestamps.createdAt;
  }

  return payload;
}

export function mapDocToSpecialOffer(id: string, data: Record<string, any>): SpecialOffer {
  const imageUrl = sanitizeImageUrl(data.imageUrl);
  const videoUrl = sanitizeOfferMediaUrl(data.videoUrl);
  const videoThumbnailUrl = deriveOfferVideoPosterUrl(videoUrl, data.videoThumbnailUrl);
  const mediaType: SpecialOfferMediaType =
    data.mediaType === 'video' && videoUrl
      ? 'video'
      : !imageUrl && videoUrl
        ? 'video'
        : 'image';

  return {
    id,
    title: typeof data.title === 'string' ? data.title : 'Special Offer',
    shortDescription: typeof data.shortDescription === 'string' ? data.shortDescription : '',
    description: typeof data.description === 'string' ? data.description : '',
    imageUrl,
    mediaType,
    videoUrl: videoUrl || undefined,
    videoThumbnailUrl: videoThumbnailUrl || undefined,
    badgeText: typeof data.badgeText === 'string' ? data.badgeText : '',
    originalPrice:
      typeof data.originalPrice === 'number' && Number.isFinite(data.originalPrice)
        ? data.originalPrice
        : null,
    discountedPrice:
      typeof data.discountedPrice === 'number' && Number.isFinite(data.discountedPrice)
        ? data.discountedPrice
        : null,
    isLimitedOffer: Boolean(data.isLimitedOffer),
    productIds: Array.isArray(data.productIds)
      ? data.productIds.filter((pid: unknown): pid is string => typeof pid === 'string' && pid.trim().length > 0)
      : [],
    startAt: typeof data.startAt === 'string' && data.startAt.trim() ? data.startAt.trim() : null,
    endAt: typeof data.endAt === 'string' && data.endAt.trim() ? data.endAt.trim() : null,
    isActive: data.isActive === true,
    displayOrder: typeof data.displayOrder === 'number' && Number.isFinite(data.displayOrder) ? data.displayOrder : 0,
    createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
  };
}

/**
 * Fetches authoritative server epoch time (ms) from `/api/shop/special-offers`
 * so scheduled/expired Pending states stay synchronized with server time.
 */
export async function fetchServerClockNowMs(signal?: AbortSignal): Promise<number> {
  const res = await fetch('/api/shop/special-offers', {
    method: 'GET',
    signal,
    headers: { Accept: 'application/json' },
  });
  if (res.ok) {
    const json = await res.json().catch(() => null);
    const serverMs = typeof json?.serverNow === 'string' ? Date.parse(json.serverNow) : NaN;
    if (Number.isFinite(serverMs)) {
      return serverMs;
    }
  }
  const dateHeader = res.headers.get('Date');
  const headerMs = dateHeader ? Date.parse(dateHeader) : NaN;
  return Number.isFinite(headerMs) ? headerMs : Date.now();
}

/**
 * Subscribe to KING SHOP special offers.
 * - Admin (`includeInactive === true`): uses a single real-time Firestore listener authorized by `allow list: if isAdmin()`.
 * - Customer (`includeInactive === false`): reads strictly via server-enforced `/api/shop/special-offers`
 *   using server clock evaluation and periodic/visibility re-sync so scheduled/expired offers
 *   transition cleanly without trusting client clocks alone.
 */
export function subscribeSpecialOffers(
  includeInactive: boolean,
  callback: (offers: SpecialOffer[]) => void,
  onError?: (err: unknown) => void,
  onServerTime?: (serverNowMs: number) => void
): () => void {
  if (!includeInactive) {
    const controller = new AbortController();
    let cancelled = false;
    let hasLoadedOnce = false;

    const loadCustomerOffers = async () => {
      try {
        const res = await fetch('/api/shop/special-offers', {
          method: 'GET',
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) {
          throw new Error(`Failed to fetch special offers (${res.status})`);
        }
        const json = await res.json();
        const serverNowMs =
          typeof json?.serverNow === 'string' && Number.isFinite(Date.parse(json.serverNow))
            ? Date.parse(json.serverNow)
            : Date.now();
        const rawList = Array.isArray(json?.offers) ? json.offers : [];
        const mapped = rawList.map((entry: any) =>
          mapDocToSpecialOffer(String(entry?.id || ''), entry || {})
        );
        if (!cancelled) {
          hasLoadedOnce = true;
          onServerTime?.(serverNowMs);
          callback(getVisibleSpecialOffers(mapped, serverNowMs));
        }
      } catch (err: any) {
        if (err?.name === 'AbortError' || cancelled) return;
        console.warn('Notice: /api/shop/special-offers fetch notice:', err?.message || err);
        if (onError) onError(err);
        if (!hasLoadedOnce) {
          callback([]);
        }
      }
    };

    void loadCustomerOffers();

    const intervalId =
      typeof window !== 'undefined'
        ? window.setInterval(() => {
            if (typeof document === 'undefined' || !document.hidden) {
              void loadCustomerOffers();
            }
          }, 60_000)
        : null;

    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        void loadCustomerOffers();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      cancelled = true;
      controller.abort();
      if (intervalId !== null) window.clearInterval(intervalId);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }

  const colRef = collection(db, SPECIAL_OFFERS_COLLECTION);
  const targetQuery = query(colRef);

  return onSnapshot(
    targetQuery,
    (snapshot) => {
      const list: SpecialOffer[] = [];
      snapshot.forEach((docSnap) => {
        const offer = mapDocToSpecialOffer(
          docSnap.id,
          docSnap.data({ serverTimestamps: 'estimate' })
        );
        list.push(offer);
      });
      callback(sortSpecialOffers(list));
    },
    (err) => {
      console.warn('Notice: king_shop_special_offers admin snapshot notice:', err?.message || err);
      if (onError) onError(err);
    }
  );
}

export async function createSpecialOffer(input: SpecialOfferPayloadInput): Promise<string> {
  assertSuperAdmin(SPECIAL_OFFERS_COLLECTION);
  const now = new Date().toISOString();
  const payload = buildSanitizedOfferPayload(input, { createdAt: now, updatedAt: now });

  try {
    const docRef = await addDoc(collection(db, SPECIAL_OFFERS_COLLECTION), payload);
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, SPECIAL_OFFERS_COLLECTION);
  }
}

export async function updateSpecialOffer(
  offerId: string,
  input: SpecialOfferPayloadInput
): Promise<void> {
  assertSuperAdmin(`${SPECIAL_OFFERS_COLLECTION}/${offerId}`);
  const now = new Date().toISOString();
  const payload = buildSanitizedOfferPayload(input, { updatedAt: now });

  try {
    await updateDoc(doc(db, SPECIAL_OFFERS_COLLECTION, offerId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${SPECIAL_OFFERS_COLLECTION}/${offerId}`);
  }
}

export async function updateSpecialOfferOrder(
  offerId: string,
  displayOrder: number
): Promise<void> {
  assertSuperAdmin(`${SPECIAL_OFFERS_COLLECTION}/${offerId}`);
  try {
    await updateDoc(doc(db, SPECIAL_OFFERS_COLLECTION, offerId), {
      displayOrder: Number.isFinite(displayOrder) ? displayOrder : 0,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${SPECIAL_OFFERS_COLLECTION}/${offerId}`);
  }
}

export async function toggleSpecialOfferStatus(
  offerId: string,
  isActive: boolean
): Promise<void> {
  assertSuperAdmin(`${SPECIAL_OFFERS_COLLECTION}/${offerId}`);
  try {
    await updateDoc(doc(db, SPECIAL_OFFERS_COLLECTION, offerId), {
      isActive: Boolean(isActive),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${SPECIAL_OFFERS_COLLECTION}/${offerId}`);
  }
}

export async function deleteSpecialOffer(offerId: string): Promise<void> {
  assertSuperAdmin(`${SPECIAL_OFFERS_COLLECTION}/${offerId}`);
  try {
    await deleteDoc(doc(db, SPECIAL_OFFERS_COLLECTION, offerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${SPECIAL_OFFERS_COLLECTION}/${offerId}`);
  }
}
