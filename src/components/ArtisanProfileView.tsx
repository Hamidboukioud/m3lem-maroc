import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Flag,
  MapPin,
  MessageCircle,
  Phone,
  Star,
} from 'lucide-react';
import { buildTelUrl, buildWhatsAppUrl, t } from '../i18n/translations';
import { apiFetch } from '../lib/api';
import type { Artisan, Language, Review } from '../types/marketplace';
import { CraftImage } from './MoroccanBrandMarks';

export function ArtisanProfileView({
  artisanId,
  lang,
  onBack,
  onNotify,
}: {
  artisanId: string;
  lang: Language;
  onBack: () => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}) {
  const tr = t(lang);
  const [artisan, setArtisan] = useState<Artisan | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);

  // Review form
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Report modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setSelectedPhotoIdx(0);
    apiFetch<{ artisan: Artisan; reviews: Review[] }>(`/api/artisans/${artisanId}`)
      .then((res) => {
        if (!active) return;
        setArtisan(res.artisan);
        setReviews(res.reviews);
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [artisanId]);

  const handleContactClick = () => {
    apiFetch(`/api/artisans/${artisanId}/contact-click`, { method: 'POST' }).catch(() => {});
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!artisan) return;
    setSubmittingReview(true);
    try {
      const res = await apiFetch<{ review: Review; artisan: Artisan }>(
        `/api/artisans/${artisan.id}/reviews`,
        {
          method: 'POST',
          body: { author_name: authorName, rating, comment },
        }
      );
      setReviews((prev) => [res.review, ...prev]);
      setArtisan(res.artisan);
      setAuthorName('');
      setRating(5);
      setComment('');
      onNotify(
        'success',
        lang === 'ar' ? 'تم نشر تقييمك بنجاح.' : 'Votre avis a été publié.'
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to post review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!artisan) return;
    setSubmittingReport(true);
    try {
      await apiFetch(`/api/artisans/${artisan.id}/reports`, {
        method: 'POST',
        body: {
          reporter_name: reporterName,
          reporter_contact: reporterContact,
          reason: reportReason,
          details: reportDetails,
        },
      });
      setReportOpen(false);
      setReporterName('');
      setReporterContact('');
      setReportReason('');
      setReportDetails('');
      onNotify(
        'success',
        lang === 'ar'
          ? 'تم إرسال التبليغ إلى الإدارة للمراجعة.'
          : "Signalement envoyé à l'administration."
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to send report');
    } finally {
      setSubmittingReport(false);
    }
  };

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="h-8 w-44 bg-neutral-200 rounded animate-pulse" />
        <div className="h-80 bg-neutral-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !artisan) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <p className="text-lg font-bold text-red-700">{error || 'Profile not found'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 text-sm font-bold text-white bg-[#0B3B2B] rounded-lg cursor-pointer"
        >
          {tr.backToDirectory}
        </button>
      </div>
    );
  }

  const profName = lang === 'ar' ? artisan.profession_name_ar : artisan.profession_name_fr;
  const regionName = lang === 'ar' ? artisan.region_name_ar : artisan.region_name_fr;
  const cityName = lang === 'ar' ? artisan.city_name_ar : artisan.city_name_fr;
  const desc =
    lang === 'ar'
      ? artisan.service_description_ar
      : artisan.service_description_fr || artisan.service_description_ar;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-4 mb-8">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-bold text-[#0B3B2B] hover:underline cursor-pointer"
        >
          <BackIcon className="w-4 h-4" />
          <span>{tr.backToDirectory}</span>
        </button>

        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-red-700 cursor-pointer"
        >
          <Flag className="w-3.5 h-3.5" />
          <span>{tr.reportProfile}</span>
        </button>
      </div>

      {/* Main Split Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Photo Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-7 flex flex-col gap-3"
        >
          <div className="aspect-[4/3] w-full rounded-xl overflow-hidden border border-[#E6E2D8] bg-[#082A1E]">
            <CraftImage
              src={artisan.photos[selectedPhotoIdx]}
              alt={artisan.full_name}
              fallbackTitle={profName}
              className="w-full h-full object-cover"
            />
          </div>

          {artisan.photos.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
              {artisan.photos.map((photoUrl, idx) => (
                <button
                  key={photoUrl}
                  type="button"
                  onClick={() => setSelectedPhotoIdx(idx)}
                  className={`aspect-square rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                    idx === selectedPhotoIdx ? 'border-[#C6973F] scale-[1.03]' : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <CraftImage
                    src={photoUrl}
                    alt={`${artisan.full_name} ${idx + 1}`}
                    fallbackTitle={profName}
                  />
                </button>
              ))}
            </div>
          )}
        </motion.div>

        {/* Profile Summary & Direct Contact */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-5 bg-white border border-[#E6E2D8] rounded-xl p-6 sm:p-8 flex flex-col justify-between shadow-sm"
        >
          <div className="space-y-5">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold mb-2">
                <span className="text-[#0B3B2B]">{profName}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#9A7020]">
                  {artisan.active_plan === 'GOLD'
                    ? lang === 'ar'
                      ? 'معلم موصى به'
                      : 'Artisan recommandé'
                    : tr.verifiedLabel}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1F1D] leading-snug">
                {artisan.full_name}
              </h1>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-neutral-600 mt-3">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-4 h-4 text-[#C6973F]" />
                  {cityName} ({regionName})
                </span>
                {artisan.neighborhood && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {tr.neighborhoodLabel}: {artisan.neighborhood}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Key Stats Line */}
            <div className="grid grid-cols-3 gap-4 py-4 border-y border-[#E6E2D8]">
              <div>
                <div className="text-xs text-neutral-500">{lang === 'ar' ? 'التقييم' : 'Note'}</div>
                <div className="text-lg font-bold font-mono-num flex items-center gap-1 mt-0.5">
                  <Star className="w-4 h-4 text-[#D4AF37] fill-[#D4AF37]" />
                  <span>{artisan.reviews_count > 0 ? artisan.rating_avg.toFixed(1) : '—'}</span>
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500">{lang === 'ar' ? 'الخبرة' : 'Expérience'}</div>
                <div className="text-lg font-bold font-mono-num mt-0.5">
                  {artisan.years_experience} {lang === 'ar' ? 'سنة' : 'ans'}
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500">{tr.completeness}</div>
                <div className="text-lg font-bold font-mono-num text-[#0B3B2B] mt-0.5">
                  {artisan.completeness_score}%
                </div>
              </div>
            </div>

            <div>
              <h2 className="text-sm font-bold text-[#1A1F1D] mb-2">{tr.serviceDescTitle}</h2>
              <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-line">
                {desc}
              </p>
            </div>
          </div>

          {/* Direct Contact Buttons */}
          <div className="pt-6 mt-6 border-t border-[#E6E2D8] space-y-3">
            <motion.a
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              href={buildWhatsAppUrl(artisan.whatsapp, artisan.full_name, lang)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleContactClick}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#0B3B2B] hover:bg-[#082A1E] rounded-lg transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
              <span>
                {lang === 'ar' ? 'تواصل مباشر عبر واتساب' : 'Contacter sur WhatsApp'}
              </span>
            </motion.a>

            <motion.a
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              href={buildTelUrl(artisan.phone)}
              onClick={handleContactClick}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-[#0B3B2B] bg-white border border-[#0B3B2B]/30 hover:bg-[#0B3B2B]/5 rounded-lg transition-colors font-mono-num"
            >
              <Phone className="w-4 h-4" />
              <span dir="ltr">{artisan.phone}</span>
            </motion.a>
          </div>
        </motion.div>
      </div>

      {/* Reviews & Rating Section */}
      <div className="mt-14 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-xl font-bold text-[#1A1F1D]">
            {lang === 'ar' ? 'آراء وتقييمات الزبناء' : 'Avis et évaluations clients'} (
            <span className="font-mono-num">{reviews.length}</span>)
          </h2>

          {reviews.length === 0 ? (
            <div className="bg-white border border-[#E6E2D8] rounded-xl p-8 text-center text-sm text-neutral-500">
              {tr.noReviewsYet}
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev, idx) => (
                <motion.div
                  key={rev.id}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.3, delay: Math.min(idx * 0.05, 0.25) }}
                  className="bg-white border border-[#E6E2D8] rounded-xl p-5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[#1A1F1D]">{rev.author_name}</span>
                    <div className="flex items-center gap-1 font-mono-num text-xs font-bold text-[#9A7020]">
                      <Star className="w-3.5 h-3.5 text-[#D4AF37] fill-[#D4AF37]" />
                      <span>{rev.rating}.0</span>
                    </div>
                  </div>
                  <p className="text-sm text-neutral-700 leading-relaxed">{rev.comment}</p>
                  <p className="text-[11px] text-neutral-400 font-mono-num">
                    {rev.created_at.slice(0, 10)}
                  </p>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Add Review Form */}
        <div className="lg:col-span-5">
          <form
            onSubmit={handleSubmitReview}
            className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-[#1A1F1D]">{tr.leaveReview}</h3>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {tr.yourName}
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg focus:outline-none focus:border-[#0B3B2B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {lang === 'ar' ? 'التقييم (من 1 إلى 5)' : 'Note (1 à 5)'}
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((starVal) => (
                  <button
                    key={starVal}
                    type="button"
                    onClick={() => setRating(starVal)}
                    className={`p-2 rounded-lg border cursor-pointer transition-colors ${
                      rating >= starVal
                        ? 'border-[#C6973F] bg-[#C6973F]/10 text-[#9A7020]'
                        : 'border-[#E6E2D8] text-neutral-400'
                    }`}
                  >
                    <Star
                      className={`w-4 h-4 ${
                        rating >= starVal ? 'fill-[#D4AF37] text-[#D4AF37]' : ''
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {tr.yourComment}
              </label>
              <textarea
                required
                minLength={5}
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg focus:outline-none focus:border-[#0B3B2B]"
              />
            </div>

            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2.5 px-4 text-sm font-bold text-white bg-[#0B3B2B] hover:bg-[#082A1E] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {submittingReview ? '...' : tr.submitReview}
            </button>
          </form>
        </div>
      </div>

      {/* Report Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitReport}
            className="bg-white border border-[#E6E2D8] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold text-[#1A1F1D]">{tr.reportProfile}</h3>
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">
                {tr.yourName}
              </label>
              <input
                type="text"
                required
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">
                {lang === 'ar' ? 'الهاتف أو البريد (اختياري)' : 'Téléphone ou e-mail (optionnel)'}
              </label>
              <input
                type="text"
                value={reporterContact}
                onChange={(e) => setReporterContact(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">
                {lang === 'ar' ? 'سبب التبليغ' : 'Motif du signalement'}
              </label>
              <select
                required
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg bg-white"
              >
                <option value="">{lang === 'ar' ? 'اختر السبب' : 'Choisir un motif'}</option>
                <option value="رقم هاتف لا يعمل">
                  {lang === 'ar' ? 'رقم هاتف لا يعمل' : 'Numéro injoignable'}
                </option>
                <option value="معلومات غير مطابقة">
                  {lang === 'ar' ? 'معلومات غير مطابقة' : 'Informations inexactes'}
                </option>
                <option value="سلوك غير مهني">
                  {lang === 'ar' ? 'سلوك غير مهني' : 'Comportement non professionnel'}
                </option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1">
                {lang === 'ar' ? 'تفاصيل إضافية' : 'Détails supplémentaires'}
              </label>
              <textarea
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E6E2D8] rounded-lg"
              />
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="px-4 py-2 text-sm font-semibold text-neutral-600 bg-neutral-100 rounded-lg cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء' : 'Annuler'}
              </button>
              <button
                type="submit"
                disabled={submittingReport}
                className="px-4 py-2 text-sm font-bold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
              >
                {lang === 'ar' ? 'إرسال التبليغ' : 'Envoyer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
