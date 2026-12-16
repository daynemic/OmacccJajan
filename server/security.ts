import crypto from 'node:crypto';
import type {
  AdminRole,
  BookingRecord,
  BookingRecordStatus,
  ExpenseCategory,
  MenuItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PromoDiscountType,
  RentalPackageId,
  SalesChannel,
  SlotStatus,
  StockStatus,
  StoreSettings,
} from '../src/types/store.ts';
import {
  isPlainObject,
  maskPhoneNumber,
  normalizeAdminPhoneDigits,
  sanitizeExternalUrl,
  sanitizeImageUrl,
  sanitizePhoneInput,
  sanitizeText,
} from '../src/utils/security.ts';

export const MAX_MENU_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB

export interface DetectedImageFormat {
  ext: 'png' | 'jpg' | 'webp';
  mime: 'image/png' | 'image/jpeg' | 'image/webp';
}

/**
 * Inspects actual file magic bytes so spoofed MIME types, SVGs, HTML, or polyglots are rejected.
 */
export function detectSafeImageFormat(buffer: Buffer): DetectedImageFormat | null {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12 || buffer.length > MAX_MENU_IMAGE_BYTES) {
    return null;
  }

  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }

  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  return null;
}

const ALLOWED_UPLOAD_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

export function isAllowedUploadContentType(contentType: string | undefined): boolean {
  if (!contentType || typeof contentType !== 'string') return false;
  const baseMime = contentType.split(';')[0]?.trim().toLowerCase() ?? '';
  return ALLOWED_UPLOAD_MIMES.has(baseMime);
}

const VALID_STOCK = new Set<StockStatus>(['Tersedia', 'Habis']);
const VALID_SLOT_STATUS = new Set<SlotStatus>(['LIVE', 'FULL']);
const VALID_PACKAGE_IDS = new Set<RentalPackageId>([
  'main-di-tempat',
  'sewa-playbox',
  'paket-gadang',
  'paket-1-hari',
]);
const VALID_BOOKING_STATUS = new Set<BookingRecordStatus>([
  'Menunggu',
  'Sedang Main',
  'Selesai',
  'Dibatalkan',
]);
export const VALID_SALES_CHANNELS = new Set<SalesChannel>([
  'Website',
  'WhatsApp',
  'Pembelian langsung',
  'Maxim',
]);
export const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'Menunggu konfirmasi',
  'Dikonfirmasi',
  'Sedang diproses',
  'Siap diambil',
  'Selesai',
  'Dibatalkan',
]);
export const VALID_PAYMENT_METHODS = new Set<PaymentMethod>([
  'Tunai',
  'QRIS',
  'Transfer Bank',
  'E-Wallet',
]);
export const VALID_PAYMENT_STATUSES = new Set<PaymentStatus>([
  'Belum dibayar',
  'Menunggu verifikasi',
  'Berhasil',
  'Gagal',
  'Refund',
]);
export const VALID_EXPENSE_CATEGORIES = new Set<ExpenseCategory>([
  'Bahan baku',
  'Kemasan',
  'Listrik',
  'Operasional',
  'Lainnya',
]);
export const VALID_PROMO_TYPES = new Set<PromoDiscountType>(['Persentase', 'Nominal']);
export const VALID_ADMIN_ROLES = new Set<AdminRole>(['owner', 'kasir']);

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const actualBuf = crypto.scryptSync(password, salt, expectedBuf.length);
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}

export function constantTimeEqualText(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export interface SessionPayload {
  sub: string;
  role: AdminRole;
  jti: string;
  epoch: number;
  iat: number;
  exp: number;
}

export function createTokenManager(configuredSecret?: string) {
  const secret =
    configuredSecret && configuredSecret.trim().length >= 16
      ? configuredSecret.trim()
      : crypto.randomBytes(32).toString('hex');
  const revokedJtis = new Set<string>();
  const userEpochs = new Map<string, number>();

  function sign(username: string, ttlSeconds = 4 * 60 * 60, role: AdminRole = 'owner'): string {
    const now = Math.floor(Date.now() / 1000);
    const epoch = userEpochs.get(username) ?? 0;
    const payload: SessionPayload = {
      sub: username,
      role,
      jti: crypto.randomBytes(16).toString('hex'),
      epoch,
      iat: now,
      exp: now + ttlSeconds,
    };
    const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto
      .createHmac('sha256', secret)
      .update(encodedPayload)
      .digest('base64url');
    return `${encodedPayload}.${sig}`;
  }

  function verify(token: string): SessionPayload | null {
    if (typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encodedPayload, providedSig] = parts;
    if (!encodedPayload || !providedSig) return null;

    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(encodedPayload)
      .digest('base64url');

    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (providedBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

    try {
      const payload = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8')
      ) as SessionPayload;
      if (
        !payload ||
        typeof payload.sub !== 'string' ||
        typeof payload.jti !== 'string' ||
        typeof payload.epoch !== 'number' ||
        typeof payload.iat !== 'number' ||
        typeof payload.exp !== 'number'
      ) {
        return null;
      }
      if (!VALID_ADMIN_ROLES.has(payload.role)) {
        payload.role = 'owner';
      }
      if (revokedJtis.has(payload.jti)) return null;
      const currentEpoch = userEpochs.get(payload.sub) ?? 0;
      if (payload.epoch !== currentEpoch) return null;
      const now = Math.floor(Date.now() / 1000);
      if (payload.exp <= now) return null;
      return payload;
    } catch {
      return null;
    }
  }

  function revoke(token: string): void {
    const payload = verify(token);
    if (payload) {
      revokedJtis.add(payload.jti);
    }
  }

  function revokeAllForUser(username: string): void {
    const nextEpoch = (userEpochs.get(username) ?? 0) + 1;
    userEpochs.set(username, nextEpoch);
  }

  return { sign, verify, revoke, revokeAllForUser };
}

interface OtpChallengeRecord {
  salt: string;
  otpHash: string;
  expiresAt: number;
  attempts: number;
}

export function createOtpManager(options?: { ttlMs?: number; maxAttempts?: number }) {
  const ttlMs = options?.ttlMs ?? 5 * 60 * 1000;
  const maxAttempts = options?.maxAttempts ?? 5;
  const challenges = new Map<string, OtpChallengeRecord>();

  function issue(
    username: string,
    now = Date.now()
  ): { otp: string; expiresInSeconds: number } {
    const key = username.trim().toLowerCase();
    const otp = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const otpHash = crypto.createHmac('sha256', salt).update(otp, 'utf8').digest('hex');

    challenges.set(key, {
      salt,
      otpHash,
      expiresAt: now + ttlMs,
      attempts: 0,
    });

    return {
      otp,
      expiresInSeconds: Math.max(1, Math.floor(ttlMs / 1000)),
    };
  }

  function verify(
    username: string,
    providedOtp: string,
    now = Date.now()
  ):
    | { ok: true }
    | {
        ok: false;
        reason: 'missing' | 'expired' | 'locked' | 'mismatch';
        remainingAttempts: number;
      } {
    const key = username.trim().toLowerCase();
    const record = challenges.get(key);
    if (!record) {
      return { ok: false, reason: 'missing', remainingAttempts: 0 };
    }
    if (now >= record.expiresAt) {
      challenges.delete(key);
      return { ok: false, reason: 'expired', remainingAttempts: 0 };
    }
    if (record.attempts >= maxAttempts) {
      challenges.delete(key);
      return { ok: false, reason: 'locked', remainingAttempts: 0 };
    }

    const candidateHash = crypto
      .createHmac('sha256', record.salt)
      .update(providedOtp.trim(), 'utf8')
      .digest('hex');

    const matches = constantTimeEqualText(candidateHash, record.otpHash);
    if (!matches) {
      record.attempts += 1;
      const remainingAttempts = Math.max(0, maxAttempts - record.attempts);
      if (remainingAttempts === 0) {
        challenges.delete(key);
        return { ok: false, reason: 'locked', remainingAttempts: 0 };
      }
      return { ok: false, reason: 'mismatch', remainingAttempts };
    }

    challenges.delete(key);
    return { ok: true };
  }

  return { issue, verify };
}

function isSafeWebhookUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (host === '169.254.169.254' || host === 'metadata.google.internal') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function sendOtpToAdminPhone(params: {
  username: string;
  phone: string;
  otp: string;
  expiresInSeconds: number;
}): Promise<
  | { ok: true; deliveryChannel: 'webhook' | 'server_console'; maskedPhone: string }
  | { ok: false; error: string }
> {
  const maskedPhone = maskPhoneNumber(params.phone);
  const webhookRaw = process.env.OTP_WEBHOOK_URL?.trim();
  const minutes = Math.max(1, Math.round(params.expiresInSeconds / 60));

  if (webhookRaw) {
    const webhookUrl = isSafeWebhookUrl(webhookRaw);
    if (!webhookUrl) {
      return {
        ok: false,
        error: 'Konfigurasi OTP_WEBHOOK_URL di server tidak valid.',
      };
    }

    const token = process.env.OTP_WEBHOOK_TOKEN?.trim();
    const message = `[O'Mac Jajan Admin] Kode OTP reset password Anda: ${params.otp} (berlaku ${minutes} menit). Jangan bagikan kode ini kepada siapa pun.`;
    try {
      const res = await fetch(webhookUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          username: params.username,
          phone: normalizeAdminPhoneDigits(params.phone),
          displayPhone: params.phone,
          otp: params.otp,
          expiresInSeconds: params.expiresInSeconds,
          message,
        }),
        signal: AbortSignal.timeout(6000),
      });

      if (!res.ok) {
        return {
          ok: false,
          error: 'Gateway WhatsApp gagal mengirim kode OTP. Periksa pengaturan OTP_WEBHOOK_URL.',
        };
      }
      return { ok: true, deliveryChannel: 'webhook', maskedPhone };
    } catch {
      return {
        ok: false,
        error: 'Tidak dapat menghubungi gateway WhatsApp OTP. Coba lagi sebentar.',
      };
    }
  }

  console.info(
    `[OTP RESET ADMIN] Akun="${params.username}" | Tujuan=${maskedPhone} | Kode OTP: ${params.otp} (berlaku ${minutes} menit)`
  );
  return { ok: true, deliveryChannel: 'server_console', maskedPhone };
}

export function createRateLimiter(options: { windowMs: number; maxAttempts: number }) {
  const attempts = new Map<string, number[]>();

  function prune(key: string, now: number): number[] {
    const list = attempts.get(key) ?? [];
    const valid = list.filter((ts) => now - ts < options.windowMs);
    if (valid.length === 0) {
      attempts.delete(key);
    } else {
      attempts.set(key, valid);
    }
    return valid;
  }

  function check(key: string, now = Date.now()): {
    allowed: boolean;
    remaining: number;
    retryAfterSeconds: number;
  } {
    const valid = prune(key, now);
    if (valid.length >= options.maxAttempts) {
      const oldest = valid[0];
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((options.windowMs - (now - oldest)) / 1000)
      );
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }
    return {
      allowed: true,
      remaining: Math.max(0, options.maxAttempts - valid.length),
      retryAfterSeconds: 0,
    };
  }

  function recordFailure(key: string, now = Date.now()): void {
    const valid = prune(key, now);
    valid.push(now);
    attempts.set(key, valid);
  }

  function reset(key: string): void {
    attempts.delete(key);
  }

  return { check, recordFailure, reset };
}

export function validateMenuItemPayload(
  raw: unknown,
  partial = false,
  allowedCategories?: Set<string>
): { valid: true; data: Partial<Omit<MenuItem, 'id'>> } | { valid: false; error: string } {
  if (!isPlainObject(raw)) {
    return { valid: false, error: 'Payload menu tidak valid.' };
  }

  const out: Partial<Omit<MenuItem, 'id'>> = {};

  if (!partial || 'name' in raw) {
    const name = sanitizeText(raw.name, 100);
    if (!name) return { valid: false, error: 'Nama menu wajib diisi.' };
    out.name = name;
  }

  if (!partial || 'category' in raw) {
    const cat = sanitizeText(raw.category, 60);
    if (!cat) {
      return { valid: false, error: 'Kategori menu wajib diisi.' };
    }
    if (allowedCategories && allowedCategories.size > 0 && !allowedCategories.has(cat)) {
      return { valid: false, error: 'Kategori menu tidak terdaftar.' };
    }
    out.category = cat;
  }

  if ('subCategory' in raw && raw.subCategory !== undefined && raw.subCategory !== '') {
    const sub = sanitizeText(raw.subCategory, 50);
    if (sub) out.subCategory = sub;
  } else if (!partial) {
    out.subCategory = undefined;
  }

  if ('badgeText' in raw) {
    const badge = sanitizeText(raw.badgeText, 30);
    out.badgeText = badge || undefined;
  }

  if (!partial || 'price' in raw) {
    const price = Number(raw.price);
    if (!Number.isFinite(price) || price < 0 || price > 10_000_000) {
      return { valid: false, error: 'Harga menu tidak valid.' };
    }
    out.price = Math.round(price);
  }

  if ('promoPrice' in raw) {
    if (raw.promoPrice === null || raw.promoPrice === '' || raw.promoPrice === undefined || Number(raw.promoPrice) === 0) {
      out.promoPrice = undefined;
    } else {
      const pp = Number(raw.promoPrice);
      if (!Number.isFinite(pp) || pp < 0 || pp > 10_000_000) {
        return { valid: false, error: 'Harga promo tidak valid.' };
      }
      out.promoPrice = Math.round(pp);
    }
  }

  if ('costPrice' in raw) {
    const cp = Number(raw.costPrice);
    if (!Number.isFinite(cp) || cp < 0 || cp > 10_000_000) {
      return { valid: false, error: 'HPP/harga modal tidak valid.' };
    }
    out.costPrice = Math.round(cp);
  }

  if (!partial || 'stock' in raw) {
    const stock = raw.stock as StockStatus;
    if (!VALID_STOCK.has(stock)) {
      return { valid: false, error: 'Status stok tidak valid.' };
    }
    out.stock = stock;
  }

  if ('stockQuantity' in raw) {
    const qty = Number(raw.stockQuantity);
    if (!Number.isFinite(qty) || qty < 0 || qty > 100_000) {
      return { valid: false, error: 'Jumlah stok tidak valid.' };
    }
    out.stockQuantity = Math.round(qty);
  }

  if ('lowStockThreshold' in raw) {
    const th = Number(raw.lowStockThreshold);
    if (!Number.isFinite(th) || th < 0 || th > 10_000) {
      return { valid: false, error: 'Batas peringatan stok menipis tidak valid.' };
    }
    out.lowStockThreshold = Math.round(th);
  }

  if (!partial || 'image' in raw) {
    const img = sanitizeImageUrl(raw.image);
    if (!img) {
      return {
        valid: false,
        error: 'URL/path gambar harus berupa path /assets/... atau URL http(s) yang valid.',
      };
    }
    out.image = img;
  }

  if (!partial || 'description' in raw) {
    const desc = sanitizeText(raw.description, 260);
    out.description = desc || "Menu spesial dari O'Mac Jajan.";
  }

  if ('isFeatured' in raw) {
    out.isFeatured = Boolean(raw.isFeatured);
  }

  if ('isActive' in raw) {
    out.isActive = Boolean(raw.isActive);
  }

  return { valid: true, data: out };
}

export function validateCategoryPayload(
  raw: unknown,
  partial = false
):
  | {
      valid: true;
      data: {
        name?: string;
        description?: string;
        image?: string;
        sortOrder?: number;
        isActive?: boolean;
      };
    }
  | { valid: false; error: string } {
  if (!isPlainObject(raw)) {
    return { valid: false, error: 'Payload kategori tidak valid.' };
  }

  const out: {
    name?: string;
    description?: string;
    image?: string;
    sortOrder?: number;
    isActive?: boolean;
  } = {};

  if (!partial || 'name' in raw) {
    const name = sanitizeText(raw.name, 60);
    if (!name) return { valid: false, error: 'Nama kategori wajib diisi.' };
    out.name = name;
  }

  if (!partial || 'description' in raw) {
    out.description = sanitizeText(raw.description, 200) || 'Kategori menu pilihan O\'Mac Jajan.';
  }

  if (!partial || 'image' in raw) {
    const img = sanitizeImageUrl(raw.image);
    if (!img) {
      return { valid: false, error: 'Gambar kategori harus berupa path /assets/... atau URL http(s) valid.' };
    }
    out.image = img;
  }

  if ('sortOrder' in raw) {
    const order = Number(raw.sortOrder);
    if (!Number.isFinite(order) || order < 1 || order > 999) {
      return { valid: false, error: 'Urutan kategori tidak valid.' };
    }
    out.sortOrder = Math.round(order);
  }

  if ('isActive' in raw) {
    out.isActive = Boolean(raw.isActive);
  }

  return { valid: true, data: out };
}

export function validateSlotStatusPayload(
  raw: unknown
): { valid: true; status: SlotStatus } | { valid: false; error: string } {
  if (!isPlainObject(raw)) {
    return { valid: false, error: 'Payload status slot tidak valid.' };
  }
  const status = raw.status as SlotStatus;
  if (!VALID_SLOT_STATUS.has(status)) {
    return { valid: false, error: 'Status slot harus LIVE atau FULL.' };
  }
  return { valid: true, status };
}

export function validateRentalPricePayload(
  raw: unknown
): { valid: true; packageId: RentalPackageId; price: number } | { valid: false; error: string } {
  if (!isPlainObject(raw)) {
    return { valid: false, error: 'Payload tarif rental tidak valid.' };
  }
  const packageId = raw.packageId as RentalPackageId;
  if (!VALID_PACKAGE_IDS.has(packageId)) {
    return { valid: false, error: 'ID paket rental tidak valid.' };
  }
  const price = Number(raw.price);
  if (!Number.isFinite(price) || price < 0 || price > 10_000_000) {
    return { valid: false, error: 'Tarif rental tidak valid.' };
  }
  return { valid: true, packageId, price: Math.round(price) };
}

export function validateBookingPayload(
  raw: unknown
): { valid: true; data: Omit<BookingRecord, 'id' | 'createdAt'> } | { valid: false; error: string } {
  if (!isPlainObject(raw)) {
    return { valid: false, error: 'Payload booking tidak valid.' };
  }
  const customerName = sanitizeText(raw.customerName, 80);
  if (!customerName) {
    return { valid: false, error: 'Nama pelanggan wajib diisi.' };
  }
  const packageId = raw.packageId as RentalPackageId;
  if (!VALID_PACKAGE_IDS.has(packageId)) {
    return { valid: false, error: 'Paket rental tidak valid.' };
  }
  const packageName = sanitizeText(raw.packageName, 80);
  const date = sanitizeText(raw.date, 10);
  const startTime = sanitizeText(raw.startTime, 5);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { valid: false, error: 'Format tanggal booking tidak valid.' };
  }
  if (!/^\d{2}:\d{2}$/.test(startTime)) {
    return { valid: false, error: 'Format jam mulai tidak valid.' };
  }
  const durationHours = Number(raw.durationHours);
  if (!Number.isFinite(durationHours) || durationHours < 1 || durationHours > 24) {
    return { valid: false, error: 'Durasi sewa harus antara 1 sampai 24 jam.' };
  }
  const totalEstimate = Number(raw.totalEstimate);
  if (!Number.isFinite(totalEstimate) || totalEstimate < 0 || totalEstimate > 50_000_000) {
    return { valid: false, error: 'Estimasi biaya tidak valid.' };
  }
  const status = (raw.status ?? 'Menunggu') as BookingRecordStatus;
  if (!VALID_BOOKING_STATUS.has(status)) {
    return { valid: false, error: 'Status booking tidak valid.' };
  }

  return {
    valid: true,
    data: {
      customerName,
      packageId,
      packageName: packageName || packageId,
      date,
      startTime,
      durationHours: Math.round(durationHours),
      totalEstimate: Math.round(totalEstimate),
      status,
    },
  };
}

export function validateBookingStatusPayload(
  raw: unknown
): { valid: true; status: BookingRecordStatus } | { valid: false; error: string } {
  if (!isPlainObject(raw)) {
    return { valid: false, error: 'Payload status booking tidak valid.' };
  }
  const status = raw.status as BookingRecordStatus;
  if (!VALID_BOOKING_STATUS.has(status)) {
    return { valid: false, error: 'Status booking tidak valid.' };
  }
  return { valid: true, status };
}

export function validateSettingsPayload(
  raw: unknown,
  current: StoreSettings
): { valid: true; updates: Partial<StoreSettings> } | { valid: false; error: string } {
  if (!isPlainObject(raw)) {
    return { valid: false, error: 'Payload pengaturan toko tidak valid.' };
  }

  const updates: Partial<StoreSettings> = {};

  if ('storeName' in raw) {
    const name = sanitizeText(raw.storeName, 80);
    if (!name) return { valid: false, error: 'Nama toko wajib diisi.' };
    updates.storeName = name;
  }

  if ('tagline' in raw) {
    const tagline = sanitizeText(raw.tagline, 120);
    if (tagline) updates.tagline = tagline;
  }

  if ('businessDescription' in raw) {
    updates.businessDescription = sanitizeText(raw.businessDescription, 360);
  }

  if ('heroBannerImage' in raw && raw.heroBannerImage) {
    const safeImg = sanitizeImageUrl(raw.heroBannerImage);
    if (!safeImg) {
      return { valid: false, error: 'Gambar banner utama tidak valid.' };
    }
    updates.heroBannerImage = safeImg;
  }

  if ('promoImageUrl' in raw) {
    if (!raw.promoImageUrl) {
      updates.promoImageUrl = '';
    } else {
      const safeImg = sanitizeImageUrl(raw.promoImageUrl);
      if (!safeImg) {
        return { valid: false, error: 'Gambar promosi tidak valid.' };
      }
      updates.promoImageUrl = safeImg;
    }
  }

  if ('maximUrl' in raw) {
    if (!raw.maximUrl) {
      updates.maximUrl = '';
    } else {
      const safeUrl = sanitizeExternalUrl(raw.maximUrl, '');
      if (!safeUrl) {
        return { valid: false, error: 'Tautan Maxim harus berupa URL http:// atau https:// valid.' };
      }
      updates.maximUrl = safeUrl;
    }
  }

  if ('picJeckPhone' in raw) {
    const phone = sanitizePhoneInput(raw.picJeckPhone);
    if (!phone) return { valid: false, error: 'Nomor WhatsApp PIC 1 tidak valid.' };
    updates.picJeckPhone = phone;
  }

  if ('picReniPhone' in raw) {
    const phone = sanitizePhoneInput(raw.picReniPhone);
    if (!phone) return { valid: false, error: 'Nomor WhatsApp PIC 2 tidak valid.' };
    updates.picReniPhone = phone;
  }

  if ('promoBannerText' in raw) {
    updates.promoBannerText = sanitizeText(raw.promoBannerText, 220);
  }

  if ('promoBannerActive' in raw) {
    updates.promoBannerActive = Boolean(raw.promoBannerActive);
  }

  if ('operatingHours' in raw) {
    const hours = sanitizeText(raw.operatingHours, 100);
    if (!hours) return { valid: false, error: 'Jam operasional wajib diisi.' };
    updates.operatingHours = hours;
  }

  if ('address' in raw) {
    const address = sanitizeText(raw.address, 200);
    if (!address) return { valid: false, error: 'Alamat toko wajib diisi.' };
    updates.address = address;
  }

  if ('mapsUrl' in raw) {
    const safeUrl = sanitizeExternalUrl(raw.mapsUrl, '');
    if (!safeUrl) {
      return {
        valid: false,
        error: 'Tautan Google Maps harus berupa URL http:// atau https:// yang valid.',
      };
    }
    updates.mapsUrl = safeUrl;
  }

  if ('instagramUrl' in raw) {
    const safeUrl = sanitizeExternalUrl(raw.instagramUrl, '');
    if (!safeUrl) {
      return {
        valid: false,
        error: 'Tautan Instagram harus berupa URL http:// atau https:// yang valid.',
      };
    }
    updates.instagramUrl = safeUrl;
  }

  if ('tiktokUrl' in raw) {
    const safeUrl = sanitizeExternalUrl(raw.tiktokUrl, '');
    if (!safeUrl) {
      return {
        valid: false,
        error: 'Tautan TikTok harus berupa URL http:// atau https:// yang valid.',
      };
    }
    updates.tiktokUrl = safeUrl;
  }

  if ('instagramHandle' in raw) {
    updates.instagramHandle = sanitizeText(raw.instagramHandle, 50) || current.instagramHandle;
  }

  if ('tiktokHandle' in raw) {
    updates.tiktokHandle = sanitizeText(raw.tiktokHandle, 50) || current.tiktokHandle;
  }

  return { valid: true, updates };
}

export function validatePromoPayload(
  raw: unknown,
  partial = false
):
  | {
      valid: true;
      data: {
        name?: string;
        code?: string;
        discountType?: PromoDiscountType;
        discountValue?: number;
        minPurchase?: number;
        startDate?: string;
        endDate?: string;
        isActive?: boolean;
        description?: string;
      };
    }
  | { valid: false; error: string } {
  if (!isPlainObject(raw)) {
    return { valid: false, error: 'Payload promo tidak valid.' };
  }
  const out: Record<string, unknown> = {};

  if (!partial || 'name' in raw) {
    const name = sanitizeText(raw.name, 80);
    if (!name) return { valid: false, error: 'Nama promo wajib diisi.' };
    out.name = name;
  }

  if (!partial || 'code' in raw) {
    const code = sanitizeText(raw.code, 24).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!code || code.length < 3) {
      return { valid: false, error: 'Kode voucher minimal 3 karakter (huruf/angka).' };
    }
    out.code = code;
  }

  if (!partial || 'discountType' in raw) {
    const dt = raw.discountType as PromoDiscountType;
    if (!VALID_PROMO_TYPES.has(dt)) {
      return { valid: false, error: 'Tipe diskon harus Persentase atau Nominal.' };
    }
    out.discountType = dt;
  }

  if (!partial || 'discountValue' in raw) {
    const val = Number(raw.discountValue);
    if (!Number.isFinite(val) || val <= 0 || val > 10_000_000) {
      return { valid: false, error: 'Nilai diskon tidak valid.' };
    }
    out.discountValue = Math.round(val);
  }

  if (!partial || 'minPurchase' in raw) {
    const min = Number(raw.minPurchase ?? 0);
    if (!Number.isFinite(min) || min < 0 || min > 50_000_000) {
      return { valid: false, error: 'Minimal pembelian tidak valid.' };
    }
    out.minPurchase = Math.round(min);
  }

  if (!partial || 'startDate' in raw) {
    const sd = sanitizeText(raw.startDate, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(sd)) {
      return { valid: false, error: 'Tanggal mulai promo tidak valid.' };
    }
    out.startDate = sd;
  }

  if (!partial || 'endDate' in raw) {
    const ed = sanitizeText(raw.endDate, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ed)) {
      return { valid: false, error: 'Tanggal berakhir promo tidak valid.' };
    }
    out.endDate = ed;
  }

  if ('isActive' in raw) {
    out.isActive = Boolean(raw.isActive);
  }

  if ('description' in raw) {
    out.description = sanitizeText(raw.description, 200);
  }

  return { valid: true, data: out };
}

export function validateExpensePayload(
  raw: unknown
):
  | {
      valid: true;
      data: {
        date: string;
        category: ExpenseCategory;
        description: string;
        amount: number;
      };
    }
  | { valid: false; error: string } {
  if (!isPlainObject(raw)) {
    return { valid: false, error: 'Payload pengeluaran tidak valid.' };
  }
  const date = sanitizeText(raw.date, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { valid: false, error: 'Tanggal pengeluaran tidak valid.' };
  }
  const category = raw.category as ExpenseCategory;
  if (!VALID_EXPENSE_CATEGORIES.has(category)) {
    return { valid: false, error: 'Kategori pengeluaran tidak valid.' };
  }
  const description = sanitizeText(raw.description, 200);
  if (!description) {
    return { valid: false, error: 'Deskripsi pengeluaran wajib diisi.' };
  }
  const amount = Number(raw.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 500_000_000) {
    return { valid: false, error: 'Nominal pengeluaran harus lebih dari Rp0.' };
  }

  return {
    valid: true,
    data: {
      date,
      category,
      description,
      amount: Math.round(amount),
    },
  };
}
