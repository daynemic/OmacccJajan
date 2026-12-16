import { useMemo, useState } from 'react';
import { Eye, Search, UserCheck, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { aggregateCustomers, type AggregatedCustomer } from '../../utils/adminAnalytics';
import { formatRupiah } from '../../utils/calculations';
import { ChannelBadge, formatDateTimeId, OrderStatusBadge } from './AdminShared';

export function CustomersView() {
  const { workspace } = useStore();
  const [search, setSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<AggregatedCustomer | null>(null);

  const customers = useMemo(
    () => aggregateCustomers(workspace.orders, workspace.customers),
    [workspace.orders, workspace.customers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone ?? '').toLowerCase().includes(q)
    );
  }, [customers, search]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white border border-neutral-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau nomor WhatsApp pelanggan..."
            aria-label="Cari pelanggan"
            className="w-full min-h-[42px] pl-10 pr-3 py-2 rounded-xl border border-neutral-200 text-sm text-[#111116]"
          />
        </div>

        <div className="inline-flex items-center gap-2 text-xs font-bold text-neutral-600 bg-neutral-50 border border-neutral-200 px-3.5 py-2 rounded-xl">
          <UserCheck className="w-4 h-4 text-[#D90429]" />
          <span className="font-mono-num">{customers.length} Pelanggan Terdata</span>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                <th className="py-3 px-4">Nama Pelanggan</th>
                <th className="py-3 px-3">No. Telepon / WA</th>
                <th className="py-3 px-3 text-right">Jumlah Transaksi</th>
                <th className="py-3 px-3 text-right">Total Pembelian</th>
                <th className="py-3 px-3">Transaksi Terakhir</th>
                <th className="py-3 px-4 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-neutral-500">
                    Tidak ada pelanggan yang cocok.
                  </td>
                </tr>
              ) : (
                filtered.map((cust) => (
                  <tr key={cust.key} className="hover:bg-neutral-50/70">
                    <td className="py-3 px-4 font-bold text-[#111116]">{cust.name}</td>
                    <td className="py-3 px-3 text-neutral-600 font-mono-num">
                      {cust.phone || '-'}
                    </td>
                    <td className="py-3 px-3 text-right font-bold font-mono-num">
                      {cust.transactionCount}
                    </td>
                    <td className="py-3 px-3 text-right font-extrabold text-[#111116] font-mono-num">
                      {formatRupiah(cust.totalSpent)}
                    </td>
                    <td className="py-3 px-3 text-neutral-500 font-mono-num whitespace-nowrap">
                      {formatDateTimeId(cust.lastTransactionAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedCustomer(cust)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-xs font-bold text-[#111116] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Riwayat</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Detail Modal */}
      {selectedCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail Pelanggan ${selectedCustomer.name}`}
        >
          <div
            onClick={() => setSelectedCustomer(null)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-xl rounded-2xl bg-white border border-neutral-200 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-[#111116]">
                  {selectedCustomer.name}
                </h3>
                <p className="text-xs text-neutral-500 font-mono-num">
                  {selectedCustomer.phone || 'Nomor telepon belum tercatat'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                aria-label="Tutup detail pelanggan"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                <span className="text-neutral-500 block">Transaksi Valid</span>
                <strong className="text-lg font-extrabold text-[#111116] font-mono-num">
                  {selectedCustomer.transactionCount}
                </strong>
              </div>
              <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                <span className="text-neutral-500 block">Total Belanja</span>
                <strong className="text-lg font-extrabold text-[#D90429] font-mono-num">
                  {formatRupiah(selectedCustomer.totalSpent)}
                </strong>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
                Riwayat Pesanan ({selectedCustomer.orders.length})
              </h4>
              {selectedCustomer.orders.length === 0 ? (
                <p className="text-xs text-neutral-500 py-4 text-center">
                  Belum ada riwayat pesanan.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {selectedCustomer.orders.map((o) => (
                    <div
                      key={o.id}
                      className="rounded-xl border border-neutral-200 p-3 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[#111116] font-mono-num">
                          {o.id}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <ChannelBadge channel={o.channel} />
                          <OrderStatusBadge status={o.status} />
                        </div>
                      </div>
                      <p className="text-neutral-600">
                        {o.items.map((it) => `${it.name} x${it.quantity}`).join(', ')}
                      </p>
                      <div className="flex items-center justify-between text-neutral-500 font-mono-num pt-1">
                        <span>{formatDateTimeId(o.createdAt)}</span>
                        <strong className="text-[#111116]">
                          {formatRupiah(o.totalAmount)}
                        </strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
