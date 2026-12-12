import { auth } from '../firebase';
import type { WebCarouselSystemState } from '../types/webCarousel';
import {
  createDefaultWebCarouselSystemState,
  filterPublishedWebCarouselState,
  sanitizeWebCarouselSystemState,
} from './webCarousel';

export const WEB_CAROUSELS_STORAGE_KEY = 'king_shop_web_carousels_v1';
export const WEB_CAROUSELS_UPDATED_EVENT = 'king_shop_web_carousels_updated';

let inMemoryWebCarouselState: WebCarouselSystemState | null = null;

export function getStoredWebCarouselState(): WebCarouselSystemState {
  if (inMemoryWebCarouselState) {
    return inMemoryWebCarouselState;
  }
  if (typeof window === 'undefined') {
    const defaults = createDefaultWebCarouselSystemState();
    inMemoryWebCarouselState = defaults;
    return defaults;
  }
  try {
    const raw = localStorage.getItem(WEB_CAROUSELS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const sanitized = sanitizeWebCarouselSystemState(parsed);
      inMemoryWebCarouselState = sanitized;
      return sanitized;
    }
  } catch (err) {
    console.warn('Failed to read web carousel cache:', err);
  }
  const defaults = createDefaultWebCarouselSystemState();
  inMemoryWebCarouselState = defaults;
  try {
    localStorage.setItem(WEB_CAROUSELS_STORAGE_KEY, JSON.stringify(defaults));
  } catch {
    // ignore storage quota errors
  }
  return defaults;
}

export function getPublishedWebCarouselState(): WebCarouselSystemState {
  return filterPublishedWebCarouselState(getStoredWebCarouselState());
}

export function saveLocalWebCarouselState(nextState: WebCarouselSystemState): WebCarouselSystemState {
  const sanitized = sanitizeWebCarouselSystemState({
    ...nextState,
    updatedAt: new Date().toISOString(),
  });
  inMemoryWebCarouselState = sanitized;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(WEB_CAROUSELS_STORAGE_KEY, JSON.stringify(sanitized));
    } catch (err) {
      console.warn('Failed to persist web carousel cache locally:', err);
    }
    window.dispatchEvent(new CustomEvent(WEB_CAROUSELS_UPDATED_EVENT, { detail: sanitized }));
  }
  return sanitized;
}

export async function fetchPublicWebCarousels(): Promise<WebCarouselSystemState> {
  try {
    const res = await fetch('/api/shop/web-carousels', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return getPublishedWebCarouselState();
    }
    const json = await res.json().catch(() => null);
    if (json?.success && json.data) {
      const sanitized = filterPublishedWebCarouselState(sanitizeWebCarouselSystemState(json.data));
      if (json.source === 'firestore') {
        inMemoryWebCarouselState = sanitizeWebCarouselSystemState({
          ...sanitized,
          updatedAt: json.data.updatedAt || new Date().toISOString(),
        });
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(WEB_CAROUSELS_STORAGE_KEY, JSON.stringify(inMemoryWebCarouselState));
          } catch {
            // ignore
          }
        }
      }
      return sanitized;
    }
  } catch {
    // fallback to local cache seamlessly
  }
  return getPublishedWebCarouselState();
}

export async function fetchAdminWebCarousels(): Promise<{
  state: WebCarouselSystemState;
  source: 'firestore' | 'local';
}> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return { state: getStoredWebCarouselState(), source: 'local' };
  }
  try {
    const token = await currentUser.getIdToken();
    const res = await fetch('/api/shop/admin/web-carousels', {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    if (res.ok) {
      const json = await res.json().catch(() => null);
      if (json?.success && json.data) {
        const sanitized = sanitizeWebCarouselSystemState(json.data);
        if (json.source === 'firestore') {
          saveLocalWebCarouselState(sanitized);
        }
        return { state: sanitized, source: json.source === 'firestore' ? 'firestore' : 'local' };
      }
    }
  } catch {
    // fallback to local
  }
  return { state: getStoredWebCarouselState(), source: 'local' };
}

export async function saveAdminWebCarousels(
  nextState: WebCarouselSystemState
): Promise<{
  saved: WebCarouselSystemState;
  syncedRemote: boolean;
  errorMessage?: string;
}> {
  const localSaved = saveLocalWebCarouselState(nextState);
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.email !== 'waqaahmad1230@gmail.com' || !currentUser.emailVerified) {
    return {
      saved: localSaved,
      syncedRemote: false,
      errorMessage: 'Saved locally (Super Admin Firebase sign-in required for cloud sync).',
    };
  }
  try {
    const token = await currentUser.getIdToken();
    const res = await fetch('/api/shop/admin/web-carousels', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(localSaved),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success && json.data) {
      const synced = saveLocalWebCarouselState(json.data);
      return { saved: synced, syncedRemote: true };
    }
    return {
      saved: localSaved,
      syncedRemote: false,
      errorMessage: json?.error?.message || `Saved locally (server returned HTTP ${res.status}).`,
    };
  } catch (err: any) {
    return {
      saved: localSaved,
      syncedRemote: false,
      errorMessage: err?.message || 'Saved locally; remote sync unavailable.',
    };
  }
}
