import { useState } from 'react';
import type { User } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { LogIn, Menu, UserPlus, X } from 'lucide-react';
import { getUserInitials } from '../engine/accountValidation';
import type { UserProfileRecord } from '../firebase';
import type { AuthModalTab } from './AuthModal';

export type NavSection =
  | 'kontrol'
  | 'karsilastir'
  | 'rehber'
  | 'liste'
  | 'sablonlar'
  | 'sss'
  | 'hakkimizda';

interface HeaderProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  user: User | null;
  profile: UserProfileRecord | null;
  authReady: boolean;
  onOpenAuth: (tab: AuthModalTab) => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string }> = [
  { id: 'kontrol', label: 'Analiz' },
  { id: 'karsilastir', label: 'Karşılaştır' },
  { id: 'rehber', label: 'ATS rehberi' },
  { id: 'liste', label: 'Kontrol listesi' },
  { id: 'sablonlar', label: 'Şablonlar' },
  { id: 'sss', label: 'SSS' },
  { id: 'hakkimizda', label: 'Hakkımızda' },
];

export function Header({
  activeSection,
  onNavigate,
  user,
  profile,
  authReady,
  onOpenAuth,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (id: NavSection) => {
    setMobileOpen(false);
    onNavigate(id);
  };

  const displayName = profile?.displayName || user?.displayName || user?.email || 'Hesabım';

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E0D5]/90 bg-[#FBF9F5]/88 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-5 sm:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="#kontrol"
          onClick={(e) => {
            e.preventDefault();
            handleSelect('kontrol');
          }}
          className="font-display text-lg font-extrabold tracking-tight text-[#0C2127] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
        >
          CV<span className="text-[#0F766E]">Röntgeni</span>
        </a>

        {/* Zone 2: Clean single-line text nav links with smooth sliding underline */}
        <nav aria-label="Ana gezinme" className="hidden lg:flex items-center gap-5">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  handleSelect(item.id);
                }}
                className={`relative py-2 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 ${
                  isActive ? 'text-[#0C2127]' : 'text-stone-600 hover:text-[#0C2127]'
                }`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-x-0 -bottom-[1px] h-[2px] rounded-full bg-[#0F766E]"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Auth buttons / signed-in profile chip + mobile menu trigger */}
        <div className="flex items-center gap-2.5 shrink-0">
          {authReady && user ? (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenAuth('profile');
              }}
              aria-label={`Hesabım: ${displayName}`}
              className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-[#D9D3C5] bg-white px-3 py-1.5 text-sm font-semibold text-[#0C2127] shadow-2xs transition-colors hover:border-[#0F766E] hover:bg-[#FAF8F4] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0F766E] text-[11px] font-bold text-white">
                  {getUserInitials(displayName, user.email)}
                </span>
              )}
              <span className="max-w-[120px] truncate">{displayName}</span>
            </button>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth('login');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4CEC0] bg-white px-3.5 py-2 text-sm font-semibold text-[#0C2127] transition-all duration-150 hover:border-[#0F766E] hover:bg-[#FAF8F4] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <LogIn className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
                Giriş Yap
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth('register');
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0C2127] px-3.5 py-2 text-sm font-semibold text-[#F8F6F1] shadow-xs transition-all duration-150 hover:bg-[#14343D] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Kayıt Ol
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Menüyü kapat' : 'Menüyü aç'}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DDD7C9] bg-white text-[#0C2127] transition-colors hover:bg-stone-50 lg:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet slide-down drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="border-t border-[#E5E0D5] bg-[#FBF9F5] px-5 py-4 lg:hidden"
          >
            <nav aria-label="Mobil gezinme" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      handleSelect(item.id);
                    }}
                    className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive ? 'bg-teal-50 text-[#0F766E]' : 'text-stone-700 hover:bg-stone-100/70'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}

              <div className="mt-3 border-t border-[#E5E0D5] pt-3">
                {authReady && user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenAuth('profile');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg border border-[#D4CEC0] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0C2127] cursor-pointer"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0F766E] text-[11px] font-bold text-white shrink-0">
                      {getUserInitials(displayName, user.email)}
                    </span>
                    <span className="truncate">{displayName}</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        onOpenAuth('login');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4CEC0] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0C2127] cursor-pointer"
                    >
                      <LogIn className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                      Giriş Yap
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        onOpenAuth('register');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2.5 text-sm font-semibold text-white cursor-pointer"
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      Kayıt Ol
                    </button>
                  </div>
                )}
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
