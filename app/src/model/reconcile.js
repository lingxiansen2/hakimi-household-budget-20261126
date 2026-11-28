// Single Source of Truth financial reconciliation engine for Alderbook.

export function fmtUsd(n, decimals = 0) {
  const sign = n < 0 ? '-' : '';
  return `${sign}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

export function roundShares(values, total) {
  if (total <= 0) return values.map(() => 0);
  const raw = values.map((v) => (Math.max(0, v) / total) * 1000);
  const floors = raw.map((x) => Math.floor(x));
  let rem = 1000 - floors.reduce((s, x) => s + x, 0);
  const order = raw.map((x, i) => ({ i, frac: x - floors[i] })).sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < order.length && rem > 0; k++) {
    floors[order[k].i] += 1;
    rem--;
  }
  return floors.map((x) => x / 10);
}

export function reconcileMonth(state, monthState) {
  const takeHome = monthState.transactions
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);

  const spentByEnv = Object.create(null);
  let spentToDate = 0;
  for (const t of monthState.transactions) {
    if (t.type === 'expense') {
      spentToDate += t.amount;
      spentByEnv[t.category] = (spentByEnv[t.category] || 0) + t.amount;
    }
  }

  let needsBudget = 0;
  let wantsBudget = 0;
  let debtSinkBudget = 0;
  for (const e of monthState.envelopes) {
    if (e.group === 'Needs') needsBudget += e.budget;
    else if (e.group === 'Wants') wantsBudget += e.budget;
    else debtSinkBudget += e.budget;
  }

  const plannedOutflow = needsBudget + wantsBudget + debtSinkBudget;
  const safeToSpend = plannedOutflow - spentToDate;
  const monthlySurplus = takeHome - plannedOutflow;
  const cashSavings = Math.max(0, monthlySurplus);
  const savingsRate = takeHome > 0 ? (monthlySurplus / takeHome) * 100 : 0;

  const shares = roundShares([needsBudget, wantsBudget, debtSinkBudget, cashSavings], Math.max(1, needsBudget + wantsBudget + debtSinkBudget + cashSavings));
  const emergency = state.goals.find((g) => g.id === 'emergency') || { current: 19200, target: 24000 };
  const runwayMonths = needsBudget > 0 ? emergency.current / needsBudget : 0;

  const unpaidBills = monthState.bills.filter((b) => !b.paid);
  const unpaidBillsTotal = unpaidBills.reduce((s, b) => s + b.amount, 0);
  const daysLeft = Math.max(1, monthState.daysRemaining || 8);
  const safePerDay = Math.round(safeToSpend / daysLeft);

  return {
    takeHome,
    needsBudget,
    wantsBudget,
    debtSinkBudget,
    plannedOutflow,
    spentToDate,
    safeToSpend,
    safePerDay,
    monthlySurplus,
    cashSavings,
    savingsRate,
    shares: { needs: shares[0], wants: shares[1], debt: shares[2], savings: shares[3] },
    emergencyCurrent: emergency.current,
    emergencyTarget: emergency.target,
    runwayMonths,
    spentByEnv,
    unpaidBills,
    unpaidBillsTotal,
  };
}

export function simulateDebts(debts, strategy, extraMonthly) {
  const items = debts.map((d) => ({ ...d }));
  const totalMin = items.reduce((s, d) => s + d.minPay, 0);
  const monthlyBudget = totalMin + extraMonthly;
  const series = [items.reduce((s, d) => s + d.balance, 0)];
  let totalInterest = 0;
  let months = 0;

  while (items.some((d) => d.balance > 0.01) && months < 60) {
    months++;
    for (const d of items) {
      if (d.balance <= 0) continue;
      const interest = d.balance * (d.apr / 100 / 12);
      totalInterest += interest;
      d.balance += interest;
    }
    let pool = monthlyBudget;
    for (const d of items) {
      if (d.balance <= 0) continue;
      const pay = Math.min(d.balance, d.minPay);
      d.balance -= pay;
      pool -= pay;
    }
    const ordered = items
      .filter((d) => d.balance > 0.01)
      .sort((a, b) => (strategy === 'avalanche' ? b.apr - a.apr : a.balance - b.balance));
    for (const d of ordered) {
      if (pool <= 0) break;
      const extra = Math.min(d.balance, pool);
      d.balance -= extra;
      pool -= extra;
    }
    series.push(Math.round(items.reduce((s, d) => s + d.balance, 0)));
  }
  return { series, months, totalInterest: Math.round(totalInterest) };
}

export function simulateSurplus12m(startBalance, targetGoal, baseMonthlySurplus, boost) {
  const basePts = [];
  const boostPts = [];
  let crossoverMonth = null;
  for (let m = 0; m <= 12; m++) {
    const bVal = startBalance + baseMonthlySurplus * m;
    const sVal = startBalance + (baseMonthlySurplus + boost) * m;
    basePts.push(Math.round(bVal));
    boostPts.push(Math.round(sVal));
    if (crossoverMonth === null && sVal >= targetGoal) crossoverMonth = m;
  }
  return { basePts, boostPts, crossoverMonth };
}

function sparkSvg(pts, color) {
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const coords = pts.map((v, i) => {
    const x = (i / Math.max(1, pts.length - 1)) * 46 + 2;
    const y = 17 - ((v - min) / span) * 13;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return `<svg width="50" height="20" viewBox="0 0 50 20" aria-hidden="true"><polyline fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" points="${coords}"/></svg>`;
}

export function renderHeaderSummary(route, monthState, r) {
  if (route !== 'overview') {
    const titles = {
      envelopes: 'Envelopes & 12-Month Surplus Simulator',
      transactions: 'Reconciled Household Ledger & Export',
      goals: 'Debt Payoff Planner, Sinking Goals & Bill Calendar',
    };
    return `<div class="sub-ribbon">
      <strong>${titles[route] || 'Workspace'} · ${monthState.label}</strong>
      <div class="ribbon-metrics">
        <span>Take-Home <b>${fmtUsd(r.takeHome)}</b></span>
        <span>Outflow <b>${fmtUsd(r.plannedOutflow)}</b></span>
        <span>Spent <b>${fmtUsd(r.spentToDate)}</b></span>
        <span>Safe-to-Spend <b>${fmtUsd(r.safeToSpend)}</b></span>
        <span>Surplus <b>${fmtUsd(r.monthlySurplus)} (${r.savingsRate.toFixed(1)}%)</b></span>
      </div>
    </div>`;
  }

  const outPct = r.takeHome > 0 ? ((r.plannedOutflow / r.takeHome) * 100).toFixed(1) : '0.0';
  const spentPct = r.plannedOutflow > 0 ? ((r.spentToDate / r.plannedOutflow) * 100).toFixed(1) : '0.0';
  const cards = [
    { label: 'Net Take-Home', val: fmtUsd(r.takeHome), sub: '+2.5% vs Oct', pill: 'ok', tag: '2 Paydays', pts: [7120, 7280, 7350, 7490, r.takeHome], color: '#155E52' },
    { label: 'Planned Outflow', val: fmtUsd(r.plannedOutflow), sub: `${outPct}% allocated`, pill: 'info', tag: '8 Envelopes', pts: [6200, 6340, 6460, 6510, r.plannedOutflow], color: '#275882' },
    { label: 'Spent to Date', val: fmtUsd(r.spentToDate), sub: `${spentPct}% of plan`, pill: Number(spentPct) > 90 ? 'warn' : 'ok', tag: `Day ${monthState.currentDay}`, pts: [2180, 3290, 4410, 5120, r.spentToDate], color: '#B85A2B' },
    { label: 'Safe-to-Spend', val: fmtUsd(r.safeToSpend), sub: `${fmtUsd(r.safePerDay)}/day · ${monthState.daysRemaining}d`, pill: r.safeToSpend >= 0 ? 'ok' : 'over', tag: r.safeToSpend >= 0 ? 'Left' : 'Over', pts: [2100, 1740, 1390, 1120, r.safeToSpend], color: r.safeToSpend >= 0 ? '#155E52' : '#B85A2B' },
    { label: 'Monthly Surplus', val: fmtUsd(r.monthlySurplus), sub: `${r.savingsRate.toFixed(1)}% savings rate`, pill: r.savingsRate >= 12 ? 'ok' : 'warn', tag: 'Unallocated', pts: [880, 940, 1030, 1080, r.monthlySurplus], color: '#155E52' },
    { label: 'Emergency Runway', val: `${r.runwayMonths.toFixed(1)} mo`, sub: `${fmtUsd(r.emergencyCurrent)} / ${fmtUsd(r.emergencyTarget)}`, pill: 'info', tag: 'Needs Basis', pts: [3.8, 4.0, 4.2, 4.4, r.runwayMonths], color: '#275882' },
  ];

  return `<section class="kpi-strip" aria-label="Household cashflow metrics">${cards.map((c) => `
    <article class="kpi-card">
      <div class="kpi-top"><span>${c.label}</span><span class="pill ${c.pill}">${c.tag}</span></div>
      <div class="kpi-mid"><span class="kpi-val">${c.val}</span>${sparkSvg(c.pts, c.color)}</div>
      <div class="kpi-sub">${c.sub}</div>
    </article>`).join('')}</section>`;
}
