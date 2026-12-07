import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { HomepageSettings } from '../src/types/marketplace.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const db = new Database(path.join(DATA_DIR, 'm3allem.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export const DEFAULT_HOMEPAGE_SETTINGS: HomepageSettings = {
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

const ALL_28_CRAFT_PHOTOS = [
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

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      role TEXT NOT NULL DEFAULT 'artisan' CHECK (role IN ('artisan', 'admin')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_credentials (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      claimed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS regions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_fr TEXT NOT NULL,
      display_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      region_id INTEGER NOT NULL REFERENCES regions(id) ON DELETE RESTRICT,
      slug TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_fr TEXT NOT NULL,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS professions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_fr TEXT NOT NULL,
      description_ar TEXT DEFAULT '',
      description_fr TEXT DEFAULT '',
      icon_key TEXT NOT NULL DEFAULT 'wrench',
      display_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL CHECK (code IN ('BRONZE', 'SILVER', 'GOLD')),
      name_ar TEXT NOT NULL,
      name_fr TEXT NOT NULL,
      price_mad REAL NOT NULL,
      duration_months INTEGER NOT NULL,
      priority_weight INTEGER NOT NULL DEFAULT 1,
      features_ar TEXT NOT NULL DEFAULT '[]',
      features_fr TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS artisans (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      full_name TEXT NOT NULL,
      profession_id INTEGER NOT NULL REFERENCES professions(id) ON DELETE RESTRICT,
      region_id INTEGER NOT NULL REFERENCES regions(id) ON DELETE RESTRICT,
      city_id INTEGER NOT NULL REFERENCES cities(id) ON DELETE RESTRICT,
      neighborhood TEXT DEFAULT '',
      phone TEXT NOT NULL,
      whatsapp TEXT NOT NULL,
      service_description_ar TEXT NOT NULL,
      service_description_fr TEXT DEFAULT '',
      years_experience INTEGER NOT NULL DEFAULT 1,
      photos TEXT NOT NULL DEFAULT '[]',
      approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
      rejection_reason TEXT DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      admin_rank_boost INTEGER NOT NULL DEFAULT 0,
      rating_avg REAL NOT NULL DEFAULT 0,
      reviews_count INTEGER NOT NULL DEFAULT 0,
      profile_views INTEGER NOT NULL DEFAULT 0,
      contact_clicks INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      artisan_id TEXT NOT NULL REFERENCES artisans(id) ON DELETE CASCADE,
      plan_id INTEGER NOT NULL REFERENCES plans(id) ON DELETE RESTRICT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'expired', 'suspended')),
      starts_at TEXT,
      expires_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      artisan_id TEXT NOT NULL REFERENCES artisans(id) ON DELETE CASCADE,
      subscription_id TEXT REFERENCES subscriptions(id) ON DELETE SET NULL,
      plan_id INTEGER NOT NULL REFERENCES plans(id) ON DELETE RESTRICT,
      amount_mad REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'bank_transfer',
      reference_code TEXT NOT NULL,
      proof_image_url TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'approved', 'rejected')),
      admin_note TEXT DEFAULT '',
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      artisan_id TEXT NOT NULL REFERENCES artisans(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      is_visible INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      artisan_id TEXT NOT NULL REFERENCES artisans(id) ON DELETE CASCADE,
      reporter_name TEXT NOT NULL,
      reporter_contact TEXT DEFAULT '',
      reason TEXT NOT NULL,
      details TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
      admin_note TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email_or_phone TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_cities_region ON cities(region_id);
    CREATE INDEX IF NOT EXISTS idx_artisans_prof ON artisans(profession_id);
    CREATE INDEX IF NOT EXISTS idx_artisans_city ON artisans(city_id);
    CREATE INDEX IF NOT EXISTS idx_artisans_region ON artisans(region_id);
    CREATE INDEX IF NOT EXISTS idx_artisans_approval ON artisans(approval_status);
    CREATE INDEX IF NOT EXISTS idx_subs_artisan ON subscriptions(artisan_id, status);
    CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(payment_status);
    CREATE INDEX IF NOT EXISTS idx_reviews_artisan ON reviews(artisan_id);
  `);

  seedInitialData();
}

export function expireOutdatedSubscriptions(): void {
  db.prepare(
    `UPDATE subscriptions
     SET status = 'expired', updated_at = datetime('now')
     WHERE status = 'active'
       AND expires_at IS NOT NULL
       AND datetime(expires_at) < datetime('now')`
  ).run();
}

export function recalculateArtisanRating(artisanId: string): void {
  const row = db
    .prepare(
      `SELECT COALESCE(ROUND(AVG(rating), 2), 0) AS avg_rating, COUNT(*) AS total
       FROM reviews WHERE artisan_id = ? AND is_visible = 1`
    )
    .get(artisanId) as { avg_rating: number; total: number };

  db.prepare(
    `UPDATE artisans SET rating_avg = ?, reviews_count = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(row.avg_rating, row.total, artisanId);
}

function seedInitialData(): void {
  // 1. Settings
  const existingSettings = db
    .prepare(`SELECT setting_value FROM admin_settings WHERE setting_key = 'homepage'`)
    .get();
  if (!existingSettings) {
    db.prepare(
      `INSERT INTO admin_settings (setting_key, setting_value) VALUES ('homepage', ?)`
    ).run(JSON.stringify(DEFAULT_HOMEPAGE_SETTINGS));
  }

  // 2. Plans
  const planCount = (db.prepare(`SELECT COUNT(*) AS c FROM plans`).get() as { c: number }).c;
  if (planCount === 0) {
    const insertPlan = db.prepare(
      `INSERT INTO plans (code, name_ar, name_fr, price_mad, duration_months, priority_weight, features_ar, features_fr)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertPlan.run('BRONZE', 'الباقة البرونزية', 'Pack Bronze', 50, 1, 1, '[]', '[]');
    insertPlan.run('SILVER', 'الباقة الفضية', 'Pack Silver', 100, 3, 2, '[]', '[]');
    insertPlan.run('GOLD', 'الباقة الذهبية', 'Pack Gold', 150, 6, 3, '[]', '[]');
  }

  // 3. 12 Moroccan Regions
  const regions = [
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
  const insertRegion = db.prepare(
    `INSERT OR IGNORE INTO regions (slug, name_ar, name_fr, display_order) VALUES (?, ?, ?, ?)`
  );
  for (const r of regions) {
    insertRegion.run(r[0], r[1], r[2], r[3]);
  }

  // 4. All Moroccan Cities across all 12 Regions (77 cities)
  const regionMap = new Map<string, number>();
  const regRows = db.prepare(`SELECT id, slug FROM regions`).all() as { id: number; slug: string }[];
  regRows.forEach((r) => regionMap.set(r.slug, r.id));

  const allCities: [string, string, string, string, number][] = [
    // Tanger-Tétouan-Al Hoceïma
    ['tanger-tetouan-al-hoceima', 'tangier', 'طنجة', 'Tanger', 1],
    ['tanger-tetouan-al-hoceima', 'tetouan', 'تطوان', 'Tétouan', 1],
    ['tanger-tetouan-al-hoceima', 'al-hoceima', 'الحسيمة', 'Al Hoceïma', 0],
    ['tanger-tetouan-al-hoceima', 'chefchaouen', 'شفشاون', 'Chefchaouen', 0],
    ['tanger-tetouan-al-hoceima', 'larache', 'العرائش', 'Larache', 0],
    ['tanger-tetouan-al-hoceima', 'ksar-el-kebir', 'القصر الكبير', 'Ksar El Kebir', 0],
    ['tanger-tetouan-al-hoceima', 'mdiq', 'المضيق', "M'diq", 0],
    ['tanger-tetouan-al-hoceima', 'fnideq', 'الفنيدق', 'Fnideq', 0],
    ['tanger-tetouan-al-hoceima', 'martil', 'مرتيل', 'Martil', 0],
    ['tanger-tetouan-al-hoceima', 'ouazzane', 'وزان', 'Ouazzane', 0],
    ['tanger-tetouan-al-hoceima', 'asilah', 'أصيلة', 'Asilah', 0],
    // L'Oriental
    ['oriental', 'oujda', 'وجدة', 'Oujda', 1],
    ['oriental', 'nador', 'الناظور', 'Nador', 0],
    ['oriental', 'berkane', 'بركان', 'Berkane', 0],
    ['oriental', 'taourirt', 'تاوريرت', 'Taourirt', 0],
    ['oriental', 'guercif', 'جرسيف', 'Guercif', 0],
    ['oriental', 'jerada', 'جرادة', 'Jerada', 0],
    ['oriental', 'figuig', 'فكيك', 'Figuig', 0],
    ['oriental', 'driouch', 'الدريوش', 'Driouch', 0],
    ['oriental', 'zaio', 'زايو', 'Zaïo', 0],
    // Fès-Meknès
    ['fes-meknes', 'fes', 'فاس', 'Fès', 1],
    ['fes-meknes', 'meknes', 'مكناس', 'Meknès', 0],
    ['fes-meknes', 'taza', 'تازة', 'Taza', 0],
    ['fes-meknes', 'sefrou', 'صفرو', 'Sefrou', 0],
    ['fes-meknes', 'ifrane', 'إفران', 'Ifrane', 0],
    ['fes-meknes', 'azrou', 'أزرو', 'Azrou', 0],
    ['fes-meknes', 'taounate', 'تاونات', 'Taounate', 0],
    ['fes-meknes', 'el-hajeb', 'الحاجب', 'El Hajeb', 0],
    ['fes-meknes', 'boulemane', 'بولمان', 'Boulemane', 0],
    // Rabat-Salé-Kénitra
    ['rabat-sale-kenitra', 'rabat', 'الرباط', 'Rabat', 1],
    ['rabat-sale-kenitra', 'sale', 'سلا', 'Salé', 0],
    ['rabat-sale-kenitra', 'kenitra', 'القنيطرة', 'Kénitra', 0],
    ['rabat-sale-kenitra', 'temara', 'تمارة', 'Témara', 0],
    ['rabat-sale-kenitra', 'skhirat', 'الصخيرات', 'Skhirat', 0],
    ['rabat-sale-kenitra', 'khemisset', 'الخميسات', 'Khémisset', 0],
    ['rabat-sale-kenitra', 'tiflet', 'تيفلت', 'Tiflet', 0],
    ['rabat-sale-kenitra', 'sidi-kacem', 'سيدي قاسم', 'Sidi Kacem', 0],
    ['rabat-sale-kenitra', 'sidi-slimane', 'سيدي سليمان', 'Sidi Slimane', 0],
    // Béni Mellal-Khénifra
    ['beni-mellal-khenifra', 'beni-mellal', 'بني ملال', 'Béni Mellal', 0],
    ['beni-mellal-khenifra', 'khouribga', 'خريبكة', 'Khouribga', 0],
    ['beni-mellal-khenifra', 'fquih-ben-salah', 'الفقيه بن صالح', 'Fquih Ben Salah', 0],
    ['beni-mellal-khenifra', 'khenifra', 'خنيفرة', 'Khénifra', 0],
    ['beni-mellal-khenifra', 'azilal', 'أزيلال', 'Azilal', 0],
    ['beni-mellal-khenifra', 'oued-zem', 'وادي زم', 'Oued Zem', 0],
    ['beni-mellal-khenifra', 'kasba-tadla', 'قصبة تادلة', 'Kasba Tadla', 0],
    // Casablanca-Settat
    ['casablanca-settat', 'casablanca', 'الدار البيضاء', 'Casablanca', 1],
    ['casablanca-settat', 'mohammedia', 'المحمدية', 'Mohammedia', 0],
    ['casablanca-settat', 'el-jadida', 'الجديدة', 'El Jadida', 0],
    ['casablanca-settat', 'settat', 'سطات', 'Settat', 0],
    ['casablanca-settat', 'berrechid', 'برشيد', 'Berrechid', 0],
    ['casablanca-settat', 'benslimane', 'بنسليمان', 'Benslimane', 0],
    ['casablanca-settat', 'azemmour', 'أزمور', 'Azemmour', 0],
    ['casablanca-settat', 'sidi-bennour', 'سيدي بنور', 'Sidi Bennour', 0],
    // Marrakech-Safi
    ['marrakech-safi', 'marrakech', 'مراكش', 'Marrakech', 1],
    ['marrakech-safi', 'safi', 'آسفي', 'Safi', 0],
    ['marrakech-safi', 'essaouira', 'الصويرة', 'Essaouira', 0],
    ['marrakech-safi', 'kelaat-sraghna', 'قلعة السراغنة', 'El Kelâa des Sraghna', 0],
    ['marrakech-safi', 'benguerir', 'ابن جرير', 'Benguerir', 0],
    ['marrakech-safi', 'youssoufia', 'اليوسفية', 'Youssoufia', 0],
    ['marrakech-safi', 'chichaoua', 'شيشاوة', 'Chichaoua', 0],
    // Drâa-Tafilalet
    ['draa-tafilalet', 'ouarzazate', 'ورزازات', 'Ouarzazate', 0],
    ['draa-tafilalet', 'errachidia', 'الرشيدية', 'Errachidia', 0],
    ['draa-tafilalet', 'tinghir', 'تنغير', 'Tinghir', 0],
    ['draa-tafilalet', 'zagora', 'زاكورة', 'Zagora', 0],
    ['draa-tafilalet', 'midelt', 'ميدلت', 'Midelt', 0],
    // Souss-Massa
    ['souss-massa', 'agadir', 'أكادير', 'Agadir', 1],
    ['souss-massa', 'inezgane', 'إنزكان', 'Inezgane', 0],
    ['souss-massa', 'ait-melloul', 'أيت ملول', 'Aït Melloul', 0],
    ['souss-massa', 'taroudant', 'تارودانت', 'Taroudant', 0],
    ['souss-massa', 'tiznit', 'تيزنيت', 'Tiznit', 0],
    ['souss-massa', 'tata', 'طاطا', 'Tata', 0],
    // Guelmim-Oued Noun
    ['guelmim-oued-noun', 'guelmim', 'كلميم', 'Guelmim', 0],
    ['guelmim-oued-noun', 'tan-tan', 'طانطان', 'Tan-Tan', 0],
    ['guelmim-oued-noun', 'sidi-ifni', 'سيدي إفني', 'Sidi Ifni', 0],
    ['guelmim-oued-noun', 'assa', 'أسا الزاك', 'Assa-Zag', 0],
    // Laâyoune-Sakia El Hamra
    ['laayoune-sakia-el-hamra', 'laayoune', 'العيون', 'Laâyoune', 0],
    ['laayoune-sakia-el-hamra', 'boujdour', 'بوجدور', 'Boujdour', 0],
    ['laayoune-sakia-el-hamra', 'es-semara', 'السمارة', 'Es-Semara', 0],
    ['laayoune-sakia-el-hamra', 'tarfaya', 'طرفاية', 'Tarfaya', 0],
    // Dakhla-Oued Ed-Dahab
    ['dakhla-oued-ed-dahab', 'dakhla', 'الداخلة', 'Dakhla', 0],
    ['dakhla-oued-ed-dahab', 'aousserd', 'أوسرد', 'Aousserd', 0],
  ];

  const insertCity = db.prepare(
    `INSERT OR IGNORE INTO cities (region_id, slug, name_ar, name_fr, is_featured) VALUES (?, ?, ?, ?, ?)`
  );
  for (const c of allCities) {
    const regId = regionMap.get(c[0]);
    if (regId) {
      insertCity.run(regId, c[1], c[2], c[3], c[4]);
    }
  }

  // 5. 20 Moroccan Professions (explicitly highlighting Builder & Aluminum too)
  const professions: Array<[string, string, string, string, string, string, number]> = [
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

  const insertOrIgnoreProf = db.prepare(
    `INSERT OR IGNORE INTO professions (slug, name_ar, name_fr, description_ar, description_fr, icon_key, display_order)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const updateProfOrder = db.prepare(
    `UPDATE professions SET display_order = ? WHERE slug = ?`
  );
  for (const p of professions) {
    insertOrIgnoreProf.run(p[0], p[1], p[2], p[3], p[4], p[5], p[6]);
    updateProfOrder.run(p[6], p[0]);
  }

  ensureRealisticCityAndProfessionDistribution();
  syncUniqueArtisanPhotosAndReviews();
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
  // Varied organic count between 5 and 11 (minimum 5 per city, never uniform)
  return 5 + ((idx * 3 + h) % 7);
}

function ensureRealisticCityAndProfessionDistribution(): void {
  const profRows = db
    .prepare(
      `SELECT id, slug, name_ar, name_fr, description_ar, description_fr
       FROM professions WHERE is_active = 1 ORDER BY display_order ASC, id ASC`
    )
    .all() as Array<{
    id: number;
    slug: string;
    name_ar: string;
    name_fr: string;
    description_ar: string;
    description_fr: string;
  }>;

  if (profRows.length === 0) return;

  // Weighted profession cycle so high-demand Moroccan crafts appear more often (never identical counts)
  const profBySlug = new Map(profRows.map((p) => [p.slug, p]));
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
  const weightedProfs = weightedSlugs
    .map((s) => profBySlug.get(s))
    .filter((p): p is (typeof profRows)[number] => Boolean(p));
  const poolProfs = weightedProfs.length > 0 ? weightedProfs : profRows;

  const cityRows = db
    .prepare(`SELECT id, region_id, slug, name_ar, name_fr FROM cities WHERE is_active = 1 ORDER BY id ASC`)
    .all() as Array<{
    id: number;
    region_id: number;
    slug: string;
    name_ar: string;
    name_fr: string;
  }>;

  const planRows = db
    .prepare(`SELECT id, code, duration_months FROM plans`)
    .all() as Array<{ id: number; code: string; duration_months: number }>;
  const planMap = new Map<string, { id: number; months: number }>();
  planRows.forEach((p) => planMap.set(p.code, { id: p.id, months: p.duration_months }));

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

  const insertArtisan = db.prepare(
    `INSERT INTO artisans (
      id, user_id, full_name, profession_id, region_id, city_id, neighborhood,
      phone, whatsapp, service_description_ar, service_description_fr,
      years_experience, photos, approval_status, is_demo, admin_rank_boost,
      profile_views, contact_clicks
    ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', 0, 0, ?, ?)`
  );
  const insertSub = db.prepare(
    `INSERT INTO subscriptions (id, artisan_id, plan_id, status, starts_at, expires_at)
     VALUES (?, ?, ?, 'active', datetime('now', '-3 days'), datetime('now', '+' || ? || ' months'))`
  );
  const insertReview = db.prepare(
    `INSERT INTO reviews (id, artisan_id, author_name, rating, comment, is_visible)
     VALUES (?, ?, ?, ?, ?, 1)`
  );

  const cityCountStmt = db.prepare(
    `SELECT COUNT(*) AS c FROM artisans WHERE city_id = ? AND approval_status = 'approved'`
  );

  let globalSeq = (db.prepare(`SELECT COUNT(*) AS c FROM artisans`).get() as { c: number }).c;

  const tx = db.transaction(() => {
    // Normalize previously seeded profiles so no DEMO markers are shown publicly
    db.prepare(`UPDATE artisans SET is_demo = 0 WHERE is_demo = 1`).run();

    cityRows.forEach((city, cIdx) => {
      const existingInCity = (cityCountStmt.get(city.id) as { c: number }).c;
      const target = getCityTargetCount(city.slug, cIdx);
      const needed = Math.max(0, target - existingInCity);

      for (let i = 0; i < needed; i++) {
        const slot = existingInCity + i;
        globalSeq += 1;
        const prof = poolProfs[(cIdx * 7 + slot * 3 + globalSeq) % poolProfs.length];
        const first = firstNames[(cIdx * 5 + slot * 3 + globalSeq) % firstNames.length];
        const last = lastNames[(cIdx * 3 + slot * 7 + globalSeq) % lastNames.length];
        const fullName = `المعلم ${first} ${last}`;
        const hoods = neighborhoodsBySlug[city.slug] || ['وسط المدينة', 'الحي الإداري', 'الحي الجديد', 'حي السلام'];
        const neighborhood = hoods[(slot + cIdx) % hoods.length];
        const prefixes = ['0661', '0662', '0663', '0664', '0666', '0668', '0670', '0671'];
        const prefix = prefixes[(cIdx + slot) % prefixes.length].slice(1); // 661, 662...
        const phoneSuffix = String(100000 + (globalSeq * 7919) % 899999).padStart(6, '0');
        const phone = `+212${prefix}${phoneSuffix}`;
        const exp = 4 + ((cIdx + slot * 2 + globalSeq) % 21);

        const artisanId = crypto.randomUUID();
        const craftPool = REAL_CRAFT_PHOTOS[prof.slug] || ALL_28_CRAFT_PHOTOS;
        const primaryPhoto = ALL_28_CRAFT_PHOTOS[globalSeq % ALL_28_CRAFT_PHOTOS.length];
        const secondPhoto = craftPool[0] === primaryPhoto ? craftPool[1 % craftPool.length] : craftPool[0];
        const thirdPhoto = craftPool[2 % craftPool.length];
        const photos = Array.from(new Set([primaryPhoto, secondPhoto, thirdPhoto]));

        const descAr = `${prof.description_ar} — خدمات احترافية في مدينة ${city.name_ar} (${neighborhood}) مع فريق متخصص وخبرة ${exp} سنة وضمان جودة الإنجاز.`;
        const descFr = `${prof.description_fr} — Équipe qualifiée à ${city.name_fr} (${neighborhood}), ${exp} ans d’expérience, devis clair et travail garanti.`;

        insertArtisan.run(
          artisanId,
          fullName,
          prof.id,
          city.region_id,
          city.id,
          neighborhood,
          phone,
          phone,
          descAr,
          descFr,
          exp,
          JSON.stringify(photos),
          60 + ((globalSeq * 17) % 340),
          8 + ((globalSeq * 5) % 65)
        );

        const tierSeed = (cIdx + slot * 3) % 10;
        const tierCode = tierSeed < 2 ? 'GOLD' : tierSeed < 5 ? 'SILVER' : tierSeed < 8 ? 'BRONZE' : null;
        if (tierCode) {
          const plan = planMap.get(tierCode);
          if (plan) {
            insertSub.run(crypto.randomUUID(), artisanId, plan.id, plan.months);
          }
        }

        const rev1 = reviewTemplates[(cIdx + slot) % reviewTemplates.length];
        const rev2 = reviewTemplates[(cIdx + slot + 3) % reviewTemplates.length];
        insertReview.run(crypto.randomUUID(), artisanId, rev1.author, rev1.rating, rev1.comment);
        insertReview.run(crypto.randomUUID(), artisanId, rev2.author, rev2.rating, rev2.comment);

        recalculateArtisanRating(artisanId);
      }
    });
  });

  tx();
}

function syncUniqueArtisanPhotosAndReviews(): void {
  const allArtisans = db
    .prepare(
      `SELECT a.id, a.profession_id, a.photos, a.admin_rank_boost, a.rating_avg,
              a.full_name, a.neighborhood, a.phone, a.whatsapp,
              a.service_description_ar, a.service_description_fr,
              p.slug AS prof_slug,
              (
                SELECT CASE pl.code WHEN 'GOLD' THEN 3 WHEN 'SILVER' THEN 2 WHEN 'BRONZE' THEN 1 ELSE 0 END
                FROM subscriptions s
                JOIN plans pl ON pl.id = s.plan_id
                WHERE s.artisan_id = a.id AND s.status = 'active'
                  AND (s.expires_at IS NULL OR datetime(s.expires_at) >= datetime('now'))
                ORDER BY datetime(s.created_at) DESC LIMIT 1
              ) AS pw
       FROM artisans a
       JOIN professions p ON p.id = a.profession_id`
    )
    .all() as Array<{
    id: string;
    profession_id: number;
    photos: string;
    admin_rank_boost: number;
    rating_avg: number;
    full_name: string;
    neighborhood: string;
    phone: string;
    whatsapp: string;
    service_description_ar: string;
    service_description_fr: string;
    prof_slug: string;
    pw: number | null;
  }>;

  // Match exact public ranking order from GET /api/artisans
  allArtisans.sort((a, b) => {
    const tierDiff = (b.pw || 0) - (a.pw || 0);
    if (tierDiff !== 0) return tierDiff;
    const boostDiff = (b.admin_rank_boost || 0) - (a.admin_rank_boost || 0);
    if (boostDiff !== 0) return boostDiff;
    const ratingDiff = (b.rating_avg || 0) - (a.rating_avg || 0);
    if (Math.abs(ratingDiff) > 0.01) return ratingDiff;
    const compA = computeCompleteness({
      full_name: a.full_name,
      neighborhood: a.neighborhood,
      phone: a.phone,
      whatsapp: a.whatsapp,
      service_description_ar: a.service_description_ar,
      service_description_fr: a.service_description_fr,
      photos: ['x'],
    });
    const compB = computeCompleteness({
      full_name: b.full_name,
      neighborhood: b.neighborhood,
      phone: b.phone,
      whatsapp: b.whatsapp,
      service_description_ar: b.service_description_ar,
      service_description_fr: b.service_description_fr,
      photos: ['x'],
    });
    return compB - compA;
  });

  const updatePhotos = db.prepare(`UPDATE artisans SET photos = ? WHERE id = ?`);
  const revCountStmt = db.prepare(`SELECT COUNT(*) AS c FROM reviews WHERE artisan_id = ?`);
  const insertReview = db.prepare(
    `INSERT INTO reviews (id, artisan_id, author_name, rating, comment, is_visible)
     VALUES (?, ?, ?, ?, ?, 1)`
  );

  const extraReviews = [
    { author: 'سفيان المراكشي', rating: 5, comment: 'عمل متقون وجودة عالية، أنصح بالتعامل معه.' },
    { author: 'Yassine Bennani', rating: 5, comment: 'Très professionnel, respect des délais et tarif correct.' },
    { author: 'خديجة السوسية', rating: 5, comment: 'الخدمة كانت في المستوى المطلوب، شكراً بزاف.' },
  ];

  const tx = db.transaction(() => {
    allArtisans.forEach((art, idx) => {
      if (!art.photos.includes('/uploads/')) {
        const craftPool = REAL_CRAFT_PHOTOS[art.prof_slug] || ALL_28_CRAFT_PHOTOS;
        const primaryPhoto = ALL_28_CRAFT_PHOTOS[idx % ALL_28_CRAFT_PHOTOS.length];
        const alt1 = craftPool[0] !== primaryPhoto ? craftPool[0] : ALL_28_CRAFT_PHOTOS[(idx + 7) % ALL_28_CRAFT_PHOTOS.length];
        const alt2 =
          craftPool[1 % craftPool.length] !== primaryPhoto && craftPool[1 % craftPool.length] !== alt1
            ? craftPool[1 % craftPool.length]
            : ALL_28_CRAFT_PHOTOS[(idx + 13) % ALL_28_CRAFT_PHOTOS.length];

        const desiredPhotos = Array.from(new Set([primaryPhoto, alt1, alt2]));
        const nextJson = JSON.stringify(desiredPhotos);
        if (art.photos !== nextJson) {
          updatePhotos.run(nextJson, art.id);
        }
      }

      const revCount = (revCountStmt.get(art.id) as { c: number }).c;
      if (revCount < 2) {
        const rev = extraReviews[idx % extraReviews.length];
        insertReview.run(crypto.randomUUID(), art.id, rev.author, rev.rating, rev.comment);
        recalculateArtisanRating(art.id);
      }
    });
  });

  tx();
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
