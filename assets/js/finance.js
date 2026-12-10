export const categories = {
  salary: { name: 'Salario', type: 'income', icon: 'briefcase', color: '#a4efb8' },
  freelance: { name: 'Trabajo freelance', type: 'income', icon: 'zap', color: '#8bdbc0' },
  home: { name: 'Vivienda', type: 'expense', icon: 'home', color: '#b1f4aa' },
  food: { name: 'Alimentación', type: 'expense', icon: 'cart', color: '#59cbb4' },
  transport: { name: 'Transporte', type: 'expense', icon: 'car', color: '#6aabed' },
  leisure: { name: 'Ocio', type: 'expense', icon: 'ticket', color: '#a697ea' },
  services: { name: 'Servicios', type: 'expense', icon: 'layers', color: '#e7b475' },
  health: { name: 'Salud', type: 'expense', icon: 'heart', color: '#ec9dba' },
  other: { name: 'Otros gastos', type: 'expense', icon: 'dots', color: '#9aa7b8' },
};

export const expenseCategories = Object.keys(categories).filter(key => categories[key].type === 'expense');
export const MAX_CENTS = 99_999_999_999;
export const MAX_ENTRIES = 5000;

const wholeMoneyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
const fractionalMoneyFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const monthFormatter = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const shortMonthFormatter = new Intl.DateTimeFormat('es-CO', { month: 'short', timeZone: 'UTC' });
const dateFormatter = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function money(cents) {
  const formatter = cents % 100 === 0 ? wholeMoneyFormatter : fractionalMoneyFormatter;
  return formatter.format(cents / 100);
}

export function amountInput(cents) {
  const pesos = Math.floor(cents / 100);
  const fraction = cents % 100;
  return fraction ? `${pesos},${String(fraction).padStart(2, '0')}` : String(pesos);
}

// Los montos se convierten a centavos enteros desde el texto, antes de hacer operaciones.
export function parseAmount(value) {
  const match = /^(\d{1,9})(?:[,.](\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return cents > 0 && cents <= MAX_CENTS ? cents : null;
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

export function monthLabel(month, short = false) {
  const label = (short ? shortMonthFormatter : monthFormatter).format(new Date(`${month}-01T00:00:00Z`));
  return label[0].toLocaleUpperCase('es-CO') + label.slice(1).replace(/\.$/, '');
}

export function dateLabel(date) {
  return dateFormatter.format(new Date(`${date}T00:00:00Z`));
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
