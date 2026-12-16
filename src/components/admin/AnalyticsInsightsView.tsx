import { useMemo, useState } from 'react';
import { BarChart3, Clock, Flame, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  analyzeProducts,
  analyzeTimeAndChannels,
  computeProfitAndLoss,
  generateSalesInsights,
  resolvePeriodRange,
  type PeriodPreset,
} from '../../utils/adminAnalytics';
import { formatRupiah } from '../../utils/calculations';
import { InteractiveBarChart } from './AdminShared';

export function AnalyticsInsightsView() {
  const { store, workspace } = useStore();
  const [preset, setPreset] = useState<PeriodPreset>('month');
  const [customStart, setCustomStart] = useState(
    new Date(Date.now() - 13 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [customEnd, setCustomEnd] = useState(new Date().toISOString().slice(0, 10));

  const range = useMemo(
    () => resolvePeriodRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  // Previous period comparison of equal length
  const prevRange = useMemo(() => {
    const startMs = new Date(`${range.startDate}T00:00:00`).getTime();
    const endMs = new Date(`${range.endDate}T00:00:00`).getTime();
    const spanDays = Math.max(1, Math.round((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1);
    const prevEnd = new Date(startMs - 24 * 60 * 60 * 1000);
    const prevStart = new Date(prevEnd.getTime() - (spanDays - 1) * 24 * 60 * 60 * 1000);
    return {
      startDate: prevStart.toISOString().slice(0, 10),
      endDate: prevEnd.toISOString().slice(0, 10),
    };
  }, [range]);

  const pnl = useMemo(
    () => computeProfitAndLoss(workspace.orders, workspace.expenses, range),
    [workspace.orders, workspace.expenses, range]
  );
  const prevPnl = useMemo(
    () => computeProfitAndLoss(workspace.orders, workspace.expenses, prevRange),
    [workspace.orders, workspace.expenses, prevRange]
  );

  const revenueGrowthPct =
    prevPnl.grossRevenue > 0
      ? Math.round(((pnl.grossRevenue - prevPnl.grossRevenue) / prevPnl.grossRevenue) * 1000) /
        10
      : null;

  const productPerf = useMemo(
    () => analyzeProducts(workspace.orders, store.menuItems, range),
    [workspace.orders, store.menuItems, range]
  );
  const timeSummary = useMemo(
    () => analyzeTimeAndChannels(workspace.orders, range),
    [workspace.orders, range]
  );
  const insights = useMemo(
    () => generateSalesInsights(workspace.orders, store.menuItems, workspace.expenses, range),
    [workspace.orders, store.menuItems, workspace.expenses, range]
  );

  const hourlyChartData = timeSummary.hourlyDistribution.map((h) => ({
    label: h.hour,
    revenue: h.revenue,
    orders: h.orders,
  }));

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

      {/* Revenue Analysis KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-neutral-200 p-4">
          <p className="text-xs font-semibold text-neutral-500">Total Omzet Periode</p>
          <p className="mt-1 text-2xl font-extrabold text-[#111116] font-mono-num">
            {formatRupiah(pnl.grossRevenue)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500 font-mono-num">
            Periode lalu: {formatRupiah(prevPnl.grossRevenue)}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-neutral-200 p-4">
          <p className="text-xs font-semibold text-neutral-500">Jumlah Transaksi Valid</p>
          <p className="mt-1 text-2xl font-extrabold text-[#111116] font-mono-num">
            {pnl.validOrderCount}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500 font-mono-num">
            Periode lalu: {prevPnl.validOrderCount} transaksi
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-neutral-200 p-4">
          <p className="text-xs font-semibold text-neutral-500">Rata-rata Nilai Transaksi (AOV)</p>
          <p className="mt-1 text-2xl font-extrabold text-[#D90429] font-mono-num">
            {formatRupiah(pnl.averageOrderValue)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">Rata-rata per pesanan</p>
        </div>

        <div className="rounded-2xl bg-white border border-neutral-200 p-4">
          <p className="text-xs font-semibold text-neutral-500">Pertumbuhan Pendapatan</p>
          <p className="mt-1 text-2xl font-extrabold text-[#111116] font-mono-num flex items-center gap-1.5">
            {revenueGrowthPct === null ? (
              'N/A'
            ) : (
              <>
                {revenueGrowthPct >= 0 ? (
                  <TrendingUp className="w-5 h-5 text-emerald-600" />
                ) : (
                  <TrendingDown className="w-5 h-5 text-[#D90429]" />
                )}
                <span>
                  {revenueGrowthPct > 0 ? `+${revenueGrowthPct}%` : `${revenueGrowthPct}%`}
                </span>
              </>
            )}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">Dibanding rentang sebelumnya</p>
        </div>
      </div>

      {/* Automatic Insights */}
      <div className="rounded-2xl bg-[#111116] text-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-red-400" />
          <h2 className="text-sm font-extrabold uppercase tracking-wider">
            Insight Otomatis Bisnis O&apos;Mac Jajan
          </h2>
        </div>
        <ul className="space-y-2">
          {insights.map((line, i) => (
            <li
              key={i}
              className="text-xs sm:text-sm text-neutral-200 leading-relaxed flex items-start gap-2"
            >
              <span className="text-[#D90429] font-extrabold">&bull;</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Product Analysis: Top vs Low Interest */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#D90429]" />
            <h3 className="text-base font-extrabold text-[#111116]">
              Produk Terlaris &amp; Pendapatan
            </h3>
          </div>
          {productPerf.topProducts.length === 0 ? (
            <p className="text-xs text-neutral-500 py-4 text-center">
              Belum ada data penjualan produk.
            </p>
          ) : (
            <div className="divide-y divide-neutral-100 text-xs">
              {productPerf.topProducts.map((p) => (
                <div key={p.key} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#111116]">{p.name}</p>
                    <p className="text-[11px] text-neutral-500">{p.category}</p>
                  </div>
                  <div className="text-right font-mono-num">
                    <p className="font-extrabold text-[#111116]">{p.qtySold} terjual</p>
                    <p className="text-[11px] text-emerald-700 font-bold">
                      {formatRupiah(p.revenue)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-neutral-600" />
            <h3 className="text-base font-extrabold text-[#111116]">Produk Kurang Diminati</h3>
          </div>
          <div className="divide-y divide-neutral-100 text-xs">
            {productPerf.lowInterestProducts.map((p) => (
              <div key={p.key} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[#111116]">{p.name}</p>
                  <p className="text-[11px] text-neutral-500">{p.category}</p>
                </div>
                <div className="text-right font-mono-num">
                  <p className="font-bold text-neutral-700">{p.qtySold} terjual</p>
                  <p className="text-[11px] text-neutral-500">{formatRupiah(p.revenue)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Time Analysis */}
      <div className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#D90429]" />
            <div>
              <h3 className="text-base font-extrabold text-[#111116]">
                Analisis Waktu &amp; Jam Ramai
              </h3>
              <p className="text-xs text-neutral-500">
                Hari paling ramai:{' '}
                <strong className="text-[#111116]">{timeSummary.peakDayName}</strong> (
                {formatRupiah(timeSummary.peakDayRevenue)}) &bull; Jam puncak:{' '}
                <strong className="text-[#D90429]">{timeSummary.peakHourLabel}</strong>
              </p>
            </div>
          </div>
        </div>

        <InteractiveBarChart
          data={hourlyChartData}
          metric="orders"
          barColor="#111116"
          title="Distribusi Pesanan Berdasarkan Jam Operasional (12.00 – 23.00 WIB)"
        />
      </div>
    </div>
  );
}
