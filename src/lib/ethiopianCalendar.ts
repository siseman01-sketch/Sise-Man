export type CalendarMode = 'ec' | 'gc';
export type LangCode = 'am' | 'en';

const EC_MONTHS_AM = [
  'መስከረም',
  'ጥቅምት',
  'ኅዳር',
  'ታኅሣሥ',
  'ጥር',
  'የካቲት',
  'መጋቢት',
  'ሚያዝያ',
  'ግንቦት',
  'ሰኔ',
  'ሐምሌ',
  'ነሐሴ',
  'ጳጉሜን',
] as const;

const EC_MONTHS_EN = [
  'Meskerem',
  'Tikimt',
  'Hidar',
  'Tahsas',
  'Tir',
  'Yekatit',
  'Megabit',
  'Miyazya',
  'Ginbot',
  'Sene',
  'Hamle',
  'Nehase',
  'Pagume',
] as const;

const GC_MONTHS_AM = [
  'ጃንዋሪ',
  'ፌብሩዋሪ',
  'ማርች',
  'ኤፕሪል',
  'ሜይ',
  'ጁን',
  'ጁላይ',
  'ኦገስት',
  'ሴፕቴምበር',
  'ኦክቶበር',
  'ኖቬምበር',
  'ዲሴምበር',
] as const;

const GC_MONTHS_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const ETHIOPIAN_EPOCH_JDN = 1724221; // Meskerem 1, 1 EC in JDN

function gregorianToJdn(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export interface EthiopianDate {
  year: number;
  month: number; // 1..13
  day: number; // 1..30 (or 1..6 for Pagume)
}

export function gregorianToEthiopian(dateInput: Date | string): EthiopianDate {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const gYear = date.getUTCFullYear();
  const gMonth = date.getUTCMonth() + 1;
  const gDay = date.getUTCDate();

  const jdn = gregorianToJdn(gYear, gMonth, gDay);
  const r = (jdn - ETHIOPIAN_EPOCH_JDN) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);

  const year =
    4 * Math.floor((jdn - ETHIOPIAN_EPOCH_JDN) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460) +
    1;
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;

  return { year, month, day };
}

export function formatDateLocalized(
  dateInput: Date | string,
  calendar: CalendarMode,
  lang: LangCode
): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  if (calendar === 'ec') {
    const ec = gregorianToEthiopian(date);
    const monthName =
      lang === 'am'
        ? EC_MONTHS_AM[ec.month - 1] ?? EC_MONTHS_AM[0]
        : EC_MONTHS_EN[ec.month - 1] ?? EC_MONTHS_EN[0];
    return lang === 'am'
      ? `${monthName} ${ec.day}፣ ${ec.year} ዓ.ም`
      : `${monthName} ${ec.day}, ${ec.year} EC`;
  }

  const gYear = date.getUTCFullYear();
  const gMonth = date.getUTCMonth();
  const gDay = date.getUTCDate();
  const monthName =
    lang === 'am' ? GC_MONTHS_AM[gMonth] : GC_MONTHS_EN[gMonth];
  return `${monthName} ${gDay}, ${gYear}`;
}

export function formatEtb(amount: number, lang: LangCode): string {
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return lang === 'am' ? `${formatted} ብር` : `${formatted} ETB`;
}
