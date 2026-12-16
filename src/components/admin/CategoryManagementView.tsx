import { useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, Plus, Trash2, X } from 'lucide-react';
import { ASSET_GALLERY } from '../../data/catalogData';
import { useStore } from '../../context/StoreContext';
import type { CategoryItem } from '../../types/store';
import { SafeImage } from '../SafeImage';
import { ImagePickerField } from './AdminShared';

export function CategoryManagementView({
  onToast,
  onError,
}: {
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const { store, uploadMenuImage, addCategory, updateCategory, deleteCategory } =
    useStore();

  const sortedCategories = [...store.categories].sort(
    (a, b) => a.sortOrder - b.sortOrder
  );

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryItem | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState(ASSET_GALLERY[0].path);
  const [sortOrder, setSortOrder] = useState('1');
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openAdd = () => {
    setEditingCat(null);
    setName('');
    setDescription('');
    setImage(ASSET_GALLERY[0].path);
    setSortOrder(String(sortedCategories.length + 1));
    setIsActive(true);
    setFormError('');
    setIsModalOpen(true);
  };

  const openEdit = (cat: CategoryItem) => {
    setEditingCat(cat);
    setName(cat.name);
    setDescription(cat.description);
    setImage(cat.image);
    setSortOrder(String(cat.sortOrder));
    setIsActive(cat.isActive);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Nama kategori wajib diisi.');
      return;
    }
    const numOrder = Math.max(1, Math.round(Number(sortOrder) || 1));

    setSaving(true);
    const res = editingCat
      ? await updateCategory(editingCat.id, {
          name: name.trim(),
          description: description.trim(),
          image: image.trim(),
          sortOrder: numOrder,
          isActive,
        })
      : await addCategory({
          name: name.trim(),
          description: description.trim(),
          image: image.trim(),
          sortOrder: numOrder,
          isActive,
        });
    setSaving(false);

    if (!res.ok) {
      setFormError(res.error ?? 'Gagal menyimpan kategori.');
      return;
    }
    setIsModalOpen(false);
    onToast(
      editingCat
        ? `Kategori "${name.trim()}" diperbarui.`
        : `Kategori "${name.trim()}" ditambahkan & siap dipakai di katalog.`
    );
  };

  const handleReorder = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sortedCategories.length) return;
    const current = sortedCategories[index];
    const swap = sortedCategories[targetIdx];
    await updateCategory(current.id, { sortOrder: swap.sortOrder });
    await updateCategory(swap.id, { sortOrder: current.sortOrder });
    onToast(`Urutan kategori "${current.name}" diperbarui.`);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white border border-neutral-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#111116]">
            Manajemen Kategori Katalog
          </h2>
          <p className="text-xs text-neutral-500">
            Urutan, status aktif, dan perubahan nama kategori langsung tercermin pada website pelanggan.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          data-testid="add-category-btn"
          className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-xs sm:text-sm font-bold cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Kategori</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {sortedCategories.map((cat, idx) => {
          const itemCount = store.menuItems.filter((m) => m.category === cat.name).length;
          return (
            <div
              key={cat.id}
              data-testid={`category-card-${cat.id}`}
              className="rounded-2xl bg-white border border-neutral-200 overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[16/9] bg-neutral-100 relative overflow-hidden">
                  <SafeImage
                    src={cat.image}
                    alt={cat.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/75 text-white text-[11px] font-bold font-mono-num">
                    Urutan #{cat.sortOrder}
                  </div>
                  <div className="absolute top-3 right-3">
                    <span
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold border ${
                        cat.isActive
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-neutral-100 text-neutral-600 border-neutral-300'
                      }`}
                    >
                      {cat.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                </div>

                <div className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-[#111116]">{cat.name}</h3>
                    <span className="text-xs font-bold text-neutral-500 font-mono-num">
                      {itemCount} menu
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 line-clamp-2">{cat.description}</p>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-neutral-100 bg-neutral-50/70 flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleReorder(idx, -1)}
                    aria-label={`Naikkan urutan ${cat.name}`}
                    className="w-8 h-8 rounded-lg border border-neutral-200 bg-white disabled:opacity-40 hover:bg-neutral-100 inline-flex items-center justify-center cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sortedCategories.length - 1}
                    onClick={() => handleReorder(idx, 1)}
                    aria-label={`Turunkan urutan ${cat.name}`}
                    className="w-8 h-8 rounded-lg border border-neutral-200 bg-white disabled:opacity-40 hover:bg-neutral-100 inline-flex items-center justify-center cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await updateCategory(cat.id, { isActive: !cat.isActive });
                      if (!res.ok) {
                        onError(res.error ?? 'Gagal mengubah status kategori.');
                        return;
                      }
                      onToast(
                        `Kategori "${cat.name}" diubah menjadi ${
                          !cat.isActive ? 'Aktif' : 'Nonaktif'
                        }.`
                      );
                    }}
                    className="px-2.5 h-8 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-[11px] font-bold text-neutral-700 cursor-pointer"
                  >
                    {cat.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </div>

                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    aria-label={`Edit kategori ${cat.name}`}
                    className="w-8 h-8 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-700 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  {!cat.isDefault &&
                    (confirmDeleteId === cat.id ? (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await deleteCategory(cat.id);
                          setConfirmDeleteId(null);
                          if (!res.ok) {
                            onError(res.error ?? 'Gagal menghapus kategori.');
                            return;
                          }
                          onToast(`Kategori "${cat.name}" dihapus.`);
                        }}
                        className="px-2.5 h-8 rounded-lg bg-[#D90429] text-white text-[11px] font-bold cursor-pointer"
                      >
                        Hapus
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(cat.id)}
                        aria-label={`Hapus kategori ${cat.name}`}
                        className="w-8 h-8 rounded-lg border border-neutral-200 bg-white hover:bg-red-50 hover:text-[#D90429] text-neutral-500 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingCat ? 'Edit Kategori' : 'Tambah Kategori'}
        >
          <div
            onClick={() => setIsModalOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <form
            onSubmit={handleSubmit}
            className="relative z-10 w-full max-w-lg rounded-2xl bg-white border border-neutral-200 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
              <h3 className="text-lg font-extrabold text-[#111116]">
                {editingCat ? 'Edit Kategori' : 'Tambah Kategori Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Tutup modal kategori"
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

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Nama Kategori
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Paket Combo Hemat"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm text-[#111116]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 mb-1">
                    Urutan Tampil
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-neutral-200 text-sm font-mono-num text-[#111116]"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-neutral-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="w-4 h-4 accent-[#D90429]"
                    />
                    <span>Aktif di Website</span>
                  </label>
                </div>
              </div>

              <ImagePickerField
                label="Gambar Kategori"
                value={image}
                onChange={setImage}
                onUploadFile={uploadMenuImage}
                testIdPrefix="category-image"
              />

              <div>
                <label className="block text-xs font-bold text-neutral-700 mb-1">
                  Deskripsi Singkat
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Deskripsi kategori yang tampil pada header atau filter..."
                  className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 text-sm text-[#111116]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                data-testid="save-category-btn"
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#D90429] hover:bg-[#B80322] disabled:opacity-60 text-xs font-bold text-white cursor-pointer"
              >
                {saving ? 'Menyimpan...' : 'Simpan Kategori'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
