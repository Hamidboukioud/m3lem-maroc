import {
  ALL_28_CRAFT_PHOTOS,
  DEFAULT_HOMEPAGE_SETTINGS,
  REAL_CRAFT_PHOTOS,
  addMonthsIso,
  createEmptyStore,
  expireOutdatedSubscriptionsInStore,
  getFeaturedReviewsFromStore,
  getMappedArtisansFromStore,
  nowIso,
  recalculateArtisanRatingInStore,
  seedStoreData,
  type StoreData,
  type StoredArtisan,
  type StoredPayment,
} from './marketplaceEngine';
import type { Artisan, HomepageSettings, PlanCode } from '../types/marketplace';

const IDB_NAME = 'm3allem-maroc-store';
const IDB_STORE = 'state';
const IDB_KEY = 'marketplace-v1';

let memoryStore: StoreData | null = null;
let loadPromise: Promise<StoreData> | null = null;
const activeAdminTokens = new Set<string>();

function sanitize(value: unknown, maxLen = 500): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizePhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[^\d+]/g, '').slice(0, 20);
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function hashSecret(password: string, existingSalt?: string): Promise<string> {
  const salt =
    existingSalt ||
    Array.from(crypto.getRandomValues(new Uint8Array(12)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${salt}:${hex}`;
}

async function verifySecret(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(':');
  if (parts.length !== 2 || !parts[0]) return false;
  const candidate = await hashSecret(password, parts[0]);
  return candidate === stored;
}

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readPersistedStore(): Promise<Partial<StoreData> | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => resolve((req.result as Partial<StoreData>) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function persistStore(data: StoreData): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(data, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function getStore(): Promise<StoreData> {
  if (memoryStore) return memoryStore;
  if (!loadPromise) {
    loadPromise = (async () => {
      const saved = await readPersistedStore();
      const s: StoreData = saved
        ? {
            ...createEmptyStore(),
            ...saved,
            settings: { ...DEFAULT_HOMEPAGE_SETTINGS, ...(saved.settings || {}) },
          }
        : createEmptyStore();
      seedStoreData(s);
      memoryStore = s;
      void persistStore(s);
      return s;
    })();
  }
  return loadPromise;
}

function requireAdmin(token?: string | null): void {
  if (!token || !activeAdminTokens.has(token)) {
    throw new Error('Authentication required');
  }
}

function enrichPayment(s: StoreData, pay: StoredPayment) {
  const plan = s.plans.find((p) => p.id === pay.plan_id);
  const artisan = s.artisans.find((a) => a.id === pay.artisan_id);
  return {
    ...pay,
    artisan_name: artisan?.full_name || '',
    artisan_phone: artisan?.phone || '',
    plan_code: plan?.code || 'BRONZE',
    plan_name_ar: plan?.name_ar || '',
    plan_name_fr: plan?.name_fr || '',
  };
}

function safeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export async function handleStaticApiRequest<T>(
  rawPath: string,
  options: { method?: string; body?: unknown; token?: string | null } = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const body = (options.body || {}) as Record<string, unknown>;
  const url = new URL(rawPath, 'https://m3allem-maroc.local');
  const pathname = url.pathname;
  const s = await getStore();

  if (expireOutdatedSubscriptionsInStore(s)) {
    void persistStore(s);
  }

  // 1. BOOTSTRAP
  if (method === 'GET' && pathname === '/api/bootstrap') {
    const activeRegions = s.regions
      .filter((r) => r.is_active)
      .slice()
      .sort((a, b) => a.display_order - b.display_order);
    const activeRegionMap = new Map(activeRegions.map((r) => [r.id, r]));

    const approvedByCity = new Map<number, number>();
    const approvedByProf = new Map<number, number>();
    let totalArtisans = 0;

    for (const a of s.artisans) {
      if (a.approval_status === 'approved') {
        totalArtisans += 1;
        approvedByCity.set(a.city_id, (approvedByCity.get(a.city_id) || 0) + 1);
        approvedByProf.set(a.profession_id, (approvedByProf.get(a.profession_id) || 0) + 1);
      }
    }

    const cities = s.cities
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

    const professions = s.professions
      .filter((p) => p.is_active)
      .map((p) => ({
        ...p,
        artisan_count: approvedByProf.get(p.id) || 0,
      }))
      .sort((a, b) => a.display_order - b.display_order || a.id - b.id);

    const plans = s.plans
      .filter((p) => p.is_active)
      .slice()
      .sort((a, b) => a.priority_weight - b.priority_weight);

    return {
      regions: activeRegions,
      cities,
      professions,
      plans,
      featuredReviews: getFeaturedReviewsFromStore(s, 9),
      totalArtisans,
      settings: { ...DEFAULT_HOMEPAGE_SETTINGS, ...s.settings },
    } as T;
  }

  // 2. ARTISANS LIST
  if (method === 'GET' && pathname === '/api/artisans') {
    const q = sanitize(url.searchParams.get('q'), 100).toLowerCase();
    const professionId = Number(url.searchParams.get('professionId')) || 0;
    const regionId = Number(url.searchParams.get('regionId')) || 0;
    const cityId = Number(url.searchParams.get('cityId')) || 0;
    const minRating = Number(url.searchParams.get('minRating')) || 0;
    const planFilter = sanitize(url.searchParams.get('plan'), 20).toUpperCase();

    const activeProfIds = new Set(s.professions.filter((p) => p.is_active).map((p) => p.id));
    const activeCityIds = new Set(s.cities.filter((c) => c.is_active).map((c) => c.id));

    let items = getMappedArtisansFromStore(s).filter(
      (a) =>
        a.approval_status === 'approved' &&
        activeProfIds.has(a.profession_id) &&
        activeCityIds.has(a.city_id)
    );

    if (professionId > 0) items = items.filter((a) => a.profession_id === professionId);
    if (regionId > 0) items = items.filter((a) => a.region_id === regionId);
    if (cityId > 0) items = items.filter((a) => a.city_id === cityId);
    if (minRating > 0) items = items.filter((a) => a.rating_avg >= minRating);
    if (planFilter === 'GOLD' || planFilter === 'SILVER' || planFilter === 'BRONZE') {
      items = items.filter((a) => a.active_plan === planFilter);
    }
    if (q) {
      items = items.filter((a) =>
        [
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
          .toLowerCase()
          .includes(q)
      );
    }

    const planWeight = (plan: PlanCode) =>
      plan === 'GOLD' ? 3 : plan === 'SILVER' ? 2 : plan === 'BRONZE' ? 1 : 0;

    const queryRelevance = (a: Artisan) => {
      if (!q) return 0;
      let score = 0;
      if (a.full_name.toLowerCase().includes(q)) score += 3;
      if (
        a.profession_name_ar.toLowerCase().includes(q) ||
        a.profession_name_fr.toLowerCase().includes(q)
      )
        score += 2;
      if (
        a.city_name_ar.toLowerCase().includes(q) ||
        a.city_name_fr.toLowerCase().includes(q)
      )
        score += 2;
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

    return { artisans: items } as T;
  }

  // 3. ARTISAN DETAIL / CONTACT / REVIEWS / REPORTS
  const artisanDetailMatch = /^\/api\/artisans\/([^/]+)$/.exec(pathname);
  if (method === 'GET' && artisanDetailMatch) {
    const id = decodeURIComponent(artisanDetailMatch[1]);
    const raw = s.artisans.find((a) => a.id === id && a.approval_status === 'approved');
    if (!raw) throw new Error('Artisan profile not found');
    raw.profile_views += 1;
    void persistStore(s);

    const artisan = getMappedArtisansFromStore(s).find((a) => a.id === id);
    const reviews = s.reviews
      .filter((r) => r.artisan_id === id && r.is_visible)
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { artisan, reviews } as T;
  }

  const contactClickMatch = /^\/api\/artisans\/([^/]+)\/contact-click$/.exec(pathname);
  if (method === 'POST' && contactClickMatch) {
    const id = decodeURIComponent(contactClickMatch[1]);
    const raw = s.artisans.find((a) => a.id === id);
    if (raw) {
      raw.contact_clicks += 1;
      void persistStore(s);
    }
    return { ok: true } as T;
  }

  const reviewPostMatch = /^\/api\/artisans\/([^/]+)\/reviews$/.exec(pathname);
  if (method === 'POST' && reviewPostMatch) {
    const artisanId = decodeURIComponent(reviewPostMatch[1]);
    const authorName = sanitize(body.author_name, 80);
    const comment = sanitize(body.comment, 600);
    const rating = Number(body.rating);
    if (!authorName || authorName.length < 2) throw new Error('Please enter your name.');
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new Error('Rating must be between 1 and 5.');
    }
    if (!comment || comment.length < 5) throw new Error('Please write a short review.');

    const exists = s.artisans.find(
      (a) => a.id === artisanId && a.approval_status === 'approved'
    );
    if (!exists) throw new Error('Artisan not found');

    const created = {
      id: makeUuid(),
      artisan_id: artisanId,
      author_name: authorName,
      rating,
      comment,
      is_visible: true,
      created_at: nowIso(),
    };
    s.reviews.push(created);
    recalculateArtisanRatingInStore(s, artisanId);
    void persistStore(s);

    const updated = getMappedArtisansFromStore(s).find((a) => a.id === artisanId);
    return { review: created, artisan: updated } as T;
  }

  const reportPostMatch = /^\/api\/artisans\/([^/]+)\/reports$/.exec(pathname);
  if (method === 'POST' && reportPostMatch) {
    const artisanId = decodeURIComponent(reportPostMatch[1]);
    const reporterName = sanitize(body.reporter_name, 80);
    const reporterContact = sanitize(body.reporter_contact, 80);
    const reason = sanitize(body.reason, 120);
    const details = sanitize(body.details, 600);
    if (!reporterName || !reason) throw new Error('Reporter name and reason are required.');
    if (!s.artisans.some((a) => a.id === artisanId)) throw new Error('Artisan not found');

    const id = makeUuid();
    const now = nowIso();
    s.reports.push({
      id,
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
    void persistStore(s);
    return { ok: true, id } as T;
  }

  if (method === 'POST' && pathname === '/api/contact') {
    const fullName = sanitize(body.full_name, 100);
    const emailOrPhone = sanitize(body.email_or_phone, 100);
    const subject = sanitize(body.subject, 120);
    const message = sanitize(body.message, 1200);
    if (!fullName || !emailOrPhone || !message) {
      throw new Error('All required contact fields must be filled.');
    }
    const id = makeUuid();
    s.contactMessages.push({
      id,
      full_name: fullName,
      email_or_phone: emailOrPhone,
      subject: subject || 'General Inquiry',
      message,
      created_at: nowIso(),
    });
    void persistStore(s);
    return { ok: true, id } as T;
  }

  // 4. ADMIN AUTH
  if (method === 'GET' && pathname === '/api/admin/status') {
    return {
      ownerUsername: 'hamid',
      envConfigured: false,
      needsBootstrap: !s.adminCredentials,
    } as T;
  }

  if (method === 'POST' && pathname === '/api/admin/bootstrap') {
    if (s.adminCredentials) {
      throw new Error('Owner admin account has already been claimed.');
    }
    const username = sanitize(body.username, 60);
    const password = typeof body.password === 'string' ? body.password : '';
    if (username !== 'hamid') {
      throw new Error('Username must match the single owner account.');
    }
    if (password.length < 6) {
      throw new Error('Owner password must be at least 6 characters.');
    }
    s.adminCredentials = {
      username: 'hamid',
      password_hash: await hashSecret(password),
      claimed_at: nowIso(),
    };
    void persistStore(s);

    const token = `static-admin-${makeUuid()}`;
    activeAdminTokens.add(token);
    return {
      token,
      role: 'admin',
      user: {
        id: 'owner-admin',
        username: 'hamid',
        email: 'hamid@m3allem-maroc.ma',
        full_name: 'Owner Admin',
      },
    } as T;
  }

  if (method === 'POST' && pathname === '/api/admin/login') {
    const username = sanitize(body.username, 60);
    const password = typeof body.password === 'string' ? body.password : '';
    if (username !== 'hamid' || !s.adminCredentials) {
      throw new Error('Invalid owner credentials.');
    }
    const ok = await verifySecret(password, s.adminCredentials.password_hash);
    if (!ok) {
      throw new Error('Invalid owner credentials.');
    }
    const token = `static-admin-${makeUuid()}`;
    activeAdminTokens.add(token);
    return {
      token,
      role: 'admin',
      user: {
        id: 'owner-admin',
        username: 'hamid',
        email: 'hamid@m3allem-maroc.ma',
        full_name: 'Owner Admin',
      },
    } as T;
  }

  // 5. ADMIN PROTECTED ROUTES
  requireAdmin(options.token);

  if (method === 'GET' && pathname === '/api/admin/overview') {
    const totalArtisans = s.artisans.length;
    const realArtisans = s.artisans.filter((a) => !a.is_demo).length;
    return {
      stats: {
        totalArtisans,
        realArtisans,
        demoArtisans: totalArtisans - realArtisans,
        pendingArtisans: s.artisans.filter((a) => a.approval_status === 'pending').length,
        activeSubscriptions: s.subscriptions.filter((sub) => sub.status === 'active').length,
        pendingPayments: s.payments.filter((p) => p.payment_status === 'pending').length,
        totalRevenueMad: s.payments
          .filter((p) => p.payment_status === 'approved')
          .reduce((acc, p) => acc + p.amount_mad, 0),
        openReports: s.reports.filter((r) => r.status === 'open').length,
      },
      contactMessages: s.contactMessages
        .slice()
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, 20),
    } as T;
  }

  if (method === 'GET' && pathname === '/api/admin/artisans') {
    return {
      artisans: getMappedArtisansFromStore(s)
        .slice()
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    } as T;
  }

  if (method === 'POST' && pathname === '/api/admin/artisans') {
    const fullName = sanitize(body.full_name, 100);
    const professionId = Number(body.profession_id);
    const cityId = Number(body.city_id);
    const neighborhood = sanitize(body.neighborhood, 100);
    const phone = sanitizePhone(body.phone);
    const whatsapp = sanitizePhone(body.whatsapp || body.phone);
    const yearsExp = Math.max(0, Math.min(60, Number(body.years_experience) || 1));
    const descAr = sanitize(body.service_description_ar, 1200);
    const descFr = sanitize(body.service_description_fr, 1200);
    const approvalStatus = body.approval_status === 'pending' ? 'pending' : 'approved';
    const isDemo = Boolean(body.is_demo);
    const planCode = sanitize(body.plan_code, 20).toUpperCase();

    const city = s.cities.find((c) => c.id === cityId);
    const prof = s.professions.find((p) => p.id === professionId);
    if (!fullName || !phone || !descAr || !city || !prof) {
      throw new Error('All required artisan fields must be valid.');
    }

    const artisanId = makeUuid();
    const now = nowIso();
    const craftPool = REAL_CRAFT_PHOTOS[prof.slug] || ALL_28_CRAFT_PHOTOS;

    const created: StoredArtisan = {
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
      photos: craftPool.slice(0, 3),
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
    s.artisans.push(created);

    if (planCode === 'BRONZE' || planCode === 'SILVER' || planCode === 'GOLD') {
      const plan = s.plans.find((p) => p.code === planCode);
      if (plan) {
        s.subscriptions.push({
          id: makeUuid(),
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

    void persistStore(s);
    return {
      artisan: getMappedArtisansFromStore(s).find((a) => a.id === artisanId),
    } as T;
  }

  const adminArtisanMatch = /^\/api\/admin\/artisans\/([^/]+)$/.exec(pathname);
  if (adminArtisanMatch) {
    const id = decodeURIComponent(adminArtisanMatch[1]);
    if (method === 'PUT') {
      const existing = s.artisans.find((a) => a.id === id);
      if (!existing) throw new Error('Artisan not found.');
      const cityId = Number(body.city_id);
      const city = s.cities.find((c) => c.id === cityId);
      if (!city) throw new Error('Invalid city.');

      existing.full_name = sanitize(body.full_name, 100);
      existing.profession_id = Number(body.profession_id);
      existing.region_id = city.region_id;
      existing.city_id = city.id;
      existing.neighborhood = sanitize(body.neighborhood, 100);
      existing.phone = sanitizePhone(body.phone);
      existing.whatsapp = sanitizePhone(body.whatsapp) || existing.phone;
      existing.service_description_ar = sanitize(body.service_description_ar, 1200);
      existing.service_description_fr = sanitize(body.service_description_fr, 1200);
      existing.approval_status = ['pending', 'approved', 'rejected'].includes(
        String(body.approval_status)
      )
        ? (body.approval_status as StoredArtisan['approval_status'])
        : 'approved';
      existing.rejection_reason = sanitize(body.rejection_reason, 300);
      existing.admin_rank_boost = Math.max(
        -100,
        Math.min(100, Number(body.admin_rank_boost) || 0)
      );
      existing.is_demo = Boolean(body.is_demo);
      existing.updated_at = nowIso();
      void persistStore(s);
      return {
        artisan: getMappedArtisansFromStore(s).find((a) => a.id === id),
      } as T;
    }

    if (method === 'DELETE') {
      s.artisans = s.artisans.filter((a) => a.id !== id);
      s.subscriptions = s.subscriptions.filter((sub) => sub.artisan_id !== id);
      s.payments = s.payments.filter((p) => p.artisan_id !== id);
      s.reviews = s.reviews.filter((r) => r.artisan_id !== id);
      s.reports = s.reports.filter((r) => r.artisan_id !== id);
      void persistStore(s);
      return { ok: true } as T;
    }
  }

  if (method === 'GET' && pathname === '/api/admin/payments') {
    return {
      payments: s.payments
        .slice()
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((p) => enrichPayment(s, p)),
    } as T;
  }

  const payApproveMatch = /^\/api\/admin\/payments\/([^/]+)\/approve$/.exec(pathname);
  if (method === 'POST' && payApproveMatch) {
    const payId = decodeURIComponent(payApproveMatch[1]);
    const payment = s.payments.find((p) => p.id === payId);
    if (!payment) throw new Error('Payment record not found.');
    const plan = s.plans.find((p) => p.id === payment.plan_id);
    const months = plan?.duration_months || 1;
    const now = nowIso();
    for (const sub of s.subscriptions) {
      if (sub.artisan_id === payment.artisan_id && sub.status === 'active') {
        sub.status = 'expired';
        sub.updated_at = now;
      }
    }
    const existingSub = payment.subscription_id
      ? s.subscriptions.find((sub) => sub.id === payment.subscription_id)
      : undefined;
    if (existingSub) {
      existingSub.status = 'active';
      existingSub.starts_at = now;
      existingSub.expires_at = addMonthsIso(months);
      existingSub.updated_at = now;
    } else {
      s.subscriptions.push({
        id: makeUuid(),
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
    payment.admin_note = sanitize(body.admin_note, 300);
    payment.reviewed_at = now;
    payment.updated_at = now;
    void persistStore(s);
    return { ok: true } as T;
  }

  const payRejectMatch = /^\/api\/admin\/payments\/([^/]+)\/reject$/.exec(pathname);
  if (method === 'POST' && payRejectMatch) {
    const payId = decodeURIComponent(payRejectMatch[1]);
    const payment = s.payments.find((p) => p.id === payId);
    if (!payment) throw new Error('Payment record not found.');
    const now = nowIso();
    payment.payment_status = 'rejected';
    payment.admin_note =
      sanitize(body.admin_note, 300) || 'Payment proof could not be verified.';
    payment.reviewed_at = now;
    payment.updated_at = now;
    void persistStore(s);
    return { ok: true } as T;
  }

  const subMatch = /^\/api\/admin\/subscriptions\/([^/]+)$/.exec(pathname);
  if (method === 'POST' && subMatch) {
    const artisanId = decodeURIComponent(subMatch[1]);
    const planCode = sanitize(body.plan_code, 20).toUpperCase();
    const action = sanitize(body.action, 20);
    const now = nowIso();
    if (action === 'suspend') {
      for (const sub of s.subscriptions) {
        if (
          sub.artisan_id === artisanId &&
          (sub.status === 'active' || sub.status === 'pending')
        ) {
          sub.status = 'suspended';
          sub.updated_at = now;
        }
      }
      void persistStore(s);
      return { ok: true } as T;
    }
    const plan = s.plans.find((p) => p.code === planCode);
    if (!plan) throw new Error('Invalid plan code.');
    for (const sub of s.subscriptions) {
      if (sub.artisan_id === artisanId && sub.status === 'active') {
        sub.status = 'expired';
        sub.updated_at = now;
      }
    }
    s.subscriptions.push({
      id: makeUuid(),
      artisan_id: artisanId,
      plan_id: plan.id,
      status: 'active',
      starts_at: now,
      expires_at: addMonthsIso(plan.duration_months),
      created_at: now,
      updated_at: now,
    });
    void persistStore(s);
    return { ok: true } as T;
  }

  if (method === 'GET' && pathname === '/api/admin/professions') {
    const counts = new Map<number, number>();
    for (const a of s.artisans) {
      counts.set(a.profession_id, (counts.get(a.profession_id) || 0) + 1);
    }
    return {
      professions: s.professions
        .slice()
        .sort((a, b) => a.display_order - b.display_order || a.id - b.id)
        .map((p) => ({ ...p, artisan_count: counts.get(p.id) || 0 })),
    } as T;
  }

  if (method === 'POST' && pathname === '/api/admin/professions') {
    const nameAr = sanitize(body.name_ar, 80);
    const nameFr = sanitize(body.name_fr, 80);
    if (!nameAr || !nameFr) throw new Error('Arabic and French profession names are required.');
    const created = {
      id: s.nextProfessionId++,
      slug:
        sanitize(body.slug, 60)
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, '-') || `prof-${Date.now()}`,
      name_ar: nameAr,
      name_fr: nameFr,
      description_ar: sanitize(body.description_ar, 300),
      description_fr: sanitize(body.description_fr, 300),
      icon_key: sanitize(body.icon_key, 30) || 'wrench',
      display_order: 50,
      is_active: true,
    };
    s.professions.push(created);
    void persistStore(s);
    return { profession: created } as T;
  }

  const profMatch = /^\/api\/admin\/professions\/(\d+)$/.exec(pathname);
  if (profMatch) {
    const id = Number(profMatch[1]);
    if (method === 'PUT') {
      const prof = s.professions.find((p) => p.id === id);
      if (!prof) throw new Error('Profession not found.');
      prof.name_ar = sanitize(body.name_ar, 80) || prof.name_ar;
      prof.name_fr = sanitize(body.name_fr, 80) || prof.name_fr;
      prof.description_ar = sanitize(body.description_ar, 300);
      prof.description_fr = sanitize(body.description_fr, 300);
      prof.is_active = body.is_active === false ? false : true;
      void persistStore(s);
      return { profession: prof } as T;
    }
    if (method === 'DELETE') {
      if (s.artisans.some((a) => a.profession_id === id)) {
        throw new Error('Cannot delete a profession assigned to existing artisans.');
      }
      s.professions = s.professions.filter((p) => p.id !== id);
      void persistStore(s);
      return { ok: true } as T;
    }
  }

  if (method === 'GET' && pathname === '/api/admin/cities') {
    const regionMap = new Map(s.regions.map((r) => [r.id, r]));
    return {
      cities: s.cities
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
        .map(({ _regOrder: _unused, ...c }) => c),
    } as T;
  }

  if (method === 'POST' && pathname === '/api/admin/cities') {
    const regionId = Number(body.region_id);
    const nameAr = sanitize(body.name_ar, 80);
    const nameFr = sanitize(body.name_fr, 80);
    if (!regionId || !nameAr || !nameFr) {
      throw new Error('Region, Arabic name, and French name are required.');
    }
    const created = {
      id: s.nextCityId++,
      region_id: regionId,
      slug: `${nameFr.toLowerCase().replace(/[^a-z0-9-]/g, '-')}-${Date.now().toString(36).slice(-3)}`,
      name_ar: nameAr,
      name_fr: nameFr,
      is_featured: Boolean(body.is_featured),
      is_active: true,
    };
    s.cities.push(created);
    void persistStore(s);
    return { city: created } as T;
  }

  const cityMatch = /^\/api\/admin\/cities\/(\d+)$/.exec(pathname);
  if (cityMatch) {
    const id = Number(cityMatch[1]);
    if (method === 'PUT') {
      const city = s.cities.find((c) => c.id === id);
      if (!city) throw new Error('City not found.');
      city.region_id = Number(body.region_id) || city.region_id;
      city.name_ar = sanitize(body.name_ar, 80) || city.name_ar;
      city.name_fr = sanitize(body.name_fr, 80) || city.name_fr;
      city.is_featured = Boolean(body.is_featured);
      city.is_active = body.is_active === false ? false : true;
      void persistStore(s);
      return { city } as T;
    }
    if (method === 'DELETE') {
      if (s.artisans.some((a) => a.city_id === id)) {
        throw new Error('Cannot delete a city assigned to existing artisans.');
      }
      s.cities = s.cities.filter((c) => c.id !== id);
      void persistStore(s);
      return { ok: true } as T;
    }
  }

  if (method === 'GET' && pathname === '/api/admin/reviews') {
    const artisanMap = new Map(s.artisans.map((a) => [a.id, a.full_name]));
    return {
      reviews: s.reviews
        .slice()
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((rev) => ({ ...rev, artisan_name: artisanMap.get(rev.artisan_id) || '' })),
    } as T;
  }

  const adminReviewMatch = /^\/api\/admin\/reviews\/([^/]+)$/.exec(pathname);
  if (adminReviewMatch) {
    const id = decodeURIComponent(adminReviewMatch[1]);
    const rev = s.reviews.find((r) => r.id === id);
    if (!rev) throw new Error('Review not found.');
    if (method === 'PATCH') {
      rev.is_visible = Boolean(body.is_visible);
      recalculateArtisanRatingInStore(s, rev.artisan_id);
      void persistStore(s);
      return { ok: true } as T;
    }
    if (method === 'DELETE') {
      s.reviews = s.reviews.filter((r) => r.id !== id);
      recalculateArtisanRatingInStore(s, rev.artisan_id);
      void persistStore(s);
      return { ok: true } as T;
    }
  }

  if (method === 'GET' && pathname === '/api/admin/reports') {
    const artisanMap = new Map(s.artisans.map((a) => [a.id, a.full_name]));
    return {
      reports: s.reports
        .slice()
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .map((rep) => ({ ...rep, artisan_name: artisanMap.get(rep.artisan_id) || '' })),
    } as T;
  }

  const adminReportMatch = /^\/api\/admin\/reports\/([^/]+)$/.exec(pathname);
  if (method === 'PATCH' && adminReportMatch) {
    const id = decodeURIComponent(adminReportMatch[1]);
    const rep = s.reports.find((r) => r.id === id);
    if (rep) {
      rep.status = ['open', 'resolved', 'dismissed'].includes(String(body.status))
        ? (body.status as 'open' | 'resolved' | 'dismissed')
        : 'resolved';
      rep.admin_note = sanitize(body.admin_note, 300);
      rep.updated_at = nowIso();
      void persistStore(s);
    }
    return { ok: true } as T;
  }

  if (method === 'POST' && pathname === '/api/admin/banner-upload') {
    const dataUrl = typeof body.imageDataUrl === 'string' ? body.imageDataUrl : '';
    if (!dataUrl.startsWith('data:image/')) {
      throw new Error('Only JPEG, PNG, and WebP images are permitted.');
    }
    return { url: dataUrl } as T;
  }

  if (method === 'PUT' && pathname === '/api/admin/settings') {
    const current = { ...DEFAULT_HOMEPAGE_SETTINGS, ...s.settings };
    const next: HomepageSettings = {
      hero_title_ar: sanitize(body.hero_title_ar, 180) || current.hero_title_ar,
      hero_title_fr: sanitize(body.hero_title_fr, 180) || current.hero_title_fr,
      hero_subtitle_ar: sanitize(body.hero_subtitle_ar, 400) || current.hero_subtitle_ar,
      hero_subtitle_fr: sanitize(body.hero_subtitle_fr, 400) || current.hero_subtitle_fr,
      announcement_ar: sanitize(body.announcement_ar, 300) || current.announcement_ar,
      announcement_fr: sanitize(body.announcement_fr, 300) || current.announcement_fr,
      hero_image_url:
        typeof body.hero_image_url === 'string' && body.hero_image_url.trim()
          ? body.hero_image_url.trim()
          : current.hero_image_url,
      promo_banner_url:
        typeof body.promo_banner_url === 'string' && body.promo_banner_url.trim()
          ? body.promo_banner_url.trim()
          : current.promo_banner_url,
      bank_name: sanitize(body.bank_name, 100) || current.bank_name,
      bank_rib: sanitize(body.bank_rib, 60) || current.bank_rib,
      bank_holder: sanitize(body.bank_holder, 100) || current.bank_holder,
      support_phone: sanitize(body.support_phone, 30) || current.support_phone,
      support_whatsapp: sanitize(body.support_whatsapp, 30) || current.support_whatsapp,
      support_email: sanitize(body.support_email, 100) || current.support_email,
    };
    s.settings = next;
    void persistStore(s);
    return { settings: next } as T;
  }

  if (method === 'GET' && pathname === '/api/admin/export/payments') {
    const rows = s.payments
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((p) => enrichPayment(s, p));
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
    return ('\uFEFF' + lines.join('\n')) as unknown as T;
  }

  if (method === 'GET' && pathname === '/api/admin/export/artisans') {
    const mapped = getMappedArtisansFromStore(s);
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
    return ('\uFEFF' + lines.join('\n')) as unknown as T;
  }

  throw new Error(`Unsupported static API endpoint: ${method} ${pathname}`);
}
