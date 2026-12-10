import { computed, createApp, nextTick, onMounted, reactive, ref, watch, watchEffect } from 'vue/dist/vue.esm-browser.prod.js';
import { categories, createRegionFormats, FX_RATE_DATE, isDate, isMonth, localDate, MAX_ENTRIES, percentChange, shiftMonth, summarize } from './finance.js';
import { createWorkspace, readRegion, readWorkspace, saveRegion, STORAGE_KEY, transactionDescription, updateWorkspace } from './storage.js';
import { productName, regions, translate } from './i18n.js';
import { chartRenderer, flowSeries } from './charts.js';
import spriteSource from '../img/icons.svg';

const pageDefinitions = [
  { id: 'overview', icon: 'overview', title: 'overviewTitle', description: 'overviewText' },
  { id: 'transactions', icon: 'transactions', title: 'transactions', description: 'transactionsText' },
  { id: 'budgets', icon: 'target', title: 'budgets', description: 'budgetsText' },
  { id: 'settings', icon: 'settings', title: 'settings', description: 'settingsText' },
];

const Icon = {
  props: { name: { type: String, required: true } },
  template: '<svg class="icon" aria-hidden="true" focusable="false"><use :href="\'#\' + name"></use></svg>',
};

const BudgetProgress = {
  props: {
    budget: { type: Object, required: true },
    money: { type: Function, required: true },
    percentage: { type: Function, required: true },
    t: { type: Function, required: true },
  },
  template: `
    <div class="budget-item" :class="{ 'over-budget': budget.remaining < 0 }" :style="{ '--budget-color': budget.color }">
      <div class="budget-label"><span><span class="dot"></span>{{ budget.name }}</span><strong>{{ percentage(budget.percent) }}</strong></div>
      <div class="track" role="progressbar" :aria-label="t('budgetFor', { name: budget.name })" :aria-valuenow="Math.min(100, budget.percent)" :aria-valuetext="t('budgetPercent', { percent: percentage(budget.percent) })">
        <span :style="{ width: Math.min(100, budget.percent) + '%' }"></span>
      </div>
      <p>{{ money(budget.spent) }} <span>{{ t('budgetOf', { amount: money(budget.cents) }) }}</span></p>
    </div>`,
};

const previousPageIds = new Map([
  ['resumen', 'overview'],
  ['movimientos', 'transactions'],
  ['presupuestos', 'budgets'],
  ['ajustes', 'settings'],
]);

function currentPage() {
  const hash = window.location.hash.slice(1);
  const pageId = previousPageIds.get(hash) ?? hash;
  return pageDefinitions.some(item => item.id === pageId) ? pageId : 'overview';
}

function normalize(value) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('en-US');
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
    const locale = ref(readRegion());
    const region = computed(() => regions.find(item => item.locale === locale.value));
    const formats = computed(() => createRegionFormats(region.value));
    const t = (key, values) => translate(locale.value, key, values);
    const money = cents => formats.value.money(cents);
    const monthLabel = (date, short) => formats.value.monthLabel(date, short);
    const dateLabel = date => formats.value.dateLabel(date);
    const percentage = value => formats.value.percent(value);
    const number = value => formats.value.count(value);
    const signedAmount = entry => formats.value.money(entry.type === 'income' ? entry.cents : -entry.cents, true);
    const describe = entry => transactionDescription(entry, locale.value);
    const pages = computed(() => pageDefinitions.map(item => ({
      ...item, label: t(item.id), title: t(item.title), description: t(item.description),
    })));
    const displayCategories = computed(() => Object.fromEntries(Object.entries(categories)
      .map(([key, category]) => [key, { ...category, name: t(key) }])));
    const displaySeries = computed(() => flowSeries.map(series => ({
      ...series, label: t(series.label),
    })));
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
        storageError.value = t('readError');
      }
    }

    loadWorkspace();
    const mode = computed(() => workspace.value?.mode ?? 'preview');
    const data = computed(() => workspace.value ?? demo);
    const activePage = computed(() => pages.value.find(item => item.id === page.value));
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
      { key: 'balance', icon: 'wallet', label: t('balance') },
      { key: 'income', icon: 'income', label: t('income') },
      { key: 'expense', icon: 'expense', label: t('expenses') },
    ].map(metric => {
      const change = percentChange(totals.value[metric.key], previousTotals.value[metric.key]);
      const isImprovement = metric.key === 'expense' ? change < 0 : change > 0;
      const formatted = percentage(Math.abs(change));
      return { ...metric, change, tone: change === 0 ? '' : isImprovement ? 'positive' : 'negative', delta: `${change > 0 ? '↑ ' : change < 0 ? '↓ ' : ''}${formatted}` };
    }));
    const timeline = computed(() => Array.from({ length: range.value }, (_, index) => {
      const key = shiftMonth(month.value, index - range.value + 1);
      return { month: key, ...summarize(monthIndex.value.get(key) ?? []) };
    }));
    const spending = computed(() => Object.entries(totals.value.byCategory).map(([key, cents]) => ({
      key, cents, ...displayCategories.value[key], share: Math.round(cents * 100 / totals.value.expense),
    })).sort((first, second) => second.cents - first.cents));
    const budgetRows = computed(() => data.value.budgets.filter(budget => budget.month === month.value).map(budget => {
      const spent = totals.value.byCategory[budget.category] ?? 0;
      return { ...budget, ...displayCategories.value[budget.category], spent, remaining: budget.cents - spent, percent: Math.round(spent * 100 / budget.cents) };
    }));

    const filterOptions = computed(() => Object.entries(displayCategories.value).filter(([, category]) => !filterType.value || category.type === filterType.value));
    const filtered = computed(() => {
      const term = normalize(query.value.trim());
      return monthlyEntries.value.filter(entry =>
        (!filterType.value || entry.type === filterType.value)
        && (!filterCategory.value || entry.category === filterCategory.value)
        && (!term || normalize(entry.description + ' ' + describe(entry) + ' ' + t(entry.category)).includes(term)));
    });
    const formCategories = computed(() => Object.entries(displayCategories.value).filter(([, category]) => category.type === form.value?.type));
    const formTitle = computed(() => {
      if (form.value?.kind === 'entry') return form.value.original ? t('editTransaction') : t('newTransaction');
      return form.value?.original ? t('editBudget') : t('newBudget');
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
        onError(error instanceof UserError ? error.message : t('saveError'));
      } finally {
        working.value = false;
      }
    }

    function startDemo() {
      return commit(current => current ?? demo, () => announce(t('guestStarted')), message => announce(message, true));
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
        type: entry?.type ?? 'expense', description: entry ? describe(entry) : '',
        originalDescription: entry?.description, originalCents: entry?.cents,
        category: entry?.category ?? '', amount: entry ? formats.value.amountInput(entry.cents) : '',
      };
      showDialog(editor.value);
    }

    function openBudget(budget) {
      form.value = {
        kind: 'budget', original: budget ? { month: budget.month, category: budget.category } : null,
        type: 'expense', month: budget?.month ?? month.value, category: budget?.category ?? '',
        originalCents: budget?.cents, amount: budget ? formats.value.amountInput(budget.cents) : '',
      };
      showDialog(editor.value);
    }

    function changeEntryType() {
      form.value.category = '';
    }

    function saveEntry(current, input, cents) {
      const position = current.transactions.findIndex(entry => entry.id === input.id);
      const previous = current.transactions[position];
      const description = previous?.description === input.originalDescription && previous && input.description === describe(previous)
        ? previous.description
        : input.description;
      const entry = { id: input.id, description, category: input.category, type: input.type, date: input.date, cents };
      if (input.original && position < 0) throw new UserError(t('transactionMissing'));
      if (position >= 0 && !input.original) return current;
      if (position < 0 && current.transactions.length >= MAX_ENTRIES) throw new UserError(t('entriesLimit'));
      const transactions = [...current.transactions];
      if (position < 0) transactions.push(entry);
      else transactions[position] = entry;
      return { ...current, transactions };
    }

    function saveBudget(current, input, cents) {
      const { budgets } = current;
      const position = input.original ? budgets.findIndex(budget => budget.month === input.original.month && budget.category === input.original.category) : -1;
      const duplicate = budgets.some((budget, index) => position !== index && budget.month === input.month && budget.category === input.category);
      if (input.original && position < 0) throw new UserError(t('budgetMissing'));
      if (duplicate) throw new UserError(t('budgetDuplicate'));
      const nextBudgets = [...budgets];
      const budget = { month: input.month, category: input.category, cents };
      if (position < 0) nextBudgets.push(budget);
      else nextBudgets[position] = budget;
      return { ...current, budgets: nextBudgets };
    }

    function submitEditor() {
      if (working.value) return;
      const input = { ...form.value };
      const previousAmount = input.originalCents === undefined ? null : formats.value.amountInput(input.originalCents);
      const cents = input.amount === previousAmount ? input.originalCents : formats.value.parseAmount(input.amount);
      const entry = input.kind === 'entry';
      if (cents === null) {
        formError.value = t('badAmount');
        return;
      }
      if (!Object.hasOwn(categories, input.category) || categories[input.category].type !== input.type) {
        formError.value = t('badCategory');
        return;
      }
      if (entry && (!input.description || !isDate(input.date))) {
        formError.value = t('badEntry');
        return;
      }
      if (!entry && !isMonth(input.month)) {
        formError.value = t('badMonth');
        return;
      }
      return commit(
        current => (entry ? saveEntry : saveBudget)(current ?? demo, input, cents),
        () => {
          month.value = entry ? input.date.slice(0, 7) : input.month;
          if (entry) clearFilters();
          editor.value.close();
          announce(entry ? t('transactionSaved') : t('budgetSaved'));
        },
        message => { formError.value = message; },
      );
    }

    function askDelete(kind, item) {
      const entry = kind === 'entry';
      pending.value = {
        title: entry ? t('deleteTransaction') : t('deleteBudget'), action: t('delete'),
        description: entry ? t('transactionDeletePrompt', { name: describe(item) }) : t('budgetDeletePrompt', { name: item.name, month: monthLabel(item.month) }),
        success: entry ? t('transactionDeleted') : t('budgetDeleted'),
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
        title: personal ? t('createEmpty') : t('loadSample'),
        action: personal ? t('createWorkspace') : t('loadData'),
        description: replaced
          ? t('replaceData')
          : t('emptyWorkspace'),
        success: personal ? t('workspaceCreated') : t('sampleLoaded'),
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
            window.location.hash = 'overview';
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

    watch(locale, value => {
      saveRegion(value);
      toast.value = null;
      if (storageError.value) storageError.value = t('readError');
    });
    watchEffect(() => {
      document.documentElement.lang = locale.value;
      document.documentElement.dir = locale.value === 'ar-SA' ? 'rtl' : 'ltr';
      document.title = `${activePage.value.label} · ${productName}`;
    });

    const charts = chartRenderer();
    watchEffect(() => charts.drawFlow(
      flowCanvas.value, timeline.value, { ...seriesVisible }, displaySeries.value, formats.value, locale.value,
    ), { flush: 'post' });
    watchEffect(() => charts.drawDonut(donutCanvas.value, spending.value, formats.value, locale.value), { flush: 'post' });

    onMounted(() => {
      window.addEventListener('hashchange', async () => {
        const next = currentPage();
        if (next === page.value) return;
        page.value = next;
        await nextTick();
        focusMain();
      });
      window.addEventListener('storage', event => {
        if (event.key === STORAGE_KEY || event.key === null) loadWorkspace();
      });
    });

    return {
      activePage, askDelete, askReset, budgetRows, categories: displayCategories, changeEntryType, clearFilters,
      confirmAction, confirmation, dateLabel, describe, donutCanvas, editor, filterCategory, filtered, filterOptions,
      filterType, flowCanvas, flowSeries: displaySeries, focusMain, form, formCategories, formError, formTitle, handleCancel,
      mainArea, metrics, mode, money, month, monthLabel, monthlyEntries, months, openBudget, openEntry,
      locale, number, page, pages, pending, percentage, query, range, recent, region, regions, restoreFocus, seriesVisible, showCategory, signedAmount,
      spending, startDemo, storageError, submitEditor, t, timeline, toast, toggleSeries, totals, working, fxRateDate: computed(() => dateLabel(FX_RATE_DATE)), year: today.slice(0, 4),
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
