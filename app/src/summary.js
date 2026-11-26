// First-load headline strip and shared currency formatting.

export function fmtUsd(n, decimals = 0) {
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  return `${sign}$${abs.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

function sparklineSvg(pts, color) {
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const coords = pts.map((v, i) => {
    const x = (i / Math.max(1, pts.length - 1)) * 62 + 2;
    const y = 20 - ((v - min) / span) * 16;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return `<svg width="66" height="24" viewBox="0 0 66 24" aria-hidden="true"><polyline fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${coords}"/></svg>`;
}

export function computeMetrics(monthState) {
  const income = monthState.transactions
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const budgeted = monthState.envelopes.reduce((s, e) => s + e.budget, 0);
  const spentByEnv = Object.create(null);
  let spent = 0;
  for (const t of monthState.transactions) {
    if (t.type === 'expense') {
      spent += t.amount;
      spentByEnv[t.category] = (spentByEnv[t.category] || 0) + t.amount;
    }
  }
  const safeToSpend = budgeted - spent;
  const unallocated = income - budgeted;
  const reserveSaved = Math.max(0, unallocated) + (monthState.reserveAllocation || 0);
  const savingsRate = income > 0 ? (reserveSaved / income) * 100 : 0;
  return { income, budgeted, spent, safeToSpend, unallocated, reserveSaved, savingsRate, spentByEnv };
}

export function renderHeadlineStrip(slot, route, monthState) {
  const m = computeMetrics(monthState);
  if (route !== 'overview') {
    const titles = {
      envelopes: 'Envelopes & 12-Month Simulator',
      transactions: 'Household Ledger & Export',
      goals: 'Savings Goals, Debt Payoff & Bill Calendar',
    };
    slot.innerHTML = `<div class="sub-ribbon">
      <strong>${titles[route] || 'Budget Workspace'} · ${monthState.label}</strong>
      <div class="ribbon-metrics">
        <span>Take-Home <b>${fmtUsd(m.income)}</b></span>
        <span>Budgeted <b>${fmtUsd(m.budgeted)}</b></span>
        <span>Spent <b>${fmtUsd(m.spent)}</b></span>
        <span>Safe-to-Spend <b>${fmtUsd(m.safeToSpend)}</b></span>
        <span>Savings Rate <b>${m.savingsRate.toFixed(1)}%</b></span>
      </div>
    </div>`;
    return;
  }

  const usedPct = m.budgeted > 0 ? Math.round((m.spent / m.budgeted) * 1000) / 10 : 0;
  const allocPct = m.income > 0 ? Math.round((m.budgeted / m.income) * 1000) / 10 : 0;
  const daysLeft = monthState.daysRemaining || 8;
  const perDay = Math.max(0, Math.round(m.safeToSpend / daysLeft));
  const cards = [
    { label: 'Net Take-Home', val: fmtUsd(m.income), sub: '+2.4% vs last mo', pill: 'ok', tag: 'Income', pts: [6980, 7120, 7050, 7250, 7420], color: '#16654E' },
    { label: 'Budgeted', val: fmtUsd(m.budgeted), sub: `${allocPct}% allocated`, pill: 'info', tag: 'Plan', pts: [5950, 6020, 6100, 6120, m.budgeted], color: '#2B5B84' },
    { label: 'Spent to Date', val: fmtUsd(m.spent), sub: `${usedPct}% of budget`, pill: usedPct > 90 ? 'warn' : 'ok', tag: 'Outflow', pts: [1120, 2040, 3190, 3890, m.spent], color: '#C25934' },
    { label: 'Safe-to-Spend', val: fmtUsd(m.safeToSpend), sub: `${fmtUsd(perDay)}/day · ${daysLeft}d left`, pill: m.safeToSpend >= 0 ? 'ok' : 'over', tag: m.safeToSpend >= 0 ? 'Buffer' : 'Deficit', pts: [2400, 2120, 1910, 1780, m.safeToSpend], color: '#16654E' },
    { label: 'Savings Rate', val: `${m.savingsRate.toFixed(1)}%`, sub: `${fmtUsd(m.reserveSaved)}/mo saved`, pill: m.savingsRate >= 20 ? 'ok' : 'warn', tag: 'Target 20%', pts: [18.4, 19.6, 20.5, 21.2, m.savingsRate], color: '#16654E', wide: true },
  ];

  slot.innerHTML = `<section class="kpi-strip" aria-label="Monthly cashflow summary">${cards.map((c) => `
    <article class="kpi-card${c.wide ? ' kpi-wide' : ''}">
      <div class="kpi-top"><span>${c.label}</span><span class="pill ${c.pill}">${c.tag}</span></div>
      <div class="kpi-mid"><span class="kpi-val">${c.val}</span>${sparklineSvg(c.pts, c.color)}</div>
      <div class="kpi-sub"><span>${c.sub}</span></div>
    </article>`).join('')}</section>`;
}
