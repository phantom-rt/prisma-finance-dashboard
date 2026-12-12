# Prisma Finance Dashboard

**[Open the live dashboard](https://prisma-finance-dashboard.netlify.app/)**

Prisma is a business finance dashboard for reviewing monthly revenue, operating expenses, and budgets. It connects the numbers in the overview to the transactions behind them, so teams can see what drove spending and how much budget remains.

![Prisma Finance Dashboard showing monthly metrics, cash flow, spending by category, recent transactions, and budget usage](docs/dashboard.png)

## Product features

- **Monthly overview.** See revenue, expenses, and net balance for the selected month, with changes from the previous month, recent transactions, and budget progress.
- **Cash flow analysis.** Compare revenue and expenses over six or twelve months. Toggle either series and open the data table to read the underlying values.
- **Spending breakdown.** See how expenses are distributed across categories. Select a category to open its transactions for the same reporting month.
- **Transaction ledger.** Add, edit, or delete revenue and expense entries. Search descriptions and filter by month, transaction type, or category.
- **Category budgets.** Create, edit, and delete monthly spending limits. Track actual spending, the percentage used, the amount remaining, and any overrun.
- **Regional settings.** Switch between 20 regions, 11 languages, and 16 currencies. Prisma updates interface text, amounts, dates, and number formats together. The layout adapts to mobile screens and supports right-to-left text.

## Explore the guest workspace

Select **Continue as guest** to open twelve months of sample activity for a consulting business, including client retainers, project invoices, staff expenses, and office costs. Select **Staff & benefits** in the spending breakdown to inspect the entries, then open **Budgets** to compare spending against its limit.

Workspace changes and region preferences are saved in the current browser. **Settings** can restore the sample data or start an empty workspace. Currency conversions use the dated reference rates shown in the dashboard.

## Engineering

Prisma uses **Vue 3** for the workspace and **Chart.js** for financial visualizations. Amounts are represented as integer minor units to keep calculations consistent across regional formats. Transaction and budget forms validate amounts and prevent repeated submissions while a save is in progress.

## Ownership

Developed by **Camilo Gonzalez Cardona**. [GitHub profile](https://github.com/phantom-rt)

© 2026 Camilo Gonzalez Cardona. All rights reserved for the original application code and design. Third-party components retain their respective licenses.
