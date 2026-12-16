import { useEffect, useState } from 'react';
import { ShoppingBag, User, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateOrderTotals } from '../utils/calculations';

const NAV_SECTIONS = [
  { id: 'beranda', label: 'Beranda' },
  { id: 'makanan', label: 'Makanan' },
  { id: 'minuman', label: 'Minuman' },
  { id: 'indomie', label: 'Indomie' },
  { id: 'lounge', label: 'PACE PS' },
] as const;

export function Navbar() {
  const {
    store,
    cartItems,
    rentalBooking,
    setIsCartOpen,
    setIsLoginModalOpen,
    isAdminAuthenticated,
    navigateTo,
    activeRoute,
  } = useStore();

  const [activeSection, setActiveSection] = useState<string>('beranda');

  useEffect(() => {
    if (activeRoute !== 'home') return;

    const handleScroll = () => {
      const offset = window.innerWidth < 768 ? 140 : 110;
      let current: string = 'beranda';
      for (const sec of NAV_SECTIONS) {
        const el = document.getElementById(sec.id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= offset) {
            current = sec.id;
          }
        }
      }
      setActiveSection(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [activeRoute]);

  const { totalItemsCount } = calculateOrderTotals(
    cartItems,
    rentalBooking,
    store.rentalPackages
  );

  const handleProfileClick = () => {
    if (isAdminAuthenticated) {
      navigateTo('admin');
    } else {
      setIsLoginModalOpen(true);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FDF9F1]/95 backdrop-blur-md border-b border-[#E6E2DA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-6">
        {/* Brand Lockup matching Stitch Header */}
        <a
          href="#beranda"
          onClick={(e) => {
            setActiveSection('beranda');
            if (activeRoute === 'admin') {
              e.preventDefault();
              navigateTo('home');
            }
          }}
          className="flex items-center gap-2.5 min-w-0 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D90429] rounded-xl"
        >
          <img
            src="/assets/aistudio/logo_b903c6f0.webp"
            alt="Logo O'Mac Jajan"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-[#E6E2DA] shrink-0 bg-white"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-[#D90429] whitespace-nowrap leading-none">
                {store.settings.storeName}
              </span>
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide bg-[#1C1C17] text-white whitespace-nowrap shrink-0">
                PACE BOX
              </span>
            </div>
            <p className="text-[11px] font-medium text-[#5D3F3D] leading-tight mt-0.5 whitespace-nowrap">
              Jajan &amp; Play &bull; Beranda
            </p>
          </div>
        </a>

        {/* Desktop Nav Links */}
        {activeRoute === 'home' && (
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#5D3F3D]"
          >
            {NAV_SECTIONS.map((sec) => {
              const isActive = activeSection === sec.id;
              return (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  onClick={() => setActiveSection(sec.id)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-[#D90429] font-bold'
                      : 'hover:text-[#D90429]'
                  }`}
                >
                  {sec.label}
                </a>
              );
            })}
          </nav>
        )}

        {/* Right Controls: Warm Cart Button + Crimson Circular Admin Profile */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label={`Buka keranjang belanja (${totalItemsCount} item)`}
            data-testid="cart-button"
            className="relative inline-flex items-center justify-center h-10 sm:h-11 px-3 sm:px-3.5 rounded-2xl bg-[#F7F3EB] hover:bg-[#ECE8E0] border border-[#E6E2DA] text-[#1C1C17] transition-colors font-bold text-sm gap-2 cursor-pointer"
          >
            <ShoppingBag className="w-5 h-5 text-[#1C1C17] shrink-0" />
            <span className="hidden sm:inline whitespace-nowrap">Keranjang</span>
            <span
              data-testid="cart-count"
              className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-extrabold bg-[#D90429] text-white tabular-nums"
            >
              {totalItemsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={handleProfileClick}
            aria-label={
              isAdminAuthenticated ? 'Buka Dashboard Admin' : 'Login Admin'
            }
            data-testid="admin-profile-button"
            className={`inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-3 sm:px-3.5 rounded-2xl transition-colors cursor-pointer shrink-0 shadow-xs text-xs sm:text-sm font-bold whitespace-nowrap ${
              isAdminAuthenticated
                ? 'bg-[#1C1C17] text-white hover:bg-[#31302B]'
                : 'bg-[#AC001E] text-white hover:bg-[#8E0018]'
            }`}
          >
            {isAdminAuthenticated ? (
              <ShieldCheck className="w-4 h-4 shrink-0" />
            ) : (
              <User className="w-4 h-4 shrink-0" />
            )}
            <span className="hidden sm:inline">
              {isAdminAuthenticated ? 'Dashboard' : 'Admin'}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Section Filter Nav Bar */}
      {activeRoute === 'home' && (
        <nav
          aria-label="Navigasi filter mobile"
          data-testid="mobile-nav-filters"
          className="md:hidden border-t border-[#ECE8E0]/80 bg-[#FDF9F1]"
        >
          <div className="max-w-7xl mx-auto px-3 py-1.5 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar">
            {NAV_SECTIONS.map((sec) => {
              const isActive = activeSection === sec.id;
              return (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  onClick={() => setActiveSection(sec.id)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`inline-flex items-center justify-center min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#FFEAE8] text-[#D90429]'
                      : 'text-[#5D3F3D] hover:text-[#D90429] hover:bg-[#F7F3EB]'
                  }`}
                >
                  {sec.label}
                </a>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
