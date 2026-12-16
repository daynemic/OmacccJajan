import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  AdminRole,
  MenuItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  SalesChannel,
} from './src/types/store.ts';
import {
  isPlainObject,
  normalizeAdminPhoneDigits,
  sanitizeImageUrl,
  sanitizePhoneInput,
  sanitizeText,
  validateAdminUsername,
  validateOtpCode,
  validateStrongPassword,
} from './src/utils/security.ts';
import {
  createOtpManager,
  createRateLimiter,
  createTokenManager,
  detectSafeImageFormat,
  isAllowedUploadContentType,
  MAX_MENU_IMAGE_BYTES,
  sendOtpToAdminPhone,
  VALID_ADMIN_ROLES,
  VALID_ORDER_STATUSES,
  VALID_PAYMENT_METHODS,
  VALID_PAYMENT_STATUSES,
  VALID_SALES_CHANNELS,
  validateBookingPayload,
  validateBookingStatusPayload,
  validateCategoryPayload,
  validateExpensePayload,
  validateMenuItemPayload,
  validatePromoPayload,
  validateRentalPricePayload,
  validateSettingsPayload,
  validateSlotStatusPayload,
} from './server/security.ts';
import { createStoreService } from './server/storeService.ts';

interface AuthenticatedRequest extends Request {
  adminUser?: string;
  adminRole?: AdminRole;
  adminToken?: string;
}

const APP_ROOT = path.dirname(fileURLToPath(import.meta.url));

export function createApp(options?: { dataFilePath?: string; uploadDir?: string }) {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  const storeService = createStoreService(
    options?.dataFilePath ?? path.join(APP_ROOT, 'data', 'store.json')
  );
  const uploadDir = path.resolve(
    options?.uploadDir ?? path.join(APP_ROOT, 'public', 'assets', 'uploads')
  );
  fs.mkdirSync(uploadDir, { recursive: true });

  const tokenManager = createTokenManager(process.env.SESSION_SECRET);
  const otpManager = createOtpManager({ ttlMs: 5 * 60 * 1000, maxAttempts: 5 });
  const authRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxAttempts: 5,
  });
  const publicOrderLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxAttempts: 20,
  });

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  app.use('/assets/uploads', express.static(uploadDir, { fallthrough: true, maxAge: '1d' }));

  function extractBearerToken(req: Request): string | null {
    const header = req.headers.authorization;
    if (!header || typeof header !== 'string') return null;
    if (!header.startsWith('Bearer ')) return null;
    const token = header.slice(7).trim();
    return token || null;
  }

  function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Sesi admin tidak ditemukan. Silakan login kembali.' });
      return;
    }
    const payload = tokenManager.verify(token);
    if (!payload) {
      res.status(401).json({ error: 'Sesi admin sudah berakhir atau tidak valid.' });
      return;
    }
    req.adminUser = payload.sub;
    req.adminRole = payload.role;
    req.adminToken = token;
    next();
  }

  function requireOwner(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    if (req.adminRole !== 'owner') {
      res.status(403).json({ error: 'Akses khusus Owner. Akun staf tidak diizinkan melakukan aksi ini.' });
      return;
    }
    next();
  }

  function getClientIp(req: Request): string {
    return req.ip || req.socket.remoteAddress || 'unknown';
  }

  // Protected Admin Image Upload (used for Menu, Category, Promo Banner, Payment Proof)
  app.post(
    '/api/admin/upload-image',
    requireAdmin,
    (req: Request, res: Response, next: NextFunction) => {
      express.raw({ type: '*/*', limit: MAX_MENU_IMAGE_BYTES })(req, res, (err: unknown) => {
        if (err) {
          const status = (err as { status?: number })?.status;
          if (status === 413 || (err as { type?: string })?.type === 'entity.too.large') {
            res.status(413).json({ error: 'Ukuran foto maksimal 3 MB.' });
            return;
          }
          res.status(400).json({ error: 'Gagal memproses file foto yang diunggah.' });
          return;
        }
        next();
      });
    },
    (req: Request, res: Response) => {
      if (!isAllowedUploadContentType(req.headers['content-type'])) {
        res.status(400).json({
          error: 'Format file harus berupa gambar PNG, JPG, atau WEBP.',
        });
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'File foto kosong atau tidak valid.' });
        return;
      }

      const detected = detectSafeImageFormat(req.body);
      if (!detected) {
        res.status(400).json({
          error: 'Isi file bukan gambar PNG, JPG, atau WEBP yang valid.',
        });
        return;
      }

      const filename = `menu-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${detected.ext}`;
      const targetPath = path.resolve(uploadDir, filename);
      if (!targetPath.startsWith(uploadDir + path.sep)) {
        res.status(400).json({ error: 'Lokasi penyimpanan file tidak valid.' });
        return;
      }

      fs.mkdirSync(uploadDir, { recursive: true });
      fs.writeFileSync(targetPath, req.body);
      res.status(201).json({ imageUrl: `/assets/uploads/${filename}` });
    }
  );

  app.use(express.json({ limit: '150kb' }));

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      res.status(400).json({ error: 'Format JSON tidak valid.' });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Public storefront state (zero customer PII, zero passwordHashes)
  app.get('/api/store', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ store: storeService.getPublicStore() });
  });

  // Public Website Checkout Intake (server-authoritative pricing)
  app.post('/api/public/orders', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const limit = publicOrderLimiter.check(`pub-order:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({ error: 'Terlalu banyak permintaan pesanan. Tunggu sebentar.' });
      return;
    }
    publicOrderLimiter.recordFailure(`pub-order:${ip}`);

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Payload pesanan tidak valid.' });
      return;
    }

    const customerName = sanitizeText(req.body.customerName, 80) || 'Pelanggan Website';
    const customerPhone = sanitizePhoneInput(req.body.customerPhone, '');
    const promoCode = sanitizeText(req.body.promoCode, 24).toUpperCase();
    const notes = sanitizeText(req.body.notes, 200);
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
    if (rawItems.length === 0 || rawItems.length > 30) {
      res.status(400).json({ error: 'Daftar pesanan tidak valid.' });
      return;
    }

    const sanitizedItems = rawItems
      .filter((it) => isPlainObject(it))
      .map((it) => ({
        menuItemId: it.menuItemId ? sanitizeText(it.menuItemId, 80) : undefined,
        name: sanitizeText(it.name, 100),
        category: sanitizeText(it.category, 60),
        quantity: Number(it.quantity) || 1,
        unitPrice: Number(it.unitPrice) || 0,
        isRental: Boolean(it.isRental),
      }));

    // Enforce canonical server prices for menu items & rental bookings
    const store = storeService.getPublicStore();
    const checkedItems = sanitizedItems.map((it) => {
      if (it.isRental && it.name) {
        const pkg = store.rentalPackages.find((p) => it.name.includes(p.name));
        return {
          ...it,
          unitPrice: pkg ? pkg.price : it.unitPrice,
          category: 'Rental PACE PS BOX',
        };
      }
      return it;
    });

    const result = storeService.createOrder(
      {
        customerName,
        ...(customerPhone ? { customerPhone } : {}),
        channel: 'Website',
        items: checkedItems,
        ...(promoCode ? { promoCode } : {}),
        paymentMethod: 'QRIS',
        paymentStatus: 'Menunggu verifikasi',
        status: 'Menunggu konfirmasi',
        ...(notes ? { notes } : {}),
      },
      'pelanggan-web',
      'owner',
      true
    );

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.status(201).json({ ok: true, orderId: result.order.id, order: result.order });
  });

  // Auth status endpoint
  app.get('/api/auth/status', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = extractBearerToken(req);
    const payload = token ? tokenManager.verify(token) : null;
    const status = storeService.getAuthStatus();
    const isAuthed = Boolean(payload);
    res.json({
      initialized: status.initialized,
      envManaged: status.envManaged,
      authenticated: isAuthed,
      username: payload?.sub ?? null,
      role: payload?.role ?? null,
      hasRecoveryPhone: status.hasRecoveryPhone,
      maskedRecoveryPhone: isAuthed ? status.maskedRecoveryPhone : null,
    });
  });

  // One-time initial admin account setup
  app.post('/api/auth/setup', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const limit = authRateLimiter.check(`setup:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({
        error: `Terlalu banyak percobaan. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      });
      return;
    }

    const currentStatus = storeService.getAuthStatus();
    if (currentStatus.initialized) {
      res.status(409).json({
        error: currentStatus.envManaged
          ? 'Akun admin dikelola oleh environment secret server.'
          : 'Akun admin sudah dibuat sebelumnya. Silakan login.',
      });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Payload tidak valid.' });
      return;
    }

    const userCheck = validateAdminUsername(req.body.username);
    if (!userCheck.valid) {
      res.status(400).json({ error: userCheck.reason });
      return;
    }

    const cleanPhone = sanitizePhoneInput(req.body.recoveryPhone);
    if (!cleanPhone || !normalizeAdminPhoneDigits(cleanPhone)) {
      res.status(400).json({
        error:
          'Nomor WhatsApp admin wajib diisi dengan benar (9–15 digit) untuk fitur lupa password OTP.',
      });
      return;
    }

    const passCheck = validateStrongPassword(req.body.password);
    if (!passCheck.valid) {
      res.status(400).json({ error: passCheck.reason });
      return;
    }

    const result = storeService.claimInitialAdmin(
      userCheck.clean,
      req.body.password as string,
      cleanPhone
    );
    if (!result.ok) {
      authRateLimiter.recordFailure(`setup:${ip}`);
      res.status(result.status).json({ error: result.error });
      return;
    }

    authRateLimiter.reset(`setup:${ip}`);
    const token = tokenManager.sign(result.username, 4 * 60 * 60, result.role);
    const nextStatus = storeService.getAuthStatus();
    res.status(201).json({
      token,
      username: result.username,
      role: result.role,
      envManaged: false,
      hasRecoveryPhone: nextStatus.hasRecoveryPhone,
      maskedRecoveryPhone: nextStatus.maskedRecoveryPhone,
    });
  });

  // Login endpoint (supports username OR email + sliding-window brute-force protection)
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const limit = authRateLimiter.check(`login:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({
        error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      });
      return;
    }

    const status = storeService.getAuthStatus();
    if (!status.initialized) {
      res.status(409).json({
        error: 'Akun admin belum dibuat. Silakan buat akun admin pertama kali.',
      });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Payload login tidak valid.' });
      return;
    }

    const username = typeof req.body.username === 'string' ? req.body.username : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!username.trim() || !password) {
      res.status(400).json({ error: 'Username/email dan password wajib diisi.' });
      return;
    }

    const verified = storeService.verifyAdminLogin(username, password);
    if (!verified.ok || !verified.username) {
      authRateLimiter.recordFailure(`login:${ip}`);
      const nextCheck = authRateLimiter.check(`login:${ip}`);
      res.status(401).json({
        error:
          nextCheck.remaining > 0
            ? `Username/email atau password salah. Sisa percobaan: ${nextCheck.remaining}.`
            : `Terlalu banyak percobaan login gagal. Coba lagi dalam ${nextCheck.retryAfterSeconds} detik.`,
      });
      return;
    }

    authRateLimiter.reset(`login:${ip}`);
    const role = verified.role ?? 'owner';
    const token = tokenManager.sign(verified.username, 4 * 60 * 60, role);
    res.json({
      token,
      username: verified.username,
      role,
      envManaged: status.envManaged,
      hasRecoveryPhone: status.hasRecoveryPhone,
      maskedRecoveryPhone: status.maskedRecoveryPhone,
    });
  });

  app.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const limit = authRateLimiter.check(`otp-req:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({
        error: `Terlalu banyak permintaan kode OTP. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Payload tidak valid.' });
      return;
    }

    const username = typeof req.body.username === 'string' ? req.body.username : '';
    const phone = typeof req.body.phone === 'string' ? req.body.phone : '';
    if (!username.trim() || !phone.trim()) {
      res.status(400).json({ error: 'Username dan nomor WhatsApp admin wajib diisi.' });
      return;
    }

    const verified = storeService.verifyRecoveryIdentity(username, phone);
    if (!verified.ok) {
      authRateLimiter.recordFailure(`otp-req:${ip}`);
      res.status(verified.status).json({ error: verified.error });
      return;
    }

    const issued = otpManager.issue(verified.username);
    const sent = await sendOtpToAdminPhone({
      username: verified.username,
      phone: verified.phone,
      otp: issued.otp,
      expiresInSeconds: issued.expiresInSeconds,
    });

    if (!sent.ok) {
      res.status(502).json({ error: sent.error });
      return;
    }

    authRateLimiter.reset(`otp-req:${ip}`);
    res.json({
      ok: true,
      deliveryChannel: sent.deliveryChannel,
      maskedPhone: sent.maskedPhone,
      expiresInSeconds: issued.expiresInSeconds,
    });
  });

  app.post('/api/auth/reset-password', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    const limit = authRateLimiter.check(`otp-reset:${ip}`);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSeconds));
      res.status(429).json({
        error: `Terlalu banyak percobaan verifikasi OTP. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      });
      return;
    }

    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Payload tidak valid.' });
      return;
    }

    const username =
      typeof req.body.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const otpCheck = validateOtpCode(req.body.otp);
    if (!username) {
      res.status(400).json({ error: 'Username admin wajib diisi.' });
      return;
    }
    if (!otpCheck.valid) {
      res.status(400).json({ error: otpCheck.reason });
      return;
    }

    const passCheck = validateStrongPassword(req.body.newPassword);
    if (!passCheck.valid) {
      res.status(400).json({ error: passCheck.reason });
      return;
    }

    const otpResult = otpManager.verify(username, otpCheck.clean);
    if (!otpResult.ok) {
      authRateLimiter.recordFailure(`otp-reset:${ip}`);
      if (otpResult.reason === 'expired') {
        res.status(400).json({ error: 'Kode OTP sudah kedaluwarsa. Silakan minta kode baru.' });
        return;
      }
      if (otpResult.reason === 'locked') {
        res.status(429).json({
          error: 'Terlalu banyak percobaan OTP salah. Silakan minta kode OTP baru.',
        });
        return;
      }
      if (otpResult.reason === 'mismatch') {
        res.status(401).json({
          error: `Kode OTP tidak sesuai. Sisa percobaan kode ini: ${otpResult.remainingAttempts}.`,
        });
        return;
      }
      res.status(400).json({ error: 'Kode OTP belum diminta atau tidak valid.' });
      return;
    }

    const resetResult = storeService.resetAdminPasswordWithOtp(
      username,
      req.body.newPassword as string
    );
    if (!resetResult.ok) {
      res.status(resetResult.status).json({ error: resetResult.error });
      return;
    }

    tokenManager.revokeAllForUser(resetResult.username);
    authRateLimiter.reset(`otp-reset:${ip}`);
    authRateLimiter.reset(`login:${ip}`);
    res.json({ ok: true });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      tokenManager.revoke(token);
    }
    res.json({ ok: true });
  });

  // ===== PROTECTED ADMIN WORKSPACE & SECURITY =====
  app.get('/api/admin/workspace', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      store: storeService.getPublicStore(),
      workspace: storeService.getAdminWorkspace(),
    });
  });

  app.get('/api/admin/security-status', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const authStatus = storeService.getAuthStatus();
    res.json({
      authenticatedUser: req.adminUser,
      role: req.adminRole,
      envManaged: authStatus.envManaged,
      hasRecoveryPhone: authStatus.hasRecoveryPhone,
      maskedRecoveryPhone: authStatus.maskedRecoveryPhone,
      sessionMode: 'Bearer Token (In-Memory)',
      passwordHashAlgorithm: authStatus.envManaged ? 'Environment Secret' : 'scrypt (Salted)',
      rateLimitActive: true,
      urlSanitizationActive: true,
    });
  });

  app.post('/api/admin/recovery-phone', requireAdmin, requireOwner, (req: AuthenticatedRequest, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Payload tidak valid.' });
      return;
    }
    const cleanPhone = sanitizePhoneInput(req.body.recoveryPhone);
    if (!cleanPhone || !normalizeAdminPhoneDigits(cleanPhone)) {
      res.status(400).json({ error: 'Nomor WhatsApp admin harus valid (9–15 digit).' });
      return;
    }
    const result = storeService.updateAdminRecoveryPhone(cleanPhone);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({
      ok: true,
      hasRecoveryPhone: true,
      maskedRecoveryPhone: result.maskedRecoveryPhone,
      workspace: storeService.getAdminWorkspace(),
    });
  });

  app.post('/api/admin/change-password', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Payload tidak valid.' });
      return;
    }
    const currentPassword =
      typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = req.body.newPassword;
    if (!currentPassword) {
      res.status(400).json({ error: 'Password saat ini wajib diisi.' });
      return;
    }
    const passCheck = validateStrongPassword(newPassword);
    if (!passCheck.valid) {
      res.status(400).json({ error: passCheck.reason });
      return;
    }
    const result = storeService.changeAdminPassword(
      req.adminUser!,
      currentPassword,
      newPassword as string
    );
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, workspace: storeService.getAdminWorkspace() });
  });

  app.put('/api/admin/profile', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Payload profil tidak valid.' });
      return;
    }
    const displayName = sanitizeText(req.body.displayName, 60);
    const email = sanitizeText(req.body.email, 80);
    const phone = req.body.phone ? sanitizePhoneInput(req.body.phone) : undefined;
    const result = storeService.updateOwnProfile(
      req.adminUser!,
      req.adminRole ?? 'owner',
      {
        ...(displayName ? { displayName } : {}),
        ...(email !== undefined ? { email } : {}),
        ...(phone ? { phone } : {}),
      }
    );
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, workspace: result.workspace });
  });

  // Staff Account Management (Owner-only RBAC)
  app.post('/api/admin/staff', requireAdmin, requireOwner, (req: AuthenticatedRequest, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Payload akun staf tidak valid.' });
      return;
    }
    const userCheck = validateAdminUsername(req.body.username);
    if (!userCheck.valid) {
      res.status(400).json({ error: userCheck.reason });
      return;
    }
    const displayName = sanitizeText(req.body.displayName, 60) || userCheck.clean;
    const email = sanitizeText(req.body.email, 80) || undefined;
    const phone = req.body.phone ? sanitizePhoneInput(req.body.phone) : undefined;
    const role = (req.body.role ?? 'kasir') as AdminRole;
    if (!VALID_ADMIN_ROLES.has(role)) {
      res.status(400).json({ error: 'Role harus owner atau kasir.' });
      return;
    }
    const passCheck = validateStrongPassword(req.body.password);
    if (!passCheck.valid) {
      res.status(400).json({ error: passCheck.reason });
      return;
    }
    const result = storeService.addStaffAccount(req.adminUser!, {
      username: userCheck.clean,
      displayName,
      email,
      phone,
      role,
      password: req.body.password as string,
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ ok: true, workspace: result.workspace });
  });

  app.patch('/api/admin/staff/:username', requireAdmin, requireOwner, (req: AuthenticatedRequest, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Payload update akun tidak valid.' });
      return;
    }
    const target = String(req.params.username ?? '').trim().toLowerCase();
    const role = req.body.role as AdminRole | undefined;
    if (role !== undefined && !VALID_ADMIN_ROLES.has(role)) {
      res.status(400).json({ error: 'Role tidak valid.' });
      return;
    }
    const result = storeService.updateStaffAccount(req.adminUser!, target, {
      ...(role ? { role } : {}),
      ...(req.body.isActive !== undefined ? { isActive: Boolean(req.body.isActive) } : {}),
      ...(req.body.displayName ? { displayName: sanitizeText(req.body.displayName, 60) } : {}),
    });
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    if (req.body.isActive === false) {
      tokenManager.revokeAllForUser(target);
    }
    res.json({ ok: true, workspace: result.workspace });
  });

  app.delete('/api/admin/staff/:username', requireAdmin, requireOwner, (req: AuthenticatedRequest, res: Response) => {
    const target = String(req.params.username ?? '').trim().toLowerCase();
    const result = storeService.deleteStaffAccount(req.adminUser!, target);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    tokenManager.revokeAllForUser(target);
    res.json({ ok: true, workspace: result.workspace });
  });

  // ===== MENU CRUD =====
  app.post('/api/admin/menu', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const parsed = validateMenuItemPayload(req.body, false, storeService.getAllowedCategorySet());
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const store = storeService.addMenuItem(
      parsed.data as Omit<MenuItem, 'id'>,
      req.adminUser,
      req.adminRole
    );
    res.status(201).json({ store, workspace: storeService.getAdminWorkspace() });
  });

  app.patch('/api/admin/menu/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    if (!id || id.length > 80) {
      res.status(400).json({ error: 'ID menu tidak valid.' });
      return;
    }
    const parsed = validateMenuItemPayload(req.body, true, storeService.getAllowedCategorySet());
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const result = storeService.updateMenuItem(id, parsed.data, req.adminUser, req.adminRole);
    if (!result.found) {
      res.status(404).json({ error: 'Menu tidak ditemukan.' });
      return;
    }
    res.json({ store: result.store, workspace: storeService.getAdminWorkspace() });
  });

  app.delete('/api/admin/menu/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const result = storeService.deleteMenuItem(id, req.adminUser, req.adminRole);
    if (!result.found) {
      res.status(404).json({ error: 'Menu tidak ditemukan.' });
      return;
    }
    res.json({ store: result.store, workspace: storeService.getAdminWorkspace() });
  });

  app.post('/api/admin/menu/:id/toggle-stock', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const result = storeService.toggleMenuStock(id, req.adminUser, req.adminRole);
    if (!result.found) {
      res.status(404).json({ error: 'Menu tidak ditemukan.' });
      return;
    }
    res.json({ store: result.store, workspace: storeService.getAdminWorkspace() });
  });

  // ===== CATEGORY CRUD =====
  app.post('/api/admin/categories', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const parsed = validateCategoryPayload(req.body, false);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const result = storeService.addCategory(
      {
        name: parsed.data.name!,
        description: parsed.data.description!,
        image: parsed.data.image!,
        sortOrder: parsed.data.sortOrder,
        isActive: parsed.data.isActive,
      },
      req.adminUser,
      req.adminRole
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ store: result.store, workspace: storeService.getAdminWorkspace() });
  });

  app.patch('/api/admin/categories/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const parsed = validateCategoryPayload(req.body, true);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const result = storeService.updateCategory(id, parsed.data, req.adminUser, req.adminRole);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ store: result.store, workspace: storeService.getAdminWorkspace() });
  });

  app.delete('/api/admin/categories/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const result = storeService.deleteCategory(id, req.adminUser, req.adminRole);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ store: result.store, workspace: storeService.getAdminWorkspace() });
  });

  // ===== STOCK ADJUSTMENTS =====
  app.post('/api/admin/stock/:id/adjust', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Payload stok tidak valid.' });
      return;
    }
    const type = req.body.type as 'Tambah' | 'Kurangi' | 'Edit';
    if (type !== 'Tambah' && type !== 'Kurangi' && type !== 'Edit') {
      res.status(400).json({ error: 'Tipe perubahan stok harus Tambah, Kurangi, atau Edit.' });
      return;
    }
    const quantity = Number(req.body.quantity);
    const reason = sanitizeText(req.body.reason, 180) || `${type} stok manual`;
    const threshold =
      req.body.lowStockThreshold !== undefined ? Number(req.body.lowStockThreshold) : undefined;
    const result = storeService.adjustMenuStock(
      id,
      { type, quantity, reason, lowStockThreshold: threshold },
      req.adminUser!,
      req.adminRole ?? 'owner'
    );
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ store: result.store, workspace: result.workspace });
  });

  // ===== ORDERS & PAYMENTS =====
  app.post('/api/admin/orders', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Payload pesanan tidak valid.' });
      return;
    }
    const customerName = sanitizeText(req.body.customerName, 80);
    if (!customerName) {
      res.status(400).json({ error: 'Nama pelanggan wajib diisi.' });
      return;
    }
    const customerPhone = req.body.customerPhone
      ? sanitizePhoneInput(req.body.customerPhone)
      : undefined;
    const channel = (req.body.channel ?? 'Pembelian langsung') as SalesChannel;
    if (!VALID_SALES_CHANNELS.has(channel)) {
      res.status(400).json({ error: 'Saluran penjualan tidak valid.' });
      return;
    }
    const status = (req.body.status ?? 'Dikonfirmasi') as OrderStatus;
    if (!VALID_ORDER_STATUSES.has(status)) {
      res.status(400).json({ error: 'Status pesanan tidak valid.' });
      return;
    }
    const paymentMethod = (req.body.paymentMethod ?? 'Tunai') as PaymentMethod;
    if (!VALID_PAYMENT_METHODS.has(paymentMethod)) {
      res.status(400).json({ error: 'Metode pembayaran tidak valid.' });
      return;
    }
    const paymentStatus = (req.body.paymentStatus ?? 'Berhasil') as PaymentStatus;
    if (!VALID_PAYMENT_STATUSES.has(paymentStatus)) {
      res.status(400).json({ error: 'Status pembayaran tidak valid.' });
      return;
    }
    const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
    const items = rawItems
      .filter((it) => isPlainObject(it))
      .map((it) => ({
        menuItemId: it.menuItemId ? sanitizeText(it.menuItemId, 80) : undefined,
        name: sanitizeText(it.name, 100),
        category: sanitizeText(it.category, 60),
        quantity: Number(it.quantity) || 1,
        unitPrice: it.unitPrice !== undefined ? Number(it.unitPrice) : undefined,
        isRental: Boolean(it.isRental),
      }));

    const result = storeService.createOrder(
      {
        customerName,
        customerPhone,
        channel,
        items,
        promoCode: sanitizeText(req.body.promoCode, 24) || undefined,
        paymentMethod,
        paymentStatus,
        status,
        notes: sanitizeText(req.body.notes, 200) || undefined,
        createdAt: typeof req.body.createdAt === 'string' ? req.body.createdAt : undefined,
      },
      req.adminUser!,
      req.adminRole ?? 'owner',
      false
    );
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ order: result.order, store: result.store, workspace: result.workspace });
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Payload status pesanan tidak valid.' });
      return;
    }
    const status = req.body.status as OrderStatus;
    if (!VALID_ORDER_STATUSES.has(status)) {
      res.status(400).json({ error: 'Status pesanan tidak valid.' });
      return;
    }
    const result = storeService.updateOrderStatus(
      id,
      status,
      req.adminUser!,
      req.adminRole ?? 'owner'
    );
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ store: result.store, workspace: result.workspace });
  });

  app.patch('/api/admin/transactions/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    if (!isPlainObject(req.body)) {
      res.status(400).json({ error: 'Payload transaksi tidak valid.' });
      return;
    }
    const paymentStatus = req.body.paymentStatus as PaymentStatus | undefined;
    if (paymentStatus !== undefined && !VALID_PAYMENT_STATUSES.has(paymentStatus)) {
      res.status(400).json({ error: 'Status pembayaran tidak valid.' });
      return;
    }
    const paymentMethod = req.body.paymentMethod as PaymentMethod | undefined;
    if (paymentMethod !== undefined && !VALID_PAYMENT_METHODS.has(paymentMethod)) {
      res.status(400).json({ error: 'Metode pembayaran tidak valid.' });
      return;
    }
    let proofImageUrl: string | undefined;
    if ('proofImageUrl' in req.body) {
      if (!req.body.proofImageUrl) {
        proofImageUrl = '';
      } else {
        const cleanImg = sanitizeImageUrl(req.body.proofImageUrl);
        if (!cleanImg) {
          res.status(400).json({ error: 'URL gambar bukti transfer tidak valid.' });
          return;
        }
        proofImageUrl = cleanImg;
      }
    }

    const result = storeService.updateTransaction(
      id,
      {
        paymentStatus,
        paymentMethod,
        proofImageUrl,
        referenceNote:
          'referenceNote' in req.body ? sanitizeText(req.body.referenceNote, 180) : undefined,
      },
      req.adminUser!,
      req.adminRole ?? 'owner'
    );
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ workspace: result.workspace });
  });

  // ===== PROMOS CRUD =====
  app.post('/api/admin/promos', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const parsed = validatePromoPayload(req.body, false);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const result = storeService.addPromo(
      {
        name: parsed.data.name!,
        code: parsed.data.code!,
        discountType: parsed.data.discountType!,
        discountValue: parsed.data.discountValue!,
        minPurchase: parsed.data.minPurchase ?? 0,
        startDate: parsed.data.startDate!,
        endDate: parsed.data.endDate!,
        isActive: parsed.data.isActive !== false,
        description: parsed.data.description,
      },
      req.adminUser!,
      req.adminRole ?? 'owner'
    );
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ store: result.store, workspace: result.workspace });
  });

  app.patch('/api/admin/promos/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const parsed = validatePromoPayload(req.body, true);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const result = storeService.updatePromo(
      id,
      parsed.data,
      req.adminUser!,
      req.adminRole ?? 'owner'
    );
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ store: result.store, workspace: result.workspace });
  });

  app.delete('/api/admin/promos/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const result = storeService.deletePromo(id, req.adminUser!, req.adminRole ?? 'owner');
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ store: result.store, workspace: result.workspace });
  });

  // ===== EXPENSES CRUD =====
  app.post('/api/admin/expenses', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const parsed = validateExpensePayload(req.body);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const workspace = storeService.addExpense(
      parsed.data,
      req.adminUser!,
      req.adminRole ?? 'owner'
    );
    res.status(201).json({ workspace });
  });

  app.delete('/api/admin/expenses/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const result = storeService.deleteExpense(id, req.adminUser!, req.adminRole ?? 'owner');
    if (!result.found) {
      res.status(404).json({ error: 'Catatan pengeluaran tidak ditemukan.' });
      return;
    }
    res.json({ workspace: result.workspace });
  });

  // ===== RENTAL & BOOKING ROUTES =====
  app.put('/api/admin/rental/slot-status', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const parsed = validateSlotStatusPayload(req.body);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const store = storeService.setSlotStatus(parsed.status, req.adminUser, req.adminRole);
    res.json({ store, workspace: storeService.getAdminWorkspace() });
  });

  app.put('/api/admin/rental/package-price', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const parsed = validateRentalPricePayload(req.body);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const store = storeService.updateRentalPackagePrice(
      parsed.packageId,
      parsed.price,
      req.adminUser,
      req.adminRole
    );
    res.json({ store, workspace: storeService.getAdminWorkspace() });
  });

  app.post('/api/admin/bookings', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const parsed = validateBookingPayload(req.body);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const store = storeService.addBookingRecord(parsed.data, req.adminUser, req.adminRole);
    res.status(201).json({ store, workspace: storeService.getAdminWorkspace() });
  });

  app.patch('/api/admin/bookings/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const parsed = validateBookingStatusPayload(req.body);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const result = storeService.updateBookingStatus(
      id,
      parsed.status,
      req.adminUser,
      req.adminRole
    );
    if (!result.found) {
      res.status(404).json({ error: 'Data booking tidak ditemukan.' });
      return;
    }
    res.json({ store: result.store, workspace: storeService.getAdminWorkspace() });
  });

  app.delete('/api/admin/bookings/:id', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const id = String(req.params.id ?? '').trim();
    const result = storeService.deleteBookingRecord(id, req.adminUser, req.adminRole);
    if (!result.found) {
      res.status(404).json({ error: 'Data booking tidak ditemukan.' });
      return;
    }
    res.json({ store: result.store, workspace: storeService.getAdminWorkspace() });
  });

  // ===== STORE SETTINGS & RESET =====
  app.put('/api/admin/settings', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const current = storeService.getPublicStore().settings;
    const parsed = validateSettingsPayload(req.body, current);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const store = storeService.updateSettings(parsed.updates, req.adminUser, req.adminRole);
    res.json({ store, workspace: storeService.getAdminWorkspace() });
  });

  app.post('/api/admin/reset', requireAdmin, requireOwner, (req: AuthenticatedRequest, res: Response) => {
    const store = storeService.resetStoreDefaults(req.adminUser, req.adminRole);
    res.json({ store, workspace: storeService.getAdminWorkspace() });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  app.use((_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({ error: 'Terjadi kesalahan internal server.' });
  });

  return app;
}

async function startServer() {
  const app = createApp({
    dataFilePath: process.env.DATA_FILE?.trim() || undefined,
  });
  const httpServer = http.createServer(app);
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: APP_ROOT,
      configFile: path.join(APP_ROOT, 'vite.config.ts'),
      server: {
        middlewareMode: true,
        ...(process.env.DISABLE_HMR === 'true'
          ? { hmr: false }
          : { ws: { server: httpServer } }),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(APP_ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

const currentFilePath = path.resolve(fileURLToPath(import.meta.url));
const invokedFilePath = process.argv[1] ? path.resolve(process.argv[1]) : '';
const isDirectEntry =
  Boolean(invokedFilePath) &&
  (process.platform === 'win32'
    ? currentFilePath.toLowerCase() === invokedFilePath.toLowerCase()
    : currentFilePath === invokedFilePath);

if (isDirectEntry) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
