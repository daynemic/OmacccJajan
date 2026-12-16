import { useState } from 'react';
import { Edit3, Plus, Tag, Trash2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { PromoDiscountType, PromoRecord } from '../../types/store';
import { formatRupiah } from '../../utils/calculations';

export function PromosView({
  onToast,
  onError,
}: {
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { workspace, addPromo, updatePromo, deletePromo } = useStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<PromoRecord | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<PromoDiscountType>('Persentase');
  const [discountValue, setDiscountValue] = useState('10');
  const [minPurchase, setMinPurchase] = useState('25000');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [isActive, setIsActive] = useState(true);
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCode('');
    setDiscountType('Persentase');
    setDiscountValue('10');
    setMinPurchase('25000');
    setStartDate(new Date().toISOString().slice(0, 10));
    setEndDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
    setIsActive(true);
    setDescription('');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEdit = (p: PromoRecord) => {
    setEditing(p);
    setName(p.name);
    setCode(p.code);
    setDiscountType(p.discountType);
    setDiscountValue(String(p.discountValue));
    setMinPurchase(String(p.minPurchase));
    setStartDate(p.startDate);
    setEndDate(p.endDate);
    setIsActive(p.isActive);
    setDescription(p.description ?? '');
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(discountValue);
    const min = Number(minPurchase);
    if (!name.trim() || code.trim().length < 3) {
      setFormError('Nama promo dan kode voucher (min. 3 karakter) wajib diisi.');
      return;
    }
    if (!Number.isFinite(val) || val <= 0) {
      setFormError('Nilai diskon harus lebih dari 0.');
      return;
    }
    if (discountType === 'Persentase' && val > 100) {
      setFormError('Diskon persentase maksimal 100%.');
      return;
    }

    const payload = {
      name: name.trim(),
      code: code.trim().toUpperCase(),
      discountType,
      discountValue: Math.round(val),
      minPurchase: Math.max(0, Math.round(min || 0)),
      startDate,
      endDate,
      isActive,
      description: description.trim() || undefined,
    };

    setSaving(true);
    const res = editing
      ? await updatePromo(editing.id, payload)
      : await addPromo(payload);
    setSaving(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Gagal menyimpan promo.');
      return;
    }

    setIsModalOpen(false);
    onToast(
      editing
        ? `Voucher "${payload.code}" diperbarui.`
        : `Promo & voucher "${payload.code}" berhasil dibuat.`
    );
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white border border-neutral-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#111116]">
            Promosi &amp; Kode Voucher Pelanggan
          </h2>
          <p className="text-xs text-neutral-500">
            Kode voucher aktif dapat langsung dipakai pelanggan di Keranjang Checkout maupun Admin.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          data-testid="add-promo-btn"
          className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-xs sm:text-sm font-bold cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Promo Baru</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {workspace.promos.map((p) => (
          <div
            key={p.id}
            className="rounded-2xl bg-white border border-neutral-200 p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#111116] text-white text-xs font-extrabold font-mono-num">
                  <Tag className="w-3.5 h-3.5 text-[#D90429]" />
                  <span>{p.code}</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await updatePromo(p.id, { isActive: !p.isActive });
                    if (!res.ok) {
                      onError(res.error ?? 'Gagal mengubah status promo.');
                      return;
                    }
                    onToast(
                      `Voucher ${p.code} ${!p.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
                    );
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold border cursor-pointer ${
                    p.isActive
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-neutral-100 text-neutral-500 border-neutral-200'
                  }`}
                >
                  {p.isActive ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>

              <div>
                <h3 className="text-base font-extrabold text-[#111116]">{p.name}</h3>
                <p className="text-lg font-extrabold text-[#D90429] font-mono-num mt-0.5">
                  {p.discountType === 'Persentase'
                    ? `Diskon ${p.discountValue}%`
                    : `Potongan ${formatRupiah(p.discountValue)}`}
                </p>
              </div>

              {p.description && <p className="text-xs text-neutral-600">{p.description}</p>}

              <div className="text-[11px] text-neutral-500 space-y-0.5 font-mono-num pt-1 border-t border-neutral-100">
                <p>Min. Belanja: {formatRupiah(p.minPurchase)}</p>
                <p>
                  Periode: {p.startDate} s.d. {p.endDate}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => openEdit(p)}
                className="px-3 h-8 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-bold text-neutral-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              {confirmDeleteId === p.id ? (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await deletePromo(p.id);
                    setConfirmDeleteId(null);
                    if (!res.ok) {
                      onError(res.error ?? 'Gagal menghapus promo.');
                      return;
                    }
                    onToast(`Voucher ${p.code} dihapus.`);
                  }}
                  className="px-3 h-8 rounded-lg bg-[#D90429] text-white text-xs font-bold cursor-pointer"
                >
                  Konfirmasi Hapus
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(p.id)}
                  aria-label={`Hapus promo ${p.code}`}
                  className="w-8 h-8 rounded-lg border border-neutral-200 bg-white hover:bg-red-50 hover:text-[#D90429] text-neutral-500 inline-flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Edit Promo' : 'Buat Promo Baru'}
        >
          <div
            onClick={() => setIsModalOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <form
            onSubmit={handleSubmit}
            className="relative z-10 w-full max-w-lg rounded-2xl bg-white border border-neutral-200 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <h3 className="text-lg font-extrabold text-[#111116]">
                {editing ? 'Edit Promo & Voucher' : 'Buat Promo & Voucher Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Tutup modal promo"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <p className="text-xs font-semibold text-[#D90429] bg-red-50 border border-red-200 rounded-xl p-3">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Nama Program Promo
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Promo Weekend Mabar"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Kode Voucher
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="MABAR20"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm uppercase font-bold font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Tipe Diskon
                </label>
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as PromoDiscountType)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-neutral-200 bg-white text-sm"
                >
                  <option value="Persentase">Persentase (%)</option>
                  <option value="Nominal">Nominal Potongan (Rp)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Nilai Diskon ({discountType === 'Persentase' ? '%' : 'Rp'})
                </label>
                <input
                  type="number"
                  min="1"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Minimal Pembelian (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={minPurchase}
                  onChange={(e) => setMinPurchase(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-xs font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Tanggal Berakhir
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-xs font-mono-num"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-neutral-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 accent-[#D90429]"
                  />
                  <span>Aktifkan Kode Voucher Sekarang</span>
                </label>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Keterangan Singkat
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: Berlaku untuk pemesanan makanan & minuman"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                data-testid="save-promo-btn"
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-xs font-bold cursor-pointer"
              >
                {saving ? 'Menyimpan...' : 'Simpan Promo'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
