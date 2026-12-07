import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Send, ShieldCheck } from 'lucide-react';
import type { City, Language, Profession } from '../types/marketplace';
import { MoroccanStarSVG } from './MoroccanBrandMarks';

const WEB3FORMS_KEY = 'f755e7b7-aaa0-4a8e-bbe9-21fa728a5f54';

export function JoinArtisanPage({
  lang,
  professions,
  cities,
  onNotify,
  onBackHome,
}: {
  lang: Language;
  professions: Profession[];
  cities: City[];
  onNotify: (type: 'success' | 'error', message: string) => void;
  onBackHome: () => void;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [profession, setProfession] = useState(
    professions[0] ? (lang === 'ar' ? professions[0].name_ar : professions[0].name_fr) : ''
  );
  const [city, setCity] = useState(
    cities[0] ? (lang === 'ar' ? cities[0].name_ar : cities[0].name_fr) : ''
  );
  const [neighborhood, setNeighborhood] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const formData = new FormData(e.currentTarget);
      formData.set('subject', `M3ALLEM MAROC — طلب تسجيل معلم جديد: ${name}`);
      formData.set(
        'message',
        `الاسم: ${name}\nالهاتف/واتساب: ${phone}\nالحرفة: ${profession}\nالمدينة: ${city}\nالحي: ${neighborhood || '—'}\n\nالتفاصيل:\n${message}`
      );

      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: formData,
      });
      const result = (await response.json()) as { success?: boolean; message?: string };

      if (!response.ok || !result.success) {
        throw new Error(result.message || 'Submission failed');
      }

      setSubmitted(true);
      onNotify(
        'success',
        lang === 'ar'
          ? 'تم إرسال معلوماتك بنجاح! سنتواصل معك قريباً.'
          : 'Vos informations ont été envoyées avec succès !'
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Unable to submit form right now'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="max-w-2xl mx-auto px-4 sm:px-6 py-16"
      >
        <div className="bg-white border border-[#E6E2D8] rounded-2xl p-8 sm:p-10 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#0B3B2B]/10 text-[#0B3B2B] flex items-center justify-center">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#1A1F1D]">
            {lang === 'ar'
              ? 'تم استلام طلبك بنجاح'
              : 'Demande envoyée avec succès'}
          </h1>
          <p className="text-sm text-neutral-600 leading-relaxed max-w-md mx-auto">
            {lang === 'ar'
              ? 'توصلت إدارة منصة «معلم المغرب» بمعلوماتك. سنتواصل معك عبر الهاتف أو الواتساب لتأكيد التفاصيل وإتمام التفعيل ونشر ملفك في الدليل.'
              : "L'administration de M3ALLEM MAROC a bien reçu vos informations. Nous vous contacterons très prochainement pour finaliser l'activation et publier votre profil."}
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onBackHome}
              className="px-5 py-2.5 text-sm font-bold text-white bg-[#0B3B2B] hover:bg-[#082A1E] rounded-lg transition-colors cursor-pointer"
            >
              {lang === 'ar' ? 'العودة إلى الرئيسية' : "Retour à l'accueil"}
            </button>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setName('');
                setEmail('');
                setPhone('');
                setNeighborhood('');
                setMessage('');
              }}
              className="px-5 py-2.5 text-sm font-bold text-[#0B3B2B] border border-[#E6E2D8] hover:border-[#0B3B2B] rounded-lg transition-colors cursor-pointer"
            >
              {lang === 'ar' ? 'إرسال طلب آخر' : 'Nouvelle demande'}
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-4xl mx-auto px-4 sm:px-6 py-12"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#9A7020]">
            <MoroccanStarSVG className="w-4 h-4" />
            <span>M3ALLEM MAROC · معلم المغرب</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1F1D] leading-snug">
            {lang === 'ar'
              ? 'سجل معلوماتك وانضم إلى دليل معلم المغرب'
              : 'Inscrivez-vous dans l’annuaire M3ALLEM MAROC'}
          </h1>
          <p className="text-sm text-neutral-600 leading-relaxed">
            {lang === 'ar'
              ? 'الأمر بسيط: عمّر معلوماتك المهنية وأرسل الطلب مباشرة. تتوصل الإدارة بطلبك فوراً، ونتواصل معك لتأكيد التفعيل وإضافتك في الدليل.'
              : "C'est simple : remplissez vos informations professionnelles et envoyez votre demande. Notre équipe vous contactera directement pour valider l'activation et publier votre fiche."}
          </p>

          <div className="bg-white border border-[#E6E2D8] rounded-xl p-5 space-y-3 text-xs text-neutral-700">
            <div className="flex items-center gap-2 font-bold text-[#0B3B2B]">
              <ShieldCheck className="w-4 h-4 text-[#C6973F]" />
              <span>
                {lang === 'ar' ? 'خطوات الانضمام في 3 مراحل:' : 'Comment ça marche :'}
              </span>
            </div>
            <p>
              {lang === 'ar'
                ? '1. تملأ الاستمارة بمعلوماتك والحرفة والمدينة.'
                : '1. Remplissez le formulaire avec votre métier et ville.'}
            </p>
            <p>
              {lang === 'ar'
                ? '2. تتواصل معك الإدارة عبر الواتساب أو الهاتف.'
                : '2. Nous vous contactons directement par téléphone / WhatsApp.'}
            </p>
            <p>
              {lang === 'ar'
                ? '3. يتم تفعيل حسابك ونشره في المنصة فوراً.'
                : '3. Votre profil est publié et mis en ligne dans le répertoire.'}
            </p>
          </div>
        </div>

        <form
          action="https://api.web3forms.com/submit"
          method="POST"
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-[#E6E2D8] rounded-2xl p-6 sm:p-8 space-y-4"
        >
          <input type="hidden" name="access_key" value={WEB3FORMS_KEY} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {lang === 'ar' ? 'الاسم الكامل / اسم المعلم *' : 'Nom complet *'}
              </label>
              <input
                type="text"
                name="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: المعلم محمد الإدريسي' : 'Ex: Mohamed Idrissi'}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg focus:outline-none focus:border-[#0B3B2B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {lang === 'ar' ? 'البريد الإلكتروني *' : 'Adresse e-mail *'}
              </label>
              <input
                type="email"
                name="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="exemple@email.com"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg focus:outline-none focus:border-[#0B3B2B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {lang === 'ar' ? 'رقم الهاتف / واتساب *' : 'Téléphone / WhatsApp *'}
              </label>
              <input
                type="tel"
                name="phone"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+212 6..."
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg font-mono-num focus:outline-none focus:border-[#0B3B2B]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {lang === 'ar' ? 'الحرفة / التخصص *' : 'Métier / Spécialité *'}
              </label>
              <select
                name="profession"
                required
                value={profession}
                onChange={(e) => setProfession(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg bg-white focus:outline-none focus:border-[#0B3B2B]"
              >
                {professions.map((p) => {
                  const val = lang === 'ar' ? p.name_ar : p.name_fr;
                  return (
                    <option key={p.id} value={val}>
                      {val}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {lang === 'ar' ? 'المدينة *' : 'Ville *'}
              </label>
              <select
                name="city"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg bg-white focus:outline-none focus:border-[#0B3B2B]"
              >
                {cities.map((c) => {
                  const val = lang === 'ar' ? c.name_ar : c.name_fr;
                  return (
                    <option key={c.id} value={val}>
                      {val}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
                {lang === 'ar' ? 'الحي (اختياري)' : 'Quartier (optionnel)'}
              </label>
              <input
                type="text"
                name="neighborhood"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg focus:outline-none focus:border-[#0B3B2B]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
              {lang === 'ar'
                ? 'نبذة عن خدماتك وسنوات الخبرة *'
                : 'Description de vos services et expérience *'}
            </label>
            <textarea
              name="message"
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'اكتب تفاصيل الخدمات التي تقدمها وسنوات خبرتك...'
                  : 'Décrivez vos prestations et votre expérience...'
              }
              className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg focus:outline-none focus:border-[#0B3B2B]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 text-sm font-bold text-white bg-[#0B3B2B] hover:bg-[#082A1E] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4 text-[#D4AF37]" />
            <span>
              {submitting
                ? '...'
                : lang === 'ar'
                ? 'إرسال المعلومات والتسجيل'
                : 'Envoyer ma demande'}
            </span>
          </button>
        </form>
      </div>
    </motion.div>
  );
}
