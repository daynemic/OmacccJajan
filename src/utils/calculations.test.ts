import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppMessage,
  calculateOrderTotals,
  calculateRentalCost,
  filterMenuItems,
  formatRupiah,
  normalizeWaNumber,
} from './calculations';
import {
  maskPhoneNumber,
  normalizeAdminPhoneDigits,
  sanitizeCartItems,
  sanitizeExternalUrl,
  sanitizeImageUrl,
  sanitizeRentalDraft,
  validateAdminUsername,
  validateOtpCode,
  validateStrongPassword,
} from './security';
import { INITIAL_MENU_ITEMS, INITIAL_RENTAL_PACKAGES } from '../data/catalogData';
import type { CartItem, RentalBookingDraft } from '../types/store';

test('formatRupiah formats Indonesian currency without decimals', () => {
  assert.equal(formatRupiah(8000), 'Rp8.000');
  assert.equal(formatRupiah(30000), 'Rp30.000');
  assert.equal(formatRupiah(0), 'Rp0');
  assert.equal(formatRupiah(-500), 'Rp0');
});

test('normalizeWaNumber converts Indonesian local numbers to 62 prefix', () => {
  assert.equal(normalizeWaNumber('0896-3637-1638'), '6289636371638');
  assert.equal(normalizeWaNumber('0851-9805-1191'), '6285198051191');
  assert.equal(normalizeWaNumber('+62 896 3637 1638'), '6289636371638');
});

test('calculateRentalCost computes Main di Tempat, Sewa Playbox, Paket Gadang, and Paket 1 Hari accurately', () => {
  const mainPkg = INITIAL_RENTAL_PACKAGES.find((p) => p.id === 'main-di-tempat')!;
  const playboxPkg = INITIAL_RENTAL_PACKAGES.find((p) => p.id === 'sewa-playbox')!;
  const gadangPkg = INITIAL_RENTAL_PACKAGES.find((p) => p.id === 'paket-gadang')!;
  const dailyPkg = INITIAL_RENTAL_PACKAGES.find((p) => p.id === 'paket-1-hari')!;

  assert.equal(calculateRentalCost(mainPkg, 1), 8000);
  assert.equal(calculateRentalCost(mainPkg, 3), 24000);
  assert.equal(calculateRentalCost(playboxPkg, 3), 30000);
  assert.equal(calculateRentalCost(playboxPkg, 6), 60000);
  assert.equal(calculateRentalCost(playboxPkg, 1), 30000);
  assert.equal(calculateRentalCost(gadangPkg, 6), 50000);
  assert.equal(calculateRentalCost(dailyPkg, 24), 200000);
});

test('calculateOrderTotals aggregates F&B, rental, Rp0 service fee, and total item count', () => {
  const cart: CartItem[] = [
    {
      menuItemId: 'jajan-mix-platter',
      name: "Mix Platter O'Mac",
      price: 15000,
      quantity: 2,
      image: '/assets/aistudio/mix-platter_b3d1d093.jpg',
      category: 'Jajanan Krispi',
    },
    {
      menuItemId: 'minum-thai-tea',
      name: 'Thai Tea Original',
      price: 8000,
      quantity: 1,
      image: '/assets/aistudio/thai-tea_b31a1a0e.jpg',
      category: 'Minuman Dingin',
    },
  ];
  const rental: RentalBookingDraft = {
    packageId: 'main-di-tempat',
    date: '2026-11-20',
    startTime: '19:00',
    durationHours: 2,
  };

  const totals = calculateOrderTotals(cart, rental, INITIAL_RENTAL_PACKAGES);
  assert.equal(totals.fnbSubtotal, 38000);
  assert.equal(totals.rentalTotal, 16000);
  assert.equal(totals.serviceFee, 0);
  assert.equal(totals.grandTotal, 54000);
  assert.equal(totals.totalItemsCount, 4);
});

test('filterMenuItems filters by category, subCategory, and search query case-insensitively', () => {
  const allMatcha = filterMenuItems(INITIAL_MENU_ITEMS, 'Semua', 'matcha');
  assert.equal(allMatcha.length, 2);

  const indomieOnly = filterMenuItems(INITIAL_MENU_ITEMS, 'Menu Indomie', '');
  assert.equal(indomieOnly.length, 8);
  assert.ok(indomieOnly.every((item) => item.category === 'Menu Indomie'));

  const latteOnly = filterMenuItems(INITIAL_MENU_ITEMS, 'Latte & Kopi', '');
  assert.equal(latteOnly.length, 5);
});

test('buildWhatsAppMessage formats itemized F&B, rental booking, scoped PIC messages, and Rp0 service fee', () => {
  const cart: CartItem[] = [
    {
      menuItemId: 'jajan-mix-platter',
      name: "Mix Platter O'Mac",
      price: 15000,
      quantity: 1,
      image: '/assets/aistudio/mix-platter_b3d1d093.jpg',
      category: 'Jajanan Krispi',
    },
  ];
  const rental: RentalBookingDraft = {
    packageId: 'paket-1-hari',
    date: '2026-11-21',
    startTime: '20:00',
    durationHours: 24,
    notes: 'Minta 2 stik oke',
  };

  const msg = buildWhatsAppMessage({
    customerName: 'Bima',
    cartItems: cart,
    rentalBooking: rental,
    packages: INITIAL_RENTAL_PACKAGES,
    picName: 'PIC Jeck',
    storeAddress: "Jl. Taman Air Mancur (Lapak O'Mac Jajan)",
  });

  assert.match(msg, /PIC Jeck/);
  assert.match(msg, /Bima/);
  assert.match(msg, /Mix Platter O'Mac x1 — Rp15\.000/);
  assert.match(msg, /Paket 1 Hari/);
  assert.match(msg, /Biaya Layanan: Rp0 \(Gratis\)/);
  assert.match(msg, /TOTAL ESTIMASI: Rp215\.000/);

  const fnbOnlyMsg = buildWhatsAppMessage({
    customerName: 'Bima',
    cartItems: cart,
    rentalBooking: rental,
    packages: INITIAL_RENTAL_PACKAGES,
    picName: 'PIC Jeck',
    storeAddress: "Jl. Taman Air Mancur (Lapak O'Mac Jajan)",
    scope: 'fnb',
  });
  assert.match(fnbOnlyMsg, /Mix Platter O'Mac/);
  assert.doesNotMatch(fnbOnlyMsg, /Paket 1 Hari/);
  assert.match(fnbOnlyMsg, /TOTAL ESTIMASI: Rp15\.000/);

  const rentalOnlyMsg = buildWhatsAppMessage({
    customerName: 'Bima',
    cartItems: cart,
    rentalBooking: rental,
    packages: INITIAL_RENTAL_PACKAGES,
    picName: 'PIC Reni',
    storeAddress: "Jl. Taman Air Mancur (Lapak O'Mac Jajan)",
    scope: 'rental',
  });
  assert.match(rentalOnlyMsg, /PIC Reni/);
  assert.match(rentalOnlyMsg, /Paket 1 Hari/);
  assert.doesNotMatch(rentalOnlyMsg, /Mix Platter O'Mac/);
  assert.match(rentalOnlyMsg, /TOTAL ESTIMASI: Rp200\.000/);
});

test('sanitizeExternalUrl and sanitizeImageUrl block javascript:, data:, and traversal payloads', () => {
  assert.equal(sanitizeExternalUrl('javascript:alert(1)', '#'), '#');
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>', '#'), '#');
  assert.equal(sanitizeExternalUrl('//evil.example/phish', '#'), '#');
  assert.equal(
    sanitizeExternalUrl('https://instagram.com/omacccjajan_', '#'),
    'https://instagram.com/omacccjajan_'
  );

  assert.equal(sanitizeImageUrl('/assets/aistudio/thai-tea_b31a1a0e.jpg'), '/assets/aistudio/thai-tea_b31a1a0e.jpg');
  assert.equal(sanitizeImageUrl('/assets/../../etc/passwd', ''), '');
  assert.equal(sanitizeImageUrl('javascript:alert(1)', ''), '');
  assert.equal(sanitizeImageUrl('data:image/svg+xml,<svg onload=alert(1)>', ''), '');
});

test('validateStrongPassword and storage sanitizers enforce safe boundaries', () => {
  assert.equal(validateStrongPassword('123').valid, false);
  assert.equal(validateStrongPassword('onlyletters').valid, false);
  assert.equal(validateStrongPassword('OmacJajan2026').valid, true);

  assert.equal(validateAdminUsername('ad').valid, false);
  assert.equal(validateAdminUsername('admin<script>').valid, false);
  assert.equal(validateAdminUsername('Admin_Omac').clean, 'admin_omac');

  const safeCart = sanitizeCartItems([
    {
      menuItemId: 'minum-thai-tea',
      name: 'Tampered',
      price: -99999,
      quantity: 2,
      image: 'javascript:alert(1)',
      category: 'Minuman Dingin',
    },
  ], INITIAL_MENU_ITEMS);
  assert.equal(safeCart.length, 1);
  assert.equal(safeCart[0].price, 12000);
  assert.equal(safeCart[0].image, '/assets/aistudio/thai-tea_b31a1a0e.jpg');

  assert.equal(
    sanitizeRentalDraft({ packageId: 'unknown', date: 'bad', startTime: '99', durationHours: -5 }),
    null
  );
});

test('normalizeAdminPhoneDigits, maskPhoneNumber, and validateOtpCode enforce safe recovery phone and 6-digit OTP rules', () => {
  assert.equal(normalizeAdminPhoneDigits('0851-9805-1191'), '6285198051191');
  assert.equal(normalizeAdminPhoneDigits('+62 851 9805 1191'), '6285198051191');
  assert.equal(normalizeAdminPhoneDigits('123'), '');

  assert.equal(maskPhoneNumber('0851-9805-1191'), '0851••••1191');
  assert.equal(maskPhoneNumber('6289636371638'), '0896••••1638');

  assert.equal(validateOtpCode('123456').valid, true);
  assert.equal(validateOtpCode('12 34 56').clean, '123456');
  assert.equal(validateOtpCode('12345').valid, false);
  assert.equal(validateOtpCode('12ab56').valid, false);
});

