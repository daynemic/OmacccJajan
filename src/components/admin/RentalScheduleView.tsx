import { useState } from 'react';
import { Gamepad2, Plus, Save, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { BookingRecordStatus, RentalPackageId } from '../../types/store';
import { calculateRentalCost, formatRupiah } from '../../utils/calculations';

export function RentalScheduleView({
  onToast,
  onError,
}: {
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const {
    store,
    setSlotStatus,
    updateRentalPackagePrice,
    addBookingRecord,
    updateBookingStatus,
    deleteBookingRecord,
  } = useStore();

  const mainPkg = store.rentalPackages.find((p) => p.id === 'main-di-tempat')!;
  const playboxPkg = store.rentalPackages.find((p) => p.id === 'sewa-playbox')!;
  const gadangPkg = store.rentalPackages.find((p) => p.id === 'paket-gadang');
  const dailyPkg = store.rentalPackages.find((p) => p.id === 'paket-1-hari');

  const [mainPrice, setMainPrice] = useState(String(mainPkg.price));
  const [playboxPrice, setPlayboxPrice] = useState(String(playboxPkg.price));
  const [gadangPrice, setGadangPrice] = useState(String(gadangPkg?.price ?? 50000));
  const [dailyPrice, setDailyPrice] = useState(String(dailyPkg?.price ?? 200000));

  const [bkName, setBkName] = useState('');
  const [bkPkgId, setBkPkgId] = useState<RentalPackageId>('main-di-tempat');
  const [bkDate, setBkDate] = useState(new Date().toISOString().slice(0, 10));
  const [bkTime, setBkTime] = useState('19:00');
  const [bkDuration, setBkDuration] = useState('2');
  const [bkError, setBkError] = useState('');

  const isSlotsLive = store.settings.slotStatus === 'LIVE';

  const handleSavePrices = async (e: React.FormEvent) => {
    e.preventDefault();
    const list: Array<{ id: RentalPackageId; val: number }> = [
      { id: 'main-di-tempat', val: Number(mainPrice) },
      { id: 'sewa-playbox', val: Number(playboxPrice) },
      { id: 'paket-gadang', val: Number(gadangPrice) },
      { id: 'paket-1-hari', val: Number(dailyPrice) },
    ];
    for (const item of list) {
      if (Number.isFinite(item.val) && item.val >= 0) {
        const res = await updateRentalPackagePrice(item.id, Math.round(item.val));
        if (!res.ok) {
          onError(res.error ?? 'Gagal menyimpan tarif rental.');
          return;
        }
      }
    }
    onToast('Tarif paket rental PACE PS BOX diperbarui.');
  };

  const handleAddBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bkName.trim()) {
      setBkError('Nama penyewa wajib diisi.');
      return;
    }
    const hrs = Math.max(1, Number(bkDuration) || 1);
    const pkg = store.rentalPackages.find((p) => p.id === bkPkgId)!;
    const estimate = calculateRentalCost(pkg, hrs);

    const res = await addBookingRecord({
      customerName: bkName.trim(),
      packageId: bkPkgId,
      packageName: pkg.name,
      date: bkDate,
      startTime: bkTime,
      durationHours: hrs,
      totalEstimate: estimate,
      status: 'Menunggu',
    });
    if (!res.ok) {
      setBkError(res.error ?? 'Gagal mencatat booking.');
      return;
    }
    setBkName('');
    setBkError('');
    onToast('Jadwal booking PS baru dicatat.');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 space-y-5">
        <div className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-3">
          <h2 className="text-base font-extrabold text-[#111116]">
            Status Slot PACE PS BOX (Live Storefront)
          </h2>
          <p className="text-xs text-neutral-500">
            Status tampil real-time di bagian Rental PS halaman utama pelanggan (PIC Reni).
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={async () => {
                const res = await setSlotStatus('LIVE');
                if (res.ok) onToast('Slot PS diubah ke LIVE SLOTS.');
                else onError(res.error ?? 'Gagal mengubah status.');
              }}
              data-testid="set-slot-live"
              className={`min-h-[44px] rounded-xl text-xs font-extrabold border cursor-pointer ${
                isSlotsLive
                  ? 'bg-emerald-700 border-emerald-700 text-white'
                  : 'bg-neutral-50 border-neutral-200 text-neutral-600'
              }`}
            >
              LIVE SLOTS
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await setSlotStatus('FULL');
                if (res.ok) onToast('Slot PS diubah ke SLOT PENUH.');
                else onError(res.error ?? 'Gagal mengubah status.');
              }}
              data-testid="set-slot-full"
              className={`min-h-[44px] rounded-xl text-xs font-extrabold border cursor-pointer ${
                !isSlotsLive
                  ? 'bg-[#D90429] border-[#D90429] text-white'
                  : 'bg-neutral-50 border-neutral-200 text-neutral-600'
              }`}
            >
              SLOT PENUH
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSavePrices}
          className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-3.5"
        >
          <h3 className="text-base font-extrabold text-[#111116]">Tarif Paket Sewa PS</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Main di Tempat (/jam)
              </label>
              <input
                type="number"
                min="0"
                step="1000"
                value={mainPrice}
                onChange={(e) => setMainPrice(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200 text-xs font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Sewa Playbox (/3 jam)
              </label>
              <input
                type="number"
                min="0"
                step="1000"
                value={playboxPrice}
                onChange={(e) => setPlayboxPrice(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200 text-xs font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Paket Gadang (6 jam)
              </label>
              <input
                type="number"
                min="0"
                step="1000"
                value={gadangPrice}
                onChange={(e) => setGadangPrice(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200 text-xs font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Paket 1 Hari (24 jam)
              </label>
              <input
                type="number"
                min="0"
                step="5000"
                value={dailyPrice}
                onChange={(e) => setDailyPrice(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200 text-xs font-mono-num"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 w-full min-h-[42px] rounded-xl bg-[#111116] hover:bg-neutral-800 text-white text-xs font-bold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Tarif Rental</span>
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-5">
        <form
          onSubmit={handleAddBooking}
          className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2">
            <Gamepad2 className="w-4 h-4 text-[#D90429]" />
            <h3 className="text-base font-extrabold text-[#111116]">
              Catat Jadwal Booking PS
            </h3>
          </div>
          {bkError && (
            <p className="text-xs font-semibold text-[#D90429] bg-red-50 border border-red-200 rounded-xl p-2.5">
              {bkError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={bkName}
              onChange={(e) => setBkName(e.target.value)}
              placeholder="Nama penyewa..."
              className="min-h-[40px] px-3 rounded-xl border border-neutral-200 text-xs"
            />
            <select
              value={bkPkgId}
              onChange={(e) => setBkPkgId(e.target.value as RentalPackageId)}
              className="min-h-[40px] px-3 rounded-xl border border-neutral-200 bg-white text-xs font-bold"
            >
              {store.rentalPackages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatRupiah(p.price)})
                </option>
              ))}
            </select>
            <input
              type="date"
              value={bkDate}
              onChange={(e) => setBkDate(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl border border-neutral-200 text-xs font-mono-num"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={bkTime}
                onChange={(e) => setBkTime(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl border border-neutral-200 text-xs font-mono-num"
              />
              <input
                type="number"
                min="1"
                max="24"
                value={bkDuration}
                onChange={(e) => setBkDuration(e.target.value)}
                placeholder="Jam"
                className="min-h-[40px] px-3 rounded-xl border border-neutral-200 text-xs font-mono-num"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Jadwal Booking</span>
          </button>
        </form>

        <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-200">
            <h3 className="text-sm font-extrabold text-[#111116]">
              Daftar Booking Rental ({store.bookingRecords.length})
            </h3>
          </div>
          <div className="divide-y divide-neutral-100">
            {store.bookingRecords.length === 0 ? (
              <p className="py-8 text-center text-xs text-neutral-500">
                Belum ada jadwal booking PS tercatat.
              </p>
            ) : (
              store.bookingRecords.map((b) => (
                <div
                  key={b.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-extrabold text-[#111116]">
                      {b.customerName} &bull;{' '}
                      <span className="text-[#D90429]">{b.packageName}</span>
                    </p>
                    <p className="text-neutral-500 font-mono-num">
                      {b.date} &bull; {b.startTime} WIB ({b.durationHours} jam) &bull;{' '}
                      <strong className="text-[#111116]">{formatRupiah(b.totalEstimate)}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Status booking ${b.customerName}`}
                      value={b.status}
                      onChange={async (e) => {
                        const res = await updateBookingStatus(
                          b.id,
                          e.target.value as BookingRecordStatus
                        );
                        if (res.ok) onToast('Status booking diperbarui.');
                        else onError(res.error ?? 'Gagal mengubah status.');
                      }}
                      className="min-h-[34px] px-2.5 rounded-lg border border-neutral-200 bg-white text-xs font-bold"
                    >
                      <option value="Menunggu">Menunggu</option>
                      <option value="Sedang Main">Sedang Main</option>
                      <option value="Selesai">Selesai</option>
                      <option value="Dibatalkan">Dibatalkan</option>
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await deleteBookingRecord(b.id);
                        if (res.ok) onToast('Booking dihapus.');
                        else onError(res.error ?? 'Gagal menghapus booking.');
                      }}
                      aria-label={`Hapus booking ${b.customerName}`}
                      className="w-8 h-8 rounded-lg border border-neutral-200 hover:bg-red-50 hover:text-[#D90429] text-neutral-500 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
