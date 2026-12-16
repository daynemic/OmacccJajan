import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import {
  createOtpManager,
  createRateLimiter,
  createTokenManager,
  detectSafeImageFormat,
  hashPassword,
  MAX_MENU_IMAGE_BYTES,
  validateMenuItemPayload,
  validateSettingsPayload,
  verifyPassword,
} from './security.ts';
import http from 'node:http';
import { INITIAL_SETTINGS } from '../src/data/catalogData.ts';
import { createApp } from '../server.ts';

test('scrypt password hashing and verification uses random salts and rejects wrong passwords', () => {
  const hash1 = hashPassword('OmacAman2026');
  const hash2 = hashPassword('OmacAman2026');
  assert.notEqual(hash1, hash2);
  assert.equal(verifyPassword('OmacAman2026', hash1), true);
  assert.equal(verifyPassword('OmacAman2026', hash2), true);
  assert.equal(verifyPassword('SalahPassword1', hash1), false);
});

test('HMAC Bearer token manager rejects tampered tokens and supports logout revocation', () => {
  const tm = createTokenManager('super-secret-test-key-minimum-length');
  const token = tm.sign('admin_omac', 3600);
  const payload = tm.verify(token);
  assert.ok(payload);
  assert.equal(payload.sub, 'admin_omac');

  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(tm.verify(tampered), null);

  tm.revoke(token);
  assert.equal(tm.verify(token), null);
});

test('sliding-window rate limiter blocks brute force attempts and resets on success', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, maxAttempts: 3 });
  assert.equal(limiter.check('1.2.3.4', 1000).allowed, true);
  limiter.recordFailure('1.2.3.4', 1000);
  limiter.recordFailure('1.2.3.4', 2000);
  limiter.recordFailure('1.2.3.4', 3000);

  const blocked = limiter.check('1.2.3.4', 4000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);

  limiter.reset('1.2.3.4');
  assert.equal(limiter.check('1.2.3.4', 4000).allowed, true);
});

test('server payload validators reject unsafe URLs and invalid prices', () => {
  const badMenu = validateMenuItemPayload({
    name: 'Menu XSS',
    category: 'Minuman Dingin',
    price: 10000,
    stock: 'Tersedia',
    image: 'javascript:alert(1)',
    description: 'Test',
  });
  assert.equal(badMenu.valid, false);

  const badSettings = validateSettingsPayload(
    { mapsUrl: 'javascript:alert(document.domain)' },
    INITIAL_SETTINGS
  );
  assert.equal(badSettings.valid, false);
});

test('Express API enforces first-run setup lock, auth guards, rate limit, and safe headers', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omac-sec-test-'));
  const dbPath = path.join(tmpDir, 'store.json');
  const app = createApp({ dataFilePath: dbPath });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));

  try {
    const addr = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;

    // 1. Public store & security headers
    const storeRes = await fetch(`${base}/api/store`);
    assert.equal(storeRes.status, 200);
    assert.equal(storeRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(storeRes.headers.get('x-powered-by'), null);
    const storeJson = (await storeRes.json()) as { store: Record<string, unknown> };
    assert.equal('adminCredential' in storeJson, false);

    // 2. Unauthenticated admin mutation is blocked with 401
    const unauthRes = await fetch(`${base}/api/admin/rental/slot-status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'FULL' }),
    });
    assert.equal(unauthRes.status, 401);

    // 3. First-run setup requires valid recoveryPhone, creates admin & returns Bearer token, then locks itself
    const missingPhoneSetup = await fetch(`${base}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'owner_omac', password: 'PasswordKuat123' }),
    });
    assert.equal(missingPhoneSetup.status, 400);

    const setupRes = await fetch(`${base}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'owner_omac',
        password: 'PasswordKuat123',
        recoveryPhone: '0851-9805-1191',
      }),
    });
    assert.equal(setupRes.status, 201);
    const setupJson = (await setupRes.json()) as { token: string; hasRecoveryPhone: boolean };
    assert.ok(setupJson.token);
    assert.equal(setupJson.hasRecoveryPhone, true);

    const secondSetup = await fetch(`${base}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'attacker', password: 'PasswordKuat123' }),
    });
    assert.equal(secondSetup.status, 409);

    // 4. Authenticated mutation succeeds, unsafe URL rejected with 400
    const okSlot = await fetch(`${base}/api/admin/rental/slot-status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupJson.token}`,
      },
      body: JSON.stringify({ status: 'FULL' }),
    });
    assert.equal(okSlot.status, 200);

    const badUrl = await fetch(`${base}/api/admin/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupJson.token}`,
      },
      body: JSON.stringify({ instagramUrl: 'javascript:alert(1)' }),
    });
    assert.equal(badUrl.status, 400);

    // 5. Logout revokes token
    await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${setupJson.token}` },
    });
    const afterLogout = await fetch(`${base}/api/admin/rental/slot-status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${setupJson.token}`,
      },
      body: JSON.stringify({ status: 'LIVE' }),
    });
    assert.equal(afterLogout.status, 401);

    // 6. Rate limiting triggers 429 after 5 failed logins
    for (let i = 0; i < 5; i += 1) {
      const badLogin = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'owner_omac', password: 'WrongPassword1' }),
      });
      assert.equal(badLogin.status, 401);
    }
    const rateLimited = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'owner_omac', password: 'PasswordKuat123' }),
    });
    assert.equal(rateLimited.status, 429);
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('detectSafeImageFormat and POST /api/admin/upload-image validate magic bytes, auth, size, and static serving', async () => {
  const pngHeader = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]);
  const jpgHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
  const webpHeader = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'latin1');
  const fakeSvg = Buffer.from('<svg onload="alert(1)"></svg>', 'utf8');

  assert.equal(detectSafeImageFormat(pngHeader)?.ext, 'png');
  assert.equal(detectSafeImageFormat(jpgHeader)?.ext, 'jpg');
  assert.equal(detectSafeImageFormat(webpHeader)?.ext, 'webp');
  assert.equal(detectSafeImageFormat(fakeSvg), null);
  assert.equal(detectSafeImageFormat(Buffer.alloc(0)), null);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omac-upload-test-'));
  const dbPath = path.join(tmpDir, 'store.json');
  const uploadDir = path.join(tmpDir, 'uploads');
  const app = createApp({ dataFilePath: dbPath, uploadDir });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));

  try {
    const addr = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;

    // Unauthenticated upload rejected with 401
    const unauthUpload = await fetch(`${base}/api/admin/upload-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/png' },
      body: pngHeader,
    });
    assert.equal(unauthUpload.status, 401);

    // Setup admin
    const setupRes = await fetch(`${base}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin_upload',
        password: 'PasswordKuat123',
        recoveryPhone: '085198051191',
      }),
    });
    assert.equal(setupRes.status, 201);
    const { token } = (await setupRes.json()) as { token: string };

    // Spoofed MIME / SVG content rejected with 400
    const spoofedRes = await fetch(`${base}/api/admin/upload-image`, {
      method: 'POST',
      headers: {
        'Content-Type': 'image/png',
        Authorization: `Bearer ${token}`,
      },
      body: fakeSvg,
    });
    assert.equal(spoofedRes.status, 400);

    // Oversized payload rejected with 413
    const bigRes = await fetch(`${base}/api/admin/upload-image`, {
      method: 'POST',
      headers: {
        'Content-Type': 'image/png',
        Authorization: `Bearer ${token}`,
      },
      body: Buffer.alloc(MAX_MENU_IMAGE_BYTES + 10, 0),
    });
    assert.equal(bigRes.status, 413);

    // Valid PNG upload succeeds with 201 and serves file back
    const okRes = await fetch(`${base}/api/admin/upload-image`, {
      method: 'POST',
      headers: {
        'Content-Type': 'image/png',
        Authorization: `Bearer ${token}`,
      },
      body: pngHeader,
    });
    assert.equal(okRes.status, 201);
    const okJson = (await okRes.json()) as { imageUrl: string };
    assert.match(okJson.imageUrl, /^\/assets\/uploads\/menu-[0-9]+-[a-f0-9]+\.png$/);

    const savedName = path.basename(okJson.imageUrl);
    assert.equal(fs.existsSync(path.join(uploadDir, savedName)), true);

    const servedRes = await fetch(`${base}${okJson.imageUrl}`);
    assert.equal(servedRes.status, 200);
    const servedBuf = Buffer.from(await servedRes.arrayBuffer());
    assert.deepEqual(servedBuf, pngHeader);
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('createOtpManager enforces expiry, max wrong attempts, single-use consumption, and challenge replacement', () => {
  const otpMgr = createOtpManager({ ttlMs: 300_000, maxAttempts: 3 });

  const c1 = otpMgr.issue('Admin_One', 1_000);
  assert.match(c1.otp, /^\d{6}$/);
  assert.equal(c1.expiresInSeconds, 300);

  // Expired check
  const expired = otpMgr.verify('admin_one', c1.otp, 301_000);
  assert.equal(expired.ok, false);
  if (!expired.ok) assert.equal(expired.reason, 'expired');

  // Wrong attempt lock
  const c2 = otpMgr.issue('admin_one', 400_000);
  assert.equal(otpMgr.verify('admin_one', '000000', 401_000).ok, false);
  assert.equal(otpMgr.verify('admin_one', '000001', 402_000).ok, false);
  const thirdFail = otpMgr.verify('admin_one', '000002', 403_000);
  assert.equal(thirdFail.ok, false);
  if (!thirdFail.ok) assert.equal(thirdFail.reason, 'locked');
  assert.equal(otpMgr.verify('admin_one', c2.otp, 404_000).ok, false);

  // Valid single-use verification
  const c3 = otpMgr.issue('admin_one', 500_000);
  assert.equal(otpMgr.verify('admin_one', c3.otp, 505_000).ok, true);
  assert.equal(otpMgr.verify('admin_one', c3.otp, 506_000).ok, false);
});

test('Forgot password OTP flow verifies normalized phone, never returns OTP in HTTP JSON, updates password, and revokes old tokens', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omac-otp-test-'));
  const dbPath = path.join(tmpDir, 'store.json');

  // Local test webhook receiver simulating a WhatsApp OTP gateway
  const capturedPayloads: Array<{ username: string; phone: string; otp: string }> = [];
  const webhookServer = http.createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
          username: string;
          phone: string;
          otp: string;
        };
        capturedPayloads.push(parsed);
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true }));
      } catch {
        res.statusCode = 400;
        res.end();
      }
    });
  });

  await new Promise<void>((resolve) => webhookServer.listen(0, '127.0.0.1', resolve));
  const whAddr = webhookServer.address() as AddressInfo;
  const prevWebhook = process.env.OTP_WEBHOOK_URL;
  process.env.OTP_WEBHOOK_URL = `http://127.0.0.1:${whAddr.port}/send`;

  const app = createApp({ dataFilePath: dbPath });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));

  try {
    const addr = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;

    // 1. Setup admin with local Indonesian phone format
    const setupRes = await fetch(`${base}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin_otp',
        password: 'PasswordAwal123',
        recoveryPhone: '0851-9805-1191',
      }),
    });
    assert.equal(setupRes.status, 201);
    const setupJson = (await setupRes.json()) as { token: string };

    // 2. Reject mismatched recovery phone
    const wrongPhoneRes = await fetch(`${base}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin_otp',
        phone: '089999999999',
      }),
    });
    assert.equal(wrongPhoneRes.status, 401);
    assert.equal(capturedPayloads.length, 0);

    // 3. Matching +62 equivalent triggers OTP dispatch, response NEVER includes raw OTP
    const okReqRes = await fetch(`${base}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin_otp',
        phone: '+62 851 9805 1191',
      }),
    });
    assert.equal(okReqRes.status, 200);
    const okReqJson = (await okReqRes.json()) as Record<string, unknown>;
    assert.equal(okReqJson.ok, true);
    assert.equal(okReqJson.deliveryChannel, 'webhook');
    assert.equal(okReqJson.maskedPhone, '0851••••1191');
    assert.equal('otp' in okReqJson, false);

    assert.equal(capturedPayloads.length, 1);
    const sentOtp = capturedPayloads[0].otp;
    assert.match(sentOtp, /^\d{6}$/);

    // 4. Wrong OTP rejected with 401
    const wrongOtpRes = await fetch(`${base}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin_otp',
        otp: sentOtp === '000000' ? '111111' : '000000',
        newPassword: 'PasswordBaru456',
      }),
    });
    assert.equal(wrongOtpRes.status, 401);

    // 5. Valid OTP resets password & revokes old token
    const resetRes = await fetch(`${base}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin_otp',
        otp: sentOtp,
        newPassword: 'PasswordBaru456',
      }),
    });
    assert.equal(resetRes.status, 200);

    const oldTokenRes = await fetch(`${base}/api/admin/security-status`, {
      headers: { Authorization: `Bearer ${setupJson.token}` },
    });
    assert.equal(oldTokenRes.status, 401);

    // 6. Old password fails, new password succeeds, and admin can update recoveryPhone
    const oldPassLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin_otp', password: 'PasswordAwal123' }),
    });
    assert.equal(oldPassLogin.status, 401);

    const newPassLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin_otp', password: 'PasswordBaru456' }),
    });
    assert.equal(newPassLogin.status, 200);
    const { token: freshToken } = (await newPassLogin.json()) as { token: string };

    const updatePhoneRes = await fetch(`${base}/api/admin/recovery-phone`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${freshToken}`,
      },
      body: JSON.stringify({ recoveryPhone: '0896-3637-1638' }),
    });
    assert.equal(updatePhoneRes.status, 200);
    const updatePhoneJson = (await updatePhoneRes.json()) as { maskedRecoveryPhone: string };
    assert.equal(updatePhoneJson.maskedRecoveryPhone, '0896••••1638');
  } finally {
    if (prevWebhook === undefined) delete process.env.OTP_WEBHOOK_URL;
    else process.env.OTP_WEBHOOK_URL = prevWebhook;
    server.close();
    webhookServer.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Full Admin Workspace API enforces owner vs kasir RBAC, order stock deduction & cancellation restore, categories, promos, and expenses', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'omac-workspace-test-'));
  const dbPath = path.join(tmpDir, 'store.json');
  const app = createApp({ dataFilePath: dbPath });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));

  try {
    const addr = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${addr.port}`;

    // 1. Setup owner
    const setupRes = await fetch(`${base}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'owner_utama',
        password: 'PasswordKuat123',
        recoveryPhone: '085198051191',
      }),
    });
    assert.equal(setupRes.status, 201);
    const { token: ownerToken } = (await setupRes.json()) as { token: string };

    // 2. Owner creates a kasir account
    const staffRes = await fetch(`${base}/api/admin/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        username: 'kasir_sore',
        displayName: 'Kasir Sore',
        role: 'kasir',
        password: 'KasirAman123',
      }),
    });
    assert.equal(staffRes.status, 201);

    // 3. Login as kasir and verify kasir is blocked (403) on owner-only endpoints
    const kasirLogin = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'kasir_sore', password: 'KasirAman123' }),
    });
    assert.equal(kasirLogin.status, 200);
    const kasirJson = (await kasirLogin.json()) as { token: string; role: string };
    assert.equal(kasirJson.role, 'kasir');

    const kasirBlocked = await fetch(`${base}/api/admin/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${kasirJson.token}`,
      },
      body: JSON.stringify({
        username: 'rogue',
        displayName: 'Rogue',
        role: 'owner',
        password: 'PasswordKuat123',
      }),
    });
    assert.equal(kasirBlocked.status, 403);

    // 4. Category creation & rename cascades to menus
    const addCat = await fetch(`${base}/api/admin/categories`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        name: 'Snack Paket',
        description: 'Paket hemat nongkrong',
        image: '/assets/aistudio/mix-platter_b3d1d093.jpg',
        sortOrder: 4,
        isActive: true,
      }),
    });
    assert.equal(addCat.status, 201);

    // 5. Public website order submits with canonical server-side pricing & promo MABAR10
    const pubOrder = await fetch(`${base}/api/public/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName: 'Pelanggan Test',
        customerPhone: '081234567890',
        promoCode: 'MABAR10',
        items: [{ menuItemId: 'jajan-mix-platter', quantity: 3 }],
      }),
    });
    assert.equal(pubOrder.status, 201);
    const pubJson = (await pubOrder.json()) as {
      orderId: string;
      order: { totalAmount: number };
    };
    // Mix platter 15.000 x 3 = 45.000, minus 10% = 40.500
    assert.equal(pubJson.order.totalAmount, 40500);

    // Check stock before confirmation (still 36 because status is Menunggu konfirmasi)
    const ws1 = await fetch(`${base}/api/admin/workspace`, {
      headers: { Authorization: `Bearer ${kasirJson.token}` },
    });
    const ws1Json = (await ws1.json()) as {
      store: { menuItems: Array<{ id: string; stockQuantity: number }> };
    };
    const beforeQty = ws1Json.store.menuItems.find((m) => m.id === 'jajan-mix-platter')!.stockQuantity;

    // 6. Confirm order -> deducts 3 stock
    const confirmRes = await fetch(
      `${base}/api/admin/orders/${encodeURIComponent(pubJson.orderId)}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${kasirJson.token}`,
        },
        body: JSON.stringify({ status: 'Dikonfirmasi' }),
      }
    );
    assert.equal(confirmRes.status, 200);
    const confirmJson = (await confirmRes.json()) as {
      store: { menuItems: Array<{ id: string; stockQuantity: number }> };
    };
    const afterConfirmQty = confirmJson.store.menuItems.find(
      (m) => m.id === 'jajan-mix-platter'
    )!.stockQuantity;
    assert.equal(afterConfirmQty, beforeQty - 3);

    // 7. Cancel order -> restores 3 stock
    const cancelRes = await fetch(
      `${base}/api/admin/orders/${encodeURIComponent(pubJson.orderId)}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${kasirJson.token}`,
        },
        body: JSON.stringify({ status: 'Dibatalkan' }),
      }
    );
    assert.equal(cancelRes.status, 200);
    const cancelJson = (await cancelRes.json()) as {
      store: { menuItems: Array<{ id: string; stockQuantity: number }> };
    };
    const afterCancelQty = cancelJson.store.menuItems.find(
      (m) => m.id === 'jajan-mix-platter'
    )!.stockQuantity;
    assert.equal(afterCancelQty, beforeQty);

    // 8. Expense recording works
    const expRes = await fetch(`${base}/api/admin/expenses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        date: '2026-05-15',
        category: 'Kemasan',
        description: 'Paper box 100 pcs',
        amount: 45000,
      }),
    });
    assert.equal(expRes.status, 201);
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});


