import { useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Boxes,
  Check,
  CreditCard,
  FileBarChart2,
  FolderKanban,
  Gamepad2,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Users,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRupiah } from '../utils/calculations';
import { AnalyticsInsightsView } from './admin/AnalyticsInsightsView';
import { RoleBadge } from './admin/AdminShared';
import { AdminSettingsView } from './admin/AdminSettingsView';
import { CategoryManagementView } from './admin/CategoryManagementView';
import { CustomersView } from './admin/CustomersView';
import { DashboardOverviewView } from './admin/DashboardOverviewView';
import { ExpensesProfitView } from './admin/ExpensesProfitView';
import { MenuManagementView } from './admin/MenuManagementView';
import { OrdersManagementView } from './admin/OrdersManagementView';
import { PromosView } from './admin/PromosView';
import { RentalScheduleView } from './admin/RentalScheduleView';
import { SalesReportsView } from './admin/SalesReportsView';
import { StockManagementView } from './admin/StockManagementView';
import { TransactionsView } from './admin/TransactionsView';
import { WebsiteContentView } from './admin/WebsiteContentView';

export type AdminSection =
  | 'overview'
  | 'menu'
  | 'categories'
  | 'orders'
  | 'stock'
  | 'customers'
  | 'transactions'
  | 'analytics'
  | 'reports'
  | 'promos'
  | 'content'
  | 'expenses'
  | 'rental'
  | 'settings';

interface NavGroup {
  group: string;
  items: Array<{
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeCount?: number;
  }>;
}

export function AdminDashboard() {
  const {
    store,
    workspace,
    adminUsername,
    adminRole,
    navigateTo,
    logoutAdmin,
  } = useStore();

  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [errorToastMsg, setErrorToastMsg] = useState('');

  const showToast = (msg: string) => {
    setErrorToastMsg('');
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? '' : curr));
    }, 3000);
  };

  const showErrorToast = (msg: string) => {
    setToastMsg('');
    setErrorToastMsg(msg);
    window.setTimeout(() => {
      setErrorToastMsg((curr) => (curr === msg ? '' : curr));
    }, 4000);
  };

  const pendingOrders = workspace.orders.filter(
    (o) => o.status === 'Menunggu konfirmasi'
  );
  const lowStockMenus = store.menuItems.filter((m) => {
    const qty = m.stockQuantity ?? 0;
    const th = m.lowStockThreshold ?? 5;
    return m.stock === 'Habis' || qty <= th;
  });
  const totalNotifications = pendingOrders.length + lowStockMenus.length;

  const navGroups: NavGroup[] = [
    {
      group: 'Ringkasan',
      items: [{ id: 'overview', label: 'Dashboard Utama', icon: LayoutDashboard }],
    },
    {
      group: 'Katalog & Stok',
      items: [
        { id: 'menu', label: 'Manajemen Menu', icon: Utensils },
        { id: 'categories', label: 'Manajemen Kategori', icon: FolderKanban },
        {
          id: 'stock',
          label: 'Manajemen Stok',
          icon: Boxes,
          badgeCount: lowStockMenus.length,
        },
        { id: 'promos', label: 'Promosi & Diskon', icon: Tag },
      ],
    },
    {
      group: 'Penjualan & Pelanggan',
      items: [
        {
          id: 'orders',
          label: 'Manajemen Pesanan',
          icon: ShoppingBag,
          badgeCount: pendingOrders.length,
        },
        { id: 'transactions', label: 'Transaksi & Bayar', icon: CreditCard },
        { id: 'customers', label: 'Manajemen Pelanggan', icon: Users },
        { id: 'rental', label: 'Rental PACE PS BOX', icon: Gamepad2 },
      ],
    },
    {
      group: 'Analisis & Keuangan',
      items: [
        { id: 'analytics', label: 'Analisis Penjualan', icon: BarChart3 },
        { id: 'reports', label: 'Rekap & Ekspor', icon: FileBarChart2 },
        { id: 'expenses', label: 'Pengeluaran & Laba', icon: Wallet },
      ],
    },
    {
      group: 'Konfigurasi',
      items: [
        { id: 'content', label: 'Konten Website', icon: Globe },
        { id: 'settings', label: 'Pengaturan Admin', icon: ShieldCheck },
      ],
    },
  ];

  const sectionTitles: Record<AdminSection, string> = {
    overview: 'Dashboard Utama',
    menu: 'Manajemen Menu Produk',
    categories: 'Manajemen Kategori',
    orders: 'Manajemen Pesanan & Saluran',
    stock: 'Manajemen Stok & Riwayat',
    customers: 'Direktori Pelanggan',
    transactions: 'Transaksi & Pembayaran',
    analytics: 'Insight & Analisis Penjualan',
    reports: 'Rekap Penjualan & Ekspor',
    promos: 'Promosi & Kode Voucher',
    content: 'Pengelolaan Konten Website',
    expenses: 'Pengeluaran & Laba Rugi',
    rental: 'Rental & Slot PACE PS BOX',
    settings: 'Pengaturan Admin & Hak Akses',
  };

  const selectSection = (id: AdminSection) => {
    setActiveSection(id);
    setMobileMenuOpen(false);
    setNotifOpen(false);
  };

  const sidebarContent = (
    <div className="h-full flex flex-col bg-[#111116] text-white">
      <div className="h-16 px-5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/assets/aistudio/logo_b903c6f0.webp"
            alt="Logo O'Mac Jajan"
            className="w-9 h-9 rounded-full object-cover border border-white/20 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-extrabold tracking-tight truncate">
              O&apos;Mac Jajan
            </p>
            <p className="text-[10px] font-bold uppercase tracking-widest text-red-400">
              Admin Panel
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Tutup navigasi"
          className="lg:hidden p-1.5 rounded-lg text-neutral-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav
        aria-label="Menu Sidebar Admin"
        className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
      >
        {navGroups.map((group) => (
          <div key={group.group} className="space-y-1">
            <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              {group.group}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSection(item.id)}
                  data-testid={`nav-${item.id}`}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#D90429] text-white'
                      : 'text-neutral-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badgeCount !== undefined && item.badgeCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold font-mono-num shrink-0 ${
                        isActive
                          ? 'bg-white text-[#D90429]'
                          : 'bg-[#D90429] text-white'
                      }`}
                    >
                      {item.badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3.5 border-t border-white/10 space-y-2 shrink-0">
        <div className="px-2 flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <p className="font-bold text-white truncate">@{adminUsername || 'admin'}</p>
            <p className="text-[11px] text-neutral-400">Sesi aktif</p>
          </div>
          <RoleBadge role={adminRole} />
        </div>
        <button
          type="button"
          onClick={logoutAdmin}
          data-testid="sidebar-logout-btn"
          className="w-full inline-flex items-center justify-center gap-1.5 min-h-[38px] rounded-xl bg-white/10 hover:bg-[#D90429] text-xs font-bold text-white transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F8FA] text-[#111116] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-neutral-200 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-68 max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-neutral-200 px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi admin"
              className="lg:hidden w-10 h-10 rounded-xl border border-neutral-200 flex items-center justify-center text-[#111116] hover:bg-neutral-50 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-[#111116] truncate">
                {sectionTitles[activeSection]}
              </h1>
              <p className="text-[11px] text-neutral-500 hidden sm:block truncate">
                Panel Operasional O&apos;Mac Jajan &amp; PACE PS BOX
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Notifikasi pesanan dan stok"
                className="relative w-10 h-10 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 flex items-center justify-center text-neutral-700 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {totalNotifications > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D90429] text-white text-[10px] font-extrabold flex items-center justify-center font-mono-num">
                    {totalNotifications}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-white border border-neutral-200 shadow-xl p-4 space-y-3 z-40">
                  <div className="flex items-center justify-between border-b border-neutral-100 pb-2">
                    <p className="text-xs font-extrabold text-[#111116]">
                      Notifikasi Operasional
                    </p>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-neutral-400 hover:text-neutral-700 cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>

                  {totalNotifications === 0 ? (
                    <p className="text-xs text-neutral-500 py-3 text-center">
                      Semua pesanan &amp; stok dalam kondisi aman.
                    </p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {pendingOrders.slice(0, 3).map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => selectSection('orders')}
                          className="w-full text-left p-2.5 rounded-xl bg-amber-50 border border-amber-200 hover:bg-amber-100 cursor-pointer"
                        >
                          <p className="font-bold text-amber-950">
                            Pesanan Masuk {o.id} ({o.channel})
                          </p>
                          <p className="text-[11px] text-amber-800">
                            {o.customerName} &bull; {formatRupiah(o.totalAmount)}
                          </p>
                        </button>
                      ))}
                      {lowStockMenus.slice(0, 3).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => selectSection('stock')}
                          className="w-full text-left p-2.5 rounded-xl bg-red-50 border border-red-200 hover:bg-red-100 cursor-pointer"
                        >
                          <p className="font-bold text-[#D90429]">
                            {m.stock === 'Habis' || (m.stockQuantity ?? 0) <= 0
                              ? 'Stok Habis'
                              : 'Stok Menipis'}
                            : {m.name}
                          </p>
                          <p className="text-[11px] text-red-900 font-mono-num">
                            Sisa stok: {m.stockQuantity ?? 0} porsi
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigateTo('home')}
              data-testid="back-to-store-btn"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-bold text-[#111116] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Lihat Website</span>
              <span className="sm:hidden">Web</span>
            </button>

            <button
              type="button"
              onClick={logoutAdmin}
              data-testid="admin-logout-btn"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-xs font-bold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-5">
          {toastMsg && (
            <div
              role="status"
              data-testid="admin-toast"
              className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-900 flex items-center gap-2 no-print"
            >
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{toastMsg}</span>
            </div>
          )}

          {errorToastMsg && (
            <div
              role="alert"
              data-testid="admin-error-toast"
              className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs sm:text-sm font-semibold text-[#D90429] flex items-center gap-2 no-print"
            >
              <X className="w-4 h-4 text-[#D90429] shrink-0" />
              <span>{errorToastMsg}</span>
            </div>
          )}

          {activeSection === 'overview' && (
            <DashboardOverviewView
              onNavigateTab={(target) => selectSection(target)}
            />
          )}
          {activeSection === 'menu' && (
            <MenuManagementView onToast={showToast} onError={showErrorToast} />
          )}
          {activeSection === 'categories' && (
            <CategoryManagementView onToast={showToast} onError={showErrorToast} />
          )}
          {activeSection === 'orders' && (
            <OrdersManagementView onToast={showToast} onError={showErrorToast} />
          )}
          {activeSection === 'stock' && (
            <StockManagementView onToast={showToast} onError={showErrorToast} />
          )}
          {activeSection === 'customers' && <CustomersView />}
          {activeSection === 'transactions' && (
            <TransactionsView onToast={showToast} onError={showErrorToast} />
          )}
          {activeSection === 'analytics' && <AnalyticsInsightsView />}
          {activeSection === 'reports' && <SalesReportsView onToast={showToast} />}
          {activeSection === 'promos' && (
            <PromosView onToast={showToast} onError={showErrorToast} />
          )}
          {activeSection === 'content' && (
            <WebsiteContentView onToast={showToast} onError={showErrorToast} />
          )}
          {activeSection === 'expenses' && (
            <ExpensesProfitView onToast={showToast} onError={showErrorToast} />
          )}
          {activeSection === 'rental' && (
            <RentalScheduleView onToast={showToast} onError={showErrorToast} />
          )}
          {activeSection === 'settings' && (
            <AdminSettingsView onToast={showToast} onError={showErrorToast} />
          )}
        </main>
      </div>
    </div>
  );
}
