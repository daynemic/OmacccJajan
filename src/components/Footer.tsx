import {
  ArrowRight,
  Clock,
  ExternalLink,
  Flame,
  Gamepad2,
  Home,
  Instagram,
  MapPin,
  MessageSquare,
  Music2,
  Phone,
  ShoppingBag,
  Soup,
  Utensils,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateOrderTotals, formatRupiah } from '../utils/calculations';
import { sanitizeExternalUrl } from '../utils/security';

export function Footer() {
  const {
    store,
    cartItems,
    rentalBooking,
    setIsCartOpen,
    navigateTo,
    isAdminAuthenticated,
    setIsLoginModalOpen,
  } = useStore();
  const { settings } = store;

  const totals = calculateOrderTotals(
    cartItems,
    rentalBooking,
    store.rentalPackages
  );

  return (
    <>
      {/* Inline Cart Summary Strip (visible whenever items or rental are selected) */}
      {totals.totalItemsCount > 0 && (
        <div className="bg-[#FDF9F1] pt-2 pb-4">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl bg-[#22201C] text-white p-4 sm:px-6 flex items-center justify-between gap-4 shadow-md border border-[#3A3832]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#D90429] text-white flex items-center justify-center shrink-0">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-[#D7D2C8] tabular-nums">
                    {totals.totalItemsCount} menu / slot dipilih
                  </p>
                  <p className="text-base sm:text-lg font-extrabold text-white tabular-nums">
                    {formatRupiah(totals.grandTotal)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 sm:px-5 py-2 rounded-xl bg-[#D90429] hover:bg-[#AC001E] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Lihat Keranjang</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <footer
        id="lokasi"
        className="bg-[#FDF9F1] text-[#1C1C17] pt-4 pb-24 md:pb-10"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-[#F7F3EB] border border-[#E6E2DA] p-6 sm:p-8 lg:p-10 space-y-8">
            {/* Top Brand & Social Tiles matching Stitch Footer */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pb-8 border-b border-[#E6E2DA]">
              <div className="lg:col-span-6 space-y-4 text-center lg:text-left">
                <div className="inline-flex items-center gap-3">
                  <img
                    src="/assets/aistudio/logo_b903c6f0.webp"
                    alt="Logo O'Mac Jajan"
                    className="w-11 h-11 rounded-full object-cover border border-[#E6E2DA] bg-white"
                  />
                  <div className="text-left">
                    <span className="text-xl font-extrabold tracking-tight text-[#AC001E] block leading-none">
                      {settings.storeName}
                    </span>
                    <span className="text-xs font-bold text-[#5D3F3D]">
                      Jajan, Minum, &amp; Rental PS Seru &bull; EST.{' '}
                      {settings.establishedYear}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-[#5D3F3D] max-w-md mx-auto lg:mx-0 leading-relaxed">
                  Ikuti update menu baru, keseruan turnamen PS, promo jajan, dan
                  keseruan harian kami di media sosial resmi!
                </p>
              </div>

              {/* 3 Rounded Social & Order Tiles */}
              <div className="lg:col-span-6 grid grid-cols-3 gap-3 max-w-md mx-auto lg:ml-auto lg:mr-0 w-full">
                <a
                  href={sanitizeExternalUrl(settings.tiktokUrl, 'https://www.tiktok.com')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-2xl bg-[#22201C] hover:bg-[#31302B] text-white p-4 flex flex-col items-center justify-center text-center gap-1.5 transition-colors shadow-xs"
                >
                  <Music2 className="w-5 h-5" />
                  <span className="text-xs font-extrabold">TikTok</span>
                  <span className="text-[11px] text-[#D7D2C8] truncate max-w-full">
                    {settings.tiktokHandle}
                  </span>
                </a>

                <a
                  href={sanitizeExternalUrl(settings.instagramUrl, 'https://www.instagram.com')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-2xl bg-gradient-to-br from-[#AC001E] via-[#D90429] to-[#8A6100] hover:opacity-95 text-white p-4 flex flex-col items-center justify-center text-center gap-1.5 transition-opacity shadow-xs"
                >
                  <Instagram className="w-5 h-5" />
                  <span className="text-xs font-extrabold">Instagram</span>
                  <span className="text-[11px] text-white/90 truncate max-w-full">
                    {settings.instagramHandle}
                  </span>
                </a>

                <button
                  type="button"
                  onClick={() => setIsCartOpen(true)}
                  className="rounded-2xl bg-[#ECE8E0] hover:bg-[#E2DDD3] text-[#1C1C17] border border-[#DFDBD2] p-4 flex flex-col items-center justify-center text-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-5 h-5 text-[#D90429]" />
                  <span className="text-xs font-extrabold">WhatsApp</span>
                  <span className="text-[11px] text-[#5D3F3D]">Pesan Menu</span>
                </button>
              </div>
            </div>

            {/* Location, Hours, PIC Contacts */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-[#5D3F3D]">
              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#1C1C17]">
                  Lokasi &amp; Jam Operasional
                </h3>
                <p className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#D90429] shrink-0 mt-0.5" />
                  <span>{settings.address}</span>
                </p>
                <p className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#D90429] shrink-0 mt-0.5" />
                  <span>{settings.operatingHours}</span>
                </p>
                <a
                  href={sanitizeExternalUrl(settings.mapsUrl, 'https://maps.google.com')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#AC001E] hover:underline pt-1"
                >
                  <span>Buka di Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#1C1C17]">
                  Kontak Admin / PIC Order
                </h3>
                <p className="flex items-center gap-2 text-xs sm:text-sm">
                  <Phone className="w-4 h-4 text-[#D90429] shrink-0" />
                  <span>
                    <strong>{settings.picJeckName}</strong> (Khusus Makanan &amp; Minuman):{' '}
                    <span className="tabular-nums font-semibold">{settings.picJeckPhone}</span>
                  </span>
                </p>
                <p className="flex items-center gap-2 text-xs sm:text-sm">
                  <Phone className="w-4 h-4 text-[#D90429] shrink-0" />
                  <span>
                    <strong>{settings.picReniName}</strong> (Khusus Rental PS):{' '}
                    <span className="tabular-nums font-semibold">{settings.picReniPhone}</span>
                  </span>
                </p>
              </div>
            </div>

            {/* Copyright & Admin Shortcut */}
            <div className="pt-5 border-t border-[#E6E2DA] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5D3F3D]">
              <p>
                &copy; {settings.establishedYear}
                {new Date().getFullYear() > Number(settings.establishedYear)
                  ? `\u2013${new Date().getFullYear()}`
                  : ''}{' '}
                {settings.storeName} &amp; {settings.subBrand}. All rights reserved.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (isAdminAuthenticated) {
                    navigateTo('admin');
                  } else {
                    setIsLoginModalOpen(true);
                  }
                }}
                className="text-xs font-bold text-[#5D3F3D] hover:text-[#AC001E] transition-colors cursor-pointer"
              >
                {isAdminAuthenticated ? 'Buka Dashboard Admin' : 'Portal Admin'}
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar matching Stitch (64px height) */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="md:hidden fixed bottom-0 inset-x-0 h-16 bg-[#FDF9F1]/95 backdrop-blur-md border-t border-[#E6E2DA] z-30 grid grid-cols-5"
      >
        <a
          href="#beranda"
          className="flex flex-col items-center justify-center gap-0.5 text-[#D90429] text-[10px] font-bold"
        >
          <Home className="w-4 h-4" />
          <span>Beranda</span>
        </a>
        <a
          href="#minuman"
          className="flex flex-col items-center justify-center gap-0.5 text-[#5D3F3D] hover:text-[#D90429] text-[10px] font-semibold"
        >
          <Flame className="w-4 h-4" />
          <span>Minuman</span>
        </a>
        <a
          href="#makanan"
          className="flex flex-col items-center justify-center gap-0.5 text-[#5D3F3D] hover:text-[#D90429] text-[10px] font-semibold"
        >
          <Utensils className="w-4 h-4" />
          <span>Makanan</span>
        </a>
        <a
          href="#indomie"
          className="flex flex-col items-center justify-center gap-0.5 text-[#5D3F3D] hover:text-[#D90429] text-[10px] font-semibold"
        >
          <Soup className="w-4 h-4" />
          <span>Indomie</span>
        </a>
        <a
          href="#lounge"
          className="flex flex-col items-center justify-center gap-0.5 text-[#5D3F3D] hover:text-[#D90429] text-[10px] font-semibold"
        >
          <Gamepad2 className="w-4 h-4" />
          <span>PACE PS</span>
        </a>
      </nav>
    </>
  );
}
