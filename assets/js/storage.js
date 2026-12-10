import { regions, translate } from './i18n.js';
import { categories, expenseCategories, isDate, isMonth, localDate, MAX_CENTS, MAX_ENTRIES, shiftMonth } from './finance.js';

export const STORAGE_KEY = 'prisma.workspace.v1';

const REGION_KEY = 'prisma.region';

export function readRegion() {
  try {
    const saved = localStorage.getItem(REGION_KEY);
    if (regions.some(region => region.locale === saved)) return saved;
  } catch {
    // Region selection still works for the current session.
  }
  return regions[0].locale;
}

export function saveRegion(locale) {
  try {
    localStorage.setItem(REGION_KEY, locale);
  } catch {
    // Region selection still works for the current session.
  }
}

// Each row includes the previous demo descriptions for compatibility with saved guest workspaces.
const sampleEntries = [
  [1,"sampleRetainer","salary",5600000,"Salario mensual","Monthly salary"],
  [2,"sampleRent","home",1420000,"Arriendo apartamento","Apartment rent"],
  [3,"sampleSupplies","food",426800,"Supermercado","Groceries"],
  [4,"sampleInternet","services",128900,"Internet y telefonía","Internet and phone"],
  [5,"sampleFreight","transport",180000,"Recarga transporte","Transit top-up"],
  [6,"sampleProject","freelance",1250000,"Proyecto freelance","Freelance project"],
  [7,"sampleStaffExpense","health",89900,"Plataformas digitales","Streaming subscriptions","leisure"],
  [8,"sampleLunch","food",128500,"Café y almuerzo","Coffee and lunch"],
  [9,"sampleContractor","health",308600,"Mercado de la semana","Weekly groceries","food"],
  [10,"sampleTransit","transport",68000,"Transporte urbano","Public transit"],
  [11,"sampleCampaign","leisure",134400,"Cena con amigos","Dinner with friends"],
  [12,"sampleUtilities","services",136900,"Servicios del hogar","Household utilities"],
];

function sampleFor(entry) {
  const match = /^demo-\d{4}-\d{2}-(\d{1,2})$/.exec(entry.id);
  return match ? sampleEntries[Number(match[1]) - 1] : undefined;
}

export function transactionDescription(entry, locale) {
  const sample = sampleFor(entry);
  if (!sample) return entry.description;
  const [, name, category] = sample;
  return entry.category === category && entry.description === translate('en-US', name)
    ? translate(locale, name)
    : entry.description;
}

export function createWorkspace(mode = 'demo', today = localDate()) {
  const workspace = { version: 1, mode, transactions: [], budgets: [] };
  if (mode === 'personal') return workspace;

  const currentMonth = today.slice(0, 7);
  const currentDay = Number(today.slice(8));
  const variations = [0, -8, 5, -17, -10, -25, -9, -13, -19, -16, -26, -24];
  for (let index = 0; index < variations.length; index += 1) {
    const month = shiftMonth(currentMonth, -index);
    for (const [day, name, category, pesos] of sampleEntries) {
      const date = `${month}-${String(index === 0 ? Math.min(day, currentDay) : day).padStart(2, '0')}`;
      const variation = index === 0 ? 0 : variations[index] + (categories[category].type === 'expense' ? day % 5 : 0);
      workspace.transactions.push({
        id: `demo-${month}-${day}`, description: translate('en-US', name), category, date,
        type: categories[category].type,
        cents: pesos * (100 + variation),
      });
    }
    workspace.budgets.push(
      { month, category: 'health', cents: 480_000 * 100 },
      { month, category: 'transport', cents: 420_000 * 100 },
      { month, category: 'leisure', cents: 210_000 * 100 },
    );
  }
  return workspace;
}

function validMoney(value) {
  return Number.isSafeInteger(value) && value > 0 && value <= MAX_CENTS;
}

function validWorkspace(data) {
  if (data?.version !== 1 || !['demo', 'personal'].includes(data.mode)
    || !Array.isArray(data.transactions) || data.transactions.length > MAX_ENTRIES
    || !Array.isArray(data.budgets)) return false;

  const validEntries = data.transactions.every(entry =>
    entry && typeof entry.id === 'string' && entry.id
    && typeof entry.description === 'string' && entry.description.trim().length > 0 && entry.description.length <= 70
    && Object.hasOwn(categories, entry.category) && categories[entry.category].type === entry.type
    && validMoney(entry.cents) && isDate(entry.date));
  const validBudgets = data.budgets.every(budget =>
    budget && expenseCategories.includes(budget.category) && isMonth(budget.month) && validMoney(budget.cents));

  return validEntries && validBudgets
    && new Set(data.transactions.map(entry => entry.id)).size === data.transactions.length
    && new Set(data.budgets.map(budget => `${budget.month}/${budget.category}`)).size === data.budgets.length;
}

export function readWorkspace(storage = localStorage) {
  const value = storage.getItem(STORAGE_KEY);
  if (value === null) return null;
  const workspace = JSON.parse(value);
  if (!validWorkspace(workspace)) throw new Error('The saved workspace has an invalid format.');
  if (workspace.mode !== 'demo') return workspace;

  // Update the original demo rows without replacing user-entered descriptions.
  workspace.transactions = workspace.transactions.map(entry => {
    const sample = sampleFor(entry);
    if (!sample) return entry;
    const [, name, category, , spanish, english, previousCategory = category] = sample;
    return entry.category === previousCategory && [spanish, english].includes(entry.description)
      ? { ...entry, category, description: translate('en-US', name) }
      : entry;
  });
  return workspace;
}

export async function updateWorkspace(change, { replace = false } = {}) {
  const update = () => {
    const next = change(replace ? null : readWorkspace());
    if (!validWorkspace(next)) throw new Error('The workspace could not be validated.');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  };

  // Local files may have an opaque origin that the browser rejects in Web Locks.
  const locks = globalThis.location?.protocol === 'file:' ? undefined : navigator.locks;
  return locks ? locks.request(STORAGE_KEY, update) : update();
}
