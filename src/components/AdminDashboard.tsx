import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BarChart3,
  Briefcase,
  Check,
  CreditCard,
  Download,
  Flag,
  Layout,
  Lock,
  LogOut,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { apiFetch, readFileAsDataUrl } from '../lib/api';
import type {
  Artisan,
  AuthSession,
  City,
  HomepageSettings,
  Language,
  PaymentRecord,
  Profession,
  Region,
  ReportRecord,
  Review,
} from '../types/marketplace';
import { ConfirmDialog } from './Toast';

type AdminTab =
  | 'overview'
  | 'artisans'
  | 'payments'
  | 'professions'
  | 'cities'
  | 'moderation'
  | 'settings';

export function AdminDashboard({
  lang,
  session,
  regions,
  settings,
  onLoginSuccess,
  onLogout,
  onNotify,
  onRefreshPublic,
}: {
  lang: Language;
  session: AuthSession | null;
  regions: Region[];
  settings: HomepageSettings;
  onLoginSuccess: (nextSession: AuthSession) => void;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
  onRefreshPublic: () => void;
}) {
  // Auth state
  const [adminStatus, setAdminStatus] = useState<{
    ownerUsername: string;
    needsBootstrap: boolean;
    envConfigured: boolean;
  } | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Admin data state
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState({
    totalArtisans: 0,
    realArtisans: 0,
    demoArtisans: 0,
    pendingArtisans: 0,
    activeSubscriptions: 0,
    pendingPayments: 0,
    totalRevenueMad: 0,
    openReports: 0,
  });
  const [contactMessages, setContactMessages] = useState<
    Array<{
      id: string;
      full_name: string;
      email_or_phone: string;
      subject: string;
      message: string;
      created_at: string;
    }>
  >([]);
  const [artisans, setArtisans] = useState<Artisan[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [professions, setProfessions] = useState<Profession[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);

  // Search/filter inside Admin Artisans
  const [artisanQuery, setArtisanQuery] = useState('');
  const [artisanModalOpen, setArtisanModalOpen] = useState(false);
  const [editingArtisan, setEditingArtisan] = useState<Artisan | null>(null);

  // Artisan create/edit fields
  const [formName, setFormName] = useState('');
  const [formProfId, setFormProfId] = useState(1);
  const [formCityId, setFormCityId] = useState(1);
  const [formNeighborhood, setFormNeighborhood] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formWhatsapp, setFormWhatsapp] = useState('');
  const [formDescAr, setFormDescAr] = useState('');
  const [formDescFr, setFormDescFr] = useState('');
  const [formApproval, setFormApproval] = useState<'pending' | 'approved' | 'rejected'>(
    'approved'
  );
  const [formBoost, setFormBoost] = useState(0);
  const [formIsDemo, setFormIsDemo] = useState(false);
  const [formPlanCode, setFormPlanCode] = useState<'NONE' | 'BRONZE' | 'SILVER' | 'GOLD'>('NONE');

  // Profession form
  const [newProfAr, setNewProfAr] = useState('');
  const [newProfFr, setNewProfFr] = useState('');
  const [newProfDescAr, setNewProfDescAr] = useState('');
  const [newProfDescFr, setNewProfDescFr] = useState('');

  // City form
  const [newCityRegionId, setNewCityRegionId] = useState(regions[0]?.id || 1);
  const [newCityAr, setNewCityAr] = useState('');
  const [newCityFr, setNewCityFr] = useState('');

  // Homepage settings form
  const [settingsForm, setSettingsForm] = useState<HomepageSettings>(settings);
  const [proofPreviewUrl, setProofPreviewUrl] = useState<string | null>(null);

  // Confirm Dialog
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({ open: false, title: '', message: '', onConfirm: () => {} });

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  useEffect(() => {
    if (!session || session.role !== 'admin') {
      apiFetch<{
        ownerUsername: string;
        needsBootstrap: boolean;
        envConfigured: boolean;
      }>('/api/admin/status')
        .then((res) => {
          setAdminStatus(res);
          setUsername(res.ownerUsername);
        })
        .catch(() => {});
    }
  }, [session?.role]);

  const loadAdminWorkspace = async (token: string) => {
    try {
      const [ov, art, pay, prof, cty, rev, rep] = await Promise.all([
        apiFetch<{ stats: typeof stats; contactMessages: typeof contactMessages }>(
          '/api/admin/overview',
          { token }
        ),
        apiFetch<{ artisans: Artisan[] }>('/api/admin/artisans', { token }),
        apiFetch<{ payments: PaymentRecord[] }>('/api/admin/payments', { token }),
        apiFetch<{ professions: Profession[] }>('/api/admin/professions', { token }),
        apiFetch<{ cities: City[] }>('/api/admin/cities', { token }),
        apiFetch<{ reviews: Review[] }>('/api/admin/reviews', { token }),
        apiFetch<{ reports: ReportRecord[] }>('/api/admin/reports', { token }),
      ]);
      setStats(ov.stats);
      setContactMessages(ov.contactMessages);
      setArtisans(art.artisans);
      setPayments(pay.payments);
      setProfessions(prof.professions);
      setCities(cty.cities);
      setReviews(rev.reviews);
      setReports(rep.reports);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load admin data');
    }
  };

  useEffect(() => {
    if (session?.role === 'admin') {
      loadAdminWorkspace(session.token);
    }
  }, [session?.token, session?.role]);

  const handleAdminAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminStatus) return;
    setAuthBusy(true);
    try {
      if (adminStatus.needsBootstrap) {
        if (password !== confirmPassword) {
          throw new Error(
            lang === 'ar' ? 'كلمتا المرور غير متطابقتين.' : 'Les mots de passe diffèrent.'
          );
        }
        const res = await apiFetch<AuthSession>('/api/admin/bootstrap', {
          method: 'POST',
          body: { username, password },
        });
        onLoginSuccess(res);
        onNotify(
          'success',
          lang === 'ar'
            ? 'تم تأمين حساب المالك وتفعيل الجلسة.'
            : 'Compte propriétaire configuré et connecté.'
        );
      } else {
        const res = await apiFetch<AuthSession>('/api/admin/login', {
          method: 'POST',
          body: { username, password },
        });
        onLoginSuccess(res);
        onNotify(
          'success',
          lang === 'ar' ? 'تم تسجيل دخول الإدارة بنجاح.' : 'Connexion admin réussie.'
        );
      }
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const openCreateArtisanModal = () => {
    setEditingArtisan(null);
    setFormName('');
    setFormProfId(professions[0]?.id || 1);
    setFormCityId(cities[0]?.id || 1);
    setFormNeighborhood('');
    setFormPhone('+2126');
    setFormWhatsapp('+2126');
    setFormDescAr('');
    setFormDescFr('');
    setFormApproval('approved');
    setFormBoost(0);
    setFormIsDemo(false);
    setFormPlanCode('NONE');
    setArtisanModalOpen(true);
  };

  const openEditArtisanModal = (art: Artisan) => {
    setEditingArtisan(art);
    setFormName(art.full_name);
    setFormProfId(art.profession_id);
    setFormCityId(art.city_id);
    setFormNeighborhood(art.neighborhood);
    setFormPhone(art.phone);
    setFormWhatsapp(art.whatsapp);
    setFormDescAr(art.service_description_ar);
    setFormDescFr(art.service_description_fr);
    setFormApproval(art.approval_status);
    setFormBoost(art.admin_rank_boost);
    setFormIsDemo(art.is_demo);
    setFormPlanCode(art.active_plan);
    setArtisanModalOpen(true);
  };

  const handleSaveArtisanModal = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    try {
      if (editingArtisan) {
        await apiFetch(`/api/admin/artisans/${editingArtisan.id}`, {
          method: 'PUT',
          token: session.token,
          body: {
            full_name: formName,
            profession_id: formProfId,
            city_id: formCityId,
            neighborhood: formNeighborhood,
            phone: formPhone,
            whatsapp: formWhatsapp,
            service_description_ar: formDescAr,
            service_description_fr: formDescFr,
            approval_status: formApproval,
            admin_rank_boost: formBoost,
            is_demo: formIsDemo,
          },
        });
      } else {
        await apiFetch('/api/admin/artisans', {
          method: 'POST',
          token: session.token,
          body: {
            full_name: formName,
            profession_id: formProfId,
            city_id: formCityId,
            neighborhood: formNeighborhood,
            phone: formPhone,
            whatsapp: formWhatsapp,
            service_description_ar: formDescAr,
            service_description_fr: formDescFr,
            approval_status: formApproval,
            is_demo: formIsDemo,
            plan_code: formPlanCode,
          },
        });
      }
      setArtisanModalOpen(false);
      await loadAdminWorkspace(session.token);
      onRefreshPublic();
      onNotify('success', lang === 'ar' ? 'تم حفظ ملف الحرفي.' : 'Artisan enregistré.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleQuickApproval = async (
    art: Artisan,
    status: 'approved' | 'rejected'
  ) => {
    if (!session) return;
    try {
      await apiFetch(`/api/admin/artisans/${art.id}`, {
        method: 'PUT',
        token: session.token,
        body: {
          full_name: art.full_name,
          profession_id: art.profession_id,
          city_id: art.city_id,
          neighborhood: art.neighborhood,
          phone: art.phone,
          whatsapp: art.whatsapp,
          service_description_ar: art.service_description_ar,
          service_description_fr: art.service_description_fr,
          approval_status: status,
          admin_rank_boost: art.admin_rank_boost,
          is_demo: art.is_demo,
        },
      });
      await loadAdminWorkspace(session.token);
      onRefreshPublic();
      onNotify(
        'success',
        status === 'approved'
          ? lang === 'ar'
            ? 'تمت الموافقة ونشر الملف.'
            : 'Profil approuvé et publié.'
          : lang === 'ar'
          ? 'تم رفض الملف.'
          : 'Profil refusé.'
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleChangeArtisanSubscription = async (
    artisanId: string,
    planCode: string,
    action: 'activate' | 'suspend'
  ) => {
    if (!session) return;
    try {
      await apiFetch(`/api/admin/subscriptions/${artisanId}`, {
        method: 'POST',
        token: session.token,
        body: { plan_code: planCode, action },
      });
      await loadAdminWorkspace(session.token);
      onRefreshPublic();
      onNotify(
        'success',
        lang === 'ar' ? 'تم تحديث الاشتراك بنجاح.' : 'Abonnement mis à jour.'
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Subscription update failed');
    }
  };

  const handleApprovePayment = async (paymentId: string) => {
    if (!session) return;
    try {
      await apiFetch(`/api/admin/payments/${paymentId}/approve`, {
        method: 'POST',
        token: session.token,
        body: { admin_note: 'Verified and activated by admin' },
      });
      await loadAdminWorkspace(session.token);
      onRefreshPublic();
      onNotify(
        'success',
        lang === 'ar'
          ? 'تم تأكيد الأداء وتفعيل الاشتراك.'
          : 'Paiement approuvé et abonnement activé.'
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Approval failed');
    }
  };

  const handleRejectPayment = async (paymentId: string) => {
    if (!session) return;
    try {
      await apiFetch(`/api/admin/payments/${paymentId}/reject`, {
        method: 'POST',
        token: session.token,
        body: { admin_note: 'Receipt could not be verified' },
      });
      await loadAdminWorkspace(session.token);
      onNotify('success', lang === 'ar' ? 'تم رفض الوصل.' : 'Paiement refusé.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Rejection failed');
    }
  };

  const handleExportCsv = async (type: 'artisans' | 'payments') => {
    if (!session) return;
    try {
      const res = await fetch(`/api/admin/export/${type}`, {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `m3allem-${type}-report.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'CSV export failed');
    }
  };

  const handleCreateProfession = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    try {
      await apiFetch('/api/admin/professions', {
        method: 'POST',
        token: session.token,
        body: {
          name_ar: newProfAr,
          name_fr: newProfFr,
          description_ar: newProfDescAr,
          description_fr: newProfDescFr,
        },
      });
      setNewProfAr('');
      setNewProfFr('');
      setNewProfDescAr('');
      setNewProfDescFr('');
      await loadAdminWorkspace(session.token);
      onRefreshPublic();
      onNotify('success', lang === 'ar' ? 'تمت إضافة الحرفة.' : 'Métier ajouté.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to create profession');
    }
  };

  const handleToggleProfession = async (prof: Profession) => {
    if (!session) return;
    try {
      await apiFetch(`/api/admin/professions/${prof.id}`, {
        method: 'PUT',
        token: session.token,
        body: {
          name_ar: prof.name_ar,
          name_fr: prof.name_fr,
          description_ar: prof.description_ar,
          description_fr: prof.description_fr,
          is_active: !prof.is_active,
        },
      });
      await loadAdminWorkspace(session.token);
      onRefreshPublic();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update profession');
    }
  };

  const handleCreateCity = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    try {
      await apiFetch('/api/admin/cities', {
        method: 'POST',
        token: session.token,
        body: {
          region_id: newCityRegionId,
          name_ar: newCityAr,
          name_fr: newCityFr,
        },
      });
      setNewCityAr('');
      setNewCityFr('');
      await loadAdminWorkspace(session.token);
      onRefreshPublic();
      onNotify('success', lang === 'ar' ? 'تمت إضافة المدينة.' : 'Ville ajoutée.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to create city');
    }
  };

  const handleToggleCity = async (city: City) => {
    if (!session) return;
    try {
      await apiFetch(`/api/admin/cities/${city.id}`, {
        method: 'PUT',
        token: session.token,
        body: {
          region_id: city.region_id,
          name_ar: city.name_ar,
          name_fr: city.name_fr,
          is_featured: city.is_featured,
          is_active: !city.is_active,
        },
      });
      await loadAdminWorkspace(session.token);
      onRefreshPublic();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update city');
    }
  };

  const handleBannerUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    field: 'hero_image_url' | 'promo_banner_url'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !session) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await apiFetch<{ url: string }>('/api/admin/banner-upload', {
        method: 'POST',
        token: session.token,
        body: { imageDataUrl: dataUrl },
      });
      setSettingsForm((prev) => ({ ...prev, [field]: res.url }));
      onNotify('success', lang === 'ar' ? 'تم رفع الصورة.' : 'Bannière téléversée.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Banner upload failed');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        token: session.token,
        body: settingsForm,
      });
      onRefreshPublic();
      onNotify('success', lang === 'ar' ? 'تم حفظ إعدادات المنصة.' : 'Paramètres enregistrés.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save settings');
    }
  };

  // Unauthenticated Admin View
  if (!session || session.role !== 'admin') {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-[#E6E2D8] rounded-2xl p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0B3B2B] text-[#D4AF37] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[#1A1F1D]">
                {adminStatus?.needsBootstrap
                  ? lang === 'ar'
                    ? 'تفعيل حساب المالك الوحيد'
                    : 'Activer le compte propriétaire'
                  : lang === 'ar'
                  ? 'لوحة الإدارة المحمية'
                  : 'Administration M3ALLEM MAROC'}
              </h1>
              <p className="text-xs text-neutral-500">
                {lang === 'ar'
                  ? 'دخول خاص بالمالك فقط — المصادقة على الخادم'
                  : 'Accès propriétaire unique vérifié côté serveur'}
              </p>
            </div>
          </div>

          {adminStatus?.needsBootstrap && (
            <div className="bg-[#FAF9F6] border border-[#C6973F]/40 rounded-lg p-3.5 text-xs text-[#6F5014] leading-relaxed">
              {lang === 'ar'
                ? 'أول تشغيل: لم يتم تعيين متغير ADMIN_PASSCODE بعد. قم بتعيين كلمة المرور الخاصة بحساب المالك لمرة واحدة.'
                : 'Premier lancement : définissez le mot de passe du compte propriétaire unique (ADMIN_PASSCODE non défini).'}
            </div>
          )}

          <form onSubmit={handleAdminAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">
                {lang === 'ar' ? 'اسم المستخدم' : "Nom d'utilisateur"}
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg font-mono-num"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">
                {lang === 'ar' ? 'كلمة المرور' : 'Mot de passe'}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg"
              />
            </div>

            {adminStatus?.needsBootstrap && (
              <div>
                <label className="block text-xs font-semibold text-neutral-600 mb-1">
                  {lang === 'ar' ? 'تأكيد كلمة المرور' : 'Confirmer le mot de passe'}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 px-4 text-sm font-bold text-white bg-[#0B3B2B] hover:bg-[#082A1E] rounded-lg cursor-pointer"
            >
              {authBusy
                ? '...'
                : adminStatus?.needsBootstrap
                ? lang === 'ar'
                  ? 'حفظ كلمة المرور والدخول'
                  : 'Enregistrer et ouvrir'
                : lang === 'ar'
                ? 'تسجيل دخول المالك'
                : 'Connexion Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredArtisans = artisans.filter((a) => {
    if (!artisanQuery.trim()) return true;
    const q = artisanQuery.toLowerCase();
    return (
      a.full_name.toLowerCase().includes(q) ||
      a.city_name_fr.toLowerCase().includes(q) ||
      a.city_name_ar.includes(q) ||
      a.profession_name_fr.toLowerCase().includes(q) ||
      a.profession_name_ar.includes(q)
    );
  });

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof BarChart3 }> = [
    { id: 'overview', label: lang === 'ar' ? 'الإحصائيات والتقارير' : 'Analytiques', icon: BarChart3 },
    { id: 'artisans', label: `${lang === 'ar' ? 'الحرفيون' : 'Artisans'} (${artisans.length})`, icon: Users },
    {
      id: 'payments',
      label: `${lang === 'ar' ? 'الأداءات والاشتراكات' : 'Paiements'} (${stats.pendingPayments})`,
      icon: CreditCard,
    },
    { id: 'professions', label: lang === 'ar' ? 'الحرف' : 'Métiers', icon: Briefcase },
    { id: 'cities', label: lang === 'ar' ? 'المدن والجهات' : 'Villes', icon: MapPin },
    {
      id: 'moderation',
      label: `${lang === 'ar' ? 'التقييمات والتبليغات' : 'Modération'} (${stats.openReports})`,
      icon: Flag,
    },
    { id: 'settings', label: lang === 'ar' ? 'محتوى الموقع والبنك' : 'Contenu & Banque', icon: Layout },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Admin Top Header */}
      <div className="bg-[#082A1E] text-white rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-6 h-6 text-[#D4AF37]" />
          <div>
            <h1 className="text-xl font-extrabold">
              {lang === 'ar' ? 'لوحة تحكم المالك' : 'Tableau de bord Administrateur'}
            </h1>
            <p className="text-xs text-white/75 font-mono-num">
              Owner: {session.user.username}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleExportCsv('artisans')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-white/10 hover:bg-white/20 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>{lang === 'ar' ? 'تصدير الحرفيين CSV' : 'Export Artisans CSV'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportCsv('payments')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-white/10 hover:bg-white/20 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>{lang === 'ar' ? 'تصدير الأداءات CSV' : 'Export Paiements CSV'}</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-red-700/80 hover:bg-red-700 rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'خروج' : 'Quitter'}</span>
          </button>
        </div>
      </div>

      {/* Workspace Sidebar + Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 bg-white border border-[#E6E2D8] rounded-xl p-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'bg-[#0B3B2B] text-white'
                    : 'text-neutral-700 hover:bg-[#FAF9F6]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-9 space-y-6">
          {/* TAB: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {[
                  {
                    label: lang === 'ar' ? 'إجمالي الحرفيين' : 'Total Artisans',
                    val: `${stats.totalArtisans} (${stats.realArtisans} Real / ${stats.demoArtisans} Demo)`,
                  },
                  {
                    label: lang === 'ar' ? 'الاشتراكات النشطة' : 'Abonnements Actifs',
                    val: String(stats.activeSubscriptions),
                  },
                  {
                    label: lang === 'ar' ? 'طلبات الأداء المعلقة' : 'Paiements en attente',
                    val: String(stats.pendingPayments),
                  },
                  {
                    label: lang === 'ar' ? 'إجمالي المداخيل' : 'Revenus Confirmés',
                    val: `${stats.totalRevenueMad} MAD`,
                  },
                  {
                    label: lang === 'ar' ? 'ملفات بانتظار الموافقة' : 'Profils en attente',
                    val: String(stats.pendingArtisans),
                  },
                  {
                    label: lang === 'ar' ? 'التبليغات المفتوحة' : 'Signalements ouverts',
                    val: String(stats.openReports),
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-white border border-[#E6E2D8] rounded-xl p-5"
                  >
                    <div className="text-xs text-neutral-500 font-semibold">{kpi.label}</div>
                    <div className="text-xl font-extrabold font-mono-num text-[#0B3B2B] mt-2">
                      {kpi.val}
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-[#1A1F1D]">
                  {lang === 'ar' ? 'رسائل الزوار والشركات' : 'Messages de contact reçus'}
                </h2>
                {contactMessages.length === 0 ? (
                  <p className="text-sm text-neutral-500">
                    {lang === 'ar' ? 'لا توجد رسائل جديدة.' : 'Aucun message reçu.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {contactMessages.map((m) => (
                      <div key={m.id} className="border border-[#E6E2D8] rounded-lg p-4 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                          <span>
                            {m.full_name} · <span className="font-mono-num text-xs">{m.email_or_phone}</span>
                          </span>
                          <span className="text-xs text-neutral-400 font-mono-num">
                            {m.created_at.slice(0, 10)}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-[#0B3B2B] mt-1">{m.subject}</div>
                        <p className="text-xs text-neutral-600 mt-1">{m.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: ARTISANS */}
          {activeTab === 'artisans' && (
            <div className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <input
                  type="text"
                  value={artisanQuery}
                  onChange={(e) => setArtisanQuery(e.target.value)}
                  placeholder={lang === 'ar' ? 'ابحث باسم المعلم أو المدينة...' : 'Filtrer par nom, ville...'}
                  className="px-3.5 py-2 text-sm border border-[#E6E2D8] rounded-lg w-full sm:w-72"
                />
                <button
                  type="button"
                  onClick={openCreateArtisanModal}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0B3B2B] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'إضافة معلم يدوياً' : 'Ajouter un artisan'}</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-start border-collapse">
                  <thead>
                    <tr className="border-b border-[#E6E2D8] text-neutral-500">
                      <th className="py-2.5 px-2 text-start">{lang === 'ar' ? 'الاسم' : 'Nom'}</th>
                      <th className="py-2.5 px-2 text-start">{lang === 'ar' ? 'الحرفة والمدينة' : 'Métier / Ville'}</th>
                      <th className="py-2.5 px-2 text-start">{lang === 'ar' ? 'الباقة' : 'Pack'}</th>
                      <th className="py-2.5 px-2 text-start">{lang === 'ar' ? 'الحالة' : 'Statut'}</th>
                      <th className="py-2.5 px-2 text-end">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredArtisans.map((art) => (
                      <tr key={art.id} className="border-b border-[#E6E2D8]/60 hover:bg-[#FAF9F6]">
                        <td className="py-3 px-2 font-bold">
                          <div>{art.full_name}</div>
                          <div className="text-[11px] text-neutral-500 font-mono-num">
                            {art.phone} {art.is_demo ? '· DEMO' : ''}
                          </div>
                        </td>
                        <td className="py-3 px-2">
                          <div>{lang === 'ar' ? art.profession_name_ar : art.profession_name_fr}</div>
                          <div className="text-[11px] text-neutral-500">
                            {lang === 'ar' ? art.city_name_ar : art.city_name_fr}
                          </div>
                        </td>
                        <td className="py-3 px-2 font-mono-num">
                          <select
                            value={art.active_plan}
                            onChange={(e) => {
                              const next = e.target.value;
                              if (next === 'NONE') {
                                handleChangeArtisanSubscription(art.id, 'BRONZE', 'suspend');
                              } else {
                                handleChangeArtisanSubscription(art.id, next, 'activate');
                              }
                            }}
                            className="px-2 py-1 border border-[#E6E2D8] rounded bg-white text-[11px] font-bold"
                          >
                            <option value="NONE">NONE / Suspended</option>
                            <option value="BRONZE">BRONZE (1m)</option>
                            <option value="SILVER">SILVER (3m)</option>
                            <option value="GOLD">GOLD (6m)</option>
                          </select>
                        </td>
                        <td className="py-3 px-2">
                          <span
                            className={`font-bold ${
                              art.approval_status === 'approved'
                                ? 'text-[#0B3B2B]'
                                : art.approval_status === 'rejected'
                                ? 'text-red-700'
                                : 'text-[#9A7020]'
                            }`}
                          >
                            {art.approval_status}
                          </span>
                        </td>
                        <td className="py-3 px-2">
                          <div className="flex items-center justify-end gap-1.5">
                            {art.approval_status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() => handleQuickApproval(art, 'approved')}
                                className="p-1.5 rounded bg-[#0B3B2B]/10 text-[#0B3B2B] hover:bg-[#0B3B2B] hover:text-white cursor-pointer"
                                title="Approve"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {art.approval_status === 'pending' && (
                              <button
                                type="button"
                                onClick={() => handleQuickApproval(art, 'rejected')}
                                className="p-1.5 rounded bg-red-100 text-red-700 hover:bg-red-700 hover:text-white cursor-pointer"
                                title="Reject"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEditArtisanModal(art)}
                              className="px-2.5 py-1 rounded border border-[#E6E2D8] hover:border-[#0B3B2B] font-semibold cursor-pointer"
                            >
                              {lang === 'ar' ? 'تعديل' : 'Éditer'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  open: true,
                                  title: lang === 'ar' ? 'حذف ملف الحرفي' : 'Supprimer artisan',
                                  message: `${art.full_name}`,
                                  onConfirm: async () => {
                                    setConfirmState((s) => ({ ...s, open: false }));
                                    await apiFetch(`/api/admin/artisans/${art.id}`, {
                                      method: 'DELETE',
                                      token: session.token,
                                    });
                                    await loadAdminWorkspace(session.token);
                                    onRefreshPublic();
                                  },
                                })
                              }
                              className="p-1.5 rounded text-red-700 hover:bg-red-50 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: PAYMENTS */}
          {activeTab === 'payments' && (
            <div className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#1A1F1D]">
                {lang === 'ar'
                  ? 'مراجعة وصولات الأداء وتفعيل الاشتراكات'
                  : 'Validation manuelle des paiements'}
              </h2>

              {payments.length === 0 ? (
                <p className="text-sm text-neutral-500 py-8 text-center">
                  {lang === 'ar' ? 'لا توجد طلبات أداء بعد.' : 'Aucune demande de paiement.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {payments.map((pay) => (
                    <div
                      key={pay.id}
                      className="border border-[#E6E2D8] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 text-sm">
                        <div className="font-bold">
                          {pay.artisan_name} ·{' '}
                          <span className="font-mono-num text-[#0B3B2B]">
                            {pay.plan_code} ({pay.amount_mad} MAD)
                          </span>
                        </div>
                        <div className="text-xs text-neutral-500 font-mono-num">
                          Ref: {pay.reference_code} · {pay.payment_method} ·{' '}
                          {pay.created_at.slice(0, 10)}
                        </div>
                        <button
                          type="button"
                          onClick={() => setProofPreviewUrl(pay.proof_image_url)}
                          className="text-xs font-bold text-[#9A7020] hover:underline cursor-pointer"
                        >
                          {lang === 'ar' ? 'معاينة صورة الوصل' : 'Voir le justificatif'}
                        </button>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-bold px-2.5 py-1 rounded bg-[#FAF9F6] border border-[#E6E2D8]">
                          {pay.payment_status}
                        </span>
                        {pay.payment_status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApprovePayment(pay.id)}
                              className="px-3 py-1.5 text-xs font-bold text-white bg-[#0B3B2B] hover:bg-[#082A1E] rounded-lg cursor-pointer"
                            >
                              {lang === 'ar' ? 'تأكيد وتفعيل' : 'Approuver'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRejectPayment(pay.id)}
                              className="px-3 py-1.5 text-xs font-bold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
                            >
                              {lang === 'ar' ? 'رفض' : 'Refuser'}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: PROFESSIONS */}
          {activeTab === 'professions' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateProfession}
                className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-4"
              >
                <h2 className="text-base font-bold">
                  {lang === 'ar' ? 'إضافة حرفة جديدة' : 'Ajouter un métier'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder={lang === 'ar' ? 'الاسم بالعربية' : 'Nom arabe'}
                    value={newProfAr}
                    onChange={(e) => setNewProfAr(e.target.value)}
                    className="px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
                  />
                  <input
                    type="text"
                    required
                    placeholder={lang === 'ar' ? 'الاسم بالفرنسية' : 'Nom français'}
                    value={newProfFr}
                    onChange={(e) => setNewProfFr(e.target.value)}
                    className="px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder={lang === 'ar' ? 'وصف مختصر بالعربية' : 'Description AR'}
                    value={newProfDescAr}
                    onChange={(e) => setNewProfDescAr(e.target.value)}
                    className="px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder={lang === 'ar' ? 'وصف مختصر بالفرنسية' : 'Description FR'}
                    value={newProfDescFr}
                    onChange={(e) => setNewProfDescFr(e.target.value)}
                    className="px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-[#0B3B2B] rounded-lg cursor-pointer"
                >
                  {lang === 'ar' ? 'إضافة الحرفة' : 'Créer le métier'}
                </button>
              </form>

              <div className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-3">
                {professions.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-4 py-2.5 border-b border-[#E6E2D8]/60 last:border-b-0 text-sm"
                  >
                    <div>
                      <span className="font-bold">{p.name_ar}</span> ·{' '}
                      <span className="text-neutral-600">{p.name_fr}</span>
                      <span className="text-xs font-mono-num text-neutral-400 ms-2">
                        ({p.artisan_count ?? 0})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleProfession(p)}
                        className={`px-3 py-1 text-xs font-bold rounded cursor-pointer ${
                          p.is_active
                            ? 'bg-[#0B3B2B]/10 text-[#0B3B2B]'
                            : 'bg-neutral-200 text-neutral-600'
                        }`}
                      >
                        {p.is_active
                          ? lang === 'ar'
                            ? 'مفعلة'
                            : 'Actif'
                          : lang === 'ar'
                          ? 'معطلة'
                          : 'Désactivé'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiFetch(`/api/admin/professions/${p.id}`, {
                              method: 'DELETE',
                              token: session.token,
                            });
                            await loadAdminWorkspace(session.token);
                            onRefreshPublic();
                          } catch (err) {
                            onNotify(
                              'error',
                              err instanceof Error ? err.message : 'Cannot delete profession'
                            );
                          }
                        }}
                        className="p-1.5 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: CITIES */}
          {activeTab === 'cities' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateCity}
                className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-4"
              >
                <h2 className="text-base font-bold">
                  {lang === 'ar' ? 'إضافة مدينة جديدة' : 'Ajouter une ville'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={newCityRegionId}
                    onChange={(e) => setNewCityRegionId(Number(e.target.value))}
                    className="px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg bg-white"
                  >
                    {regions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {lang === 'ar' ? r.name_ar : r.name_fr}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder={lang === 'ar' ? 'اسم المدينة بالعربية' : 'Nom arabe'}
                    value={newCityAr}
                    onChange={(e) => setNewCityAr(e.target.value)}
                    className="px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
                  />
                  <input
                    type="text"
                    required
                    placeholder={lang === 'ar' ? 'اسم المدينة بالفرنسية' : 'Nom français'}
                    value={newCityFr}
                    onChange={(e) => setNewCityFr(e.target.value)}
                    className="px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-[#0B3B2B] rounded-lg cursor-pointer"
                >
                  {lang === 'ar' ? 'إضافة المدينة' : 'Créer la ville'}
                </button>
              </form>

              <div className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-2 max-h-[540px] overflow-y-auto">
                {cities.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-4 py-2 border-b border-[#E6E2D8]/60 last:border-b-0 text-sm"
                  >
                    <div>
                      <span className="font-bold">{c.name_ar}</span> · {c.name_fr}{' '}
                      <span className="text-xs text-neutral-500">
                        ({lang === 'ar' ? c.region_name_ar : c.region_name_fr})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleCity(c)}
                        className={`px-3 py-1 text-xs font-bold rounded cursor-pointer ${
                          c.is_active
                            ? 'bg-[#0B3B2B]/10 text-[#0B3B2B]'
                            : 'bg-neutral-200 text-neutral-600'
                        }`}
                      >
                        {c.is_active ? 'Active' : 'Disabled'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiFetch(`/api/admin/cities/${c.id}`, {
                              method: 'DELETE',
                              token: session.token,
                            });
                            await loadAdminWorkspace(session.token);
                            onRefreshPublic();
                          } catch (err) {
                            onNotify(
                              'error',
                              err instanceof Error ? err.message : 'Cannot delete city'
                            );
                          }
                        }}
                        className="p-1.5 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB: MODERATION */}
          {activeTab === 'moderation' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold">
                  {lang === 'ar' ? 'تبليغات المستخدمين' : 'Signalements clients'}
                </h2>
                {reports.length === 0 ? (
                  <p className="text-sm text-neutral-500">
                    {lang === 'ar' ? 'لا توجد تبليغات.' : 'Aucun signalement.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {reports.map((rep) => (
                      <div
                        key={rep.id}
                        className="border border-[#E6E2D8] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="font-bold text-sm">
                            {rep.artisan_name} — <span className="text-red-700">{rep.reason}</span>
                          </div>
                          <div>
                            {rep.reporter_name} ({rep.reporter_contact || '—'})
                          </div>
                          {rep.details && <p className="text-neutral-600">{rep.details}</p>}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="px-2 py-1 rounded bg-[#FAF9F6] border border-[#E6E2D8] font-bold">
                            {rep.status}
                          </span>
                          {rep.status === 'open' && (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/admin/reports/${rep.id}`, {
                                    method: 'PATCH',
                                    token: session.token,
                                    body: { status: 'resolved' },
                                  });
                                  await loadAdminWorkspace(session.token);
                                }}
                                className="px-2.5 py-1 bg-[#0B3B2B] text-white font-bold rounded cursor-pointer"
                              >
                                Resolve
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/api/admin/reports/${rep.id}`, {
                                    method: 'PATCH',
                                    token: session.token,
                                    body: { status: 'dismissed' },
                                  });
                                  await loadAdminWorkspace(session.token);
                                }}
                                className="px-2.5 py-1 bg-neutral-200 font-bold rounded cursor-pointer"
                              >
                                Dismiss
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold">
                  {lang === 'ar' ? 'إدارة التقييمات' : 'Modération des avis'}
                </h2>
                <div className="space-y-2.5 max-h-96 overflow-y-auto">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="border border-[#E6E2D8] rounded-lg p-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold">
                          {rev.artisan_name} · {rev.author_name} (★ {rev.rating})
                        </div>
                        <p className="text-neutral-600 mt-0.5">{rev.comment}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/reviews/${rev.id}`, {
                            method: 'DELETE',
                            token: session.token,
                          });
                          await loadAdminWorkspace(session.token);
                          onRefreshPublic();
                        }}
                        className="p-1.5 text-red-700 hover:bg-red-50 rounded cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: SETTINGS & BANNERS */}
          {activeTab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-5"
            >
              <h2 className="text-lg font-bold">
                {lang === 'ar'
                  ? 'إعدادات الصفحة الرئيسية والبانرات والدفع'
                  : 'Contenu d’accueil, bannières et RIB'}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Hero Title (AR)
                  </label>
                  <input
                    type="text"
                    value={settingsForm.hero_title_ar}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, hero_title_ar: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Hero Title (FR)
                  </label>
                  <input
                    type="text"
                    value={settingsForm.hero_title_fr}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, hero_title_fr: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Hero Subtitle (AR)
                  </label>
                  <textarea
                    rows={2}
                    value={settingsForm.hero_subtitle_ar}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, hero_subtitle_ar: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Hero Subtitle (FR)
                  </label>
                  <textarea
                    rows={2}
                    value={settingsForm.hero_subtitle_fr}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, hero_subtitle_fr: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Announcement (AR)
                  </label>
                  <input
                    type="text"
                    value={settingsForm.announcement_ar}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, announcement_ar: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Announcement (FR)
                  </label>
                  <input
                    type="text"
                    value={settingsForm.announcement_fr}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, announcement_fr: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={settingsForm.bank_name}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, bank_name: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-600 mb-1">
                    Bank RIB
                  </label>
                  <input
                    type="text"
                    value={settingsForm.bank_rib}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, bank_rib: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <label className="flex items-center justify-center gap-2 py-3 px-4 border-2 border-dashed border-[#E6E2D8] rounded-lg text-xs font-bold text-[#0B3B2B] cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'تغيير صورة الهيرو الرئيسية' : 'Changer bannière Hero'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleBannerUpload(e, 'hero_image_url')}
                    className="hidden"
                  />
                </label>

                <label className="flex items-center justify-center gap-2 py-3 px-4 border-2 border-dashed border-[#E6E2D8] rounded-lg text-xs font-bold text-[#0B3B2B] cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'تغيير البانر الترويجي' : 'Changer bannière Promo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleBannerUpload(e, 'promo_banner_url')}
                    className="hidden"
                  />
                </label>
              </div>

              <button
                type="submit"
                className="px-6 py-2.5 text-sm font-bold text-white bg-[#0B3B2B] hover:bg-[#082A1E] rounded-lg cursor-pointer"
              >
                {lang === 'ar' ? 'حفظ التغييرات' : 'Enregistrer'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Add / Edit Artisan Modal */}
      {artisanModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveArtisanModal}
            className="bg-white border border-[#E6E2D8] rounded-xl max-w-2xl w-full p-6 space-y-4 shadow-xl my-8"
          >
            <h3 className="text-lg font-bold">
              {editingArtisan
                ? lang === 'ar'
                  ? 'تعديل ملف الحرفي'
                  : 'Modifier artisan'
                : lang === 'ar'
                ? 'إضافة حرفي جديد'
                : 'Ajouter artisan'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input
                type="text"
                required
                placeholder="Full name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="px-3 py-2 border border-[#E6E2D8] rounded-lg"
              />
              <select
                value={formProfId}
                onChange={(e) => setFormProfId(Number(e.target.value))}
                className="px-3 py-2 border border-[#E6E2D8] rounded-lg bg-white"
              >
                {professions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {lang === 'ar' ? p.name_ar : p.name_fr}
                  </option>
                ))}
              </select>
              <select
                value={formCityId}
                onChange={(e) => setFormCityId(Number(e.target.value))}
                className="px-3 py-2 border border-[#E6E2D8] rounded-lg bg-white"
              >
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'ar' ? c.name_ar : c.name_fr}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Neighborhood"
                value={formNeighborhood}
                onChange={(e) => setFormNeighborhood(e.target.value)}
                className="px-3 py-2 border border-[#E6E2D8] rounded-lg"
              />
              <input
                type="tel"
                required
                placeholder="Phone"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                className="px-3 py-2 border border-[#E6E2D8] rounded-lg font-mono-num"
              />
              <input
                type="tel"
                required
                placeholder="WhatsApp"
                value={formWhatsapp}
                onChange={(e) => setFormWhatsapp(e.target.value)}
                className="px-3 py-2 border border-[#E6E2D8] rounded-lg font-mono-num"
              />
              <select
                value={formApproval}
                onChange={(e) =>
                  setFormApproval(e.target.value as 'pending' | 'approved' | 'rejected')
                }
                className="px-3 py-2 border border-[#E6E2D8] rounded-lg bg-white"
              >
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </select>

              {editingArtisan ? (
                <input
                  type="number"
                  placeholder="Rank Boost (-100..100)"
                  value={formBoost}
                  onChange={(e) => setFormBoost(Number(e.target.value) || 0)}
                  className="px-3 py-2 border border-[#E6E2D8] rounded-lg font-mono-num"
                />
              ) : (
                <select
                  value={formPlanCode}
                  onChange={(e) =>
                    setFormPlanCode(
                      e.target.value as 'NONE' | 'BRONZE' | 'SILVER' | 'GOLD'
                    )
                  }
                  className="px-3 py-2 border border-[#E6E2D8] rounded-lg bg-white"
                >
                  <option value="NONE">No Paid Plan</option>
                  <option value="BRONZE">BRONZE</option>
                  <option value="SILVER">SILVER</option>
                  <option value="GOLD">GOLD</option>
                </select>
              )}
            </div>

            <textarea
              required
              rows={3}
              placeholder="Service description (Arabic)"
              value={formDescAr}
              onChange={(e) => setFormDescAr(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
            />
            <textarea
              rows={2}
              placeholder="Service description (French)"
              value={formDescFr}
              onChange={(e) => setFormDescFr(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
            />

            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={formIsDemo}
                onChange={(e) => setFormIsDemo(e.target.checked)}
              />
              <span>Mark as DEMO profile</span>
            </label>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setArtisanModalOpen(false)}
                className="px-4 py-2 text-xs font-bold bg-neutral-100 rounded-lg cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء' : 'Annuler'}
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold text-white bg-[#0B3B2B] rounded-lg cursor-pointer"
              >
                {lang === 'ar' ? 'حفظ' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payment Proof Preview Modal */}
      {proofPreviewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
          onClick={() => setProofPreviewUrl(null)}
        >
          <div className="bg-white rounded-xl p-4 max-w-lg w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold">
                {lang === 'ar' ? 'صورة وصل الأداء' : 'Justificatif de paiement'}
              </span>
              <button
                type="button"
                onClick={() => setProofPreviewUrl(null)}
                className="p-1 text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={proofPreviewUrl}
              alt="Payment Proof"
              referrerPolicy="no-referrer"
              className="w-full max-h-[70vh] object-contain rounded-lg border border-[#E6E2D8]"
            />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        message={confirmState.message}
        confirmLabel={lang === 'ar' ? 'تأكيد الحذف' : 'Supprimer'}
        cancelLabel={lang === 'ar' ? 'إلغاء' : 'Annuler'}
        destructive
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
      />
    </div>
  );
}
