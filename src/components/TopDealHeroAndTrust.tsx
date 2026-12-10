import React from 'react';
import {
  CreditCard,
  Headphones,
  PhoneCall,
  RotateCcw,
  Send,
  ShieldCheck,
  Tag,
  Truck,
} from 'lucide-react';
import type { LangCode } from '../lib/ethiopianCalendar';
import { COPY } from '../lib/i18n';

export interface TopDealHeroAndTrustProps {
  lang: LangCode;
  lowDataMode: boolean;
  loading?: boolean;
  cityLabel: string;
  selectedCategory: string | null;
  onSelectCategory: (matchKeyword: string | null, targetType: 'all' | 'product' | 'digital' | 'rental') => void;
  onStartSelling: () => void;
}

const CIRCLE_CATEGORIES = [
  {
    id: 'electronics',
    labelAm: 'ኤሌክትሮኒክስ',
    labelEn: 'Electronics',
    matchKeyword: 'Electronics',
    targetType: 'product' as const,
    image: '/src/assets/images/product_tech_bundle_1796303176343.jpg',
  },
  {
    id: 'fashion',
    labelAm: 'ፋሽን እና ሸማ',
    labelEn: 'Fashion & Crafts',
    matchKeyword: 'Fashion',
    targetType: 'product' as const,
    image: '/src/assets/images/product_habesha_kemis_1796303175758.jpg',
  },
  {
    id: 'food',
    labelAm: 'ምግብ እና ቡና',
    labelEn: 'Food & Coffee',
    matchKeyword: 'Agriculture',
    targetType: 'product' as const,
    image: '/src/assets/images/product_honey_coffee_1796303175220.jpg',
  },
  {
    id: 'digital',
    labelAm: 'ዲጂታል ምርቶች',
    labelEn: 'Digital Goods',
    matchKeyword: 'Digital',
    targetType: 'digital' as const,
    image: '/src/assets/images/product_digital_templates_1796303438585.jpg',
  },
  {
    id: 'houses',
    labelAm: 'ቤቶች እና ቢሮ',
    labelEn: 'Homes & Offices',
    matchKeyword: 'Apartments',
    targetType: 'rental' as const,
    image: '/src/assets/images/showcase_addis_rentals_1796287358324.jpg',
  },
  {
    id: 'cars',
    labelAm: 'መኪና ኪራይ',
    labelEn: 'Cars & 4x4',
    matchKeyword: 'Cars',
    targetType: 'rental' as const,
    image: '/src/assets/images/rental_suv_highlands_1796303177875.jpg',
  },
];

const HERO_SLIDES = [
  {
    id: 'crafts-offer',
    badgeAm: 'ልዩ ቅናሽ',
    badgeEn: 'Special Deal',
    titleAm: 'ማራኪገበያ ልዩ የገበያ ቅናሽ',
    titleEn: 'SPECIAL OFFER — UP TO 30% OFF',
    subAm: 'በከተማዎ ቅድሚያ የተረጋገጡ ሻጮች፣ ዲጂታል ምርቶች እና ኪራዮች።',
    subEn: 'Shop curated artisans, electronics, and city-first rentals across Ethiopia.',
    ctaAm: 'ምርቶችን ይመልከቱ',
    ctaEn: 'Browse Products',
    image: '/src/assets/images/hero_ethiopian_bazaar_1796303174977.jpg',
    targetType: 'product' as const,
    gradient: 'from-[#F9B208] via-[#F58D16] to-[#E66317]',
  },
  {
    id: 'rentals-offer',
    badgeAm: 'የተረጋገጡ ኪራዮች',
    badgeEn: 'Verified Rentals',
    titleAm: 'አዲስ አበባ እና ክልሎች የቤትና የ4x4 ኪራይ',
    titleEn: 'MODERN APARTMENTS, OFFICES & 4x4 SUVs',
    subAm: 'በStrict KYC የተረጋገጡ አከራዮች በቀጥታ ከከተማዎ።',
    subEn: 'Direct inspection booking with licensed landlords in Bole, Kazanchis & beyond.',
    ctaAm: 'ኪራይ ይፈልጉ',
    ctaEn: 'Explore Rentals',
    image: '/src/assets/images/rental_kazanchis_office_1796303177049.jpg',
    targetType: 'rental' as const,
    gradient: 'from-[#1B56B5] via-[#2164CC] to-[#124392]',
  },
];

export const TopDealHeroAndTrust: React.FC<TopDealHeroAndTrustProps> = ({
  lang,
  lowDataMode,
  loading = false,
  cityLabel,
  selectedCategory,
  onSelectCategory,
  onStartSelling,
}) => {
  const t = COPY[lang];

  const promoTiles = [
    {
      id: 'tile-elec',
      titleAm: 'ስማርት ስልክ እና ላፕቶፕ',
      titleEn: 'TECH & LAPTOPS',
      subAm: 'ከ46,500 ብር',
      subEn: 'From 46,500 ETB',
      tagAm: 'ትኩስ',
      tagEn: 'HOT',
      bg: 'from-[#0F766E] to-[#0D5953]',
      image: '/src/assets/images/product_tech_bundle_1796303176343.jpg',
      matchKeyword: 'Electronics',
      targetType: 'product' as const,
    },
    {
      id: 'tile-fashion',
      titleAm: 'የሀበሻ ሸማ እና ልብስ',
      titleEn: 'HABESHA FASHION',
      subAm: 'ከ4,850 ብር',
      subEn: 'From 4,850 ETB',
      tagAm: 'ቅናሽ',
      tagEn: '-10%',
      bg: 'from-[#C0392B] to-[#96281B]',
      image: '/src/assets/images/product_habesha_kemis_1796303175758.jpg',
      matchKeyword: 'Fashion',
      targetType: 'product' as const,
    },
    {
      id: 'tile-leather',
      titleAm: 'ቆዳ ቦርሳ እና መሶብ',
      titleEn: 'LEATHER & HOME',
      subAm: 'ከ7,200 ብር',
      subEn: 'From 7,200 ETB',
      tagAm: 'ጥበብ',
      tagEn: 'CRAFT',
      bg: 'from-[#6D4C41] to-[#4E342E]',
      image: '/src/assets/images/showcase_artisan_goods_1796287357837.jpg',
      matchKeyword: 'Leather',
      targetType: 'product' as const,
    },
    {
      id: 'tile-digital',
      titleAm: 'የንግድ ዲጂታል ቴምፕሌት',
      titleEn: 'DIGITAL PACKS',
      subAm: '950 ብር ብቻ',
      subEn: 'Only 950 ETB',
      tagAm: 'ዲጂታል',
      tagEn: 'INSTANT',
      bg: 'from-[#1E6FB8] to-[#15528A]',
      image: '/src/assets/images/product_digital_templates_1796303438585.jpg',
      matchKeyword: 'Digital',
      targetType: 'digital' as const,
    },
    {
      id: 'tile-honey',
      titleAm: 'ንፁህ ማር እና ይርጋጨፌ ቡና',
      titleEn: 'HONEY & COFFEE',
      subAm: 'ከ1,450 ብር',
      subEn: 'From 1,450 ETB',
      tagAm: 'ኦርጋኒክ',
      tagEn: 'FRESH',
      bg: 'from-[#D97706] to-[#B45309]',
      image: '/src/assets/images/product_honey_coffee_1796303175220.jpg',
      matchKeyword: 'Agriculture',
      targetType: 'product' as const,
    },
    {
      id: 'tile-suv',
      titleAm: '4x4 መኪና እና ቤት ኪራይ',
      titleEn: 'SUVs & APARTMENTS',
      subAm: 'ከ6,500 ብር/ቀን',
      subEn: 'From 6,500 ETB/d',
      tagAm: 'ኪራይ',
      tagEn: 'RENTAL',
      bg: 'from-[#2E7D32] to-[#1B5E20]',
      image: '/src/assets/images/rental_suv_highlands_1796303177875.jpg',
      matchKeyword: 'Cars',
      targetType: 'rental' as const,
    },
  ];

  const trustItems = [
    { icon: Truck, title: t.trust1Title, sub: t.trust1Sub },
    { icon: RotateCcw, title: t.trust3Title, sub: t.trust3Sub },
    { icon: CreditCard, title: t.trust4Title, sub: t.trust4Sub },
    { icon: ShieldCheck, title: t.trust5Title, sub: t.trust5Sub },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 space-y-5">
      {/* HERO MOSAIC: CSS-ONLY HORIZONTAL SCROLL-SNAP HERO + RIGHT 6 PROMO TILES */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch" aria-hidden="true">
          <div className="lg:col-span-7 min-h-[260px] sm:min-h-[320px] rounded-md bg-slate-200 dark:bg-slate-800 animate-pulse p-6 flex flex-col justify-end gap-3">
            <div className="h-5 w-28 rounded bg-slate-300 dark:bg-slate-700" />
            <div className="h-8 w-3/4 rounded bg-slate-300 dark:bg-slate-700" />
            <div className="h-4 w-2/3 rounded bg-slate-300 dark:bg-slate-700" />
            <div className="h-9 w-36 rounded bg-slate-300 dark:bg-slate-700" />
          </div>
          <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="min-h-[100px] rounded-md bg-slate-200 dark:bg-slate-800 animate-pulse p-3 flex flex-col justify-between"
              >
                <div className="h-4 w-12 rounded bg-slate-300 dark:bg-slate-700" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-4/5 rounded bg-slate-300 dark:bg-slate-700" />
                  <div className="h-3 w-1/2 rounded bg-slate-300 dark:bg-slate-700" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          {/* Lightweight CSS-only horizontal scroll-snap campaign banner (zero JS slider overhead) */}
          <div className="lg:col-span-7 relative rounded-md overflow-hidden shadow-sm">
            <div
              role="region"
              aria-label={lang === 'am' ? 'ዋና የገበያ ማስታወቂያዎች' : 'Featured Market Campaigns'}
              className="flex overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar h-full"
            >
              {HERO_SLIDES.map((slide, idx) => (
                <div
                  key={slide.id}
                  id={`hero-slide-${slide.id}`}
                  className={`relative w-full shrink-0 snap-start bg-gradient-to-br ${slide.gradient} text-white ${
                    lowDataMode ? 'min-h-[175px]' : 'min-h-[260px] sm:min-h-[320px]'
                  } flex flex-col justify-between`}
                >
                  {!lowDataMode && (
                    <img
                      src={slide.image}
                      alt=""
                      aria-hidden="true"
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      fetchPriority={idx === 0 ? 'high' : 'low'}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-cover opacity-35 mix-blend-multiply"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/30 to-transparent"
                  />

                  <div className="relative z-10 p-5 sm:p-8 flex-1 flex flex-col justify-center max-w-lg space-y-3">
                    <div className="inline-flex items-center gap-2 self-start bg-[#E53E3E] text-white text-[11px] font-bold px-2.5 py-1 rounded">
                      <Tag className="w-3 h-3" aria-hidden="true" />
                      <span>{lang === 'am' ? slide.badgeAm : slide.badgeEn}</span>
                      <span aria-hidden="true">·</span>
                      <span>{cityLabel}</span>
                    </div>

                    <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight leading-tight text-white text-balance drop-shadow-sm">
                      {lang === 'am' ? slide.titleAm : slide.titleEn}
                    </h1>

                    <p className="text-xs sm:text-sm text-white/95 leading-relaxed max-w-md">
                      {lang === 'am' ? slide.subAm : slide.subEn}
                    </p>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCategory(null, slide.targetType);
                          document.getElementById('discovery-section')?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="rounded bg-[#FFCA18] text-[#111827] px-4 py-2 text-xs font-bold hover:brightness-105 transition-all whitespace-nowrap shadow-sm"
                      >
                        {lang === 'am' ? slide.ctaAm : slide.ctaEn}
                      </button>
                      <button
                        type="button"
                        onClick={onStartSelling}
                        className="rounded bg-white/15 border border-white/35 text-white px-3.5 py-2 text-xs font-semibold hover:bg-white/25 transition-colors whitespace-nowrap"
                      >
                        {t.heroBtnStartSelling}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pure CSS anchor jump indicators (zero JS click state) */}
            <div className="absolute bottom-3 left-5 sm:left-8 z-20 flex items-center gap-2">
              {HERO_SLIDES.map((s, idx) => (
                <a
                  key={s.id}
                  href={`#hero-slide-${s.id}`}
                  aria-label={`${lang === 'am' ? 'ስላይድ' : 'Slide'} ${idx + 1}`}
                  className="px-2 py-0.5 rounded-full bg-black/45 hover:bg-[#FFCA18] hover:text-[#111827] text-white text-[10px] font-bold transition-colors"
                >
                  {idx + 1}
                </a>
              ))}
            </div>
          </div>

          {/* Right 2x3 Promo Tile Grid */}
          <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
            {promoTiles.map((tile) => (
              <button
                key={tile.id}
                type="button"
                onClick={() => {
                  onSelectCategory(tile.matchKeyword, tile.targetType);
                  document.getElementById('catalog-explorer')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`group relative rounded-md overflow-hidden bg-gradient-to-br ${tile.bg} text-white p-3 text-left flex flex-col justify-between min-h-[100px] shadow-sm hover:-translate-y-0.5 transition-transform`}
              >
                {!lowDataMode && (
                  <img
                    src={tile.image}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="absolute right-0 bottom-0 top-0 w-1/2 h-full object-cover opacity-45 group-hover:opacity-60 transition-opacity"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/30 to-transparent"
                />
                <div className="relative z-10 flex items-center justify-between gap-1">
                  <span className="text-[10px] font-bold bg-[#FFCA18] text-[#111827] px-1.5 py-0.5 rounded">
                    {lang === 'am' ? tile.tagAm : tile.tagEn}
                  </span>
                </div>
                <div className="relative z-10 mt-2 max-w-[78%]">
                  <div className="text-xs font-bold leading-tight line-clamp-2 text-white">
                    {lang === 'am' ? tile.titleAm : tile.titleEn}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-[#FFCA18] mt-0.5">
                    {lang === 'am' ? tile.subAm : tile.subEn}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 5-COLUMN SERVICE / TRUST + ETHIOPIAN SUPPORT QUICK ACTIONS BAR */}
      <div className="rounded-md bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 px-4 py-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {trustItems.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-blue-50 dark:bg-slate-800 text-[var(--brand-primary)] dark:text-blue-400 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                  {item.title}
                </div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                  {item.sub}
                </div>
              </div>
            </div>
          );
        })}

        {/* Direct Support Quick Actions: Telegram, WhatsApp, Direct Phone */}
        <div className="flex items-center gap-3 sm:col-span-2 lg:col-span-1">
          <span className="w-9 h-9 rounded-full bg-blue-50 dark:bg-slate-800 text-[var(--brand-primary)] dark:text-blue-400 flex items-center justify-center shrink-0">
            <Headphones className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-neutral-900 dark:text-white truncate">
              {t.trust2Title}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <a
                href="https://t.me/ethiopiamarketplace"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded bg-[#229ED9]/10 text-[#1D8AC0] dark:text-[#56B8E6] px-2 py-0.5 text-[10px] font-bold hover:bg-[#229ED9]/20"
              >
                <Send className="w-2.5 h-2.5" aria-hidden="true" />
                <span>{t.supportTelegram}</span>
              </a>
              <a
                href="https://wa.me/251911000000"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded bg-[#25D366]/15 text-[#15803D] dark:text-[#4ADE80] px-2 py-0.5 text-[10px] font-bold hover:bg-[#25D366]/25"
              >
                <span>{t.supportWhatsApp}</span>
              </a>
              <a
                href="tel:+251911000000"
                className="inline-flex items-center gap-1 rounded bg-neutral-100 dark:bg-slate-800 text-neutral-800 dark:text-slate-200 px-2 py-0.5 text-[10px] font-mono font-bold hover:bg-neutral-200 dark:hover:bg-slate-700"
              >
                <PhoneCall className="w-2.5 h-2.5" aria-hidden="true" />
                <span>{lang === 'am' ? 'ይደውሉ' : 'Call'}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* 6-CIRCLE CATEGORY PHOTO SHOWCASE (WITH SKELETON PLACEHOLDERS) */}
      {loading ? (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-4 py-1" aria-hidden="true">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} className="flex flex-col items-center">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-slate-200 dark:bg-slate-800 animate-pulse" />
              <div className="-mt-3 h-5 w-20 rounded-full bg-slate-300 dark:bg-slate-700 animate-pulse" />
            </div>
          ))}
        </div>
      ) : lowDataMode ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 py-1">
          {CIRCLE_CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.matchKeyword;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  if (isActive) {
                    onSelectCategory(null, 'all');
                  } else {
                    onSelectCategory(cat.matchKeyword, cat.targetType);
                    document.getElementById('catalog-explorer')?.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className={`rounded-md border px-3 py-2.5 text-xs font-bold text-center transition-colors ${
                  isActive
                    ? 'bg-[var(--brand-primary)] border-[var(--brand-primary)] text-white'
                    : 'bg-white dark:bg-slate-900 border-neutral-200 dark:border-slate-800 text-neutral-800 dark:text-slate-100 hover:border-[var(--brand-primary)]'
                }`}
              >
                {lang === 'am' ? cat.labelAm : cat.labelEn}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-4 py-1">
          {CIRCLE_CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.matchKeyword;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  if (isActive) {
                    onSelectCategory(null, 'all');
                  } else {
                    onSelectCategory(cat.matchKeyword, cat.targetType);
                    document.getElementById('catalog-explorer')?.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className="group flex flex-col items-center text-center focus:outline-none"
              >
                <div
                  className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-2 transition-all ${
                    isActive
                      ? 'border-[var(--brand-primary)] ring-2 ring-[#FFCA18] scale-105'
                      : 'border-white dark:border-slate-800 shadow-sm group-hover:scale-105'
                  }`}
                >
                  <img
                    src={cat.image}
                    alt={lang === 'am' ? cat.labelAm : cat.labelEn}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <span
                  className={`relative z-10 -mt-3.5 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold shadow-sm whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-[var(--brand-primary)] text-white'
                      : 'bg-[#FFCA18] text-[#111827]'
                  }`}
                >
                  {lang === 'am' ? cat.labelAm : cat.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
