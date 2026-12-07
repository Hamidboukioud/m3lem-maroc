export type Language = 'ar' | 'fr';

export type PlanCode = 'BRONZE' | 'SILVER' | 'GOLD' | 'NONE';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type SubscriptionStatus = 'pending' | 'active' | 'expired' | 'suspended';

export type PaymentStatus = 'pending' | 'approved' | 'rejected';

export interface Region {
  id: number;
  slug: string;
  name_ar: string;
  name_fr: string;
  display_order: number;
  is_active: boolean;
}

export interface City {
  id: number;
  region_id: number;
  region_name_ar?: string;
  region_name_fr?: string;
  slug: string;
  name_ar: string;
  name_fr: string;
  is_featured: boolean;
  is_active: boolean;
  artisan_count?: number;
}

export interface Profession {
  id: number;
  slug: string;
  name_ar: string;
  name_fr: string;
  description_ar: string;
  description_fr: string;
  icon_key: string;
  display_order: number;
  is_active: boolean;
  artisan_count?: number;
}

export interface Plan {
  id: number;
  code: 'BRONZE' | 'SILVER' | 'GOLD';
  name_ar: string;
  name_fr: string;
  price_mad: number;
  duration_months: number;
  priority_weight: number;
  features_ar: string[];
  features_fr: string[];
  is_active: boolean;
}

export interface Artisan {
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
  photos: string[];
  approval_status: ApprovalStatus;
  rejection_reason?: string;
  is_demo: boolean;
  admin_rank_boost: number;
  rating_avg: number;
  reviews_count: number;
  profile_views: number;
  contact_clicks: number;
  completeness_score: number;
  active_plan: PlanCode;
  subscription_status: SubscriptionStatus | 'none';
  subscription_starts_at: string | null;
  subscription_expires_at: string | null;
  is_sponsored: boolean;
  latest_review?: {
    author_name: string;
    rating: number;
    comment: string;
  } | null;
  created_at: string;
  updated_at: string;
}

export interface FeaturedReview {
  id: string;
  artisan_id: string;
  artisan_name: string;
  profession_name_ar: string;
  profession_name_fr: string;
  city_name_ar: string;
  city_name_fr: string;
  author_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface Review {
  id: string;
  artisan_id: string;
  artisan_name?: string;
  author_name: string;
  rating: number;
  comment: string;
  is_visible: boolean;
  created_at: string;
}

export interface PaymentRecord {
  id: string;
  artisan_id: string;
  artisan_name?: string;
  artisan_phone?: string;
  subscription_id: string | null;
  plan_id: number;
  plan_code: 'BRONZE' | 'SILVER' | 'GOLD';
  plan_name_ar?: string;
  plan_name_fr?: string;
  amount_mad: number;
  payment_method: string;
  reference_code: string;
  proof_image_url: string;
  payment_status: PaymentStatus;
  admin_note: string;
  reviewed_at: string | null;
  created_at: string;
}

export interface ReportRecord {
  id: string;
  artisan_id: string;
  artisan_name?: string;
  reporter_name: string;
  reporter_contact: string;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  admin_note: string;
  created_at: string;
}

export interface HomepageSettings {
  hero_title_ar: string;
  hero_title_fr: string;
  hero_subtitle_ar: string;
  hero_subtitle_fr: string;
  announcement_ar: string;
  announcement_fr: string;
  hero_image_url: string;
  promo_banner_url: string;
  bank_name: string;
  bank_rib: string;
  bank_holder: string;
  support_phone: string;
  support_whatsapp: string;
  support_email: string;
}

export interface AuthSession {
  token: string;
  role: 'artisan' | 'admin';
  user: {
    id: string;
    username: string | null;
    email: string;
    full_name: string;
  };
}
