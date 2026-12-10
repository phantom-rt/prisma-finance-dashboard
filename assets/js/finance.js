export const categories = {
  salary: { type: 'income', icon: 'briefcase', color: '#a4efb8' },
  freelance: { type: 'income', icon: 'zap', color: '#8bdbc0' },
  home: { type: 'expense', icon: 'home', color: '#b1f4aa' },
  food: { type: 'expense', icon: 'cart', color: '#59cbb4' },
  transport: { type: 'expense', icon: 'car', color: '#6aabed' },
  leisure: { type: 'expense', icon: 'ticket', color: '#a697ea' },
  services: { type: 'expense', icon: 'layers', color: '#e7b475' },
  health: { type: 'expense', icon: 'heart', color: '#ec9dba' },
  other: { type: 'expense', icon: 'dots', color: '#9aa7b8' },
};

export const expenseCategories = Object.keys(categories).filter(key => categories[key].type === 'expense');
export const MAX_CENTS = 99_999_999_999;
export const MAX_ENTRIES = 5000;

export const FX_RATE_DATE = '2026-12-10';

// Currency units per EUR, scaled to six decimal places.
const unitsPerEuro = {
  USD: 1_085_500n, EUR: 1_000_000n, GBP: 834_180n, CHF: 932_400n,
  AUD: 1_648_600n, BRL: 6_200_300n, CAD: 1_553_000n, CNY: 7_242_700n,
  INR: 100_708_800n, JPY: 174_980_000n, KRW: 1_435_290_000n, MXN: 21_514_600n,
  SAR: 4_070_625n, SGD: 1_403_500n, ZAR: 18_909_900n,
};
// The Colombian reference rate is 348,637 centavos per USD.
const scaledCopCentavosPerEuro = 348_637n * unitsPerEuro.USD;

function scale(cents, numerator, denominator) {
  const absolute = BigInt(Math.abs(cents));
  const rounded = (absolute * numerator + denominator / 2n) / denominator;
  return (cents < 0 ? -1 : 1) * Number(rounded);
}

export function createRegionFormats({ locale, currency }) {
  const decimals = currency === 'COP' ? 2 : new Intl.NumberFormat(locale, { style: 'currency', currency })
    .resolvedOptions().maximumFractionDigits;
  const factor = 10 ** decimals;
  const localUnits = unitsPerEuro[currency] && unitsPerEuro[currency] * BigInt(factor);
  const toDisplay = cents => currency === 'COP' ? cents : scale(cents, localUnits, scaledCopCentavosPerEuro);
  const moneyOptions = { style: 'currency', currency, currencyDisplay: 'narrowSymbol' };
  const fractions = { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
  const prices = new Intl.NumberFormat(locale, { ...moneyOptions, ...fractions });
  const signedPrices = new Intl.NumberFormat(locale, { ...moneyOptions, ...fractions, signDisplay: 'always' });
  const wholePrices = new Intl.NumberFormat(locale, { ...moneyOptions, maximumFractionDigits: 0 });
  const signedWholePrices = new Intl.NumberFormat(locale, { ...moneyOptions, maximumFractionDigits: 0, signDisplay: 'always' });
  const axis = new Intl.NumberFormat(locale, { ...moneyOptions, notation: 'compact', maximumFractionDigits: 1 });
  const count = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  const month = new Intl.DateTimeFormat(locale, { calendar: 'gregory', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const shortMonth = new Intl.DateTimeFormat(locale, { calendar: 'gregory', month: 'short', timeZone: 'UTC' });
  const date = new Intl.DateTimeFormat(locale, { calendar: 'gregory', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const input = new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: decimals });
  const decimal = new Intl.NumberFormat(locale).formatToParts(1.1).find(part => part.type === 'decimal').value;
  const digits = new Map(Array.from({ length: 10 }, (_, value) => [input.format(value), String(value)]));

  return {
    money(cents, signed = false) {
      const amount = toDisplay(cents);
      const isWholeCop = currency === 'COP' && amount % factor === 0;
      const formatter = isWholeCop
        ? (signed ? signedWholePrices : wholePrices)
        : (signed ? signedPrices : prices);
      return formatter.format(amount / factor);
    },
    axis: cents => axis.format(toDisplay(Math.round(cents)) / factor),
    count: value => count.format(value),
    percent: value => percent.format(value / 100),
    monthLabel: (value, short = false) => (short ? shortMonth : month).format(new Date(`${value}-01T00:00:00Z`)),
    dateLabel: value => date.format(new Date(`${value}T00:00:00Z`)),
    amountInput: cents => input.format(toDisplay(cents) / factor),
    parseAmount(value) {
      const normalized = Array.from(value.trim(), char => digits.get(char) ?? (char === decimal ? '.' : char)).join('');
      const match = /^(\d{1,9})(?:[,.](\d{1,2}))?$/.exec(normalized);
      if (!match || (match[2]?.length ?? 0) > decimals) return null;
      const entered = Number(match[1]) * factor + Number((match[2] ?? '').padEnd(decimals, '0'));
      const cents = currency === 'COP' ? entered : scale(entered, scaledCopCentavosPerEuro, localUnits);
      return cents > 0 && cents <= MAX_CENTS ? cents : null;
    },
  };
}

export function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0')).join('-');
}

export function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isMonth(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}$/.test(value) && isDate(`${value}-01`);
}

export function shiftMonth(month, offset) {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}

export function summarize(transactions) {
  const result = { income: 0, expense: 0, balance: 0, byCategory: {} };
  for (const entry of transactions) {
    result[entry.type] += entry.cents;
    if (entry.type === 'expense') {
      result.byCategory[entry.category] = (result.byCategory[entry.category] ?? 0) + entry.cents;
    }
  }
  result.balance = result.income - result.expense;
  return result;
}

export function percentChange(current, previous) {
  if (previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}
