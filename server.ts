import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  db,
  initDatabase,
  expireOutdatedSubscriptions,
  recalculateArtisanRating,
  computeCompleteness,
  DEFAULT_HOMEPAGE_SETTINGS,
} from './server/db.ts';
import {
  hashPassword,
  verifyPassword,
  constantTimeStringEqual,
  signSessionToken,
  verifySessionToken,
  extractBearerToken,
  createRateLimiter,
  saveValidatedBase64Image,
  sanitizeText,
  sanitizeMoroccanPhone,
  isValidImageSrc,
  escapeXml,
  safeCsvCell,
  UPLOADS_ROOT,
  type TokenPayload,
} from './server/security.ts';
import type { Artisan, HomepageSettings, PlanCode } from './src/types/marketplace.ts';

initDatabase();

interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

function getOwnerUsername(): string {
  const configured = process.env.ADMIN_USERNAME?.trim();
  return configured && configured.length > 0 ? configured : 'hamid';
}

function getEnvAdminPasscode(): string | null {
  const val = process.env.ADMIN_PASSCODE?.trim();
  return val && val.length > 0 ? val : null;
}

function requireAuth(role: 'artisan' | 'admin') {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const payload = verifySessionToken(token);
    if (!payload || payload.role !== role) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    req.auth = payload;
    next();
  };
}

interface RawArtisanRow {
  id: string;
  user_id: string | null;
  full_name: string;
  profession_id: number;
  profession_name_ar: string;
  profession_name_fr: string;
  profession_slug: string;
  region_id: number;
  region_name_ar: string;
  region_name_fr: string;
  city_id: number;
  city_name_ar: string;
  city_name_fr: string;
  neighborhood: string;
  phone: string;
  whatsapp: string;
  service_description_ar: string;
  service_description_fr: string;
  years_experience: number;
  photos: string;
  approval_status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string;
  is_demo: number;
  admin_rank_boost: number;
  rating_avg: number;
  reviews_count: number;
  profile_views: number;
  contact_clicks: number;
  created_at: string;
  updated_at: string;
  sub_plan_code: string | null;
  sub_status: string | null;
  sub_starts_at: string | null;
  sub_expires_at: string | null;
  latest_review_author?: string | null;
  latest_review_rating?: number | null;
  latest_review_comment?: string | null;
}

function mapArtisanRow(row: RawArtisanRow): Artisan {
  let parsedPhotos: string[] = [];
  try {
    const raw = JSON.parse(row.photos || '[]');
    if (Array.isArray(raw)) {
      parsedPhotos = raw.filter(isValidImageSrc);
    }
  } catch {
    parsedPhotos = [];
  }

  const isSubActive =
    row.sub_status === 'active' &&
    (!row.sub_expires_at || new Date(row.sub_expires_at).getTime() >= Date.now());

  const activePlan: PlanCode =
    isSubActive &&
    (row.sub_plan_code === 'GOLD' ||
      row.sub_plan_code === 'SILVER' ||
      row.sub_plan_code === 'BRONZE')
      ? row.sub_plan_code
      : 'NONE';

  const completeness = computeCompleteness({
    full_name: row.full_name,
    neighborhood: row.neighborhood,
    phone: row.phone,
    whatsapp: row.whatsapp,
    service_description_ar: row.service_description_ar,
    service_description_fr: row.service_description_fr,
    photos: parsedPhotos,
  });

  return {
    id: row.id,
    user_id: row.user_id,
    full_name: row.full_name,
    profession_id: row.profession_id,
    profession_name_ar: row.profession_name_ar,
    profession_name_fr: row.profession_name_fr,
    profession_slug: row.profession_slug,
    region_id: row.region_id,
    region_name_ar: row.region_name_ar,
    region_name_fr: row.region_name_fr,
    city_id: row.city_id,
    city_name_ar: row.city_name_ar,
    city_name_fr: row.city_name_fr,
    neighborhood: row.neighborhood || '',
    phone: row.phone,
    whatsapp: row.whatsapp,
    service_description_ar: row.service_description_ar,
    service_description_fr: row.service_description_fr || '',
    years_experience: row.years_experience,
    photos: parsedPhotos,
    approval_status: row.approval_status,
    rejection_reason: row.rejection_reason || '',
    is_demo: Boolean(row.is_demo),
    admin_rank_boost: row.admin_rank_boost || 0,
    rating_avg: Number(row.rating_avg || 0),
    reviews_count: Number(row.reviews_count || 0),
    profile_views: Number(row.profile_views || 0),
    contact_clicks: Number(row.contact_clicks || 0),
    completeness_score: completeness,
    active_plan: activePlan,
    subscription_status:
      (row.sub_status as Artisan['subscription_status']) || 'none',
    subscription_starts_at: row.sub_starts_at,
    subscription_expires_at: row.sub_expires_at,
    is_sponsored: activePlan === 'GOLD',
    latest_review: row.latest_review_comment
      ? {
          author_name: row.latest_review_author || '',
          rating: Number(row.latest_review_rating || 5),
          comment: row.latest_review_comment,
        }
      : null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

const ARTISAN_BASE_SELECT = `
  SELECT
    a.*,
    p.name_ar AS profession_name_ar,
    p.name_fr AS profession_name_fr,
    p.slug AS profession_slug,
    r.name_ar AS region_name_ar,
    r.name_fr AS region_name_fr,
    c.name_ar AS city_name_ar,
    c.name_fr AS city_name_fr,
    (
      SELECT pl.code FROM subscriptions s
      JOIN plans pl ON pl.id = s.plan_id
      WHERE s.artisan_id = a.id
      ORDER BY CASE s.status WHEN 'active' THEN 1 WHEN 'pending' THEN 2 WHEN 'expired' THEN 3 ELSE 4 END,
               datetime(s.created_at) DESC
      LIMIT 1
    ) AS sub_plan_code,
    (
      SELECT s.status FROM subscriptions s
      WHERE s.artisan_id = a.id
      ORDER BY CASE s.status WHEN 'active' THEN 1 WHEN 'pending' THEN 2 WHEN 'expired' THEN 3 ELSE 4 END,
               datetime(s.created_at) DESC
      LIMIT 1
    ) AS sub_status,
    (
      SELECT s.starts_at FROM subscriptions s
      WHERE s.artisan_id = a.id
      ORDER BY CASE s.status WHEN 'active' THEN 1 WHEN 'pending' THEN 2 WHEN 'expired' THEN 3 ELSE 4 END,
               datetime(s.created_at) DESC
      LIMIT 1
    ) AS sub_starts_at,
    (
      SELECT s.expires_at FROM subscriptions s
      WHERE s.artisan_id = a.id
      ORDER BY CASE s.status WHEN 'active' THEN 1 WHEN 'pending' THEN 2 WHEN 'expired' THEN 3 ELSE 4 END,
               datetime(s.created_at) DESC
      LIMIT 1
    ) AS sub_expires_at,
    (
      SELECT rev.author_name FROM reviews rev
      WHERE rev.artisan_id = a.id AND rev.is_visible = 1
      ORDER BY datetime(rev.created_at) DESC LIMIT 1
    ) AS latest_review_author,
    (
      SELECT rev.rating FROM reviews rev
      WHERE rev.artisan_id = a.id AND rev.is_visible = 1
      ORDER BY datetime(rev.created_at) DESC LIMIT 1
    ) AS latest_review_rating,
    (
      SELECT rev.comment FROM reviews rev
      WHERE rev.artisan_id = a.id AND rev.is_visible = 1
      ORDER BY datetime(rev.created_at) DESC LIMIT 1
    ) AS latest_review_comment
  FROM artisans a
  JOIN professions p ON p.id = a.profession_id
  JOIN regions r ON r.id = a.region_id
  JOIN cities c ON c.id = a.city_id
`;

function getHomepageSettings(): HomepageSettings {
  const row = db
    .prepare(`SELECT setting_value FROM admin_settings WHERE setting_key = 'homepage'`)
    .get() as { setting_value: string } | undefined;
  if (!row) return DEFAULT_HOMEPAGE_SETTINGS;
  try {
    return { ...DEFAULT_HOMEPAGE_SETTINGS, ...JSON.parse(row.setting_value) };
  } catch {
    return DEFAULT_HOMEPAGE_SETTINGS;
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '6mb' }));

  fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
  app.use(
    '/uploads',
    (req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      next();
    },
    express.static(UPLOADS_ROOT)
  );

  const authLimiter = createRateLimiter(15, 60_000);
  const writeLimiter = createRateLimiter(20, 60_000);

  // =========================================================================
  // PUBLIC ENDPOINTS
  // =========================================================================

  app.get('/api/bootstrap', (_req, res) => {
    expireOutdatedSubscriptions();
    const regions = db
      .prepare(`SELECT * FROM regions WHERE is_active = 1 ORDER BY display_order ASC`)
      .all();
    const cities = db
      .prepare(
        `SELECT c.*, r.name_ar AS region_name_ar, r.name_fr AS region_name_fr,
                (SELECT COUNT(*) FROM artisans a WHERE a.city_id = c.id AND a.approval_status = 'approved') AS artisan_count
         FROM cities c JOIN regions r ON r.id = c.region_id
         WHERE c.is_active = 1 AND r.is_active = 1
         ORDER BY c.is_featured DESC, c.name_ar ASC`
      )
      .all();
    const totalArtisans = (
      db
        .prepare(`SELECT COUNT(*) AS c FROM artisans WHERE approval_status = 'approved'`)
        .get() as { c: number }
    ).c;
    const professions = db
      .prepare(
        `SELECT p.*,
          (SELECT COUNT(*) FROM artisans a WHERE a.profession_id = p.id AND a.approval_status = 'approved') AS artisan_count
         FROM professions p
         WHERE p.is_active = 1
         ORDER BY p.display_order ASC, p.id ASC`
      )
      .all();
    const plansRaw = db
      .prepare(`SELECT * FROM plans WHERE is_active = 1 ORDER BY priority_weight ASC`)
      .all() as Array<{
      id: number;
      code: string;
      name_ar: string;
      name_fr: string;
      price_mad: number;
      duration_months: number;
      priority_weight: number;
      features_ar: string;
      features_fr: string;
      is_active: number;
    }>;

    const plans = plansRaw.map((p) => ({
      ...p,
      features_ar: JSON.parse(p.features_ar || '[]'),
      features_fr: JSON.parse(p.features_fr || '[]'),
      is_active: Boolean(p.is_active),
    }));

    const featuredReviews = db
      .prepare(
        `SELECT rev.id, rev.artisan_id, a.full_name AS artisan_name,
                p.name_ar AS profession_name_ar, p.name_fr AS profession_name_fr,
                c.name_ar AS city_name_ar, c.name_fr AS city_name_fr,
                rev.author_name, rev.rating, rev.comment, rev.created_at
         FROM reviews rev
         JOIN artisans a ON a.id = rev.artisan_id
         JOIN professions p ON p.id = a.profession_id
         JOIN cities c ON c.id = a.city_id
         WHERE rev.is_visible = 1 AND a.approval_status = 'approved' AND rev.rating >= 4
         ORDER BY datetime(rev.created_at) DESC
         LIMIT 9`
      )
      .all();

    res.json({
      regions,
      cities,
      professions,
      plans,
      featuredReviews,
      totalArtisans,
      settings: getHomepageSettings(),
    });
  });

  // Unique bespoke animated multi-person SVG craft showcase per artisan ID
  app.get('/api/artisan-photo/:id.svg', (req, res) => {
    const rawParam = sanitizeText(req.params.id, 80);
    const isTeamScene = rawParam.endsWith('-team');
    const id = isTeamScene ? rawParam.slice(0, -5) : rawParam;

    const row = db
      .prepare(
        `SELECT a.id, a.full_name, a.years_experience, a.neighborhood,
                p.name_ar AS prof_ar, p.name_fr AS prof_fr, p.slug AS prof_slug,
                c.name_ar AS city_ar, c.name_fr AS city_fr
         FROM artisans a
         JOIN professions p ON p.id = a.profession_id
         JOIN cities c ON c.id = a.city_id
         WHERE a.id = ?`
      )
      .get(id) as
      | {
          id: string;
          full_name: string;
          years_experience: number;
          neighborhood: string;
          prof_ar: string;
          prof_fr: string;
          prof_slug: string;
          city_ar: string;
          city_fr: string;
        }
      | undefined;

    if (!row) {
      res.status(404).send('Not found');
      return;
    }

    const palettes = [
      { bg1: '#072419', bg2: '#124634', accent: '#D4AF37', soft: '#F3DFB1', cloth1: '#0F523D', cloth2: '#C6973F', cloth3: '#1E3A5F' },
      { bg1: '#152232', bg2: '#0B131E', accent: '#E5A93C', soft: '#FDE68A', cloth1: '#1D4ED8', cloth2: '#D97706', cloth3: '#0F766E' },
      { bg1: '#2C1710', bg2: '#4E2417', accent: '#E5A93C', soft: '#F8DFB6', cloth1: '#9A3412', cloth2: '#0B3B2B', cloth3: '#B45309' },
      { bg1: '#0C3240', bg2: '#144D63', accent: '#D4AF37', soft: '#BAE6FD', cloth1: '#0369A1', cloth2: '#CA8A04', cloth3: '#0B3B2B' },
      { bg1: '#1D2E24', bg2: '#101B14', accent: '#C6973F', soft: '#E9D8A6', cloth1: '#166534', cloth2: '#B45309', cloth3: '#334155' },
      { bg1: '#241E30', bg2: '#14101C', accent: '#E0AA3E', soft: '#DDD6FE', cloth1: '#4338CA', cloth2: '#D97706', cloth3: '#0F766E' },
      { bg1: '#2E231F', bg2: '#1A1311', accent: '#D4AF37', soft: '#F5E6CA', cloth1: '#7C2D12', cloth2: '#0B3B2B', cloth3: '#475569' },
      { bg1: '#0E332E', bg2: '#071E1B', accent: '#E6B655', soft: '#CCFBF1', cloth1: '#0D9488', cloth2: '#C6973F', cloth3: '#1E293B' },
    ];

    let hash = 0;
    for (let i = 0; i < row.id.length; i++) {
      hash = (hash * 31 + row.id.charCodeAt(i)) >>> 0;
    }
    const seed = (isTeamScene ? hash ^ 0x9e3779b9 : hash) >>> 0;
    const pal = palettes[seed % palettes.length];
    const angle = (seed % 6) * 15;
    const skins = ['#F1C27D', '#E0AC69', '#C68642', '#8D5524', '#FFDBAC'];
    const hats = ['#D4AF37', '#FFFFFF', '#0B3B2B', '#E5E7EB', '#B91C1C'];

    const s1 = skins[seed % skins.length];
    const s2 = skins[(seed + 1) % skins.length];
    const s3 = skins[(seed + 3) % skins.length];
    const h1 = hats[(seed + 2) % hats.length];
    const h2 = hats[(seed + 4) % hats.length];
    const h3 = hats[(seed + 1) % hats.length];

    const initials = escapeXml(
      row.full_name
        .replace('المعلم', '')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0] || '')
        .join('') || 'M'
    );

    const safeName = escapeXml(row.full_name);
    const safeProfFr = escapeXml(row.prof_fr.toUpperCase());
    const safeCity = escapeXml(`${row.city_fr} · ${row.years_experience} ANS EXP`);
    const safeHood = escapeXml(row.neighborhood || row.city_ar);

    // Craft-specific animated tool glyph
    let craftProp = '';
    if (row.prof_slug === 'builder' || row.prof_slug === 'tiler' || row.prof_slug === 'tadelakt-waterproofing') {
      craftProp = `
        <g transform="translate(595 275)">
          <rect x="-42" y="25" width="38" height="16" rx="2" fill="#B45309" stroke="${pal.soft}" stroke-width="1.2"/>
          <rect x="-2" y="25" width="38" height="16" rx="2" fill="#92400E" stroke="${pal.soft}" stroke-width="1.2"/>
          <rect x="-22" y="7" width="38" height="16" rx="2" fill="#C2410C" stroke="${pal.soft}" stroke-width="1.2"/>
          <g>
            <animateTransform attributeName="transform" type="translate" values="0,0; 6,-8; 0,0" dur="2.8s" repeatCount="indefinite"/>
            <path d="M-8 -18 L18 -6 L4 10 Z" fill="${pal.soft}"/>
            <rect x="-22" y="-12" width="16" height="5" rx="2" fill="${pal.accent}"/>
          </g>
        </g>`;
    } else if (row.prof_slug === 'aluminum-technician' || row.prof_slug === 'glazier' || row.prof_slug === 'carpenter') {
      craftProp = `
        <g transform="translate(595 270)">
          <rect x="-36" y="-26" width="72" height="68" rx="4" fill="none" stroke="${pal.soft}" stroke-width="4"/>
          <line x1="0" y1="-26" x2="0" y2="42" stroke="${pal.soft}" stroke-width="2.5"/>
          <line x1="-36" y1="8" x2="36" y2="8" stroke="${pal.soft}" stroke-width="2.5"/>
          <rect x="-30" y="-20" width="24" height="22" fill="#7DD3FC" fill-opacity="0.35">
            <animate attributeName="fill-opacity" values="0.2;0.55;0.2" dur="3.2s" repeatCount="indefinite"/>
          </rect>
        </g>`;
    } else if (row.prof_slug === 'electrician' || row.prof_slug === 'solar-technician' || row.prof_slug === 'ac-technician') {
      craftProp = `
        <g transform="translate(600 265)">
          <circle cx="0" cy="8" r="36" fill="${pal.accent}" fill-opacity="0.16">
            <animate attributeName="r" values="30;40;30" dur="2.2s" repeatCount="indefinite"/>
          </circle>
          <path d="M8 -28 L-16 6 L2 6 L-10 38 L22 -2 L2 -2 Z" fill="${pal.accent}">
            <animate attributeName="opacity" values="0.75;1;0.75" dur="1.6s" repeatCount="indefinite"/>
          </path>
        </g>`;
    } else {
      craftProp = `
        <g transform="translate(600 272)">
          <g>
            <animateTransform attributeName="transform" type="rotate" values="-12;12;-12" dur="3s" repeatCount="indefinite"/>
            <path d="M-8 -30 L8 -30 L12 -14 L6 -8 L6 32 L-6 32 L-6 -8 L-12 -14 Z" fill="${pal.soft}" fill-opacity="0.88"/>
            <circle cx="0" cy="-22" r="5" fill="${pal.bg1}"/>
          </g>
        </g>`;
    }

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${pal.bg1}" />
      <stop offset="100%" stop-color="${pal.bg2}" />
    </linearGradient>
    <pattern id="zellige" width="56" height="56" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})">
      <path d="M28 0 L56 28 L28 56 L0 28 Z" fill="none" stroke="${pal.accent}" stroke-opacity="0.13" stroke-width="1.2"/>
      <circle cx="28" cy="28" r="5" fill="none" stroke="${pal.accent}" stroke-opacity="0.15" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="800" height="600" fill="url(#g)" />
  <rect width="800" height="600" fill="url(#zellige)" />

  <!-- Subtle Animated Zellige Rosette Watermark -->
  <g transform="translate(400 220)" opacity="0.22">
    <g>
      <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="38s" repeatCount="indefinite"/>
      <rect x="-125" y="-125" width="250" height="250" fill="none" stroke="${pal.accent}" stroke-width="1.8" />
      <rect x="-125" y="-125" width="250" height="250" transform="rotate(45)" fill="none" stroke="${pal.accent}" stroke-width="1.8" />
    </g>
  </g>

  <!-- Moroccan Arch Frame -->
  <path d="M110 545 L110 215 Q110 58 400 40 Q690 58 690 215 L690 545 Z" fill="${pal.bg1}" fill-opacity="0.38" stroke="${pal.accent}" stroke-opacity="0.42" stroke-width="2" />

  <!-- Craft-Specific Animated Scene Prop -->
  ${craftProp}

  <!-- Multi-Person Animated Craft Crew (3 Distinct Specialists in Motion) -->
  <!-- Person 1 (Left Artisan) -->
  <g transform="translate(230 250)">
    <animateTransform attributeName="transform" type="translate" values="230 250; 230 242; 230 250" dur="3.4s" repeatCount="indefinite"/>
    <path d="M-46 115 C-46 68 -24 52 0 52 C24 52 46 68 46 115 Z" fill="${pal.cloth3}" stroke="${pal.soft}" stroke-opacity="0.45" stroke-width="1.5"/>
    <circle cx="0" cy="24" r="24" fill="${s2}"/>
    <!-- Moroccan Tagiya / Work Cap -->
    <path d="M-23 18 C-21 -4 21 -4 23 18 Z" fill="${h2}"/>
    <!-- Beard / Expression -->
    <path d="M-12 31 Q0 42 12 31" fill="none" stroke="#1F1612" stroke-width="4" stroke-linecap="round"/>
    <circle cx="-7" cy="21" r="2.2" fill="#1F1612"/>
    <circle cx="7" cy="21" r="2.2" fill="#1F1612"/>
    <!-- Animated Tool Arm -->
    <g>
      <animateTransform attributeName="transform" type="rotate" values="-8 22 72; 12 22 72; -8 22 72" dur="2.6s" repeatCount="indefinite"/>
      <rect x="20" y="64" width="34" height="9" rx="4" fill="${s2}"/>
      <rect x="46" y="42" width="7" height="34" rx="2" fill="${pal.accent}"/>
    </g>
  </g>

  <!-- Person 3 (Right Specialist) -->
  <g transform="translate(465 252)">
    <animateTransform attributeName="transform" type="translate" values="465 252; 465 244; 465 252" dur="3.9s" repeatCount="indefinite"/>
    <path d="M-44 113 C-44 68 -22 52 0 52 C22 52 44 68 44 113 Z" fill="${pal.cloth2}" stroke="${pal.soft}" stroke-opacity="0.45" stroke-width="1.5"/>
    <circle cx="0" cy="24" r="23" fill="${s3}"/>
    <!-- Safety Helmet -->
    <path d="M-25 17 C-24 -6 24 -6 25 17 Z" fill="${h3}"/>
    <rect x="-27" y="14" width="54" height="5" rx="2.5" fill="${h3}"/>
    <circle cx="-7" cy="22" r="2.1" fill="#1F1612"/>
    <circle cx="7" cy="22" r="2.1" fill="#1F1612"/>
    <path d="M-7 32 Q0 37 7 32" fill="none" stroke="#1F1612" stroke-width="2.2" stroke-linecap="round"/>
  </g>

  <!-- Person 2 (Center Lead M3allem) -->
  <g transform="translate(348 222)">
    <animateTransform attributeName="transform" type="translate" values="348 222; 348 214; 348 222" dur="3.1s" repeatCount="indefinite"/>
    <path d="M-56 142 C-56 82 -30 62 0 62 C30 62 56 82 56 142 Z" fill="${pal.cloth1}" stroke="${pal.accent}" stroke-width="2"/>
    <!-- Apron / Vest Straps -->
    <rect x="-24" y="72" width="48" height="68" rx="6" fill="${pal.bg2}" fill-opacity="0.72" stroke="${pal.accent}" stroke-opacity="0.6" stroke-width="1.4"/>
    <text x="0" y="114" text-anchor="middle" font-family="Cairo, Arial, sans-serif" font-size="20" font-weight="800" fill="${pal.soft}">${initials}</text>
    <!-- Head & Facial Detail -->
    <circle cx="0" cy="28" r="29" fill="${s1}"/>
    <path d="M-28 20 C-26 -8 26 -8 28 20 Z" fill="${h1}"/>
    <circle cx="-9" cy="26" r="2.6" fill="#1F1612"/>
    <circle cx="9" cy="26" r="2.6" fill="#1F1612"/>
    <path d="M-14 36 Q0 49 14 36" fill="none" stroke="#1F1612" stroke-width="4.5" stroke-linecap="round"/>
    <!-- Gold Badge Pin -->
    <circle cx="-30" cy="90" r="8" fill="${pal.accent}">
      <animate attributeName="opacity" values="0.75;1;0.75" dur="2s" repeatCount="indefinite"/>
    </circle>
  </g>

  <!-- Workshop Floor & Banner Plate -->
  <rect x="135" y="365" width="530" height="150" rx="14" fill="${pal.bg1}" fill-opacity="0.88" stroke="${pal.accent}" stroke-opacity="0.45" stroke-width="1.5"/>
  <text x="400" y="405" text-anchor="middle" font-family="Cairo, Arial, sans-serif" font-size="25" font-weight="800" fill="#FFFFFF">${safeName}</text>
  <text x="400" y="440" text-anchor="middle" font-family="Cairo, Arial, sans-serif" font-size="17" font-weight="700" letter-spacing="2.5" fill="${pal.accent}">${safeProfFr}</text>
  <text x="400" y="472" text-anchor="middle" font-family="Cairo, Arial, sans-serif" font-size="15" font-weight="600" fill="#FFFFFF" fill-opacity="0.88">${safeCity}</text>
  <text x="400" y="498" text-anchor="middle" font-family="Cairo, Arial, sans-serif" font-size="13" fill="${pal.soft}" fill-opacity="0.82">${safeHood}</text>
</svg>`;

    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(svg);
  });

  app.get('/api/artisans', (req, res) => {
    expireOutdatedSubscriptions();

    const q = sanitizeText(req.query.q, 100).toLowerCase();
    const professionId = Number(req.query.professionId) || 0;
    const regionId = Number(req.query.regionId) || 0;
    const cityId = Number(req.query.cityId) || 0;
    const minRating = Number(req.query.minRating) || 0;
    const planFilter = sanitizeText(req.query.plan, 20).toUpperCase();

    const rows = db
      .prepare(`${ARTISAN_BASE_SELECT} WHERE a.approval_status = 'approved' AND p.is_active = 1 AND c.is_active = 1`)
      .all() as RawArtisanRow[];

    let items = rows.map(mapArtisanRow);

    if (professionId > 0) {
      items = items.filter((a) => a.profession_id === professionId);
    }
    if (regionId > 0) {
      items = items.filter((a) => a.region_id === regionId);
    }
    if (cityId > 0) {
      items = items.filter((a) => a.city_id === cityId);
    }
    if (minRating > 0) {
      items = items.filter((a) => a.rating_avg >= minRating);
    }
    if (planFilter === 'GOLD' || planFilter === 'SILVER' || planFilter === 'BRONZE') {
      items = items.filter((a) => a.active_plan === planFilter);
    }
    if (q) {
      items = items.filter((a) => {
        const haystack = [
          a.full_name,
          a.profession_name_ar,
          a.profession_name_fr,
          a.city_name_ar,
          a.city_name_fr,
          a.region_name_ar,
          a.region_name_fr,
          a.neighborhood,
          a.service_description_ar,
          a.service_description_fr,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
    }

    const planWeight = (plan: PlanCode): number => {
      if (plan === 'GOLD') return 3;
      if (plan === 'SILVER') return 2;
      if (plan === 'BRONZE') return 1;
      return 0;
    };

    const queryRelevance = (a: Artisan): number => {
      if (!q) return 0;
      let score = 0;
      if (a.full_name.toLowerCase().includes(q)) score += 3;
      if (a.profession_name_ar.toLowerCase().includes(q) || a.profession_name_fr.toLowerCase().includes(q)) score += 2;
      if (a.city_name_ar.toLowerCase().includes(q) || a.city_name_fr.toLowerCase().includes(q)) score += 2;
      return score;
    };

    // Ranking: 1. Gold, 2. Silver, 3. Bronze, 4. Free/Expired
    // Within each tier: admin boost, relevance, rating, completeness
    items.sort((a, b) => {
      const tierDiff = planWeight(b.active_plan) - planWeight(a.active_plan);
      if (tierDiff !== 0) return tierDiff;
      const boostDiff = (b.admin_rank_boost || 0) - (a.admin_rank_boost || 0);
      if (boostDiff !== 0) return boostDiff;
      const relDiff = queryRelevance(b) - queryRelevance(a);
      if (relDiff !== 0) return relDiff;
      const ratingDiff = b.rating_avg - a.rating_avg;
      if (Math.abs(ratingDiff) > 0.01) return ratingDiff;
      return b.completeness_score - a.completeness_score;
    });

    res.json({ artisans: items });
  });

  app.get('/api/artisans/:id', (req, res) => {
    expireOutdatedSubscriptions();
    const id = sanitizeText(req.params.id, 64);
    const row = db
      .prepare(`${ARTISAN_BASE_SELECT} WHERE a.id = ? AND a.approval_status = 'approved'`)
      .get(id) as RawArtisanRow | undefined;

    if (!row) {
      res.status(404).json({ error: 'Artisan profile not found' });
      return;
    }

    db.prepare(`UPDATE artisans SET profile_views = profile_views + 1 WHERE id = ?`).run(id);

    const reviews = db
      .prepare(
        `SELECT id, artisan_id, author_name, rating, comment, is_visible, created_at
         FROM reviews WHERE artisan_id = ? AND is_visible = 1
         ORDER BY datetime(created_at) DESC`
      )
      .all(id);

    res.json({
      artisan: mapArtisanRow(row),
      reviews,
    });
  });

  app.post('/api/artisans/:id/contact-click', (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    db.prepare(`UPDATE artisans SET contact_clicks = contact_clicks + 1 WHERE id = ?`).run(id);
    res.json({ ok: true });
  });

  app.post('/api/artisans/:id/reviews', writeLimiter, (req, res) => {
    const artisanId = sanitizeText(req.params.id, 64);
    const authorName = sanitizeText(req.body?.author_name, 80);
    const comment = sanitizeText(req.body?.comment, 600);
    const rating = Number(req.body?.rating);

    if (!authorName || authorName.length < 2) {
      res.status(400).json({ error: 'Please enter your name.' });
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5.' });
      return;
    }
    if (!comment || comment.length < 5) {
      res.status(400).json({ error: 'Please write a short review.' });
      return;
    }

    const exists = db
      .prepare(`SELECT id FROM artisans WHERE id = ? AND approval_status = 'approved'`)
      .get(artisanId);
    if (!exists) {
      res.status(404).json({ error: 'Artisan not found' });
      return;
    }

    const reviewId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO reviews (id, artisan_id, author_name, rating, comment, is_visible)
       VALUES (?, ?, ?, ?, ?, 1)`
    ).run(reviewId, artisanId, authorName, rating, comment);

    recalculateArtisanRating(artisanId);

    const created = db.prepare(`SELECT * FROM reviews WHERE id = ?`).get(reviewId);
    const updatedArtisan = db
      .prepare(`${ARTISAN_BASE_SELECT} WHERE a.id = ?`)
      .get(artisanId) as RawArtisanRow;

    res.status(201).json({
      review: created,
      artisan: mapArtisanRow(updatedArtisan),
    });
  });

  app.post('/api/artisans/:id/reports', writeLimiter, (req, res) => {
    const artisanId = sanitizeText(req.params.id, 64);
    const reporterName = sanitizeText(req.body?.reporter_name, 80);
    const reporterContact = sanitizeText(req.body?.reporter_contact, 80);
    const reason = sanitizeText(req.body?.reason, 120);
    const details = sanitizeText(req.body?.details, 600);

    if (!reporterName || !reason) {
      res.status(400).json({ error: 'Reporter name and reason are required.' });
      return;
    }

    const exists = db.prepare(`SELECT id FROM artisans WHERE id = ?`).get(artisanId);
    if (!exists) {
      res.status(404).json({ error: 'Artisan not found' });
      return;
    }

    const reportId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO reports (id, artisan_id, reporter_name, reporter_contact, reason, details, status)
       VALUES (?, ?, ?, ?, ?, ?, 'open')`
    ).run(reportId, artisanId, reporterName, reporterContact, reason, details);

    res.status(201).json({ ok: true, id: reportId });
  });

  app.post('/api/contact', writeLimiter, (req, res) => {
    const fullName = sanitizeText(req.body?.full_name, 100);
    const emailOrPhone = sanitizeText(req.body?.email_or_phone, 100);
    const subject = sanitizeText(req.body?.subject, 120);
    const message = sanitizeText(req.body?.message, 1200);

    if (!fullName || !emailOrPhone || !message) {
      res.status(400).json({ error: 'All required contact fields must be filled.' });
      return;
    }

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO contact_messages (id, full_name, email_or_phone, subject, message)
       VALUES (?, ?, ?, ?, ?)`
    ).run(id, fullName, emailOrPhone, subject || 'General Inquiry', message);

    res.status(201).json({ ok: true, id });
  });

  // =========================================================================
  // ARTISAN AUTH & PRIVATE DASHBOARD
  // =========================================================================

  app.post('/api/auth/register', authLimiter, (req, res) => {
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const fullName = sanitizeText(req.body?.full_name, 100);
    const phone = sanitizeMoroccanPhone(req.body?.phone);
    const whatsapp = sanitizeMoroccanPhone(req.body?.whatsapp || req.body?.phone);
    const professionId = Number(req.body?.profession_id);
    const cityId = Number(req.body?.city_id);
    const neighborhood = sanitizeText(req.body?.neighborhood, 100);
    const yearsExp = Math.max(0, Math.min(60, Number(req.body?.years_experience) || 1));
    const descAr = sanitizeText(req.body?.service_description_ar, 1200);
    const descFr = sanitizeText(req.body?.service_description_fr, 1200);

    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid email is required.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (!fullName || fullName.length < 3 || !phone || !descAr) {
      res.status(400).json({ error: 'Name, phone, and service description are required.' });
      return;
    }

    const prof = db
      .prepare(`SELECT id FROM professions WHERE id = ? AND is_active = 1`)
      .get(professionId);
    const city = db
      .prepare(`SELECT id, region_id FROM cities WHERE id = ? AND is_active = 1`)
      .get(cityId) as { id: number; region_id: number } | undefined;

    if (!prof || !city) {
      res.status(400).json({ error: 'Invalid profession or city selection.' });
      return;
    }

    const existingUser = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
    if (existingUser) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const userId = crypto.randomUUID();
    const artisanId = crypto.randomUUID();
    const passwordHash = hashPassword(password);

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO users (id, username, email, password_hash, full_name, phone, role)
         VALUES (?, ?, ?, ?, ?, ?, 'artisan')`
      ).run(userId, null, email, passwordHash, fullName, phone);

      db.prepare(
        `INSERT INTO artisans (
          id, user_id, full_name, profession_id, region_id, city_id, neighborhood,
          phone, whatsapp, service_description_ar, service_description_fr,
          years_experience, photos, approval_status, is_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 'pending', 0)`
      ).run(
        artisanId,
        userId,
        fullName,
        professionId,
        city.region_id,
        city.id,
        neighborhood,
        phone,
        whatsapp || phone,
        descAr,
        descFr,
        yearsExp
      );
    });
    tx();

    const token = signSessionToken({
      sub: userId,
      role: 'artisan',
      username: null,
      email,
      full_name: fullName,
    });

    res.status(201).json({
      token,
      role: 'artisan',
      user: { id: userId, username: null, email, full_name: fullName },
    });
  });

  app.post('/api/auth/login', authLimiter, (req, res) => {
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const user = db
      .prepare(
        `SELECT id, username, email, password_hash, full_name, role, is_active
         FROM users WHERE email = ? AND role = 'artisan'`
      )
      .get(email) as
      | {
          id: string;
          username: string | null;
          email: string;
          password_hash: string;
          full_name: string;
          role: 'artisan';
          is_active: number;
        }
      | undefined;

    if (!user || !user.is_active || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken({
      sub: user.id,
      role: 'artisan',
      username: user.username,
      email: user.email,
      full_name: user.full_name,
    });

    res.json({
      token,
      role: 'artisan',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        full_name: user.full_name,
      },
    });
  });

  app.get('/api/artisan/me', requireAuth('artisan'), (req: AuthedRequest, res) => {
    expireOutdatedSubscriptions();
    const userId = req.auth!.sub;
    const row = db
      .prepare(`${ARTISAN_BASE_SELECT} WHERE a.user_id = ?`)
      .get(userId) as RawArtisanRow | undefined;

    if (!row) {
      res.status(404).json({ error: 'Artisan profile not found.' });
      return;
    }

    const payments = db
      .prepare(
        `SELECT pay.*, pl.code AS plan_code, pl.name_ar AS plan_name_ar, pl.name_fr AS plan_name_fr
         FROM payments pay
         JOIN plans pl ON pl.id = pay.plan_id
         WHERE pay.artisan_id = ?
         ORDER BY datetime(pay.created_at) DESC`
      )
      .all(row.id);

    const reviews = db
      .prepare(
        `SELECT * FROM reviews WHERE artisan_id = ? AND is_visible = 1 ORDER BY datetime(created_at) DESC`
      )
      .all(row.id);

    res.json({
      artisan: mapArtisanRow(row),
      payments,
      reviews,
    });
  });

  app.put('/api/artisan/me', requireAuth('artisan'), (req: AuthedRequest, res) => {
    const userId = req.auth!.sub;
    const existing = db
      .prepare(`SELECT id FROM artisans WHERE user_id = ?`)
      .get(userId) as { id: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Artisan profile not found.' });
      return;
    }

    const fullName = sanitizeText(req.body?.full_name, 100);
    const professionId = Number(req.body?.profession_id);
    const cityId = Number(req.body?.city_id);
    const neighborhood = sanitizeText(req.body?.neighborhood, 100);
    const phone = sanitizeMoroccanPhone(req.body?.phone);
    const whatsapp = sanitizeMoroccanPhone(req.body?.whatsapp);
    const yearsExp = Math.max(0, Math.min(60, Number(req.body?.years_experience) || 1));
    const descAr = sanitizeText(req.body?.service_description_ar, 1200);
    const descFr = sanitizeText(req.body?.service_description_fr, 1200);

    const city = db
      .prepare(`SELECT id, region_id FROM cities WHERE id = ? AND is_active = 1`)
      .get(cityId) as { id: number; region_id: number } | undefined;
    const prof = db
      .prepare(`SELECT id FROM professions WHERE id = ? AND is_active = 1`)
      .get(professionId);

    if (!fullName || !phone || !descAr || !city || !prof) {
      res.status(400).json({ error: 'Please complete all required profile fields.' });
      return;
    }

    db.prepare(
      `UPDATE artisans
       SET full_name = ?, profession_id = ?, region_id = ?, city_id = ?,
           neighborhood = ?, phone = ?, whatsapp = ?,
           service_description_ar = ?, service_description_fr = ?,
           years_experience = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`
    ).run(
      fullName,
      professionId,
      city.region_id,
      city.id,
      neighborhood,
      phone,
      whatsapp || phone,
      descAr,
      descFr,
      yearsExp,
      existing.id,
      userId
    );

    const updated = db
      .prepare(`${ARTISAN_BASE_SELECT} WHERE a.id = ?`)
      .get(existing.id) as RawArtisanRow;
    res.json({ artisan: mapArtisanRow(updated) });
  });

  app.post(
    '/api/artisan/photos',
    requireAuth('artisan'),
    writeLimiter,
    (req: AuthedRequest, res) => {
      const userId = req.auth!.sub;
      const artisan = db
        .prepare(`SELECT id, photos FROM artisans WHERE user_id = ?`)
        .get(userId) as { id: string; photos: string } | undefined;

      if (!artisan) {
        res.status(404).json({ error: 'Artisan profile not found.' });
        return;
      }

      const currentPhotos = JSON.parse(artisan.photos || '[]') as string[];
      if (currentPhotos.length >= 6) {
        res.status(400).json({ error: 'Maximum 6 portfolio photos allowed.' });
        return;
      }

      const dataUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl : '';
      const saved = saveValidatedBase64Image(dataUrl, 'artisans');
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }

      const nextPhotos = [...currentPhotos, saved.url];
      db.prepare(
        `UPDATE artisans SET photos = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(JSON.stringify(nextPhotos), artisan.id);

      res.status(201).json({ url: saved.url, photos: nextPhotos });
    }
  );

  app.delete('/api/artisan/photos', requireAuth('artisan'), (req: AuthedRequest, res) => {
    const userId = req.auth!.sub;
    const urlToRemove = sanitizeText(req.body?.url, 250);
    const artisan = db
      .prepare(`SELECT id, photos FROM artisans WHERE user_id = ?`)
      .get(userId) as { id: string; photos: string } | undefined;

    if (!artisan) {
      res.status(404).json({ error: 'Artisan profile not found.' });
      return;
    }

    const currentPhotos = JSON.parse(artisan.photos || '[]') as string[];
    const nextPhotos = currentPhotos.filter((p) => p !== urlToRemove);
    db.prepare(
      `UPDATE artisans SET photos = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(JSON.stringify(nextPhotos), artisan.id);

    res.json({ photos: nextPhotos });
  });

  app.post(
    '/api/artisan/payments',
    requireAuth('artisan'),
    writeLimiter,
    (req: AuthedRequest, res) => {
      const userId = req.auth!.sub;
      const artisan = db
        .prepare(`SELECT id FROM artisans WHERE user_id = ?`)
        .get(userId) as { id: string } | undefined;
      if (!artisan) {
        res.status(404).json({ error: 'Artisan profile not found.' });
        return;
      }

      const planCode = sanitizeText(req.body?.plan_code, 20).toUpperCase();
      const paymentMethod = sanitizeText(req.body?.payment_method, 40) || 'bank_transfer';
      const referenceCode = sanitizeText(req.body?.reference_code, 80);
      const proofDataUrl =
        typeof req.body?.proof_image_data === 'string' ? req.body.proof_image_data : '';

      const plan = db
        .prepare(`SELECT * FROM plans WHERE code = ? AND is_active = 1`)
        .get(planCode) as
        | { id: number; code: string; price_mad: number; duration_months: number }
        | undefined;

      if (!plan) {
        res.status(400).json({ error: 'Selected plan does not exist.' });
        return;
      }
      if (!referenceCode || referenceCode.length < 3) {
        res.status(400).json({ error: 'Payment transfer reference code is required.' });
        return;
      }

      const savedProof = saveValidatedBase64Image(proofDataUrl, 'proofs');
      if ('error' in savedProof) {
        res.status(400).json({ error: savedProof.error });
        return;
      }

      const paymentId = crypto.randomUUID();
      const subId = crypto.randomUUID();

      // Never activate subscription here! It remains strictly 'pending' until Admin reviews and approves.
      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO subscriptions (id, artisan_id, plan_id, status)
           VALUES (?, ?, ?, 'pending')`
        ).run(subId, artisan.id, plan.id);

        db.prepare(
          `INSERT INTO payments (
            id, artisan_id, subscription_id, plan_id, amount_mad,
            payment_method, reference_code, proof_image_url, payment_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
        ).run(
          paymentId,
          artisan.id,
          subId,
          plan.id,
          plan.price_mad,
          paymentMethod,
          referenceCode,
          savedProof.url
        );
      });
      tx();

      const created = db
        .prepare(
          `SELECT pay.*, pl.code AS plan_code, pl.name_ar AS plan_name_ar, pl.name_fr AS plan_name_fr
           FROM payments pay JOIN plans pl ON pl.id = pay.plan_id WHERE pay.id = ?`
        )
        .get(paymentId);

      res.status(201).json({ payment: created });
    }
  );

  // =========================================================================
  // SINGLE OWNER ADMIN AUTHENTICATION & PROTECTED ROUTES
  // =========================================================================

  app.get('/api/admin/status', (_req, res) => {
    const ownerUsername = getOwnerUsername();
    const envPass = getEnvAdminPasscode();
    const claimed = db
      .prepare(`SELECT username FROM admin_credentials WHERE id = 1`)
      .get() as { username: string } | undefined;

    res.json({
      ownerUsername,
      envConfigured: Boolean(envPass),
      needsBootstrap: !envPass && !claimed,
    });
  });

  app.post('/api/admin/bootstrap', authLimiter, (req, res) => {
    const envPass = getEnvAdminPasscode();
    if (envPass) {
      res.status(403).json({
        error: 'Admin credentials are managed via server environment configuration.',
      });
      return;
    }

    const existing = db
      .prepare(`SELECT id FROM admin_credentials WHERE id = 1`)
      .get();
    if (existing) {
      res.status(403).json({ error: 'Owner admin account has already been claimed.' });
      return;
    }

    const ownerUsername = getOwnerUsername();
    const usernameInput = sanitizeText(req.body?.username, 60);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!constantTimeStringEqual(usernameInput, ownerUsername)) {
      res.status(400).json({ error: 'Username must match the single owner account.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Owner password must be at least 6 characters.' });
      return;
    }

    const passwordHash = hashPassword(password);
    db.prepare(
      `INSERT INTO admin_credentials (id, username, password_hash) VALUES (1, ?, ?)`
    ).run(ownerUsername, passwordHash);

    const token = signSessionToken({
      sub: 'owner-admin',
      role: 'admin',
      username: ownerUsername,
      email: `${ownerUsername}@m3allem-maroc.ma`,
      full_name: 'Owner Admin',
    });

    res.status(201).json({
      token,
      role: 'admin',
      user: {
        id: 'owner-admin',
        username: ownerUsername,
        email: `${ownerUsername}@m3allem-maroc.ma`,
        full_name: 'Owner Admin',
      },
    });
  });

  app.post('/api/admin/login', authLimiter, (req, res) => {
    const ownerUsername = getOwnerUsername();
    const usernameInput = sanitizeText(req.body?.username, 60);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!constantTimeStringEqual(usernameInput, ownerUsername)) {
      res.status(401).json({ error: 'Invalid owner credentials.' });
      return;
    }

    const envPass = getEnvAdminPasscode();
    let valid = false;

    if (envPass) {
      valid = constantTimeStringEqual(password, envPass);
    } else {
      const claimed = db
        .prepare(`SELECT password_hash FROM admin_credentials WHERE id = 1`)
        .get() as { password_hash: string } | undefined;
      if (claimed) {
        valid = verifyPassword(password, claimed.password_hash);
      }
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid owner credentials.' });
      return;
    }

    const token = signSessionToken({
      sub: 'owner-admin',
      role: 'admin',
      username: ownerUsername,
      email: `${ownerUsername}@m3allem-maroc.ma`,
      full_name: 'Owner Admin',
    });

    res.json({
      token,
      role: 'admin',
      user: {
        id: 'owner-admin',
        username: ownerUsername,
        email: `${ownerUsername}@m3allem-maroc.ma`,
        full_name: 'Owner Admin',
      },
    });
  });

  app.get('/api/admin/overview', requireAuth('admin'), (_req, res) => {
    expireOutdatedSubscriptions();
    const totalArtisans = (
      db.prepare(`SELECT COUNT(*) AS c FROM artisans`).get() as { c: number }
    ).c;
    const realArtisans = (
      db.prepare(`SELECT COUNT(*) AS c FROM artisans WHERE is_demo = 0`).get() as {
        c: number;
      }
    ).c;
    const demoArtisans = totalArtisans - realArtisans;
    const pendingArtisans = (
      db
        .prepare(`SELECT COUNT(*) AS c FROM artisans WHERE approval_status = 'pending'`)
        .get() as { c: number }
    ).c;
    const activeSubscriptions = (
      db
        .prepare(`SELECT COUNT(*) AS c FROM subscriptions WHERE status = 'active'`)
        .get() as { c: number }
    ).c;
    const pendingPayments = (
      db
        .prepare(`SELECT COUNT(*) AS c FROM payments WHERE payment_status = 'pending'`)
        .get() as { c: number }
    ).c;
    const totalRevenueMad = (
      db
        .prepare(
          `SELECT COALESCE(SUM(amount_mad), 0) AS total FROM payments WHERE payment_status = 'approved'`
        )
        .get() as { total: number }
    ).total;
    const openReports = (
      db.prepare(`SELECT COUNT(*) AS c FROM reports WHERE status = 'open'`).get() as {
        c: number;
      }
    ).c;
    const contactMessages = db
      .prepare(`SELECT * FROM contact_messages ORDER BY datetime(created_at) DESC LIMIT 20`)
      .all();

    res.json({
      stats: {
        totalArtisans,
        realArtisans,
        demoArtisans,
        pendingArtisans,
        activeSubscriptions,
        pendingPayments,
        totalRevenueMad,
        openReports,
      },
      contactMessages,
    });
  });

  app.get('/api/admin/artisans', requireAuth('admin'), (_req, res) => {
    expireOutdatedSubscriptions();
    const rows = db
      .prepare(`${ARTISAN_BASE_SELECT} ORDER BY datetime(a.created_at) DESC`)
      .all() as RawArtisanRow[];
    res.json({ artisans: rows.map(mapArtisanRow) });
  });

  app.post('/api/admin/artisans', requireAuth('admin'), (req, res) => {
    const fullName = sanitizeText(req.body?.full_name, 100);
    const professionId = Number(req.body?.profession_id);
    const cityId = Number(req.body?.city_id);
    const neighborhood = sanitizeText(req.body?.neighborhood, 100);
    const phone = sanitizeMoroccanPhone(req.body?.phone);
    const whatsapp = sanitizeMoroccanPhone(req.body?.whatsapp || req.body?.phone);
    const yearsExp = Math.max(0, Math.min(60, Number(req.body?.years_experience) || 1));
    const descAr = sanitizeText(req.body?.service_description_ar, 1200);
    const descFr = sanitizeText(req.body?.service_description_fr, 1200);
    const approvalStatus =
      req.body?.approval_status === 'pending' ? 'pending' : 'approved';
    const isDemo = Boolean(req.body?.is_demo) ? 1 : 0;
    const planCode = sanitizeText(req.body?.plan_code, 20).toUpperCase();

    const city = db
      .prepare(`SELECT id, region_id FROM cities WHERE id = ?`)
      .get(cityId) as { id: number; region_id: number } | undefined;
    const prof = db
      .prepare(`SELECT id FROM professions WHERE id = ?`)
      .get(professionId);

    if (!fullName || !phone || !descAr || !city || !prof) {
      res.status(400).json({ error: 'All required artisan fields must be valid.' });
      return;
    }

    const artisanId = crypto.randomUUID();
    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO artisans (
          id, user_id, full_name, profession_id, region_id, city_id, neighborhood,
          phone, whatsapp, service_description_ar, service_description_fr,
          years_experience, photos, approval_status, is_demo
        ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?)`
      ).run(
        artisanId,
        fullName,
        professionId,
        city.region_id,
        city.id,
        neighborhood,
        phone,
        whatsapp || phone,
        descAr,
        descFr,
        yearsExp,
        approvalStatus,
        isDemo
      );

      if (planCode === 'BRONZE' || planCode === 'SILVER' || planCode === 'GOLD') {
        const plan = db
          .prepare(`SELECT id, duration_months FROM plans WHERE code = ?`)
          .get(planCode) as { id: number; duration_months: number } | undefined;
        if (plan) {
          db.prepare(
            `INSERT INTO subscriptions (id, artisan_id, plan_id, status, starts_at, expires_at)
             VALUES (?, ?, ?, 'active', datetime('now'), datetime('now', '+' || ? || ' months'))`
          ).run(crypto.randomUUID(), artisanId, plan.id, plan.duration_months);
        }
      }
    });
    tx();

    const created = db
      .prepare(`${ARTISAN_BASE_SELECT} WHERE a.id = ?`)
      .get(artisanId) as RawArtisanRow;
    res.status(201).json({ artisan: mapArtisanRow(created) });
  });

  app.put('/api/admin/artisans/:id', requireAuth('admin'), (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const existing = db.prepare(`SELECT id FROM artisans WHERE id = ?`).get(id);
    if (!existing) {
      res.status(404).json({ error: 'Artisan not found.' });
      return;
    }

    const fullName = sanitizeText(req.body?.full_name, 100);
    const professionId = Number(req.body?.profession_id);
    const cityId = Number(req.body?.city_id);
    const neighborhood = sanitizeText(req.body?.neighborhood, 100);
    const phone = sanitizeMoroccanPhone(req.body?.phone);
    const whatsapp = sanitizeMoroccanPhone(req.body?.whatsapp);
    const descAr = sanitizeText(req.body?.service_description_ar, 1200);
    const descFr = sanitizeText(req.body?.service_description_fr, 1200);
    const approvalStatus = ['pending', 'approved', 'rejected'].includes(
      req.body?.approval_status
    )
      ? req.body.approval_status
      : 'approved';
    const rejectionReason = sanitizeText(req.body?.rejection_reason, 300);
    const adminRankBoost = Math.max(
      -100,
      Math.min(100, Number(req.body?.admin_rank_boost) || 0)
    );
    const isDemo = Boolean(req.body?.is_demo) ? 1 : 0;

    const city = db
      .prepare(`SELECT id, region_id FROM cities WHERE id = ?`)
      .get(cityId) as { id: number; region_id: number } | undefined;
    if (!city) {
      res.status(400).json({ error: 'Invalid city.' });
      return;
    }

    db.prepare(
      `UPDATE artisans
       SET full_name = ?, profession_id = ?, region_id = ?, city_id = ?,
           neighborhood = ?, phone = ?, whatsapp = ?,
           service_description_ar = ?, service_description_fr = ?,
           approval_status = ?, rejection_reason = ?, admin_rank_boost = ?,
           is_demo = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      fullName,
      professionId,
      city.region_id,
      city.id,
      neighborhood,
      phone,
      whatsapp || phone,
      descAr,
      descFr,
      approvalStatus,
      rejectionReason,
      adminRankBoost,
      isDemo,
      id
    );

    const updated = db
      .prepare(`${ARTISAN_BASE_SELECT} WHERE a.id = ?`)
      .get(id) as RawArtisanRow;
    res.json({ artisan: mapArtisanRow(updated) });
  });

  app.delete('/api/admin/artisans/:id', requireAuth('admin'), (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    db.prepare(`DELETE FROM artisans WHERE id = ?`).run(id);
    res.json({ ok: true });
  });

  app.get('/api/admin/payments', requireAuth('admin'), (_req, res) => {
    const payments = db
      .prepare(
        `SELECT pay.*, a.full_name AS artisan_name, a.phone AS artisan_phone,
                pl.code AS plan_code, pl.name_ar AS plan_name_ar, pl.name_fr AS plan_name_fr
         FROM payments pay
         JOIN artisans a ON a.id = pay.artisan_id
         JOIN plans pl ON pl.id = pay.plan_id
         ORDER BY CASE pay.payment_status WHEN 'pending' THEN 1 ELSE 2 END, datetime(pay.created_at) DESC`
      )
      .all();
    res.json({ payments });
  });

  app.post('/api/admin/payments/:id/approve', requireAuth('admin'), (req, res) => {
    const paymentId = sanitizeText(req.params.id, 64);
    const adminNote = sanitizeText(req.body?.admin_note, 300);

    const payment = db
      .prepare(
        `SELECT pay.*, pl.duration_months
         FROM payments pay
         JOIN plans pl ON pl.id = pay.plan_id
         WHERE pay.id = ?`
      )
      .get(paymentId) as
      | {
          id: string;
          artisan_id: string;
          subscription_id: string | null;
          plan_id: number;
          duration_months: number;
          payment_status: string;
        }
      | undefined;

    if (!payment) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }

    const tx = db.transaction(() => {
      // Expire previous active subscriptions for this artisan before activating new one
      db.prepare(
        `UPDATE subscriptions SET status = 'expired', updated_at = datetime('now')
         WHERE artisan_id = ? AND status = 'active'`
      ).run(payment.artisan_id);

      if (payment.subscription_id) {
        db.prepare(
          `UPDATE subscriptions
           SET status = 'active',
               starts_at = datetime('now'),
               expires_at = datetime('now', '+' || ? || ' months'),
               updated_at = datetime('now')
           WHERE id = ?`
        ).run(payment.duration_months, payment.subscription_id);
      } else {
        db.prepare(
          `INSERT INTO subscriptions (id, artisan_id, plan_id, status, starts_at, expires_at)
           VALUES (?, ?, ?, 'active', datetime('now'), datetime('now', '+' || ? || ' months'))`
        ).run(
          crypto.randomUUID(),
          payment.artisan_id,
          payment.plan_id,
          payment.duration_months
        );
      }

      db.prepare(
        `UPDATE payments
         SET payment_status = 'approved', admin_note = ?, reviewed_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      ).run(adminNote, paymentId);

      // Also approve artisan profile if it was pending
      db.prepare(
        `UPDATE artisans
         SET approval_status = CASE WHEN approval_status = 'pending' THEN 'approved' ELSE approval_status END,
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(payment.artisan_id);
    });
    tx();

    res.json({ ok: true });
  });

  app.post('/api/admin/payments/:id/reject', requireAuth('admin'), (req, res) => {
    const paymentId = sanitizeText(req.params.id, 64);
    const adminNote = sanitizeText(req.body?.admin_note, 300) || 'Payment proof could not be verified.';

    const payment = db
      .prepare(`SELECT id, subscription_id FROM payments WHERE id = ?`)
      .get(paymentId) as { id: string; subscription_id: string | null } | undefined;

    if (!payment) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }

    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE payments
         SET payment_status = 'rejected', admin_note = ?, reviewed_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      ).run(adminNote, paymentId);

      if (payment.subscription_id) {
        db.prepare(
          `UPDATE subscriptions SET status = 'suspended', updated_at = datetime('now')
           WHERE id = ? AND status = 'pending'`
        ).run(payment.subscription_id);
      }
    });
    tx();

    res.json({ ok: true });
  });

  app.post('/api/admin/subscriptions/:artisanId', requireAuth('admin'), (req, res) => {
    const artisanId = sanitizeText(req.params.artisanId, 64);
    const planCode = sanitizeText(req.body?.plan_code, 20).toUpperCase();
    const action = sanitizeText(req.body?.action, 20); // 'activate' | 'suspend'

    if (action === 'suspend') {
      db.prepare(
        `UPDATE subscriptions SET status = 'suspended', updated_at = datetime('now')
         WHERE artisan_id = ? AND status IN ('active', 'pending')`
      ).run(artisanId);
      res.json({ ok: true });
      return;
    }

    const plan = db
      .prepare(`SELECT id, duration_months FROM plans WHERE code = ?`)
      .get(planCode) as { id: number; duration_months: number } | undefined;
    if (!plan) {
      res.status(400).json({ error: 'Invalid plan code.' });
      return;
    }

    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE subscriptions SET status = 'expired', updated_at = datetime('now')
         WHERE artisan_id = ? AND status = 'active'`
      ).run(artisanId);
      db.prepare(
        `INSERT INTO subscriptions (id, artisan_id, plan_id, status, starts_at, expires_at)
         VALUES (?, ?, ?, 'active', datetime('now'), datetime('now', '+' || ? || ' months'))`
      ).run(crypto.randomUUID(), artisanId, plan.id, plan.duration_months);
    });
    tx();

    res.json({ ok: true });
  });

  // Professions CRUD
  app.get('/api/admin/professions', requireAuth('admin'), (_req, res) => {
    const rows = db
      .prepare(
        `SELECT p.*, (SELECT COUNT(*) FROM artisans a WHERE a.profession_id = p.id) AS artisan_count
         FROM professions p ORDER BY p.display_order ASC, p.id ASC`
      )
      .all();
    res.json({ professions: rows });
  });

  app.post('/api/admin/professions', requireAuth('admin'), (req, res) => {
    const nameAr = sanitizeText(req.body?.name_ar, 80);
    const nameFr = sanitizeText(req.body?.name_fr, 80);
    const descAr = sanitizeText(req.body?.description_ar, 300);
    const descFr = sanitizeText(req.body?.description_fr, 300);
    const iconKey = sanitizeText(req.body?.icon_key, 30) || 'wrench';
    const slug =
      sanitizeText(req.body?.slug, 60)
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-') || `prof-${Date.now()}`;

    if (!nameAr || !nameFr) {
      res.status(400).json({ error: 'Arabic and French profession names are required.' });
      return;
    }

    const info = db
      .prepare(
        `INSERT INTO professions (slug, name_ar, name_fr, description_ar, description_fr, icon_key, display_order)
         VALUES (?, ?, ?, ?, ?, ?, 50)`
      )
      .run(slug, nameAr, nameFr, descAr, descFr, iconKey);

    const created = db
      .prepare(`SELECT * FROM professions WHERE id = ?`)
      .get(info.lastInsertRowid);
    res.status(201).json({ profession: created });
  });

  app.put('/api/admin/professions/:id', requireAuth('admin'), (req, res) => {
    const id = Number(req.params.id);
    const nameAr = sanitizeText(req.body?.name_ar, 80);
    const nameFr = sanitizeText(req.body?.name_fr, 80);
    const descAr = sanitizeText(req.body?.description_ar, 300);
    const descFr = sanitizeText(req.body?.description_fr, 300);
    const isActive = req.body?.is_active === false ? 0 : 1;

    db.prepare(
      `UPDATE professions
       SET name_ar = ?, name_fr = ?, description_ar = ?, description_fr = ?, is_active = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(nameAr, nameFr, descAr, descFr, isActive, id);

    const updated = db.prepare(`SELECT * FROM professions WHERE id = ?`).get(id);
    res.json({ profession: updated });
  });

  app.delete('/api/admin/professions/:id', requireAuth('admin'), (req, res) => {
    const id = Number(req.params.id);
    const inUse = (
      db.prepare(`SELECT COUNT(*) AS c FROM artisans WHERE profession_id = ?`).get(id) as {
        c: number;
      }
    ).c;
    if (inUse > 0) {
      res.status(400).json({
        error: 'Cannot delete a profession assigned to existing artisans. Disable it instead.',
      });
      return;
    }
    db.prepare(`DELETE FROM professions WHERE id = ?`).run(id);
    res.json({ ok: true });
  });

  // Cities CRUD
  app.get('/api/admin/cities', requireAuth('admin'), (_req, res) => {
    const rows = db
      .prepare(
        `SELECT c.*, r.name_ar AS region_name_ar, r.name_fr AS region_name_fr
         FROM cities c JOIN regions r ON r.id = c.region_id
         ORDER BY r.display_order ASC, c.name_ar ASC`
      )
      .all();
    res.json({ cities: rows });
  });

  app.post('/api/admin/cities', requireAuth('admin'), (req, res) => {
    const regionId = Number(req.body?.region_id);
    const nameAr = sanitizeText(req.body?.name_ar, 80);
    const nameFr = sanitizeText(req.body?.name_fr, 80);
    const isFeatured = Boolean(req.body?.is_featured) ? 1 : 0;
    const slug =
      sanitizeText(req.body?.slug || nameFr, 60)
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-') || `city-${Date.now()}`;

    if (!regionId || !nameAr || !nameFr) {
      res.status(400).json({ error: 'Region, Arabic name, and French name are required.' });
      return;
    }

    const info = db
      .prepare(
        `INSERT INTO cities (region_id, slug, name_ar, name_fr, is_featured, is_active)
         VALUES (?, ?, ?, ?, ?, 1)`
      )
      .run(regionId, `${slug}-${Date.now().toString(36).slice(-3)}`, nameAr, nameFr, isFeatured);

    const created = db.prepare(`SELECT * FROM cities WHERE id = ?`).get(info.lastInsertRowid);
    res.status(201).json({ city: created });
  });

  app.put('/api/admin/cities/:id', requireAuth('admin'), (req, res) => {
    const id = Number(req.params.id);
    const regionId = Number(req.body?.region_id);
    const nameAr = sanitizeText(req.body?.name_ar, 80);
    const nameFr = sanitizeText(req.body?.name_fr, 80);
    const isFeatured = Boolean(req.body?.is_featured) ? 1 : 0;
    const isActive = req.body?.is_active === false ? 0 : 1;

    db.prepare(
      `UPDATE cities SET region_id = ?, name_ar = ?, name_fr = ?, is_featured = ?, is_active = ? WHERE id = ?`
    ).run(regionId, nameAr, nameFr, isFeatured, isActive, id);

    const updated = db.prepare(`SELECT * FROM cities WHERE id = ?`).get(id);
    res.json({ city: updated });
  });

  app.delete('/api/admin/cities/:id', requireAuth('admin'), (req, res) => {
    const id = Number(req.params.id);
    const inUse = (
      db.prepare(`SELECT COUNT(*) AS c FROM artisans WHERE city_id = ?`).get(id) as {
        c: number;
      }
    ).c;
    if (inUse > 0) {
      res.status(400).json({
        error: 'Cannot delete a city assigned to existing artisans. Disable it instead.',
      });
      return;
    }
    db.prepare(`DELETE FROM cities WHERE id = ?`).run(id);
    res.json({ ok: true });
  });

  // Reviews & Reports Moderation
  app.get('/api/admin/reviews', requireAuth('admin'), (_req, res) => {
    const reviews = db
      .prepare(
        `SELECT rev.*, a.full_name AS artisan_name
         FROM reviews rev JOIN artisans a ON a.id = rev.artisan_id
         ORDER BY datetime(rev.created_at) DESC`
      )
      .all();
    res.json({ reviews });
  });

  app.patch('/api/admin/reviews/:id', requireAuth('admin'), (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const isVisible = req.body?.is_visible ? 1 : 0;
    const rev = db.prepare(`SELECT artisan_id FROM reviews WHERE id = ?`).get(id) as
      | { artisan_id: string }
      | undefined;
    if (!rev) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    db.prepare(`UPDATE reviews SET is_visible = ? WHERE id = ?`).run(isVisible, id);
    recalculateArtisanRating(rev.artisan_id);
    res.json({ ok: true });
  });

  app.delete('/api/admin/reviews/:id', requireAuth('admin'), (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const rev = db.prepare(`SELECT artisan_id FROM reviews WHERE id = ?`).get(id) as
      | { artisan_id: string }
      | undefined;
    if (!rev) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    db.prepare(`DELETE FROM reviews WHERE id = ?`).run(id);
    recalculateArtisanRating(rev.artisan_id);
    res.json({ ok: true });
  });

  app.get('/api/admin/reports', requireAuth('admin'), (_req, res) => {
    const reports = db
      .prepare(
        `SELECT rep.*, a.full_name AS artisan_name
         FROM reports rep JOIN artisans a ON a.id = rep.artisan_id
         ORDER BY CASE rep.status WHEN 'open' THEN 1 ELSE 2 END, datetime(rep.created_at) DESC`
      )
      .all();
    res.json({ reports });
  });

  app.patch('/api/admin/reports/:id', requireAuth('admin'), (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const status = ['open', 'resolved', 'dismissed'].includes(req.body?.status)
      ? req.body.status
      : 'resolved';
    const adminNote = sanitizeText(req.body?.admin_note, 300);

    db.prepare(
      `UPDATE reports SET status = ?, admin_note = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(status, adminNote, id);
    res.json({ ok: true });
  });

  // Homepage Settings & Banner Uploads
  app.post('/api/admin/banner-upload', requireAuth('admin'), (req, res) => {
    const dataUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl : '';
    const saved = saveValidatedBase64Image(dataUrl, 'banners');
    if ('error' in saved) {
      res.status(400).json({ error: saved.error });
      return;
    }
    res.status(201).json({ url: saved.url });
  });

  app.put('/api/admin/settings', requireAuth('admin'), (req, res) => {
    const current = getHomepageSettings();
    const next: HomepageSettings = {
      hero_title_ar: sanitizeText(req.body?.hero_title_ar, 180) || current.hero_title_ar,
      hero_title_fr: sanitizeText(req.body?.hero_title_fr, 180) || current.hero_title_fr,
      hero_subtitle_ar: sanitizeText(req.body?.hero_subtitle_ar, 400) || current.hero_subtitle_ar,
      hero_subtitle_fr: sanitizeText(req.body?.hero_subtitle_fr, 400) || current.hero_subtitle_fr,
      announcement_ar: sanitizeText(req.body?.announcement_ar, 300) || current.announcement_ar,
      announcement_fr: sanitizeText(req.body?.announcement_fr, 300) || current.announcement_fr,
      hero_image_url: isValidImageSrc(req.body?.hero_image_url)
        ? req.body.hero_image_url
        : current.hero_image_url,
      promo_banner_url: isValidImageSrc(req.body?.promo_banner_url)
        ? req.body.promo_banner_url
        : current.promo_banner_url,
      bank_name: sanitizeText(req.body?.bank_name, 100) || current.bank_name,
      bank_rib: sanitizeText(req.body?.bank_rib, 60) || current.bank_rib,
      bank_holder: sanitizeText(req.body?.bank_holder, 100) || current.bank_holder,
      support_phone: sanitizeText(req.body?.support_phone, 30) || current.support_phone,
      support_whatsapp: sanitizeText(req.body?.support_whatsapp, 30) || current.support_whatsapp,
      support_email: sanitizeText(req.body?.support_email, 100) || current.support_email,
    };

    db.prepare(
      `INSERT INTO admin_settings (setting_key, setting_value, updated_at)
       VALUES ('homepage', ?, datetime('now'))
       ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = datetime('now')`
    ).run(JSON.stringify(next));

    res.json({ settings: next });
  });

  app.get('/api/admin/export/:type', requireAuth('admin'), (req, res) => {
    const type = req.params.type;
    if (type === 'payments') {
      const rows = db
        .prepare(
          `SELECT pay.id, a.full_name AS artisan_name, pl.code AS plan_code, pay.amount_mad,
                  pay.payment_method, pay.reference_code, pay.payment_status, pay.created_at
           FROM payments pay
           JOIN artisans a ON a.id = pay.artisan_id
           JOIN plans pl ON pl.id = pay.plan_id
           ORDER BY datetime(pay.created_at) DESC`
        )
        .all() as Array<Record<string, unknown>>;

      const headers = ['ID', 'Artisan', 'Plan', 'Amount_MAD', 'Method', 'Reference', 'Status', 'Created_At'];
      const lines = [
        headers.join(','),
        ...rows.map((r) =>
          [
            safeCsvCell(r.id),
            safeCsvCell(r.artisan_name),
            safeCsvCell(r.plan_code),
            safeCsvCell(r.amount_mad),
            safeCsvCell(r.payment_method),
            safeCsvCell(r.reference_code),
            safeCsvCell(r.payment_status),
            safeCsvCell(r.created_at),
          ].join(',')
        ),
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="m3allem-payments-report.csv"');
      res.send('\uFEFF' + lines.join('\n'));
      return;
    }

    const rows = db
      .prepare(`${ARTISAN_BASE_SELECT} ORDER BY datetime(a.created_at) DESC`)
      .all() as RawArtisanRow[];
    const mapped = rows.map(mapArtisanRow);
    const headers = [
      'ID',
      'Full_Name',
      'Profession',
      'Region',
      'City',
      'Phone',
      'Approval_Status',
      'Active_Plan',
      'Rating_Avg',
      'Reviews_Count',
      'Is_Demo',
    ];
    const lines = [
      headers.join(','),
      ...mapped.map((a) =>
        [
          safeCsvCell(a.id),
          safeCsvCell(a.full_name),
          safeCsvCell(a.profession_name_fr),
          safeCsvCell(a.region_name_fr),
          safeCsvCell(a.city_name_fr),
          safeCsvCell(a.phone),
          safeCsvCell(a.approval_status),
          safeCsvCell(a.active_plan),
          safeCsvCell(a.rating_avg),
          safeCsvCell(a.reviews_count),
          safeCsvCell(a.is_demo ? 'DEMO' : 'REAL'),
        ].join(',')
      ),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="m3allem-artisans-report.csv"');
    res.send('\uFEFF' + lines.join('\n'));
  });

  // =========================================================================
  // VITE / PRODUCTION STATIC HANDLER
  // =========================================================================

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(3000, '0.0.0.0', () => {
    console.log('M3ALLEM MAROC server running on http://0.0.0.0:3000');
  });
}

startServer().catch((err) => {
  console.error('Failed to start M3ALLEM MAROC server:', err);
  process.exit(1);
});
