import { useState, type FormEvent } from 'react';
import { Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { HomepageSettings, Language } from '../types/marketplace';
import { MoroccanStarSVG } from './MoroccanBrandMarks';

export function AboutPage({ lang }: { lang: Language }) {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14 space-y-10">
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-[#9A7020]">
          <MoroccanStarSVG className="w-4 h-4" />
          <span>M3ALLEM MAROC · معلم المغرب</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1A1F1D]">
          {lang === 'ar'
            ? 'نربط المهارة المغربية الأصيلة بالباحثين عن الإتقان'
            : 'Connecter le savoir-faire marocain aux clients exigeants'}
        </h1>
        <p className="text-base text-neutral-700 leading-relaxed">
          {lang === 'ar'
            ? 'تأسست منصة «معلم المغرب» لتكون المرجع الرقمي الموثوق للبحث عن الحرفيين والصناع التقليديين والتقنيين عبر كافة جهات المملكة الـ 12. هدفنا تمكين كل مواطن ومقاولة من الوصول المباشر إلى المعلم المناسب حسب التخصص والمدينة، مع توفير فضاء مهني خاص للحرفيين لتعزيز حضورهم الرقمي.'
            : "M3ALLEM MAROC est la plateforme marocaine de référence dédiée à la mise en relation directe avec les artisans, maâlems traditionnels et techniciens qualifiés à travers les 12 régions du Royaume. Notre mission : offrir transparence, proximité et valorisation des métiers."}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            title: lang === 'ar' ? '01. تغطية وطنية شاملة' : '01. Couverture nationale',
            desc:
              lang === 'ar'
                ? 'من طنجة إلى الداخلة، ندعم جميع الجهات الـ 12 والمدن الكبرى والصغرى والأحياء.'
                : 'De Tanger à Dakhla, les 12 régions administratives et leurs quartiers sont répertoriés.',
          },
          {
            title: lang === 'ar' ? '02. توثيق ومراجعة يدوية' : '02. Vérification manuelle',
            desc:
              lang === 'ar'
                ? 'يخضع كل حساب حرفي جديد وكل وصل اشتراك لمراجعة الإدارة قبل النشر لضمان الجودة.'
                : 'Chaque profil artisan et chaque justificatif de paiement est vérifié par notre administration.',
          },
          {
            title: lang === 'ar' ? '03. تواصل مباشر بدون عمولة' : '03. Contact direct sans commission',
            desc:
              lang === 'ar'
                ? 'يتواصل الزبون مباشرة مع المعلم عبر الهاتف أو الواتساب بكل حرية وشفافية.'
                : 'Les clients contactent directement l’artisan par téléphone ou WhatsApp sans intermédiaire.',
          },
        ].map((item) => (
          <div key={item.title} className="bg-white border border-[#E6E2D8] rounded-xl p-6 space-y-2">
            <h2 className="text-lg font-bold text-[#0B3B2B]">{item.title}</h2>
            <p className="text-sm text-neutral-600 leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ContactPage({
  lang,
  settings,
  onNotify,
}: {
  lang: Language;
  settings: HomepageSettings;
  onNotify: (type: 'success' | 'error', message: string) => void;
}) {
  const [fullName, setFullName] = useState('');
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const formData = new FormData();
      formData.append('access_key', 'f755e7b7-aaa0-4a8e-bbe9-21fa728a5f54');
      formData.append('name', fullName);
      formData.append('email', emailOrPhone);
      formData.append('subject', `M3ALLEM MAROC Contact: ${subject}`);
      formData.append('message', `Contact: ${emailOrPhone}\n\n${message}`);

      await Promise.all([
        fetch('https://api.web3forms.com/submit', { method: 'POST', body: formData }),
        apiFetch('/api/contact', {
          method: 'POST',
          body: {
            full_name: fullName,
            email_or_phone: emailOrPhone,
            subject,
            message,
          },
        }),
      ]);
      setFullName('');
      setEmailOrPhone('');
      setSubject('');
      setMessage('');
      onNotify(
        'success',
        lang === 'ar'
          ? 'تم استلام رسالتك بنجاح وسنتواصل معك قريباً.'
          : 'Votre message a bien été envoyé.'
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
      <div className="lg:col-span-5 space-y-6">
        <h1 className="text-3xl font-extrabold text-[#1A1F1D]">
          {lang === 'ar' ? 'تواصل مع إدارة معلم المغرب' : 'Contactez M3ALLEM MAROC'}
        </h1>
        <p className="text-sm text-neutral-600 leading-relaxed">
          {lang === 'ar'
            ? 'للاستفسار حول تفعيل الاشتراكات، الشراكات المهنية، أو الدعم التقني، فريقنا رهن إشارتكم.'
            : 'Pour toute question relative aux abonnements, partenariats ou assistance technique.'}
        </p>

        <div className="space-y-4 pt-2 text-sm">
          <div className="flex items-center gap-3">
            <Phone className="w-4 h-4 text-[#C6973F]" />
            <span className="font-mono-num" dir="ltr">
              {settings.support_phone}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Mail className="w-4 h-4 text-[#C6973F]" />
            <span className="font-mono-num">{settings.support_email}</span>
          </div>
          <div className="flex items-center gap-3">
            <MapPin className="w-4 h-4 text-[#C6973F]" />
            <span>
              {lang === 'ar' ? 'الدار البيضاء · المملكة المغربية' : 'Casablanca · Royaume du Maroc'}
            </span>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-white border border-[#E6E2D8] rounded-xl p-6 sm:p-8 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
              {lang === 'ar' ? 'الاسم الكامل' : 'Nom complet'}
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg focus:outline-none focus:border-[#0B3B2B]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
              {lang === 'ar' ? 'البريد الإلكتروني أو الهاتف' : 'E-mail ou téléphone'}
            </label>
            <input
              type="text"
              required
              value={emailOrPhone}
              onChange={(e) => setEmailOrPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg focus:outline-none focus:border-[#0B3B2B]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
            {lang === 'ar' ? 'الموضوع' : 'Sujet'}
          </label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg focus:outline-none focus:border-[#0B3B2B]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-neutral-600 mb-1.5">
            {lang === 'ar' ? 'الرسالة' : 'Message'}
          </label>
          <textarea
            required
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-[#E6E2D8] rounded-lg focus:outline-none focus:border-[#0B3B2B]"
          />
        </div>

        <button
          type="submit"
          disabled={sending}
          className="px-6 py-2.5 text-sm font-bold text-white bg-[#0B3B2B] hover:bg-[#082A1E] rounded-lg transition-colors cursor-pointer"
        >
          {sending
            ? '...'
            : lang === 'ar'
            ? 'إرسال الرسالة'
            : 'Envoyer le message'}
        </button>
      </form>
    </div>
  );
}

export function LegalPage({
  lang,
  mode,
}: {
  lang: Language;
  mode: 'terms' | 'privacy';
}) {
  const isTerms = mode === 'terms';
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 space-y-6">
      <div className="flex items-center gap-2 text-xs font-bold text-[#0B3B2B]">
        <ShieldCheck className="w-4 h-4 text-[#C6973F]" />
        <span>M3ALLEM MAROC</span>
      </div>
      <h1 className="text-3xl font-extrabold text-[#1A1F1D]">
        {isTerms
          ? lang === 'ar'
            ? 'شروط الاستخدام والأحكام العامة'
            : "Conditions Générales d'Utilisation"
          : lang === 'ar'
          ? 'سياسة الخصوصية وحماية المعطيات'
          : 'Politique de Confidentialité'}
      </h1>
      <div className="bg-white border border-[#E6E2D8] rounded-xl p-6 sm:p-8 space-y-4 text-sm text-neutral-700 leading-relaxed">
        {isTerms ? (
          lang === 'ar' ? (
            <>
              <p>
                1. تعمل منصة «معلم المغرب» كدليل إلكتروني للتعريف بالحرفيين والمهنيين في المغرب وتسهيل التواصل المباشر معهم.
              </p>
              <p>
                2. تخضع جميع حسابات الحرفيين الجديدة لمراجعة وموافقة الإدارة قبل النشر في الدليل العام.
              </p>
              <p>
                3. الاشتراكات المهنية (البرونزية 50 درهم/شهر، الفضية 100 درهم/3 أشهر، الذهبية 150 درهم/6 أشهر) تُفعّل يدوياً فقط بعد تأكيد استلام التحويل البنكي أو وصل الأداء من طرف الإدارة.
              </p>
              <p>
                4. يلتزم الحرفيون بتقديم معلومات صحيحة ومحدثة وصور تعكس جودة أعمالهم الحقيقية مع احترام مواعيد الزبناء.
              </p>
            </>
          ) : (
            <>
              <p>
                1. M3ALLEM MAROC agit en tant qu’annuaire professionnel facilitant la mise en relation directe entre particuliers/entreprises et artisans au Maroc.
              </p>
              <p>
                2. Tout nouveau compte artisan est soumis à validation administrative préalable avant publication publique.
              </p>
              <p>
                3. Les abonnements (Bronze 50 DH/1 mois, Silver 100 DH/3 mois, Gold 150 DH/6 mois) sont activés exclusivement après vérification manuelle du justificatif de paiement par l’administration.
              </p>
              <p>
                4. Les artisans s’engagent à fournir des informations exactes et à respecter la qualité de service attendue par les clients.
              </p>
            </>
          )
        ) : lang === 'ar' ? (
          <>
            <p>
              1. نحترم خصوصية مستخدمي منصة «معلم المغرب» ولا نبيع أو نشارك المعطيات الشخصية مع أطراف ثالثة لأغراض تجارية.
            </p>
            <p>
              2. يتم تشفير كلمات المرور باستعمال خوارزميات التشفير الآمن على الخادم، وتُحفظ وصولات الأداء في مسارات محمية مخصصة للمراجعة الإدارية فقط.
            </p>
            <p>
              3. يحق لكل حرفي تعديل ملفه أو حذف صوره أو طلب إزالة حسابه في أي وقت عبر لوحة التحكم أو بمراسلة الإدارة.
            </p>
          </>
        ) : (
          <>
            <p>
              1. Nous protégeons les données personnelles conformément aux bonnes pratiques de sécurité et ne cédons aucune donnée à des tiers.
            </p>
            <p>
              2. Les mots de passe sont chiffrés côté serveur et les justificatifs de paiement sont accessibles uniquement à l’administrateur autorisé.
            </p>
            <p>
              3. Chaque artisan peut modifier son profil ou supprimer ses photos depuis son espace privé.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
