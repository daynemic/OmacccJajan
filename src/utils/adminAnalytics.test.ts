import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateCustomers,
  analyzeProducts,
  analyzeTimeAndChannels,
  buildMonthlyDaySeries,
  buildSalesReportExcelXml,
  buildWeeklyMonToSunSeries,
  buildYearlyMonthSeries,
  computeDashboardKPIs,
  computeProfitAndLoss,
  generateSalesInsights,
  resolvePeriodRange,
} from './adminAnalytics.ts';
import { calculatePromoDiscount, getEffectiveMenuPrice } from './calculations.ts';
import {
  createInitialAdminOperationalData,
  INITIAL_MENU_ITEMS,
} from '../data/catalogData.ts';
import type { OrderRecord, PromoRecord } from '../types/store.ts';

test('getEffectiveMenuPrice & calculatePromoDiscount enforce dates, minPurchase, and active status', () => {
  const item = { ...INITIAL_MENU_ITEMS[0], price: 15000, promoPrice: 12000 };
  assert.equal(getEffectiveMenuPrice(item), 12000);

  const promo: PromoRecord = {
    id: 'p1',
    name: 'Mabar 10%',
    code: 'MABAR10',
    discountType: 'Persentase',
    discountValue: 10,
    minPurchase: 30000,
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    isActive: true,
  };

  assert.equal(calculatePromoDiscount(20000, promo, '2026-05-10').valid, false);
  const ok = calculatePromoDiscount(50000, promo, '2026-05-10');
  assert.equal(ok.valid, true);
  assert.equal(ok.discountAmount, 5000);
  assert.equal(
    calculatePromoDiscount(50000, { ...promo, isActive: false }, '2026-05-10').valid,
    false
  );
});

test('computeDashboardKPIs and computeProfitAndLoss exclude cancelled orders and distinguish omzet from net profit', () => {
  const fixedNow = new Date(2026, 4, 15, 19, 30, 0); // May 15, 2026
  const ops = createInitialAdminOperationalData(fixedNow);
  const monthRange = resolvePeriodRange('month', undefined, undefined, fixedNow);

  const kpis = computeDashboardKPIs(ops.orders, INITIAL_MENU_ITEMS, monthRange, fixedNow);
  assert.ok(kpis.todayRevenue > 0);
  assert.ok(kpis.monthRevenue >= kpis.todayRevenue);
  assert.equal(kpis.pendingConfirmationCount, 1);

  const pnl = computeProfitAndLoss(ops.orders, ops.expenses, monthRange);
  assert.ok(pnl.grossRevenue > pnl.grossProfit);
  assert.equal(pnl.grossProfit, pnl.grossRevenue - pnl.totalHpp);
  assert.equal(pnl.netProfitEstimate, pnl.grossProfit - pnl.totalExpenses);

  // Adding a cancelled order must not inflate revenue or HPP
  const cancelledOrder: OrderRecord = {
    ...ops.orders[0],
    id: 'ORD-CANCEL-1',
    totalAmount: 999000,
    status: 'Dibatalkan',
    paymentStatus: 'Gagal',
  };
  const pnlWithCancelled = computeProfitAndLoss(
    [cancelledOrder, ...ops.orders],
    ops.expenses,
    monthRange
  );
  assert.equal(pnlWithCancelled.grossRevenue, pnl.grossRevenue);
  assert.equal(pnlWithCancelled.validOrderCount, pnl.validOrderCount);
});

test('weekly Mon-Sun, monthly, yearly series and Excel XML export generate complete structured outputs', () => {
  const fixedNow = new Date(2026, 4, 15, 19, 30, 0);
  const ops = createInitialAdminOperationalData(fixedNow);
  const monthRange = resolvePeriodRange('month', undefined, undefined, fixedNow);

  const weekly = buildWeeklyMonToSunSeries(ops.orders, fixedNow);
  assert.equal(weekly.points.length, 7);
  assert.ok(weekly.points[0].label.startsWith('Sen'));
  assert.ok(weekly.points[6].label.startsWith('Min'));

  const monthly = buildMonthlyDaySeries(ops.orders, 2026, 5);
  assert.equal(monthly.points.length, 31);

  const yearly = buildYearlyMonthSeries(ops.orders, 2026);
  assert.equal(yearly.points.length, 12);
  assert.equal(yearly.points[0].label, 'Jan');
  assert.equal(yearly.points[11].label, 'Des');

  const prod = analyzeProducts(ops.orders, INITIAL_MENU_ITEMS, monthRange);
  assert.ok(prod.topProducts.length > 0);

  const timeCh = analyzeTimeAndChannels(ops.orders, monthRange);
  assert.equal(timeCh.hourlyDistribution.length, 12);
  assert.equal(timeCh.byChannel.length, 4);

  const insights = generateSalesInsights(ops.orders, INITIAL_MENU_ITEMS, ops.expenses, monthRange);
  assert.ok(insights.length >= 4);

  const customers = aggregateCustomers(ops.orders, ops.customers);
  assert.ok(customers.length >= 4);

  const pnl = computeProfitAndLoss(ops.orders, ops.expenses, monthRange);
  const xml = buildSalesReportExcelXml({
    title: 'Rekap Mei 2026',
    periodLabel: 'Mei 2026',
    series: monthly.points,
    orders: ops.orders,
    pnl,
  });
  assert.ok(xml.includes('<Workbook'));
  assert.ok(xml.includes('Rekap Penjualan'));
  assert.ok(xml.includes('Detail Pesanan'));
  assert.ok(xml.includes('ORD-2026-1001'));
});
