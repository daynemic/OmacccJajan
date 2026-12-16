import { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  buildDailySeriesForRange,
  buildMonthlyDaySeries,
  buildSalesReportExcelXml,
  buildWeeklyMonToSunSeries,
  buildYearlyMonthSeries,
  computeProfitAndLoss,
  filterOrdersByRange,
  isOrderRevenueEligible,
} from '../../utils/adminAnalytics';
import { formatRupiah } from '../../utils/calculations';
import {
  ChannelBadge,
  formatDateTimeId,
  InteractiveBarChart,
  OrderStatusBadge,
} from './AdminShared';

type ReportTab = 'daily' | 'weekly' | 'monthly' | 'yearly';

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function SalesReportsView({ onToast }: { onToast: (msg: string) => void }) {
  const { store, workspace } = useStore();
  const now = new Date();

  const [tab, setTab] = useState<ReportTab>('daily');
  const [selectedDate, setSelectedDate] = useState(now.toISOString().slice(0, 10));
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());

  const reportData = useMemo(() => {
    if (tab === 'daily') {
      const range = { startDate: selectedDate, endDate: selectedDate };
      const scoped = filterOrdersByRange(workspace.orders, range);
      const pnl = computeProfitAndLoss(workspace.orders, workspace.expenses, range);
      const series = buildDailySeriesForRange(workspace.orders, range);
      return {
        title: 'Rekap Penjualan Harian',
        periodLabel: selectedDate,
        series,
        orders: scoped,
        pnl,
        comparisonNote: null as string | null,
      };
    }

    if (tab === 'weekly') {
      const refDate = new Date(`${selectedDate}T12:00:00`);
      const weekly = buildWeeklyMonToSunSeries(workspace.orders, refDate);
      const scoped = filterOrdersByRange(workspace.orders, weekly.range);
      const pnl = computeProfitAndLoss(workspace.orders, workspace.expenses, weekly.range);
      return {
        title: 'Rekap Penjualan Mingguan (Senin – Minggu)',
        periodLabel: `${weekly.range.startDate} s.d. ${weekly.range.endDate}`,
        series: weekly.points,
        orders: scoped,
        pnl,
        comparisonNote: null as string | null,
      };
    }

    if (tab === 'monthly') {
      const daysInM = new Date(selectedYear, selectedMonth, 0).getDate();
      const ym = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
      const range = {
        startDate: `${ym}-01`,
        endDate: `${ym}-${String(daysInM).padStart(2, '0')}`,
      };
      const monthly = buildMonthlyDaySeries(workspace.orders, selectedYear, selectedMonth);
      const scoped = filterOrdersByRange(workspace.orders, range);
      const pnl = computeProfitAndLoss(workspace.orders, workspace.expenses, range);
      const cmp =
        monthly.growthPct === null
          ? `Bulan sebelumnya: ${formatRupiah(monthly.prevMonthRevenue)}`
          : `vs Bulan lalu (${formatRupiah(monthly.prevMonthRevenue)}): ${
              monthly.growthPct >= 0 ? `+${monthly.growthPct}%` : `${monthly.growthPct}%`
            }`;
      return {
        title: 'Rekap Penjualan Bulanan',
        periodLabel: `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`,
        series: monthly.points,
        orders: scoped,
        pnl,
        comparisonNote: cmp,
      };
    }

    const range = {
      startDate: `${selectedYear}-01-01`,
      endDate: `${selectedYear}-12-31`,
    };
    const yearly = buildYearlyMonthSeries(workspace.orders, selectedYear);
    const scoped = filterOrdersByRange(workspace.orders, range);
    const pnl = computeProfitAndLoss(workspace.orders, workspace.expenses, range);
    return {
      title: 'Rekap Penjualan Tahunan',
      periodLabel: `Tahun ${selectedYear}`,
      series: yearly.points,
      orders: scoped,
      pnl,
      comparisonNote: null as string | null,
    };
  }, [tab, selectedDate, selectedMonth, selectedYear, workspace.orders, workspace.expenses]);

  const totalProductsSold = reportData.orders
    .filter(isOrderRevenueEligible)
    .reduce(
      (sum, o) => sum + o.items.reduce((s, it) => s + it.quantity, 0),
      0
    );

  const handleExportExcel = () => {
    const xml = buildSalesReportExcelXml({
      title: `${reportData.title} - ${store.settings.storeName}`,
      periodLabel: reportData.periodLabel,
      series: reportData.series,
      orders: reportData.orders,
      pnl: reportData.pnl,
    });
    const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-omac-jajan-${tab}-${reportData.periodLabel.replace(/\s+/g, '_')}.xls`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onToast('File laporan Excel (.xls) berhasil diunduh.');
  };

  const handlePrintOrPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-5">
      {/* Tabs & Export Controls */}
      <div className="rounded-2xl bg-white border border-neutral-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'daily', label: 'Harian' },
              { id: 'weekly', label: 'Mingguan' },
              { id: 'monthly', label: 'Bulanan' },
              { id: 'yearly', label: 'Tahunan' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              data-testid={`report-tab-${t.id}`}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                tab === t.id
                  ? 'bg-[#D90429] text-white'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(tab === 'daily' || tab === 'weekly') && (
            <input
              type="date"
              aria-label="Filter tanggal laporan"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold"
            />
          )}

          {tab === 'monthly' && (
            <select
              aria-label="Pilih bulan"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold"
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>
          )}

          {(tab === 'monthly' || tab === 'yearly') && (
            <select
              aria-label="Pilih tahun"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold font-mono-num"
            >
              {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handlePrintOrPdf}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-bold text-[#111116] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>

          <button
            type="button"
            onClick={handlePrintOrPdf}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-bold text-[#D90429] cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Ekspor PDF</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            data-testid="export-excel-btn"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ekspor Excel</span>
          </button>
        </div>
      </div>

      {/* Printable Report Body */}
      <div className="print-only space-y-5">
        <div className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-200 pb-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#111116]">
                {reportData.title} &mdash; {store.settings.storeName}
              </h2>
              <p className="text-xs text-neutral-500 font-mono-num">
                Periode: {reportData.periodLabel}
                {reportData.comparisonNote ? ` • ${reportData.comparisonNote}` : ''}
              </p>
            </div>
            <span className="text-[11px] font-bold text-neutral-400 font-mono-num">
              Dihitung otomatis dari database
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
              <p className="text-xs text-neutral-500 font-semibold">Total Omzet</p>
              <p className="mt-1 text-xl font-extrabold text-[#D90429] font-mono-num">
                {formatRupiah(reportData.pnl.grossRevenue)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
              <p className="text-xs text-neutral-500 font-semibold">Jumlah Transaksi Valid</p>
              <p className="mt-1 text-xl font-extrabold text-[#111116] font-mono-num">
                {reportData.pnl.validOrderCount}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
              <p className="text-xs text-neutral-500 font-semibold">Total Produk Terjual</p>
              <p className="mt-1 text-xl font-extrabold text-[#111116] font-mono-num">
                {totalProductsSold} item
              </p>
            </div>
          </div>

          {tab !== 'daily' && (
            <InteractiveBarChart
              data={reportData.series}
              metric="revenue"
              title={`Grafik ${reportData.title}`}
            />
          )}
        </div>

        {/* Orders Listing for Selected Report Period */}
        <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden">
          <div className="px-5 py-3 border-b border-neutral-200">
            <h3 className="text-sm font-extrabold text-[#111116]">
              Daftar Transaksi Periode ({reportData.orders.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  <th className="py-2.5 px-4">ID &amp; Waktu</th>
                  <th className="py-2.5 px-3">Pelanggan</th>
                  <th className="py-2.5 px-3">Saluran</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {reportData.orders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-neutral-500">
                      Belum ada transaksi tercatat pada periode ini.
                    </td>
                  </tr>
                ) : (
                  reportData.orders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 px-4 font-mono-num whitespace-nowrap">
                        <strong className="text-[#111116]">{o.id}</strong>
                        <span className="block text-[11px] text-neutral-500">
                          {formatDateTimeId(o.createdAt)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[#111116]">
                        {o.customerName}
                      </td>
                      <td className="py-2.5 px-3">
                        <ChannelBadge channel={o.channel} />
                      </td>
                      <td className="py-2.5 px-3">
                        <OrderStatusBadge status={o.status} />
                      </td>
                      <td className="py-2.5 px-4 text-right font-extrabold text-[#111116] font-mono-num">
                        {formatRupiah(o.totalAmount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
