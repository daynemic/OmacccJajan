import {
  BookOpen,
  ChevronRight,
  Flame,
  Instagram,
  Music2,
  ShoppingCart,
  Sparkles,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { sanitizeExternalUrl } from '../utils/security';
import { SafeImage } from './SafeImage';

export function HeroSection() {
  const { store, setIsCartOpen } = useStore();
  const { settings } = store;

  return (
    <section id="beranda" className="bg-[#FDF9F1] scroll-mt-28 md:scroll-mt-20">
      {/* Slim Admin-Controlled Promo Announcement */}
      {settings.promoBannerActive && settings.promoBannerText.trim() && (
        <div
          data-testid="promo-banner"
          className="bg-[#22201C] text-white py-2 px-4 text-center text-xs sm:text-sm font-medium"
        >
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#FFBA27] shrink-0" />
            <span className="truncate">{settings.promoBannerText}</span>
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-7 pb-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch">
          {/* Hero Photo Card */}
          <div className="lg:col-span-7 flex">
            <div className="relative w-full aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:min-h-[380px] rounded-3xl overflow-hidden bg-[#ECE8E0] border border-[#E6E2DA] shadow-sm">
              <SafeImage
                src={settings.heroBannerImage || '/assets/aistudio/mix-platter_b3d1d093.jpg'}
                alt="Mix Platter O'Mac Jajan & Minuman Segar"
                loading="eager"
                className="w-full h-full object-cover lg:absolute lg:inset-0"
              />

              {/* Top Badges */}
              <div className="absolute top-3.5 left-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold bg-[#D90429] text-white shadow-md">
                  <Flame className="w-3.5 h-3.5 text-[#FFDEA9] fill-[#FFDEA9]" />
                  <span>Best Seller &bull; Favorit Nongkrong</span>
                </span>
                <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-extrabold bg-[#FDF9F1]/95 text-[#1C1C17] shadow-md">
                  Fresh Made
                </span>
              </div>

              {/* Bottom Contrast Scrim & Brand Title */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-5 sm:p-7 text-white">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-none text-white">
                    {settings.storeName}
                  </h1>
                </div>
                <p className="mt-1.5 text-base sm:text-xl font-extrabold text-white/95 tracking-tight">
                  &ldquo;{settings.tagline}&rdquo;
                </p>
              </div>
            </div>
          </div>

          {/* White Intro Card */}
          <div className="lg:col-span-5 flex">
            <div className="w-full bg-white rounded-3xl p-5 sm:p-7 border border-[#ECE8E0] shadow-xs flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <p className="text-sm sm:text-base text-[#5D3F3D] leading-relaxed font-medium">
                  {settings.businessDescription ||
                    'Minuman dingin penyegar dahaga, aneka jajanan gurih krispi, porsi Indomie yang bikin nagih, plus lounge rental PS seru buat mabar santai bareng teman.'}
                </p>
                <div className="hidden lg:flex items-center gap-2 text-xs font-semibold text-[#704E00] bg-[#FFDEA9]/45 border border-[#FFDEA9] rounded-xl px-3.5 py-2">
                  <span>{settings.operatingHours}</span>
                  <span aria-hidden="true">&bull;</span>
                  <span className="truncate">{settings.address}</span>
                </div>
              </div>

              <div className="space-y-3">
                {/* Primary 2-Button Row */}
                <div className="grid grid-cols-2 gap-3">
                  <a
                    href="#makanan"
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-2xl bg-[#F7F3EB] hover:bg-[#ECE8E0] border border-[#E6E2DA] text-[#1C1C17] font-bold text-sm transition-colors whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4 text-[#AC001E] shrink-0" />
                    <span>Lihat Menu</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setIsCartOpen(true)}
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-2xl bg-[#D90429] hover:bg-[#AC001E] text-white font-bold text-sm shadow-xs active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <ShoppingCart className="w-4 h-4 shrink-0" />
                    <span>Pesan Cepat</span>
                  </button>
                </div>

                {/* Social Chips Row */}
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href={sanitizeExternalUrl(settings.instagramUrl, 'https://www.instagram.com')}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Instagram ${settings.instagramHandle}`}
                    className="flex items-center justify-between gap-1.5 min-h-[44px] px-2.5 sm:px-3 py-2 rounded-2xl bg-[#F7F3EB] hover:bg-[#ECE8E0] border border-[#E6E2DA] transition-colors group"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg sm:rounded-xl bg-gradient-to-tr from-[#AC001E] to-[#FFBA27] text-white flex items-center justify-center shrink-0">
                        <Instagram className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[11px] sm:text-xs font-bold text-[#1C1C17] truncate">
                        <span className="hidden sm:inline">IG </span>
                        {settings.instagramHandle}
                      </span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#AC001E] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  </a>

                  <a
                    href={sanitizeExternalUrl(settings.tiktokUrl, 'https://www.tiktok.com')}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`TikTok ${settings.tiktokHandle}`}
                    className="flex items-center justify-between gap-1.5 min-h-[44px] px-2.5 sm:px-3 py-2 rounded-2xl bg-[#F7F3EB] hover:bg-[#ECE8E0] border border-[#E6E2DA] transition-colors group"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg sm:rounded-xl bg-[#22201C] text-white flex items-center justify-center shrink-0">
                        <Music2 className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[11px] sm:text-xs font-bold text-[#1C1C17] truncate">
                        <span className="hidden sm:inline">TikTok </span>
                        {settings.tiktokHandle}
                      </span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#5D3F3D] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
