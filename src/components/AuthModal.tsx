import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Cloud,
  LogIn,
  LogOut,
  Mail,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  getUserInitials,
  validateProfileInput,
} from '../engine/accountValidation';
import type { UserProfileRecord } from '../firebase';

export type AuthModalTab = 'login' | 'register' | 'profile';

interface AuthModalProps {
  open: boolean;
  initialTab: AuthModalTab;
  user: User | null;
  profile: UserProfileRecord | null;
  needsProfileCompletion: boolean;
  authLoading: boolean;
  authError: string;
  cloudSessionCount: number;
  onClose: () => void;
  onGoogleAuth: (prefill?: { displayName: string; targetRole: string }) => Promise<void>;
  onCompleteProfile: (input: { displayName: string; targetRole: string }) => Promise<void>;
  onUpdateProfile: (input: { displayName: string; targetRole: string }) => Promise<void>;
  onSignOut: () => Promise<void>;
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.29v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l4-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l4 3.1c.94-2.84 3.59-4.95 6.71-4.95z"
      />
    </svg>
  );
}

export function AuthModal({
  open,
  initialTab,
  user,
  profile,
  needsProfileCompletion,
  authLoading,
  authError,
  cloudSessionCount,
  onClose,
  onGoogleAuth,
  onCompleteProfile,
  onUpdateProfile,
  onSignOut,
}: AuthModalProps) {
  const [tab, setTab] = useState<AuthModalTab>(initialTab);
  const [displayName, setDisplayName] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [formError, setFormError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFormError('');
    setSavedNotice('');
    if (user) {
      setTab('profile');
      setDisplayName(profile?.displayName || user.displayName || '');
      setTargetRole(profile?.targetRole || '');
    } else {
      setTab(initialTab === 'profile' ? 'login' : initialTab);
      setDisplayName('');
      setTargetRole('');
    }
  }, [open, initialTab, user, profile]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, submitting]);

  if (!open) return null;

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const prefillName = displayName.trim();
    const prefillRole = targetRole.trim();
    if (prefillName.length > BLUEPRINT_LIMITS.displayNameMax) {
      setFormError(`Ad soyad en fazla ${BLUEPRINT_LIMITS.displayNameMax} karakter olabilir.`);
      return;
    }
    if (prefillRole.length > BLUEPRINT_LIMITS.targetRoleMax) {
      setFormError(`Hedef pozisyon en fazla ${BLUEPRINT_LIMITS.targetRoleMax} karakter olabilir.`);
      return;
    }
    await onGoogleAuth(
      prefillName || prefillRole
        ? { displayName: prefillName, targetRole: prefillRole }
        : undefined,
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSavedNotice('');
    const validation = validateProfileInput({ displayName, targetRole });
    if (!validation.ok) {
      setFormError(validation.error || 'Profil bilgileri geçersiz.');
      return;
    }
    setSubmitting(true);
    try {
      if (needsProfileCompletion) {
        await onCompleteProfile({
          displayName: validation.displayName,
          targetRole: validation.targetRole,
        });
        setSavedNotice('Kaydın tamamlandı ve profilin oluşturuldu.');
      } else {
        await onUpdateProfile({
          displayName: validation.displayName,
          targetRole: validation.targetRole,
        });
        setSavedNotice('Profil bilgilerin güncellendi.');
      }
    } catch {
      setFormError('Profil kaydedilemedi. Lütfen tekrar dene.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeError = formError || authError;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      data-testid="auth-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C2127]/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[#DFD9CC] bg-white shadow-[0_24px_60px_-24px_rgba(12,33,39,0.45)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#EAE5DA] bg-[#FAF8F4] px-6 py-5">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#0F766E]">
              CV Röntgeni Hesabı
            </p>
            <h2 id="auth-modal-title" className="mt-0.5 text-xl font-bold text-[#0C2127]">
              {user
                ? needsProfileCompletion
                  ? 'Kaydını Tamamla'
                  : 'Hesap ve Profil'
                : tab === 'register'
                  ? 'Ücretsiz Hesap Oluştur'
                  : 'Hesabına Giriş Yap'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Pencereyi kapat"
            className="rounded-lg p-1.5 text-stone-500 transition-colors hover:bg-[#EFECE4] hover:text-[#0C2127] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {!user ? (
            <>
              {/* Login / Register Segmented Tabs */}
              <div
                role="tablist"
                aria-label="Hesap işlemi seçimi"
                className="grid grid-cols-2 rounded-xl border border-[#E6E1D6] bg-[#FAF8F4] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'login'}
                  onClick={() => {
                    setTab('login');
                    setFormError('');
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    tab === 'login'
                      ? 'bg-white text-[#0C2127] shadow-xs ring-1 ring-[#E2DDD2]'
                      : 'text-stone-600 hover:text-[#0C2127]'
                  }`}
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  Giriş Yap
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'register'}
                  onClick={() => {
                    setTab('register');
                    setFormError('');
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    tab === 'register'
                      ? 'bg-white text-[#0C2127] shadow-xs ring-1 ring-[#E2DDD2]'
                      : 'text-stone-600 hover:text-[#0C2127]'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Kayıt Ol
                </button>
              </div>

              {tab === 'login' ? (
                <div className="space-y-4">
                  <p className="text-sm leading-relaxed text-stone-600">
                    Google hesabınla giriş yaparak kayıtlı son 3 CV analizine farklı cihazlardan
                    erişebilir ve profil ayarlarını saklayabilirsin.
                  </p>

                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => void onGoogleAuth()}
                    className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#D4CEC0] bg-white px-4 py-3 text-sm font-semibold text-[#0C2127] shadow-xs transition-all hover:border-[#0F766E] hover:bg-[#FAF8F4] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                  >
                    <GoogleIcon />
                    {authLoading ? 'Bağlanıyor…' : 'Google ile Giriş Yap'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleRegisterSubmit} className="space-y-4">
                  <p className="text-sm leading-relaxed text-stone-600">
                    Profil bilgilerini isteğe bağlı olarak şimdiden doldur, ardından Google
                    hesabınla tek tıkla kaydını tamamla.
                  </p>

                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="register-display-name"
                        className="block text-xs font-semibold text-[#0C2127]"
                      >
                        Ad Soyad <span className="font-normal text-stone-400">(isteğe bağlı)</span>
                      </label>
                      <input
                        id="register-display-name"
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.displayNameMax}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Örn. Deniz Kaya"
                        className="mt-1 w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="register-target-role"
                        className="block text-xs font-semibold text-[#0C2127]"
                      >
                        Hedef Pozisyon{' '}
                        <span className="font-normal text-stone-400">(isteğe bağlı)</span>
                      </label>
                      <input
                        id="register-target-role"
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.targetRoleMax}
                        value={targetRole}
                        onChange={(e) => setTargetRole(e.target.value)}
                        placeholder="Örn. Kıdemli Yazılım Mühendisi"
                        className="mt-1 w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#0F766E] px-4 py-3 text-sm font-semibold text-white shadow-xs transition-all hover:bg-[#115E59] active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                  >
                    <GoogleIcon />
                    {authLoading ? 'Hesap oluşturuluyor…' : 'Google ile Kayıt Ol'}
                  </button>
                </form>
              )}

              {/* Privacy / Benefits note */}
              <div className="rounded-xl border border-[#EFECE4] bg-[#FAF8F4] p-3.5 space-y-2 text-xs text-stone-600">
                <div className="flex items-start gap-2">
                  <ShieldCheck
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]"
                    aria-hidden="true"
                  />
                  <span>
                    Hesapsız kullanım her zaman açıktır; giriş yaptığında son 3 analizin yalnızca
                    sana özel alanda saklanır.
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <Cloud
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]"
                    aria-hidden="true"
                  />
                  <span>CV ayrıştırma motoru yine tamamen tarayıcında çalışır.</span>
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Signed-in Identity Summary */}
              <div className="flex items-center gap-3.5 rounded-xl border border-[#EAE5DA] bg-[#FAF8F4] p-3.5">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={displayName || user.email || 'Profil fotoğrafı'}
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 rounded-full border border-[#DFD9CC] object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0F766E] text-sm font-bold text-white shrink-0">
                    {getUserInitials(displayName || user.displayName, user.email)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#0C2127]">
                    {profile?.displayName || user.displayName || 'CV Röntgeni Üyesi'}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-stone-500">
                    <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{user.email}</span>
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-[#0F766E] shrink-0">
                  <UserCheck className="h-3 w-3" aria-hidden="true" />
                  Doğrulandı
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="profile-display-name"
                    className="block text-xs font-semibold text-[#0C2127]"
                  >
                    Ad Soyad
                  </label>
                  <input
                    id="profile-display-name"
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.displayNameMax}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Adın ve soyadın"
                    className="mt-1 w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-target-role"
                    className="block text-xs font-semibold text-[#0C2127]"
                  >
                    Hedef Pozisyon
                  </label>
                  <input
                    id="profile-target-role"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.targetRoleMax}
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="Örn. Ürün Yöneticisi, Veri Analisti"
                    className="mt-1 w-full rounded-xl border border-[#DFD9CC] bg-[#FAF8F4] px-3.5 py-2.5 text-sm text-[#0C2127] placeholder:text-stone-400 focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-[#EFECE4] bg-[#FAF8F4] px-3.5 py-2.5 text-xs text-stone-600">
                <span className="inline-flex items-center gap-1.5">
                  <Cloud className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                  Hesapla eşzamanlı kayıtlı analiz
                </span>
                <span className="font-mono font-semibold text-[#0C2127] tabular-nums">
                  {cloudSessionCount}/3
                </span>
              </div>

              {savedNotice && (
                <p
                  role="status"
                  className="flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2 text-xs font-medium text-[#0F766E]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {savedNotice}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFD9CC] bg-white px-3.5 py-2.5 text-xs font-semibold text-stone-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Çıkış Yap
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-[#115E59] active:scale-[0.98] disabled:opacity-60 cursor-pointer"
                >
                  {submitting
                    ? 'Kaydediliyor…'
                    : needsProfileCompletion
                      ? 'Hesabı Oluştur'
                      : 'Değişiklikleri Kaydet'}
                </button>
              </div>
            </form>
          )}

          {activeError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
            >
              {activeError}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
