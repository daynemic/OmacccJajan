import { useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Calendar,
  Check,
  Clock,
  Gamepad2,
  MessageSquare,
  Moon,
  Plus,
  Scale,
  Tv,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { RentalPackageId } from '../types/store';
import {
  buildWhatsAppMessage,
  calculateRentalCost,
  formatRupiah,
  normalizeWaNumber,
} from '../utils/calculations';
import { SafeImage } from './SafeImage';

const TIME_SLOTS = [
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
  '21:00',
  '22:00',
];

export function PacePsLoungeSection() {
  const {
    store,
    rentalBooking,
    saveRentalBooking,
    addToCart,
    setIsCartOpen,
  } = useStore();

  const { settings, rentalPackages, menuItems } = store;
  const isSlotsLive = settings.slotStatus === 'LIVE';

  const todayStr = new Date().toISOString().split('T')[0];

  const [selectedPkgId, setSelectedPkgId] = useState<RentalPackageId>(
    rentalBooking?.packageId ?? 'main-di-tempat'
  );
  const [date, setDate] = useState(rentalBooking?.date ?? todayStr);
  const [startTime, setStartTime] = useState(rentalBooking?.startTime ?? '19:00');
  const [durationHours, setDurationHours] = useState(
    rentalBooking?.durationHours ?? 2
  );
  const [notes, setNotes] = useState(rentalBooking?.notes ?? '');
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
  const [dateError, setDateError] = useState('');

  const selectedPackage =
    rentalPackages.find((p) => p.id === selectedPkgId) ?? rentalPackages[0];

  const isGadang = selectedPkgId === 'paket-gadang';
  const isDaily = selectedPkgId === 'paket-1-hari';
  const durationOptions =
    selectedPkgId === 'sewa-playbox' ? [3, 6, 9, 12] : [1, 2, 3, 4, 5, 6];

  const handleSelectPackage = (pkgId: RentalPackageId) => {
    setSelectedPkgId(pkgId);
    if (pkgId === 'sewa-playbox') {
      if (startTime === '00:00') setStartTime('19:00');
      if (durationHours % 3 !== 0 || durationHours > 12) setDurationHours(3);
    } else if (pkgId === 'paket-gadang') {
      setStartTime('00:00');
      setDurationHours(6);
    } else if (pkgId === 'paket-1-hari') {
      if (startTime === '00:00') setStartTime('19:00');
      setDurationHours(24);
    } else if (pkgId === 'main-di-tempat') {
      if (startTime === '00:00') setStartTime('19:00');
      if (durationHours < 1 || durationHours > 6) setDurationHours(2);
    }
  };

  // Pick 4 popular available add-on items for gamers
  const addOnCandidates = menuItems
    .filter((m) => m.stock === 'Tersedia')
    .slice(0, 4);

  const toggleAddOn = (id: string) => {
    setSelectedAddOnIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const effectiveDurationHours = isGadang ? 6 : isDaily ? 24 : durationHours;
  const rentalEstimate = calculateRentalCost(selectedPackage, effectiveDurationHours);
  const addOnEstimate = selectedAddOnIds.reduce((sum, id) => {
    const found = menuItems.find((m) => m.id === id);
    return sum + (found ? found.price : 0);
  }, 0);

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) {
      setDateError('Pilih tanggal booking terlebih dahulu.');
      return;
    }
    setDateError('');

    saveRentalBooking({
      packageId: selectedPkgId,
      date,
      startTime: isGadang ? '00:00' : startTime,
      durationHours: effectiveDurationHours,
      notes: notes.trim() || undefined,
    });

    selectedAddOnIds.forEach((id) => {
      const item = menuItems.find((m) => m.id === id);
      if (item && item.stock === 'Tersedia') {
        addToCart(item, 1);
      }
    });

    setSelectedAddOnIds([]);
    setIsCartOpen(true);
  };

  const buildDirectReniWaUrl = () => {
    const draft = {
      packageId: selectedPkgId,
      date: date || todayStr,
      startTime: isGadang ? '00:00' : startTime,
      durationHours: effectiveDurationHours,
      notes: notes.trim() || undefined,
    };
    const msg = buildWhatsAppMessage({
      cartItems: [],
      rentalBooking: draft,
      packages: rentalPackages,
      picName: settings.picReniName,
      storeAddress: settings.address,
      scope: 'rental',
    });
    return `https://wa.me/${normalizeWaNumber(settings.picReniPhone)}?text=${encodeURIComponent(msg)}`;
  };

  const getPackageIcon = (pkgId: RentalPackageId) => {
    if (pkgId === 'main-di-tempat') return Tv;
    if (pkgId === 'sewa-playbox') return Briefcase;
    if (pkgId === 'paket-1-hari') return Calendar;
    return Moon;
  };

  return (
    <section id="lounge" className="bg-[#FDF9F1] py-6 sm:py-10 scroll-mt-28 md:scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#22201C] text-white p-5 sm:p-8 lg:p-10 border border-[#3A3832] shadow-md">
          {/* Top Lounge Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#D90429] text-white text-xs font-extrabold tracking-wide">
              <Gamepad2 className="w-4 h-4 shrink-0" />
              <span>{settings.subBrand}</span>
            </span>

            <span
              data-testid="ps-slot-status"
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold ${
                isSlotsLive
                  ? 'bg-[#31302B] text-[#FFDEA9] border border-[#FFDEA9]/25'
                  : 'bg-[#D90429]/25 text-red-200 border border-[#D90429]/50'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isSlotsLive ? 'bg-emerald-400' : 'bg-[#D90429]'
                }`}
              />
              <span>{isSlotsLive ? 'Booth Open · LIVE SLOTS' : 'SLOT PENUH'}</span>
            </span>
          </div>

          {/* Lounge Title & Preview Card */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 mb-7">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white [text-wrap:balance]">
                Rental PlayStation &amp; Mabar Lounge
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#D7D2C8] leading-relaxed">
                Sensasi main seru stik responsif, TV HD jernih, dan ruangan adem ber-AC.
                Atau bawa pulang Playbox portable langsung ke tempat tongkronganmu.
              </p>
            </div>

            <div className="flex items-center gap-3.5 bg-[#31302B] border border-white/10 rounded-2xl p-3 shrink-0">
              <SafeImage
                src="/assets/aistudio/ps-pace_6f1728e2.jpg"
                alt="PACE PS BOX Lounge"
                className="w-16 h-16 rounded-xl object-cover shrink-0"
              />
              <div>
                <p className="text-sm font-extrabold text-white">Konfirmasi Slot &amp; Booking</p>
                <p className="text-xs text-[#D7D2C8]">Lapak {settings.storeName}</p>
                <p className="text-[11px] text-[#FFDEA9] mt-0.5">{settings.operatingHours}</p>
              </div>
            </div>
          </div>

          {/* Main Grid: 3 Rental Packages + Schedule Configurator */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Left: Package Cards + Rules + Direct WhatsApp PIC */}
            <div className="lg:col-span-6 space-y-4">
              <p className="text-[11px] font-extrabold tracking-wider text-[#D7D2C8] uppercase">
                Pilihan Layanan Rental:
              </p>

              <div className="space-y-3">
                {rentalPackages.map((pkg) => {
                  const isSelected = selectedPkgId === pkg.id;
                  const Icon = getPackageIcon(pkg.id);

                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => handleSelectPackage(pkg.id)}
                      aria-pressed={isSelected}
                      data-testid={`rental-pkg-${pkg.id}`}
                      className={`w-full text-left rounded-2xl p-4 sm:p-5 cursor-pointer border ${
                        isSelected
                          ? 'bg-[#31302B] border-[#D90429] ring-1 ring-[#D90429]'
                          : 'bg-[#2B2925] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div
                            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-[#D90429] text-white'
                                : 'bg-[#3A3832] text-[#FFDEA9]'
                            }`}
                          >
                            <Icon className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base sm:text-lg font-extrabold text-white">
                                {pkg.name}
                              </h3>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                                  pkg.id === 'main-di-tempat'
                                    ? 'bg-[#D90429] text-white'
                                    : pkg.id === 'paket-gadang'
                                    ? 'bg-[#FFDEA9] text-[#271900]'
                                    : pkg.id === 'paket-1-hari'
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                                    : 'bg-white/15 text-white'
                                }`}
                              >
                                {pkg.badge}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#D7D2C8]">{pkg.description}</p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-lg sm:text-xl font-extrabold text-white tabular-nums block">
                            {formatRupiah(pkg.price)}
                          </span>
                          <span className="text-[11px] text-[#D7D2C8] block">
                            {pkg.unitLabel}
                          </span>
                        </div>
                      </div>

                      {isSelected && (
                        <ul className="mt-3.5 pt-3.5 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {pkg.facilities.map((fac) => (
                            <li
                              key={fac}
                              className="flex items-center gap-1.5 text-xs text-[#E8E4DC]"
                            >
                              <Check className="w-3.5 h-3.5 text-[#FFDEA9] shrink-0" />
                              <span>{fac}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Inset Rules Box matching Stitch */}
              <div className="rounded-2xl bg-[#3A3832] border border-white/10 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-[11px] font-extrabold tracking-wider text-[#E8E4DC] uppercase">
                  <Scale className="w-3.5 h-3.5 text-[#FFDEA9]" />
                  <span>Syarat &amp; Ketentuan Penting:</span>
                </div>
                <ul className="space-y-2 text-xs text-[#E8E4DC] leading-relaxed">
                  <li className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[#D90429] shrink-0 mt-0.5" />
                    <span>
                      <strong>Dilarang keras</strong> menyambungkan console PS ke jaringan
                      internet/WiFi.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Briefcase className="w-4 h-4 text-[#D90429] shrink-0 mt-0.5" />
                    <span>
                      Penyewaan bawa pulang (Playbox):{' '}
                      <strong>Wajib menitipkan KTP asli</strong> pemesan.
                    </span>
                  </li>
                </ul>
              </div>

              {/* Direct PIC WhatsApp Booking Button (Khusus PIC Reni untuk PS) */}
              <div className="space-y-2 pt-1">
                <p className="text-xs font-extrabold text-white">
                  Booking Slot &amp; Sewa PS Khusus via WhatsApp {settings.picReniName}:
                </p>
                <a
                  href={buildDirectReniWaUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="ps-pic-reni-wa"
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[#3A3832] hover:bg-[#49463E] border border-[#FFDEA9]/25 p-3.5 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#D90429] text-white flex items-center justify-center shrink-0">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 leading-tight">
                      <span className="block text-[10px] font-bold text-[#FFDEA9] uppercase tracking-wider">
                        Khusus Rental PS &amp; Playbox
                      </span>
                      <span className="flex flex-wrap items-center gap-x-1.5 text-sm font-extrabold text-white">
                        <span>{settings.picReniName}</span>
                        <span aria-hidden="true">&bull;</span>
                        <span className="tabular-nums">{settings.picReniPhone}</span>
                      </span>
                    </div>
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-[#D90429] text-white text-xs font-bold shrink-0">
                    Chat WA
                  </span>
                </a>
                <p className="text-[11px] text-[#D7D2C8]">
                  Pesanan makanan &amp; minuman ditangani khusus oleh{' '}
                  <strong className="text-white">{settings.picJeckName}</strong> (
                  <span className="tabular-nums">{settings.picJeckPhone}</span>) melalui
                  keranjang belanja.
                </p>
              </div>
            </div>

            {/* Right: Interactive Booking Configurator & Add-ons */}
            <form
              onSubmit={handleConfirmBooking}
              className="lg:col-span-6 rounded-2xl bg-[#31302B] border border-white/10 p-5 sm:p-6 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <h3 className="text-lg font-extrabold text-white">
                    Atur Jadwal &amp; Camilan Mabar
                  </h3>
                  <p className="text-xs text-[#D7D2C8]">
                    Paket dipilih:{' '}
                    <strong className="text-[#FFDEA9]">{selectedPackage.name}</strong>
                  </p>
                </div>
                <Gamepad2 className="w-6 h-6 text-[#D90429]" />
              </div>

              {!isSlotsLive && (
                <div className="rounded-xl bg-[#D90429]/20 border border-[#D90429]/40 p-3.5 text-xs text-red-100">
                  Saat ini seluruh booth PS sedang terisi penuh (<strong>SLOT PENUH</strong>).
                  Kamu tetap dapat memilih jadwal atau langsung hubungi PIC lewat WhatsApp.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="rental-date"
                    className="block text-xs font-semibold text-[#E8E4DC] mb-1.5"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#FFDEA9]" />
                      Tanggal Main / Sewa
                    </span>
                  </label>
                  <input
                    id="rental-date"
                    type="date"
                    value={date}
                    min={todayStr}
                    onChange={(e) => {
                      setDate(e.target.value);
                      setDateError('');
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#22201C] border border-white/15 text-sm text-white focus:outline-none focus:border-[#D90429]"
                  />
                  {dateError && <p className="mt-1 text-xs text-red-300">{dateError}</p>}
                </div>

                <div>
                  <label
                    htmlFor="rental-time"
                    className="block text-xs font-semibold text-[#E8E4DC] mb-1.5"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#FFDEA9]" />
                      Jam Mulai
                    </span>
                  </label>
                  {isGadang ? (
                    <div className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#22201C] border border-white/15 text-sm text-[#FFDEA9] font-bold flex items-center">
                      00:00 WIB (Sesi Malam)
                    </div>
                  ) : (
                    <select
                      id="rental-time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#22201C] border border-white/15 text-sm text-white focus:outline-none focus:border-[#D90429]"
                    >
                      {TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot} WIB
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Duration Selector */}
              <div>
                <span className="block text-xs font-semibold text-[#E8E4DC] mb-2">
                  Durasi Sewa (
                  {isGadang
                    ? 'paket semalam suntuk'
                    : isDaily
                    ? 'paket 1 hari penuh'
                    : selectedPkgId === 'sewa-playbox'
                    ? 'kelipatan 3 jam'
                    : 'per jam'}
                  )
                </span>
                {isGadang ? (
                  <div className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D90429] text-white text-xs font-extrabold inline-flex items-center">
                    Full 6 Jam (00.00 s/d 06.00 WIB)
                  </div>
                ) : isDaily ? (
                  <div
                    data-testid="daily-duration-badge"
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D90429] text-white text-xs font-extrabold inline-flex items-center"
                  >
                    Full 1 Hari (24 Jam Nonstop)
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {durationOptions.map((hrs) => {
                      const active = durationHours === hrs;
                      return (
                        <button
                          key={hrs}
                          type="button"
                          onClick={() => setDurationHours(hrs)}
                          className={`min-h-[44px] rounded-xl text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                            active
                              ? 'bg-[#D90429] text-white'
                              : 'bg-[#22201C] text-[#E8E4DC] border border-white/10 hover:border-white/30'
                          }`}
                        >
                          {hrs} Jam
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Add-on Camilan & Minuman */}
              {addOnCandidates.length > 0 && (
                <div>
                  <span className="block text-xs font-semibold text-[#E8E4DC] mb-2">
                    Add-on Camilan &amp; Minuman O&apos;Mac (Opsional)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {addOnCandidates.map((item) => {
                      const checked = selectedAddOnIds.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleAddOn(item.id)}
                          aria-pressed={checked}
                          aria-label={`Pilih add-on ${item.name} (${formatRupiah(item.price)})`}
                          className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            checked
                              ? 'bg-[#D90429]/20 border-[#D90429] text-white'
                              : 'bg-[#22201C] border-white/10 text-[#E8E4DC] hover:border-white/25'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{item.name}</p>
                            <p className="text-[11px] text-[#FFDEA9] tabular-nums">
                              {formatRupiah(item.price)}
                            </p>
                          </div>
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-[#D90429] text-white'
                                : 'bg-white/10 text-[#E8E4DC]'
                            }`}
                          >
                            {checked ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Plus className="w-3.5 h-3.5" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Notes */}
              <div>
                <label
                  htmlFor="rental-notes"
                  className="block text-xs font-semibold text-[#E8E4DC] mb-1.5"
                >
                  Catatan Tambahan (Game / Stik)
                </label>
                <input
                  id="rental-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Siapkan FC25 / eFootball & 2 stik"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#22201C] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D90429]"
                />
              </div>

              {/* Summary & Submit */}
              <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs text-[#D7D2C8] block">
                    Estimasi Biaya Booking
                  </span>
                  <span className="text-xl font-extrabold text-white tabular-nums">
                    {formatRupiah(rentalEstimate + addOnEstimate)}
                  </span>
                </div>

                <button
                  type="submit"
                  data-testid="confirm-rental-button"
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-2xl bg-[#D90429] text-white font-bold text-sm hover:bg-[#AC001E] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Gamepad2 className="w-4 h-4 shrink-0" />
                  <span>Konfirmasi &amp; Checkout</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
