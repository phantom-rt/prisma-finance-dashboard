import { computed, createApp, nextTick, onMounted, reactive, ref, watch, watchEffect } from 'vue/dist/vue.esm-browser.prod.js';
import { amountInput, categories, dateLabel, isDate, isMonth, localDate, MAX_ENTRIES, money, monthLabel, parseAmount, percentChange, shiftMonth, summarize } from './finance.js';
import { createWorkspace, readWorkspace, STORAGE_KEY, updateWorkspace } from './storage.js';
import { chartRenderer, flowSeries } from './charts.js';
import spriteSource from '../img/icons.svg';

const pages = [
  { id: 'resumen', label: 'Resumen', icon: 'overview', title: 'Tu panorama financiero', description: 'Consulta tu balance y sigue el ritmo de tus ingresos y gastos.' },
  { id: 'movimientos', label: 'Movimientos', icon: 'transactions', title: 'Movimientos', description: 'Registra y consulta los ingresos y gastos de tu mes.' },
  { id: 'presupuestos', label: 'Presupuestos', icon: 'target', title: 'Presupuestos', description: 'Define límites mensuales y sigue tu gasto por categoría.' },
  { id: 'ajustes', label: 'Ajustes', icon: 'settings', title: 'Ajustes', description: 'Administra los datos de tu espacio de trabajo.' },
];

const Icon = {
  props: { name: { type: String, required: true } },
  template: '<svg class="icon" aria-hidden="true" focusable="false"><use :href="\'#\' + name"></use></svg>',
};

const BudgetProgress = {
  props: { budget: { type: Object, required: true } },
  setup: () => ({ money }),
  template: `
    <div class="budget-item" :class="{ 'over-budget': budget.remaining < 0 }" :style="{ '--budget-color': budget.color }">
      <div class="budget-label"><span><span class="dot"></span>{{ budget.name }}</span><strong>{{ budget.percent }} %</strong></div>
      <div class="track" role="progressbar" :aria-label="'Presupuesto de ' + budget.name" :aria-valuenow="Math.min(100, budget.percent)" :aria-valuetext="budget.percent + ' % del límite'">
        <span :style="{ width: Math.min(100, budget.percent) + '%' }"></span>
      </div>
      <p>{{ money(budget.spent) }} <span>de {{ money(budget.cents) }}</span></p>
    </div>`,
};

function currentPage() {
  const hash = window.location.hash.slice(1);
  return pages.some(item => item.id === hash) ? hash : 'resumen';
}

function normalize(value) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es-CO');
}

function signedAmount(entry) {
  return (entry.type === 'income' ? '+' : '−') + money(entry.cents);
}

function newEntryId() {
  return crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2, '0')).join('');
}

const App = {
  setup() {
    const today = localDate();
    const currentMonth = today.slice(0, 7);
    const demo = createWorkspace('demo', today);
    const workspace = ref(null);
    const storageError = ref('');
    const page = ref(currentPage());
    const month = ref(currentMonth);
    const range = ref(6);
    const seriesVisible = reactive({ income: true, expense: true });
    const query = ref('');
    const filterType = ref('');
    const filterCategory = ref('');
    const working = ref(false);
    const form = ref(null);
    const pending = ref(null);
    const formError = ref('');
    const toast = ref(null);
    const mainArea = ref(null);
    const flowCanvas = ref(null);
    const donutCanvas = ref(null);
    const editor = ref(null);
    const confirmation = ref(null);
    let lastTrigger;
    let toastTimer;

    function loadWorkspace() {
      try {
        workspace.value = readWorkspace();
        storageError.value = '';
      } catch {
        storageError.value = 'No se pudo leer el espacio guardado. Puedes crear un espacio nuevo desde Ajustes.';
      }
    }

    loadWorkspace();
    const mode = computed(() => workspace.value?.mode ?? 'preview');
    const data = computed(() => workspace.value ?? demo);
    const activePage = computed(() => pages.find(item => item.id === page.value));
    const monthIndex = computed(() => {
      const index = new Map();
      for (const entry of data.value.transactions) {
        const key = entry.date.slice(0, 7);
        if (!index.has(key)) index.set(key, []);
        index.get(key).push(entry);
      }
      return index;
    });
    const months = computed(() => {
      const options = Array.from({ length: 12 }, (_, index) => shiftMonth(currentMonth, -index));
      return [...new Set([month.value, ...options, ...monthIndex.value.keys(), ...data.value.budgets.map(budget => budget.month)])].sort().reverse();
    });
    const monthlyEntries = computed(() => (monthIndex.value.get(month.value) ?? []).slice().reverse()
      .sort((first, second) => second.date.localeCompare(first.date)));
    const recent = computed(() => monthlyEntries.value.slice(0, 4));
    const totals = computed(() => summarize(monthlyEntries.value));
    const previousTotals = computed(() => summarize(monthIndex.value.get(shiftMonth(month.value, -1)) ?? []));
    const metrics = computed(() => [
      { key: 'balance', icon: 'wallet', label: 'Balance del mes' },
      { key: 'income', icon: 'income', label: 'Ingresos' },
      { key: 'expense', icon: 'expense', label: 'Gastos' },
    ].map(metric => {
      const change = percentChange(totals.value[metric.key], previousTotals.value[metric.key]);
      const isImprovement = metric.key === 'expense' ? change < 0 : change > 0;
      const formatted = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 }).format(Math.abs(change));
      return { ...metric, change, tone: change === 0 ? '' : isImprovement ? 'positive' : 'negative', delta: `${change > 0 ? '↑ ' : change < 0 ? '↓ ' : ''}${formatted} %` };
    }));
    const timeline = computed(() => Array.from({ length: range.value }, (_, index) => {
      const key = shiftMonth(month.value, index - range.value + 1);
      return { month: key, ...summarize(monthIndex.value.get(key) ?? []) };
    }));
    const spending = computed(() => Object.entries(totals.value.byCategory).map(([key, cents]) => ({
      key, cents, ...categories[key], share: Math.round(cents * 100 / totals.value.expense),
    })).sort((first, second) => second.cents - first.cents));
    const budgetRows = computed(() => data.value.budgets.filter(budget => budget.month === month.value).map(budget => {
      const spent = totals.value.byCategory[budget.category] ?? 0;
      return { ...budget, ...categories[budget.category], spent, remaining: budget.cents - spent, percent: Math.round(spent * 100 / budget.cents) };
    }));

    const filterOptions = computed(() => Object.entries(categories).filter(([, category]) => !filterType.value || category.type === filterType.value));
    const filtered = computed(() => {
      const term = normalize(query.value.trim());
      return monthlyEntries.value.filter(entry =>
        (!filterType.value || entry.type === filterType.value)
        && (!filterCategory.value || entry.category === filterCategory.value)
        && (!term || normalize(entry.description + ' ' + categories[entry.category].name).includes(term)));
    });
    const formCategories = computed(() => Object.entries(categories).filter(([, category]) => category.type === form.value?.type));
    const formTitle = computed(() => {
      if (form.value?.kind === 'entry') return form.value.original ? 'Editar movimiento' : 'Nuevo movimiento';
      return form.value?.original ? 'Editar presupuesto' : 'Nuevo presupuesto';
    });

    function focusMain() {
      mainArea.value?.focus();
    }

    function clearFilters() {
      query.value = '';
      filterType.value = '';
      filterCategory.value = '';
    }

    function showCategory(category) {
      query.value = '';
      filterType.value = 'expense';
      filterCategory.value = category;
    }

    function toggleSeries(key) {
      seriesVisible[key] = !seriesVisible[key];
    }

    function announce(text, error = false) {
      clearTimeout(toastTimer);
      toast.value = { text, error };
      toastTimer = setTimeout(() => { toast.value = null; }, 5000);
    }

    async function commit(change, onSuccess, onError, options) {
      if (working.value) return;
      working.value = true;
      formError.value = '';
      try {
        workspace.value = await updateWorkspace(change, options);
        storageError.value = '';
        onSuccess();
      } catch (error) {
        onError(error instanceof UserError ? error.message : 'No se pudieron guardar los cambios. Revisa el almacenamiento del navegador e inténtalo de nuevo.');
      } finally {
        working.value = false;
      }
    }

    function startDemo() {
      return commit(current => current ?? demo, () => announce('Sesión de invitado iniciada.'), message => announce(message, true));
    }

    async function showDialog(dialog) {
      lastTrigger = document.activeElement;
      formError.value = '';
      await nextTick();
      if (!dialog.open) dialog.showModal();
    }

    function handleCancel(event) {
      if (working.value) event.preventDefault();
    }

    function restoreFocus() {
      if (lastTrigger?.isConnected) lastTrigger.focus();
      else focusMain();
      lastTrigger = null;
    }

    function openEntry(entry) {
      const date = month.value === currentMonth ? today : `${month.value}-01`;
      form.value = {
        kind: 'entry', original: entry?.id, id: entry?.id ?? newEntryId(), date: entry?.date ?? date,
        type: entry?.type ?? 'expense', description: entry?.description ?? '',
        category: entry?.category ?? '', amount: entry ? amountInput(entry.cents) : '',
      };
      showDialog(editor.value);
    }

    function openBudget(budget) {
      form.value = {
        kind: 'budget', original: budget ? { month: budget.month, category: budget.category } : null,
        type: 'expense', month: budget?.month ?? month.value, category: budget?.category ?? '',
        amount: budget ? amountInput(budget.cents) : '',
      };
      showDialog(editor.value);
    }

    function changeEntryType() {
      form.value.category = '';
    }

    function saveEntry(current, input, cents) {
      const position = current.transactions.findIndex(entry => entry.id === input.id);
      const entry = { id: input.id, description: input.description, category: input.category, type: input.type, date: input.date, cents };
      if (input.original && position < 0) throw new UserError('Este movimiento se eliminó en otra pestaña.');
      if (position >= 0 && !input.original) return current;
      if (position < 0 && current.transactions.length >= MAX_ENTRIES) throw new UserError('El espacio alcanzó el límite de 5.000 movimientos.');
      const transactions = [...current.transactions];
      if (position < 0) transactions.push(entry);
      else transactions[position] = entry;
      return { ...current, transactions };
    }

    function saveBudget(current, input, cents) {
      const { budgets } = current;
      const position = input.original ? budgets.findIndex(budget => budget.month === input.original.month && budget.category === input.original.category) : -1;
      const duplicate = budgets.some((budget, index) => position !== index && budget.month === input.month && budget.category === input.category);
      if (input.original && position < 0) throw new UserError('Este presupuesto se eliminó en otra pestaña.');
      if (duplicate) throw new UserError('Ya existe un presupuesto para esta categoría y mes. Puedes editarlo desde Presupuestos.');
      const nextBudgets = [...budgets];
      const budget = { month: input.month, category: input.category, cents };
      if (position < 0) nextBudgets.push(budget);
      else nextBudgets[position] = budget;
      return { ...current, budgets: nextBudgets };
    }

    function submitEditor() {
      if (working.value) return;
      const input = { ...form.value };
      const cents = parseAmount(input.amount);
      const entry = input.kind === 'entry';
      if (cents === null) {
        formError.value = 'Ingresa un monto positivo con hasta nueve dígitos enteros y dos decimales.';
        return;
      }
      if (!Object.hasOwn(categories, input.category) || categories[input.category].type !== input.type) {
        formError.value = 'Selecciona una categoría válida.';
        return;
      }
      if (entry && (!input.description || !isDate(input.date))) {
        formError.value = 'Completa la descripción y elige una fecha válida.';
        return;
      }
      if (!entry && !isMonth(input.month)) {
        formError.value = 'Elige un mes válido.';
        return;
      }
      return commit(
        current => (entry ? saveEntry : saveBudget)(current ?? demo, input, cents),
        () => {
          month.value = entry ? input.date.slice(0, 7) : input.month;
          if (entry) clearFilters();
          editor.value.close();
          announce(entry ? 'Movimiento guardado.' : 'Presupuesto guardado.');
        },
        message => { formError.value = message; },
      );
    }

    function askDelete(kind, item) {
      const entry = kind === 'entry';
      pending.value = {
        title: entry ? 'Eliminar movimiento' : 'Eliminar presupuesto', action: 'Eliminar',
        description: entry ? `Se eliminará «${item.description}» de tus movimientos.` : `Se eliminará el límite de ${item.name} para ${monthLabel(item.month)}.`,
        success: entry ? 'Movimiento eliminado.' : 'Presupuesto eliminado.',
        change: (current) => entry
          ? { ...current, transactions: current.transactions.filter(record => record.id !== item.id) }
          : { ...current, budgets: current.budgets.filter(budget => budget.category !== item.category || budget.month !== item.month) },
      };
      showDialog(confirmation.value);
    }

    function askReset(nextMode) {
      const personal = nextMode === 'personal';
      const replaced = mode.value !== 'preview' || storageError.value;
      pending.value = {
        title: personal ? 'Crear un espacio vacío' : 'Cargar datos de ejemplo',
        action: personal ? 'Crear espacio' : 'Cargar datos',
        description: replaced
          ? 'Los movimientos y presupuestos guardados en este navegador se reemplazarán.'
          : 'Se creará un espacio vacío para tus movimientos y presupuestos.',
        success: personal ? 'Espacio personal creado.' : 'Datos de ejemplo cargados.',
        change: () => createWorkspace(nextMode, today),
        reset: true,
      };
      showDialog(confirmation.value);
    }

    function confirmAction() {
      const action = pending.value;
      return commit(
        current => action.change(current ?? demo),
        () => {
          if (action.reset) {
            month.value = currentMonth;
            clearFilters();
            window.location.hash = 'resumen';
          }
          confirmation.value.close();
          announce(action.success);
        },
        message => { formError.value = message; },
        { replace: action.reset },
      );
    }

    watch(filterType, () => {
      if (filterCategory.value && filterType.value && categories[filterCategory.value].type !== filterType.value) filterCategory.value = '';
    });

    const charts = chartRenderer();
    watchEffect(() => charts.drawFlow(flowCanvas.value, timeline.value, { ...seriesVisible }), { flush: 'post' });
    watchEffect(() => charts.drawDonut(donutCanvas.value, spending.value), { flush: 'post' });

    onMounted(() => {
      document.title = `${activePage.value.label} · Prisma`;
      window.addEventListener('hashchange', async () => {
        const next = currentPage();
        if (next === page.value) return;
        page.value = next;
        document.title = `${activePage.value.label} · Prisma`;
        await nextTick();
        focusMain();
      });
      window.addEventListener('storage', event => {
        if (event.key === STORAGE_KEY || event.key === null) loadWorkspace();
      });
    });

    return {
      activePage, askDelete, askReset, budgetRows, categories, changeEntryType, clearFilters,
      confirmAction, confirmation, dateLabel, donutCanvas, editor, filterCategory, filtered, filterOptions,
      filterType, flowCanvas, flowSeries, focusMain, form, formCategories, formError, formTitle, handleCancel,
      mainArea, metrics, mode, money, month, monthLabel, monthlyEntries, months, openBudget, openEntry,
      page, pages, pending, query, range, recent, restoreFocus, seriesVisible, showCategory, signedAmount,
      spending, startDemo, storageError, submitEditor, timeline, toast, toggleSeries, totals, working, year: today.slice(0, 4),
    };
  },
};

class UserError extends Error {}

function mount() {
  const sprite = document.createElement('template');
  sprite.innerHTML = spriteSource;
  const symbolStore = sprite.content.firstElementChild;
  symbolStore.classList.add('icon-sprite');
  symbolStore.setAttribute('aria-hidden', 'true');
  document.body.prepend(symbolStore);

  const template = document.querySelector('#app-template').innerHTML;
  createApp({ ...App, template }).component('ui-icon', Icon).component('budget-progress', BudgetProgress).mount('#app');
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
else mount();
