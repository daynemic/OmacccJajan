import { useState } from 'react';
import { Globe, Save, Star } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatRupiah } from '../../utils/calculations';
import { sanitizeExternalUrl, sanitizeImageUrl } from '../../utils/security';
import { ImagePickerField } from './AdminShared';

export function WebsiteContentView({
  onToast,
  onError,
}: {
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { store, uploadMenuImage, updateSettings, updateMenuItem } = useStore();
  const s = store.settings;

  const [heroBannerImage, setHeroBannerImage] = useState(
    s.heroBannerImage || '/assets/aistudio/mix-platter_b3d1d093.jpg'
  );
  const [promoImageUrl, setPromoImageUrl] = useState(
    s.promoImageUrl || '/assets/aistudio/ps-pace_6f1728e2.jpg'
  );
  const [promoBannerText, setPromoBannerText] = useState(s.promoBannerText);
  const [promoBannerActive, setPromoBannerActive] = useState(s.promoBannerActive);
  const [businessDescription, setBusinessDescription] = useState(
    s.businessDescription || ''
  );
  const [picJeckPhone, setPicJeckPhone] = useState(s.picJeckPhone);
  const [picReniPhone, setPicReniPhone] = useState(s.picReniPhone);
  const [operatingHours, setOperatingHours] = useState(s.operatingHours);
  const [address, setAddress] = useState(s.address);
  const [mapsUrl, setMapsUrl] = useState(s.mapsUrl);
  const [instagramHandle, setInstagramHandle] = useState(s.instagramHandle);
  const [instagramUrl, setInstagramUrl] = useState(s.instagramUrl);
  const [tiktokHandle, setTiktokHandle] = useState(s.tiktokHandle);
  const [tiktokUrl, setTiktokUrl] = useState(s.tiktokUrl);
  const [maximUrl, setMaximUrl] = useState(s.maximUrl || '');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (heroBannerImage && !sanitizeImageUrl(heroBannerImage, '')) {
      setFormError('Gambar banner utama harus path /assets/... atau URL http(s) valid.');
      return;
    }
    if (promoImageUrl && !sanitizeImageUrl(promoImageUrl, '')) {
      setFormError('Gambar promosi harus path /assets/... atau URL http(s) valid.');
      return;
    }
    if (
      !sanitizeExternalUrl(mapsUrl, '') ||
      !sanitizeExternalUrl(instagramUrl, '') ||
      !sanitizeExternalUrl(tiktokUrl, '')
    ) {
      setFormError('URL Google Maps, Instagram, dan TikTok harus diawali http:// atau https://.');
      return;
    }
    if (maximUrl.trim() && !sanitizeExternalUrl(maximUrl.trim(), '')) {
      setFormError('URL Maxim harus berupa tautan http:// atau https:// valid.');
      return;
    }

    setSaving(true);
    const res = await updateSettings({
      heroBannerImage: heroBannerImage.trim(),
      promoImageUrl: promoImageUrl.trim(),
      promoBannerText: promoBannerText.trim(),
      promoBannerActive,
      businessDescription: businessDescription.trim(),
      picJeckPhone: picJeckPhone.trim(),
      picReniPhone: picReniPhone.trim(),
      operatingHours: operatingHours.trim(),
      address: address.trim(),
      mapsUrl: mapsUrl.trim(),
      instagramHandle: instagramHandle.trim(),
      instagramUrl: instagramUrl.trim(),
      tiktokHandle: tiktokHandle.trim(),
      tiktokUrl: tiktokUrl.trim(),
      maximUrl: maximUrl.trim(),
    });
    setSaving(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Gagal menyimpan konten website.');
      return;
    }
    onToast('Konten website, kontak PIC, dan banner berhasil disimpan.');
  };

  const handleToggleFeatured = async (menuId: string, nextFeatured: boolean) => {
    const res = await updateMenuItem(menuId, { isFeatured: nextFeatured });
    if (!res.ok) {
      onError(res.error ?? 'Gagal memperbarui produk unggulan.');
      return;
    }
    onToast(
      nextFeatured ? 'Menu ditandai sebagai Produk Unggulan.' : 'Menu dihapus dari Produk Unggulan.'
    );
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <form
        onSubmit={handleSaveContent}
        className="xl:col-span-8 rounded-2xl bg-white border border-neutral-200 p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#D90429]" />
            <div>
              <h2 className="text-base font-extrabold text-[#111116]">
                Pengelolaan Konten Website Pelanggan
              </h2>
              <p className="text-xs text-neutral-500">
                Perubahan hanya diterapkan setelah Anda menekan tombol Simpan Konten Website.
              </p>
            </div>
          </div>
        </div>

        {formError && (
          <p className="text-xs font-semibold text-[#D90429] bg-red-50 border border-red-200 rounded-xl p-3">
            {formError}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ImagePickerField
            label="Gambar Banner Utama (Hero)"
            value={heroBannerImage}
            onChange={setHeroBannerImage}
            onUploadFile={uploadMenuImage}
            testIdPrefix="hero-banner"
          />
          <ImagePickerField
            label="Gambar Promosi / Lounge"
            value={promoImageUrl}
            onChange={setPromoImageUrl}
            onUploadFile={uploadMenuImage}
            testIdPrefix="promo-banner-img"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-neutral-700 mb-1">
            Deskripsi Bisnis (Tampil di Hero Halaman Utama)
          </label>
          <textarea
            rows={2}
            value={businessDescription}
            onChange={(e) => setBusinessDescription(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 text-sm text-[#111116]"
          />
        </div>

        <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-neutral-700">
              Teks Banner Promo Atas
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-neutral-800 cursor-pointer">
              <input
                type="checkbox"
                checked={promoBannerActive}
                onChange={(e) => setPromoBannerActive(e.target.checked)}
                className="w-4 h-4 accent-[#D90429]"
              />
              <span>Tampilkan Banner Promo</span>
            </label>
          </div>
          <input
            type="text"
            value={promoBannerText}
            onChange={(e) => setPromoBannerText(e.target.value)}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 bg-white text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              No. WhatsApp PIC Jeck (Makanan &amp; Minuman)
            </label>
            <input
              type="text"
              value={picJeckPhone}
              onChange={(e) => setPicJeckPhone(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              No. WhatsApp PIC Reni (Khusus Rental PS)
            </label>
            <input
              type="text"
              value={picReniPhone}
              onChange={(e) => setPicReniPhone(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm font-mono-num"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              Jam Operasional
            </label>
            <input
              type="text"
              value={operatingHours}
              onChange={(e) => setOperatingHours(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              Tautan Order Maxim (Opsional)
            </label>
            <input
              type="url"
              value={maximUrl}
              onChange={(e) => setMaximUrl(e.target.value)}
              placeholder="https://..."
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              Alamat Lengkap Lapak
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              Tautan Google Maps
            </label>
            <input
              type="url"
              value={mapsUrl}
              onChange={(e) => setMapsUrl(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              Handle Instagram
            </label>
            <input
              type="text"
              value={instagramHandle}
              onChange={(e) => setInstagramHandle(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              URL Instagram
            </label>
            <input
              type="url"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              Handle TikTok
            </label>
            <input
              type="text"
              value={tiktokHandle}
              onChange={(e) => setTiktokHandle(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1">
              URL TikTok
            </label>
            <input
              type="url"
              value={tiktokUrl}
              onChange={(e) => setTiktokUrl(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-neutral-200 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            data-testid="save-website-content-btn"
            className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-xs sm:text-sm font-bold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Konten Website'}</span>
          </button>
        </div>
      </form>

      {/* Featured Products Selector */}
      <div className="xl:col-span-4 rounded-2xl bg-white border border-neutral-200 p-5 space-y-3.5 h-fit">
        <div className="flex items-center gap-2 border-b border-neutral-200 pb-3">
          <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
          <div>
            <h3 className="text-sm font-extrabold text-[#111116]">Produk Unggulan</h3>
            <p className="text-[11px] text-neutral-500">
              Centang menu untuk ditampilkan di rekomendasi cepat pelanggan.
            </p>
          </div>
        </div>

        <div className="max-h-[520px] overflow-y-auto divide-y divide-neutral-100">
          {store.menuItems.map((m) => (
            <label
              key={m.id}
              className="py-2.5 flex items-center justify-between gap-2 cursor-pointer text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <input
                  type="checkbox"
                  checked={Boolean(m.isFeatured)}
                  onChange={(e) => handleToggleFeatured(m.id, e.target.checked)}
                  className="w-4 h-4 accent-[#D90429] shrink-0"
                />
                <span className="font-bold text-[#111116] truncate">{m.name}</span>
              </div>
              <span className="text-neutral-500 font-mono-num shrink-0">
                {formatRupiah(m.price)}
              </span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
