import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  ShoppingBag,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  analyzeProducts,
  analyzeTimeAndChannels,
  buildDailySeriesForRange,
  computeDashboardKPIs,
  resolvePeriodRange,
  type PeriodPreset,
} from '../../utils/adminAnalytics';
import { formatRupiah } from '../../utils/calculations';
import {
  ChannelBadge,
  formatDateTimeId,
  InteractiveBarChart,
  OrderStatusBadge,
  PaymentStatusBadge,
} from './AdminShared';

export function DashboardOverviewView({
  onNavigateTab,
}: {
  onNavigateTab: (tab: 'orders' | 'stock' | 'transactions' | 'analytics') => void;
}) {
  const { store, workspace } = useStore();
  const [preset, setPreset] = useState<PeriodPreset>('month');
  const [customStart, setCustomStart] = useState(
    new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [customEnd, setCustomEnd] = useState(new Date().toISOString().slice(0, 10));
  const [chartMetric, setChartMetric] = useState<'revenue' | 'orders'>('revenue');

  const range = useMemo(
    () => resolvePeriodRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const kpis = useMemo(
    () => computeDashboardKPIs(workspace.orders, store.menuItems, range),
    [workspace.orders, store.menuItems, range]
  );

  const series = useMemo(
    () => buildDailySeriesForRange(workspace.orders, range),
    [workspace.orders, range]
  );

  const productPerf = useMemo(
    () => analyzeProducts(workspace.orders, store.menuItems, range),
    [workspace.orders, store.menuItems, range]
  );

  const timeAndChannels = useMemo(
    () => analyzeTimeAndChannels(workspace.orders, range),
    [workspace.orders, range]
  );

  const lowStockItems = store.menuItems.filter((m) => {
    const qty = m.stockQuantity ?? 0;
    const th = m.lowStockThreshold ?? 5;
    return m.stock === 'Habis' || qty <= th;
  });

  const recentTransactions = [...workspace.transactions]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  const pendingOrders = workspace.orders
    .filter((o) => o.status === 'Menunggu konfirmasi')
    .slice(0, 4);

  const recentActivities = workspace.activityLogs.slice(0, 5);

  const presetOptions: Array<{ id: PeriodPreset; label: string }> = [
    { id: 'today', label: 'Hari ini' },
    { id: 'week', label: 'Minggu ini' },
    { id: 'month', label: 'Bulan ini' },
    { id: 'year', label: 'Tahun ini' },
    { id: 'custom', label: 'Rentang khusus' },
  ];

  const kpiCards = [
    {
      label: 'Omzet Hari Ini',
      value: formatRupiah(kpis.todayRevenue),
      sub: 'Transaksi valid hari ini',
      icon: TrendingUp,
      accent: 'text-[#D90429] bg-[#D90429]/10',
      testId: 'kpi-today-revenue',
    },
    {
      label: 'Omzet Bulan Ini',
      value: formatRupiah(kpis.monthRevenue),
      sub: 'Akumulasi bulan berjalan',
      icon: CreditCard,
      accent: 'text-[#111116] bg-neutral-100',
      testId: 'kpi-month-revenue',
    },
    {
      label: 'Total Transaksi',
      value: String(kpis.validTransactionCount),
      sub: `Omzet periode: ${formatRupiah(kpis.periodRevenue)}`,
      icon: CheckCircle2,
      accent: 'text-emerald-700 bg-emerald-50',
      testId: 'kpi-total-transactions',
    },
    {
      label: 'Total Pesanan',
      value: String(kpis.totalOrdersCount),
      sub: 'Semua saluran periode ini',
      icon: ShoppingBag,
      accent: 'text-neutral-800 bg-neutral-100',
      testId: 'kpi-total-orders',
    },
    {
      label: 'Menunggu Konfirmasi',
      value: String(kpis.pendingConfirmationCount),
      sub: 'Perlu tindakan admin',
      icon: Clock,
      accent: 'text-amber-700 bg-amber-50',
      testId: 'kpi-pending-orders',
      onClick: () => onNavigateTab('orders'),
    },
    {
      label: 'Sedang Diproses',
      value: String(kpis.inProgressCount),
      sub: 'Dikonfirmasi / Dimasak / Siap',
      icon: Clock,
      accent: 'text-sky-700 bg-sky-50',
      testId: 'kpi-inprogress-orders',
    },
    {
      label: 'Pesanan Selesai',
      value: String(kpis.completedCount),
      sub: 'Selesai pada periode',
      icon: CheckCircle2,
      accent: 'text-emerald-700 bg-emerald-50',
      testId: 'kpi-completed-orders',
    },
    {
      label: 'Menu Aktif Tersedia',
      value: String(kpis.activeMenuCount),
      sub:
        lowStockItems.length > 0
          ? `${lowStockItems.length} menu stok menipis/habis`
          : `Dari ${store.menuItems.length} total menu`,
      icon: Utensils,
      accent:
        lowStockItems.length > 0
          ? 'text-amber-700 bg-amber-50'
          : 'text-emerald-700 bg-emerald-50',
      testId: 'kpi-active-menus',
      onClick: () => onNavigateTab('stock'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Period Filter Strip */}
      <div className="rounded-2xl bg-white border border-neutral-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-500 mr-1">
            <Calendar className="w-3.5 h-3.5" />
            <span>Filter Periode:</span>
          </span>
          {presetOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPreset(opt.id)}
              aria-pressed={preset === opt.id}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                preset === opt.id
                  ? 'bg-[#D90429] text-white'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {preset === 'custom' ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label="Tanggal mulai"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-neutral-200 text-xs font-semibold text-[#111116]"
            />
            <span className="text-xs text-neutral-400">s.d.</span>
            <input
              type="date"
              aria-label="Tanggal akhir"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-neutral-200 text-xs font-semibold text-[#111116]"
            />
          </div>
        ) : (
          <p className="text-xs text-neutral-500 font-mono-num">
            Rentang aktif: <strong className="text-[#111116]">{range.startDate}</strong> —{' '}
            <strong className="text-[#111116]">{range.endDate}</strong>
          </p>
        )}
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const Tag = card.onClick ? 'button' : 'div';
          return (
            <Tag
              key={card.label}
              {...(card.onClick ? { type: 'button' as const, onClick: card.onClick } : {})}
              className={`rounded-2xl bg-white border border-neutral-200 p-4 sm:p-5 text-left flex items-start justify-between gap-3 ${
                card.onClick ? 'hover:border-[#D90429]/50 transition-colors cursor-pointer' : ''
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-neutral-500">{card.label}</p>
                <p
                  data-testid={card.testId}
                  className="mt-1.5 text-xl sm:text-2xl font-extrabold text-[#111116] font-mono-num truncate"
                >
                  {card.value}
                </p>
                <p className="mt-1 text-[11px] text-neutral-500 truncate">{card.sub}</p>
              </div>
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.accent}`}
              >
                <Icon className="w-5 h-5" />
              </div>
            </Tag>
          );
        })}
      </div>

      {/* Incoming Order Alert & Low Stock Alerts */}
      {(pendingOrders.length > 0 || lowStockItems.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {pendingOrders.length > 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-extrabold text-amber-900 uppercase tracking-wider">
                  Notifikasi Pesanan Masuk ({pendingOrders.length})
                </p>
                <p className="text-xs text-amber-800">
                  Pesanan terbaru dari <strong>{pendingOrders[0].customerName}</strong> (
                  {formatRupiah(pendingOrders[0].totalAmount)} via {pendingOrders[0].channel})
                  sedang menunggu konfirmasi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('orders')}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-900 text-white text-xs font-bold hover:bg-amber-950 shrink-0 cursor-pointer"
              >
                Proses Pesanan
              </button>
            </div>
          )}

          {lowStockItems.length > 0 && (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-extrabold text-[#D90429] uppercase tracking-wider flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Peringatan Stok ({lowStockItems.length} Menu)</span>
                </p>
                <p className="text-xs text-red-900">
                  Menu menipis/habis:{' '}
                  <strong>
                    {lowStockItems
                      .slice(0, 3)
                      .map((m) => `${m.name} (${m.stockQuantity ?? 0})`)
                      .join(', ')}
                  </strong>
                  {lowStockItems.length > 3 ? ' dan lainnya' : ''}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('stock')}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#D90429] text-white text-xs font-bold hover:bg-[#B80322] shrink-0 cursor-pointer"
              >
                Kelola Stok
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Charts + Channel Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 rounded-2xl bg-white border border-neutral-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[#111116]">
                Grafik Penjualan &amp; Tren Pesanan
              </h2>
              <p className="text-xs text-neutral-500">
                Dihitung otomatis dari transaksi non-batal pada periode terpilih
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-neutral-200 p-0.5 bg-neutral-50">
              <button
                type="button"
                onClick={() => setChartMetric('revenue')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                  chartMetric === 'revenue'
                    ? 'bg-[#111116] text-white'
                    : 'text-neutral-600 hover:text-[#111116]'
                }`}
              >
                Pendapatan (Rp)
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('orders')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                  chartMetric === 'orders'
                    ? 'bg-[#111116] text-white'
                    : 'text-neutral-600 hover:text-[#111116]'
                }`}
              >
                Jumlah Pesanan
              </button>
            </div>
          </div>

          <InteractiveBarChart
            data={series}
            metric={chartMetric}
            barColor={chartMetric === 'revenue' ? '#D90429' : '#111116'}
            title={
              chartMetric === 'revenue'
                ? 'Grafik Omzet Penjualan Harian/Bulanan'
                : 'Grafik Volume Pesanan Harian/Bulanan'
            }
          />
        </div>

        <div className="xl:col-span-4 rounded-2xl bg-white border border-neutral-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#111116]">Saluran Penjualan</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="text-xs font-bold text-[#D90429] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              <span>Analisis</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {timeAndChannels.byChannel.map((ch) => {
              const pct =
                kpis.periodRevenue > 0
                  ? Math.round((ch.revenue / kpis.periodRevenue) * 100)
                  : 0;
              return (
                <div
                  key={ch.channel}
                  className="p-3 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <ChannelBadge channel={ch.channel} />
                    <span className="text-xs font-bold text-[#111116] font-mono-num">
                      {formatRupiah(ch.revenue)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-neutral-200 overflow-hidden">
                    <div
                      className="h-full bg-[#D90429]"
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-neutral-500 font-mono-num">
                    <span>{ch.orders} pesanan</span>
                    <span>{pct}% kontribusi</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Grid: Top Products, Recent Transactions, Business Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 rounded-2xl bg-white border border-neutral-200 p-5 space-y-3.5">
          <h2 className="text-base font-extrabold text-[#111116]">Produk Paling Laris</h2>
          {productPerf.topProducts.length === 0 ? (
            <p className="text-xs text-neutral-500 py-6 text-center">
              Belum ada produk terjual pada rentang tanggal ini.
            </p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {productPerf.topProducts.slice(0, 5).map((item, idx) => (
                <div key={item.key} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-neutral-100 text-xs font-extrabold text-[#111116] flex items-center justify-center shrink-0 font-mono-num">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#111116] truncate">{item.name}</p>
                      <p className="text-[11px] text-neutral-500 truncate">{item.category}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-extrabold text-[#111116] font-mono-num">
                      {item.qtySold} pcs
                    </p>
                    <p className="text-[11px] text-neutral-500 font-mono-num">
                      {formatRupiah(item.revenue)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white border border-neutral-200 p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#111116]">Transaksi Terbaru</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('transactions')}
              className="text-xs font-bold text-[#D90429] hover:underline cursor-pointer"
            >
              Lihat Semua
            </button>
          </div>
          {recentTransactions.length === 0 ? (
            <p className="text-xs text-neutral-500 py-6 text-center">
              Belum ada transaksi tercatat.
            </p>
          ) : (
            <div className="divide-y divide-neutral-100">
              {recentTransactions.map((trx) => {
                const linkedOrder = workspace.orders.find((o) => o.id === trx.orderId);
                return (
                  <div key={trx.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-extrabold text-[#111116] font-mono-num">
                          {trx.orderId}
                        </span>
                        <ChannelBadge channel={trx.channel} />
                      </div>
                      <p className="text-xs text-neutral-600 truncate mt-0.5">
                        {trx.customerName} &bull; {trx.paymentMethod}
                      </p>
                    </div>
                    <div className="text-right shrink-0 space-y-1">
                      <p className="text-xs font-extrabold text-[#111116] font-mono-num">
                        {formatRupiah(trx.amount)}
                      </p>
                      <div className="flex justify-end">
                        {linkedOrder ? (
                          <OrderStatusBadge status={linkedOrder.status} />
                        ) : (
                          <PaymentStatusBadge status={trx.paymentStatus} />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-3 rounded-2xl bg-white border border-neutral-200 p-5 space-y-3.5">
          <h2 className="text-base font-extrabold text-[#111116]">Ringkasan Aktivitas</h2>
          <div className="space-y-3">
            {recentActivities.length === 0 ? (
              <p className="text-xs text-neutral-500">Belum ada aktivitas.</p>
            ) : (
              recentActivities.map((act) => (
                <div
                  key={act.id}
                  className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200/80 space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-[#D90429]">{act.action}</span>
                    <span className="text-neutral-400 font-mono-num">
                      {formatDateTimeId(act.createdAt).split(',')[1] ?? ''}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-700 leading-snug">{act.detail}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
