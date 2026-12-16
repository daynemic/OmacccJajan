import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MessageSquareCode,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  normalizeAdminPhoneDigits,
  validateAdminUsername,
  validateOtpCode,
  validateStrongPassword,
} from '../utils/security';

interface AdminLoginModalProps {
  standalonePage?: boolean;
}

type ModalMode = 'auth' | 'forgot-request' | 'forgot-verify';

export function AdminLoginModal({ standalonePage = false }: AdminLoginModalProps) {
  const {
    isLoginModalOpen,
    setIsLoginModalOpen,
    authStatus,
    refreshAuthStatus,
    setupAdmin,
    loginWithCredentials,
    requestPasswordResetOtp,
    resetAdminPasswordWithOtp,
    navigateTo,
  } = useStore();

  const [mode, setMode] = useState<ModalMode>('auth');
  const [username, setUsername] = useState('');
  const [recoveryPhone, setRecoveryPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot-password OTP state
  const [forgotPhone, setForgotPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [otpDeliveryInfo, setOtpDeliveryInfo] = useState<{
    channel: 'webhook' | 'server_console';
    maskedPhone: string;
    expiresInSeconds: number;
  } | null>(null);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (standalonePage || isLoginModalOpen) {
      void refreshAuthStatus();
    }
  }, [standalonePage, isLoginModalOpen, refreshAuthStatus]);

  if (!standalonePage && !isLoginModalOpen) return null;

  const isFirstRunSetup = !authStatus.loading && !authStatus.initialized && !authStatus.envManaged;
  const passwordStrength = validateStrongPassword(password);
  const newPasswordStrength = validateStrongPassword(newPassword);

  const switchToForgot = () => {
    setErrorMsg('');
    setSuccessMsg('');
    setOtpCode('');
    setNewPassword('');
    setConfirmNewPassword('');
    setOtpDeliveryInfo(null);
    setMode('forgot-request');
  };

  const switchBackToLogin = (keepSuccess = false) => {
    setErrorMsg('');
    if (!keepSuccess) setSuccessMsg('');
    setOtpCode('');
    setNewPassword('');
    setConfirmNewPassword('');
    setMode('auth');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || authStatus.loading) return;

    if (isFirstRunSetup) {
      const userCheck = validateAdminUsername(username);
      if (!userCheck.valid) {
        setErrorMsg(userCheck.reason ?? 'Username tidak valid.');
        return;
      }
      if (!normalizeAdminPhoneDigits(recoveryPhone)) {
        setErrorMsg(
          'Masukkan nomor WhatsApp/HP admin yang valid (9–15 digit, contoh: 0851-9805-1191).'
        );
        return;
      }
      if (!passwordStrength.valid) {
        setErrorMsg(passwordStrength.reason ?? 'Password belum memenuhi syarat keamanan.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi password tidak cocok.');
        return;
      }
      setErrorMsg('');
      setSubmitting(true);
      const res = await setupAdmin(userCheck.clean, password, recoveryPhone.trim());
      setSubmitting(false);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Gagal membuat akun admin.');
        void refreshAuthStatus();
      } else {
        setPassword('');
        setConfirmPassword('');
        setRecoveryPhone('');
      }
      return;
    }

    if (!username.trim() || !password) {
      setErrorMsg('Username dan Password wajib diisi.');
      return;
    }

    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);
    const res = await loginWithCredentials(username, password);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Username atau password salah.');
    } else {
      setPassword('');
    }
  };

  const handleRequestOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (submitting) return;

    if (!username.trim() || !normalizeAdminPhoneDigits(forgotPhone)) {
      setErrorMsg('Masukkan username admin dan nomor WhatsApp admin terdaftar yang valid.');
      return;
    }

    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);
    const res = await requestPasswordResetOtp(username.trim(), forgotPhone.trim());
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? 'Gagal mengirim kode OTP.');
      return;
    }

    setOtpDeliveryInfo({
      channel: res.deliveryChannel ?? 'server_console',
      maskedPhone: res.maskedPhone ?? '••••',
      expiresInSeconds: res.expiresInSeconds ?? 300,
    });
    setOtpCode('');
    setMode('forgot-verify');
  };

  const handleResetWithOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const otpCheck = validateOtpCode(otpCode);
    if (!otpCheck.valid) {
      setErrorMsg(otpCheck.reason ?? 'Kode OTP harus 6 digit angka.');
      return;
    }
    if (!newPasswordStrength.valid) {
      setErrorMsg(newPasswordStrength.reason ?? 'Password baru belum memenuhi syarat keamanan.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('Konfirmasi password baru tidak cocok.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    const res = await resetAdminPasswordWithOtp(
      username.trim(),
      otpCheck.clean,
      newPassword
    );
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? 'Gagal memverifikasi OTP.');
      return;
    }

    setPassword('');
    setSuccessMsg('Password admin berhasil diubah! Silakan login dengan password baru Anda.');
    switchBackToLogin(true);
  };

  const isForgotView = !isFirstRunSetup && mode !== 'auth';
  const headingTitle = isFirstRunSetup
    ? 'Setup Admin Pertama Kali'
    : isForgotView
    ? 'Lupa Password (OTP)'
    : 'Login Admin';
  const headingSubtitle = isFirstRunSetup
    ? 'Buat kredensial admin & nomor WhatsApp pemulihan'
    : isForgotView
    ? 'Verifikasi kode OTP 6 digit ke nomor WhatsApp admin'
    : "Kelola menu, slot PS, dan pengaturan O'Mac Jajan";

  const card = (
    <div className="w-full max-w-md rounded-3xl bg-[#111116] text-white border border-white/15 shadow-2xl p-6 sm:p-8 relative max-h-[92vh] overflow-y-auto">
      {!standalonePage && (
        <button
          type="button"
          onClick={() => setIsLoginModalOpen(false)}
          aria-label="Tutup modal login admin"
          className="absolute top-4 right-4 min-h-[40px] min-w-[40px] rounded-xl text-neutral-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      <div className="flex items-center gap-3 mb-5 pr-8">
        <div className="w-11 h-11 rounded-2xl bg-[#D90429] text-white flex items-center justify-center shrink-0">
          {isFirstRunSetup ? (
            <KeyRound className="w-6 h-6" />
          ) : isForgotView ? (
            <MessageSquareCode className="w-6 h-6" />
          ) : (
            <ShieldCheck className="w-6 h-6" />
          )}
        </div>
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">{headingTitle}</h2>
          <p className="text-xs text-neutral-400">{headingSubtitle}</p>
        </div>
      </div>

      {isFirstRunSetup && (
        <div
          data-testid="first-run-setup-banner"
          className="mb-4 rounded-xl bg-amber-500/10 border border-amber-400/30 p-3 text-xs text-amber-100 leading-relaxed"
        >
          Belum ada akun admin terdaftar. Buat username, nomor WhatsApp pemulihan, &amp;
          password kuat untuk mengunci akses dashboard.
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          data-testid="login-success"
          className="mb-4 rounded-xl bg-emerald-500/15 border border-emerald-400/40 p-3 text-xs text-emerald-200 flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          data-testid="login-error"
          className="mb-4 rounded-xl bg-[#D90429]/20 border border-[#D90429]/50 p-3 text-xs text-red-200 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-[#D90429] shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* VIEW A: FORGOT PASSWORD REQUEST & VERIFY */}
      {isForgotView ? (
        <div className="space-y-4">
          {authStatus.envManaged ? (
            <div className="rounded-xl bg-[#18181F] border border-white/10 p-4 text-xs text-neutral-300 space-y-2">
              <p className="font-bold text-white">
                Akun Dikelola via Environment Secret Server
              </p>
              <p className="leading-relaxed">
                Password admin saat ini diatur melalui variabel{' '}
                <code className="text-red-300">ADMIN_PASSWORD</code> di file{' '}
                <code className="text-red-300">.env</code> atau Secrets server, sehingga
                tidak dapat direset melalui OTP browser.
              </p>
            </div>
          ) : !authStatus.hasRecoveryPhone ? (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-4 text-xs text-amber-100 space-y-2">
              <p className="font-bold text-white">
                Nomor WhatsApp Pemulihan Belum Terdaftar
              </p>
              <p className="leading-relaxed">
                Akun admin ini belum memiliki nomor WhatsApp pemulihan. Login terlebih
                dahulu lalu buka tab <strong>Keamanan Akun</strong> untuk mendaftarkan
                nomor admin.
              </p>
            </div>
          ) : mode === 'forgot-request' ? (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label
                  htmlFor="forgot-username"
                  className="block text-xs font-semibold text-neutral-300 mb-1.5"
                >
                  Username Admin
                </label>
                <input
                  id="forgot-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="Masukkan username admin"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#18181F] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D90429]"
                />
              </div>

              <div>
                <label
                  htmlFor="forgot-phone"
                  className="block text-xs font-semibold text-neutral-300 mb-1.5"
                >
                  Nomor WhatsApp Admin Terdaftar
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="forgot-phone"
                    type="tel"
                    autoComplete="tel"
                    value={forgotPhone}
                    onChange={(e) => {
                      setForgotPhone(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="Contoh: 0851-9805-1191"
                    className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl bg-[#18181F] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D90429]"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-neutral-400">
                  Kode OTP 6 digit hanya dikirim jika username &amp; nomor WhatsApp cocok
                  dengan data yang didaftarkan saat setup admin.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                data-testid="forgot-send-otp-btn"
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#D90429] text-white font-bold text-sm hover:bg-[#B80322] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageSquareCode className="w-4 h-4" />
                <span>{submitting ? 'Mengirim OTP...' : 'Kirim Kode OTP'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetWithOtp} className="space-y-4">
              {otpDeliveryInfo && (
                <div
                  data-testid="otp-delivery-banner"
                  className="rounded-xl bg-emerald-500/10 border border-emerald-400/35 p-3 text-xs text-emerald-100 leading-relaxed"
                >
                  {otpDeliveryInfo.channel === 'webhook' ? (
                    <span>
                      Kode OTP 6 digit telah dikirim ke WhatsApp admin{' '}
                      <strong className="text-white">{otpDeliveryInfo.maskedPhone}</strong>{' '}
                      (berlaku {Math.max(1, Math.round(otpDeliveryInfo.expiresInSeconds / 60))}{' '}
                      menit).
                    </span>
                  ) : (
                    <span>
                      Kode OTP 6 digit diterbitkan untuk{' '}
                      <strong className="text-white">{otpDeliveryInfo.maskedPhone}</strong>.
                      Gateway WhatsApp belum diatur di <code className="text-emerald-200">.env</code>,
                      cek terminal server Node.js untuk membaca kode OTP (berlaku{' '}
                      {Math.max(1, Math.round(otpDeliveryInfo.expiresInSeconds / 60))}{' '}
                      menit).
                    </span>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="reset-otp-code"
                  className="block text-xs font-semibold text-neutral-300 mb-1.5"
                >
                  Kode OTP (6 Digit)
                </label>
                <input
                  id="reset-otp-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  value={otpCode}
                  onChange={(e) => {
                    setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                    setErrorMsg('');
                  }}
                  placeholder="123456"
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#18181F] border border-white/15 text-base font-extrabold tracking-[0.35em] text-center text-white placeholder:text-neutral-600 focus:outline-none focus:border-[#D90429]"
                />
              </div>

              <div>
                <label
                  htmlFor="reset-new-password"
                  className="block text-xs font-semibold text-neutral-300 mb-1.5"
                >
                  Password Baru
                </label>
                <div className="relative">
                  <input
                    id="reset-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="Min. 8 karakter, huruf & angka"
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-xl bg-[#18181F] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D90429]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] rounded-lg text-neutral-400 hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {newPassword.length > 0 && (
                  <p
                    className={`mt-1.5 text-[11px] flex items-center gap-1.5 ${
                      newPasswordStrength.valid ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {newPasswordStrength.valid ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Password baru memenuhi standar keamanan.</span>
                      </>
                    ) : (
                      <span>{newPasswordStrength.reason}</span>
                    )}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reset-confirm-password"
                  className="block text-xs font-semibold text-neutral-300 mb-1.5"
                >
                  Konfirmasi Password Baru
                </label>
                <input
                  id="reset-confirm-password"
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmNewPassword}
                  onChange={(e) => {
                    setConfirmNewPassword(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="Ulangi password baru"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#18181F] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D90429]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                data-testid="forgot-reset-submit-btn"
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#D90429] text-white font-bold text-sm hover:bg-[#B80322] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>{submitting ? 'Memverifikasi OTP...' : 'Ubah Password & Simpan'}</span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleRequestOtp()}
                data-testid="forgot-resend-otp-btn"
                className="w-full min-h-[40px] px-4 py-2 rounded-xl border border-white/15 text-xs font-semibold text-neutral-300 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                Kirim Ulang Kode OTP
              </button>
            </form>
          )}

          <button
            type="button"
            onClick={() => switchBackToLogin(false)}
            data-testid="back-to-login-btn"
            className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-white/15 text-xs font-semibold text-neutral-300 hover:text-white hover:bg-white/5 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Login Admin</span>
          </button>
        </div>
      ) : (
        /* VIEW B: FIRST-RUN SETUP OR STANDARD LOGIN */
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="admin-username"
              className="block text-xs font-semibold text-neutral-300 mb-1.5"
            >
              {isFirstRunSetup ? 'Username Admin' : 'Username atau Email Admin'}
            </label>
            <input
              id="admin-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setErrorMsg('');
              }}
              placeholder={
                isFirstRunSetup ? 'Contoh: admin_omac' : 'Masukkan username atau email'
              }
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#18181F] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D90429]"
            />
          </div>

          {isFirstRunSetup && (
            <div>
              <label
                htmlFor="admin-recovery-phone"
                className="block text-xs font-semibold text-neutral-300 mb-1.5"
              >
                Nomor WhatsApp Admin (Untuk OTP Lupa Password)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-recovery-phone"
                  type="tel"
                  autoComplete="tel"
                  value={recoveryPhone}
                  onChange={(e) => {
                    setRecoveryPhone(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="Contoh: 0851-9805-1191"
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl bg-[#18181F] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D90429]"
                />
              </div>
              <p className="mt-1 text-[11px] text-neutral-400">
                Dipakai menerima kode OTP 6 digit jika suatu saat Anda lupa password admin.
              </p>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-neutral-300"
              >
                Password
              </label>
              {!isFirstRunSetup && !authStatus.loading && (
                <button
                  type="button"
                  onClick={switchToForgot}
                  data-testid="open-forgot-password-btn"
                  className="text-xs font-semibold text-red-400 hover:text-red-300 underline underline-offset-2 cursor-pointer"
                >
                  Lupa Password?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={isFirstRunSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="••••••••"
                className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-xl bg-[#18181F] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D90429]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                data-testid="toggle-password-visibility"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] rounded-lg text-neutral-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {isFirstRunSetup && password.length > 0 && (
              <p
                className={`mt-1.5 text-[11px] flex items-center gap-1.5 ${
                  passwordStrength.valid ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {passwordStrength.valid ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Password memenuhi standar keamanan.</span>
                  </>
                ) : (
                  <span>{passwordStrength.reason}</span>
                )}
              </p>
            )}
          </div>

          {isFirstRunSetup && (
            <div>
              <label
                htmlFor="admin-confirm-password"
                className="block text-xs font-semibold text-neutral-300 mb-1.5"
              >
                Konfirmasi Password
              </label>
              <input
                id="admin-confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="Ulangi password"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#18181F] border border-white/15 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D90429]"
              />
            </div>
          )}

          <div className="rounded-xl bg-[#18181F] border border-white/10 p-3 text-[11px] text-neutral-400 flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Dilindungi verifikasi server, pembatasan percobaan login (anti brute-force), dan
              sesi token memori tanpa penyimpanan sandi di browser.
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting || authStatus.loading}
            data-testid="admin-login-submit"
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#D90429] text-white font-bold text-sm hover:bg-[#B80322] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            <span>
              {authStatus.loading
                ? 'Memeriksa status...'
                : submitting
                ? 'Memproses...'
                : isFirstRunSetup
                ? 'Aktifkan Akun Admin & Masuk'
                : 'Masuk ke Dashboard'}
            </span>
          </button>

          {standalonePage && (
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-white/15 text-xs font-semibold text-neutral-300 hover:text-white hover:bg-white/5 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Halaman Pelanggan</span>
            </button>
          )}
        </form>
      )}
    </div>
  );

  if (standalonePage) {
    return (
      <div className="min-h-screen bg-[#111116] flex items-center justify-center p-4">
        {card}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={headingTitle}
    >
      <div
        onClick={() => setIsLoginModalOpen(false)}
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
      />
      <div className="relative z-10 w-full max-w-md">{card}</div>
    </div>
  );
}
