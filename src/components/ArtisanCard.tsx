import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { MessageCircle, Phone, Quote, Star, ArrowUpRight, ArrowUpLeft } from 'lucide-react';
import { buildTelUrl, buildWhatsAppUrl, t } from '../i18n/translations';
import type { Artisan, Language } from '../types/marketplace';
import { CraftImage } from './MoroccanBrandMarks';

export function ArtisanCard({
  artisan,
  lang,
  index = 0,
  onSelect,
  onContactClick,
}: {
  artisan: Artisan;
  lang: Language;
  index?: number;
  onSelect: (id: string) => void;
  onContactClick: (id: string) => void;
}) {
  const tr = t(lang);
  const profName = lang === 'ar' ? artisan.profession_name_ar : artisan.profession_name_fr;
  const cityName = lang === 'ar' ? artisan.city_name_ar : artisan.city_name_fr;
  const desc =
    lang === 'ar'
      ? artisan.service_description_ar
      : artisan.service_description_fr || artisan.service_description_ar;
  const ArrowIcon = lang === 'ar' ? ArrowUpLeft : ArrowUpRight;

  const isPriority = artisan.active_plan === 'GOLD';
  const [hovered, setHovered] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);

  const photos = artisan.photos.length > 0 ? artisan.photos : [''];

  useEffect(() => {
    if (!hovered || photos.length <= 1) {
      setSlideIdx(0);
      return;
    }
    setSlideIdx(1 % photos.length);
    const interval = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % photos.length);
    }, 2200);
    return () => clearInterval(interval);
  }, [hovered, photos.length]);

  const activePhoto = photos[slideIdx] || photos[0];

  return (
    <motion.article
      initial={{ opacity: 0, y: 18, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      whileHover={{ y: -4 }}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      transition={{
        duration: 0.32,
        delay: Math.min(index, 9) * 0.04,
        ease: [0.16, 1, 0.3, 1],
      }}
      className={`group bg-white rounded-xl border ${
        isPriority ? 'border-[#C6973F]/75 shadow-sm' : 'border-[#E6E2D8]'
      } overflow-hidden flex flex-col transition-shadow duration-200 hover:shadow-lg`}
    >
      {/* Top Image Frame (4:3) — Unique animated multi-person workshop scene + craft gallery */}
      <button
        type="button"
        onClick={() => onSelect(artisan.id)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#082A1E] text-start cursor-pointer block"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activePhoto}
            initial={{ opacity: 0.72, scale: 1.03 }}
            animate={{ opacity: 1, scale: hovered ? 1.04 : 1 }}
            exit={{ opacity: 0.72 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="w-full h-full"
          >
            <CraftImage
              src={activePhoto}
              alt={`${artisan.full_name} — ${profName}`}
              fallbackTitle={profName}
              className="w-full h-full object-cover"
            />
          </motion.div>
        </AnimatePresence>

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent pointer-events-none" />

        {photos.length > 1 && (
          <div className="absolute top-2.5 end-2.5 flex items-center gap-1 pointer-events-none">
            {photos.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === slideIdx ? 'w-4 bg-[#D4AF37]' : 'w-1.5 bg-white/50'
                }`}
              />
            ))}
          </div>
        )}

        <div className="absolute bottom-3 inset-x-3.5 flex items-end justify-between gap-2 text-white">
          <div className="min-w-0">
            <p className="text-xs text-[#E8C987] font-semibold truncate">{profName}</p>
            <p className="text-xs text-white/90 truncate">
              {cityName}
              {artisan.neighborhood ? ` · ${artisan.neighborhood}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-1 text-xs font-mono-num font-semibold text-white shrink-0">
            <Star className="w-3.5 h-3.5 text-[#D4AF37] fill-[#D4AF37]" />
            <span>{artisan.reviews_count > 0 ? artisan.rating_avg.toFixed(1) : '—'}</span>
          </div>
        </div>
      </button>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold mb-2">
          <span className={isPriority ? 'text-[#9A7020]' : 'text-[#0B3B2B]'}>
            {isPriority
              ? lang === 'ar'
                ? 'معلم موصى به'
                : 'Artisan recommandé'
              : tr.verifiedLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(artisan.id)}
          className="text-start cursor-pointer"
        >
          <h3 className="text-lg font-bold text-[#1A1F1D] group-hover:text-[#0B3B2B] transition-colors line-clamp-1">
            {artisan.full_name}
          </h3>
        </button>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500 mt-1 mb-3 font-mono-num">
          <span>
            {artisan.years_experience} {tr.yearsExp}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {artisan.reviews_count > 0
              ? `${artisan.reviews_count} ${tr.reviewsLabel}`
              : tr.noReviewsYet}
          </span>
        </div>

        <p className="text-sm text-neutral-600 leading-relaxed line-clamp-2 mb-3 flex-1">
          {desc}
        </p>

        {/* Client Review Snippet */}
        {artisan.latest_review && (
          <div className="mb-4 px-3 py-2 rounded-lg bg-[#FAF9F6] border border-[#E6E2D8] text-xs text-neutral-700 space-y-1">
            <div className="flex items-start gap-1.5">
              <Quote className="w-3.5 h-3.5 text-[#C6973F] shrink-0 mt-0.5" />
              <p className="line-clamp-1 italic">{artisan.latest_review.comment}</p>
            </div>
            <div className="text-[11px] font-semibold text-neutral-500">
              — {artisan.latest_review.author_name}
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-[#E6E2D8] flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelect(artisan.id)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-[#0B3B2B] bg-[#0B3B2B]/6 hover:bg-[#0B3B2B]/12 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>{tr.viewProfile}</span>
            <ArrowIcon className="w-3.5 h-3.5" />
          </button>

          <a
            href={buildWhatsAppUrl(artisan.whatsapp, artisan.full_name, lang)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onContactClick(artisan.id)}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-[#0B3B2B] hover:bg-[#082A1E] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>{tr.whatsappAction}</span>
          </a>

          <a
            href={buildTelUrl(artisan.phone)}
            onClick={() => onContactClick(artisan.id)}
            aria-label={`${tr.callAction} ${artisan.full_name}`}
            className="inline-flex items-center justify-center p-2 text-[#1A1F1D] border border-[#E6E2D8] hover:border-[#0B3B2B] rounded-lg transition-colors shrink-0"
          >
            <Phone className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </motion.article>
  );
}
