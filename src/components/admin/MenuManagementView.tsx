import { useState } from 'react';
import { Edit3, Plus, Search, Star, Trash2, X } from 'lucide-react';
import { ASSET_GALLERY } from '../../data/catalogData';
import { useStore } from '../../context/StoreContext';
import type { MenuCategory, MenuItem, StockStatus } from '../../types/store';
import { formatRupiah, getEffectiveMenuPrice } from '../../utils/calculations';
import { sanitizeImageUrl } from '../../utils/security';
import { SafeImage } from '../SafeImage';
import { ImagePickerField } from './AdminShared';

export function MenuManagementView({
  onToast,
  onError,
}: {
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const {
    store,
    uploadMenuImage,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    toggleMenuStock,
  } = useStore();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('Semua');
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Aktif' | 'Nonaktif' | 'Habis'>('Semua');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Modal Form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MenuCategory>(
    store.categories[0]?.name ?? 'Minuman Dingin'
  );
  const [subCategory, setSubCategory] = useState('');
  const [badgeText, setBadgeText] = useState('');
  const [price, setPrice] = useState('12000');
  const [promoPrice, setPromoPrice] = useState('');
  const [costPrice, setCostPrice] = useState('6000');
  const [stock, setStock] = useState<StockStatus>('Tersedia');
  const [stockQuantity, setStockQuantity] = useState('25');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [isActive, setIsActive] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [image, setImage] = useState(ASSET_GALLERY[0].path);
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const categoryNames = Array.from(
    new Set([
      ...store.categories.map((c) => c.name),
      ...store.menuItems.map((m) => m.category),
    ])
  );

  const filtered = store.menuItems.filter((item) => {
    if (catFilter !== 'Semua' && item.category !== catFilter) return false;
    if (statusFilter === 'Aktif' && item.isActive === false) return false;
    if (statusFilter === 'Nonaktif' && item.isActive !== false) return false;
    if (statusFilter === 'Habis' && item.stock !== 'Habis') return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.subCategory ?? '').toLowerCase().includes(q)
    );
  });

  const openAdd = () => {
    setEditingId(null);
    setName('');
    setCategory(categoryNames[0] ?? 'Minuman Dingin');
    setSubCategory('');
    setBadgeText('');
    setPrice('12000');
    setPromoPrice('');
    setCostPrice('6000');
    setStock('Tersedia');
    setStockQuantity('25');
    setLowStockThreshold('5');
    setIsActive(true);
    setIsFeatured(false);
    setImage(ASSET_GALLERY[0].path);
    setDescription('');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEdit = (item: MenuItem) => {
    setEditingId(item.id);
    setName(item.name);
    setCategory(item.category);
    setSubCategory(item.subCategory ?? '');
    setBadgeText(item.badgeText ?? '');
    setPrice(String(item.price));
    setPromoPrice(item.promoPrice ? String(item.promoPrice) : '');
    setCostPrice(String(item.costPrice ?? Math.round(item.price * 0.5)));
    setStock(item.stock);
    setStockQuantity(String(item.stockQuantity ?? 20));
    setLowStockThreshold(String(item.lowStockThreshold ?? 5));
    setIsActive(item.isActive !== false);
    setIsFeatured(Boolean(item.isFeatured));
    setImage(item.image);
    setDescription(item.description);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numPrice = Number(price);
    const numPromo = promoPrice.trim() ? Number(promoPrice) : 0;
    const numCost = Number(costPrice);
    const numQty = Number(stockQuantity);
    const numThreshold = Number(lowStockThreshold);

    if (!name.trim()) {
      setFormError('Nama produk wajib diisi.');
      return;
    }
    if (!Number.isFinite(numPrice) || numPrice < 0) {
      setFormError('Harga jual tidak valid.');
      return;
    }
    if (promoPrice.trim() && (!Number.isFinite(numPromo) || numPromo <= 0 || numPromo >= numPrice)) {
      setFormError('Harga promo harus lebih kecil dari harga normal (> Rp0).');
      return;
    }
    if (!sanitizeImageUrl(image.trim(), '')) {
      setFormError('Path atau URL foto produk tidak valid.');
      return;
    }

    const payload: Omit<MenuItem, 'id'> = {
      name: name.trim(),
      category,
      subCategory: subCategory.trim() || undefined,
      badgeText: badgeText.trim() || undefined,
      price: Math.round(numPrice),
      promoPrice: promoPrice.trim() ? Math.round(numPromo) : undefined,
      costPrice: Number.isFinite(numCost) && numCost >= 0 ? Math.round(numCost) : 0,
      stock: numQty <= 0 ? 'Habis' : stock,
      stockQuantity: Number.isFinite(numQty) && numQty >= 0 ? Math.round(numQty) : 0,
      lowStockThreshold:
        Number.isFinite(numThreshold) && numThreshold >= 0 ? Math.round(numThreshold) : 5,
      isActive,
      isFeatured,
      image: image.trim(),
      description: description.trim() || `Menu spesial ${category} dari O'Mac Jajan.`,
    };

    setSaving(true);
    const res = editingId
      ? await updateMenuItem(editingId, payload)
      : await addMenuItem(payload);
    setSaving(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Gagal menyimpan menu.');
      return;
    }

    setIsModalOpen(false);
    onToast(
      editingId
        ? `Menu "${payload.name}" diperbarui & tampil di website pelanggan.`
        : `Menu "${payload.name}" berhasil ditambahkan ke katalog.`
    );
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="rounded-2xl bg-white border border-neutral-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama menu atau kategori..."
              aria-label="Cari menu"
              className="w-full min-h-[42px] pl-10 pr-3 py-2 rounded-xl border border-neutral-200 text-sm text-[#111116] focus:outline-none focus:border-[#D90429]"
            />
          </div>

          <select
            aria-label="Filter kategori menu"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="min-h-[42px] px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-bold text-[#111116]"
          >
            <option value="Semua">Semua Kategori</option>
            {categoryNames.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter status menu"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'Semua' | 'Aktif' | 'Nonaktif' | 'Habis')
            }
            className="min-h-[42px] px-3 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-bold text-[#111116]"
          >
            <option value="Semua">Semua Status</option>
            <option value="Aktif">Aktif di Website</option>
            <option value="Nonaktif">Disembunyikan</option>
            <option value="Habis">Stok Habis</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openAdd}
          data-testid="add-menu-btn"
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Menu Baru</span>
        </button>
      </div>

      {/* Menu Table */}
      <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                <th className="py-3 px-4">Produk</th>
                <th className="py-3 px-3">Kategori</th>
                <th className="py-3 px-3 text-right">Harga Jual</th>
                <th className="py-3 px-3 text-right">HPP</th>
                <th className="py-3 px-3 text-right">Stok</th>
                <th className="py-3 px-3">Visibilitas</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-neutral-500">
                    Tidak ada menu yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const effective = getEffectiveMenuPrice(item);
                  const hasPromo = effective < item.price;
                  const isAvailable = item.stock === 'Tersedia';
                  const isVisiblyActive = item.isActive !== false;
                  const qty = item.stockQuantity ?? 0;

                  return (
                    <tr
                      key={item.id}
                      data-testid={`admin-menu-row-${item.id}`}
                      className="hover:bg-neutral-50/70"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <SafeImage
                            src={item.image}
                            alt={item.name}
                            className="w-12 h-12 rounded-xl object-cover border border-neutral-200 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-[#111116] truncate">{item.name}</p>
                              {item.isFeatured && (
                                <Star
                                  className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0"
                                  aria-label="Produk unggulan"
                                />
                              )}
                            </div>
                            <p className="text-[11px] text-neutral-500 truncate max-w-xs">
                              {item.description}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="text-xs font-semibold text-neutral-800">
                          {item.category}
                        </span>
                        {item.subCategory && (
                          <span className="block text-[11px] text-neutral-400">
                            {item.subCategory}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap font-mono-num">
                        <span className="text-xs font-extrabold text-[#111116]">
                          {formatRupiah(effective)}
                        </span>
                        {hasPromo && (
                          <span className="block text-[11px] text-neutral-400 line-through">
                            {formatRupiah(item.price)}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap text-xs text-neutral-600 font-mono-num">
                        {formatRupiah(item.costPrice ?? 0)}
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await toggleMenuStock(item.id);
                            if (!res.ok) {
                              onError(res.error ?? 'Gagal mengubah status stok.');
                              return;
                            }
                            onToast(
                              `Stok "${item.name}" diubah ke ${isAvailable ? 'Habis' : 'Tersedia'}.`
                            );
                          }}
                          data-testid={`toggle-stock-${item.id}`}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold border cursor-pointer font-mono-num ${
                            isAvailable
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-red-50 text-[#D90429] border-red-200 hover:bg-red-100'
                          }`}
                        >
                          <span>{item.stock}</span>
                          <span>({qty})</span>
                        </button>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await updateMenuItem(item.id, {
                              isActive: !isVisiblyActive,
                            });
                            if (!res.ok) {
                              onError(res.error ?? 'Gagal mengubah visibilitas.');
                              return;
                            }
                            onToast(
                              `"${item.name}" kini ${
                                !isVisiblyActive ? 'tampil di website' : 'dinonaktifkan'
                              }.`
                            );
                          }}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold border cursor-pointer ${
                            isVisiblyActive
                              ? 'bg-neutral-900 text-white border-neutral-900'
                              : 'bg-neutral-100 text-neutral-500 border-neutral-200'
                          }`}
                        >
                          {isVisiblyActive ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            aria-label={`Edit ${item.name}`}
                            className="w-8 h-8 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 inline-flex items-center justify-center cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {confirmDeleteId === item.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await deleteMenuItem(item.id);
                                  setConfirmDeleteId(null);
                                  if (!res.ok) {
                                    onError(res.error ?? 'Gagal menghapus menu.');
                                    return;
                                  }
                                  onToast(`Menu "${item.name}" dihapus.`);
                                }}
                                className="px-2 py-1 rounded-md bg-[#D90429] text-white text-[11px] font-bold cursor-pointer"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded-md bg-neutral-100 text-neutral-600 text-[11px] font-bold cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              aria-label={`Hapus ${item.name}`}
                              className="w-8 h-8 rounded-lg border border-neutral-200 bg-white hover:bg-red-50 hover:text-[#D90429] hover:border-red-200 text-neutral-500 inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Menu Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'Edit Menu' : 'Tambah Menu Baru'}
        >
          <div
            onClick={() => setIsModalOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <form
            onSubmit={handleSubmit}
            className="relative z-10 w-full max-w-2xl rounded-2xl bg-white border border-neutral-200 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <h3 className="text-lg font-extrabold text-[#111116]">
                {editingId ? 'Edit Produk Menu' : 'Tambah Produk Menu Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Tutup modal menu"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <p className="text-xs font-semibold text-[#D90429] bg-red-50 border border-red-200 rounded-xl p-3">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Nama Produk
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Es Kopi Susu Gula Aren"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm text-[#111116] focus:outline-none focus:border-[#D90429]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Kategori
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-neutral-200 bg-white text-sm text-[#111116]"
                >
                  {categoryNames.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Sub-Kategori (Opsional)
                </label>
                <input
                  type="text"
                  value={subCategory}
                  onChange={(e) => setSubCategory(e.target.value)}
                  placeholder="Latte & Kopi / Teh & Segar / Indomie Goreng"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm text-[#111116]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Harga Normal (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm font-mono-num text-[#111116]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Harga Promo (Opsional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={promoPrice}
                  onChange={(e) => setPromoPrice(e.target.value)}
                  placeholder="Kosongkan jika tidak promo"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm font-mono-num text-[#111116]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  HPP / Modal Per Porsi (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm font-mono-num text-[#111116]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Badge Label (Opsional)
                </label>
                <input
                  type="text"
                  value={badgeText}
                  onChange={(e) => setBadgeText(e.target.value)}
                  placeholder="Best Seller / Favorit / Baru"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm text-[#111116]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Jumlah Stok Awal
                </label>
                <input
                  type="number"
                  min="0"
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm font-mono-num text-[#111116]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1">
                    Batas Menipis
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={lowStockThreshold}
                    onChange={(e) => setLowStockThreshold(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-neutral-200 text-sm font-mono-num text-[#111116]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1">
                    Ketersediaan
                  </label>
                  <select
                    value={stock}
                    onChange={(e) => setStock(e.target.value as StockStatus)}
                    className="w-full min-h-[42px] px-2.5 py-2 rounded-xl border border-neutral-200 bg-white text-sm text-[#111116]"
                  >
                    <option value="Tersedia">Tersedia</option>
                    <option value="Habis">Habis</option>
                  </select>
                </div>
              </div>

              <div className="sm:col-span-2 flex flex-wrap gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-neutral-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 accent-[#D90429]"
                  />
                  <span>Aktif &amp; Tampilkan di Website Pelanggan</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-bold text-neutral-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="w-4 h-4 accent-[#D90429]"
                  />
                  <span>Tandai sebagai Produk Unggulan</span>
                </label>
              </div>

              <div className="sm:col-span-2">
                <ImagePickerField
                  label="Foto Produk (Upload PNG/JPG/WEBP Maks. 3 MB atau Galeri)"
                  value={image}
                  onChange={setImage}
                  onUploadFile={uploadMenuImage}
                  testIdPrefix="menu-image"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Deskripsi Produk
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan cita rasa atau komposisi menu..."
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 text-sm text-[#111116]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-600 hover:bg-neutral-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                data-testid="save-menu-btn"
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#D90429] hover:bg-[#B80322] disabled:opacity-60 text-xs font-bold text-white cursor-pointer"
              >
                {saving ? 'Menyimpan...' : 'Simpan Menu'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
