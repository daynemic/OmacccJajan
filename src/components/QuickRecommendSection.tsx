import { useMemo, useState } from 'react';
import { Dices, Minus, Plus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatRupiah, getEffectiveMenuPrice } from '../utils/calculations';
import { SafeImage } from './SafeImage';

export function QuickRecommendSection() {
  const { store, cartItems, addToCart, updateCartQuantity } = useStore();

  const drinkPool = useMemo(() => {
    const availableDrinks = store.menuItems.filter(
      (m) =>
        m.isActive !== false &&
        m.category === 'Minuman Dingin' &&
        m.stock === 'Tersedia'
    );
    return availableDrinks.length > 0
      ? availableDrinks
      : store.menuItems.filter((m) => m.isActive !== false && m.stock === 'Tersedia');
  }, [store.menuItems]);

  const [pickedId, setPickedId] = useState<string>('minum-coklat-latte');

  const currentDrink = useMemo(() => {
    if (drinkPool.length === 0) return null;
    return drinkPool.find((d) => d.id === pickedId) ?? drinkPool[0];
  }, [drinkPool, pickedId]);

  const handleRandomize = () => {
    if (drinkPool.length === 0) return;
    const candidates = drinkPool.filter((d) => d.id !== currentDrink?.id);
    const pool = candidates.length > 0 ? candidates : drinkPool;
    const next = pool[Math.floor(Math.random() * pool.length)];
    setPickedId(next.id);
  };

  if (!currentDrink) return null;

  const qtyInCart =
    cartItems.find((c) => c.menuItemId === currentDrink.id)?.quantity ?? 0;

  return (
    <section id="rekomendasi" className="bg-[#FDF9F1] py-3 sm:py-4">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#F1EDE6] border border-[#E6E2DA] p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            {/* Title Block */}
            <div className="flex items-start gap-3.5 max-w-md">
              <div className="w-11 h-11 rounded-2xl bg-[#8A6100] text-white flex items-center justify-center shrink-0 shadow-xs">
                <Dices className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#1C1C17] tracking-tight leading-snug">
                  Bingung Mau Pesan Apa?
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-[#5D3F3D]">
                  Biar mesin hoki tentukan mood segarmu hari ini!
                </p>
              </div>
            </div>

            {/* Rolled Drink Inner Card */}
            <div
              data-testid="lucky-drink-card"
              className="flex-1 bg-white rounded-2xl border border-[#ECE8E0] p-3.5 sm:p-4 flex items-center justify-between gap-3.5 shadow-2xs"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <SafeImage
                  src={currentDrink.image}
                  alt={currentDrink.name}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover shrink-0 bg-[#F7F3EB]"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-sm sm:text-base font-extrabold text-[#1C1C17] truncate">
                      {currentDrink.name}
                    </h3>
                    {currentDrink.badgeText && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-[#ECE8E0] text-[#5D3F3D] uppercase shrink-0">
                        {currentDrink.badgeText}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5D3F3D] truncate mt-0.5">
                    {currentDrink.description}
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <p className="text-sm font-extrabold text-[#AC001E] tabular-nums">
                      {formatRupiah(getEffectiveMenuPrice(currentDrink))}
                    </p>
                    {getEffectiveMenuPrice(currentDrink) < currentDrink.price && (
                      <span className="text-xs text-[#5D3F3D]/70 line-through tabular-nums">
                        {formatRupiah(currentDrink.price)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {qtyInCart > 0 ? (
                <div className="inline-flex items-center gap-1 bg-[#F7F3EB] rounded-full p-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateCartQuantity(currentDrink.id, -1)}
                    aria-label={`Kurangi ${currentDrink.name}`}
                    className="w-8 h-8 rounded-full bg-white text-[#1C1C17] flex items-center justify-center hover:bg-[#ECE8E0] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-6 text-center text-xs font-extrabold tabular-nums">
                    {qtyInCart}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateCartQuantity(currentDrink.id, 1)}
                    aria-label={`Tambah ${currentDrink.name}`}
                    className="w-8 h-8 rounded-full bg-[#D90429] text-white flex items-center justify-center hover:bg-[#AC001E] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => addToCart(currentDrink, 1)}
                  aria-label={`Tambah ${currentDrink.name} ke keranjang`}
                  className="w-10 h-10 rounded-full bg-[#D90429] hover:bg-[#AC001E] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer shadow-xs"
                >
                  <Plus className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Randomize Button */}
            <button
              type="button"
              onClick={handleRandomize}
              data-testid="randomize-drink-btn"
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-2xl bg-[#22201C] hover:bg-[#31302B] text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Dices className="w-4 h-4 text-[#FFDEA9]" />
              <span>Acak Rekomendasi Minuman</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
