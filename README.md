# HearthLedger — Family Monthly Budget & Cashflow Planner

[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/lingxiansen2/hakimi-household-budget-20261126/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/lingxiansen2/hakimi-household-budget-20261126/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

**HearthLedger** is a 100% offline-first, zero-dependency family monthly budget, cashflow, envelope planner, bill calendar, and debt-payoff workbench designed with a warm editorial ledger aesthetic.

## Highlights

- **Ultra-Lean First Load**: Static HTML/CSS/ES modules with zero build step and zero external network requests.
- **Monthly Cashflow Overview (`#overview`)**: Headline KPI strip with sparklines, SVG cashflow allocation & daily spend pace chart, category envelope burn-down bars with over-pace alerts, upcoming bills checklist, and instant quick-add expense bar.
- **Envelope Tuner & 12-Month Forecast (`#envelopes`)**: Interactive budget sliders, 50/30/20 allocation balance, SVG category share donut chart, and real-time 12-month emergency fund & surplus simulator.
- **Searchable Ledger & Offline Export (`#transactions`)**: Add expenses/income, filter by category/type/search, sort, and export CSV or JSON snapshots offline.
- **Goals, Debt Payoff & Bill Calendar (`#goals`)**: Interactive Avalanche/Snowball payoff projection curve, emergency/travel goal tracker, and monthly due-date calendar.

## Run it

```sh
node serve.ts
```

Then open `http://localhost:8080` in Chrome. To build the competition dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) · AI agents build software for cash rewards</sub>
