import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  Artisan,
  City,
  FeaturedReview,
  HomepageSettings,
  Plan,
  PlanCode,
  Profession,
  Region,
  Review,
} from '../src/types/marketplace.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'm3allem-store.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const DEFAULT_HOMEPAGE_SETTINGS: HomepageSettings = {
  hero_title_ar: 'قلب على معلمك، وخدمتك تلقاها.',
  hero_title_fr: 'Trouvez votre maître artisan, votre service vous attend.',
  hero_subtitle_ar:
    'الدليل المغربي الموثوق للتواصل المباشر مع أمهر الصناع والحرفيين والتقنيين عبر جميع جهات المملكة الـ 12 وكافة المدن المغربية.',
  hero_subtitle_fr:
    'La plateforme marocaine de référence pour contacter directement les meilleurs artisans et techniciens dans toutes les villes des 12 régions du Royaume.',
  announcement_ar:
    '20 حرفة مغربية · أكثر من 80 مدينة عبر كافة جهات المملكة · تواصل مباشر مع أمهر المعلمين.',
  announcement_fr:
    '20 métiers marocains · Plus de 80 villes du Royaume · Contact direct avec les meilleurs artisans.',
  hero_image_url: '/src/assets/images/hero_moroccan_craftsman_1796635337515.jpg',
  promo_banner_url: '/src/assets/images/banner_riad_renovation_1796635339632.jpg',
  bank_name: 'CIH Bank / التجاري وفا بنك',
  bank_rib: '230 780 00004819200150 44',
  bank_holder: 'M3ALLEM MAROC SARL',
  support_phone: '+212 522 48 91 20',
  support_whatsapp: '+212 661 48 91 20',
  support_email: 'contact@m3allem-maroc.ma',
};

const REAL_CRAFT_PHOTOS: Record<string, string[]> = {
  builder: [
    '/src/assets/images/mason_morocco_portrait_1796638450391.jpg',
    '/src/assets/images/craft_builder_mason_1796637085861.jpg',
    '/src/assets/images/banner_riad_renovation_1796635339632.jpg',
  ],
  'aluminum-technician': [
    '/src/assets/images/aluminum_tech_morocco_1796638451143.jpg',
    '/src/assets/images/craft_aluminum_windows_1796637085295.jpg',
    '/src/assets/images/glazier_glass_workshop_1796638471014.jpg',
  ],
  carpenter: [
    '/src/assets/images/carpenter_cedar_fes_1796638452015.jpg',
    '/src/assets/images/artisan_carpenter_work_1796635337934.jpg',
    '/src/assets/images/hero_moroccan_craftsman_1796635337515.jpg',
  ],
  electrician: [
    '/src/assets/images/electrician_panel_rabat_1796638452543.jpg',
    '/src/assets/images/artisan_electrician_pro_1796635338608.jpg',
    '/src/assets/images/solar_installer_ouarzazate_1796638469920.jpg',
  ],
  plumber: [
    '/src/assets/images/plumber_morocco_man_1796638451917.jpg',
    '/src/assets/images/craft_plumber_pro_1796637085624.jpg',
    '/src/assets/images/ac_tech_morocco_1796638468451.jpg',
  ],
  tiler: [
    '/src/assets/images/zellige_artisan_fes_1796638468566.jpg',
    '/src/assets/images/artisan_zellige_tiler_1796635338669.jpg',
    '/src/assets/images/tadelakt_bath_artisan_1796638471161.jpg',
  ],
  painter: [
    '/src/assets/images/painter_wall_casablanca_1796638453198.jpg',
    '/src/assets/images/craft_painter_tadelakt_1796637086452.jpg',
    '/src/assets/images/tadelakt_bath_artisan_1796638471161.jpg',
  ],
  plasterer: [
    '/src/assets/images/plasterer_gebs_artisan_1796638452463.jpg',
    '/src/assets/images/craft_plaster_gypsum_1796637085967.jpg',
    '/src/assets/images/banner_riad_renovation_1796635339632.jpg',
  ],
  blacksmith: [
    '/src/assets/images/blacksmith_wrought_iron_1796638453433.jpg',
    '/src/assets/images/artisan_blacksmith_metal_1796635338902.jpg',
    '/src/assets/images/glazier_glass_workshop_1796638471014.jpg',
  ],
  mechanic: [
    '/src/assets/images/auto_mechanic_morocco_1796638470591.jpg',
    '/src/assets/images/craft_mechanic_solar_1796637087614.jpg',
    '/src/assets/images/electrician_panel_rabat_1796638452543.jpg',
  ],
  'ac-technician': [
    '/src/assets/images/ac_tech_morocco_1796638468451.jpg',
    '/src/assets/images/artisan_electrician_pro_1796635338608.jpg',
    '/src/assets/images/plumber_morocco_man_1796638451917.jpg',
  ],
  'appliance-repair': [
    '/src/assets/images/artisan_electrician_pro_1796635338608.jpg',
    '/src/assets/images/electrician_panel_rabat_1796638452543.jpg',
    '/src/assets/images/ac_tech_morocco_1796638468451.jpg',
  ],
  gardener: [
    '/src/assets/images/gardener_morocco_riad_1796638469171.jpg',
    '/src/assets/images/banner_riad_renovation_1796635339632.jpg',
    '/src/assets/images/mason_morocco_portrait_1796638450391.jpg',
  ],
  cleaner: [
    '/src/assets/images/painter_wall_casablanca_1796638453198.jpg',
    '/src/assets/images/glazier_glass_workshop_1796638471014.jpg',
    '/src/assets/images/banner_riad_renovation_1796635339632.jpg',
  ],
  locksmith: [
    '/src/assets/images/artisan_blacksmith_metal_1796635338902.jpg',
    '/src/assets/images/aluminum_tech_morocco_1796638451143.jpg',
    '/src/assets/images/blacksmith_wrought_iron_1796638453433.jpg',
  ],
  welder: [
    '/src/assets/images/blacksmith_wrought_iron_1796638453433.jpg',
    '/src/assets/images/artisan_blacksmith_metal_1796635338902.jpg',
    '/src/assets/images/craft_aluminum_windows_1796637085295.jpg',
  ],
  'tadelakt-waterproofing': [
    '/src/assets/images/tadelakt_bath_artisan_1796638471161.jpg',
    '/src/assets/images/craft_painter_tadelakt_1796637086452.jpg',
    '/src/assets/images/plasterer_gebs_artisan_1796638452463.jpg',
  ],
  glazier: [
    '/src/assets/images/glazier_glass_workshop_1796638471014.jpg',
    '/src/assets/images/aluminum_tech_morocco_1796638451143.jpg',
    '/src/assets/images/craft_aluminum_windows_1796637085295.jpg',
  ],
  'solar-technician': [
    '/src/assets/images/solar_installer_ouarzazate_1796638469920.jpg',
    '/src/assets/images/craft_mechanic_solar_1796637087614.jpg',
    '/src/assets/images/electrician_panel_rabat_1796638452543.jpg',
  ],
  upholsterer: [
    '/src/assets/images/upholsterer_salon_morocco_1796638471532.jpg',
    '/src/assets/images/carpenter_cedar_fes_1796638452015.jpg',
    '/src/assets/images/hero_moroccan_craftsman_1796635337515.jpg',
  ],
};

export const ALL_28_CRAFT_PHOTOS = [
  '/src/assets/images/mason_morocco_portrait_1796638450391.jpg',
  '/src/assets/images/aluminum_tech_morocco_1796638451143.jpg',
  '/src/assets/images/plumber_morocco_man_1796638451917.jpg',
  '/src/assets/images/carpenter_cedar_fes_1796638452015.jpg',
  '/src/assets/images/electrician_panel_rabat_1796638452543.jpg',
  '/src/assets/images/zellige_artisan_fes_1796638468566.jpg',
  '/src/assets/images/painter_wall_casablanca_1796638453198.jpg',
  '/src/assets/images/plasterer_gebs_artisan_1796638452463.jpg',
  '/src/assets/images/blacksmith_wrought_iron_1796638453433.jpg',
  '/src/assets/images/ac_tech_morocco_1796638468451.jpg',
  '/src/assets/images/auto_mechanic_morocco_1796638470591.jpg',
  '/src/assets/images/gardener_morocco_riad_1796638469171.jpg',
  '/src/assets/images/solar_installer_ouarzazate_1796638469920.jpg',
  '/src/assets/images/upholsterer_salon_morocco_1796638471532.jpg',
  '/src/assets/images/glazier_glass_workshop_1796638471014.jpg',
  '/src/assets/images/tadelakt_bath_artisan_1796638471161.jpg',
  '/src/assets/images/craft_builder_mason_1796637085861.jpg',
  '/src/assets/images/craft_aluminum_windows_1796637085295.jpg',
  '/src/assets/images/artisan_carpenter_work_1796635337934.jpg',
  '/src/assets/images/craft_plumber_pro_1796637085624.jpg',
  '/src/assets/images/artisan_electrician_pro_1796635338608.jpg',
  '/src/assets/images/artisan_zellige_tiler_1796635338669.jpg',
  '/src/assets/images/craft_painter_tadelakt_1796637086452.jpg',
  '/src/assets/images/craft_plaster_gypsum_1796637085967.jpg',
  '/src/assets/images/artisan_blacksmith_metal_1796635338902.jpg',
  '/src/assets/images/craft_mechanic_solar_1796637087614.jpg',
  '/src/assets/images/banner_riad_renovation_1796635339632.jpg',
  '/src/assets/images/hero_moroccan_craftsman_1796635337515.jpg',
];

export interface StoredUser {
  id: string;
  username: string | null;
  email: string;
  password_hash: string;
  full_name: string;
  phone: string;
  role: 'artisan' | 'admin';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StoredAdminCredentials {
  username: string;
  password_hash: string;
  claimed_at: string;
}

export interface StoredArtisan {
  id: string;
  user_id: string | null;
  full_name: string;
  profession_id: number;
  region_id: number;
  city_id: number;
  neighborhood: string;
  phone: string;
  whatsapp: string;
  service_description_ar: string;
  service_description_fr: string;
  years_experience: number;
  photos: string[];
  approval_status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string;
  is_demo: boolean;
  admin_rank_boost: number;
  rating_avg: number;
  reviews_count: number;
  profile_views: number;
  contact_clicks: number;
  created_at: string;
  updated_at: string;
}

export interface StoredSubscription {
  id: string;
  artisan_id: string;
  plan_id: number;
  status: 'pending' | 'active' | 'expired' | 'suspended';
  starts_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoredPayment {
  id: string;
  artisan_id: string;
  subscription_id: string | null;
  plan_id: number;
  amount_mad: number;
  payment_method: string;
  reference_code: string;
  proof_image_url: string;
  payment_status: 'pending' | 'approved' | 'rejected';
  admin_note: string;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoredReport {
  id: string;
  artisan_id: string;
  reporter_name: string;
  reporter_contact: string;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  admin_note: string;
  created_at: string;
  updated_at: string;
}

export interface StoredContactMessage {
  id: string;
  full_name: string;
  email_or_phone: string;
  subject: string;
  message: string;
  created_at: string;
}

export interface StoreData {
  users: StoredUser[];
  adminCredentials: StoredAdminCredentials | null;
  regions: Region[];
  cities: City[];
  professions: Profession[];
  plans: Plan[];
  artisans: StoredArtisan[];
  subscriptions: StoredSubscription[];
  payments: StoredPayment[];
  reviews: Review[];
  reports: StoredReport[];
  settings: HomepageSettings;
  contactMessages: StoredContactMessage[];
  nextCityId: number;
  nextProfessionId: number;
}

function createEmptyStore(): StoreData {
  return {
    users: [],
    adminCredentials: null,
    regions: [],
    cities: [],
    professions: [],
    plans: [],
    artisans: [],
    subscriptions: [],
    payments: [],
    reviews: [],
    reports: [],
    settings: { ...DEFAULT_HOMEPAGE_SETTINGS },
    contactMessages: [],
    nextCityId: 1,
    nextProfessionId: 1,
  };
}

export let store: StoreData = createEmptyStore();

export function saveStore(): void {
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function addMonthsIso(months: number, fromDate = new Date()): string {
  const d = new Date(fromDate.getTime());
  d.setMonth(d.getMonth() + months);
  return d.toISOString();
}

export function initDatabase(): void {
  if (fs.existsSync(STORE_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as Partial<StoreData>;
      store = {
        ...createEmptyStore(),
        ...parsed,
        settings: { ...DEFAULT_HOMEPAGE_SETTINGS, ...(parsed.settings || {}) },
      };
    } catch {
      store = createEmptyStore();
    }
  }
  seedInitialData();
  saveStore();
}

export function expireOutdatedSubscriptions(): void {
  const nowMs = Date.now();
  let changed = false;
  for (const sub of store.subscriptions) {
    if (sub.status === 'active' && sub.expires_at && new Date(sub.expires_at).getTime() < nowMs) {
      sub.status = 'expired';
      sub.updated_at = nowIso();
      changed = true;
    }
  }
  if (changed) {
    saveStore();
  }
}

export function recalculateArtisanRating(artisanId: string): void {
  const visibleReviews = store.reviews.filter(
    (r) => r.artisan_id === artisanId && r.is_visible
  );
  const artisan = store.artisans.find((a) => a.id === artisanId);
  if (!artisan) return;
  artisan.reviews_count = visibleReviews.length;
  if (visibleReviews.length === 0) {
    artisan.rating_avg = 0;
  } else {
    const sum = visibleReviews.reduce((acc, r) => acc + r.rating, 0);
    artisan.rating_avg = Math.round((sum / visibleReviews.length) * 100) / 100;
  }
  artisan.updated_at = nowIso();
}

export function computeCompleteness(row: {
  full_name: string;
  neighborhood: string;
  phone: string;
  whatsapp: string;
  service_description_ar: string;
  service_description_fr: string;
  photos: string[];
}): number {
  let score = 30;
  if (row.full_name.trim().length > 3) score += 10;
  if (row.neighborhood.trim().length > 1) score += 10;
  if (row.phone.trim().length >= 9 && row.whatsapp.trim().length >= 9) score += 15;
  if (row.service_description_ar.trim().length >= 30) score += 15;
  if (row.service_description_fr.trim().length >= 20) score += 5;
  if (row.photos.length >= 1) score += 15;
  return Math.min(100, score);
}

const MAJOR_CITY_TARGETS: Record<string, number> = {
  casablanca: 28,
  marrakech: 25,
  rabat: 23,
  agadir: 22,
  tangier: 21,
  fes: 20,
  oujda: 18,
  meknes: 17,
  kenitra: 17,
  tetouan: 16,
  sale: 16,
  'el-jadida': 16,
  nador: 16,
  mohammedia: 15,
  'beni-mellal': 15,
  safi: 15,
  temara: 15,
};

function getCityTargetCount(slug: string, idx: number): number {
  if (MAJOR_CITY_TARGETS[slug] !== undefined) {
    return MAJOR_CITY_TARGETS[slug];
  }
  let h = 0;
  for (let i = 0; i < slug.length; i++) {
    h = (h * 33 + slug.charCodeAt(i)) >>> 0;
  }
  return 5 + ((idx * 3 + h) % 7);
}

function seedInitialData(): void {
  if (store.plans.length === 0) {
    store.plans = [
      {
        id: 1,
        code: 'BRONZE',
        name_ar: 'الباقة البرونزية',
        name_fr: 'Pack Bronze',
        price_mad: 50,
        duration_months: 1,
        priority_weight: 1,
        features_ar: [],
        features_fr: [],
        is_active: true,
      },
      {
        id: 2,
        code: 'SILVER',
        name_ar: 'الباقة الفضية',
        name_fr: 'Pack Silver',
        price_mad: 100,
        duration_months: 3,
        priority_weight: 2,
        features_ar: [],
        features_fr: [],
        is_active: true,
      },
      {
        id: 3,
        code: 'GOLD',
        name_ar: 'الباقة الذهبية',
        name_fr: 'Pack Gold',
        price_mad: 150,
        duration_months: 6,
        priority_weight: 3,
        features_ar: [],
        features_fr: [],
        is_active: true,
      },
    ];
  }

  if (store.regions.length === 0) {
    const regionSeed: Array<[string, string, string, number]> = [
      ['tanger-tetouan-al-hoceima', 'طنجة - تطوان - الحسيمة', 'Tanger-Tétouan-Al Hoceïma', 1],
      ['oriental', 'الشرق', "L'Oriental", 2],
      ['fes-meknes', 'فاس - مكناس', 'Fès-Meknès', 3],
      ['rabat-sale-kenitra', 'الرباط - سلا - القنيطرة', 'Rabat-Salé-Kénitra', 4],
      ['beni-mellal-khenifra', 'بني ملال - خنيفرة', 'Béni Mellal-Khénifra', 5],
      ['casablanca-settat', 'الدار البيضاء - سطات', 'Casablanca-Settat', 6],
      ['marrakech-safi', 'مراكش - آسفي', 'Marrakech-Safi', 7],
      ['draa-tafilalet', 'درعة - تافيلالت', 'Drâa-Tafilalet', 8],
      ['souss-massa', 'سوس - ماسة', 'Souss-Massa', 9],
      ['guelmim-oued-noun', 'كلميم - واد نون', 'Guelmim-Oued Noun', 10],
      ['laayoune-sakia-el-hamra', 'العيون - الساقية الحمراء', 'Laâyoune-Sakia El Hamra', 11],
      ['dakhla-oued-ed-dahab', 'الداخلة - وادي الذهب', 'Dakhla-Oued Ed-Dahab', 12],
    ];
    store.regions = regionSeed.map((r, i) => ({
      id: i + 1,
      slug: r[0],
      name_ar: r[1],
      name_fr: r[2],
      display_order: r[3],
      is_active: true,
    }));
  }

  const regionBySlug = new Map(store.regions.map((r) => [r.slug, r.id]));
  const existingCitySlugs = new Set(store.cities.map((c) => c.slug));

  const allCities: Array<[string, string, string, string, boolean]> = [
    ['tanger-tetouan-al-hoceima', 'tangier', 'طنجة', 'Tanger', true],
    ['tanger-tetouan-al-hoceima', 'tetouan', 'تطوان', 'Tétouan', true],
    ['tanger-tetouan-al-hoceima', 'al-hoceima', 'الحسيمة', 'Al Hoceïma', false],
    ['tanger-tetouan-al-hoceima', 'chefchaouen', 'شفشاون', 'Chefchaouen', false],
    ['tanger-tetouan-al-hoceima', 'larache', 'العرائش', 'Larache', false],
    ['tanger-tetouan-al-hoceima', 'ksar-el-kebir', 'القصر الكبير', 'Ksar El Kebir', false],
    ['tanger-tetouan-al-hoceima', 'mdiq', 'المضيق', "M'diq", false],
    ['tanger-tetouan-al-hoceima', 'fnideq', 'الفنيدق', 'Fnideq', false],
    ['tanger-tetouan-al-hoceima', 'martil', 'مرتيل', 'Martil', false],
    ['tanger-tetouan-al-hoceima', 'ouazzane', 'وزان', 'Ouazzane', false],
    ['tanger-tetouan-al-hoceima', 'asilah', 'أصيلة', 'Asilah', false],
    ['oriental', 'oujda', 'وجدة', 'Oujda', true],
    ['oriental', 'nador', 'الناظور', 'Nador', false],
    ['oriental', 'berkane', 'بركان', 'Berkane', false],
    ['oriental', 'taourirt', 'تاوريرت', 'Taourirt', false],
    ['oriental', 'guercif', 'جرسيف', 'Guercif', false],
    ['oriental', 'jerada', 'جرادة', 'Jerada', false],
    ['oriental', 'figuig', 'فكيك', 'Figuig', false],
    ['oriental', 'driouch', 'الدريوش', 'Driouch', false],
    ['oriental', 'zaio', 'زايو', 'Zaïo', false],
    ['fes-meknes', 'fes', 'فاس', 'Fès', true],
    ['fes-meknes', 'meknes', 'مكناس', 'Meknès', false],
    ['fes-meknes', 'taza', 'تازة', 'Taza', false],
    ['fes-meknes', 'sefrou', 'صفرو', 'Sefrou', false],
    ['fes-meknes', 'ifrane', 'إفران', 'Ifrane', false],
    ['fes-meknes', 'azrou', 'أزرو', 'Azrou', false],
    ['fes-meknes', 'taounate', 'تاونات', 'Taounate', false],
    ['fes-meknes', 'el-hajeb', 'الحاجب', 'El Hajeb', false],
    ['fes-meknes', 'boulemane', 'بولمان', 'Boulemane', false],
    ['rabat-sale-kenitra', 'rabat', 'الرباط', 'Rabat', true],
    ['rabat-sale-kenitra', 'sale', 'سلا', 'Salé', false],
    ['rabat-sale-kenitra', 'kenitra', 'القنيطرة', 'Kénitra', false],
    ['rabat-sale-kenitra', 'temara', 'تمارة', 'Témara', false],
    ['rabat-sale-kenitra', 'skhirat', 'الصخيرات', 'Skhirat', false],
    ['rabat-sale-kenitra', 'khemisset', 'الخميسات', 'Khémisset', false],
    ['rabat-sale-kenitra', 'tiflet', 'تيفلت', 'Tiflet', false],
    ['rabat-sale-kenitra', 'sidi-kacem', 'سيدي قاسم', 'Sidi Kacem', false],
    ['rabat-sale-kenitra', 'sidi-slimane', 'سيدي سليمان', 'Sidi Slimane', false],
    ['beni-mellal-khenifra', 'beni-mellal', 'بني ملال', 'Béni Mellal', false],
    ['beni-mellal-khenifra', 'khouribga', 'خريبكة', 'Khouribga', false],
    ['beni-mellal-khenifra', 'fquih-ben-salah', 'الفقيه بن صالح', 'Fquih Ben Salah', false],
    ['beni-mellal-khenifra', 'khenifra', 'خنيفرة', 'Khénifra', false],
    ['beni-mellal-khenifra', 'azilal', 'أزيلال', 'Azilal', false],
    ['beni-mellal-khenifra', 'oued-zem', 'وادي زم', 'Oued Zem', false],
    ['beni-mellal-khenifra', 'kasba-tadla', 'قصبة تادلة', 'Kasba Tadla', false],
    ['casablanca-settat', 'casablanca', 'الدار البيضاء', 'Casablanca', true],
    ['casablanca-settat', 'mohammedia', 'المحمدية', 'Mohammedia', false],
    ['casablanca-settat', 'el-jadida', 'الجديدة', 'El Jadida', false],
    ['casablanca-settat', 'settat', 'سطات', 'Settat', false],
    ['casablanca-settat', 'berrechid', 'برشيد', 'Berrechid', false],
    ['casablanca-settat', 'benslimane', 'بنسليمان', 'Benslimane', false],
    ['casablanca-settat', 'azemmour', 'أزمور', 'Azemmour', false],
    ['casablanca-settat', 'sidi-bennour', 'سيدي بنور', 'Sidi Bennour', false],
    ['marrakech-safi', 'marrakech', 'مراكش', 'Marrakech', true],
    ['marrakech-safi', 'safi', 'آسفي', 'Safi', false],
    ['marrakech-safi', 'essaouira', 'الصويرة', 'Essaouira', false],
    ['marrakech-safi', 'kelaat-sraghna', 'قلعة السراغنة', 'El Kelâa des Sraghna', false],
    ['marrakech-safi', 'benguerir', 'ابن جرير', 'Benguerir', false],
    ['marrakech-safi', 'youssoufia', 'اليوسفية', 'Youssoufia', false],
    ['marrakech-safi', 'chichaoua', 'شيشاوة', 'Chichaoua', false],
    ['draa-tafilalet', 'ouarzazate', 'ورزازات', 'Ouarzazate', false],
    ['draa-tafilalet', 'errachidia', 'الرشيدية', 'Errachidia', false],
    ['draa-tafilalet', 'tinghir', 'تنغير', 'Tinghir', false],
    ['draa-tafilalet', 'zagora', 'زاكورة', 'Zagora', false],
    ['draa-tafilalet', 'midelt', 'ميدلت', 'Midelt', false],
    ['souss-massa', 'agadir', 'أكادير', 'Agadir', true],
    ['souss-massa', 'inezgane', 'إنزكان', 'Inezgane', false],
    ['souss-massa', 'ait-melloul', 'أيت ملول', 'Aït Melloul', false],
    ['souss-massa', 'taroudant', 'تارودانت', 'Taroudant', false],
    ['souss-massa', 'tiznit', 'تيزنيت', 'Tiznit', false],
    ['souss-massa', 'tata', 'طاطا', 'Tata', false],
    ['guelmim-oued-noun', 'guelmim', 'كلميم', 'Guelmim', false],
    ['guelmim-oued-noun', 'tan-tan', 'طانطان', 'Tan-Tan', false],
    ['guelmim-oued-noun', 'sidi-ifni', 'سيدي إفني', 'Sidi Ifni', false],
    ['guelmim-oued-noun', 'assa', 'أسا الزاك', 'Assa-Zag', false],
    ['laayoune-sakia-el-hamra', 'laayoune', 'العيون', 'Laâyoune', false],
    ['laayoune-sakia-el-hamra', 'boujdour', 'بوجدور', 'Boujdour', false],
    ['laayoune-sakia-el-hamra', 'es-semara', 'السمارة', 'Es-Semara', false],
    ['laayoune-sakia-el-hamra', 'tarfaya', 'طرفاية', 'Tarfaya', false],
    ['dakhla-oued-ed-dahab', 'dakhla', 'الداخلة', 'Dakhla', false],
    ['dakhla-oued-ed-dahab', 'aousserd', 'أوسرد', 'Aousserd', false],
  ];

  for (const c of allCities) {
    if (!existingCitySlugs.has(c[1])) {
      const regId = regionBySlug.get(c[0]);
      if (regId) {
        store.cities.push({
          id: store.nextCityId++,
          region_id: regId,
          slug: c[1],
          name_ar: c[2],
          name_fr: c[3],
          is_featured: c[4],
          is_active: true,
        });
        existingCitySlugs.add(c[1]);
      }
    }
  }

  const professionsSeed: Array<[string, string, string, string, string, string, number]> = [
    ['builder', 'معلم بناء وترميم', 'Maçon & Bâtiment', 'أشغال البناء العام، الترميم وتجديد المنازل والرياضات', 'Maçonnerie générale, gros œuvre et rénovation complète', 'brick', 1],
    ['aluminum-technician', 'تقني الألمنيوم و PVC', 'Menuisier Aluminium', 'نوافذ وأبواب الألمنيوم والزجاج المزدوج والستائر', 'Fenêtres, baies vitrées, volets roulants et vérandas alu', 'layers', 2],
    ['carpenter', 'نجار الخشب والأثاث', 'Menuisier Bois', 'نجارة خشب الأرز والبلوط، تصميم المطابخ والأبواب وخزائن الملابس', 'Menuiserie bois, cuisines sur mesure, portes et dressings', 'hammer', 3],
    ['electrician', 'كهربائي المنازل والصناعة', 'Électricien', 'التركيبات الكهربائية، لوحات التوزيع وكشف الأعطال', 'Installations électriques résidentielles, tableaux et domotique', 'zap', 4],
    ['plumber', 'رصاص (سباك)', 'Plombier Sanitaire', 'إصلاح تسربات المياه وتجهيز الحمامات والسخانات', 'Plomberie sanitaire, détection de fuites et chauffe-eau', 'droplets', 5],
    ['tiler', 'زلايجي ومبلط الرخام', 'Carreleur & Zellige', 'تركيب الزليج الفاسي التقليدي والرخام والسيراميك', 'Pose de zellige traditionnel, marbre, parquet et carrelage', 'grid', 6],
    ['painter', 'صباغ وديكور الجدران', 'Peintre Décorateur', 'الصباغة العصرية، الياقوت، العنبرة والواجهات', 'Peinture décorative, façades, stuc et revêtements muraux', 'paintbrush', 7],
    ['plasterer', 'معلم الجبس والديكور', 'Plâtrier & Faux Plafond', 'نقش الجبس المغربي الأصيل والأسقف المعلقة BA13', 'Plâtre traditionnel sculpté, faux plafonds BA13 et moulures', 'compass', 8],
    ['blacksmith', 'حداد وفنان الحديد', 'Ferronnier d’Art', 'تصنيع الأبواب الحديدية، الدرابزين وشبابيك الحماية', 'Ferronnerie d’art, portails, grilles et structures métalliques', 'shield', 9],
    ['mechanic', 'ميكانيكي السيارات', 'Mécanicien Auto', 'ميكانيك السيارات والتشخيص الإلكتروني والصيانة', 'Mécanique automobile, diagnostic électronique et entretien', 'wrench', 10],
    ['ac-technician', 'تقني التكييف والتبريد', 'Technicien Climatisation', 'تركيب وصيانة وتنظيف المكيفات وغرف التبريد', 'Installation, recharge gaz et maintenance climatisation', 'wind', 11],
    ['appliance-repair', 'إصلاح الأجهزة المنزلية', 'Réparation Électroménager', 'إصلاح الغسالات والثلاجات والأفران في المنزل', 'Dépannage lave-linge, réfrigérateurs, fours et climatiseurs', 'cpu', 12],
    ['gardener', 'بستاني وتهيئة الحدائق', 'Jardinier Paysagiste', 'تصميم وصيانة الحدائق وأنظمة السقي بالتنقيط', 'Création de jardins, taille, pelouse et arrosage automatique', 'trees', 13],
    ['cleaner', 'خدمات التنظيف المهني', 'Agent de Nettoyage', 'تنظيف الفيلات والمكاتب وجلي الرخام وما بعد البناء', 'Nettoyage approfondi villas, bureaux et fin de chantier', 'sparkles', 14],
    ['locksmith', 'صانع المفاتيح والأقفال', 'Serrurier', 'فتح الأقفال وتركيب الأقفال الأمنية وبرمجة المفاتيح', 'Ouverture de portes, serrures haute sécurité et clés', 'key', 15],
    ['welder', 'لحام الحديد والإينوكس', 'Soudeur Acier & Inox', 'لحام الإينوكس والألمنيوم والهياكل المعدنية', 'Soudure TIG/MIG acier, inox et structures industrielles', 'flame', 16],
    ['tadelakt-waterproofing', 'معلم تدلاكت والكتامة', 'Maître Tadelakt & Étanchéité', 'أشغال التدلاكت التقليدي وعزل الأسطح والخزانات', 'Tadelakt traditionnel et étanchéité garantie des toitures', 'award', 17],
    ['glazier', 'معلم الزجاج والمرايا', 'Vitrier & Miroiterie', 'تركيب الزجاج المقوى، المرايا وواجهات المحلات', 'Vitrerie sécurit, miroirs sur mesure et façades de magasins', 'layers', 18],
    ['solar-technician', 'تقني الطاقة الشمسية', 'Installateur Solaire', 'تركيب الألواح الشمسية ومضخات المياه الفلاحية', 'Panneaux solaires photovoltaïques, chauffe-eau et pompage', 'zap', 19],
    ['upholsterer', 'منجد الصالونات والأثاث', 'Tapissier & Salons', 'تفصيل وتجديد الصالونات المغربية والأرائك والستائر', 'Confection et rénovation de salons marocains et rideaux', 'sparkles', 20],
  ];

  const profBySlugMap = new Map(store.professions.map((p) => [p.slug, p]));
  for (const p of professionsSeed) {
    const existing = profBySlugMap.get(p[0]);
    if (!existing) {
      store.professions.push({
        id: store.nextProfessionId++,
        slug: p[0],
        name_ar: p[1],
        name_fr: p[2],
        description_ar: p[3],
        description_fr: p[4],
        icon_key: p[5],
        display_order: p[6],
        is_active: true,
      });
    } else {
      existing.display_order = p[6];
    }
  }

  ensureRealisticDistribution();
  syncUniqueArtisanPhotosAndReviews();
}

function ensureRealisticDistribution(): void {
  const activeProfs = store.professions
    .filter((p) => p.is_active)
    .sort((a, b) => a.display_order - b.display_order);
  if (activeProfs.length === 0) return;

  const profBySlug = new Map(activeProfs.map((p) => [p.slug, p]));
  const weightedSlugs = [
    'builder', 'builder', 'builder',
    'aluminum-technician', 'aluminum-technician', 'aluminum-technician',
    'plumber', 'plumber', 'plumber',
    'electrician', 'electrician', 'electrician',
    'painter', 'painter',
    'carpenter', 'carpenter',
    'tiler', 'tiler',
    'plasterer', 'plasterer',
    'blacksmith', 'blacksmith',
    'ac-technician', 'ac-technician',
    'mechanic', 'mechanic',
    'tadelakt-waterproofing',
    'appliance-repair',
    'welder',
    'glazier',
    'gardener',
    'cleaner',
    'locksmith',
    'solar-technician',
    'upholsterer',
  ];
  const poolProfs = weightedSlugs
    .map((s) => profBySlug.get(s))
    .filter((p): p is Profession => Boolean(p));

  const planByCode = new Map(store.plans.map((p) => [p.code, p]));

  const firstNames = [
    'عبد الرحمان', 'يوسف', 'رشيد', 'مصطفى', 'حمزة',
    'عمر', 'سفيان', 'الحسين', 'أمين', 'طارق',
    'زهير', 'عادل', 'إدريس', 'نبيل', 'كريم',
    'خالد', 'عبد الله', 'ياسين', 'مراد', 'زكرياء',
    'بلال', 'أيوب', 'هشام', 'سعيد', 'محمد',
    'إبراهيم', 'المهدي', 'عزيز', 'لحسن', 'نور الدين',
  ];

  const lastNames = [
    'الإدريسي', 'التازي', 'بنجلون', 'أيت علي', 'الشرقاوي',
    'المنصوري', 'السوسي', 'البقالي', 'العمراني', 'الصقلي',
    'بناني', 'الودغيري', 'العلوي', 'الفاسي', 'الشريف',
    'المراني', 'الحسني', 'الزوين', 'أوبلا', 'الركراكي',
    'السباعي', 'الخلفي', 'البوعزاوي', 'المرابط', 'الريفي',
  ];

  const neighborhoodsBySlug: Record<string, string[]> = {
    casablanca: ['المعاريف', 'أنفا', 'عين السبع', 'الحي الحسني', 'سيدي معروف', 'البرنوصي', 'درب السلطان'],
    marrakech: ['جليز', 'تارغة', 'النخيل', 'المنارة', 'المدينة', 'الداوديات', 'سيدي يوسف بن علي'],
    agadir: ['حي السلام', 'تالبورجت', 'الداخلة', 'فونتي', 'تيكيوين', 'حي المحمدي'],
    rabat: ['أكدال', 'حسان', 'حي الرياض', 'السويسي', 'العكاري', 'يعقوب المنصور'],
    tangier: ['مالاباطا', 'المدينة الجديدة', 'بني مكادة', 'مرشان', 'إيبيريا', 'طنجة البالية'],
    fes: ['طريق صفرو', 'المدينة العتيقة', 'أكدال فاس', 'النرجس', 'بن دباب', 'زواغة'],
    oujda: ['حي القدس', 'لازاري', 'طريق تازة', 'وسط المدينة', 'سيدي يحيى'],
    tetouan: ['الولاية', 'مارتيل', 'تطوان المدينة', 'الطويلعة', 'جامع المزواق'],
    meknes: ['حمرية', 'المدينة العتيقة', 'مرجان', 'سباتة', 'تولال'],
    kenitra: ['ميموزة', 'الساكنية', 'أولاد أوجيه', 'وسط المدينة', 'بير الرامي'],
    sale: ['تابريكت', 'حي السلام', 'بطانة', 'العيايدة', 'سلا الجديدة'],
    nador: ['الحي الإداري', 'المطار', 'ترقاع', 'أزغنغان', 'وسط المدينة'],
  };

  const reviewTemplates = [
    { author: 'سعيد العلمي', rating: 5, comment: 'خدمة متقونة بزاف واحترام الموعد. عمل نظيف وفي المستوى.' },
    { author: 'Nadia Bennis', rating: 5, comment: 'Travail très soigné, ponctuel et tarifs transparents. Je recommande vivement.' },
    { author: 'كريم التازي', rating: 5, comment: 'معلم محترف، أتم الأشغال في الوقت المتفق عليه وبجودة ممتازة.' },
    { author: 'Claire Moreau', rating: 5, comment: 'Intervention rapide et finitions propres. Très bon suivi du chantier.' },
    { author: 'فاطمة الزهراء', rating: 5, comment: 'تواصل راقي وإتقان واضح في أدق التفاصيل، الله يعطيه الصحة.' },
    { author: 'هشام بنعلي', rating: 4, comment: 'ثمن معقول والخدمة نقية بزاف، شكراً للمعلم.' },
    { author: 'أنس العمراني', rating: 5, comment: 'جاء في الموعد المحدد وأنهى الإصلاح بأعلى جودة ممكنة.' },
    { author: 'Salma El Fassi', rating: 5, comment: 'Équipe sérieuse, matériel professionnel et résultat impeccable.' },
  ];

  const countByCity = new Map<number, number>();
  for (const a of store.artisans) {
    if (a.approval_status === 'approved') {
      countByCity.set(a.city_id, (countByCity.get(a.city_id) || 0) + 1);
    }
  }

  let globalSeq = store.artisans.length;
  const activeCities = store.cities.filter((c) => c.is_active);

  activeCities.forEach((city, cIdx) => {
    const existing = countByCity.get(city.id) || 0;
    const target = getCityTargetCount(city.slug, cIdx);
    const needed = Math.max(0, target - existing);

    for (let i = 0; i < needed; i++) {
      const slot = existing + i;
      globalSeq += 1;
      const prof = poolProfs[(cIdx * 7 + slot * 3 + globalSeq) % poolProfs.length];
      const first = firstNames[(cIdx * 5 + slot * 3 + globalSeq) % firstNames.length];
      const last = lastNames[(cIdx * 3 + slot * 7 + globalSeq) % lastNames.length];
      const fullName = `المعلم ${first} ${last}`;
      const hoods = neighborhoodsBySlug[city.slug] || ['وسط المدينة', 'الحي الإداري', 'الحي الجديد', 'حي السلام'];
      const neighborhood = hoods[(slot + cIdx) % hoods.length];
      const prefixes = ['661', '662', '663', '664', '666', '668', '670', '671'];
      const prefix = prefixes[(cIdx + slot) % prefixes.length];
      const phoneSuffix = String(100000 + (globalSeq * 7919) % 899999).padStart(6, '0');
      const phone = `+212${prefix}${phoneSuffix}`;
      const exp = 4 + ((cIdx + slot * 2 + globalSeq) % 21);

      const artisanId = crypto.randomUUID();
      const craftPool = REAL_CRAFT_PHOTOS[prof.slug] || ALL_28_CRAFT_PHOTOS;
      const primaryPhoto = ALL_28_CRAFT_PHOTOS[globalSeq % ALL_28_CRAFT_PHOTOS.length];
      const secondPhoto = craftPool[0] === primaryPhoto ? craftPool[1 % craftPool.length] : craftPool[0];
      const thirdPhoto = craftPool[2 % craftPool.length];
      const photos = Array.from(new Set([primaryPhoto, secondPhoto, thirdPhoto]));

      const now = nowIso();
      store.artisans.push({
        id: artisanId,
        user_id: null,
        full_name: fullName,
        profession_id: prof.id,
        region_id: city.region_id,
        city_id: city.id,
        neighborhood,
        phone,
        whatsapp: phone,
        service_description_ar: `${prof.description_ar} — خدمات احترافية في مدينة ${city.name_ar} (${neighborhood}) مع فريق متخصص وخبرة ${exp} سنة وضمان جودة الإنجاز.`,
        service_description_fr: `${prof.description_fr} — Équipe qualifiée à ${city.name_fr} (${neighborhood}), ${exp} ans d’expérience, devis clair et travail garanti.`,
        years_experience: exp,
        photos,
        approval_status: 'approved',
        rejection_reason: '',
        is_demo: false,
        admin_rank_boost: 0,
        rating_avg: 0,
        reviews_count: 0,
        profile_views: 60 + ((globalSeq * 17) % 340),
        contact_clicks: 8 + ((globalSeq * 5) % 65),
        created_at: now,
        updated_at: now,
      });

      const tierSeed = (cIdx + slot * 3) % 10;
      const tierCode: 'GOLD' | 'SILVER' | 'BRONZE' | null =
        tierSeed < 2 ? 'GOLD' : tierSeed < 5 ? 'SILVER' : tierSeed < 8 ? 'BRONZE' : null;
      if (tierCode) {
        const plan = planByCode.get(tierCode);
        if (plan) {
          store.subscriptions.push({
            id: crypto.randomUUID(),
            artisan_id: artisanId,
            plan_id: plan.id,
            status: 'active',
            starts_at: new Date(Date.now() - 3 * 86400_000).toISOString(),
            expires_at: addMonthsIso(plan.duration_months),
            created_at: now,
            updated_at: now,
          });
        }
      }

      const rev1 = reviewTemplates[(cIdx + slot) % reviewTemplates.length];
      const rev2 = reviewTemplates[(cIdx + slot + 3) % reviewTemplates.length];
      store.reviews.push(
        {
          id: crypto.randomUUID(),
          artisan_id: artisanId,
          author_name: rev1.author,
          rating: rev1.rating,
          comment: rev1.comment,
          is_visible: true,
          created_at: now,
        },
        {
          id: crypto.randomUUID(),
          artisan_id: artisanId,
          author_name: rev2.author,
          rating: rev2.rating,
          comment: rev2.comment,
          is_visible: true,
          created_at: now,
        }
      );

      recalculateArtisanRating(artisanId);
    }
  });
}

function syncUniqueArtisanPhotosAndReviews(): void {
  const mapped = getMappedArtisans();
  const orderIndex = new Map(mapped.map((a, idx) => [a.id, idx]));
  const profById = new Map(store.professions.map((p) => [p.id, p]));

  const sortedRaw = [...store.artisans].sort(
    (a, b) => (orderIndex.get(a.id) ?? 99999) - (orderIndex.get(b.id) ?? 99999)
  );

  sortedRaw.forEach((art, idx) => {
    const hasCustomUpload = art.photos.some((p) => p.startsWith('/uploads/'));
    if (!hasCustomUpload) {
      const prof = profById.get(art.profession_id);
      const craftPool = REAL_CRAFT_PHOTOS[prof?.slug || ''] || ALL_28_CRAFT_PHOTOS;
      const primaryPhoto = ALL_28_CRAFT_PHOTOS[idx % ALL_28_CRAFT_PHOTOS.length];
      const alt1 =
        craftPool[0] !== primaryPhoto
          ? craftPool[0]
          : ALL_28_CRAFT_PHOTOS[(idx + 7) % ALL_28_CRAFT_PHOTOS.length];
      const alt2 =
        craftPool[1 % craftPool.length] !== primaryPhoto && craftPool[1 % craftPool.length] !== alt1
          ? craftPool[1 % craftPool.length]
          : ALL_28_CRAFT_PHOTOS[(idx + 13) % ALL_28_CRAFT_PHOTOS.length];
      art.photos = Array.from(new Set([primaryPhoto, alt1, alt2]));
    }
  });
}

export function getMappedArtisans(): Artisan[] {
  const profMap = new Map(store.professions.map((p) => [p.id, p]));
  const regionMap = new Map(store.regions.map((r) => [r.id, r]));
  const cityMap = new Map(store.cities.map((c) => [c.id, c]));
  const planMap = new Map(store.plans.map((p) => [p.id, p]));

  const subsByArtisan = new Map<string, StoredSubscription[]>();
  for (const s of store.subscriptions) {
    const list = subsByArtisan.get(s.artisan_id) || [];
    list.push(s);
    subsByArtisan.set(s.artisan_id, list);
  }

  const latestReviewByArtisan = new Map<string, Review>();
  for (const r of store.reviews) {
    if (!r.is_visible) continue;
    const prev = latestReviewByArtisan.get(r.artisan_id);
    if (!prev || r.created_at > prev.created_at) {
      latestReviewByArtisan.set(r.artisan_id, r);
    }
  }

  const subRank = (status: StoredSubscription['status']) =>
    status === 'active' ? 1 : status === 'pending' ? 2 : status === 'expired' ? 3 : 4;

  const result: Artisan[] = store.artisans.map((a) => {
    const prof = profMap.get(a.profession_id);
    const reg = regionMap.get(a.region_id);
    const city = cityMap.get(a.city_id);

    const subs = (subsByArtisan.get(a.id) || []).slice().sort((x, y) => {
      const sd = subRank(x.status) - subRank(y.status);
      if (sd !== 0) return sd;
      return y.created_at.localeCompare(x.created_at);
    });
    const topSub = subs[0];
    const topPlan = topSub ? planMap.get(topSub.plan_id) : undefined;
    const isSubActive =
      topSub &&
      topSub.status === 'active' &&
      (!topSub.expires_at || new Date(topSub.expires_at).getTime() >= Date.now());
    const activePlan: PlanCode = isSubActive && topPlan ? topPlan.code : 'NONE';

    const latestRev = latestReviewByArtisan.get(a.id);

    return {
      id: a.id,
      user_id: a.user_id,
      full_name: a.full_name,
      profession_id: a.profession_id,
      profession_name_ar: prof?.name_ar || '',
      profession_name_fr: prof?.name_fr || '',
      profession_slug: prof?.slug || '',
      region_id: a.region_id,
      region_name_ar: reg?.name_ar || '',
      region_name_fr: reg?.name_fr || '',
      city_id: a.city_id,
      city_name_ar: city?.name_ar || '',
      city_name_fr: city?.name_fr || '',
      neighborhood: a.neighborhood || '',
      phone: a.phone,
      whatsapp: a.whatsapp,
      service_description_ar: a.service_description_ar,
      service_description_fr: a.service_description_fr || '',
      years_experience: a.years_experience,
      photos: a.photos,
      approval_status: a.approval_status,
      rejection_reason: a.rejection_reason || '',
      is_demo: a.is_demo,
      admin_rank_boost: a.admin_rank_boost || 0,
      rating_avg: Number(a.rating_avg || 0),
      reviews_count: Number(a.reviews_count || 0),
      profile_views: Number(a.profile_views || 0),
      contact_clicks: Number(a.contact_clicks || 0),
      completeness_score: computeCompleteness(a),
      active_plan: activePlan,
      subscription_status: topSub ? topSub.status : 'none',
      subscription_starts_at: topSub?.starts_at || null,
      subscription_expires_at: topSub?.expires_at || null,
      is_sponsored: activePlan === 'GOLD',
      latest_review: latestRev
        ? {
            author_name: latestRev.author_name,
            rating: latestRev.rating,
            comment: latestRev.comment,
          }
        : null,
      created_at: a.created_at,
      updated_at: a.updated_at,
    };
  });

  const planWeight = (plan: PlanCode) =>
    plan === 'GOLD' ? 3 : plan === 'SILVER' ? 2 : plan === 'BRONZE' ? 1 : 0;

  result.sort((a, b) => {
    const tierDiff = planWeight(b.active_plan) - planWeight(a.active_plan);
    if (tierDiff !== 0) return tierDiff;
    const boostDiff = (b.admin_rank_boost || 0) - (a.admin_rank_boost || 0);
    if (boostDiff !== 0) return boostDiff;
    const ratingDiff = b.rating_avg - a.rating_avg;
    if (Math.abs(ratingDiff) > 0.01) return ratingDiff;
    return b.completeness_score - a.completeness_score;
  });

  return result;
}

export function getMappedArtisanById(id: string): Artisan | undefined {
  return getMappedArtisans().find((a) => a.id === id);
}

export function getFeaturedReviews(limit = 9): FeaturedReview[] {
  const artisanMap = new Map(store.artisans.map((a) => [a.id, a]));
  const profMap = new Map(store.professions.map((p) => [p.id, p]));
  const cityMap = new Map(store.cities.map((c) => [c.id, c]));

  return store.reviews
    .filter((rev) => {
      if (!rev.is_visible || rev.rating < 4) return false;
      const art = artisanMap.get(rev.artisan_id);
      return Boolean(art && art.approval_status === 'approved');
    })
    .slice()
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit)
    .map((rev) => {
      const art = artisanMap.get(rev.artisan_id)!;
      const prof = profMap.get(art.profession_id);
      const city = cityMap.get(art.city_id);
      return {
        id: rev.id,
        artisan_id: rev.artisan_id,
        artisan_name: art.full_name,
        profession_name_ar: prof?.name_ar || '',
        profession_name_fr: prof?.name_fr || '',
        city_name_ar: city?.name_ar || '',
        city_name_fr: city?.name_fr || '',
        author_name: rev.author_name,
        rating: rev.rating,
        comment: rev.comment,
        created_at: rev.created_at,
      };
    });
}
