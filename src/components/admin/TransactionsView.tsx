import { useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, Printer, Search, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type {
  PaymentMethod,
  PaymentStatus,
  TransactionRecord,
} from '../../types/store';
import { formatRupiah } from '../../utils/calculations';
import { SafeImage } from '../SafeImage';
import {
  ChannelBadge,
  formatDateTimeId,
  ImagePickerField,
  PaymentStatusBadge,
} from './AdminShared';

const PAYMENT_STATUSES: PaymentStatus[] = [
  'Belum dibayar',
  'Menunggu verifikasi',
  'Berhasil',
  'Gagal',
  'Refund',
];

const PAYMENT_METHODS: PaymentMethod[] = ['Tunai', 'QRIS', 'Transfer Bank', 'E-Wallet'];

export function TransactionsView({
  onToast,
  onError,
}: {
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { store, workspace, updateTransaction, uploadMenuImage } = useStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | PaymentStatus>('Semua');
  const [editingTrx, setEditingTrx] = useState<TransactionRecord | null>(null);
  const [payStatus, setPayStatus] = useState<PaymentStatus>('Berhasil');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Tunai');
  const [proofUrl, setProofUrl] = useState('');
  const [refNote, setRefNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [receiptTrx, setReceiptTrx] = useState<TransactionRecord | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.transactions.filter((t) => {
      if (statusFilter !== 'Semua' && t.paymentStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.orderId.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q)
      );
    });
  }, [workspace.transactions, search, statusFilter]);

  const totalPaid = workspace.transactions
    .filter((t) => t.paymentStatus === 'Berhasil')
    .reduce((s, t) => s + t.amount, 0);
  const awaitingVerificationCount = workspace.transactions.filter(
    (t) => t.paymentStatus === 'Menunggu verifikasi' || t.paymentStatus === 'Belum dibayar'
  ).length;

  const openVerify = (trx: TransactionRecord) => {
    setEditingTrx(trx);
    setPayStatus(trx.paymentStatus);
    setPayMethod(trx.paymentMethod);
    setProofUrl(trx.proofImageUrl ?? '');
    setRefNote(trx.referenceNote ?? '');
  };

  const handleSaveTrx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTrx) return;
    setSaving(true);
    const res = await updateTransaction(editingTrx.id, {
      paymentStatus: payStatus,
      paymentMethod: payMethod,
      proofImageUrl: proofUrl.trim() || undefined,
      referenceNote: refNote.trim() || undefined,
    });
    setSaving(false);

    if (!res.ok) {
      onError(res.error ?? 'Gagal memperbarui pembayaran.');
      return;
    }
    setEditingTrx(null);
    onToast(`Pembayaran ${editingTrx.id} diperbarui menjadi "${payStatus}".`);
  };

  const receiptOrder = receiptTrx
    ? workspace.orders.find((o) => o.id === receiptTrx.orderId)
    : undefined;

  return (
    <div className="space-y-5">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 no-print">
        <div className="rounded-2xl bg-white border border-neutral-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-neutral-500">Pembayaran Terverifikasi</p>
            <p className="text-xl font-extrabold text-[#111116] font-mono-num mt-1">
              {formatRupiah(totalPaid)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-amber-800">Menunggu Verifikasi / Bayar</p>
            <p className="text-xl font-extrabold text-amber-950 font-mono-num mt-1">
              {awaitingVerificationCount}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
            <CreditCard className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-neutral-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-neutral-500">Total Catatan Transaksi</p>
            <p className="text-xl font-extrabold text-[#111116] font-mono-num mt-1">
              {workspace.transactions.length}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-neutral-100 text-neutral-700 flex items-center justify-center">
            <Printer className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl bg-white border border-neutral-200 p-4 flex flex-col sm:flex-row gap-3 no-print">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari ID transaksi, ID pesanan, atau pelanggan..."
            aria-label="Cari transaksi"
            className="w-full min-h-[42px] pl-10 pr-3 py-2 rounded-xl border border-neutral-200 text-xs text-[#111116]"
          />
        </div>
        <select
          aria-label="Filter status pembayaran"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'Semua' | PaymentStatus)}
          className="min-h-[42px] px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-bold text-[#111116]"
        >
          <option value="Semua">Semua Status Pembayaran</option>
          {PAYMENT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden no-print">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                <th className="py-3 px-4">ID Transaksi</th>
                <th className="py-3 px-3">Pelanggan</th>
                <th className="py-3 px-3">Saluran</th>
                <th className="py-3 px-3">Metode</th>
                <th className="py-3 px-3 text-right">Nominal</th>
                <th className="py-3 px-3">Status Bayar</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    Tidak ada transaksi sesuai filter.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-neutral-50/70">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="font-extrabold text-[#111116] font-mono-num">{t.id}</p>
                      <p className="text-[11px] text-neutral-500 font-mono-num">
                        {t.orderId} &bull; {formatDateTimeId(t.createdAt)}
                      </p>
                    </td>
                    <td className="py-3 px-3 font-bold text-[#111116]">{t.customerName}</td>
                    <td className="py-3 px-3">
                      <ChannelBadge channel={t.channel} />
                    </td>
                    <td className="py-3 px-3 font-semibold text-neutral-700">
                      {t.paymentMethod}
                    </td>
                    <td className="py-3 px-3 text-right font-extrabold text-[#111116] font-mono-num">
                      {formatRupiah(t.amount)}
                    </td>
                    <td className="py-3 px-3">
                      <PaymentStatusBadge status={t.paymentStatus} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openVerify(t)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#111116] text-white text-[11px] font-bold hover:bg-neutral-800 cursor-pointer"
                        >
                          Verifikasi / Bayar
                        </button>
                        <button
                          type="button"
                          onClick={() => setReceiptTrx(t)}
                          aria-label={`Cetak bukti ${t.id}`}
                          className="px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Struk</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payment Verification Modal */}
      {editingTrx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-label={`Verifikasi Pembayaran ${editingTrx.id}`}
        >
          <div
            onClick={() => setEditingTrx(null)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <form
            onSubmit={handleSaveTrx}
            className="relative z-10 w-full max-w-lg rounded-2xl bg-white border border-neutral-200 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#111116] font-mono-num">
                  {editingTrx.id} ({editingTrx.orderId})
                </h3>
                <p className="text-xs text-neutral-500">
                  {editingTrx.customerName} &bull; {formatRupiah(editingTrx.amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingTrx(null)}
                aria-label="Tutup modal verifikasi"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Metode Pembayaran
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Status Pembayaran
                </label>
                <select
                  value={payStatus}
                  onChange={(e) => setPayStatus(e.target.value as PaymentStatus)}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold"
                >
                  {PAYMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <ImagePickerField
              label="Bukti Transfer / QRIS (Opsional)"
              value={proofUrl}
              onChange={setProofUrl}
              onUploadFile={uploadMenuImage}
              testIdPrefix="proof-image"
            />

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Catatan Referensi / Verifikasi
              </label>
              <input
                type="text"
                value={refNote}
                onChange={(e) => setRefNote(e.target.value)}
                placeholder="Contoh: Transfer BCA an/ Dimas terverifikasi"
                className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-neutral-200 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setEditingTrx(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-xs font-bold cursor-pointer"
              >
                {saving ? 'Menyimpan...' : 'Simpan Verifikasi'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptTrx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 print-only"
          role="dialog"
          aria-modal="true"
          aria-label="Bukti Transaksi"
        >
          <div
            onClick={() => setReceiptTrx(null)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs no-print"
          />
          <div className="relative z-10 w-full max-w-sm rounded-2xl bg-white border border-neutral-200 p-6 space-y-4 shadow-2xl">
            <div className="text-center border-b border-dashed border-neutral-300 pb-4">
              <h3 className="text-base font-extrabold text-[#111116]">
                {store.settings.storeName} &amp; {store.settings.subBrand}
              </h3>
              <p className="text-[11px] text-neutral-500 mt-0.5">{store.settings.address}</p>
              <p className="text-[11px] text-neutral-500 font-mono-num mt-1">
                {receiptTrx.id} &bull; {receiptTrx.orderId}
              </p>
            </div>

            <div className="text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-neutral-500">Pelanggan</span>
                <strong className="text-[#111116]">{receiptTrx.customerName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Waktu</span>
                <span className="font-mono-num">{formatDateTimeId(receiptTrx.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Saluran / Metode</span>
                <span>
                  {receiptTrx.channel} &bull; {receiptTrx.paymentMethod}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Status</span>
                <strong>{receiptTrx.paymentStatus}</strong>
              </div>
            </div>

            {receiptOrder && (
              <div className="border-t border-b border-dashed border-neutral-300 py-3 space-y-1.5 text-xs">
                {receiptOrder.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between gap-2">
                    <span>
                      {it.name} x{it.quantity}
                    </span>
                    <span className="font-mono-num">{formatRupiah(it.subtotal)}</span>
                  </div>
                ))}
                {receiptOrder.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Diskon ({receiptOrder.promoCode})</span>
                    <span className="font-mono-num">
                      -{formatRupiah(receiptOrder.discountAmount)}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-between items-center text-sm font-extrabold text-[#111116]">
              <span>TOTAL BAYAR</span>
              <span className="font-mono-num text-[#D90429]">
                {formatRupiah(receiptTrx.amount)}
              </span>
            </div>

            {receiptTrx.proofImageUrl && (
              <div className="no-print">
                <p className="text-[11px] font-bold text-neutral-500 mb-1">Bukti Pembayaran:</p>
                <SafeImage
                  src={receiptTrx.proofImageUrl}
                  alt="Bukti bayar"
                  className="w-full h-32 object-cover rounded-xl border border-neutral-200"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 no-print">
              <button
                type="button"
                onClick={() => setReceiptTrx(null)}
                className="min-h-[38px] px-4 py-1.5 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-600 cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-xl bg-[#D90429] text-white text-xs font-bold hover:bg-[#B80322] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak Bukti</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
