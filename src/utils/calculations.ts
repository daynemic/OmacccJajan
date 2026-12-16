import type {
  CartItem,
  MenuCategory,
  MenuItem,
  PromoRecord,
  RentalBookingDraft,
  RentalPackage,
} from '../types/store';

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `Rp${safe.toLocaleString('id-ID')}`;
}

export function formatSignedRupiah(amount: number): string {
  if (!Number.isFinite(amount)) return 'Rp0';
  const rounded = Math.round(amount);
  if (rounded < 0) {
    return `-Rp${Math.abs(rounded).toLocaleString('id-ID')}`;
  }
  return `Rp${rounded.toLocaleString('id-ID')}`;
}

export function getEffectiveMenuPrice(item: MenuItem): number {
  if (
    typeof item.promoPrice === 'number' &&
    Number.isFinite(item.promoPrice) &&
    item.promoPrice > 0 &&
    item.promoPrice < item.price
  ) {
    return Math.round(item.promoPrice);
  }
  return item.price;
}

export function calculatePromoDiscount(
  subtotal: number,
  promo: PromoRecord | null | undefined,
  todayStr = new Date().toISOString().slice(0, 10)
): { valid: boolean; discountAmount: number; reason?: string } {
  if (!promo) return { valid: false, discountAmount: 0, reason: 'Kode promo tidak ditemukan.' };
  if (!promo.isActive) return { valid: false, discountAmount: 0, reason: 'Promo sedang nonaktif.' };
  if (promo.startDate && todayStr < promo.startDate) {
    return { valid: false, discountAmount: 0, reason: 'Periode promo belum dimulai.' };
  }
  if (promo.endDate && todayStr > promo.endDate) {
    return { valid: false, discountAmount: 0, reason: 'Periode promo sudah berakhir.' };
  }
  if (subtotal < promo.minPurchase) {
    return {
      valid: false,
      discountAmount: 0,
      reason: `Minimal pembelian ${formatRupiah(promo.minPurchase)}.`,
    };
  }
  const rawDiscount =
    promo.discountType === 'Persentase'
      ? Math.round((subtotal * Math.min(100, Math.max(0, promo.discountValue))) / 100)
      : Math.round(Math.max(0, promo.discountValue));

  return {
    valid: true,
    discountAmount: Math.min(subtotal, rawDiscount),
  };
}

export function normalizeWaNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return `62${digits}`;
}

export function calculateRentalCost(
  pkg: RentalPackage | undefined,
  durationHours: number
): number {
  if (!pkg || durationHours <= 0) return 0;
  if (pkg.isFixedBlock) return pkg.price;
  const effectiveHours = Math.max(pkg.minHours, durationHours);
  const units = effectiveHours / pkg.unitHours;
  return Math.round(units * pkg.price);
}

export interface OrderTotals {
  fnbSubtotal: number;
  rentalTotal: number;
  serviceFee: number;
  grandTotal: number;
  totalItemsCount: number;
}

export function calculateOrderTotals(
  cartItems: CartItem[],
  rentalBooking: RentalBookingDraft | null,
  packages: RentalPackage[]
): OrderTotals {
  const fnbSubtotal = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const fnbCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  let rentalTotal = 0;
  if (rentalBooking) {
    const pkg = packages.find((p) => p.id === rentalBooking.packageId);
    rentalTotal = calculateRentalCost(pkg, rentalBooking.durationHours);
  }

  const serviceFee = 0;
  const grandTotal = fnbSubtotal + rentalTotal + serviceFee;
  const totalItemsCount = fnbCount + (rentalBooking ? 1 : 0);

  return {
    fnbSubtotal,
    rentalTotal,
    serviceFee,
    grandTotal,
    totalItemsCount,
  };
}

export function filterMenuItems(
  items: MenuItem[],
  category: 'Semua' | MenuCategory | string,
  searchQuery: string
): MenuItem[] {
  const q = searchQuery.trim().toLowerCase();
  return items.filter((item) => {
    const matchesCategory =
      category === 'Semua' ||
      item.category === category ||
      item.subCategory === category;
    if (!matchesCategory) return false;
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.subCategory ? item.subCategory.toLowerCase().includes(q) : false)
    );
  });
}

export type WhatsAppOrderScope = 'all' | 'fnb' | 'rental';

export function buildWhatsAppMessage(params: {
  customerName?: string;
  cartItems: CartItem[];
  rentalBooking: RentalBookingDraft | null;
  packages: RentalPackage[];
  picName: string;
  storeAddress: string;
  scope?: WhatsAppOrderScope;
  promoCode?: string;
  discountAmount?: number;
}): string {
  const {
    customerName,
    cartItems,
    rentalBooking,
    packages,
    picName,
    storeAddress,
    scope = 'all',
    promoCode,
    discountAmount = 0,
  } = params;

  const scopedCartItems = scope === 'rental' ? [] : cartItems;
  const scopedRental = scope === 'fnb' ? null : rentalBooking;
  const totals = calculateOrderTotals(scopedCartItems, scopedRental, packages);
  const appliedDiscount =
    scope === 'rental' ? 0 : Math.min(totals.grandTotal, Math.max(0, discountAmount));
  const finalTotal = Math.max(0, totals.grandTotal - appliedDiscount);

  const lines: string[] = [];
  if (scope === 'fnb') {
    lines.push(`Halo ${picName}, saya mau pesan *Makanan & Minuman O'Mac Jajan*:`);
  } else if (scope === 'rental') {
    lines.push(`Halo ${picName}, saya mau booking *Rental PS (PACE PS BOX)*:`);
  } else {
    lines.push(`Halo ${picName}, saya mau pesan di *O'Mac Jajan & PACE PS BOX*:`);
  }
  if (customerName && customerName.trim()) {
    lines.push(`Nama Pemesan: *${customerName.trim()}*`);
  }
  lines.push('');

  if (scopedCartItems.length > 0) {
    lines.push('*PESANAN MAKANAN & MINUMAN:*');
    scopedCartItems.forEach((item, idx) => {
      lines.push(
        `${idx + 1}. ${item.name} x${item.quantity} — ${formatRupiah(
          item.price * item.quantity
        )}`
      );
    });
    lines.push(`Subtotal F&B: ${formatRupiah(totals.fnbSubtotal)}`);
    lines.push('');
  }

  if (scopedRental) {
    const pkg = packages.find((p) => p.id === scopedRental.packageId);
    lines.push('*BOOKING RENTAL PS (PACE PS BOX):*');
    lines.push(`• Paket: ${pkg ? pkg.name : scopedRental.packageId}`);
    lines.push(`• Tanggal: ${scopedRental.date}`);
    lines.push(`• Jam Mulai: ${scopedRental.startTime} WIB`);
    lines.push(`• Durasi: ${scopedRental.durationHours} jam`);
    if (scopedRental.notes && scopedRental.notes.trim()) {
      lines.push(`• Catatan: ${scopedRental.notes.trim()}`);
    }
    lines.push(`Subtotal Rental: ${formatRupiah(totals.rentalTotal)}`);
    lines.push('');
  }

  lines.push('*RINCIAN ESTIMASI BIAYA:*');
  if (scope !== 'rental') {
    lines.push(`• F&B: ${formatRupiah(totals.fnbSubtotal)}`);
  }
  if (scope !== 'fnb') {
    lines.push(`• Rental PS/Playbox: ${formatRupiah(totals.rentalTotal)}`);
  }
  if (appliedDiscount > 0) {
    lines.push(
      `• Diskon${promoCode ? ` (${promoCode})` : ''}: -${formatRupiah(appliedDiscount)}`
    );
  }
  lines.push(`• Biaya Layanan: Rp0 (Gratis)`);
  lines.push(`*TOTAL ESTIMASI: ${formatRupiah(finalTotal)}*`);
  lines.push('');
  lines.push(`Lokasi: ${storeAddress}`);
  lines.push('Mohon konfirmasi ketersediaannya ya. Terima kasih!');

  return lines.join('\n');
}
