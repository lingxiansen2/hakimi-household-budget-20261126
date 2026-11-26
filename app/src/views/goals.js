// Goals, Debt Payoff & Bill Calendar view: Avalanche/Snowball simulator, goal funding, due-date calendar & recent ledger.
import { fmtUsd } from '../summary.js';
import { renderPayoffChart } from '../charts/svgCharts.js';

function simulateDebts(debts, strategy, extraMonthly) {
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

export function renderGoals(slot, ctx) {
  const { state, monthState, persistAndRender } = ctx;
  const [yrStr, moStr] = state.activeMonth.split('-');
  const firstDow = new Date(Number(yrStr), Number(moStr) - 1, 1).getDay();
  const daysInMonth = monthState.daysInMonth || 30;

  const baseRun = simulateDebts(state.debts, state.debtStrategy, 0);
  const accelRun = simulateDebts(state.debts, state.debtStrategy, state.extraDebtPayment);
  const monthsSaved = Math.max(0, baseRun.months - accelRun.months);
  const interestSaved = Math.max(0, baseRun.totalInterest - accelRun.totalInterest);

  const goalHtml = state.goals.map((g) => {
    const pct = Math.min(100, Math.round((g.current / g.target) * 100));
    return `<article class="goal-card">
      <div class="env-row"><strong style="font-size:12.5px">${g.name}</strong><span class="pill ok">${pct}%</span></div>
      <div class="bar"><i style="width:${pct}%;background:${g.color}"></i></div>
      <div class="env-meta num" style="align-items:center">
        <span>${fmtUsd(g.current)} / ${fmtUsd(g.target)}</span>
        <button type="button" class="btn-sm" data-fund="${g.id}">+$100</button>
      </div>
    </article>`;
  }).join('');

  const billByDay = new Map();
  for (const b of monthState.bills) {
    if (!billByDay.has(b.dueDay)) billByDay.set(b.dueDay, []);
    billByDay.get(b.dueDay).push(b);
  }

  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push('<div class="cal-day empty"></div>');
  for (let d = 1; d <= daysInMonth; d++) {
    const dayBills = billByDay.get(d) || [];
    const tags = dayBills.map((b) => `<span class="cal-tag ${b.paid ? 'paid' : 'due'}" data-toggle-bill="${b.id}" title="Click to toggle ${b.name}">${b.name.split(' ')[0]} ${fmtUsd(b.amount)}</span>`).join('');
    cells.push(`<div class="cal-day${d === monthState.currentDay ? ' today' : ''}">
      <span class="num" style="font-weight:700;color:var(--muted)">${d}</span>${tags}
    </div>`);
  }

  const recentRows = [...monthState.transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4)
    .map((t) => `<tr>
    <td class="num">${t.date}</td>
    <td><strong>${t.merchant}</strong></td>
    <td><span class="pill ${t.type === 'income' ? 'ok' : 'info'}">${t.type === 'income' ? 'Income' : t.category}</span></td>
    <td class="num" style="font-weight:700;color:${t.type === 'income' ? 'var(--emerald)' : 'var(--ink)'}">${t.type === 'income' ? '+' : '-'}${fmtUsd(t.amount, 2)}</td>
  </tr>`).join('');

  slot.innerHTML = `
    <div class="grid-2-wide">
      <section class="card">
        <div class="card-head">
          <h2>Savings Goals &amp; Debt Payoff Planner</h2>
          <div style="display:flex;gap:5px">
            <button type="button" class="btn-sm" data-strat="avalanche" style="${state.debtStrategy === 'avalanche' ? 'background:var(--emerald);color:#fff;border-color:var(--emerald)' : ''}">Avalanche (APR)</button>
            <button type="button" class="btn-sm" data-strat="snowball" style="${state.debtStrategy === 'snowball' ? 'background:var(--emerald);color:#fff;border-color:var(--emerald)' : ''}">Snowball (Low Bal)</button>
          </div>
        </div>
        <div class="goal-cards">${goalHtml}</div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px;font-size:12.5px">
          <label for="debt-extra">Extra Debt Payment:</label>
          <input id="debt-extra" type="range" min="0" max="600" step="20" value="${state.extraDebtPayment}" style="flex:1;min-width:140px;accent-color:var(--emerald)">
          <span class="pill ok">+${fmtUsd(state.extraDebtPayment)}/mo</span>
          <span class="num" style="color:var(--muted)">Saves <b>${monthsSaved} mo</b> &amp; <b>${fmtUsd(interestSaved)}</b> interest</span>
        </div>
        ${renderPayoffChart(baseRun.series, accelRun.series)}
      </section>
      <section class="card">
        <div class="card-head">
          <h2>Bill Due Calendar</h2>
          <span class="sub">Click tag to toggle Paid</span>
        </div>
        <div class="cal-grid">
          <div class="cal-dow">Sun</div><div class="cal-dow">Mon</div><div class="cal-dow">Tue</div><div class="cal-dow">Wed</div><div class="cal-dow">Thu</div><div class="cal-dow">Fri</div><div class="cal-dow">Sat</div>
          ${cells.join('')}
        </div>
      </section>
    </div>
    <section class="card">
      <div class="card-head">
        <h2>Recent Household Ledger Activity</h2>
        <a href="#transactions" class="sub">Open full searchable ledger &amp; CSV export &rarr;</a>
      </div>
      <div class="tbl-wrap">
        <table class="ledger">
          <thead><tr><th>Date</th><th>Merchant / Source</th><th>Category</th><th class="num">Amount</th></tr></thead>
          <tbody>${recentRows}</tbody>
        </table>
      </div>
    </section>
  `;

  slot.querySelectorAll('button[data-fund]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const g = state.goals.find((x) => x.id === btn.dataset.fund);
      if (g) {
        g.current = Math.min(g.target, g.current + 100);
        persistAndRender();
      }
    });
  });

  slot.querySelectorAll('button[data-strat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.debtStrategy = btn.dataset.strat;
      persistAndRender();
    });
  });

  slot.querySelector('#debt-extra').addEventListener('change', (ev) => {
    state.extraDebtPayment = Number(ev.target.value) || 0;
    persistAndRender();
  });

  slot.querySelectorAll('[data-toggle-bill]').forEach((tag) => {
    tag.addEventListener('click', () => {
      const b = monthState.bills.find((x) => x.id === tag.dataset.toggleBill);
      if (b) {
        b.paid = !b.paid;
        persistAndRender();
      }
    });
  });
}
