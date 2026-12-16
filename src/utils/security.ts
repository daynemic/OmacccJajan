import type { CartItem, MenuItem, RentalBookingDraft, RentalPackageId } from '../types/store.ts';
import { getEffectiveMenuPrice } from './calculations.ts';

const SAFE_HTTP_PROTOCOLS = new Set(['http:', 'https:']);
const VALID_RENTAL_PACKAGE_IDS = new Set<RentalPackageId>([
  'main-di-tempat',
  'sewa-playbox',
  'paket-gadang',
  'paket-1-hari',
]);
const DANGEROUS_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Strips ASCII control characters (except optional newlines) and trims text.
 */
export function sanitizeText(
  raw: unknown,
  maxLength = 300,
  allowNewlines = false
): string {
  if (typeof raw !== 'string') return '';
  const pattern = allowNewlines
    ? /[\u0000-\u0009\u000B-\u001F\u007F]/g
    : /[\u0000-\u001F\u007F]/g;
  return raw.replace(pattern, '').trim().slice(0, maxLength);
}

/**
 * Validates external URLs for <a href>. Blocks javascript:, data:, vbscript:, file:, etc.
 */
export function sanitizeExternalUrl(raw: unknown, fallback = '#'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  if (trimmed.startsWith('//') || /[\u0000-\u001F\u007F]/.test(trimmed)) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed);
    if (!SAFE_HTTP_PROTOCOLS.has(parsed.protocol)) {
      return fallback;
    }
    return parsed.toString();
  } catch {
    return fallback;
  }
}

/**
 * Validates image URLs for <img src>. Allows safe relative /assets/... paths
 * (blocking traversal and protocol-relative //) or valid http(s) URLs.
 */
export function sanitizeImageUrl(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || /[\u0000-\u001F\u007F\\]/.test(trimmed)) {
    return fallback;
  }

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) return fallback;
    const segments = trimmed.split('/');
    if (segments.some((seg) => seg === '..' || seg === '.')) {
      return fallback;
    }
    if (!/^\/assets\/[a-zA-Z0-9/_\-.]+$/.test(trimmed)) {
      return fallback;
    }
    return trimmed;
  }

  return sanitizeExternalUrl(trimmed, fallback);
}

/**
 * Sanitizes phone numbers to safe display digits, spaces, +, and hyphens.
 */
export function sanitizePhoneInput(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[^0-9+\-\s()]/g, '').trim().slice(0, 24);
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 16) return fallback;
  return cleaned;
}

/**
 * Normalizes phone numbers into canonical country-coded digits (e.g. 0851-9805-1191 -> 6285198051191).
 */
export function normalizeAdminPhoneDigits(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  }
  if (digits.length < 9 || digits.length > 15) return '';
  return digits;
}

/**
 * Masks the middle portion of a phone number for safe UI/API display.
 */
export function maskPhoneNumber(raw: string): string {
  const digits = normalizeAdminPhoneDigits(raw);
  if (!digits) return '••••••••';
  const displayPrefix = digits.startsWith('62')
    ? `0${digits.slice(2, 5)}`
    : digits.slice(0, 4);
  const tail = digits.slice(-4);
  return `${displayPrefix}••••${tail}`;
}

/**
 * Validates a 6-digit numeric OTP code.
 */
export function validateOtpCode(raw: unknown): {
  valid: boolean;
  clean: string;
  reason?: string;
} {
  if (typeof raw !== 'string') {
    return { valid: false, clean: '', reason: 'Kode OTP harus berupa 6 digit angka.' };
  }
  const clean = raw.replace(/\s+/g, '').trim();
  if (!/^\d{6}$/.test(clean)) {
    return { valid: false, clean: '', reason: 'Kode OTP harus tepat 6 digit angka.' };
  }
  return { valid: true, clean };
}

/**
 * Enforces strong admin password requirements.
 */
export function validateStrongPassword(password: unknown): {
  valid: boolean;
  reason?: string;
} {
  if (typeof password !== 'string') {
    return { valid: false, reason: 'Password harus berupa teks.' };
  }
  if (password.length < 8) {
    return { valid: false, reason: 'Password minimal 8 karakter.' };
  }
  if (password.length > 128) {
    return { valid: false, reason: 'Password maksimal 128 karakter.' };
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      valid: false,
      reason: 'Password wajib mengandung kombinasi huruf dan angka.',
    };
  }
  return { valid: true };
}

/**
 * Validates admin username format.
 */
export function validateAdminUsername(username: unknown): {
  valid: boolean;
  clean: string;
  reason?: string;
} {
  const clean = sanitizeText(username, 64).toLowerCase();
  if (clean.length < 3) {
    return { valid: false, clean: '', reason: 'Username minimal 3 karakter.' };
  }
  if (!/^[a-z0-9._@-]+$/.test(clean)) {
    return {
      valid: false,
      clean: '',
      reason: 'Username hanya boleh berisi huruf, angka, titik, garis bawah, tanda hubung, atau @.',
    };
  }
  return { valid: true, clean };
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  for (const key of Object.keys(value)) {
    if (DANGEROUS_OBJECT_KEYS.has(key)) return false;
  }
  return true;
}

/**
 * Sanitizes cart items loaded from localStorage so tampered storage cannot inject
 * negative prices, non-integer quantities, inactive items, or malicious image URLs.
 */
export function sanitizeCartItems(
  raw: unknown,
  catalog?: MenuItem[]
): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const sanitized: CartItem[] = [];

  for (const entry of raw.slice(0, 50)) {
    if (!isPlainObject(entry)) continue;
    const menuItemId = sanitizeText(entry.menuItemId, 80);
    if (!menuItemId) continue;

    const qtyRaw = Number(entry.quantity);
    if (!Number.isFinite(qtyRaw) || qtyRaw < 1) continue;
    const quantity = Math.min(99, Math.round(qtyRaw));

    const catalogMatch = catalog?.find((m) => m.id === menuItemId);
    if (catalogMatch) {
      if (catalogMatch.stock === 'Habis' || catalogMatch.isActive === false) continue;
      const effectivePrice = getEffectiveMenuPrice(catalogMatch);
      sanitized.push({
        menuItemId: catalogMatch.id,
        name: catalogMatch.name,
        price: effectivePrice,
        ...(effectivePrice < catalogMatch.price ? { originalPrice: catalogMatch.price } : {}),
        quantity,
        image: sanitizeImageUrl(catalogMatch.image, '/assets/aistudio/logo_b903c6f0.webp'),
        category: catalogMatch.category,
      });
      continue;
    }

    const name = sanitizeText(entry.name, 100);
    const priceRaw = Number(entry.price);
    const category = sanitizeText(entry.category, 60) as CartItem['category'];
    if (!name || !Number.isFinite(priceRaw) || priceRaw < 0 || !category) {
      continue;
    }

    sanitized.push({
      menuItemId,
      name,
      price: Math.min(10_000_000, Math.round(priceRaw)),
      quantity,
      image: sanitizeImageUrl(entry.image, '/assets/aistudio/logo_b903c6f0.webp'),
      category,
    });
  }

  return sanitized;
}

/**
 * Sanitizes rental booking draft loaded from localStorage.
 */
export function sanitizeRentalDraft(raw: unknown): RentalBookingDraft | null {
  if (!isPlainObject(raw)) return null;
  const packageId = raw.packageId as RentalPackageId;
  if (!VALID_RENTAL_PACKAGE_IDS.has(packageId)) return null;

  const date = sanitizeText(raw.date, 10);
  const startTime = sanitizeText(raw.startTime, 5);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (!/^\d{2}:\d{2}$/.test(startTime)) return null;

  const durationRaw = Number(raw.durationHours);
  if (!Number.isFinite(durationRaw) || durationRaw < 1 || durationRaw > 24) {
    return null;
  }

  const notes = sanitizeText(raw.notes, 200);
  return {
    packageId,
    date,
    startTime,
    durationHours: Math.round(durationRaw),
    ...(notes ? { notes } : {}),
  };
}
