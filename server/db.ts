import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_28_CRAFT_PHOTOS,
  DEFAULT_HOMEPAGE_SETTINGS,
  addMonthsIso,
  computeCompleteness,
  createEmptyStore,
  expireOutdatedSubscriptionsInStore,
  getFeaturedReviewsFromStore,
  getMappedArtisansFromStore,
  nowIso,
  recalculateArtisanRatingInStore,
  seedStoreData,
  type StoreData,
  type StoredAdminCredentials,
  type StoredArtisan,
  type StoredContactMessage,
  type StoredPayment,
  type StoredReport,
  type StoredSubscription,
  type StoredUser,
} from '../src/lib/marketplaceEngine.ts';
import type { Artisan, FeaturedReview } from '../src/types/marketplace.ts';

export {
  ALL_28_CRAFT_PHOTOS,
  DEFAULT_HOMEPAGE_SETTINGS,
  addMonthsIso,
  computeCompleteness,
  nowIso,
  type StoreData,
  type StoredAdminCredentials,
  type StoredArtisan,
  type StoredContactMessage,
  type StoredPayment,
  type StoredReport,
  type StoredSubscription,
  type StoredUser,
};

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'm3allem-store.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

export let store: StoreData = createEmptyStore();

export function saveStore(): void {
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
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
  seedStoreData(store);
  saveStore();
}

export function expireOutdatedSubscriptions(): void {
  if (expireOutdatedSubscriptionsInStore(store)) {
    saveStore();
  }
}

export function recalculateArtisanRating(artisanId: string): void {
  recalculateArtisanRatingInStore(store, artisanId);
}

export function getMappedArtisans(): Artisan[] {
  return getMappedArtisansFromStore(store);
}

export function getMappedArtisanById(id: string): Artisan | undefined {
  return getMappedArtisansFromStore(store).find((a) => a.id === id);
}

export function getFeaturedReviews(limit = 9): FeaturedReview[] {
  return getFeaturedReviewsFromStore(store, limit);
}
