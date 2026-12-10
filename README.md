# Prisma Finance Dashboard

Prisma is a frontend portfolio project for monitoring business cash flow. It gives a small finance team a single view of revenue, operating expenses, and monthly budgets. The guest workspace models a consulting business with recurring client revenue, project invoices, staff costs, office expenses, and logistics.

**Camilo Gonzalez Cardona** · Vue 3 · Chart.js · JavaScript · HTML · CSS

## Explore the demo

Open `index.html` from a local copy and select **Continue as guest** to explore twelve months of sample business activity.

- **Overview** compares monthly cash flow and lets you open the underlying transactions from the spending breakdown.
- **Transactions and budgets** support editing entries, setting category limits, and seeing how much has been spent against each limit.
- **Region** changes the interface language, currency, and number and date formats. There are 20 regional options across 11 languages, with USD as the starting currency.

## Engineering decisions

- **Money precision.** Transactions and budgets use integer COP centavos. Currency conversion uses integer arithmetic and rounds at the selected currency’s minor unit. Editing a description or date preserves the original amount even when the amount on screen has been rounded. [Finance logic](assets/js/finance.js)
- **Consistent writes.** The form locks while saving, repeated submissions reuse the transaction ID, and each category has one budget per month. The app validates the workspace and uses Web Locks to coordinate writes across tabs where available. [App logic](assets/js/app.js) · [Storage](assets/js/storage.js)
- **Accessible data.** The cash flow chart has a companion table, forms have labelled fields, and the layout adapts to mobile screens and right-to-left text. [Interface](index.html) · [Charts](assets/js/charts.js) · [Localization](assets/js/i18n.js)

The demo runs in the browser and saves activity and region preferences locally. It uses a bundled exchange-rate snapshot from December 10, 2026, which lets the demo work offline. [Colombian reference rate](https://banrep.gov.co/es/glosario/tasa-cambio-trm) · [ECB reference rates](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html) · [Saudi Central Bank exchange-rate policy](https://www.sama.gov.sa/en-US/MediaCenter/News/Pages/news-557.aspx)

## Development

The committed browser bundle runs directly from `index.html` and can be hosted on Netlify or GitHub Pages. Rebuild it from the repository root after editing the JavaScript or icon source.

```bash
npm install --no-save --no-package-lock vue@3.5.46
npx --yes esbuild@0.27.0 assets/js/app.js --bundle --format=iife --loader:.svg=text --minify --outfile=assets/js/prisma.bundle.js
```
