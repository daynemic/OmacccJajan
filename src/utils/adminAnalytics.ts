import type {
  ExpenseRecord,
  MenuItem,
  OrderRecord,
  SalesChannel,
  TransactionRecord,
} from '../types/store.ts';
import { formatRupiah } from './calculations.ts';

export type PeriodPreset = 'today' | 'week' | 'month' | 'year' | 'custom';

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

export function toLocalDateKey(input: Date | string): string {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return input;
  }
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function resolvePeriodRange(
  preset: PeriodPreset,
  customStart?: string,
  customEnd?: string,
  now = new Date()
): DateRange {
  const todayKey = toLocalDateKey(now);
  if (preset === 'today') {
    return { startDate: todayKey, endDate: todayKey };
  }
  if (preset === 'week') {
    const d = new Date(now);
    const day = d.getDay(); // 0=Sun..6=Sat
    const diffToMon = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diffToMon);
    const mon = toLocalDateKey(d);
    const sunD = new Date(d);
    sunD.setDate(d.getDate() + 6);
    return { startDate: mon, endDate: toLocalDateKey(sunD) };
  }
  if (preset === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { startDate: toLocalDateKey(start), endDate: toLocalDateKey(end) };
  }
  if (preset === 'year') {
    return {
      startDate: `${now.getFullYear()}-01-01`,
      endDate: `${now.getFullYear()}-12-31`,
    };
  }
  const s = customStart && /^\d{4}-\d{2}-\d{2}$/.test(customStart) ? customStart : todayKey;
  const e = customEnd && /^\d{4}-\d{2}-\d{2}$/.test(customEnd) ? customEnd : s;
  return s <= e ? { startDate: s, endDate: e } : { startDate: e, endDate: s };
}

export function isOrderRevenueEligible(order: OrderRecord): boolean {
  if (order.status === 'Dibatalkan') return false;
  if (order.paymentStatus === 'Gagal' || order.paymentStatus === 'Refund') return false;
  return true;
}

export function isTransactionPaid(tx: TransactionRecord): boolean {
  return tx.paymentStatus === 'Berhasil';
}

export function filterOrdersByRange(orders: OrderRecord[], range: DateRange): OrderRecord[] {
  return orders.filter((o) => {
    const key = toLocalDateKey(o.createdAt);
    return key >= range.startDate && key <= range.endDate;
  });
}

export function filterExpensesByRange(
  expenses: ExpenseRecord[],
  range: DateRange
): ExpenseRecord[] {
  return expenses.filter((e) => e.date >= range.startDate && e.date <= range.endDate);
}

export interface DashboardKPIs {
  todayRevenue: number;
  monthRevenue: number;
  periodRevenue: number;
  validTransactionCount: number;
  totalOrdersCount: number;
  pendingConfirmationCount: number;
  inProgressCount: number;
  completedCount: number;
  activeMenuCount: number;
}

export function computeDashboardKPIs(
  orders: OrderRecord[],
  menuItems: MenuItem[],
  range: DateRange,
  now = new Date()
): DashboardKPIs {
  const todayRange = resolvePeriodRange('today', undefined, undefined, now);
  const monthRange = resolvePeriodRange('month', undefined, undefined, now);

  const todayOrders = filterOrdersByRange(orders, todayRange);
  const monthOrders = filterOrdersByRange(orders, monthRange);
  const periodOrders = filterOrdersByRange(orders, range);

  const sumEligible = (list: OrderRecord[]) =>
    list.reduce((acc, o) => (isOrderRevenueEligible(o) ? acc + o.totalAmount : acc), 0);

  return {
    todayRevenue: sumEligible(todayOrders),
    monthRevenue: sumEligible(monthOrders),
    periodRevenue: sumEligible(periodOrders),
    validTransactionCount: periodOrders.filter(isOrderRevenueEligible).length,
    totalOrdersCount: periodOrders.length,
    pendingConfirmationCount: orders.filter((o) => o.status === 'Menunggu konfirmasi').length,
    inProgressCount: orders.filter(
      (o) =>
        o.status === 'Dikonfirmasi' ||
        o.status === 'Sedang diproses' ||
        o.status === 'Siap diambil'
    ).length,
    completedCount: periodOrders.filter((o) => o.status === 'Selesai').length,
    activeMenuCount: menuItems.filter(
      (m) => m.isActive !== false && m.stock === 'Tersedia'
    ).length,
  };
}

export interface ChartPoint {
  label: string;
  revenue: number;
  orders: number;
}

export function buildDailySeriesForRange(
  orders: OrderRecord[],
  range: DateRange
): ChartPoint[] {
  const start = new Date(`${range.startDate}T00:00:00`);
  const end = new Date(`${range.endDate}T00:00:00`);
  const points: ChartPoint[] = [];

  const maxDays = 31;
  const diffDays = Math.max(
    1,
    Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1
  );

  if (diffDays > maxDays) {
    // Group by YYYY-MM
    const map = new Map<string, ChartPoint>();
    for (const o of filterOrdersByRange(orders, range)) {
      const monthKey = toLocalDateKey(o.createdAt).slice(0, 7);
      const curr = map.get(monthKey) ?? { label: monthKey, revenue: 0, orders: 0 };
      if (isOrderRevenueEligible(o)) curr.revenue += o.totalAmount;
      if (o.status !== 'Dibatalkan') curr.orders += 1;
      map.set(monthKey, curr);
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }

  for (let i = 0; i < diffDays; i++) {
    const cur = new Date(start);
    cur.setDate(start.getDate() + i);
    const key = toLocalDateKey(cur);
    const dayOrders = orders.filter((o) => toLocalDateKey(o.createdAt) === key);
    points.push({
      label: `${key.slice(8, 10)}/${key.slice(5, 7)}`,
      revenue: dayOrders.reduce(
        (s, o) => (isOrderRevenueEligible(o) ? s + o.totalAmount : s),
        0
      ),
      orders: dayOrders.filter((o) => o.status !== 'Dibatalkan').length,
    });
  }
  return points;
}

export function buildWeeklyMonToSunSeries(
  orders: OrderRecord[],
  referenceDate = new Date()
): { range: DateRange; points: ChartPoint[]; totalRevenue: number; totalOrders: number } {
  const range = resolvePeriodRange('week', undefined, undefined, referenceDate);
  const start = new Date(`${range.startDate}T00:00:00`);
  const dayNames = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  const points: ChartPoint[] = [];

  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = toLocalDateKey(d);
    const dayOrders = orders.filter((o) => toLocalDateKey(o.createdAt) === key);
    points.push({
      label: `${dayNames[i]} (${key.slice(8, 10)})`,
      revenue: dayOrders.reduce(
        (s, o) => (isOrderRevenueEligible(o) ? s + o.totalAmount : s),
        0
      ),
      orders: dayOrders.filter((o) => o.status !== 'Dibatalkan').length,
    });
  }

  return {
    range,
    points,
    totalRevenue: points.reduce((s, p) => s + p.revenue, 0),
    totalOrders: points.reduce((s, p) => s + p.orders, 0),
  };
}

export function buildMonthlyDaySeries(
  orders: OrderRecord[],
  year: number,
  month1To12: number
): {
  points: ChartPoint[];
  totalRevenue: number;
  prevMonthRevenue: number;
  growthPct: number | null;
} {
  const daysInMonth = new Date(year, month1To12, 0).getDate();
  const ym = `${year}-${String(month1To12).padStart(2, '0')}`;
  const points: ChartPoint[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${ym}-${String(day).padStart(2, '0')}`;
    const dayOrders = orders.filter((o) => toLocalDateKey(o.createdAt) === key);
    points.push({
      label: String(day),
      revenue: dayOrders.reduce(
        (s, o) => (isOrderRevenueEligible(o) ? s + o.totalAmount : s),
        0
      ),
      orders: dayOrders.filter((o) => o.status !== 'Dibatalkan').length,
    });
  }

  const prevMonthDate = new Date(year, month1To12 - 2, 1);
  const prevYm = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;
  const prevMonthRevenue = orders
    .filter((o) => toLocalDateKey(o.createdAt).startsWith(prevYm) && isOrderRevenueEligible(o))
    .reduce((s, o) => s + o.totalAmount, 0);

  const totalRevenue = points.reduce((s, p) => s + p.revenue, 0);
  const growthPct =
    prevMonthRevenue > 0
      ? Math.round(((totalRevenue - prevMonthRevenue) / prevMonthRevenue) * 1000) / 10
      : null;

  return { points, totalRevenue, prevMonthRevenue, growthPct };
}

export function buildYearlyMonthSeries(
  orders: OrderRecord[],
  year: number
): { points: ChartPoint[]; totalRevenue: number; totalOrders: number } {
  const monthNames = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];

  const points: ChartPoint[] = monthNames.map((label, idx) => {
    const prefix = `${year}-${String(idx + 1).padStart(2, '0')}`;
    const monthOrders = orders.filter((o) => toLocalDateKey(o.createdAt).startsWith(prefix));
    return {
      label,
      revenue: monthOrders.reduce(
        (s, o) => (isOrderRevenueEligible(o) ? s + o.totalAmount : s),
        0
      ),
      orders: monthOrders.filter((o) => o.status !== 'Dibatalkan').length,
    };
  });

  return {
    points,
    totalRevenue: points.reduce((s, p) => s + p.revenue, 0),
    totalOrders: points.reduce((s, p) => s + p.orders, 0),
  };
}

export interface ProductPerformance {
  key: string;
  name: string;
  category: string;
  qtySold: number;
  revenue: number;
  hppTotal: number;
}

export function analyzeProducts(
  orders: OrderRecord[],
  menuItems: MenuItem[],
  range?: DateRange
): {
  topProducts: ProductPerformance[];
  lowInterestProducts: ProductPerformance[];
  allSold: ProductPerformance[];
} {
  const scoped = range ? filterOrdersByRange(orders, range) : orders;
  const map = new Map<string, ProductPerformance>();

  for (const m of menuItems) {
    if (m.isActive === false) continue;
    map.set(m.name, {
      key: m.id,
      name: m.name,
      category: m.category,
      qtySold: 0,
      revenue: 0,
      hppTotal: 0,
    });
  }

  for (const order of scoped) {
    if (!isOrderRevenueEligible(order)) continue;
    for (const item of order.items) {
      const existing = map.get(item.name) ?? {
        key: item.menuItemId ?? item.name,
        name: item.name,
        category: item.category,
        qtySold: 0,
        revenue: 0,
        hppTotal: 0,
      };
      existing.qtySold += item.quantity;
      existing.revenue += item.subtotal;
      existing.hppTotal += item.costPrice * item.quantity;
      map.set(item.name, existing);
    }
  }

  const all = Array.from(map.values());
  const allSold = all
    .filter((p) => p.qtySold > 0)
    .sort((a, b) => b.qtySold - a.qtySold || b.revenue - a.revenue);
  const topProducts = allSold.slice(0, 6);
  const lowInterestProducts = [...all]
    .sort((a, b) => a.qtySold - b.qtySold || a.revenue - b.revenue)
    .slice(0, 6);

  return { topProducts, lowInterestProducts, allSold };
}

export interface TimeAnalyticsSummary {
  peakDayName: string;
  peakDayRevenue: number;
  peakHourLabel: string;
  peakHourOrders: number;
  byChannel: Array<{ channel: SalesChannel; orders: number; revenue: number }>;
  hourlyDistribution: Array<{ hour: string; orders: number; revenue: number }>;
}

export function analyzeTimeAndChannels(
  orders: OrderRecord[],
  range?: DateRange
): TimeAnalyticsSummary {
  const scoped = (range ? filterOrdersByRange(orders, range) : orders).filter(
    isOrderRevenueEligible
  );

  const dayLabels = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const dayRev = new Array(7).fill(0) as number[];
  const hourCounts = new Map<number, { orders: number; revenue: number }>();
  const channelMap = new Map<SalesChannel, { orders: number; revenue: number }>([
    ['Website', { orders: 0, revenue: 0 }],
    ['WhatsApp', { orders: 0, revenue: 0 }],
    ['Pembelian langsung', { orders: 0, revenue: 0 }],
    ['Maxim', { orders: 0, revenue: 0 }],
  ]);

  for (const o of scoped) {
    const d = new Date(o.createdAt);
    if (!Number.isNaN(d.getTime())) {
      dayRev[d.getDay()] += o.totalAmount;
      const h = d.getHours();
      const prevH = hourCounts.get(h) ?? { orders: 0, revenue: 0 };
      prevH.orders += 1;
      prevH.revenue += o.totalAmount;
      hourCounts.set(h, prevH);
    }
    const ch = channelMap.get(o.channel) ?? { orders: 0, revenue: 0 };
    ch.orders += 1;
    ch.revenue += o.totalAmount;
    channelMap.set(o.channel, ch);
  }

  let bestDayIdx = 0;
  for (let i = 1; i < 7; i++) {
    if (dayRev[i] > dayRev[bestDayIdx]) bestDayIdx = i;
  }

  let bestHour = -1;
  let bestHourOrders = 0;
  for (const [h, stat] of hourCounts.entries()) {
    if (stat.orders > bestHourOrders) {
      bestHourOrders = stat.orders;
      bestHour = h;
    }
  }

  const hourlyDistribution = Array.from({ length: 12 }, (_, idx) => {
    const h = 12 + idx; // 12:00 - 23:00 operational window
    const stat = hourCounts.get(h) ?? { orders: 0, revenue: 0 };
    return {
      hour: `${String(h).padStart(2, '0')}:00`,
      orders: stat.orders,
      revenue: stat.revenue,
    };
  });

  return {
    peakDayName: dayRev[bestDayIdx] > 0 ? dayLabels[bestDayIdx] : 'Belum ada data',
    peakDayRevenue: dayRev[bestDayIdx],
    peakHourLabel:
      bestHour >= 0
        ? `${String(bestHour).padStart(2, '0')}:00 – ${String(bestHour).padStart(2, '0')}:59 WIB`
        : 'Belum ada data',
    peakHourOrders: bestHourOrders,
    byChannel: Array.from(channelMap.entries()).map(([channel, stat]) => ({
      channel,
      orders: stat.orders,
      revenue: stat.revenue,
    })),
    hourlyDistribution,
  };
}

export interface ProfitSummary {
  grossRevenue: number;
  totalHpp: number;
  grossProfit: number;
  totalExpenses: number;
  netProfitEstimate: number;
  validOrderCount: number;
  averageOrderValue: number;
}

export function computeProfitAndLoss(
  orders: OrderRecord[],
  expenses: ExpenseRecord[],
  range?: DateRange
): ProfitSummary {
  const scopedOrders = (range ? filterOrdersByRange(orders, range) : orders).filter(
    isOrderRevenueEligible
  );
  const scopedExpenses = range ? filterExpensesByRange(expenses, range) : expenses;

  const grossRevenue = scopedOrders.reduce((s, o) => s + o.totalAmount, 0);
  const totalHpp = scopedOrders.reduce(
    (s, o) =>
      s + o.items.reduce((itemSum, it) => itemSum + it.costPrice * it.quantity, 0),
    0
  );
  const grossProfit = grossRevenue - totalHpp;
  const totalExpenses = scopedExpenses.reduce((s, e) => s + e.amount, 0);
  const netProfitEstimate = grossProfit - totalExpenses;
  const validOrderCount = scopedOrders.length;
  const averageOrderValue =
    validOrderCount > 0 ? Math.round(grossRevenue / validOrderCount) : 0;

  return {
    grossRevenue,
    totalHpp,
    grossProfit,
    totalExpenses,
    netProfitEstimate,
    validOrderCount,
    averageOrderValue,
  };
}

export function generateSalesInsights(
  orders: OrderRecord[],
  menuItems: MenuItem[],
  expenses: ExpenseRecord[],
  range: DateRange
): string[] {
  const insights: string[] = [];
  const pnl = computeProfitAndLoss(orders, expenses, range);
  const products = analyzeProducts(orders, menuItems, range);
  const timeSummary = analyzeTimeAndChannels(orders, range);

  if (pnl.validOrderCount === 0) {
    return [
      'Belum ada transaksi valid pada rentang tanggal ini. Catat pesanan baru atau ubah rentang filter tanggal untuk melihat insight bisnis.',
    ];
  }

  insights.push(
    `Total ${pnl.validOrderCount} transaksi valid menghasilkan omzet ${formatRupiah(
      pnl.grossRevenue
    )} dengan rata-rata nilai transaksi (AOV) ${formatRupiah(pnl.averageOrderValue)}.`
  );

  if (products.topProducts.length > 0) {
    const top = products.topProducts[0];
    insights.push(
      `Produk terlaris adalah "${top.name}" (${top.qtySold} porsi terjual, kontribusi ${formatRupiah(
        top.revenue
      )}).`
    );
  }

  if (timeSummary.peakHourOrders > 0) {
    insights.push(
      `Hari paling ramai tercatat pada ${timeSummary.peakDayName} (${formatRupiah(
        timeSummary.peakDayRevenue
      )}) dengan jam puncak sekitar ${timeSummary.peakHourLabel}.`
    );
  }

  const activeChannels = timeSummary.byChannel
    .filter((c) => c.orders > 0)
    .sort((a, b) => b.revenue - a.revenue);
  if (activeChannels.length > 0) {
    const topCh = activeChannels[0];
    insights.push(
      `Saluran "${topCh.channel}" menyumbang omzet tertinggi (${formatRupiah(
        topCh.revenue
      )} dari ${topCh.orders} pesanan).`
    );
  }

  const marginPct =
    pnl.grossRevenue > 0
      ? Math.round((pnl.netProfitEstimate / pnl.grossRevenue) * 100)
      : 0;
  insights.push(
    `Setelah dikurangi HPP (${formatRupiah(pnl.totalHpp)}) dan biaya operasional (${formatRupiah(
      pnl.totalExpenses
    )}), estimasi laba bersih tercatat ${formatRupiah(
      Math.max(0, pnl.netProfitEstimate)
    )} (${marginPct}% margin).`
  );

  return insights;
}

export interface AggregatedCustomer {
  key: string;
  name: string;
  phone?: string;
  transactionCount: number;
  totalSpent: number;
  lastTransactionAt: string;
  orders: OrderRecord[];
}

export function aggregateCustomers(
  orders: OrderRecord[],
  directoryCustomers: Array<{ id: string; name: string; phone?: string; createdAt: string }>
): AggregatedCustomer[] {
  const map = new Map<string, AggregatedCustomer>();

  const makeKey = (name: string, phone?: string) => {
    const cleanPhone = (phone ?? '').replace(/\D/g, '');
    if (cleanPhone.length >= 8) return `ph:${cleanPhone}`;
    return `nm:${name.trim().toLowerCase()}`;
  };

  for (const c of directoryCustomers) {
    const key = makeKey(c.name, c.phone);
    if (!map.has(key)) {
      map.set(key, {
        key,
        name: c.name,
        phone: c.phone,
        transactionCount: 0,
        totalSpent: 0,
        lastTransactionAt: c.createdAt,
        orders: [],
      });
    }
  }

  for (const o of orders) {
    const key = makeKey(o.customerName, o.customerPhone);
    const curr = map.get(key) ?? {
      key,
      name: o.customerName,
      phone: o.customerPhone,
      transactionCount: 0,
      totalSpent: 0,
      lastTransactionAt: o.createdAt,
      orders: [],
    };
    if (!curr.phone && o.customerPhone) curr.phone = o.customerPhone;
    curr.orders.push(o);
    if (isOrderRevenueEligible(o)) {
      curr.transactionCount += 1;
      curr.totalSpent += o.totalAmount;
    }
    if (o.createdAt > curr.lastTransactionAt) {
      curr.lastTransactionAt = o.createdAt;
    }
    map.set(key, curr);
  }

  return Array.from(map.values())
    .map((c) => ({
      ...c,
      orders: c.orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    }))
    .sort((a, b) => b.totalSpent - a.totalSpent || b.transactionCount - a.transactionCount);
}

function escapeXml(val: string | number): string {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates an Excel-compatible SpreadsheetML 2003 XML (.xls) workbook with two structured sheets
 * (Rekap Penjualan & Detail Pesanan) so Microsoft Excel / LibreOffice / Google Sheets opens columns cleanly.
 */
export function buildSalesReportExcelXml(params: {
  title: string;
  periodLabel: string;
  series: ChartPoint[];
  orders: OrderRecord[];
  pnl: ProfitSummary;
}): string {
  const { title, periodLabel, series, orders, pnl } = params;

  const summaryRows = [
    ['Laporan', title],
    ['Periode', periodLabel],
    ['Total Omzet Valid (Rp)', pnl.grossRevenue],
    ['Total Transaksi Valid', pnl.validOrderCount],
    ['Total HPP (Rp)', pnl.totalHpp],
    ['Laba Kotor (Rp)', pnl.grossProfit],
    ['Total Pengeluaran (Rp)', pnl.totalExpenses],
    ['Estimasi Laba Bersih (Rp)', pnl.netProfitEstimate],
  ];

  const renderRow = (cells: Array<string | number>, numericFromIndex = -1) =>
    `<Row>${cells
      .map((c, idx) => {
        const isNum =
          typeof c === 'number' || (numericFromIndex >= 0 && idx >= numericFromIndex);
        return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${escapeXml(c)}</Data></Cell>`;
      })
      .join('')}</Row>`;

  const sheet1Rows = [
    ...summaryRows.map((r) => renderRow(r, 1)),
    '<Row/>',
    renderRow(['Periode / Slot', 'Omzet (Rp)', 'Jumlah Transaksi']),
    ...series.map((p) => renderRow([p.label, p.revenue, p.orders], 1)),
  ].join('');

  const sheet2Header = renderRow([
    'ID Pesanan',
    'Tanggal',
    'Pelanggan',
    'Saluran',
    'Metode Bayar',
    'Status Pesanan',
    'Status Bayar',
    'Total (Rp)',
  ]);
  const sheet2Rows = orders
    .map((o) =>
      renderRow(
        [
          o.id,
          toLocalDateKey(o.createdAt),
          o.customerName,
          o.channel,
          o.paymentMethod,
          o.status,
          o.paymentStatus,
          o.totalAmount,
        ],
        7
      )
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="Rekap Penjualan">
    <Table>${sheet1Rows}</Table>
  </Worksheet>
  <Worksheet ss:Name="Detail Pesanan">
    <Table>${sheet2Header}${sheet2Rows}</Table>
  </Worksheet>
</Workbook>`;
}
