import type { CatalogProduct } from '../types/catalog';

export const KING_SHOP_WHATSAPP_NUMBER = '923258448284';
export const KING_SHOP_WHATSAPP_LOCAL = '03258448284';
export const OWNER_WHATSAPP = KING_SHOP_WHATSAPP_NUMBER;

/**
 * Normalizes Pakistani local or formatted phone numbers (e.g. 03258448284, +92 325 8448284)
 * into clean international WhatsApp digits (923258448284).
 */
export function normalizeWhatsAppNumber(raw?: string): string {
  if (!raw || typeof raw !== 'string') return KING_SHOP_WHATSAPP_NUMBER;
  let digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return KING_SHOP_WHATSAPP_NUMBER;

  if (digits.startsWith('0092') && digits.length >= 14) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    digits = `92${digits.slice(1)}`;
  } else if (digits.startsWith('3') && digits.length === 10) {
    digits = `92${digits}`;
  }

  return digits.length >= 10 ? digits : KING_SHOP_WHATSAPP_NUMBER;
}

export function buildWhatsAppOrderMessage(
  product: CatalogProduct,
  quantity = 1,
  variant?: {
    ram?: string;
    storage?: string;
    color?: string;
    condition?: string;
    tradeInSelected?: boolean;
    price?: number;
  }
): string {
  const qty = Math.max(1, Math.min(20, Math.floor(quantity || 1)));
  const effectivePrice =
    variant?.price !== undefined
      ? variant.price
      : product.discountPrice && product.discountPrice > 0
      ? product.discountPrice
      : product.originalPrice;
  const subtotal = effectivePrice * qty;

  const ramStr = variant?.ram || product.ram;
  const storageStr = variant?.storage || product.storage;
  const colorStr = variant?.color || product.color;
  const conditionStr =
    variant?.condition || (product.condition === 'used' ? 'Pre-Owned / Used' : 'Brand New (Box Pack)');

  const specsList: string[] = [];
  if (colorStr) specsList.push(`🎨 Color: ${colorStr}`);
  if (ramStr && storageStr) {
    specsList.push(`⚡ RAM/ROM: ${ramStr} RAM + ${storageStr} ROM`);
  } else if (storageStr) {
    specsList.push(`⚡ Storage: ${storageStr}`);
  }
  if (conditionStr) specsList.push(`📦 Condition: ${conditionStr}`);
  if (variant?.tradeInSelected) specsList.push(`🔄 Trade-in: Yes`);
  if (product.ptaStatus) {
    specsList.push(
      `🛡️ PTA: ${product.ptaStatus === 'official_pta_approved' ? 'Official PTA Approved' : 'Non-PTA'}`
    );
  }

  const lines = [
    'Hello KING SHOP! 👑',
    'I want to order:',
    `🛍️ Product: ${product.name}`,
    ...(specsList.length > 0 ? specsList : []),
    `📦 Quantity: ${qty}`,
    `🏷️ Unit Price: Rs. ${effectivePrice.toLocaleString()}`,
    `💰 Subtotal: Rs. ${subtotal.toLocaleString()}`,
    `🏷️ Category: ${product.category}`,
    'Please confirm order!',
  ];

  return lines.join('\n');
}

export function buildDirectWhatsAppLinks(params: {
  message: string;
  phoneNumber?: string;
  fallbackWebUrl?: string;
}): { phone: string; appUrl: string; webUrl: string } {
  const phone = normalizeWhatsAppNumber(params.phoneNumber);
  const encoded = encodeURIComponent(params.message);
  const appUrl = `whatsapp://send?phone=${phone}&text=${encoded}`;
  const webUrl =
    params.fallbackWebUrl &&
    /^https:\/\/wa\.me\/[0-9]+\?text=/i.test(params.fallbackWebUrl.trim())
      ? params.fallbackWebUrl.trim()
      : `https://wa.me/${phone}?text=${encoded}`;

  return { phone, appUrl, webUrl };
}

/**
 * Generates a WhatsApp Order link (uses native whatsapp:// deep link by default).
 */
export function generateWhatsAppOrderUrl(
  product: CatalogProduct,
  customNumber?: string,
  useAppIntent = true,
  quantity = 1,
  variant?: {
    ram?: string;
    storage?: string;
    color?: string;
    condition?: string;
    tradeInSelected?: boolean;
    price?: number;
  }
): string {
  const message = buildWhatsAppOrderMessage(product, quantity, variant);
  const { appUrl, webUrl } = buildDirectWhatsAppLinks({
    message,
    phoneNumber: customNumber,
  });
  return useAppIntent ? appUrl : webUrl;
}

/**
 * Opens the native WhatsApp app directly via whatsapp://send?phone=...&text=...
 * without creating an extra browser tab, with a safe fallback to wa.me only if
 * the OS/browser does not hand off focus to the native WhatsApp client.
 */
export function openDirectWhatsAppChat(params: {
  message: string;
  phoneNumber?: string;
  fallbackWebUrl?: string;
  fallbackDelayMs?: number;
}): { appUrl: string; webUrl: string } {
  const { appUrl, webUrl } = buildDirectWhatsAppLinks(params);

  if (typeof window === 'undefined') {
    return { appUrl, webUrl };
  }

  const delayMs = Math.max(400, Math.min(3000, params.fallbackDelayMs ?? 1200));
  let handedOff = false;

  const cleanup = () => {
    window.removeEventListener('pagehide', markHandedOff);
    window.removeEventListener('blur', markHandedOff);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };

  const markHandedOff = () => {
    handedOff = true;
    window.clearTimeout(fallbackTimer);
    cleanup();
  };

  const onVisibilityChange = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      markHandedOff();
    }
  };

  const fallbackTimer = window.setTimeout(() => {
    cleanup();
    if (!handedOff) {
      window.location.href = webUrl;
    }
  }, delayMs);

  window.addEventListener('pagehide', markHandedOff, { once: true });
  window.addEventListener('blur', markHandedOff, { once: true });
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  window.location.href = appUrl;
  return { appUrl, webUrl };
}
