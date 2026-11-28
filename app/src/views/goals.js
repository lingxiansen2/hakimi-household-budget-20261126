// Goals, Debt Avalanche/Snowball Payoff, Bill Due Calendar & Reconciled Recent Ledger view.
import { renderPayoffChart } from '../charts/svgCharts.js';

export function renderGoals(slot, ctx) {
  const { state, monthState, rec, persistAndRender } = ctx;
  const [yrStr, moStr] = state.activeMonth.split('-');
  const firstDow = new Date(Number(yrStr), Number(moStr) - 1, 1).getDay();
  const daysInMonth = monthState.daysInMonth || 30;
  const envLookup = Object.fromEntries(monthState.envelopes.map((e) => [e.id, e.name]));

  const baseRun = rec.simulateDebts(state.debts, state.debtStrategy, 0);
  const accelRun = rec.simulateDebts(state.debts, state.debtStrategy, state.extraDebtPayment);
  const monthsSaved = Math.max(0, baseRun.months - accelRun.months);
  const interestSaved = Math.max(0, baseRun.totalInterest - accelRun.totalInterest);

  const goalHtml = state.goals.map((g) => {
    const pct = Math.min(100, Math.round((g.current / g.target) * 100));
    return `<article class="goal-card">
      <div class="env-row"><strong style="font-size:12px">${g.name}</strong><span class="pill ok">${pct}%</span></div>
      <div class="bar"><i style="width:${pct}%;background:${g.color}"></i></div>
      <div class="env-meta num" style="align-items:center">
        <span>${rec.fmtUsd(g.current)} / ${rec.fmtUsd(g.target)}</span>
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
    const tags = dayBills.map((b) => `<span class="cal-tag ${b.paid ? 'paid' : 'due'}" data-toggle-bill="${b.id}" title="Click to toggle ${b.name}">${b.name.split(' ')[0]} ${rec.fmtUsd(b.amount)}</span>`).join('');
    cells.push(`<div class="cal-day${d === monthState.currentDay ? ' today' : ''}">
      <span class="num" style="font-weight:700;color:var(--muted)">${d}</span>${tags}
    </div>`);
  }

  const recentRows = [...monthState.transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3)
    .map((t) => `<tr>
      <td class="num">${t.date}</td>
      <td><strong>${t.merchant}</strong></td>
      <td><span class="pill ${t.type === 'income' ? 'ok' : 'info'}">${t.type === 'income' ? 'Income' : (envLookup[t.category] || t.category)}</span></td>
      <td style="color:var(--muted)">${t.method}</td>
      <td class="num" style="font-weight:700;color:${t.type === 'income' ? 'var(--teal)' : 'var(--ink)'}">${t.type === 'income' ? '+' : '-'}${rec.fmtUsd(t.amount, 2)}</td>
    </tr>`).join('');

  slot.innerHTML = `
    <div class="grid-2-wide">
      <section class="card">
        <div class="card-head">
          <h2>Sinking Goals &amp; Debt Payoff Planner</h2>
          <div style="display:flex;gap:5px">
            <button type="button" class="btn-sm" data-strat="avalanche" style="${state.debtStrategy === 'avalanche' ? 'background:var(--teal);color:#fff;border-color:var(--teal)' : ''}">Avalanche (APR)</button>
            <button type="button" class="btn-sm" data-strat="snowball" style="${state.debtStrategy === 'snowball' ? 'background:var(--teal);color:#fff;border-color:var(--teal)' : ''}">Snowball (Low Bal)</button>
          </div>
        </div>
        <div class="goal-cards">${goalHtml}</div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;font-size:12px">
          <label for="debt-extra">Extra Debt Payment:</label>
          <input id="debt-extra" type="range" min="0" max="600" step="20" value="${state.extraDebtPayment}" style="flex:1;min-width:120px;accent-color:var(--teal)">
          <span class="pill ok">+${rec.fmtUsd(state.extraDebtPayment)}/mo</span>
          <span class="num" style="color:var(--muted)">Payoff <b>${accelRun.months} mo</b> · Saves <b>${monthsSaved} mo</b> &amp; <b>${rec.fmtUsd(interestSaved)}</b></span>
        </div>
        ${renderPayoffChart(baseRun.series, accelRun.series)}
      </section>
      <section class="card">
        <div class="card-head">
          <h2>Bill Due Calendar (${monthState.shortLabel})</h2>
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
        <h2>Reconciled Recent Ledger Activity</h2>
        <a href="#transactions" class="sub">Open full searchable ledger &amp; CSV/JSON export &rarr;</a>
      </div>
      <div class="tbl-wrap">
        <table class="ledger">
          <thead><tr><th>Date</th><th>Merchant / Source</th><th>Envelope</th><th>Method</th><th class="num">Amount</th></tr></thead>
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
        const txId = `billpay-${b.id}`;
        if (b.paid) {
          if (!monthState.transactions.some((t) => t.id === txId)) {
            monthState.transactions.unshift({
              id: txId,
              date: `${state.activeMonth}-${String(monthState.currentDay || 22).padStart(2, '0')}`,
              merchant: `${b.name} (Bill Paid)`,
              category: b.category,
              type: 'expense',
              amount: b.amount,
              method: 'Bill Pay',
            });
          }
        } else {
          monthState.transactions = monthState.transactions.filter((t) => t.id !== txId);
        }
        persistAndRender();
      }
    });
  });
}
