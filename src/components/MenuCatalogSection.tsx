import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Minus,
  Palette,
  Plus,
  Search,
  Sparkles,
  Soup,
  Utensils,
  X,
} from 'lucide-react';
import { MIX_PLATTER_COMPOSITION } from '../data/catalogData';
import { useStore } from '../context/StoreContext';
import type { DrinkSubCategory, IndomieType, MenuItem } from '../types/store';
import {
  filterMenuItems,
  formatRupiah,
  getEffectiveMenuPrice,
} from '../utils/calculations';
import { SafeImage } from './SafeImage';

const DRINK_FILTERS: Array<'Semua' | DrinkSubCategory> = [
  'Semua',
  'Latte & Kopi',
  'Teh & Segar',
  'Milky Smooth',
];

const DEFAULT_CATEGORY_NAMES = new Set([
  'Jajanan Krispi',
  'Minuman Dingin',
  'Menu Indomie',
]);

export function MenuCatalogSection() {
  const { store, cartItems, addToCart, updateCartQuantity } = useStore();
  const [drinkFilter, setDrinkFilter] = useState<'Semua' | DrinkSubCategory>('Semua');
  const [indomieTab, setIndomieTab] = useState<IndomieType>('Indomie Goreng');
  const [searchQuery, setSearchQuery] = useState('');

  const getCartQuantity = (menuItemId: string) =>
    cartItems.find((c) => c.menuItemId === menuItemId)?.quantity ?? 0;

  const activeCategoryMap = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const c of store.categories) {
      map.set(c.name, c.isActive);
    }
    return map;
  }, [store.categories]);

  const visibleMenuItems = useMemo(
    () =>
      store.menuItems.filter((m) => {
        if (m.isActive === false) return false;
        const catActive = activeCategoryMap.get(m.category);
        if (catActive === false) return false;
        return true;
      }),
    [store.menuItems, activeCategoryMap]
  );

  // Respect active state & sortOrder of categories managed in Admin Dashboard
  const orderedActiveCategories = useMemo(
    () =>
      [...store.categories]
        .filter((c) => c.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [store.categories]
  );

  const customCategories = useMemo(
    () => orderedActiveCategories.filter((c) => !DEFAULT_CATEGORY_NAMES.has(c.name)),
    [orderedActiveCategories]
  );

  const isCategoryActive = (name: string) => activeCategoryMap.get(name) !== false;

  const snackItems = useMemo(
    () => visibleMenuItems.filter((m) => m.category === 'Jajanan Krispi'),
    [visibleMenuItems]
  );
  const signaturePlatter =
    snackItems.find((m) => m.id === 'jajan-mix-platter') ?? snackItems[0];
  const extraSnacks = snackItems.filter((m) => m.id !== signaturePlatter?.id);

  const drinkItems = useMemo(() => {
    const allDrinks = visibleMenuItems.filter((m) => m.category === 'Minuman Dingin');
    return filterMenuItems(allDrinks, drinkFilter, '');
  }, [visibleMenuItems, drinkFilter]);

  const indomieItems = useMemo(() => {
    return visibleMenuItems.filter(
      (m) =>
        m.category === 'Menu Indomie' &&
        (m.subCategory ? m.subCategory === indomieTab : indomieTab === 'Indomie Goreng')
    );
  }, [visibleMenuItems, indomieTab]);

  const globalSearchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return filterMenuItems(visibleMenuItems, 'Semua', searchQuery);
  }, [visibleMenuItems, searchQuery]);

  const renderPriceLabel = (item: MenuItem, size: 'sm' | 'md' = 'md') => {
    const effective = getEffectiveMenuPrice(item);
    const hasPromo = effective < item.price;
    return (
      <div className="flex items-baseline gap-1.5 flex-wrap">
        <span
          className={`${
            size === 'md' ? 'text-sm sm:text-base' : 'text-sm'
          } font-extrabold text-[#AC001E] tabular-nums`}
        >
          {formatRupiah(effective)}
        </span>
        {hasPromo && (
          <span className="text-[11px] text-[#5D3F3D]/70 line-through tabular-nums">
            {formatRupiah(item.price)}
          </span>
        )}
      </div>
    );
  };

  const renderStepperOrPlus = (item: MenuItem, pillMode = false) => {
    const isAvailable = item.stock === 'Tersedia';
    const qty = getCartQuantity(item.id);

    if (!isAvailable) {
      return (
        <span className="inline-flex items-center px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#22201C] text-white shrink-0">
          Habis
        </span>
      );
    }

    if (qty > 0) {
      return (
        <div className="inline-flex items-center gap-1 bg-[#F7F3EB] border border-[#E6E2DA] rounded-full p-1 shrink-0">
          <button
            type="button"
            onClick={() => updateCartQuantity(item.id, -1)}
            aria-label={`Kurangi ${item.name}`}
            className="w-8 h-8 rounded-full bg-white text-[#1C1C17] flex items-center justify-center hover:bg-[#ECE8E0] cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="w-6 text-center text-xs font-extrabold tabular-nums text-[#1C1C17]">
            {qty}
          </span>
          <button
            type="button"
            onClick={() => updateCartQuantity(item.id, 1)}
            aria-label={`Tambah lagi ${item.name}`}
            className="w-8 h-8 rounded-full bg-[#D90429] text-white flex items-center justify-center hover:bg-[#AC001E] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    }

    if (pillMode) {
      return (
        <button
          type="button"
          onClick={() => addToCart(item, 1)}
          aria-label={`Tambah ${item.name} ke keranjang`}
          className="inline-flex items-center justify-center gap-1 min-h-[38px] px-4 py-1.5 rounded-full bg-[#D90429] hover:bg-[#AC001E] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          <span>Tambah</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => addToCart(item, 1)}
        aria-label={`Tambah ${item.name} ke keranjang`}
        className="w-10 h-10 rounded-full bg-[#D90429] hover:bg-[#AC001E] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer shadow-xs"
      >
        <Plus className="w-5 h-5" />
      </button>
    );
  };

  const renderJajananSection = () =>
    isCategoryActive('Jajanan Krispi') && signaturePlatter ? (
      <section
        id="makanan"
        key="cat-jajan"
        aria-label="Menu Makanan Signature"
        className="scroll-mt-28 md:scroll-mt-20"
      >
        <article
          data-testid={`menu-card-${signaturePlatter.id}`}
          className="rounded-3xl bg-white border border-[#ECE8E0] shadow-xs overflow-hidden"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="relative lg:col-span-5 aspect-[16/10] lg:aspect-auto lg:min-h-[340px] bg-[#F7F3EB]">
              <SafeImage
                src={signaturePlatter.image}
                alt={signaturePlatter.name}
                className={`w-full h-full object-cover lg:absolute lg:inset-0 ${
                  signaturePlatter.stock === 'Habis' ? 'grayscale-[45%]' : ''
                }`}
              />
              <span className="absolute top-3.5 left-3.5 inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold bg-[#D90429] text-white shadow-md">
                {signaturePlatter.badgeText || 'Signature Favorit'}
              </span>
              <div className="absolute bottom-3.5 right-3.5 inline-flex items-baseline gap-1.5 px-3.5 py-2 rounded-2xl bg-[#22201C]/90 text-white shadow-md backdrop-blur-xs">
                <span className="text-[11px] text-white/80 font-medium">Hanya</span>
                <span className="text-base sm:text-lg font-extrabold tabular-nums">
                  {formatRupiah(getEffectiveMenuPrice(signaturePlatter))}
                </span>
              </div>
            </div>

            <div className="lg:col-span-7 p-5 sm:p-7 flex flex-col justify-between gap-5">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1C1C17] tracking-tight">
                      {signaturePlatter.name}
                    </h2>
                    <p className="mt-1 text-sm text-[#5D3F3D] leading-relaxed">
                      {signaturePlatter.description}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                      signaturePlatter.stock === 'Tersedia'
                        ? 'bg-[#FFDEA9]/80 text-[#704E00]'
                        : 'bg-[#22201C] text-white'
                    }`}
                  >
                    {signaturePlatter.stock}
                  </span>
                </div>

                <p className="mt-4 mb-2.5 text-[11px] font-extrabold tracking-wider text-[#5D3F3D] uppercase">
                  Komposisi Spesial:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {MIX_PLATTER_COMPOSITION.map((part) => (
                    <div
                      key={part.title}
                      className={`rounded-2xl px-3.5 py-2.5 flex items-start gap-2.5 text-xs ${
                        part.isBonus
                          ? 'bg-[#FFEAE8] border border-[#FFD6D2] text-[#7D0014]'
                          : 'bg-[#F7F3EB] border border-[#ECE8E0] text-[#1C1C17]'
                      }`}
                    >
                      {part.isBonus ? (
                        <Palette className="w-4 h-4 text-[#AC001E] shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-[#AC001E] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span className="font-extrabold">{part.title}:</span>{' '}
                        <span className={part.isBonus ? 'text-[#7D0014]' : 'text-[#5D3F3D]'}>
                          {part.detail}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {signaturePlatter.stock === 'Habis' ? (
                <button
                  type="button"
                  disabled
                  className="w-full min-h-[48px] rounded-2xl bg-[#ECE8E0] text-[#5D3F3D] font-bold text-sm cursor-not-allowed"
                >
                  Stok Habis
                </button>
              ) : getCartQuantity(signaturePlatter.id) > 0 ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F7F3EB] border border-[#E6E2DA] px-4 py-2">
                  <span className="text-xs sm:text-sm font-bold text-[#1C1C17]">
                    Sudah di keranjang ({getCartQuantity(signaturePlatter.id)} porsi)
                  </span>
                  {renderStepperOrPlus(signaturePlatter)}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => addToCart(signaturePlatter, 1)}
                  className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#D90429] hover:bg-[#AC001E] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    Tambah ke Keranjang (+ {formatRupiah(getEffectiveMenuPrice(signaturePlatter))})
                  </span>
                </button>
              )}
            </div>
          </div>
        </article>

        {extraSnacks.length > 0 && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {extraSnacks.map((snack) => {
              const isAvailable = snack.stock === 'Tersedia';
              return (
                <article
                  key={snack.id}
                  data-testid={`menu-card-${snack.id}`}
                  className={`rounded-2xl bg-white border border-[#ECE8E0] p-3.5 flex items-center justify-between gap-3 shadow-2xs ${
                    !isAvailable ? 'opacity-70' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SafeImage
                      src={snack.image}
                      alt={snack.name}
                      className="w-16 h-16 rounded-2xl object-cover shrink-0 bg-[#F7F3EB]"
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-[#1C1C17] truncate">
                        {snack.name}
                      </h3>
                      <p className="text-xs text-[#5D3F3D] truncate mt-0.5">
                        {snack.description}
                      </p>
                      <div className="mt-1 flex items-center gap-2">
                        {renderPriceLabel(snack, 'sm')}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isAvailable
                              ? 'bg-[#FFDEA9]/80 text-[#704E00]'
                              : 'bg-[#22201C] text-white'
                          }`}
                        >
                          {snack.stock}
                        </span>
                      </div>
                    </div>
                  </div>
                  {renderStepperOrPlus(snack)}
                </article>
              );
            })}
          </div>
        )}
      </section>
    ) : null;

  const renderMinumanSection = () =>
    isCategoryActive('Minuman Dingin') ? (
      <section
        id="minuman"
        key="cat-minuman"
        aria-label="Varian Minuman Segar"
        className="space-y-4 scroll-mt-28 md:scroll-mt-20"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="w-1.5 h-6 rounded-full bg-[#D90429]" aria-hidden="true" />
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#1C1C17] tracking-tight">
                Varian Minuman Segar
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-[#5D3F3D]">
              Pilihan kopi blend, teh segar buah asli, dan racikan susu dingin favoritmu.
            </p>
          </div>
          <span className="self-start sm:self-auto px-3 py-1 rounded-full bg-[#F1EDE6] border border-[#E6E2DA] text-xs font-bold text-[#5D3F3D] whitespace-nowrap">
            Dingin &amp; Mantap
          </span>
        </div>

        <div
          role="group"
          aria-label="Filter varian minuman"
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          {DRINK_FILTERS.map((cat) => {
            const isActive = drinkFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={isActive}
                onClick={() => setDrinkFilter(cat)}
                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#D90429] text-white shadow-xs'
                    : 'bg-white border border-[#E6E2DA] text-[#5D3F3D] hover:bg-[#F7F3EB]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div
          data-testid="menu-grid"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5"
        >
          {drinkItems.map((drink) => {
            const isAvailable = drink.stock === 'Tersedia';
            return (
              <article
                key={drink.id}
                data-testid={`menu-card-${drink.id}`}
                className={`rounded-2xl bg-white border border-[#ECE8E0] p-3.5 flex items-center justify-between gap-3 shadow-2xs hover:border-[#D90429]/40 transition-colors ${
                  !isAvailable ? 'opacity-70' : ''
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <SafeImage
                    src={drink.image}
                    alt={drink.name}
                    className={`w-16 h-16 rounded-2xl object-cover shrink-0 bg-[#F7F3EB] ${
                      !isAvailable ? 'grayscale-[45%]' : ''
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm sm:text-[15px] font-extrabold text-[#1C1C17] truncate">
                        {drink.name}
                      </h3>
                      {drink.badgeText && (
                        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-[#F1EDE6] text-[#5D3F3D] uppercase shrink-0">
                          {drink.badgeText}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5D3F3D] truncate mt-0.5">
                      {drink.description}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      {renderPriceLabel(drink)}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isAvailable
                            ? 'bg-[#FFDEA9]/80 text-[#704E00]'
                            : 'bg-[#22201C] text-white'
                        }`}
                      >
                        {drink.stock}
                      </span>
                    </div>
                  </div>
                </div>

                {renderStepperOrPlus(drink)}
              </article>
            );
          })}
        </div>

        <p className="text-[11px] text-center text-[#5D3F3D]">
          * Catatan: Data varian menu minuman dapat disesuaikan berkala sesuai
          ketersediaan bahan harian.
        </p>
      </section>
    ) : null;

  const renderIndomieSection = () =>
    isCategoryActive('Menu Indomie') ? (
      <section
        id="indomie"
        key="cat-indomie"
        aria-label="Indomie Bikin Nagih"
        className="space-y-4 scroll-mt-28 md:scroll-mt-20"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-1.5 h-6 rounded-full bg-[#8A6100]" aria-hidden="true" />
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#1C1C17] tracking-tight">
              Indomie Bikin Nagih
            </h2>
          </div>
          <span className="self-start sm:self-auto px-3 py-1 rounded-full bg-[#F1EDE6] border border-[#E6E2DA] text-xs font-bold text-[#704E00] whitespace-nowrap">
            Warm Comfort
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Pilih tipe Indomie"
          className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#F1EDE6] border border-[#E6E2DA] max-w-md"
        >
          <button
            type="button"
            role="tab"
            aria-selected={indomieTab === 'Indomie Goreng'}
            onClick={() => setIndomieTab('Indomie Goreng')}
            data-testid="tab-indomie-goreng"
            className={`inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              indomieTab === 'Indomie Goreng'
                ? 'bg-white text-[#D90429] shadow-xs'
                : 'text-[#5D3F3D] hover:text-[#1C1C17]'
            }`}
          >
            <Flame className="w-4 h-4 shrink-0" />
            <span>Indomie Goreng</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={indomieTab === 'Indomie Rebus'}
            onClick={() => setIndomieTab('Indomie Rebus')}
            data-testid="tab-indomie-rebus"
            className={`inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
              indomieTab === 'Indomie Rebus'
                ? 'bg-white text-[#D90429] shadow-xs'
                : 'text-[#5D3F3D] hover:text-[#1C1C17]'
            }`}
          >
            <Soup className="w-4 h-4 shrink-0" />
            <span>Indomie Rebus</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-4 rounded-3xl bg-white border border-[#ECE8E0] overflow-hidden shadow-2xs">
            <div className="relative aspect-[16/10] bg-[#F7F3EB]">
              <SafeImage
                src={
                  indomieTab === 'Indomie Goreng'
                    ? '/assets/aistudio/mie-goreng_c2e2a2f4.jpg'
                    : '/assets/aistudio/mie-rebus_a7cec8ed.jpg'
                }
                alt={indomieTab}
                className="w-full h-full object-cover"
              />
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-[#22201C]/85 text-white">
                {indomieTab}
              </span>
            </div>
            <div className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold text-[#1C1C17]">Masak Hangat Dadakan</p>
                <p className="text-xs text-[#5D3F3D]">
                  Pilih topping favorit di samping untuk langsung masuk keranjang.
                </p>
              </div>
              <Utensils className="w-5 h-5 text-[#8A6100] shrink-0" />
            </div>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {indomieItems.map((mie) => {
              const isAvailable = mie.stock === 'Tersedia';
              const isPremium = mie.badgeText?.toUpperCase() === 'PREMIUM';
              return (
                <article
                  key={mie.id}
                  data-testid={`menu-card-${mie.id}`}
                  className={`rounded-2xl bg-white border border-[#ECE8E0] p-4 flex flex-col justify-between gap-3 shadow-2xs ${
                    !isAvailable ? 'opacity-70' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm sm:text-base font-extrabold text-[#1C1C17] leading-snug">
                        {mie.name}
                      </h3>
                      {mie.badgeText && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold whitespace-nowrap shrink-0 ${
                            isPremium
                              ? 'bg-[#FFEAE8] text-[#AC001E]'
                              : 'bg-[#F1EDE6] text-[#5D3F3D]'
                          }`}
                        >
                          {mie.badgeText}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#5D3F3D] leading-relaxed">
                      {mie.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      {renderPriceLabel(mie)}
                      {!isAvailable && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#22201C] text-white">
                          Habis
                        </span>
                      )}
                    </div>
                    {renderStepperOrPlus(mie, true)}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    ) : null;

  return (
    <div id="menu" className="bg-[#FDF9F1] py-4 sm:py-6 space-y-8 sm:space-y-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">
        {/* Search Bar */}
        <div className="bg-white rounded-2xl border border-[#ECE8E0] p-3 sm:p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#5D3F3D] px-1">
            <Sparkles className="w-4 h-4 text-[#D90429] shrink-0" />
            <span>Cari cepat menu favorit O&apos;Mac Jajan</span>
          </div>
          <div className="relative w-full sm:w-80 lg:w-96">
            <label htmlFor="menu-search" className="sr-only">
              Cari menu makanan atau minuman
            </label>
            <Search className="w-4 h-4 text-[#5D3F3D]/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="menu-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari matcha, platter, indomie..."
              className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-xl border border-[#E6E2DA] bg-[#F7F3EB] text-sm text-[#1C1C17] placeholder:text-[#5D3F3D]/60 focus:outline-none focus:bg-white focus:border-[#D90429]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#5D3F3D] hover:text-[#1C1C17] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {searchQuery.trim() ? (
          <section aria-label="Hasil pencarian menu" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg sm:text-xl font-extrabold text-[#1C1C17]">
                Hasil Pencarian &ldquo;{searchQuery.trim()}&rdquo; ({globalSearchResults.length})
              </h2>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs font-bold text-[#D90429] hover:underline cursor-pointer"
              >
                Reset Pencarian
              </button>
            </div>

            {globalSearchResults.length === 0 ? (
              <div className="rounded-3xl bg-white border border-[#ECE8E0] p-10 text-center">
                <p className="text-base font-extrabold text-[#1C1C17]">Menu tidak ditemukan</p>
                <p className="mt-1 text-sm text-[#5D3F3D]">
                  Coba kata kunci lain seperti Kopi, Taro, Mix Platter, atau Indomie.
                </p>
              </div>
            ) : (
              <div
                data-testid="menu-grid"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5"
              >
                {globalSearchResults.map((item) => {
                  const isAvailable = item.stock === 'Tersedia';
                  return (
                    <article
                      key={item.id}
                      data-testid={`menu-card-${item.id}`}
                      className={`rounded-2xl bg-white border border-[#ECE8E0] p-3.5 flex items-center justify-between gap-3 shadow-2xs ${
                        !isAvailable ? 'opacity-70' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SafeImage
                          src={item.image}
                          alt={item.name}
                          className="w-16 h-16 rounded-2xl object-cover shrink-0 bg-[#F7F3EB]"
                        />
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold text-[#5D3F3D] block">
                            {item.category}
                          </span>
                          <h3 className="text-sm font-extrabold text-[#1C1C17] truncate">
                            {item.name}
                          </h3>
                          <div className="mt-1 flex items-center gap-2">
                            {renderPriceLabel(item, 'sm')}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isAvailable
                                  ? 'bg-[#FFDEA9]/80 text-[#704E00]'
                                  : 'bg-[#22201C] text-white'
                              }`}
                            >
                              {item.stock}
                            </span>
                          </div>
                        </div>
                      </div>
                      {renderStepperOrPlus(item)}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : (
          <>
            {orderedActiveCategories.map((cat) => {
              if (cat.name === 'Jajanan Krispi') return renderJajananSection();
              if (cat.name === 'Minuman Dingin') return renderMinumanSection();
              if (cat.name === 'Menu Indomie') return renderIndomieSection();
              return null;
            })}

            {customCategories.map((cat) => {
              const items = visibleMenuItems.filter((m) => m.category === cat.name);
              if (items.length === 0) return null;
              return (
                <section
                  key={cat.id}
                  id={`cat-${cat.slug}`}
                  aria-label={cat.name}
                  className="space-y-4"
                >
                  <div className="flex items-center gap-3">
                    <SafeImage
                      src={cat.image}
                      alt={cat.name}
                      className="w-10 h-10 rounded-xl object-cover border border-[#E6E2DA]"
                    />
                    <div>
                      <h2 className="text-xl sm:text-2xl font-extrabold text-[#1C1C17] tracking-tight">
                        {cat.name}
                      </h2>
                      <p className="text-xs text-[#5D3F3D]">{cat.description}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {items.map((item) => {
                      const isAvailable = item.stock === 'Tersedia';
                      return (
                        <article
                          key={item.id}
                          data-testid={`menu-card-${item.id}`}
                          className={`rounded-2xl bg-white border border-[#ECE8E0] p-3.5 flex items-center justify-between gap-3 shadow-2xs ${
                            !isAvailable ? 'opacity-70' : ''
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <SafeImage
                              src={item.image}
                              alt={item.name}
                              className="w-16 h-16 rounded-2xl object-cover shrink-0 bg-[#F7F3EB]"
                            />
                            <div className="min-w-0">
                              <h3 className="text-sm font-extrabold text-[#1C1C17] truncate">
                                {item.name}
                              </h3>
                              <p className="text-xs text-[#5D3F3D] truncate mt-0.5">
                                {item.description}
                              </p>
                              <div className="mt-1 flex items-center gap-2">
                                {renderPriceLabel(item, 'sm')}
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    isAvailable
                                      ? 'bg-[#FFDEA9]/80 text-[#704E00]'
                                      : 'bg-[#22201C] text-white'
                                  }`}
                                >
                                  {item.stock}
                                </span>
                              </div>
                            </div>
                          </div>
                          {renderStepperOrPlus(item)}
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}
