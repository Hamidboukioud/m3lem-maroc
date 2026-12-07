import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AdminDashboard } from './components/AdminDashboard';
import { ArtisanProfileView } from './components/ArtisanProfileView';
import { Footer } from './components/Footer';
import { Header, type PageView } from './components/Header';
import { JoinArtisanPage } from './components/JoinArtisanPage';
import { PublicMarketplace, type SearchFilters } from './components/PublicMarketplace';
import { AboutPage, ContactPage, LegalPage } from './components/StaticPages';
import { ToastContainer, type ToastItem } from './components/Toast';
import { apiFetch } from './lib/api';
import type {
  Artisan,
  AuthSession,
  City,
  FeaturedReview,
  HomepageSettings,
  Language,
  Profession,
  Region,
} from './types/marketplace';

const DEFAULT_SETTINGS: HomepageSettings = {
  hero_title_ar: 'قلب على معلمك، وخدمتك تلقاها.',
  hero_title_fr: 'Trouvez votre maître artisan, votre service vous attend.',
  hero_subtitle_ar:
    'الدليل المغربي الموثوق للتواصل المباشر مع أمهر الصناع والحرفيين والتقنيين عبر جميع جهات المملكة الـ 12 وكافة المدن المغربية.',
  hero_subtitle_fr:
    'La plateforme marocaine de référence pour contacter directement les meilleurs artisans et techniciens dans toutes les villes des 12 régions du Royaume.',
  announcement_ar:
    '20 حرفة مغربية · أكثر من 75 مدينة عبر كافة جهات المملكة · تواصل مباشر مع أمهر المعلمين.',
  announcement_fr:
    '20 métiers marocains · Plus de 75 villes du Royaume · Contact direct avec les meilleurs artisans.',
  hero_image_url: '/src/assets/images/hero_moroccan_craftsman_1796635337515.jpg',
  promo_banner_url: '/src/assets/images/banner_riad_renovation_1796635339632.jpg',
  bank_name: 'CIH Bank / التجاري وفا بنك',
  bank_rib: '230 780 00004819200150 44',
  bank_holder: 'M3ALLEM MAROC SARL',
  support_phone: '+212 522 48 91 20',
  support_whatsapp: '+212 661 48 91 20',
  support_email: 'contact@m3allem-maroc.ma',
};

const INITIAL_FILTERS: SearchFilters = {
  q: '',
  professionId: 0,
  regionId: 0,
  cityId: 0,
  minRating: 0,
};

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const [view, setView] = useState<PageView>('home');
  const [selectedArtisanId, setSelectedArtisanId] = useState<string | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);

  const [regions, setRegions] = useState<Region[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [professions, setProfessions] = useState<Profession[]>([]);
  const [featuredReviews, setFeaturedReviews] = useState<FeaturedReview[]>([]);
  const [totalArtisans, setTotalArtisans] = useState<number>(0);
  const [settings, setSettings] = useState<HomepageSettings>(DEFAULT_SETTINGS);

  const [filters, setFilters] = useState<SearchFilters>(INITIAL_FILTERS);
  const [artisans, setArtisans] = useState<Artisan[]>([]);
  const [loadingArtisans, setLoadingArtisans] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const pushToast = useCallback((type: 'success' | 'error', message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const loadBootstrap = useCallback(async () => {
    try {
      const data = await apiFetch<{
        regions: Region[];
        cities: City[];
        professions: Profession[];
        featuredReviews: FeaturedReview[];
        totalArtisans?: number;
        settings: HomepageSettings;
      }>('/api/bootstrap');
      setRegions(data.regions);
      setCities(data.cities);
      setProfessions(data.professions);
      setFeaturedReviews(data.featuredReviews || []);
      setTotalArtisans(data.totalArtisans || 0);
      setSettings(data.settings);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to load marketplace data');
    }
  }, [pushToast]);

  const loadArtisans = useCallback(async () => {
    setLoadingArtisans(true);
    try {
      const params = new URLSearchParams();
      if (filters.q.trim()) params.set('q', filters.q.trim());
      if (filters.professionId > 0) params.set('professionId', String(filters.professionId));
      if (filters.regionId > 0) params.set('regionId', String(filters.regionId));
      if (filters.cityId > 0) params.set('cityId', String(filters.cityId));
      if (filters.minRating > 0) params.set('minRating', String(filters.minRating));

      const data = await apiFetch<{ artisans: Artisan[] }>(
        `/api/artisans?${params.toString()}`
      );
      setArtisans(data.artisans);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to load artisans');
    } finally {
      setLoadingArtisans(false);
    }
  }, [filters, pushToast]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadArtisans();
    }, 120);
    return () => clearTimeout(timer);
  }, [loadArtisans]);

  const navigate = (nextView: PageView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectArtisan = (id: string) => {
    setSelectedArtisanId(id);
    navigate('artisan-profile');
  };

  const handleContactClick = (id: string) => {
    apiFetch(`/api/artisans/${id}/contact-click`, { method: 'POST' }).catch(() => {});
  };

  const handleRefreshPublic = () => {
    loadBootstrap();
    loadArtisans();
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1A1F1D]">
        <Header
          lang={lang}
          activeView={view}
          session={session}
          onNavigate={navigate}
        />

        <main className="flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${view}-${selectedArtisanId || ''}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              {(view === 'home' || view === 'professions' || view === 'cities') && (
                <PublicMarketplace
                  lang={lang}
                  mode={view}
                  settings={settings}
                  regions={regions}
                  cities={cities}
                  professions={professions}
                  artisans={artisans}
                  featuredReviews={featuredReviews}
                  totalArtisans={totalArtisans}
                  loadingArtisans={loadingArtisans}
                  filters={filters}
                  onChangeFilters={(partial) =>
                    setFilters((prev) => ({ ...prev, ...partial }))
                  }
                  onResetFilters={() => setFilters(INITIAL_FILTERS)}
                  onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'fr' : 'ar'))}
                  onSelectArtisan={handleSelectArtisan}
                  onContactClick={handleContactClick}
                  onJoinArtisan={() => navigate('join-artisan')}
                  onNavigateDirectory={() => {
                    setView('home');
                    setTimeout(() => {
                      document
                        .getElementById('artisan-directory-section')
                        ?.scrollIntoView({ behavior: 'smooth' });
                    }, 120);
                  }}
                />
              )}

              {view === 'artisan-profile' && selectedArtisanId && (
                <ArtisanProfileView
                  artisanId={selectedArtisanId}
                  lang={lang}
                  onBack={() => navigate('home')}
                  onNotify={pushToast}
                />
              )}

              {view === 'join-artisan' && (
                <JoinArtisanPage
                  lang={lang}
                  professions={professions}
                  cities={cities}
                  onNotify={pushToast}
                  onBackHome={() => navigate('home')}
                />
              )}

              {view === 'about' && <AboutPage lang={lang} />}

              {view === 'contact' && (
                <ContactPage lang={lang} settings={settings} onNotify={pushToast} />
              )}

              {(view === 'terms' || view === 'privacy') && (
                <LegalPage lang={lang} mode={view} />
              )}

              {view === 'admin-dashboard' && (
                <AdminDashboard
                  lang={lang}
                  session={session}
                  regions={regions}
                  settings={settings}
                  onLoginSuccess={(nextSession) => setSession(nextSession)}
                  onLogout={() => {
                    setSession(null);
                    navigate('home');
                  }}
                  onNotify={pushToast}
                  onRefreshPublic={handleRefreshPublic}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        <Footer
          lang={lang}
          settings={settings}
          onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'fr' : 'ar'))}
          onNavigate={navigate}
        />

        <ToastContainer
          toasts={toasts}
          onDismiss={(id) =>
            setToasts((prev) => prev.filter((item) => item.id !== id))
          }
        />
      </div>
    </MotionConfig>
  );
}
