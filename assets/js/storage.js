import { categories, expenseCategories, isDate, isMonth, localDate, MAX_CENTS, MAX_ENTRIES, shiftMonth } from './finance.js';

export const STORAGE_KEY = 'prisma.workspace.v1';

const sampleEntries = [
  [1, 'Salario mensual', 'salary', 5_600_000],
  [2, 'Arriendo apartamento', 'home', 1_420_000],
  [3, 'Supermercado', 'food', 426_800],
  [4, 'Internet y telefonía', 'services', 128_900],
  [5, 'Recarga transporte', 'transport', 180_000],
  [6, 'Proyecto freelance', 'freelance', 1_250_000],
  [7, 'Plataformas digitales', 'leisure', 89_900],
  [8, 'Café y almuerzo', 'food', 128_500],
  [9, 'Mercado de la semana', 'food', 308_600],
  [10, 'Transporte urbano', 'transport', 68_000],
  [11, 'Cena con amigos', 'leisure', 134_400],
  [12, 'Servicios del hogar', 'services', 136_900],
];

export function createWorkspace(mode = 'demo', today = localDate()) {
  const workspace = { version: 1, mode, transactions: [], budgets: [] };
  if (mode === 'personal') return workspace;

  const currentMonth = today.slice(0, 7);
  const currentDay = Number(today.slice(8));
  const variations = [0, -8, 5, -17, -10, -25, -9, -13, -19, -16, -26, -24];
  for (let index = 0; index < variations.length; index += 1) {
    const month = shiftMonth(currentMonth, -index);
    for (const [day, description, category, pesos] of sampleEntries) {
      const date = `${month}-${String(index === 0 ? Math.min(day, currentDay) : day).padStart(2, '0')}`;
      const variation = index === 0 ? 0 : variations[index] + (categories[category].type === 'expense' ? day % 5 : 0);
      workspace.transactions.push({
        id: `demo-${month}-${day}`, description, category, date,
        type: categories[category].type,
        cents: pesos * (100 + variation),
      });
    }
    workspace.budgets.push(
      { month, category: 'food', cents: 1_050_000 * 100 },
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
  if (!validWorkspace(workspace)) throw new Error('El espacio guardado tiene un formato inválido.');
  return workspace;
}

export async function updateWorkspace(change, { replace = false } = {}) {
  const update = () => {
    const next = change(replace ? null : readWorkspace());
    if (!validWorkspace(next)) throw new Error('No se pudo validar el espacio de trabajo.');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  };

  // Los archivos locales pueden tener un origen opaco que el navegador rechaza en Web Locks.
  const locks = globalThis.location?.protocol === 'file:' ? undefined : navigator.locks;
  return locks ? locks.request(STORAGE_KEY, update) : update();
}
