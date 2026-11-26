// Overview view: cashflow allocation & daily spend pace SVG chart, quick-add expense, bills checklist, and envelope burn-down.
import { computeMetrics, fmtUsd } from '../summary.js';
import { renderCashflowChart } from '../charts/svgCharts.js';

export function renderOverview(slot, ctx) {
  const { monthState, state, persistAndRender } = ctx;
  const m = computeMetrics(monthState);
  const compact = window.innerWidth <= 620;
  const chartSvg = renderCashflowChart(monthState, m, compact);

  const unpaidBills = monthState.bills.filter((b) => !b.paid);
  const unpaidSum = unpaidBills.reduce((s, b) => s + b.amount, 0);
  const defaultDate = `${state.activeMonth}-${String(monthState.currentDay || 22).padStart(2, '0')}`;

  const envCards = monthState.envelopes.map((e) => {
    const spent = m.spentByEnv[e.id] || 0;
    const pct = e.budget > 0 ? Math.round((spent / e.budget) * 100) : 0;
    const diff = e.budget - spent;
    let cls = 'ok';
    let badge = 'On Track';
    if (pct > 100) {
      cls = 'over';
      badge = `${pct}% Over!`;
    } else if (pct >= 90) {
      cls = 'warn';
      badge = `${pct}% Near Cap`;
    } else if (pct >= 80) {
      cls = 'warn';
      badge = `${pct}% Watch`;
    }
    return `<article class="env-box${pct > 100 ? ' is-over' : ''}">
      <div class="env-row">
        <span class="env-name">${e.name}</span>
        <span class="pill ${cls}">${badge}</span>
      </div>
      <div class="bar"><i class="${cls}" style="width:${Math.min(100, pct)}%"></i></div>
      <div class="env-meta num">
        <span>${fmtUsd(spent)} / ${fmtUsd(e.budget)}</span>
        <span>${diff >= 0 ? `${fmtUsd(diff)} left` : `${fmtUsd(-diff)} over`}</span>
      </div>
    </article>`;
  }).join('');

  const billRows = monthState.bills.map((b) => `<li>
    <div class="bill-left${b.paid ? ' paid' : ''}">
      <input type="checkbox" id="bill-${b.id}" data-bill-id="${b.id}"${b.paid ? ' checked' : ''}>
      <label for="bill-${b.id}">${b.name}</label>
    </div>
    <span class="num">
      <small style="color:var(--muted);margin-right:6px">Day ${b.dueDay}</small>
      <strong>${fmtUsd(b.amount)}</strong>
    </span>
  </li>`).join('');

  slot.innerHTML = `
    <div class="grid-2-wide">
      <section class="card">
        <div class="card-head">
          <h2>Monthly Cashflow &amp; Spend Pace</h2>
          <span class="sub">${monthState.label} · Day ${monthState.currentDay} of ${monthState.daysInMonth}</span>
        </div>
        ${chartSvg}
      </section>
      <section class="card">
        <div class="card-head">
          <h2>Quick Expense &amp; Bills Due</h2>
          <span class="pill ${unpaidBills.length ? 'warn' : 'ok'}">${unpaidBills.length} due · ${fmtUsd(unpaidSum)}</span>
        </div>
        <form id="quick-add-form" class="quick-form">
          <input id="qa-merchant" type="text" placeholder="Merchant or note (e.g. Market)" required>
          <input id="qa-amount" type="number" min="1" step="1" placeholder="$ Amt" required>
          <div class="row2">
            <select id="qa-cat" aria-label="Envelope">${monthState.envelopes.map((e) => `<option value="${e.id}">${e.name}</option>`).join('')}</select>
            <input id="qa-date" type="date" value="${defaultDate}" aria-label="Date">
            <button type="submit" class="btn">Add</button>
          </div>
        </form>
        <ul class="bill-list" id="overview-bills">${billRows}</ul>
      </section>
    </div>
    <section class="card">
      <div class="card-head">
        <h2>Category Envelope Burn-Down</h2>
        <a href="#envelopes" class="sub">Tune envelope caps &amp; 12-month forecast &rarr;</a>
      </div>
      <div class="env-grid">${envCards}</div>
    </section>
  `;

  slot.querySelector('#quick-add-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const merchant = slot.querySelector('#qa-merchant').value.trim();
    const amount = Number(slot.querySelector('#qa-amount').value);
    const category = slot.querySelector('#qa-cat').value;
    const date = slot.querySelector('#qa-date').value || defaultDate;
    if (!merchant || !(amount > 0)) return;
    monthState.transactions.unshift({
      id: `tx-${Date.now()}`,
      date,
      merchant,
      category,
      type: 'expense',
      amount: Math.round(amount * 100) / 100,
      method: 'Manual Entry',
    });
    persistAndRender();
  });

  slot.querySelector('#overview-bills').addEventListener('change', (ev) => {
    const cb = ev.target.closest('input[data-bill-id]');
    if (!cb) return;
    const bill = monthState.bills.find((b) => b.id === cb.dataset.billId);
    if (bill) {
      bill.paid = cb.checked;
      persistAndRender();
    }
  });
}
