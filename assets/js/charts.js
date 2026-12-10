export const flowSeries = [
  { key: 'income', label: 'income', color: '#b6f3a9', fill: 'rgba(182, 243, 169, .15)' },
  { key: 'expense', label: 'expenses', color: '#76abed', fill: 'rgba(118, 171, 237, .11)' },
];

const subtle = '#a0aab8';
const font = { family: 'Manrope, system-ui, sans-serif', size: 11, weight: 600 };
const tooltip = {
  backgroundColor: '#202a32', borderColor: '#36434f', borderWidth: 1,
  titleColor: '#f0f4f5', bodyColor: '#dce5ec', padding: 11, usePointStyle: true,
};

function fillGradient(context, color) {
  const { ctx, chartArea } = context.chart;
  if (!chartArea) return 'transparent';
  const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  return gradient;
}

export function chartRenderer() {
  let flow;
  let donut;
  let flowLocale;
  let donutLocale;
  const shared = { responsive: true, maintainAspectRatio: false, animation: false };

  function drawFlow(canvas, points, visible, series, formats, locale) {
    if (!canvas || !globalThis.Chart) {
      flow?.destroy();
      flow = undefined;
      return;
    }
    const data = {
      labels: points.map(point => formats.monthLabel(point.month, true)),
      datasets: series.map(series => ({
        label: series.label,
        data: points.map(point => point[series.key]),
        hidden: !visible[series.key],
        borderColor: series.color,
        backgroundColor: context => fillGradient(context, series.fill),
        pointBackgroundColor: series.color,
        pointBorderColor: '#1a2129',
        pointRadius: context => context.dataIndex === points.length - 1 ? 4 : 0,
        pointHoverRadius: 5,
        pointHitRadius: 10,
        borderWidth: 2.5,
        cubicInterpolationMode: 'monotone',
        fill: true,
      })),
    };
    if (flow?.canvas === canvas && flowLocale === locale) {
      flow.data = data;
      flow.update();
      return;
    }
    flow?.destroy();
    flowLocale = locale;
    flow = new Chart(canvas, {
      type: 'line', data,
      options: {
        ...shared, locale,
        interaction: { mode: 'index', intersect: false },
        layout: { padding: { left: 2, right: 8, top: 4 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltip, rtl: locale === 'ar-SA',
            callbacks: { label: ({ dataset, raw }) => `${dataset.label}: ${formats.money(raw)}` },
          },
        },
        scales: {
          x: { grid: { display: false }, border: { display: false }, ticks: { color: subtle, font, padding: 10, maxRotation: 0 } },
          y: { beginAtZero: true, suggestedMax: 800_000_000, grid: { color: '#2a333c', drawTicks: false }, border: { display: false, dash: [3, 4] }, ticks: { color: subtle, font, padding: 10, maxTicksLimit: 5, callback: formats.axis } },
        },
      },
    });
  }

  function drawDonut(canvas, categories, formats, locale) {
    if (!canvas || !globalThis.Chart) {
      donut?.destroy();
      donut = undefined;
      return;
    }
    const data = {
      labels: categories.map(category => category.name),
      datasets: [{
        data: categories.map(category => category.cents),
        backgroundColor: categories.map(category => category.color),
        borderColor: '#171d24', borderWidth: 3, borderRadius: 3, hoverOffset: 4,
      }],
    };
    if (donut?.canvas === canvas && donutLocale === locale) {
      donut.data = data;
      donut.update();
      return;
    }
    donut?.destroy();
    donutLocale = locale;
    donut = new Chart(canvas, {
      type: 'doughnut', data,
      options: {
        ...shared, locale, cutout: '76%', layout: { padding: 5 },
        plugins: {
          legend: { display: false },
          tooltip: { ...tooltip, rtl: locale === 'ar-SA', callbacks: { label: ({ label, raw }) => `${label}: ${formats.money(raw)}` } },
        },
      },
    });
  }

  return { drawFlow, drawDonut };
}
