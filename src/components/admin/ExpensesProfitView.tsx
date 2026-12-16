import { useMemo, useState } from 'react';
import { Plus, Trash2, Wallet } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { ExpenseCategory } from '../../types/store';
import {
  computeProfitAndLoss,
  filterExpensesByRange,
  resolvePeriodRange,
  type PeriodPreset,
} from '../../utils/adminAnalytics';
import { formatRupiah, formatSignedRupiah } from '../../utils/calculations';
import { ExpenseCategoryBadge, formatDateOnlyId } from './AdminShared';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Bahan baku',
  'Kemasan',
  'Listrik',
  'Operasional',
  'Lainnya',
];

export function ExpensesProfitView({
  onToast,
  onError,
}: {
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { workspace, addExpense, deleteExpense } = useStore();

  const [preset, setPreset] = useState<PeriodPreset>('month');
  const [customStart, setCustomStart] = useState(
    new Date(Date.now() - 29 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [customEnd, setCustomEnd] = useState(new Date().toISOString().slice(0, 10));

  // New Expense Form
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));
  const [expCat, setExpCat] = useState<ExpenseCategory>('Bahan baku');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const range = useMemo(
    () => resolvePeriodRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const pnl = useMemo(
    () => computeProfitAndLoss(workspace.orders, workspace.expenses, range),
    [workspace.orders, workspace.expenses, range]
  );

  const scopedExpenses = useMemo(
    () => filterExpensesByRange(workspace.expenses, range),
    [workspace.expenses, range]
  );

  const categoryBreakdown = useMemo(() => {
    return EXPENSE_CATEGORIES.map((cat) => ({
      category: cat,
      total: scopedExpenses
        .filter((e) => e.category === cat)
        .reduce((s, e) => s + e.amount, 0),
    }));
  }, [scopedExpenses]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(expAmount);
    if (!expDesc.trim()) {
      setFormError('Deskripsi pengeluaran wajib diisi.');
      return;
    }
    if (!Number.isFinite(num) || num <= 0) {
      setFormError('Nominal pengeluaran harus lebih dari Rp0.');
      return;
    }

    setFormError('');
    setSubmitting(true);
    const res = await addExpense({
      date: expDate,
      category: expCat,
      description: expDesc.trim(),
      amount: Math.round(num),
    });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Gagal mencatat pengeluaran.');
      return;
    }
    setExpDesc('');
    setExpAmount('');
    onToast('Pengeluaran operasional dicatat & estimasi laba diperbarui.');
  };

  return (
    <div className="space-y-6">
      {/* Period Selector */}
      <div className="rounded-2xl bg-white border border-neutral-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'today', label: 'Hari ini' },
              { id: 'week', label: 'Minggu ini' },
              { id: 'month', label: 'Bulan ini' },
              { id: 'year', label: 'Tahun ini' },
              { id: 'custom', label: 'Rentang khusus' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPreset(opt.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                preset === opt.id
                  ? 'bg-[#D90429] text-white'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {preset === 'custom' && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="min-h-[36px] px-2.5 rounded-lg border border-neutral-200 text-xs"
            />
            <span className="text-xs text-neutral-400">s.d.</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="min-h-[36px] px-2.5 rounded-lg border border-neutral-200 text-xs"
            />
          </div>
        )}
      </div>

      {/* Explicit P&L Cards (Omzet != Laba) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl bg-white border border-neutral-200 p-4">
          <p className="text-xs font-semibold text-neutral-500">Pendapatan (Omzet)</p>
          <p className="mt-1 text-lg font-extrabold text-[#111116] font-mono-num">
            {formatRupiah(pnl.grossRevenue)}
          </p>
          <p className="text-[11px] text-neutral-400 mt-0.5">Penjualan kotor valid</p>
        </div>

        <div className="rounded-2xl bg-white border border-neutral-200 p-4">
          <p className="text-xs font-semibold text-neutral-500">Total HPP Produk</p>
          <p className="mt-1 text-lg font-extrabold text-neutral-800 font-mono-num">
            {formatRupiah(pnl.totalHpp)}
          </p>
          <p className="text-[11px] text-neutral-400 mt-0.5">Modal pokok terjual</p>
        </div>

        <div className="rounded-2xl bg-white border border-neutral-200 p-4">
          <p className="text-xs font-semibold text-neutral-500">Laba Kotor</p>
          <p className="mt-1 text-lg font-extrabold text-sky-700 font-mono-num">
            {formatSignedRupiah(pnl.grossProfit)}
          </p>
          <p className="text-[11px] text-neutral-400 mt-0.5">Omzet dikurangi HPP</p>
        </div>

        <div className="rounded-2xl bg-white border border-neutral-200 p-4">
          <p className="text-xs font-semibold text-neutral-500">Total Pengeluaran</p>
          <p className="mt-1 text-lg font-extrabold text-[#D90429] font-mono-num">
            {formatRupiah(pnl.totalExpenses)}
          </p>
          <p className="text-[11px] text-neutral-400 mt-0.5">Biaya operasional tercatat</p>
        </div>

        <div className="rounded-2xl bg-[#111116] text-white p-4">
          <p className="text-xs font-semibold text-neutral-400">Estimasi Laba Bersih</p>
          <p
            data-testid="net-profit-value"
            className={`mt-1 text-lg font-extrabold font-mono-num ${
              pnl.netProfitEstimate >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {formatSignedRupiah(pnl.netProfitEstimate)}
          </p>
          <p className="text-[11px] text-neutral-400 mt-0.5">Laba Kotor - Pengeluaran</p>
        </div>
      </div>

      {/* Add Expense & Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleAddExpense}
          className="lg:col-span-5 rounded-2xl bg-white border border-neutral-200 p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#D90429]" />
            <h2 className="text-base font-extrabold text-[#111116]">Catat Pengeluaran Baru</h2>
          </div>

          {formError && (
            <p className="text-xs font-semibold text-[#D90429] bg-red-50 border border-red-200 rounded-xl p-2.5">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">Tanggal</label>
              <input
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">Kategori</label>
              <select
                value={expCat}
                onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              Keterangan Pengeluaran
            </label>
            <input
              type="text"
              value={expDesc}
              onChange={(e) => setExpDesc(e.target.value)}
              placeholder="Contoh: Beli kemasan cup 16oz & es batu"
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              Nominal (Rp)
            </label>
            <input
              type="number"
              min="1"
              step="500"
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder="50000"
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-neutral-200 text-sm font-mono-num"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            data-testid="add-expense-btn"
            className="w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{submitting ? 'Menyimpan...' : 'Simpan Pengeluaran'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl bg-white border border-neutral-200 p-5 space-y-4">
          <h3 className="text-base font-extrabold text-[#111116]">
            Rincian Pengeluaran per Kategori
          </h3>
          <div className="space-y-2.5">
            {categoryBreakdown.map((row) => {
              const pct =
                pnl.totalExpenses > 0
                  ? Math.round((row.total / pnl.totalExpenses) * 100)
                  : 0;
              return (
                <div key={row.category} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-neutral-700">{row.category}</span>
                    <span className="font-mono-num font-bold text-[#111116]">
                      {formatRupiah(row.total)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-neutral-100 overflow-hidden">
                    <div
                      className="h-full bg-[#D90429]"
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Expense Table */}
      <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200">
          <h3 className="text-sm font-extrabold text-[#111116]">
            Daftar Pengeluaran Periode ({scopedExpenses.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                <th className="py-2.5 px-4">Tanggal</th>
                <th className="py-2.5 px-3">Kategori</th>
                <th className="py-2.5 px-3">Deskripsi</th>
                <th className="py-2.5 px-3 text-right">Nominal</th>
                <th className="py-2.5 px-4 text-right">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {scopedExpenses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-neutral-500">
                    Belum ada pengeluaran pada rentang tanggal ini.
                  </td>
                </tr>
              ) : (
                scopedExpenses.map((exp) => (
                  <tr key={exp.id}>
                    <td className="py-2.5 px-4 font-mono-num text-neutral-600 whitespace-nowrap">
                      {formatDateOnlyId(exp.date)}
                    </td>
                    <td className="py-2.5 px-3">
                      <ExpenseCategoryBadge category={exp.category} />
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#111116]">{exp.description}</td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-[#D90429] font-mono-num whitespace-nowrap">
                      {formatRupiah(exp.amount)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await deleteExpense(exp.id);
                          if (!res.ok) {
                            onError(res.error ?? 'Gagal menghapus pengeluaran.');
                            return;
                          }
                          onToast('Catatan pengeluaran dihapus.');
                        }}
                        aria-label={`Hapus pengeluaran ${exp.description}`}
                        className="w-8 h-8 rounded-lg border border-neutral-200 bg-white hover:bg-red-50 hover:text-[#D90429] text-neutral-500 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
