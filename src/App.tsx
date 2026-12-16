/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { QuickRecommendSection } from './components/QuickRecommendSection';
import { MenuCatalogSection } from './components/MenuCatalogSection';
import { PacePsLoungeSection } from './components/PacePsLoungeSection';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { AdminLoginModal } from './components/AdminLoginModal';

const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);

function AppShell() {
  const { activeRoute, isAdminAuthenticated } = useStore();

  if (activeRoute === 'admin') {
    if (!isAdminAuthenticated) {
      return <AdminLoginModal standalonePage />;
    }
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#111116] text-white flex items-center justify-center text-sm">
            Memuat Dashboard Admin...
          </div>
        }
      >
        <AdminDashboard />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FDF9F1] text-[#1C1C17]">
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <QuickRecommendSection />
        <MenuCatalogSection />
        <PacePsLoungeSection />
      </main>
      <Footer />
      <CartDrawer />
      <AdminLoginModal />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
