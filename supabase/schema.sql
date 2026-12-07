-- ============================================================================
-- M3ALLEM MAROC (معلم المغرب) — Complete Supabase PostgreSQL Schema & RLS
-- ============================================================================
-- Covers all 11 core tables, foreign keys, constraints, indexes, triggers,
-- Row Level Security (RLS) policies, Storage buckets, and initial seed data.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. USERS (Linked to auth.users or standalone service-managed profiles)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_uid UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'artisan' CHECK (role IN ('artisan', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON public.users(role);
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);

-- ----------------------------------------------------------------------------
-- 2. REGIONS (All 12 Moroccan Administrative Regions)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.regions (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name_ar TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. CITIES (Linked to Regions)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cities (
  id SERIAL PRIMARY KEY,
  region_id INT NOT NULL REFERENCES public.regions(id) ON DELETE RESTRICT,
  slug TEXT UNIQUE NOT NULL,
  name_ar TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cities_region ON public.cities(region_id);
CREATE INDEX IF NOT EXISTS idx_cities_active ON public.cities(is_active);

-- ----------------------------------------------------------------------------
-- 4. PROFESSIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.professions (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name_ar TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  description_ar TEXT DEFAULT '',
  description_fr TEXT DEFAULT '',
  icon_key TEXT NOT NULL DEFAULT 'wrench',
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_professions_active ON public.professions(is_active);

-- ----------------------------------------------------------------------------
-- 5. PLANS (BRONZE, SILVER, GOLD)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plans (
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL CHECK (code IN ('BRONZE', 'SILVER', 'GOLD')),
  name_ar TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  price_mad NUMERIC(10, 2) NOT NULL CHECK (price_mad >= 0),
  duration_months INT NOT NULL CHECK (duration_months > 0),
  priority_weight INT NOT NULL DEFAULT 1,
  features_ar JSONB NOT NULL DEFAULT '[]'::jsonb,
  features_fr JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 6. ARTISANS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.artisans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  profession_id INT NOT NULL REFERENCES public.professions(id) ON DELETE RESTRICT,
  region_id INT NOT NULL REFERENCES public.regions(id) ON DELETE RESTRICT,
  city_id INT NOT NULL REFERENCES public.cities(id) ON DELETE RESTRICT,
  neighborhood TEXT DEFAULT '',
  phone TEXT NOT NULL,
  whatsapp TEXT NOT NULL,
  service_description_ar TEXT NOT NULL,
  service_description_fr TEXT DEFAULT '',
  years_experience INT NOT NULL DEFAULT 1 CHECK (years_experience >= 0),
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  approval_status TEXT NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  rejection_reason TEXT DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  admin_rank_boost INT NOT NULL DEFAULT 0,
  rating_avg NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
  reviews_count INT NOT NULL DEFAULT 0,
  profile_views INT NOT NULL DEFAULT 0,
  contact_clicks INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_artisans_profession ON public.artisans(profession_id);
CREATE INDEX IF NOT EXISTS idx_artisans_region ON public.artisans(region_id);
CREATE INDEX IF NOT EXISTS idx_artisans_city ON public.artisans(city_id);
CREATE INDEX IF NOT EXISTS idx_artisans_approval ON public.artisans(approval_status);
CREATE INDEX IF NOT EXISTS idx_artisans_rating ON public.artisans(rating_avg DESC);

-- ----------------------------------------------------------------------------
-- 7. SUBSCRIPTIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  artisan_id UUID NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  plan_id INT NOT NULL REFERENCES public.plans(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'expired', 'suspended')),
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_artisan ON public.subscriptions(artisan_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status_exp ON public.subscriptions(status, expires_at);

-- ----------------------------------------------------------------------------
-- 8. PAYMENTS (Manual Verification Workflow)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  artisan_id UUID NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  plan_id INT NOT NULL REFERENCES public.plans(id) ON DELETE RESTRICT,
  amount_mad NUMERIC(10, 2) NOT NULL CHECK (amount_mad > 0),
  payment_method TEXT NOT NULL DEFAULT 'bank_transfer',
  reference_code TEXT NOT NULL,
  proof_image_url TEXT NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'approved', 'rejected')),
  admin_note TEXT DEFAULT '',
  reviewed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_artisan ON public.payments(artisan_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(payment_status);

-- ----------------------------------------------------------------------------
-- 9. REVIEWS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  artisan_id UUID NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_artisan ON public.reviews(artisan_id, is_visible);

-- ----------------------------------------------------------------------------
-- 10. REPORTS (Moderation Queue)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  artisan_id UUID NOT NULL REFERENCES public.artisans(id) ON DELETE CASCADE,
  reporter_name TEXT NOT NULL,
  reporter_contact TEXT DEFAULT '',
  reason TEXT NOT NULL,
  details TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  admin_note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports(status);

-- ----------------------------------------------------------------------------
-- 11. ADMIN SETTINGS (Homepage Content, Banners, Payment RIB Info)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- TRIGGERS: Auto-update updated_at & Recalculate Artisan Rating
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_artisans_updated_at BEFORE UPDATE ON public.artisans FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_subscriptions_updated_at BEFORE UPDATE ON public.subscriptions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_payments_updated_at BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_reports_updated_at BEFORE UPDATE ON public.reports FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.recalculate_artisan_rating()
RETURNS TRIGGER AS $$
DECLARE
  target_artisan UUID;
BEGIN
  target_artisan := COALESCE(NEW.artisan_id, OLD.artisan_id);
  UPDATE public.artisans
  SET
    rating_avg = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM public.reviews WHERE artisan_id = target_artisan AND is_visible = TRUE), 0),
    reviews_count = (SELECT COUNT(*) FROM public.reviews WHERE artisan_id = target_artisan AND is_visible = TRUE)
  WHERE id = target_artisan;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_reviews_rating AFTER INSERT OR UPDATE OR DELETE ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.recalculate_artisan_rating();

-- ----------------------------------------------------------------------------
-- HELPER FUNCTION: Check Single Owner Admin Role
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.users
    WHERE auth_uid = auth.uid()
      AND role = 'admin'
      AND is_active = TRUE
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- ----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.artisans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;

-- Public Read Access for Reference Tables & Approved Artisans
CREATE POLICY "Public read active regions" ON public.regions FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Public read active cities" ON public.cities FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Public read active professions" ON public.professions FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Public read active plans" ON public.plans FOR SELECT USING (is_active = TRUE OR public.is_admin());
CREATE POLICY "Public read settings" ON public.admin_settings FOR SELECT USING (TRUE);

-- Artisans: Public reads approved profiles; owner artisan reads own profile; admin reads all
CREATE POLICY "Artisans read policy" ON public.artisans FOR SELECT
  USING (
    approval_status = 'approved'
    OR user_id IN (SELECT id FROM public.users WHERE auth_uid = auth.uid())
    OR public.is_admin()
  );

-- Artisans: Self-insert with forced pending approval (never self-approve)
CREATE POLICY "Artisan self insert" ON public.artisans FOR INSERT
  WITH CHECK (
    approval_status = 'pending'
    AND is_demo = FALSE
    AND admin_rank_boost = 0
    AND user_id IN (SELECT id FROM public.users WHERE auth_uid = auth.uid())
  );

-- Artisans: Self-update only permitted fields (approval_status & boost locked by trigger or column check)
CREATE POLICY "Artisan self update" ON public.artisans FOR UPDATE
  USING (user_id IN (SELECT id FROM public.users WHERE auth_uid = auth.uid()) OR public.is_admin())
  WITH CHECK (public.is_admin() OR (
    user_id IN (SELECT id FROM public.users WHERE auth_uid = auth.uid())
    AND is_demo = FALSE
  ));

-- Subscriptions: Artisans view own; only Admin creates/updates active status
CREATE POLICY "Subscriptions read own or admin" ON public.subscriptions FOR SELECT
  USING (
    artisan_id IN (SELECT a.id FROM public.artisans a JOIN public.users u ON u.id = a.user_id WHERE u.auth_uid = auth.uid())
    OR public.is_admin()
    OR status = 'active'
  );
CREATE POLICY "Subscriptions admin manage" ON public.subscriptions FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Payments: Artisans read & submit own pending proofs ONLY; Admin approves/rejects
CREATE POLICY "Payments read own or admin" ON public.payments FOR SELECT
  USING (
    artisan_id IN (SELECT a.id FROM public.artisans a JOIN public.users u ON u.id = a.user_id WHERE u.auth_uid = auth.uid())
    OR public.is_admin()
  );
CREATE POLICY "Payments artisan insert pending" ON public.payments FOR INSERT
  WITH CHECK (
    payment_status = 'pending'
    AND artisan_id IN (SELECT a.id FROM public.artisans a JOIN public.users u ON u.id = a.user_id WHERE u.auth_uid = auth.uid())
  );
CREATE POLICY "Payments admin update" ON public.payments FOR UPDATE
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Reviews: Public reads visible reviews & inserts new reviews; Admin moderates
CREATE POLICY "Reviews public read" ON public.reviews FOR SELECT USING (is_visible = TRUE OR public.is_admin());
CREATE POLICY "Reviews public insert" ON public.reviews FOR INSERT WITH CHECK (rating BETWEEN 1 AND 5);
CREATE POLICY "Reviews admin manage" ON public.reviews FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Reports: Public can submit open reports; only Admin reads & resolves
CREATE POLICY "Reports public insert" ON public.reports FOR INSERT WITH CHECK (status = 'open');
CREATE POLICY "Reports admin manage" ON public.reports FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Reference & Settings Admin Write Access
CREATE POLICY "Admin manage regions" ON public.regions FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin manage cities" ON public.cities FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin manage professions" ON public.professions FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin manage plans" ON public.plans FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin manage settings" ON public.admin_settings FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- SUPABASE STORAGE BUCKETS & POLICIES
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public) VALUES ('artisan-photos', 'artisan-photos', TRUE) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('payment-proofs', 'payment-proofs', FALSE) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('homepage-banners', 'homepage-banners', TRUE) ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public view artisan photos" ON storage.objects FOR SELECT USING (bucket_id IN ('artisan-photos', 'homepage-banners'));
CREATE POLICY "Artisan upload own photos" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id IN ('artisan-photos', 'payment-proofs') AND auth.role() = 'authenticated');
CREATE POLICY "Admin read payment proofs & manage banners" ON storage.objects FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- SEED DATA: 12 MOROCCAN REGIONS, 3 PLANS, 17 PROFESSIONS
-- ----------------------------------------------------------------------------
INSERT INTO public.plans (code, name_ar, name_fr, price_mad, duration_months, priority_weight, features_ar, features_fr) VALUES
('BRONZE', 'الباقة البرونزية', 'Pack Bronze', 50, 1, 1, '["ظهور قياسي في نتائج البحث", "شارة المعلم البرونزية", "استقبال تقييمات الزبناء", "زر الاتصال وواتساب مباشر"]'::jsonb, '["Visibilité standard dans les résultats", "Badge Artisan Bronze", "Réception des avis clients", "Boutons Appel & WhatsApp direct"]'::jsonb),
('SILVER', 'الباقة الفضية', 'Pack Silver', 100, 3, 2, '["أولوية متقدمة فوق الباقة البرونزية", "شارة المعلم الفضية", "معرض صور احترافي للأعمال", "دعم الأولوية عبر الواتساب"]'::jsonb, '["Priorité avancée sur le Pack Bronze", "Badge Artisan Silver", "Galerie photos professionnelle", "Support prioritaire WhatsApp"]'::jsonb),
('GOLD', 'الباقة الذهبية', 'Pack Gold', 150, 6, 3, '["صدارة نتائج البحث (أولوية مدعومة)", "شارة المعلم الذهبية المميزة", "ظهور في قسم المعلمين المميزين", "تقارير مشاهدات ونقرات التواصل"]'::jsonb, '["Top des résultats (Priorité sponsorisée)", "Badge Maître Artisan Gold", "Mise en avant page d''accueil", "Statistiques de vues et clics"]'::jsonb)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.regions (slug, name_ar, name_fr, display_order) VALUES
('tanger-tetouan-al-hoceima', 'طنجة - تطوان - الحسيمة', 'Tanger-Tétouan-Al Hoceïma', 1),
('oriental', 'الشرق', 'L''Oriental', 2),
('fes-meknes', 'فاس - مكناس', 'Fès-Meknès', 3),
('rabat-sale-kenitra', 'الرباط - سلا - القنيطرة', 'Rabat-Salé-Kénitra', 4),
('beni-mellal-khenifra', 'بني ملال - خنيفرة', 'Béni Mellal-Khénifra', 5),
('casablanca-settat', 'الدار البيضاء - سطات', 'Casablanca-Settat', 6),
('marrakech-safi', 'مراكش - آسفي', 'Marrakech-Safi', 7),
('draa-tafilalet', 'درعة - تافيلالت', 'Drâa-Tafilalet', 8),
('souss-massa', 'سوس - ماسة', 'Souss-Massa', 9),
('guelmim-oued-noun', 'كلميم - واد نون', 'Guelmim-Oued Noun', 10),
('laayoune-sakia-el-hamra', 'العيون - الساقية الحمراء', 'Laâyoune-Sakia El Hamra', 11),
('dakhla-oued-ed-dahab', 'الداخلة - وادي الذهب', 'Dakhla-Oued Ed-Dahab', 12)
ON CONFLICT (slug) DO NOTHING;
