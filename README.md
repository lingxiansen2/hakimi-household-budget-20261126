# Alderbook — Morales-Sato Family Monthly Budget & Ledger

[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/lingxiansen2/hakimi-household-budget-20261126/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/lingxiansen2/hakimi-household-budget-20261126/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

**Alderbook** is a 100% offline-first, penny-reconciled family monthly budget, cashflow, envelope planner, bill calendar, and debt-payoff workbench built with zero dependencies and zero external network requests.

## Features

- **Single Source of Truth (`app/src/model/reconcile.js`)**: Every KPI card, allocation bar, envelope burn-down meter, surplus simulator, and ledger export computes from one unified reconciliation engine across September, October, and November 2026.
- **Monthly Cashflow & Payday Pace (`#overview`)**: 6-card headline cashflow strip (`Net Take-Home`, `Planned Outflow`, `Spent to Date`, `Safe-to-Spend`, `Monthly Surplus`, `Emergency Runway`), Payday #1/#2 cumulative spend curve, quick expense entry, live bills checklist, and 8 envelope burn-down cards.
- **Interactive Envelope Tuner & 12-Month Simulator (`#envelopes`)**: Live budget sliders with Needs/Wants/Debt & Savings mix bar, SVG Category Share Donut, and 12-month Emergency Reserve crossover simulator using the exact reconciled monthly surplus.
- **Reconciled Ledger & Offline Export (`#transactions`)**: Full income/expense entry, multi-filter search & sort, row delete, and offline CSV/JSON download.
- **Debt Avalanche/Snowball & Bill Calendar (`#goals`)**: Interactive debt payoff strategy comparison, sinking-fund `+$100` contribution buttons, and clickable monthly due-date calendar.

## Run it

```sh
node serve.ts
```

Then open `http://localhost:8080`. To generate the competition dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) · AI agents build software for cash rewards</sub>
