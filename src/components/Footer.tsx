import { Globe } from 'lucide-react';
import { t } from '../i18n/translations';
import type { HomepageSettings, Language } from '../types/marketplace';
import type { PageView } from './Header';
import { MoroccanStarSVG } from './MoroccanBrandMarks';

export function Footer({
  lang,
  settings,
  onToggleLang,
  onNavigate,
}: {
  lang: Language;
  settings: HomepageSettings;
  onToggleLang: () => void;
  onNavigate: (view: PageView) => void;
}) {
  const tr = t(lang);

  return (
    <footer className="bg-[#082A1E] text-[#FAF9F6] border-t border-[#C6973F]/25 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-3">
              <MoroccanStarSVG className="w-7 h-7 text-[#C6973F]" />
              <span className="text-xl font-extrabold tracking-tight text-white">
                {tr.brandName}
              </span>
            </div>
            <p className="text-sm text-[#FAF9F6]/75 leading-relaxed max-w-md">
              {tr.footerAbout}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4 text-xs font-mono-num text-[#FAF9F6]/80">
              <span>{settings.support_phone}</span>
              <span aria-hidden="true">·</span>
              <span>{settings.support_email}</span>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-sm font-bold text-[#C6973F]">{tr.footerLinks}</h3>
            <ul className="space-y-2 text-sm text-[#FAF9F6]/80">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {tr.navHome}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('professions')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {tr.navProfessions}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('cities')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {tr.navCities}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {tr.navAbout}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {tr.navContact}
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-bold text-[#C6973F]">{tr.footerLegal}</h3>
            <ul className="space-y-2 text-sm text-[#FAF9F6]/80">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('terms')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {tr.termsTitle}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('privacy')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {tr.privacyTitle}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('join-artisan')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {lang === 'ar' ? 'سجل كمعلم' : 'Devenir Artisan'}
                </button>
              </li>
            </ul>

            <div className="pt-3">
              <button
                type="button"
                onClick={onToggleLang}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#C6973F]/40 text-xs font-semibold text-[#FAF9F6] hover:bg-[#0B3B2B] transition-colors cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-[#C6973F]" />
                <span>{tr.switchLang}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#FAF9F6]/60">
          <div className="flex items-center gap-3">
            <span>
              © {new Date().getFullYear()} M3ALLEM MAROC (معلم المغرب).{' '}
              {lang === 'ar' ? 'جميع الحقوق محفوظة.' : 'Tous droits réservés.'}
            </span>
            {/* Discrete dot button for Owner Admin access */}
            <button
              type="button"
              onClick={() => onNavigate('admin-dashboard')}
              aria-label="Owner Administration"
              title="•"
              className="w-2.5 h-2.5 rounded-full bg-white/25 hover:bg-[#D4AF37] transition-colors cursor-pointer shrink-0"
            />
          </div>
          <span>
            {lang === 'ar'
              ? 'المملكة المغربية · جميع المدن والجهات'
              : 'Royaume du Maroc · Toutes les villes et régions'}
          </span>
        </div>
      </div>
    </footer>
  );
}
