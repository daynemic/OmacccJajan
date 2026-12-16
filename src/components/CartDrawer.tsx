import { useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Gamepad2,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  buildWhatsAppMessage,
  calculateOrderTotals,
  calculatePromoDiscount,
  formatRupiah,
  normalizeWaNumber,
} from '../utils/calculations';
import { sanitizeExternalUrl } from '../utils/security';
import { SafeImage } from './SafeImage';

export function CartDrawer() {
  const {
    store,
    cartItems,
    rentalBooking,
    isCartOpen,
    setIsCartOpen,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearRentalBooking,
    clearCart,
    submitWebsiteOrder,
  } = useStore();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [promoMsg, setPromoMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedOrderId, setSavedOrderId] = useState('');

  if (!isCartOpen) return null;

  const { settings, rentalPackages, menuItems, promos } = store;
  const totals = calculateOrderTotals(cartItems, rentalBooking, rentalPackages);
  const hasAnyOrder = cartItems.length > 0 || rentalBooking !== null;

  const activePromo = appliedPromoCode
    ? promos.find((p) => p.code.toUpperCase() === appliedPromoCode.toUpperCase())
    : undefined;
  const discountResult = activePromo
    ? calculatePromoDiscount(totals.grandTotal, activePromo)
    : { valid: false, discountAmount: 0 };
  const appliedDiscount = discountResult.valid ? discountResult.discountAmount : 0;
  const finalGrandTotal = Math.max(0, totals.grandTotal - appliedDiscount);

  const selectedPkg = rentalBooking
    ? rentalPackages.find((p) => p.id === rentalBooking.packageId)
    : undefined;

  const hasFnb = cartItems.length > 0;
  const hasRental = rentalBooking !== null;

  const previewScope = hasFnb && !hasRental ? 'fnb' : !hasFnb && hasRental ? 'rental' : 'all';
  const previewPicName =
    previewScope === 'fnb'
      ? settings.picJeckName
      : previewScope === 'rental'
      ? settings.picReniName
      : `${settings.picJeckName} & ${settings.picReniName}`;

  const previewMessage = buildWhatsAppMessage({
    customerName,
    cartItems,
    rentalBooking,
    packages: rentalPackages,
    picName: previewPicName,
    storeAddress: settings.address,
    scope: previewScope,
    promoCode: discountResult.valid ? activePromo?.code : undefined,
    discountAmount: appliedDiscount,
  });

  const buildPicWaUrl = (
    picName: string,
    picPhone: string,
    scope: 'all' | 'fnb' | 'rental'
  ) => {
    const waPhone = normalizeWaNumber(picPhone);
    const msg = buildWhatsAppMessage({
      customerName,
      cartItems,
      rentalBooking,
      packages: rentalPackages,
      picName,
      storeAddress: settings.address,
      scope,
      promoCode: discountResult.valid ? activePromo?.code : undefined,
      discountAmount: appliedDiscount,
    });
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
  };

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setAppliedPromoCode('');
      setPromoMsg(null);
      return;
    }
    const found = promos.find((p) => p.code.toUpperCase() === code);
    const check = calculatePromoDiscount(totals.grandTotal, found);
    if (!check.valid) {
      setAppliedPromoCode('');
      setPromoMsg({ ok: false, text: check.reason || 'Voucher tidak valid.' });
      return;
    }
    setAppliedPromoCode(code);
    setPromoMsg({
      ok: true,
      text: `Voucher ${code} diterapkan (-${formatRupiah(check.discountAmount)})`,
    });
  };

  const handleRecordWebsiteOrder = () => {
    if (!hasAnyOrder) return;
    void submitWebsiteOrder({
      customerName: customerName.trim() || undefined,
      customerPhone: customerPhone.trim() || undefined,
      promoCode: discountResult.valid ? activePromo?.code : undefined,
    }).then((res) => {
      if (res.ok && res.orderId) {
        setSavedOrderId(res.orderId);
      }
    });
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(previewMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const quickFavorites = menuItems
    .filter((m) => m.isActive !== false && m.stock === 'Tersedia' && m.isFeatured)
    .slice(0, 3);

  const safeMaximUrl = settings.maximUrl
    ? sanitizeExternalUrl(settings.maximUrl, '')
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Keranjang Belanja dan Checkout"
    >
      <div
        onClick={() => setIsCartOpen(false)}
        className="fixed inset-0 bg-black/55 backdrop-blur-xs transition-opacity"
      />

      <div className="relative w-full max-w-md bg-[#FDF9F1] h-full flex flex-col shadow-2xl z-10 overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6E2DA] flex items-center justify-between gap-3 bg-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFEAE8] text-[#D90429] flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#1C1C17]">
                Keranjang &amp; Checkout
              </h2>
              <p className="text-xs text-[#5D3F3D] tabular-nums">
                {totals.totalItemsCount} item dipilih
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label="Tutup keranjang"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#5D3F3D] hover:text-[#1C1C17] hover:bg-[#F7F3EB] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!hasAnyOrder ? (
            <div className="py-8 text-center">
              <div className="w-14 h-14 rounded-2xl bg-neutral-100 text-neutral-400 flex items-center justify-center mx-auto mb-3">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <h3 className="text-base font-extrabold text-[#111116]">
                Keranjang masih kosong
              </h3>
              <p className="mt-1 text-xs text-neutral-500 max-w-xs mx-auto">
                Tambahkan minuman dingin, camilan krispi, Indomie, atau booking slot PACE PS BOX.
              </p>

              {quickFavorites.length > 0 && (
                <div className="mt-6 text-left">
                  <p className="text-xs font-bold text-[#D90429] mb-2.5">
                    Pesan Cepat Menu Favorit:
                  </p>
                  <div className="space-y-2">
                    {quickFavorites.map((fav) => (
                      <div
                        key={fav.id}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-neutral-200 bg-neutral-50"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <SafeImage
                            src={fav.image}
                            alt={fav.name}
                            className="w-11 h-11 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#111116] truncate">
                              {fav.name}
                            </p>
                            <p className="text-xs text-neutral-500 tabular-nums">
                              {formatRupiah(fav.promoPrice && fav.promoPrice < fav.price ? fav.promoPrice : fav.price)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => addToCart(fav, 1)}
                          className="min-h-[36px] px-3 rounded-lg bg-[#D90429] text-white text-xs font-bold hover:bg-[#B80322] cursor-pointer shrink-0"
                        >
                          + Tambah
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {rentalBooking && (
                <div className="rounded-2xl bg-[#111116] text-white p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#D90429] text-white flex items-center justify-center shrink-0">
                        <Gamepad2 className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-[11px] font-bold text-red-400">
                          PACE PS BOX
                        </span>
                        <h3 className="text-sm font-extrabold">
                          {selectedPkg?.name ?? rentalBooking.packageId}
                        </h3>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={clearRentalBooking}
                      aria-label="Hapus booking rental PS"
                      className="p-1.5 text-neutral-400 hover:text-white rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="text-xs text-neutral-300 space-y-0.5 pl-11">
                    <p>
                      Jadwal: {rentalBooking.date} · {rentalBooking.startTime} WIB (
                      {rentalBooking.durationHours} jam)
                    </p>
                    {rentalBooking.notes && (
                      <p className="text-neutral-400">Catatan: {rentalBooking.notes}</p>
                    )}
                    <p className="font-extrabold text-white pt-1 tabular-nums">
                      {formatRupiah(totals.rentalTotal)}
                    </p>
                  </div>
                </div>
              )}

              {cartItems.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                      Pesanan F&amp;B
                    </h3>
                    <button
                      type="button"
                      onClick={clearCart}
                      className="text-xs font-semibold text-neutral-500 hover:text-[#D90429] cursor-pointer"
                    >
                      Kosongkan Semua
                    </button>
                  </div>

                  {cartItems.map((item) => (
                    <div
                      key={item.menuItemId}
                      className="flex items-center gap-3 p-3 rounded-2xl border border-neutral-200 bg-white"
                    >
                      <SafeImage
                        src={item.image}
                        alt={item.name}
                        className="w-14 h-14 rounded-xl object-cover shrink-0 border border-neutral-100"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-[#111116] truncate">
                          {item.name}
                        </p>
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs text-neutral-600 font-semibold tabular-nums">
                            {formatRupiah(item.price)}
                          </p>
                          {item.originalPrice && item.originalPrice > item.price && (
                            <span className="text-[11px] text-neutral-400 line-through tabular-nums">
                              {formatRupiah(item.originalPrice)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.menuItemId, -1)}
                          aria-label={`Kurangi ${item.name}`}
                          className="w-8 h-8 rounded-lg bg-neutral-100 text-[#111116] flex items-center justify-center hover:bg-neutral-200 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-extrabold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.menuItemId, 1)}
                          aria-label={`Tambah ${item.name}`}
                          className="w-8 h-8 rounded-lg bg-[#D90429] text-white flex items-center justify-center hover:bg-[#B80322] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.menuItemId)}
                          aria-label={`Hapus ${item.name}`}
                          className="w-8 h-8 rounded-lg text-neutral-400 hover:text-[#D90429] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Customer Details & Optional Promo Voucher */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="block text-xs font-bold text-neutral-700 mb-1"
                    >
                      Nama Pemesan (Opsional)
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Contoh: Dimas / Meja 2"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-neutral-200 bg-white text-sm text-[#111116] focus:outline-none focus:border-[#D90429]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="block text-xs font-bold text-neutral-700 mb-1"
                    >
                      No. WhatsApp (Opsional)
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="08xx-xxxx-xxxx"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-neutral-200 bg-white text-sm text-[#111116] focus:outline-none focus:border-[#D90429]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="checkout-promo"
                    className="block text-xs font-bold text-neutral-700 mb-1"
                  >
                    Kode Voucher Promo (Opsional)
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="checkout-promo"
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        placeholder="Contoh: MABAR10"
                        className="w-full min-h-[40px] pl-8 pr-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold uppercase text-[#111116] focus:outline-none focus:border-[#D90429]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#111116] text-white text-xs font-bold hover:bg-neutral-800 cursor-pointer shrink-0"
                    >
                      Pakai
                    </button>
                  </div>
                  {promoMsg && (
                    <p
                      className={`mt-1 text-[11px] font-semibold ${
                        promoMsg.ok ? 'text-emerald-700' : 'text-[#D90429]'
                      }`}
                    >
                      {promoMsg.text}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-neutral-50 border border-neutral-200 p-4 space-y-2 text-sm">
                <div className="flex items-center justify-between text-neutral-600">
                  <span>Subtotal Makanan &amp; Minuman</span>
                  <span className="font-semibold text-[#111116] tabular-nums">
                    {formatRupiah(totals.fnbSubtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-neutral-600">
                  <span>Biaya Rental PS / Playbox</span>
                  <span className="font-semibold text-[#111116] tabular-nums">
                    {formatRupiah(totals.rentalTotal)}
                  </span>
                </div>
                {appliedDiscount > 0 && (
                  <div className="flex items-center justify-between text-emerald-700">
                    <span>Diskon ({activePromo?.code})</span>
                    <span className="font-bold tabular-nums">
                      -{formatRupiah(appliedDiscount)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-neutral-600">
                  <span>Biaya Layanan</span>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    Rp0 (Gratis)
                  </span>
                </div>
                <div className="pt-2.5 border-t border-neutral-200 flex items-center justify-between">
                  <span className="font-extrabold text-[#111116]">Total Estimasi</span>
                  <span
                    data-testid="cart-grand-total"
                    className="text-lg font-extrabold text-[#D90429] tabular-nums"
                  >
                    {formatRupiah(finalGrandTotal)}
                  </span>
                </div>
              </div>

              {savedOrderId && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 font-semibold">
                  Pesanan Website #{savedOrderId} tercatat ke sistem O&apos;Mac Jajan.
                </div>
              )}

              <div className="rounded-2xl border border-neutral-200 overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isPreviewOpen}
                  onClick={() => setIsPreviewOpen((prev) => !prev)}
                  className="w-full px-4 py-3 bg-white hover:bg-neutral-50 flex items-center justify-between text-xs font-bold text-[#111116] cursor-pointer"
                >
                  <span>Preview Format Pesan WhatsApp</span>
                  <ChevronDown
                    className={`w-4 h-4 text-neutral-500 transition-transform ${
                      isPreviewOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isPreviewOpen && (
                  <div className="p-3.5 bg-neutral-50 border-t border-neutral-200 space-y-2.5">
                    <pre
                      data-testid="wa-preview-text"
                      className="text-xs text-neutral-700 whitespace-pre-wrap font-sans leading-relaxed bg-white p-3 rounded-xl border border-neutral-200 max-h-48 overflow-y-auto"
                    >
                      {previewMessage}
                    </pre>
                    <button
                      type="button"
                      onClick={handleCopyMessage}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D90429] hover:underline cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Pesan disalin!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Salin Teks Pesanan</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {hasAnyOrder && (
          <div className="p-4 sm:p-5 border-t border-neutral-200 bg-white space-y-2.5 shrink-0">
            <p className="text-[11px] font-bold text-neutral-600 text-center">
              {hasFnb && hasRental
                ? `Kirim sesuai PIC: Makanan/Minuman ke ${settings.picJeckName}, Rental PS ke ${settings.picReniName}`
                : hasFnb
                ? `Pesanan Makanan & Minuman dikirim khusus ke ${settings.picJeckName}`
                : `Booking Rental PS dikirim khusus ke ${settings.picReniName}`}
            </p>
            <div className="grid grid-cols-1 gap-2">
              {hasFnb && (
                <a
                  href={buildPicWaUrl(settings.picJeckName, settings.picJeckPhone, 'fnb')}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleRecordWebsiteOrder}
                  data-testid="wa-send-jeck"
                  className="inline-flex items-center justify-between gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#D90429] text-white hover:bg-[#B80322] transition-colors text-left"
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span className="leading-tight min-w-0">
                      <span className="block text-xs font-extrabold">
                        {hasRental
                          ? `F&B ke ${settings.picJeckName}`
                          : `Kirim ke ${settings.picJeckName}`}
                      </span>
                      <span className="block text-[11px] font-medium text-white/90 tabular-nums">
                        Makanan &amp; Minuman &bull; {settings.picJeckPhone}
                      </span>
                    </span>
                  </span>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/15 shrink-0">
                    Chat WA
                  </span>
                </a>
              )}

              {hasRental && (
                <a
                  href={buildPicWaUrl(settings.picReniName, settings.picReniPhone, 'rental')}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={handleRecordWebsiteOrder}
                  data-testid="wa-send-reni"
                  className="inline-flex items-center justify-between gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#111116] text-white hover:bg-neutral-800 transition-colors text-left"
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span className="leading-tight min-w-0">
                      <span className="block text-xs font-extrabold">
                        {hasFnb
                          ? `Rental PS ke ${settings.picReniName}`
                          : `Kirim ke ${settings.picReniName}`}
                      </span>
                      <span className="block text-[11px] font-medium text-white/85 tabular-nums">
                        Khusus Rental PS &bull; {settings.picReniPhone}
                      </span>
                    </span>
                  </span>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/15 shrink-0">
                    Chat WA
                  </span>
                </a>
              )}

              {safeMaximUrl && (
                <a
                  href={safeMaximUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 text-xs font-bold transition-colors"
                >
                  <span>Pesan Pengantaran via Maxim</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
