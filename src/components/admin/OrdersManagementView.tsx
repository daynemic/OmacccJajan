import { useMemo, useState } from 'react';
import { Eye, Info, Plus, Search, Trash2, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type {
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  SalesChannel,
} from '../../types/store';
import { calculatePromoDiscount, formatRupiah, getEffectiveMenuPrice } from '../../utils/calculations';
import { toLocalDateKey } from '../../utils/adminAnalytics';
import {
  ChannelBadge,
  formatDateTimeId,
  OrderStatusBadge,
  PaymentStatusBadge,
} from './AdminShared';

const ORDER_STATUSES: OrderStatus[] = [
  'Menunggu konfirmasi',
  'Dikonfirmasi',
  'Sedang diproses',
  'Siap diambil',
  'Selesai',
  'Dibatalkan',
];

const CHANNELS: SalesChannel[] = [
  'Website',
  'WhatsApp',
  'Pembelian langsung',
  'Maxim',
];

const PAYMENT_METHODS: PaymentMethod[] = ['Tunai', 'QRIS', 'Transfer Bank', 'E-Wallet'];

export function OrdersManagementView({
  onToast,
  onError,
}: {
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { store, workspace, createAdminOrder, updateOrderStatus } = useStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | OrderStatus>('Semua');
  const [channelFilter, setChannelFilter] = useState<'Semua' | SalesChannel>('Semua');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  // Manual Order Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [channel, setChannel] = useState<SalesChannel>('WhatsApp');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('Berhasil');
  const [orderStatus, setOrderStatus] = useState<OrderStatus>('Dikonfirmasi');
  const [promoCode, setPromoCode] = useState('');
  const [notes, setNotes] = useState('');
  const [draftLines, setDraftLines] = useState<
    Array<{ menuItemId: string; quantity: number }>
  >([{ menuItemId: store.menuItems[0]?.id ?? '', quantity: 1 }]);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return workspace.orders.filter((o) => {
      if (statusFilter !== 'Semua' && o.status !== statusFilter) return false;
      if (channelFilter !== 'Semua' && o.channel !== channelFilter) return false;
      if (dateFilter && toLocalDateKey(o.createdAt) !== dateFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.customerPhone ?? '').toLowerCase().includes(q) ||
        o.items.some((it) => it.name.toLowerCase().includes(q))
      );
    });
  }, [workspace.orders, search, statusFilter, channelFilter, dateFilter]);

  const draftPreview = useMemo(() => {
    let subtotal = 0;
    for (const line of draftLines) {
      const m = store.menuItems.find((item) => item.id === line.menuItemId);
      if (m) subtotal += getEffectiveMenuPrice(m) * Math.max(1, line.quantity);
    }
    const promo = promoCode.trim()
      ? workspace.promos.find((p) => p.code.toUpperCase() === promoCode.trim().toUpperCase())
      : undefined;
    const disc = promo ? calculatePromoDiscount(subtotal, promo) : { valid: false, discountAmount: 0 };
    return {
      subtotal,
      discountAmount: disc.valid ? disc.discountAmount : 0,
      total: Math.max(0, subtotal - (disc.valid ? disc.discountAmount : 0)),
      promoValid: disc.valid,
    };
  }, [draftLines, store.menuItems, promoCode, workspace.promos]);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    const res = await updateOrderStatus(orderId, nextStatus);
    if (!res.ok) {
      onError(res.error ?? 'Gagal mengubah status pesanan.');
      return;
    }
    if (selectedOrder?.id === orderId) {
      setSelectedOrder((prev) => (prev ? { ...prev, status: nextStatus } : null));
    }
    onToast(`Pesanan ${orderId} diubah menjadi "${nextStatus}".`);
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim()) {
      setFormError('Nama pelanggan wajib diisi.');
      return;
    }
    const validLines = draftLines.filter((l) => l.menuItemId && l.quantity > 0);
    if (validLines.length === 0) {
      setFormError('Pilih minimal 1 menu yang dipesan.');
      return;
    }

    setSubmitting(true);
    const res = await createAdminOrder({
      customerName: custName.trim(),
      customerPhone: custPhone.trim() || undefined,
      channel,
      items: validLines.map((l) => ({
        menuItemId: l.menuItemId,
        quantity: Math.max(1, Math.round(l.quantity)),
      })),
      promoCode: promoCode.trim() || undefined,
      paymentMethod,
      paymentStatus,
      status: orderStatus,
      notes: notes.trim() || undefined,
    });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Gagal mencatat pesanan.');
      return;
    }

    setIsAddOpen(false);
    setCustName('');
    setCustPhone('');
    setPromoCode('');
    setNotes('');
    onToast(`Pesanan saluran ${channel} berhasil dicatat & disinkronkan.`);
  };

  return (
    <div className="space-y-5">
      {/* Honest External Channel Notice */}
      <div className="rounded-2xl bg-neutral-900 text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <p className="text-xs text-neutral-300 leading-relaxed">
            Pesanan dari keranjang website tersimpan otomatis ke daftar ini. Untuk transaksi melalui{' '}
            <strong className="text-white">WhatsApp</strong>,{' '}
            <strong className="text-white">Maxim</strong>, dan{' '}
            <strong className="text-white">Pembelian langsung</strong>, gunakan pencatatan manual agar omzet, stok, dan laporan tetap akurat.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError('');
            setIsAddOpen(true);
          }}
          data-testid="add-manual-order-btn"
          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Catat Pesanan Manual</span>
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-neutral-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari ID pesanan / nama / menu..."
            aria-label="Cari pesanan"
            className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border border-neutral-200 text-xs text-[#111116]"
          />
        </div>

        <select
          aria-label="Filter status pesanan"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'Semua' | OrderStatus)}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold text-[#111116]"
        >
          <option value="Semua">Semua Status Pesanan</option>
          {ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter saluran pesanan"
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value as 'Semua' | SalesChannel)}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold text-[#111116]"
        >
          <option value="Semua">Semua Saluran Penjualan</option>
          {CHANNELS.map((ch) => (
            <option key={ch} value={ch}>
              {ch}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="Filter tanggal pesanan"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold text-[#111116]"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="px-2.5 h-[40px] rounded-xl bg-neutral-100 text-xs font-bold text-neutral-600 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Orders Table */}
      <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                <th className="py-3 px-4">ID &amp; Waktu</th>
                <th className="py-3 px-3">Pelanggan</th>
                <th className="py-3 px-3">Produk</th>
                <th className="py-3 px-3">Saluran</th>
                <th className="py-3 px-3 text-right">Total</th>
                <th className="py-3 px-3">Status Pesanan</th>
                <th className="py-3 px-4 text-right">Kelola</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 text-xs">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-neutral-500">
                    Tidak ada pesanan sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((o) => {
                  const totalQty = o.items.reduce((s, it) => s + it.quantity, 0);
                  return (
                    <tr key={o.id} data-testid={`order-row-${o.id}`} className="hover:bg-neutral-50/70">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-extrabold text-[#111116] font-mono-num">{o.id}</p>
                        <p className="text-[11px] text-neutral-500 font-mono-num">
                          {formatDateTimeId(o.createdAt)}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-bold text-[#111116]">{o.customerName}</p>
                        <p className="text-[11px] text-neutral-500 font-mono-num">
                          {o.customerPhone || '-'}
                        </p>
                      </td>
                      <td className="py-3 px-3 max-w-[220px]">
                        <p className="font-semibold text-neutral-800 truncate">
                          {o.items.map((it) => `${it.name} (${it.quantity})`).join(', ')}
                        </p>
                        <p className="text-[11px] text-neutral-500 font-mono-num">
                          {totalQty} item
                        </p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <ChannelBadge channel={o.channel} />
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <p className="font-extrabold text-[#111116] font-mono-num">
                          {formatRupiah(o.totalAmount)}
                        </p>
                        <p className="text-[11px] text-neutral-500">{o.paymentMethod}</p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="space-y-1">
                          <OrderStatusBadge status={o.status} />
                          <div>
                            <PaymentStatusBadge status={o.paymentStatus} />
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <select
                            aria-label={`Ubah status ${o.id}`}
                            value={o.status}
                            onChange={(e) =>
                              handleStatusChange(o.id, e.target.value as OrderStatus)
                            }
                            className="min-h-[34px] px-2 py-1 rounded-lg border border-neutral-200 bg-white text-[11px] font-bold text-[#111116]"
                          >
                            {ORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(o)}
                            aria-label={`Detail pesanan ${o.id}`}
                            className="w-8 h-8 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail Pesanan ${selectedOrder.id}`}
        >
          <div
            onClick={() => setSelectedOrder(null)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white border border-neutral-200 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#111116] font-mono-num">
                  {selectedOrder.id}
                </h3>
                <p className="text-xs text-neutral-500">
                  {formatDateTimeId(selectedOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Tutup detail pesanan"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-neutral-50 border border-neutral-200 rounded-xl p-3.5">
              <div>
                <span className="text-neutral-500 block">Pelanggan</span>
                <strong className="text-[#111116]">{selectedOrder.customerName}</strong>
                {selectedOrder.customerPhone && (
                  <span className="block text-neutral-600 font-mono-num">
                    {selectedOrder.customerPhone}
                  </span>
                )}
              </div>
              <div>
                <span className="text-neutral-500 block">Saluran &amp; Pembayaran</span>
                <div className="mt-0.5 flex flex-wrap gap-1">
                  <ChannelBadge channel={selectedOrder.channel} />
                  <PaymentStatusBadge status={selectedOrder.paymentStatus} />
                </div>
              </div>
            </div>

            <div className="divide-y divide-neutral-100 border border-neutral-200 rounded-xl overflow-hidden">
              {selectedOrder.items.map((it, idx) => (
                <div key={idx} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-[#111116]">{it.name}</p>
                    <p className="text-neutral-500 font-mono-num">
                      {it.quantity} x {formatRupiah(it.unitPrice)}
                    </p>
                  </div>
                  <p className="font-extrabold text-[#111116] font-mono-num">
                    {formatRupiah(it.subtotal)}
                  </p>
                </div>
              ))}
            </div>

            <div className="text-xs space-y-1.5 border-t border-neutral-200 pt-3">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span className="font-mono-num">{formatRupiah(selectedOrder.subtotal)}</span>
              </div>
              {selectedOrder.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Diskon ({selectedOrder.promoCode || 'Promo'})</span>
                  <span className="font-mono-num">
                    -{formatRupiah(selectedOrder.discountAmount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm font-extrabold text-[#111116]">
                <span>Total Bayar</span>
                <span className="text-[#D90429] font-mono-num">
                  {formatRupiah(selectedOrder.totalAmount)}
                </span>
              </div>
              {selectedOrder.notes && (
                <p className="text-neutral-500 pt-1">Catatan: {selectedOrder.notes}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-200">
              {selectedOrder.status === 'Menunggu konfirmasi' && (
                <button
                  type="button"
                  onClick={() => handleStatusChange(selectedOrder.id, 'Dikonfirmasi')}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#D90429] text-white text-xs font-bold cursor-pointer"
                >
                  Konfirmasi Pesanan
                </button>
              )}
              {selectedOrder.status !== 'Selesai' && selectedOrder.status !== 'Dibatalkan' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleStatusChange(selectedOrder.id, 'Selesai')}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Tandai Selesai
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange(selectedOrder.id, 'Dibatalkan')}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-[#D90429] text-xs font-bold cursor-pointer"
                  >
                    Batalkan Pesanan
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Manual Order Modal */}
      {isAddOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Catat Pesanan Manual"
        >
          <div
            onClick={() => setIsAddOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <form
            onSubmit={handleCreateOrder}
            className="relative z-10 w-full max-w-2xl rounded-2xl bg-white border border-neutral-200 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <h3 className="text-lg font-extrabold text-[#111116]">
                Catat Transaksi / Pesanan Manual
              </h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                aria-label="Tutup form pesanan manual"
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Saluran Penjualan
                </label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as SalesChannel)}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold"
                >
                  {CHANNELS.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Nama Pelanggan
                </label>
                <input
                  type="text"
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  placeholder="Contoh: Budi / Meja 3"
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  No. HP / WA (Opsional)
                </label>
                <input
                  type="tel"
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  placeholder="08xx-xxxx-xxxx"
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-neutral-700">Daftar Menu Dipesan</label>
                <button
                  type="button"
                  onClick={() =>
                    setDraftLines((prev) => [
                      ...prev,
                      { menuItemId: store.menuItems[0]?.id ?? '', quantity: 1 },
                    ])
                  }
                  className="text-xs font-bold text-[#D90429] hover:underline cursor-pointer"
                >
                  + Tambah Baris Menu
                </button>
              </div>

              {draftLines.map((line, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    aria-label={`Pilih menu baris ${idx + 1}`}
                    value={line.menuItemId}
                    onChange={(e) =>
                      setDraftLines((prev) =>
                        prev.map((row, rIdx) =>
                          rIdx === idx ? { ...row, menuItemId: e.target.value } : row
                        )
                      )
                    }
                    className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs"
                  >
                    {store.menuItems.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({formatRupiah(getEffectiveMenuPrice(m))}) - Stok:{' '}
                        {m.stockQuantity ?? 0}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    max="99"
                    aria-label={`Jumlah baris ${idx + 1}`}
                    value={line.quantity}
                    onChange={(e) =>
                      setDraftLines((prev) =>
                        prev.map((row, rIdx) =>
                          rIdx === idx
                            ? { ...row, quantity: Math.max(1, Number(e.target.value) || 1) }
                            : row
                        )
                      )
                    }
                    className="w-20 min-h-[40px] px-2.5 py-1.5 rounded-xl border border-neutral-200 text-xs font-mono-num"
                  />
                  {draftLines.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraftLines((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                      }
                      aria-label="Hapus baris"
                      className="w-9 h-9 rounded-lg border border-neutral-200 text-neutral-500 hover:text-[#D90429] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Metode Pembayaran
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs"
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
                  Status Bayar
                </label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs"
                >
                  <option value="Berhasil">Berhasil</option>
                  <option value="Menunggu verifikasi">Menunggu verifikasi</option>
                  <option value="Belum dibayar">Belum dibayar</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Status Pesanan
                </label>
                <select
                  value={orderStatus}
                  onChange={(e) => setOrderStatus(e.target.value as OrderStatus)}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs"
                >
                  {ORDER_STATUSES.filter((s) => s !== 'Dibatalkan').map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Kode Voucher (Opsional)
                </label>
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="Contoh: MABAR10"
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 text-xs uppercase font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Catatan Pesanan
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Driver Maxim / Meja Booth"
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 text-xs"
                />
              </div>
            </div>

            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3 flex items-center justify-between text-xs">
              <div>
                <span className="text-neutral-500">Total Tagihan</span>
                {draftPreview.discountAmount > 0 && (
                  <span className="ml-2 text-emerald-700 font-bold">
                    (Diskon -{formatRupiah(draftPreview.discountAmount)})
                  </span>
                )}
              </div>
              <strong className="text-base font-extrabold text-[#D90429] font-mono-num">
                {formatRupiah(draftPreview.total)}
              </strong>
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                data-testid="submit-manual-order-btn"
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#D90429] hover:bg-[#B80322] disabled:opacity-60 text-xs font-bold text-white cursor-pointer"
              >
                {submitting ? 'Menyimpan...' : 'Simpan Pesanan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
