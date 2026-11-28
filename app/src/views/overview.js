// Overview view: cashflow allocation & payday spend pace SVG chart, quick-add expense, bills checklist, and 8 envelopes.
import { renderCashflowChart } from '../charts/svgCharts.js';

function toggleBill(monthState, bill) {
  bill.paid = !bill.paid;
  const txId = `billpay-${bill.id}`;
  if (bill.paid) {
    if (!monthState.transactions.some((t) => t.id === txId || (t.merchant.includes(bill.name.split(' ')[0]) && t.amount === bill.amount))) {
      const monthPrefix = monthState.transactions[0]?.date.slice(0, 7) || '2026-11';
      monthState.transactions.unshift({
        id: txId,
        date: `${monthPrefix}-${String(monthState.currentDay || 22).padStart(2, '0')}`,
        merchant: `${bill.name} (Bill Paid)`,
        category: bill.category,
        type: 'expense',
        amount: bill.amount,
        method: 'Bill Pay',
      });
    }
  } else {
    monthState.transactions = monthState.transactions.filter((t) => t.id !== txId);
  }
}

export function renderOverview(slot, ctx) {
  const { monthState, state, report, rec, persistAndRender } = ctx;
  const compact = window.innerWidth <= 620;
  const chartSvg = renderCashflowChart(monthState, report, compact);
  const defaultDate = `${state.activeMonth}-${String(monthState.currentDay || 22).padStart(2, '0')}`;

  const envCards = monthState.envelopes.map((e) => {
    const spent = report.spentByEnv[e.id] || 0;
    const pct = e.budget > 0 ? Math.round((spent / e.budget) * 100) : 0;
    const diff = e.budget - spent;
    let cls = 'ok';
    let badge = `${pct}%`;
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
      <div class="env-row"><span class="env-name">${e.name}</span><span class="pill ${cls}">${badge}</span></div>
      <div class="bar"><i class="${cls}" style="width:${Math.min(100, pct)}%"></i></div>
      <div class="env-meta num"><span>${rec.fmtUsd(spent)} / ${rec.fmtUsd(e.budget)}</span><span>${diff >= 0 ? `${rec.fmtUsd(diff)} left` : `${rec.fmtUsd(-diff)} over`}</span></div>
    </article>`;
  }).join('');

  const billRows = monthState.bills.map((b) => `<li>
    <div class="bill-left${b.paid ? ' paid' : ''}">
      <input type="checkbox" id="bill-${b.id}" data-bill-id="${b.id}"${b.paid ? ' checked' : ''}>
      <label for="bill-${b.id}">${b.name}</label>
    </div>
    <span class="num"><small style="color:var(--muted);margin-right:5px">Day ${b.dueDay}</small><strong>${rec.fmtUsd(b.amount)}</strong></span>
  </li>`).join('');

  slot.innerHTML = `
    <div class="grid-2-wide">
      <section class="card">
        <div class="card-head">
          <h2>Monthly Cashflow &amp; Payday Spend Pace</h2>
          <span class="sub">${monthState.label} · Day ${monthState.currentDay}/${monthState.daysInMonth}</span>
        </div>
        ${chartSvg}
      </section>
      <section class="card">
        <div class="card-head">
          <h2>Quick Expense &amp; Bills Due</h2>
          <span class="pill ${report.unpaidBills.length ? 'warn' : 'ok'}">${report.unpaidBills.length} due · ${rec.fmtUsd(report.unpaidBillsTotal)}</span>
        </div>
        <form id="quick-add-form" class="quick-form">
          <input id="qa-merchant" type="text" placeholder="Merchant or note (e.g. PCC Market)" required>
          <input id="qa-date" type="date" value="${defaultDate}" aria-label="Date">
          <div class="row2">
            <select id="qa-cat" aria-label="Envelope">${monthState.envelopes.map((e) => `<option value="${e.id}">${e.name}</option>`).join('')}</select>
            <input id="qa-amount" type="number" min="1" step="1" placeholder="$ Amt" required>
            <button type="submit" class="btn">Add</button>
          </div>
        </form>
        <ul class="bill-list" id="overview-bills">${billRows}</ul>
      </section>
    </div>
    <section class="card">
      <div class="card-head">
        <h2>Category Envelope Burn-Down</h2>
        <a href="#envelopes" class="sub">Tune caps &amp; 12-month simulator &rarr;</a>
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
      method: 'Quick Entry',
    });
    persistAndRender();
  });

  slot.querySelector('#overview-bills').addEventListener('change', (ev) => {
    const cb = ev.target.closest('input[data-bill-id]');
    if (!cb) return;
    const bill = monthState.bills.find((b) => b.id === cb.dataset.billId);
    if (bill) {
      toggleBill(monthState, bill);
      persistAndRender();
    }
  });
}
