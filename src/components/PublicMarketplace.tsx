import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Globe, MapPin, Quote, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { t } from '../i18n/translations';
import type {
  Artisan,
  City,
  FeaturedReview,
  HomepageSettings,
  Language,
  Profession,
  Region,
} from '../types/marketplace';
import { ArtisanCard } from './ArtisanCard';
import { CraftImage, MoroccanStarSVG, ProfessionIcon } from './MoroccanBrandMarks';

export interface SearchFilters {
  q: string;
  professionId: number;
  regionId: number;
  cityId: number;
  minRating: number;
}

const PAGE_SIZE = 12;

const HERO_ARTISAN_SHOWCASE = [
  {
    src: '/src/assets/images/mason_morocco_portrait_1796638450391.jpg',
    slug: 'builder',
    ar: 'معلم بناء وترميم',
    fr: 'Maçon & Bâtiment',
    cityAr: 'مراكش',
    cityFr: 'Marrakech',
  },
  {
    src: '/src/assets/images/aluminum_tech_morocco_1796638451143.jpg',
    slug: 'aluminum-technician',
    ar: 'تقني الألمنيوم و PVC',
    fr: 'Menuisier Aluminium',
    cityAr: 'الدار البيضاء',
    cityFr: 'Casablanca',
  },
  {
    src: '/src/assets/images/carpenter_cedar_fes_1796638452015.jpg',
    slug: 'carpenter',
    ar: 'نجار الخشب والأثاث',
    fr: 'Menuisier Bois',
    cityAr: 'فاس',
    cityFr: 'Fès',
  },
  {
    src: '/src/assets/images/electrician_panel_rabat_1796638452543.jpg',
    slug: 'electrician',
    ar: 'كهربائي المنازل',
    fr: 'Électricien',
    cityAr: 'الرباط',
    cityFr: 'Rabat',
  },
  {
    src: '/src/assets/images/plumber_morocco_man_1796638451917.jpg',
    slug: 'plumber',
    ar: 'رصاص وسباك',
    fr: 'Plombier Sanitaire',
    cityAr: 'أكادير',
    cityFr: 'Agadir',
  },
  {
    src: '/src/assets/images/zellige_artisan_fes_1796638468566.jpg',
    slug: 'tiler',
    ar: 'زلايجي ومبلط',
    fr: 'Carreleur & Zellige',
    cityAr: 'فاس',
    cityFr: 'Fès',
  },
  {
    src: '/src/assets/images/painter_wall_casablanca_1796638453198.jpg',
    slug: 'painter',
    ar: 'صباغ وديكور',
    fr: 'Peintre Décorateur',
    cityAr: 'طنجة',
    cityFr: 'Tanger',
  },
  {
    src: '/src/assets/images/plasterer_gebs_artisan_1796638452463.jpg',
    slug: 'plasterer',
    ar: 'معلم الجبس',
    fr: 'Plâtrier & Gebs',
    cityAr: 'مكناس',
    cityFr: 'Meknès',
  },
  {
    src: '/src/assets/images/blacksmith_wrought_iron_1796638453433.jpg',
    slug: 'blacksmith',
    ar: 'حداد وفنان الحديد',
    fr: 'Ferronnier d’Art',
    cityAr: 'وجدة',
    cityFr: 'Oujda',
  },
  {
    src: '/src/assets/images/ac_tech_morocco_1796638468451.jpg',
    slug: 'ac-technician',
    ar: 'تقني التكييف',
    fr: 'Climatisation',
    cityAr: 'تطوان',
    cityFr: 'Tétouan',
  },
  {
    src: '/src/assets/images/solar_installer_ouarzazate_1796638469920.jpg',
    slug: 'solar-technician',
    ar: 'الطاقة الشمسية',
    fr: 'Installateur Solaire',
    cityAr: 'ورزازات',
    cityFr: 'Ouarzazate',
  },
  {
    src: '/src/assets/images/tadelakt_bath_artisan_1796638471161.jpg',
    slug: 'tadelakt-waterproofing',
    ar: 'معلم التدلاكت',
    fr: 'Maître Tadelakt',
    cityAr: 'الصويرة',
    cityFr: 'Essaouira',
  },
];

export function PublicMarketplace({
  lang,
  mode,
  settings,
  regions,
  cities,
  professions,
  artisans,
  featuredReviews,
  totalArtisans,
  loadingArtisans,
  filters,
  onChangeFilters,
  onResetFilters,
  onToggleLang,
  onSelectArtisan,
  onContactClick,
  onJoinArtisan,
  onNavigateDirectory,
}: {
  lang: Language;
  mode: 'home' | 'professions' | 'cities';
  settings: HomepageSettings;
  regions: Region[];
  cities: City[];
  professions: Profession[];
  artisans: Artisan[];
  featuredReviews: FeaturedReview[];
  totalArtisans?: number;
  loadingArtisans: boolean;
  filters: SearchFilters;
  onChangeFilters: (next: Partial<SearchFilters>) => void;
  onResetFilters: () => void;
  onToggleLang: () => void;
  onSelectArtisan: (id: string) => void;
  onContactClick: (id: string) => void;
  onJoinArtisan: () => void;
  onNavigateDirectory: () => void;
}) {
  const tr = t(lang);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [heroSlide, setHeroSlide] = useState(0);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filters, artisans.length]);

  useEffect(() => {
    if (mode !== 'home') return;
    const timer = setInterval(() => {
      setHeroSlide((prev) => (prev + 1) % HERO_ARTISAN_SHOWCASE.length);
    }, 3600);
    return () => clearInterval(timer);
  }, [mode]);

  const filteredCitiesForRegion =
    filters.regionId > 0
      ? cities.filter((c) => c.region_id === filters.regionId)
      : cities;

  const hasActiveFilters =
    Boolean(filters.q) ||
    filters.professionId > 0 ||
    filters.regionId > 0 ||
    filters.cityId > 0 ||
    filters.minRating > 0;

  const scrollToResults = () => {
    const el = document.getElementById('artisan-directory-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  if (mode === 'professions') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10"
      >
        <div className="max-w-2xl space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#9A7020]">
            <MoroccanStarSVG className="w-4 h-4" />
            <span>{tr.brandName}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1A1F1D]">
            {tr.professionsTitle}
          </h1>
          <p className="text-sm sm:text-base text-neutral-600">{tr.professionsSub}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {professions.map((prof, idx) => (
            <motion.button
              key={prof.id}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.25, delay: Math.min(idx, 12) * 0.025 }}
              onClick={() => {
                onChangeFilters({ professionId: prof.id });
                onNavigateDirectory();
              }}
              className="text-start bg-white border border-[#E6E2D8] hover:border-[#0B3B2B] rounded-xl p-5 flex items-start gap-4 transition-shadow hover:shadow-md cursor-pointer group"
            >
              <div className="w-11 h-11 rounded-lg bg-[#0B3B2B]/8 text-[#0B3B2B] group-hover:bg-[#0B3B2B] group-hover:text-[#D4AF37] flex items-center justify-center shrink-0 transition-colors">
                <ProfessionIcon iconKey={prof.icon_key} className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold text-base text-[#1A1F1D] truncate">
                    {lang === 'ar' ? prof.name_ar : prof.name_fr}
                  </h2>
                  <span className="text-xs font-mono-num text-neutral-500 shrink-0">
                    {prof.artisan_count ?? 0}
                  </span>
                </div>
                <p className="text-xs text-neutral-600 line-clamp-2 leading-relaxed">
                  {lang === 'ar' ? prof.description_ar : prof.description_fr}
                </p>
              </div>
            </motion.button>
          ))}
        </div>
      </motion.div>
    );
  }

  if (mode === 'cities') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10"
      >
        <div className="max-w-2xl space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#9A7020]">
            <MapPin className="w-4 h-4" />
            <span>
              12 {lang === 'ar' ? 'جهة مغربية' : 'Régions'} · {cities.length}{' '}
              {lang === 'ar' ? 'مدينة' : 'Villes'}
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1A1F1D]">
            {tr.citiesTitle}
          </h1>
          <p className="text-sm sm:text-base text-neutral-600">{tr.citiesSub}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {regions.map((reg, idx) => {
            const regCities = cities.filter((c) => c.region_id === reg.id);
            return (
              <motion.div
                key={reg.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.26, delay: idx * 0.03 }}
                className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E6E2D8]">
                  <h2 className="font-bold text-base text-[#0B3B2B]">
                    {lang === 'ar' ? reg.name_ar : reg.name_fr}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      onChangeFilters({ regionId: reg.id, cityId: 0 });
                      onNavigateDirectory();
                    }}
                    className="text-xs font-semibold text-[#9A7020] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    {lang === 'ar' ? 'عرض الكل' : 'Tout voir'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {regCities.map((city) => (
                    <button
                      key={city.id}
                      type="button"
                      onClick={() => {
                        onChangeFilters({ regionId: reg.id, cityId: city.id });
                        onNavigateDirectory();
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-[#1A1F1D] bg-[#FAF9F6] hover:bg-[#0B3B2B] hover:text-white border border-[#E6E2D8] rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <span>{lang === 'ar' ? city.name_ar : city.name_fr}</span>
                      {typeof city.artisan_count === 'number' && (
                        <span className="text-[10px] font-mono-num opacity-70">
                          ({city.artisan_count})
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    );
  }

  const visibleArtisans = artisans.slice(0, visibleCount);
  const hasMore = visibleCount < artisans.length;
  const activeHeroBg = HERO_ARTISAN_SHOWCASE[heroSlide]?.src || settings.hero_image_url;
  const heroTiles = [0, 3, 6, 9].map(
    (offset) => HERO_ARTISAN_SHOWCASE[(heroSlide + offset) % HERO_ARTISAN_SHOWCASE.length]
  );

  return (
    <div>
      {/* 1. HERO SECTION — Animated Multi-Artisan Slideshow & Showcase */}
      <section className="relative bg-[#062118] text-white overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeHeroBg}
            initial={{ scale: 1.07, opacity: 0.25 }}
            animate={{ scale: 1, opacity: 0.44 }}
            exit={{ opacity: 0.2 }}
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0"
          >
            <CraftImage
              src={activeHeroBg}
              alt="M3ALLEM MAROC"
              fallbackTitle="M3ALLEM MAROC"
              className="w-full h-full object-cover"
            />
          </motion.div>
        </AnimatePresence>
        <div className="absolute inset-0 bg-gradient-to-t from-[#062118] via-[#062118]/72 to-[#062118]/55 pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-16 sm:pb-20">
          {/* Hero Utility Toolbar: Announcement + Bilingual Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-white/15">
            <p className="text-xs sm:text-sm text-[#E8C987] font-medium">
              {lang === 'ar' ? settings.announcement_ar : settings.announcement_fr}
            </p>
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{tr.switchLang}</span>
            </button>
          </div>

          {/* Focal Headline + Animated Multi-Artisan Mosaic */}
          <div className="mt-8 sm:mt-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-7 space-y-5"
            >
              <div className="flex items-center gap-2.5 text-xs font-bold tracking-wide text-[#D4AF37]">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
                >
                  <MoroccanStarSVG className="w-5 h-5" />
                </motion.div>
                <span>
                  {lang === 'ar'
                    ? 'المملكة المغربية · جميع الجهات والمدن'
                    : 'Royaume du Maroc · Toutes les 12 régions'}
                </span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-extrabold leading-[1.2] text-white font-display-latin">
                {lang === 'ar' ? settings.hero_title_ar : settings.hero_title_fr}
              </h1>

              <p className="text-sm sm:text-lg text-white/85 max-w-2xl leading-relaxed">
                {lang === 'ar' ? settings.hero_subtitle_ar : settings.hero_subtitle_fr}
              </p>

              {/* Active Slideshow Indicator Dots */}
              <div className="flex items-center gap-1.5 pt-1">
                {HERO_ARTISAN_SHOWCASE.map((item, idx) => (
                  <button
                    key={item.src}
                    type="button"
                    aria-label={lang === 'ar' ? item.ar : item.fr}
                    onClick={() => setHeroSlide(idx)}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                      idx === heroSlide ? 'w-7 bg-[#D4AF37]' : 'w-1.5 bg-white/30 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>
            </motion.div>

            {/* Animated Multi-Person Craft Showcase (4 live rotating portraits across different Moroccan trades) */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-3">
              {heroTiles.map((tile, tIdx) => {
                const matchedProf = professions.find((p) => p.slug === tile.slug);
                return (
                  <motion.button
                    key={`${tile.slug}-${tIdx}`}
                    type="button"
                    whileHover={{ y: -3, scale: 1.02 }}
                    onClick={() => {
                      if (matchedProf) {
                        onChangeFilters({ professionId: matchedProf.id });
                      }
                      scrollToResults();
                    }}
                    className={`relative aspect-[4/3] rounded-xl overflow-hidden border border-[#D4AF37]/40 bg-[#0B3B2B] shadow-lg text-start cursor-pointer group ${
                      tIdx % 2 === 1 ? 'sm:translate-y-3' : ''
                    }`}
                  >
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={tile.src}
                        initial={{ opacity: 0.25, scale: 1.08 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0.2 }}
                        transition={{ duration: 0.65, delay: tIdx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                        className="w-full h-full"
                      >
                        <CraftImage
                          src={tile.src}
                          alt={lang === 'ar' ? tile.ar : tile.fr}
                          fallbackTitle={lang === 'ar' ? tile.ar : tile.fr}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </motion.div>
                    </AnimatePresence>
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent pointer-events-none" />
                    <div className="absolute bottom-2 inset-x-2.5 text-white">
                      <div className="text-xs font-bold text-[#E8C987] truncate">
                        {lang === 'ar' ? tile.ar : tile.fr}
                      </div>
                      <div className="text-[10px] text-white/85 truncate">
                        {lang === 'ar' ? tile.cityAr : tile.cityFr}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Search Console Bar */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="mt-10 bg-white text-[#1A1F1D] rounded-xl p-3 sm:p-4 shadow-xl border border-[#E6E2D8]"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-4 relative">
                <Search className="w-4 h-4 text-neutral-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={filters.q}
                  onChange={(e) => onChangeFilters({ q: e.target.value })}
                  placeholder={tr.searchPlaceholder}
                  className="w-full ps-10 pe-3.5 py-3 text-sm bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg focus:outline-none focus:border-[#0B3B2B]"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  value={filters.professionId}
                  onChange={(e) =>
                    onChangeFilters({ professionId: Number(e.target.value) || 0 })
                  }
                  aria-label={tr.allProfessions}
                  className="w-full px-3.5 py-3 text-sm bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg focus:outline-none focus:border-[#0B3B2B]"
                >
                  <option value={0}>{tr.allProfessions}</option>
                  {professions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {lang === 'ar' ? p.name_ar : p.name_fr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <select
                  value={filters.cityId}
                  onChange={(e) => {
                    const nextCityId = Number(e.target.value) || 0;
                    const cityObj = cities.find((c) => c.id === nextCityId);
                    onChangeFilters({
                      cityId: nextCityId,
                      regionId: cityObj ? cityObj.region_id : filters.regionId,
                    });
                  }}
                  aria-label={tr.allCities}
                  className="w-full px-3.5 py-3 text-sm bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg focus:outline-none focus:border-[#0B3B2B]"
                >
                  <option value={0}>{tr.allCities}</option>
                  {filteredCitiesForRegion.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'ar' ? c.name_ar : c.name_fr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={scrollToResults}
                  className="w-full h-full min-h-[44px] px-4 py-3 text-sm font-bold text-white bg-[#0B3B2B] hover:bg-[#082A1E] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {tr.searchBtn}
                </button>
              </div>
            </div>
          </motion.div>

          {/* Animated KPI Row */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-4"
          >
            {[
              {
                val: `${professions.length}`,
                label: lang === 'ar' ? 'حرفة وتخصص مهني' : 'Métiers spécialisés',
              },
              {
                val: `${cities.length}+`,
                label: lang === 'ar' ? 'مدينة مغربية مغطاة' : 'Villes du Royaume',
              },
              {
                val: `${totalArtisans && totalArtisans > 0 ? totalArtisans : artisans.length}+`,
                label: lang === 'ar' ? 'حرفي ومعلم مصنف' : 'Artisans répertoriés',
              },
              {
                val: '12',
                label: lang === 'ar' ? 'جهة إدارية بالمغرب' : 'Régions couvertes',
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-white/8 border border-white/15 rounded-xl px-4 py-3"
              >
                <div className="text-xl font-extrabold font-mono-num text-[#D4AF37]">
                  {kpi.val}
                </div>
                <div className="text-xs text-white/80 mt-0.5">{kpi.label}</div>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* 2. ALL 20 MOROCCAN PROFESSIONS GRID */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-extrabold text-[#1A1F1D]">{tr.professionsTitle}</h2>
            <p className="text-sm text-neutral-600 mt-1">{tr.professionsSub}</p>
          </div>
          <span className="text-xs font-bold font-mono-num text-[#0B3B2B]">
            {professions.length} {lang === 'ar' ? 'حرفة متخصصة' : 'métiers'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {professions.map((prof, idx) => {
            const active = filters.professionId === prof.id;
            return (
              <motion.button
                key={prof.id}
                type="button"
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.1 }}
                whileHover={{ y: -3 }}
                transition={{ duration: 0.25, delay: Math.min(idx, 10) * 0.02 }}
                onClick={() => {
                  onChangeFilters({ professionId: active ? 0 : prof.id });
                  scrollToResults();
                }}
                className={`p-3.5 rounded-xl border text-start transition-shadow cursor-pointer flex items-center gap-3 hover:shadow-md ${
                  active
                    ? 'bg-[#0B3B2B] text-white border-[#0B3B2B]'
                    : 'bg-white text-[#1A1F1D] border-[#E6E2D8] hover:border-[#C6973F]'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    active ? 'bg-white/15 text-[#D4AF37]' : 'bg-[#0B3B2B]/6 text-[#0B3B2B]'
                  }`}
                >
                  <ProfessionIcon iconKey={prof.icon_key} className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">
                    {lang === 'ar' ? prof.name_ar : prof.name_fr}
                  </div>
                  <div
                    className={`text-[11px] font-mono-num ${
                      active ? 'text-white/75' : 'text-neutral-500'
                    }`}
                  >
                    {prof.artisan_count ?? 0} {lang === 'ar' ? 'معلم' : 'artisans'}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* 3. DIRECTORY & SEARCH RESULTS */}
      <section
        id="artisan-directory-section"
        className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#E6E2D8] pb-5">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1A1F1D]">
              {tr.featuredSectionTitle}
            </h2>
            <p className="text-sm text-neutral-600 mt-1">
              {lang === 'ar'
                ? 'تصفح أمهر الحرفيين حسب التخصص والمدينة وتقييمات الزبناء.'
                : 'Parcourez nos maîtres artisans par métier, ville et avis clients.'}
            </p>
          </div>
          <div className="text-sm font-bold font-mono-num text-[#0B3B2B] shrink-0">
            {artisans.length} {tr.resultsCount}
          </div>
        </div>

        {/* Clean Location & Rating Filter Bar */}
        <div className="bg-white border border-[#E6E2D8] rounded-xl p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-neutral-400 shrink-0 hidden sm:block" />
              <select
                value={filters.regionId}
                onChange={(e) =>
                  onChangeFilters({ regionId: Number(e.target.value) || 0, cityId: 0 })
                }
                className="w-full px-3 py-2 text-xs font-semibold bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg"
              >
                <option value={0}>{tr.allRegions}</option>
                {regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {lang === 'ar' ? r.name_ar : r.name_fr}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={filters.cityId}
              onChange={(e) => onChangeFilters({ cityId: Number(e.target.value) || 0 })}
              className="w-full px-3 py-2 text-xs font-semibold bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg"
            >
              <option value={0}>{tr.allCities}</option>
              {filteredCitiesForRegion.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'ar' ? c.name_ar : c.name_fr}
                </option>
              ))}
            </select>

            <select
              value={filters.minRating}
              onChange={(e) => onChangeFilters({ minRating: Number(e.target.value) || 0 })}
              className="w-full px-3 py-2 text-xs font-semibold bg-[#FAF9F6] border border-[#E6E2D8] rounded-lg"
            >
              <option value={0}>{tr.anyRating}</option>
              <option value={4.5}>4.5 ★ +</option>
              <option value={4}>4.0 ★ +</option>
              <option value={3}>3.0 ★ +</option>
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>{tr.resetFilters}</span>
            </button>
          )}
        </div>

        {/* Grid Results */}
        {loadingArtisans ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-96 bg-white border border-[#E6E2D8] rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : artisans.length === 0 ? (
          <div className="bg-white border border-[#E6E2D8] rounded-xl p-12 text-center space-y-3">
            <h3 className="text-lg font-bold text-[#1A1F1D]">{tr.emptyTitle}</h3>
            <p className="text-sm text-neutral-600">{tr.emptyDesc}</p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-2 px-4 py-2 text-xs font-bold text-white bg-[#0B3B2B] rounded-lg cursor-pointer"
            >
              {tr.resetFilters}
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleArtisans.map((artisan, idx) => (
                <ArtisanCard
                  key={artisan.id}
                  artisan={artisan}
                  lang={lang}
                  index={idx}
                  onSelect={onSelectArtisan}
                  onContactClick={onContactClick}
                />
              ))}
            </div>

            {hasMore && (
              <div className="flex justify-center pt-2">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="px-6 py-3 text-sm font-bold text-[#0B3B2B] bg-white hover:bg-[#0B3B2B] hover:text-white border border-[#0B3B2B]/30 rounded-xl transition-colors cursor-pointer"
                >
                  {lang === 'ar'
                    ? `عرض المزيد (${artisans.length - visibleArtisans.length} متبقي)`
                    : `Afficher plus (${artisans.length - visibleArtisans.length} restants)`}
                </motion.button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4. CLIENT REVIEWS SHOWCASE ("آراء وتجارب الناس") */}
      {featuredReviews.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#9A7020] mb-1">
                <Star className="w-3.5 h-3.5 fill-[#D4AF37] text-[#D4AF37]" />
                <span>{lang === 'ar' ? 'تجارب حقيقية' : 'Retours clients'}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1A1F1D]">
                {lang === 'ar' ? 'آراء الناس في خدمات المعلمين' : 'Avis et témoignages des clients'}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {featuredReviews.slice(0, 6).map((rev, idx) => (
              <motion.button
                key={rev.id}
                type="button"
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                whileHover={{ y: -3 }}
                transition={{ duration: 0.28, delay: idx * 0.04 }}
                onClick={() => onSelectArtisan(rev.artisan_id)}
                className="text-start bg-white border border-[#E6E2D8] hover:border-[#C6973F] rounded-xl p-6 space-y-4 transition-shadow hover:shadow-md cursor-pointer flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Quote className="w-5 h-5 text-[#C6973F]" />
                    <div className="flex items-center gap-1 text-xs font-mono-num font-bold text-[#9A7020]">
                      <Star className="w-3.5 h-3.5 fill-[#D4AF37] text-[#D4AF37]" />
                      <span>{rev.rating}.0</span>
                    </div>
                  </div>
                  <p className="text-sm text-neutral-700 leading-relaxed line-clamp-3">
                    {rev.comment}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E6E2D8] space-y-0.5">
                  <div className="text-xs font-bold text-[#1A1F1D]">{rev.author_name}</div>
                  <div className="text-[11px] text-[#0B3B2B] font-semibold truncate">
                    {rev.artisan_name} ·{' '}
                    {lang === 'ar' ? rev.profession_name_ar : rev.profession_name_fr} ·{' '}
                    {lang === 'ar' ? rev.city_name_ar : rev.city_name_fr}
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        </section>
      )}

      {/* 5. PROMOTIONAL JOIN ARTISAN BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="relative rounded-2xl overflow-hidden bg-[#082A1E] border border-[#C6973F]/30"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-center space-y-4 text-white">
              <span className="text-xs font-bold text-[#D4AF37]">
                {lang === 'ar' ? 'انضم إلى معلم المغرب' : 'Rejoignez M3ALLEM MAROC'}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold leading-snug">
                {lang === 'ar'
                  ? 'هل أنت معلم محترف؟ أرسل معلوماتك لنظهرك أمام الزبناء'
                  : 'Vous êtes maître artisan ? Envoyez vos informations pour apparaître ici'}
              </h2>
              <p className="text-sm text-white/80 leading-relaxed">
                {lang === 'ar'
                  ? 'املأ استمارة التسجيل السريعة بمعلوماتك وحرفتك ومدينتك، وسنتواصل معك مباشرة للاتفاق على التفعيل وإضافتك في المنصة.'
                  : 'Remplissez notre formulaire rapide avec votre métier et votre ville. Nous vous contacterons directement pour finaliser l’activation de votre profil.'}
              </p>
              <div className="pt-2">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={onJoinArtisan}
                  className="px-6 py-3 text-sm font-bold text-[#082A1E] bg-[#D4AF37] hover:bg-[#C6973F] rounded-lg transition-colors cursor-pointer"
                >
                  {lang === 'ar' ? 'سجل معلوماتك الآن' : 'Envoyer mes informations'}
                </motion.button>
              </div>
            </div>
            <div className="lg:col-span-6 min-h-[260px]">
              <CraftImage
                src={settings.promo_banner_url}
                alt="Moroccan Architecture Craftsmanship"
                fallbackTitle="M3ALLEM MAROC"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
