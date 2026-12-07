import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { t } from '../i18n/translations';
import type { AuthSession, Language } from '../types/marketplace';

export type PageView =
  | 'home'
  | 'professions'
  | 'cities'
  | 'about'
  | 'contact'
  | 'terms'
  | 'privacy'
  | 'artisan-profile'
  | 'join-artisan'
  | 'admin-dashboard';

export function Header({
  lang,
  activeView,
  session,
  onNavigate,
}: {
  lang: Language;
  activeView: PageView;
  session: AuthSession | null;
  onNavigate: (view: PageView) => void;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const tr = t(lang);

  const navItems: Array<{ view: PageView; label: string }> = [
    { view: 'home', label: tr.navHome },
    { view: 'professions', label: tr.navProfessions },
    { view: 'cities', label: tr.navCities },
    { view: 'about', label: tr.navAbout },
    { view: 'contact', label: tr.navContact },
  ];

  const primaryActionView: PageView =
    session?.role === 'admin' ? 'admin-dashboard' : 'join-artisan';
  const primaryActionLabel =
    session?.role === 'admin'
      ? tr.navAdminDashboard
      : lang === 'ar'
      ? 'سجل كمعلم'
      : 'Devenir Artisan';

  return (
    <header className="sticky top-0 z-40 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E6E2D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand title wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            onNavigate('home');
          }}
          className="text-xl font-extrabold tracking-tight text-[#0B3B2B] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C6973F]"
        >
          {tr.brandName}
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav
          className="hidden md:flex items-center gap-7 text-sm font-semibold text-[#1A1F1D]/75"
          aria-label="Primary navigation"
        >
          {navItems.map((item) => (
            <button
              key={item.view}
              type="button"
              onClick={() => onNavigate(item.view)}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeView === item.view
                  ? 'text-[#0B3B2B] border-[#C6973F]'
                  : 'border-transparent hover:text-[#0B3B2B] hover:border-[#C6973F]/50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 primary CTA + mobile drawer toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate(primaryActionView);
            }}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-bold text-[#FAF9F6] bg-[#0B3B2B] hover:bg-[#082A1E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {primaryActionLabel}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg border border-[#E6E2D8] text-[#0B3B2B] min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-b border-[#E6E2D8] px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.view}
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate(item.view);
              }}
              className={`block w-full text-start px-3 py-2.5 rounded-lg text-sm font-semibold ${
                activeView === item.view
                  ? 'bg-[#0B3B2B]/5 text-[#0B3B2B]'
                  : 'text-[#1A1F1D]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate(primaryActionView);
            }}
            className="w-full mt-2 px-4 py-2.5 text-sm font-bold text-[#FAF9F6] bg-[#0B3B2B] rounded-lg text-center"
          >
            {primaryActionLabel}
          </button>
        </div>
      )}
    </header>
  );
}
