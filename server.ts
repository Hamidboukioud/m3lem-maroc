import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  store,
  saveStore,
  initDatabase,
  expireOutdatedSubscriptions,
  recalculateArtisanRating,
  getMappedArtisans,
  getMappedArtisanById,
  getFeaturedReviews,
  nowIso,
  addMonthsIso,
  DEFAULT_HOMEPAGE_SETTINGS,
  type StoredArtisan,
  type StoredPayment,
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

function getHomepageSettings(): HomepageSettings {
  return { ...DEFAULT_HOMEPAGE_SETTINGS, ...(store.settings || {}) };
}

function enrichPayment(pay: StoredPayment) {
  const plan = store.plans.find((p) => p.id === pay.plan_id);
  const artisan = store.artisans.find((a) => a.id === pay.artisan_id);
  return {
    ...pay,
    artisan_name: artisan?.full_name || '',
    artisan_phone: artisan?.phone || '',
    plan_code: plan?.code || 'BRONZE',
    plan_name_ar: plan?.name_ar || '',
    plan_name_fr: plan?.name_fr || '',
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '6mb' }));

  fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
  app.use(
    '/uploads',
    (_req, res, next) => {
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

    const activeRegions = store.regions
      .filter((r) => r.is_active)
      .slice()
      .sort((a, b) => a.display_order - b.display_order);

    const activeRegionMap = new Map(activeRegions.map((r) => [r.id, r]));

    const approvedByCity = new Map<number, number>();
    const approvedByProf = new Map<number, number>();
    let totalArtisans = 0;

    for (const a of store.artisans) {
      if (a.approval_status === 'approved') {
        totalArtisans += 1;
        approvedByCity.set(a.city_id, (approvedByCity.get(a.city_id) || 0) + 1);
        approvedByProf.set(a.profession_id, (approvedByProf.get(a.profession_id) || 0) + 1);
      }
    }

    const cities = store.cities
      .filter((c) => c.is_active && activeRegionMap.has(c.region_id))
      .map((c) => {
        const reg = activeRegionMap.get(c.region_id);
        return {
          ...c,
          region_name_ar: reg?.name_ar || '',
          region_name_fr: reg?.name_fr || '',
          artisan_count: approvedByCity.get(c.id) || 0,
        };
      })
      .sort((a, b) => {
        if (a.is_featured !== b.is_featured) return a.is_featured ? -1 : 1;
        return a.name_ar.localeCompare(b.name_ar, 'ar');
      });

    const professions = store.professions
      .filter((p) => p.is_active)
      .map((p) => ({
        ...p,
        artisan_count: approvedByProf.get(p.id) || 0,
      }))
      .sort((a, b) => a.display_order - b.display_order || a.id - b.id);

    const plans = store.plans
      .filter((p) => p.is_active)
      .slice()
      .sort((a, b) => a.priority_weight - b.priority_weight);

    const featuredReviews = getFeaturedReviews(9);

    res.json({
      regions: activeRegions,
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

    const artisan = store.artisans.find((a) => a.id === id);
    if (!artisan) {
      res.status(404).send('Not found');
      return;
    }

    const prof = store.professions.find((p) => p.id === artisan.profession_id);
    const city = store.cities.find((c) => c.id === artisan.city_id);

    const row = {
      id: artisan.id,
      full_name: artisan.full_name,
      years_experience: artisan.years_experience,
      neighborhood: artisan.neighborhood,
      prof_ar: prof?.name_ar || '',
      prof_fr: prof?.name_fr || '',
      prof_slug: prof?.slug || '',
      city_ar: city?.name_ar || '',
      city_fr: city?.name_fr || '',
    };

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
  <g transform="translate(400 220)" opacity="0.22">
    <g>
      <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="38s" repeatCount="indefinite"/>
      <rect x="-125" y="-125" width="250" height="250" fill="none" stroke="${pal.accent}" stroke-width="1.8" />
      <rect x="-125" y="-125" width="250" height="250" transform="rotate(45)" fill="none" stroke="${pal.accent}" stroke-width="1.8" />
    </g>
  </g>
  <path d="M110 545 L110 215 Q110 58 400 40 Q690 58 690 215 L690 545 Z" fill="${pal.bg1}" fill-opacity="0.38" stroke="${pal.accent}" stroke-opacity="0.42" stroke-width="2" />
  ${craftProp}
  <g transform="translate(230 250)">
    <animateTransform attributeName="transform" type="translate" values="230 250; 230 242; 230 250" dur="3.4s" repeatCount="indefinite"/>
    <path d="M-46 115 C-46 68 -24 52 0 52 C24 52 46 68 46 115 Z" fill="${pal.cloth3}" stroke="${pal.soft}" stroke-opacity="0.45" stroke-width="1.5"/>
    <circle cx="0" cy="24" r="24" fill="${s2}"/>
    <path d="M-23 18 C-21 -4 21 -4 23 18 Z" fill="${h2}"/>
    <path d="M-12 31 Q0 42 12 31" fill="none" stroke="#1F1612" stroke-width="4" stroke-linecap="round"/>
    <circle cx="-7" cy="21" r="2.2" fill="#1F1612"/>
    <circle cx="7" cy="21" r="2.2" fill="#1F1612"/>
    <g>
      <animateTransform attributeName="transform" type="rotate" values="-8 22 72; 12 22 72; -8 22 72" dur="2.6s" repeatCount="indefinite"/>
      <rect x="20" y="64" width="34" height="9" rx="4" fill="${s2}"/>
      <rect x="46" y="42" width="7" height="34" rx="2" fill="${pal.accent}"/>
    </g>
  </g>
  <g transform="translate(465 252)">
    <animateTransform attributeName="transform" type="translate" values="465 252; 465 244; 465 252" dur="3.9s" repeatCount="indefinite"/>
    <path d="M-44 113 C-44 68 -22 52 0 52 C22 52 44 68 44 113 Z" fill="${pal.cloth2}" stroke="${pal.soft}" stroke-opacity="0.45" stroke-width="1.5"/>
    <circle cx="0" cy="24" r="23" fill="${s3}"/>
    <path d="M-25 17 C-24 -6 24 -6 25 17 Z" fill="${h3}"/>
    <rect x="-27" y="14" width="54" height="5" rx="2.5" fill="${h3}"/>
    <circle cx="-7" cy="22" r="2.1" fill="#1F1612"/>
    <circle cx="7" cy="22" r="2.1" fill="#1F1612"/>
    <path d="M-7 32 Q0 37 7 32" fill="none" stroke="#1F1612" stroke-width="2.2" stroke-linecap="round"/>
  </g>
  <g transform="translate(348 222)">
    <animateTransform attributeName="transform" type="translate" values="348 222; 348 214; 348 222" dur="3.1s" repeatCount="indefinite"/>
    <path d="M-56 142 C-56 82 -30 62 0 62 C30 62 56 82 56 142 Z" fill="${pal.cloth1}" stroke="${pal.accent}" stroke-width="2"/>
    <rect x="-24" y="72" width="48" height="68" rx="6" fill="${pal.bg2}" fill-opacity="0.72" stroke="${pal.accent}" stroke-opacity="0.6" stroke-width="1.4"/>
    <text x="0" y="114" text-anchor="middle" font-family="Cairo, Arial, sans-serif" font-size="20" font-weight="800" fill="${pal.soft}">${initials}</text>
    <circle cx="0" cy="28" r="29" fill="${s1}"/>
    <path d="M-28 20 C-26 -8 26 -8 28 20 Z" fill="${h1}"/>
    <circle cx="-9" cy="26" r="2.6" fill="#1F1612"/>
    <circle cx="9" cy="26" r="2.6" fill="#1F1612"/>
    <path d="M-14 36 Q0 49 14 36" fill="none" stroke="#1F1612" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="-30" cy="90" r="8" fill="${pal.accent}">
      <animate attributeName="opacity" values="0.75;1;0.75" dur="2s" repeatCount="indefinite"/>
    </circle>
  </g>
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

    const activeProfIds = new Set(store.professions.filter((p) => p.is_active).map((p) => p.id));
    const activeCityIds = new Set(store.cities.filter((c) => c.is_active).map((c) => c.id));

    let items = getMappedArtisans().filter(
      (a) =>
        a.approval_status === 'approved' &&
        activeProfIds.has(a.profession_id) &&
        activeCityIds.has(a.city_id)
    );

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
    const raw = store.artisans.find((a) => a.id === id && a.approval_status === 'approved');
    if (!raw) {
      res.status(404).json({ error: 'Artisan profile not found' });
      return;
    }

    raw.profile_views += 1;
    saveStore();

    const artisan = getMappedArtisanById(id);
    const reviews = store.reviews
      .filter((r) => r.artisan_id === id && r.is_visible)
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    res.json({ artisan, reviews });
  });

  app.post('/api/artisans/:id/contact-click', (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const artisan = store.artisans.find((a) => a.id === id);
    if (artisan) {
      artisan.contact_clicks += 1;
      saveStore();
    }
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

    const exists = store.artisans.find(
      (a) => a.id === artisanId && a.approval_status === 'approved'
    );
    if (!exists) {
      res.status(404).json({ error: 'Artisan not found' });
      return;
    }

    const created = {
      id: crypto.randomUUID(),
      artisan_id: artisanId,
      author_name: authorName,
      rating,
      comment,
      is_visible: true,
      created_at: nowIso(),
    };
    store.reviews.push(created);
    recalculateArtisanRating(artisanId);
    saveStore();

    const updatedArtisan = getMappedArtisanById(artisanId);
    res.status(201).json({ review: created, artisan: updatedArtisan });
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

    const exists = store.artisans.find((a) => a.id === artisanId);
    if (!exists) {
      res.status(404).json({ error: 'Artisan not found' });
      return;
    }

    const reportId = crypto.randomUUID();
    const now = nowIso();
    store.reports.push({
      id: reportId,
      artisan_id: artisanId,
      reporter_name: reporterName,
      reporter_contact: reporterContact,
      reason,
      details,
      status: 'open',
      admin_note: '',
      created_at: now,
      updated_at: now,
    });
    saveStore();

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
    store.contactMessages.push({
      id,
      full_name: fullName,
      email_or_phone: emailOrPhone,
      subject: subject || 'General Inquiry',
      message,
      created_at: nowIso(),
    });
    saveStore();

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

    const prof = store.professions.find((p) => p.id === professionId && p.is_active);
    const city = store.cities.find((c) => c.id === cityId && c.is_active);

    if (!prof || !city) {
      res.status(400).json({ error: 'Invalid profession or city selection.' });
      return;
    }

    const existingUser = store.users.find((u) => u.email === email);
    if (existingUser) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const userId = crypto.randomUUID();
    const artisanId = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    const now = nowIso();

    store.users.push({
      id: userId,
      username: null,
      email,
      password_hash: passwordHash,
      full_name: fullName,
      phone,
      role: 'artisan',
      is_active: true,
      created_at: now,
      updated_at: now,
    });

    store.artisans.push({
      id: artisanId,
      user_id: userId,
      full_name: fullName,
      profession_id: professionId,
      region_id: city.region_id,
      city_id: city.id,
      neighborhood,
      phone,
      whatsapp: whatsapp || phone,
      service_description_ar: descAr,
      service_description_fr: descFr,
      years_experience: yearsExp,
      photos: [],
      approval_status: 'pending',
      rejection_reason: '',
      is_demo: false,
      admin_rank_boost: 0,
      rating_avg: 0,
      reviews_count: 0,
      profile_views: 0,
      contact_clicks: 0,
      created_at: now,
      updated_at: now,
    });
    saveStore();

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

    const user = store.users.find(
      (u) => u.email === email && u.role === 'artisan' && u.is_active
    );

    if (!user || !verifyPassword(password, user.password_hash)) {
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
    const raw = store.artisans.find((a) => a.user_id === userId);
    if (!raw) {
      res.status(404).json({ error: 'Artisan profile not found.' });
      return;
    }

    const artisan = getMappedArtisanById(raw.id);
    const payments = store.payments
      .filter((p) => p.artisan_id === raw.id)
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(enrichPayment);

    const reviews = store.reviews
      .filter((r) => r.artisan_id === raw.id && r.is_visible)
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at));

    res.json({ artisan, payments, reviews });
  });

  app.put('/api/artisan/me', requireAuth('artisan'), (req: AuthedRequest, res) => {
    const userId = req.auth!.sub;
    const existing = store.artisans.find((a) => a.user_id === userId);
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

    const city = store.cities.find((c) => c.id === cityId && c.is_active);
    const prof = store.professions.find((p) => p.id === professionId && p.is_active);

    if (!fullName || !phone || !descAr || !city || !prof) {
      res.status(400).json({ error: 'Please complete all required profile fields.' });
      return;
    }

    existing.full_name = fullName;
    existing.profession_id = professionId;
    existing.region_id = city.region_id;
    existing.city_id = city.id;
    existing.neighborhood = neighborhood;
    existing.phone = phone;
    existing.whatsapp = whatsapp || phone;
    existing.service_description_ar = descAr;
    existing.service_description_fr = descFr;
    existing.years_experience = yearsExp;
    existing.updated_at = nowIso();
    saveStore();

    res.json({ artisan: getMappedArtisanById(existing.id) });
  });

  app.post(
    '/api/artisan/photos',
    requireAuth('artisan'),
    writeLimiter,
    (req: AuthedRequest, res) => {
      const userId = req.auth!.sub;
      const artisan = store.artisans.find((a) => a.user_id === userId);
      if (!artisan) {
        res.status(404).json({ error: 'Artisan profile not found.' });
        return;
      }

      if (artisan.photos.length >= 6) {
        res.status(400).json({ error: 'Maximum 6 portfolio photos allowed.' });
        return;
      }

      const dataUrl = typeof req.body?.imageDataUrl === 'string' ? req.body.imageDataUrl : '';
      const saved = saveValidatedBase64Image(dataUrl, 'artisans');
      if ('error' in saved) {
        res.status(400).json({ error: saved.error });
        return;
      }

      artisan.photos = [...artisan.photos, saved.url];
      artisan.updated_at = nowIso();
      saveStore();

      res.status(201).json({ url: saved.url, photos: artisan.photos });
    }
  );

  app.delete('/api/artisan/photos', requireAuth('artisan'), (req: AuthedRequest, res) => {
    const userId = req.auth!.sub;
    const urlToRemove = sanitizeText(req.body?.url, 250);
    const artisan = store.artisans.find((a) => a.user_id === userId);

    if (!artisan) {
      res.status(404).json({ error: 'Artisan profile not found.' });
      return;
    }

    artisan.photos = artisan.photos.filter((p) => p !== urlToRemove);
    artisan.updated_at = nowIso();
    saveStore();

    res.json({ photos: artisan.photos });
  });

  app.post(
    '/api/artisan/payments',
    requireAuth('artisan'),
    writeLimiter,
    (req: AuthedRequest, res) => {
      const userId = req.auth!.sub;
      const artisan = store.artisans.find((a) => a.user_id === userId);
      if (!artisan) {
        res.status(404).json({ error: 'Artisan profile not found.' });
        return;
      }

      const planCode = sanitizeText(req.body?.plan_code, 20).toUpperCase();
      const paymentMethod = sanitizeText(req.body?.payment_method, 40) || 'bank_transfer';
      const referenceCode = sanitizeText(req.body?.reference_code, 80);
      const proofDataUrl =
        typeof req.body?.proof_image_data === 'string' ? req.body.proof_image_data : '';

      const plan = store.plans.find((p) => p.code === planCode && p.is_active);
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

      const now = nowIso();
      const paymentId = crypto.randomUUID();
      const subId = crypto.randomUUID();

      // Strictly 'pending' until Admin verifies manual transfer proof
      store.subscriptions.push({
        id: subId,
        artisan_id: artisan.id,
        plan_id: plan.id,
        status: 'pending',
        starts_at: null,
        expires_at: null,
        created_at: now,
        updated_at: now,
      });

      const createdPay: StoredPayment = {
        id: paymentId,
        artisan_id: artisan.id,
        subscription_id: subId,
        plan_id: plan.id,
        amount_mad: plan.price_mad,
        payment_method: paymentMethod,
        reference_code: referenceCode,
        proof_image_url: savedProof.url,
        payment_status: 'pending',
        admin_note: '',
        reviewed_at: null,
        created_at: now,
        updated_at: now,
      };
      store.payments.push(createdPay);
      saveStore();

      res.status(201).json({ payment: enrichPayment(createdPay) });
    }
  );

  // =========================================================================
  // SINGLE OWNER ADMIN AUTHENTICATION & PROTECTED ROUTES
  // =========================================================================

  app.get('/api/admin/status', (_req, res) => {
    const ownerUsername = getOwnerUsername();
    const envPass = getEnvAdminPasscode();

    res.json({
      ownerUsername,
      envConfigured: Boolean(envPass),
      needsBootstrap: !envPass && !store.adminCredentials,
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

    if (store.adminCredentials) {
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

    store.adminCredentials = {
      username: ownerUsername,
      password_hash: hashPassword(password),
      claimed_at: nowIso(),
    };
    saveStore();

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
    } else if (store.adminCredentials) {
      valid = verifyPassword(password, store.adminCredentials.password_hash);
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
    const totalArtisans = store.artisans.length;
    const realArtisans = store.artisans.filter((a) => !a.is_demo).length;
    const demoArtisans = totalArtisans - realArtisans;
    const pendingArtisans = store.artisans.filter((a) => a.approval_status === 'pending').length;
    const activeSubscriptions = store.subscriptions.filter((s) => s.status === 'active').length;
    const pendingPayments = store.payments.filter((p) => p.payment_status === 'pending').length;
    const totalRevenueMad = store.payments
      .filter((p) => p.payment_status === 'approved')
      .reduce((acc, p) => acc + p.amount_mad, 0);
    const openReports = store.reports.filter((r) => r.status === 'open').length;
    const contactMessages = store.contactMessages
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 20);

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
    const artisans = getMappedArtisans()
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    res.json({ artisans });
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
    const isDemo = Boolean(req.body?.is_demo);
    const planCode = sanitizeText(req.body?.plan_code, 20).toUpperCase();

    const city = store.cities.find((c) => c.id === cityId);
    const prof = store.professions.find((p) => p.id === professionId);

    if (!fullName || !phone || !descAr || !city || !prof) {
      res.status(400).json({ error: 'All required artisan fields must be valid.' });
      return;
    }

    const artisanId = crypto.randomUUID();
    const now = nowIso();

    const newArtisan: StoredArtisan = {
      id: artisanId,
      user_id: null,
      full_name: fullName,
      profession_id: professionId,
      region_id: city.region_id,
      city_id: city.id,
      neighborhood,
      phone,
      whatsapp: whatsapp || phone,
      service_description_ar: descAr,
      service_description_fr: descFr,
      years_experience: yearsExp,
      photos: [`/api/artisan-photo/${artisanId}.svg`],
      approval_status: approvalStatus,
      rejection_reason: '',
      is_demo: isDemo,
      admin_rank_boost: 0,
      rating_avg: 0,
      reviews_count: 0,
      profile_views: 0,
      contact_clicks: 0,
      created_at: now,
      updated_at: now,
    };
    store.artisans.push(newArtisan);

    if (planCode === 'BRONZE' || planCode === 'SILVER' || planCode === 'GOLD') {
      const plan = store.plans.find((p) => p.code === planCode);
      if (plan) {
        store.subscriptions.push({
          id: crypto.randomUUID(),
          artisan_id: artisanId,
          plan_id: plan.id,
          status: 'active',
          starts_at: now,
          expires_at: addMonthsIso(plan.duration_months),
          created_at: now,
          updated_at: now,
        });
      }
    }

    saveStore();
    res.status(201).json({ artisan: getMappedArtisanById(artisanId) });
  });

  app.put('/api/admin/artisans/:id', requireAuth('admin'), (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const existing = store.artisans.find((a) => a.id === id);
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
    const approvalStatus = ['pending', 'approved', 'rejected'].includes(req.body?.approval_status)
      ? (req.body.approval_status as StoredArtisan['approval_status'])
      : 'approved';
    const rejectionReason = sanitizeText(req.body?.rejection_reason, 300);
    const adminRankBoost = Math.max(-100, Math.min(100, Number(req.body?.admin_rank_boost) || 0));
    const isDemo = Boolean(req.body?.is_demo);

    const city = store.cities.find((c) => c.id === cityId);
    if (!city) {
      res.status(400).json({ error: 'Invalid city.' });
      return;
    }

    existing.full_name = fullName;
    existing.profession_id = professionId;
    existing.region_id = city.region_id;
    existing.city_id = city.id;
    existing.neighborhood = neighborhood;
    existing.phone = phone;
    existing.whatsapp = whatsapp || phone;
    existing.service_description_ar = descAr;
    existing.service_description_fr = descFr;
    existing.approval_status = approvalStatus;
    existing.rejection_reason = rejectionReason;
    existing.admin_rank_boost = adminRankBoost;
    existing.is_demo = isDemo;
    existing.updated_at = nowIso();
    saveStore();

    res.json({ artisan: getMappedArtisanById(id) });
  });

  app.delete('/api/admin/artisans/:id', requireAuth('admin'), (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    store.artisans = store.artisans.filter((a) => a.id !== id);
    store.subscriptions = store.subscriptions.filter((s) => s.artisan_id !== id);
    store.payments = store.payments.filter((p) => p.artisan_id !== id);
    store.reviews = store.reviews.filter((r) => r.artisan_id !== id);
    store.reports = store.reports.filter((r) => r.artisan_id !== id);
    saveStore();
    res.json({ ok: true });
  });

  app.get('/api/admin/payments', requireAuth('admin'), (_req, res) => {
    const payments = store.payments
      .slice()
      .sort((a, b) => {
        if (a.payment_status === 'pending' && b.payment_status !== 'pending') return -1;
        if (a.payment_status !== 'pending' && b.payment_status === 'pending') return 1;
        return b.created_at.localeCompare(a.created_at);
      })
      .map(enrichPayment);
    res.json({ payments });
  });

  app.post('/api/admin/payments/:id/approve', requireAuth('admin'), (req, res) => {
    const paymentId = sanitizeText(req.params.id, 64);
    const adminNote = sanitizeText(req.body?.admin_note, 300);

    const payment = store.payments.find((p) => p.id === paymentId);
    if (!payment) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }

    const plan = store.plans.find((p) => p.id === payment.plan_id);
    const months = plan?.duration_months || 1;
    const now = nowIso();

    for (const s of store.subscriptions) {
      if (s.artisan_id === payment.artisan_id && s.status === 'active') {
        s.status = 'expired';
        s.updated_at = now;
      }
    }

    const existingSub = payment.subscription_id
      ? store.subscriptions.find((s) => s.id === payment.subscription_id)
      : undefined;

    if (existingSub) {
      existingSub.status = 'active';
      existingSub.starts_at = now;
      existingSub.expires_at = addMonthsIso(months);
      existingSub.updated_at = now;
    } else {
      store.subscriptions.push({
        id: crypto.randomUUID(),
        artisan_id: payment.artisan_id,
        plan_id: payment.plan_id,
        status: 'active',
        starts_at: now,
        expires_at: addMonthsIso(months),
        created_at: now,
        updated_at: now,
      });
    }

    payment.payment_status = 'approved';
    payment.admin_note = adminNote;
    payment.reviewed_at = now;
    payment.updated_at = now;

    const artisan = store.artisans.find((a) => a.id === payment.artisan_id);
    if (artisan && artisan.approval_status === 'pending') {
      artisan.approval_status = 'approved';
      artisan.updated_at = now;
    }

    saveStore();
    res.json({ ok: true });
  });

  app.post('/api/admin/payments/:id/reject', requireAuth('admin'), (req, res) => {
    const paymentId = sanitizeText(req.params.id, 64);
    const adminNote =
      sanitizeText(req.body?.admin_note, 300) || 'Payment proof could not be verified.';

    const payment = store.payments.find((p) => p.id === paymentId);
    if (!payment) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }

    const now = nowIso();
    payment.payment_status = 'rejected';
    payment.admin_note = adminNote;
    payment.reviewed_at = now;
    payment.updated_at = now;

    if (payment.subscription_id) {
      const sub = store.subscriptions.find((s) => s.id === payment.subscription_id);
      if (sub && sub.status === 'pending') {
        sub.status = 'suspended';
        sub.updated_at = now;
      }
    }

    saveStore();
    res.json({ ok: true });
  });

  app.post('/api/admin/subscriptions/:artisanId', requireAuth('admin'), (req, res) => {
    const artisanId = sanitizeText(req.params.artisanId, 64);
    const planCode = sanitizeText(req.body?.plan_code, 20).toUpperCase();
    const action = sanitizeText(req.body?.action, 20);
    const now = nowIso();

    if (action === 'suspend') {
      for (const s of store.subscriptions) {
        if (s.artisan_id === artisanId && (s.status === 'active' || s.status === 'pending')) {
          s.status = 'suspended';
          s.updated_at = now;
        }
      }
      saveStore();
      res.json({ ok: true });
      return;
    }

    const plan = store.plans.find((p) => p.code === planCode);
    if (!plan) {
      res.status(400).json({ error: 'Invalid plan code.' });
      return;
    }

    for (const s of store.subscriptions) {
      if (s.artisan_id === artisanId && s.status === 'active') {
        s.status = 'expired';
        s.updated_at = now;
      }
    }

    store.subscriptions.push({
      id: crypto.randomUUID(),
      artisan_id: artisanId,
      plan_id: plan.id,
      status: 'active',
      starts_at: now,
      expires_at: addMonthsIso(plan.duration_months),
      created_at: now,
      updated_at: now,
    });

    saveStore();
    res.json({ ok: true });
  });

  // Professions CRUD
  app.get('/api/admin/professions', requireAuth('admin'), (_req, res) => {
    const counts = new Map<number, number>();
    for (const a of store.artisans) {
      counts.set(a.profession_id, (counts.get(a.profession_id) || 0) + 1);
    }
    const professions = store.professions
      .slice()
      .sort((a, b) => a.display_order - b.display_order || a.id - b.id)
      .map((p) => ({
        ...p,
        artisan_count: counts.get(p.id) || 0,
      }));
    res.json({ professions });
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

    const created = {
      id: store.nextProfessionId++,
      slug,
      name_ar: nameAr,
      name_fr: nameFr,
      description_ar: descAr,
      description_fr: descFr,
      icon_key: iconKey,
      display_order: 50,
      is_active: true,
    };
    store.professions.push(created);
    saveStore();

    res.status(201).json({ profession: created });
  });

  app.put('/api/admin/professions/:id', requireAuth('admin'), (req, res) => {
    const id = Number(req.params.id);
    const prof = store.professions.find((p) => p.id === id);
    if (!prof) {
      res.status(404).json({ error: 'Profession not found.' });
      return;
    }

    prof.name_ar = sanitizeText(req.body?.name_ar, 80) || prof.name_ar;
    prof.name_fr = sanitizeText(req.body?.name_fr, 80) || prof.name_fr;
    prof.description_ar = sanitizeText(req.body?.description_ar, 300);
    prof.description_fr = sanitizeText(req.body?.description_fr, 300);
    prof.is_active = req.body?.is_active === false ? false : true;
    saveStore();

    res.json({ profession: prof });
  });

  app.delete('/api/admin/professions/:id', requireAuth('admin'), (req, res) => {
    const id = Number(req.params.id);
    const inUse = store.artisans.some((a) => a.profession_id === id);
    if (inUse) {
      res.status(400).json({
        error: 'Cannot delete a profession assigned to existing artisans. Disable it instead.',
      });
      return;
    }
    store.professions = store.professions.filter((p) => p.id !== id);
    saveStore();
    res.json({ ok: true });
  });

  // Cities CRUD
  app.get('/api/admin/cities', requireAuth('admin'), (_req, res) => {
    const regionMap = new Map(store.regions.map((r) => [r.id, r]));
    const cities = store.cities
      .map((c) => {
        const reg = regionMap.get(c.region_id);
        return {
          ...c,
          region_name_ar: reg?.name_ar || '',
          region_name_fr: reg?.name_fr || '',
          _regOrder: reg?.display_order || 999,
        };
      })
      .sort((a, b) => a._regOrder - b._regOrder || a.name_ar.localeCompare(b.name_ar, 'ar'))
      .map(({ _regOrder: _unused, ...c }) => c);

    res.json({ cities });
  });

  app.post('/api/admin/cities', requireAuth('admin'), (req, res) => {
    const regionId = Number(req.body?.region_id);
    const nameAr = sanitizeText(req.body?.name_ar, 80);
    const nameFr = sanitizeText(req.body?.name_fr, 80);
    const isFeatured = Boolean(req.body?.is_featured);
    const slug =
      sanitizeText(req.body?.slug || nameFr, 60)
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-') || `city-${Date.now()}`;

    if (!regionId || !nameAr || !nameFr) {
      res.status(400).json({ error: 'Region, Arabic name, and French name are required.' });
      return;
    }

    const created = {
      id: store.nextCityId++,
      region_id: regionId,
      slug: `${slug}-${Date.now().toString(36).slice(-3)}`,
      name_ar: nameAr,
      name_fr: nameFr,
      is_featured: isFeatured,
      is_active: true,
    };
    store.cities.push(created);
    saveStore();

    res.status(201).json({ city: created });
  });

  app.put('/api/admin/cities/:id', requireAuth('admin'), (req, res) => {
    const id = Number(req.params.id);
    const city = store.cities.find((c) => c.id === id);
    if (!city) {
      res.status(404).json({ error: 'City not found.' });
      return;
    }

    city.region_id = Number(req.body?.region_id) || city.region_id;
    city.name_ar = sanitizeText(req.body?.name_ar, 80) || city.name_ar;
    city.name_fr = sanitizeText(req.body?.name_fr, 80) || city.name_fr;
    city.is_featured = Boolean(req.body?.is_featured);
    city.is_active = req.body?.is_active === false ? false : true;
    saveStore();

    res.json({ city });
  });

  app.delete('/api/admin/cities/:id', requireAuth('admin'), (req, res) => {
    const id = Number(req.params.id);
    const inUse = store.artisans.some((a) => a.city_id === id);
    if (inUse) {
      res.status(400).json({
        error: 'Cannot delete a city assigned to existing artisans. Disable it instead.',
      });
      return;
    }
    store.cities = store.cities.filter((c) => c.id !== id);
    saveStore();
    res.json({ ok: true });
  });

  // Reviews & Reports Moderation
  app.get('/api/admin/reviews', requireAuth('admin'), (_req, res) => {
    const artisanMap = new Map(store.artisans.map((a) => [a.id, a.full_name]));
    const reviews = store.reviews
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((rev) => ({
        ...rev,
        artisan_name: artisanMap.get(rev.artisan_id) || '',
      }));
    res.json({ reviews });
  });

  app.patch('/api/admin/reviews/:id', requireAuth('admin'), (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const rev = store.reviews.find((r) => r.id === id);
    if (!rev) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    rev.is_visible = Boolean(req.body?.is_visible);
    recalculateArtisanRating(rev.artisan_id);
    saveStore();
    res.json({ ok: true });
  });

  app.delete('/api/admin/reviews/:id', requireAuth('admin'), (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const rev = store.reviews.find((r) => r.id === id);
    if (!rev) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    store.reviews = store.reviews.filter((r) => r.id !== id);
    recalculateArtisanRating(rev.artisan_id);
    saveStore();
    res.json({ ok: true });
  });

  app.get('/api/admin/reports', requireAuth('admin'), (_req, res) => {
    const artisanMap = new Map(store.artisans.map((a) => [a.id, a.full_name]));
    const reports = store.reports
      .slice()
      .sort((a, b) => {
        if (a.status === 'open' && b.status !== 'open') return -1;
        if (a.status !== 'open' && b.status === 'open') return 1;
        return b.created_at.localeCompare(a.created_at);
      })
      .map((rep) => ({
        ...rep,
        artisan_name: artisanMap.get(rep.artisan_id) || '',
      }));
    res.json({ reports });
  });

  app.patch('/api/admin/reports/:id', requireAuth('admin'), (req, res) => {
    const id = sanitizeText(req.params.id, 64);
    const rep = store.reports.find((r) => r.id === id);
    if (rep) {
      rep.status = ['open', 'resolved', 'dismissed'].includes(req.body?.status)
        ? req.body.status
        : 'resolved';
      rep.admin_note = sanitizeText(req.body?.admin_note, 300);
      rep.updated_at = nowIso();
      saveStore();
    }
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

    store.settings = next;
    saveStore();
    res.json({ settings: next });
  });

  app.get('/api/admin/export/:type', requireAuth('admin'), (req, res) => {
    const type = req.params.type;
    if (type === 'payments') {
      const rows = store.payments
        .slice()
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map(enrichPayment);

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

    const mapped = getMappedArtisans()
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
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
