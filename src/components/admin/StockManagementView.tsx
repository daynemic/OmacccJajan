import { useState } from 'react';
import { AlertTriangle, CheckCircle2, History, PackageX, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { MenuItem } from '../../types/store';
import { formatDateTimeId } from './AdminShared';

export function StockManagementView({
  onToast,
  onError,
}: {
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { store, workspace, adjustMenuStock } = useStore();

  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [adjustType, setAdjustType] = useState<'Tambah' | 'Kurangi' | 'Edit'>('Tambah');
  const [qtyInput, setQtyInput] = useState('10');
  const [thresholdInput, setThresholdInput] = useState('5');
  const [reason, setReason] = useState('Restock harian');
  const [saving, setSaving] = useState(false);

  const outOfStock = store.menuItems.filter(
    (m) => m.stock === 'Habis' || (m.stockQuantity ?? 0) <= 0
  );
  const lowStock = store.menuItems.filter((m) => {
    const qty = m.stockQuantity ?? 0;
    const th = m.lowStockThreshold ?? 5;
    return m.stock === 'Tersedia' && qty > 0 && qty <= th;
  });
  const healthyStockCount = store.menuItems.length - outOfStock.length - lowStock.length;

  const openAdjust = (item: MenuItem, defaultType: 'Tambah' | 'Kurangi' | 'Edit' = 'Tambah') => {
    setSelectedItem(item);
    setAdjustType(defaultType);
    setQtyInput(defaultType === 'Edit' ? String(item.stockQuantity ?? 0) : '10');
    setThresholdInput(String(item.lowStockThreshold ?? 5));
    setReason(
      defaultType === 'Tambah'
        ? 'Restock bahan harian'
        : defaultType === 'Kurangi'
        ? 'Koreksi / bahan rusak'
        : 'Penyesuaian stok opname'
    );
  };

  const handleSaveAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    const numQty = Math.max(0, Math.round(Number(qtyInput) || 0));
    const numTh = Math.max(0, Math.round(Number(thresholdInput) || 5));

    setSaving(true);
    const res = await adjustMenuStock(selectedItem.id, {
      type: adjustType,
      quantity: numQty,
      reason: reason.trim() || `${adjustType} stok manual`,
      lowStockThreshold: numTh,
    });
    setSaving(false);

    if (!res.ok) {
      onError(res.error ?? 'Gagal memperbarui stok.');
      return;
    }
    setSelectedItem(null);
    onToast(`Stok "${selectedItem.name}" berhasil diperbarui & dicatat ke riwayat.`);
  };

  return (
    <div className="space-y-6">
      {/* Stock Health Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-neutral-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-neutral-500">Stok Aman</p>
            <p className="text-2xl font-extrabold text-[#111116] font-mono-num mt-1">
              {healthyStockCount}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-amber-800">Stok Menipis</p>
            <p className="text-2xl font-extrabold text-amber-950 font-mono-num mt-1">
              {lowStock.length}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#D90429]">Stok Habis</p>
            <p className="text-2xl font-extrabold text-[#D90429] font-mono-num mt-1">
              {outOfStock.length}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-red-100 text-[#D90429] flex items-center justify-center">
            <PackageX className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Stock Table */}
      <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-[#111116]">Stok Produk Real-Time</h2>
            <p className="text-xs text-neutral-500">
              Stok berkurang otomatis saat pesanan dikonfirmasi/diproses dan pulih jika dibatalkan.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                <th className="py-3 px-4">Menu</th>
                <th className="py-3 px-3">Kategori</th>
                <th className="py-3 px-3 text-right">Stok Tersedia</th>
                <th className="py-3 px-3 text-right">Batas Menipis</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Sesuaikan Stok</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {store.menuItems.map((m) => {
                const qty = m.stockQuantity ?? 0;
                const th = m.lowStockThreshold ?? 5;
                const isOut = m.stock === 'Habis' || qty <= 0;
                const isLow = !isOut && qty <= th;

                return (
                  <tr key={m.id} className="hover:bg-neutral-50/70">
                    <td className="py-3 px-4 font-bold text-[#111116]">{m.name}</td>
                    <td className="py-3 px-3 text-neutral-600">{m.category}</td>
                    <td className="py-3 px-3 text-right font-extrabold text-sm font-mono-num text-[#111116]">
                      {qty}
                    </td>
                    <td className="py-3 px-3 text-right text-neutral-500 font-mono-num">
                      {th}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${
                          isOut
                            ? 'bg-red-50 text-[#D90429] border-red-200'
                            : isLow
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {isOut ? 'Habis' : isLow ? 'Menipis' : 'Aman'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openAdjust(m, 'Tambah')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold hover:bg-emerald-100 cursor-pointer"
                        >
                          + Tambah
                        </button>
                        <button
                          type="button"
                          onClick={() => openAdjust(m, 'Kurangi')}
                          className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200 text-[#D90429] font-bold hover:bg-red-100 cursor-pointer"
                        >
                          - Kurangi
                        </button>
                        <button
                          type="button"
                          onClick={() => openAdjust(m, 'Edit')}
                          className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-white text-neutral-700 font-bold hover:bg-neutral-100 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock History Logs */}
      <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center gap-2">
          <History className="w-4 h-4 text-[#D90429]" />
          <h3 className="text-sm font-extrabold text-[#111116]">
            Riwayat Perubahan Stok Terbaru
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                <th className="py-2.5 px-4">Waktu</th>
                <th className="py-2.5 px-3">Menu</th>
                <th className="py-2.5 px-3">Jenis</th>
                <th className="py-2.5 px-3 text-right">Perubahan</th>
                <th className="py-2.5 px-3 text-right">Stok Akhir</th>
                <th className="py-2.5 px-4">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {workspace.stockLogs.slice(0, 20).map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 px-4 text-neutral-500 font-mono-num whitespace-nowrap">
                    {formatDateTimeId(log.createdAt)}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-[#111116]">{log.menuItemName}</td>
                  <td className="py-2.5 px-3">{log.type}</td>
                  <td
                    className={`py-2.5 px-3 text-right font-extrabold font-mono-num ${
                      log.delta >= 0 ? 'text-emerald-700' : 'text-[#D90429]'
                    }`}
                  >
                    {log.delta >= 0 ? `+${log.delta}` : log.delta}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num font-bold">
                    {log.newStock}
                  </td>
                  <td className="py-2.5 px-4 text-neutral-600">{log.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Adjust Stock Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Sesuaikan Stok ${selectedItem.name}`}
        >
          <div
            onClick={() => setSelectedItem(null)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <form
            onSubmit={handleSaveAdjust}
            className="relative z-10 w-full max-w-md rounded-2xl bg-white border border-neutral-200 p-5 sm:p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#111116]">
                  {selectedItem.name}
                </h3>
                <p className="text-xs text-neutral-500 font-mono-num">
                  Stok saat ini: {selectedItem.stockQuantity ?? 0}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                aria-label="Tutup modal stok"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['Tambah', 'Kurangi', 'Edit'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setAdjustType(t)}
                  className={`min-h-[38px] rounded-xl text-xs font-bold border cursor-pointer ${
                    adjustType === t
                      ? 'bg-[#111116] text-white border-[#111116]'
                      : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  {adjustType === 'Edit' ? 'Set Stok Menjadi' : `Jumlah ${adjustType}`}
                </label>
                <input
                  type="number"
                  min="0"
                  value={qtyInput}
                  onChange={(e) => setQtyInput(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-neutral-200 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Batas Menipis
                </label>
                <input
                  type="number"
                  min="0"
                  value={thresholdInput}
                  onChange={(e) => setThresholdInput(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-neutral-200 text-sm font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Alasan Perubahan
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-neutral-200 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                data-testid="save-stock-adjust-btn"
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-xs font-bold cursor-pointer"
              >
                {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
