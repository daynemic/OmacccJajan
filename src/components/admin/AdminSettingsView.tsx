import { useState } from 'react';
import {
  Activity,
  KeyRound,
  LogOut,
  Phone,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserCog,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { AdminRole } from '../../types/store';
import { normalizeAdminPhoneDigits, validateStrongPassword } from '../../utils/security';
import { formatDateTimeId, RoleBadge } from './AdminShared';

export function AdminSettingsView({
  onToast,
  onError,
}: {
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const {
    workspace,
    adminUsername,
    adminRole,
    authStatus,
    updateOwnProfile,
    changeAdminPassword,
    updateAdminRecoveryPhone,
    addStaffAccount,
    updateStaffAccount,
    deleteStaffAccount,
    resetStoreDefaults,
    logoutAdmin,
  } = useStore();

  const currentStaff = workspace.staffAccounts.find(
    (s) => s.username === adminUsername
  );

  // Own profile
  const [displayName, setDisplayName] = useState(
    currentStaff?.displayName ?? adminUsername ?? 'Admin'
  );
  const [email, setEmail] = useState(currentStaff?.email ?? '');
  const [phone, setPhone] = useState(currentStaff?.phone ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passError, setPassError] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  // Recovery WA OTP phone (owner)
  const [recPhone, setRecPhone] = useState('');
  const [recError, setRecError] = useState('');
  const [savingRec, setSavingRec] = useState(false);

  // Staff Accounts (owner)
  const [newStaffUsername, setNewStaffUsername] = useState('');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<AdminRole>('kasir');
  const [newStaffPass, setNewStaffPass] = useState('');
  const [staffError, setStaffError] = useState('');
  const [savingStaff, setSavingStaff] = useState(false);

  const [confirmReset, setConfirmReset] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const res = await updateOwnProfile({
      displayName: displayName.trim(),
      email: email.trim(),
      phone: phone.trim(),
    });
    setSavingProfile(false);
    if (!res.ok) {
      onError(res.error ?? 'Gagal memperbarui profil admin.');
      return;
    }
    onToast('Profil admin berhasil diperbarui.');
  };

  const handleChangePass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currPass) {
      setPassError('Password saat ini wajib diisi.');
      return;
    }
    const check = validateStrongPassword(newPass);
    if (!check.valid) {
      setPassError(check.reason ?? 'Password baru tidak memenuhi syarat keamanan.');
      return;
    }
    if (newPass !== confirmPass) {
      setPassError('Konfirmasi password tidak cocok.');
      return;
    }
    setPassError('');
    setSavingPass(true);
    const res = await changeAdminPassword(currPass, newPass);
    setSavingPass(false);
    if (!res.ok) {
      setPassError(res.error ?? 'Gagal mengganti password.');
      return;
    }
    setCurrPass('');
    setNewPass('');
    setConfirmPass('');
    onToast('Password berhasil diperbarui & terenkripsi.');
  };

  const handleSaveRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!normalizeAdminPhoneDigits(recPhone)) {
      setRecError('Masukkan nomor WhatsApp valid (9-15 digit).');
      return;
    }
    setRecError('');
    setSavingRec(true);
    const res = await updateAdminRecoveryPhone(recPhone.trim());
    setSavingRec(false);
    if (!res.ok) {
      setRecError(res.error ?? 'Gagal menyimpan nomor pemulihan.');
      return;
    }
    setRecPhone('');
    onToast('Nomor WhatsApp OTP pemulihan berhasil diperbarui.');
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError('');
    if (!newStaffUsername.trim() || !newStaffName.trim()) {
      setStaffError('Username dan nama lengkap akun wajib diisi.');
      return;
    }
    const pw = validateStrongPassword(newStaffPass);
    if (!pw.valid) {
      setStaffError(pw.reason ?? 'Password akun staf terlalu lemah.');
      return;
    }

    setSavingStaff(true);
    const res = await addStaffAccount({
      username: newStaffUsername.trim().toLowerCase(),
      displayName: newStaffName.trim(),
      email: newStaffEmail.trim() || undefined,
      role: newStaffRole,
      password: newStaffPass,
    });
    setSavingStaff(false);
    if (!res.ok) {
      setStaffError(res.error ?? 'Gagal menambah akun staf.');
      return;
    }
    setNewStaffUsername('');
    setNewStaffName('');
    setNewStaffEmail('');
    setNewStaffPass('');
    onToast('Akun admin/kasir baru berhasil ditambahkan.');
  };

  return (
    <div className="space-y-6">
      {/* Top Grid: Profile & Change Password */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
            <div className="flex items-center gap-2">
              <UserCog className="w-4 h-4 text-[#D90429]" />
              <h2 className="text-base font-extrabold text-[#111116]">Profil Akun Aktif</h2>
            </div>
            <RoleBadge role={adminRole} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold text-neutral-700 mb-1">Username</label>
              <input
                type="text"
                readOnly
                value={adminUsername ?? ''}
                className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-500 font-mono-num"
              />
            </div>
            <div>
              <label className="block font-bold text-neutral-700 mb-1">Nama Tampilan</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200"
              />
            </div>
            <div>
              <label className="block font-bold text-neutral-700 mb-1">
                Email Login (Opsional)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@omacjajan.id"
                className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200"
              />
            </div>
            <div>
              <label className="block font-bold text-neutral-700 mb-1">No. HP / WhatsApp</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08xx-xxxx-xxxx"
                className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200 font-mono-num"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={logoutAdmin}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl border border-red-200 bg-red-50 text-[#D90429] text-xs font-bold hover:bg-red-100 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout Sesi Ini</span>
            </button>

            <button
              type="submit"
              disabled={savingProfile}
              className="min-h-[38px] px-4 rounded-xl bg-[#111116] hover:bg-neutral-800 text-white text-xs font-bold cursor-pointer"
            >
              {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>
        </form>

        <form
          onSubmit={handleChangePass}
          className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2 border-b border-neutral-200 pb-3">
            <KeyRound className="w-4 h-4 text-[#D90429]" />
            <h2 className="text-base font-extrabold text-[#111116]">Ganti Password</h2>
          </div>

          {passError && (
            <p className="text-xs font-semibold text-[#D90429] bg-red-50 border border-red-200 rounded-xl p-2.5">
              {passError}
            </p>
          )}

          <div className="space-y-2.5 text-xs">
            <div>
              <label className="block font-bold text-neutral-700 mb-1">Password Saat Ini</label>
              <input
                type="password"
                value={currPass}
                onChange={(e) => setCurrPass(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Password Baru</label>
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="Min. 8 karakter + angka"
                  className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200"
                />
              </div>
              <div>
                <label className="block font-bold text-neutral-700 mb-1">Konfirmasi Baru</label>
                <input
                  type="password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingPass}
              className="min-h-[38px] px-4 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-xs font-bold cursor-pointer"
            >
              {savingPass ? 'Menyimpan...' : 'Perbarui Password'}
            </button>
          </div>
        </form>
      </div>

      {/* Recovery Phone & RBAC Staff Management (Owner Only) */}
      {adminRole === 'owner' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleSaveRecovery}
            className="lg:col-span-5 rounded-2xl bg-white border border-neutral-200 p-5 space-y-3.5"
          >
            <div className="flex items-center gap-2 border-b border-neutral-200 pb-3">
              <Phone className="w-4 h-4 text-[#D90429]" />
              <div>
                <h3 className="text-base font-extrabold text-[#111116]">
                  Nomor WhatsApp OTP Lupa Password
                </h3>
                <p className="text-[11px] text-neutral-500">
                  Aktif sekarang:{' '}
                  <strong className="font-mono-num text-[#111116]">
                    {authStatus.maskedRecoveryPhone ?? 'Belum diatur'}
                  </strong>
                </p>
              </div>
            </div>

            {recError && (
              <p className="text-xs font-semibold text-[#D90429] bg-red-50 border border-red-200 rounded-xl p-2.5">
                {recError}
              </p>
            )}

            <div>
              <label className="block text-xs font-bold text-neutral-700 mb-1">
                Nomor WhatsApp Pemulihan Baru
              </label>
              <input
                type="tel"
                value={recPhone}
                onChange={(e) => setRecPhone(e.target.value)}
                placeholder="0851-9805-1191"
                className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-200 text-xs font-mono-num"
              />
            </div>

            <button
              type="submit"
              disabled={savingRec}
              className="min-h-[38px] px-4 rounded-xl bg-[#111116] text-white text-xs font-bold cursor-pointer"
            >
              {savingRec ? 'Menyimpan...' : 'Update Nomor OTP'}
            </button>

            <div className="pt-4 border-t border-neutral-200 space-y-2">
              <p className="text-xs font-bold text-[#D90429]">Reset Data Toko</p>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl border border-red-200 bg-red-50 text-[#D90429] text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Katalog &amp; Pengaturan Default</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await resetStoreDefaults();
                      setConfirmReset(false);
                      if (res.ok) onToast('Katalog & pengaturan dikembalikan ke default.');
                      else onError(res.error ?? 'Gagal mereset data.');
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-[#D90429] text-white text-xs font-bold cursor-pointer"
                  >
                    Ya, Reset Katalog
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[36px] px-3 rounded-lg bg-neutral-100 text-neutral-700 text-xs font-bold cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 rounded-2xl bg-white border border-neutral-200 p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-neutral-200 pb-3">
              <ShieldCheck className="w-4 h-4 text-[#D90429]" />
              <div>
                <h3 className="text-base font-extrabold text-[#111116]">
                  Manajemen Akun &amp; Hak Akses (RBAC)
                </h3>
                <p className="text-[11px] text-neutral-500">
                  Role <strong>Owner</strong> memiliki akses penuh; role <strong>Kasir</strong> mengelola operasional menu, pesanan, stok &amp; transaksi.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleAddStaff}
              className="rounded-xl bg-neutral-50 border border-neutral-200 p-3.5 space-y-2.5"
            >
              <p className="text-xs font-extrabold text-[#111116]">Tambah Akun Admin / Kasir</p>
              {staffError && (
                <p className="text-xs font-semibold text-[#D90429]">{staffError}</p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <input
                  type="text"
                  value={newStaffUsername}
                  onChange={(e) => setNewStaffUsername(e.target.value)}
                  placeholder="Username (cth: kasir1)"
                  className="min-h-[38px] px-3 rounded-lg border border-neutral-200 bg-white"
                />
                <input
                  type="text"
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="Nama Lengkap"
                  className="min-h-[38px] px-3 rounded-lg border border-neutral-200 bg-white"
                />
                <input
                  type="email"
                  value={newStaffEmail}
                  onChange={(e) => setNewStaffEmail(e.target.value)}
                  placeholder="Email (opsional)"
                  className="min-h-[38px] px-3 rounded-lg border border-neutral-200 bg-white"
                />
                <select
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value as AdminRole)}
                  className="min-h-[38px] px-3 rounded-lg border border-neutral-200 bg-white font-bold"
                >
                  <option value="kasir">Kasir (Operasional)</option>
                  <option value="owner">Owner (Akses Penuh)</option>
                </select>
                <input
                  type="password"
                  value={newStaffPass}
                  onChange={(e) => setNewStaffPass(e.target.value)}
                  placeholder="Password (min. 8 huruf & angka)"
                  className="sm:col-span-2 min-h-[38px] px-3 rounded-lg border border-neutral-200 bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={savingStaff}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-lg bg-[#D90429] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{savingStaff ? 'Menambahkan...' : 'Tambah Akun Staf'}</span>
              </button>
            </form>

            <div className="divide-y divide-neutral-100 text-xs">
              {workspace.staffAccounts.map((st) => (
                <div
                  key={st.username}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <strong className="text-[#111116]">{st.displayName}</strong>
                      <RoleBadge role={st.role} />
                      {st.isPrimaryOwner && (
                        <span className="text-[10px] font-bold text-neutral-400">
                          (Akun Utama)
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-neutral-500 font-mono-num">
                      @{st.username} {st.email ? `• ${st.email}` : ''}
                    </p>
                  </div>

                  {!st.isPrimaryOwner && st.username !== adminUsername && (
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label={`Ubah role ${st.username}`}
                        value={st.role}
                        onChange={async (e) => {
                          const res = await updateStaffAccount(st.username, {
                            role: e.target.value as AdminRole,
                          });
                          if (res.ok) onToast(`Role ${st.username} diperbarui.`);
                          else onError(res.error ?? 'Gagal mengubah role.');
                        }}
                        className="min-h-[32px] px-2 rounded-lg border border-neutral-200 bg-white text-[11px] font-bold"
                      >
                        <option value="kasir">Kasir</option>
                        <option value="owner">Owner</option>
                      </select>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await updateStaffAccount(st.username, {
                            isActive: !st.isActive,
                          });
                          if (res.ok)
                            onToast(
                              `Akun ${st.username} ${!st.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`
                            );
                        }}
                        className={`min-h-[32px] px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          st.isActive
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-neutral-100 text-neutral-500 border-neutral-200'
                        }`}
                      >
                        {st.isActive ? 'Aktif' : 'Nonaktif'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await deleteStaffAccount(st.username);
                          if (res.ok) onToast(`Akun ${st.username} dihapus.`);
                          else onError(res.error ?? 'Gagal menghapus akun.');
                        }}
                        aria-label={`Hapus akun ${st.username}`}
                        className="w-8 h-8 rounded-lg border border-neutral-200 hover:bg-red-50 hover:text-[#D90429] text-neutral-500 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-neutral-100 border border-neutral-200 p-4 text-xs text-neutral-700">
          Anda login dengan hak akses <strong>Kasir</strong>. Pengelolaan nomor OTP pemulihan, manajemen staf, dan reset data hanya dapat diakses oleh akun <strong>Owner</strong>.
        </div>
      )}

      {/* Activity Logs */}
      <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-200 flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#D90429]" />
          <h3 className="text-sm font-extrabold text-[#111116]">
            Riwayat Aktivitas Admin ({workspace.activityLogs.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                <th className="py-2.5 px-4">Waktu</th>
                <th className="py-2.5 px-3">Pengguna</th>
                <th className="py-2.5 px-3">Modul</th>
                <th className="py-2.5 px-3">Aksi</th>
                <th className="py-2.5 px-4">Detail Aktivitas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {workspace.activityLogs.slice(0, 30).map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 px-4 text-neutral-500 font-mono-num whitespace-nowrap">
                    {formatDateTimeId(log.createdAt)}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-[#111116] whitespace-nowrap">
                    @{log.actor}
                  </td>
                  <td className="py-2.5 px-3 text-neutral-600 whitespace-nowrap">{log.module}</td>
                  <td className="py-2.5 px-3 font-bold text-[#D90429] whitespace-nowrap">
                    {log.action}
                  </td>
                  <td className="py-2.5 px-4 text-neutral-700">{log.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
