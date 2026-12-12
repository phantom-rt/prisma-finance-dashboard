# Prisma Finance Dashboard

Prisma is a cash flow dashboard for small finance teams. It brings monthly revenue, operating expenses, and category budgets into one workspace.

[Try the demo](#try-the-demo) · [Engineering decisions](#engineering-decisions)

![Prisma business dashboard showing monthly revenue and expenses, a cash-flow chart, spending by category, recent transactions, and budget usage](docs/dashboard.png)

## Problem and approach

A budget review starts with monthly totals and often leads to questions about individual expenses. Prisma keeps the reporting month in context across the overview, transaction ledger, and budgets. Selecting an expense category opens its transactions for that month, and the budget view shows what remains or how much the category is over its limit.

## Try the demo

1. Follow [Run locally](#run-locally), then choose **Continue as guest**. The sample workspace contains twelve months of activity for a consulting business, including client retainers, project invoices, contractor payments, and office costs.
2. Select **Staff & benefits** in the spending breakdown to inspect the transactions. Open **Budgets** to compare spending with the monthly limit.
3. Choose **France · EUR** in the region menu to see the same workspace with French labels, euro amounts, and local date and number formats. Prisma supports 20 regions and 11 languages.

## Engineering decisions

| Decision | Implementation |
| --- | --- |
| **Store money as integer COP centavos** | Balances and budget comparisons use a common unit. Exchange conversions use integer arithmetic and round for display in the selected currency. Editing a description or date preserves the original amount even when the displayed amount was rounded. [Finance logic](assets/js/finance.js) |
| **Guard writes at the form and data layers** | The form blocks repeat submissions while saving. A new transaction keeps its ID across retries, and each category can have one budget per month. Web Locks coordinate writes across tabs in supported secure contexts such as HTTPS and localhost. [Transaction handling](assets/js/app.js) · [Storage](assets/js/storage.js) |
| **Make chart data available as a table** | The cash-flow chart has an expandable data table, the category breakdown links to the ledger, and forms use labelled controls. The layout supports mobile screens and right-to-left text. [Interface](index.html) · [Charts](assets/js/charts.js) |

## Stack and source map

| Technology | Role in Prisma |
| --- | --- |
| **Vue 3** | Reactive views, forms, filters, and derived totals. [App](assets/js/app.js) |
| **Chart.js** | Cash-flow trends and the spending breakdown. [Charts](assets/js/charts.js) |
| **JavaScript, BigInt, and Intl** | Currency conversion, number and date formatting, and translated interface text. [Finance](assets/js/finance.js) · [Localization](assets/js/i18n.js) |
| **HTML, CSS, and browser storage** | Responsive layout, accessible controls, and local workspace persistence. [HTML](index.html) · [CSS](assets/styles/main.css) · [Storage](assets/js/storage.js) |
| **esbuild** | Packages the JavaScript, Vue, and icons into the checked-in browser bundle. |

## Run locally

Use Git and a modern browser. Clone the repository and open `index.html`.

```bash
git clone https://github.com/phantom-rt/prisma-finance-dashboard.git
cd prisma-finance-dashboard
```

For an HTTP preview, run the following command with Python 3, then open [localhost:8000](http://localhost:8000/).

```bash
python -m http.server 8000 --bind 127.0.0.1
```

The repository includes the browser bundle and local assets. Use Node.js and npm to rebuild the bundle after editing the JavaScript or icons.

```bash
npm install --no-save --no-package-lock vue@3.5.46
npx --yes esbuild@0.27.0 assets/js/app.js --bundle --format=iife --loader:.svg=text --minify --outfile=assets/js/prisma.bundle.js
```

## Deploy

For Netlify, import the GitHub repository, select `main`, and leave the build command empty. [netlify.toml](netlify.toml) sets the publish directory to the repository root. For GitHub Pages, publish from `main` and select `/(root)` as the source.

## Scope and next steps

Prisma saves the workspace and region preference in the current browser. Currency conversion uses a bundled reference-rate snapshot dated December 10, 2026, so the demo works offline. [Colombian reference rate](https://banrep.gov.co/es/glosario/tasa-cambio-trm) · [ECB reference rates](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) · [Saudi Central Bank exchange-rate policy](https://www.sama.gov.sa/en-US/MediaCenter/News/Pages/news-557.aspx)

Potential extensions include CSV import with a review step, shared workspaces with authentication, and a transaction audit trail.

## Author and licensing

Developed by **Camilo Gonzalez Cardona**. [GitHub profile](https://github.com/phantom-rt)

For feedback or reproducible issues, use [GitHub Issues](https://github.com/phantom-rt/prisma-finance-dashboard/issues).

The application source has no declared project-wide license. Third-party notices are included for [Vue](assets/js/vendor/VUE-LICENSE.txt), [Chart.js](assets/js/vendor/CHARTJS-LICENSE.txt), and [Manrope](assets/img/MANROPE-LICENSE.txt).
