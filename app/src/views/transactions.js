// Transactions Ledger view: live add expense/income, multi-filter search, sort, delete, and offline CSV/JSON export.
import { fmtUsd } from '../summary.js';
import { exportStateJson, exportTransactionsCsv } from '../tools/csvExport.js';

let filterState = { q: '', cat: 'all', type: 'all', sort: 'date-desc' };

export function renderTransactions(slot, ctx) {
  const { monthState, state, persistAndRender } = ctx;
  const envLookup = Object.fromEntries(monthState.envelopes.map((e) => [e.id, e.name]));
  const defaultDate = `${state.activeMonth}-${String(monthState.currentDay || 22).padStart(2, '0')}`;

  function getFiltered() {
    const q = filterState.q.trim().toLowerCase();
    return monthState.transactions
      .filter((t) => {
        if (filterState.type !== 'all' && t.type !== filterState.type) return false;
        if (filterState.cat !== 'all' && t.category !== filterState.cat) return false;
        if (q && !t.merchant.toLowerCase().includes(q) && !t.method.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (filterState.sort === 'amt-desc') return b.amount - a.amount;
        if (filterState.sort === 'cat-asc') return a.category.localeCompare(b.category);
        return b.date.localeCompare(a.date);
      });
  }

  function paintTable() {
    const rows = getFiltered();
    const inc = rows.filter((r) => r.type === 'income').reduce((s, r) => s + r.amount, 0);
    const exp = rows.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amount, 0);
    slot.querySelector('#ledger-body').innerHTML = rows.length
      ? rows.map((r) => {
          const label = r.type === 'income' ? 'Income' : (envLookup[r.category] || r.category);
          const pillCls = r.type === 'income' ? 'ok' : 'info';
          const amtText = r.type === 'income' ? `+${fmtUsd(r.amount, 2)}` : `-${fmtUsd(r.amount, 2)}`;
          return `<tr>
            <td class="num">${r.date}</td>
            <td><strong>${r.merchant}</strong></td>
            <td><span class="pill ${pillCls}">${label}</span></td>
            <td style="color:var(--muted)">${r.method}</td>
            <td class="num" style="font-weight:700;color:${r.type === 'income' ? 'var(--emerald)' : 'var(--ink)'}">${amtText}</td>
            <td style="text-align:right"><button class="del-btn" data-del="${r.id}" title="Delete entry">&times;</button></td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:18px">No matching ledger entries</td></tr>';

    slot.querySelector('#ledger-foot').innerHTML = `
      <span>Showing <b>${rows.length}</b> entries</span>
      <span>Income <b style="color:var(--emerald)">${fmtUsd(inc)}</b> · Expenses <b>${fmtUsd(exp)}</b> · Net <b>${fmtUsd(inc - exp)}</b></span>`;
  }

  slot.innerHTML = `
    <section class="card" style="margin-bottom:12px">
      <div class="card-head">
        <h2>Record Household Transaction</h2>
        <span class="sub">Persists offline in browser storage</span>
      </div>
      <form id="tx-add-form" class="toolbar" style="margin-bottom:0">
        <input id="tx-date" type="date" value="${defaultDate}" required>
        <input id="tx-merchant" type="text" placeholder="Merchant / Source (e.g. Trader Pantry)" required style="flex:1;min-width:160px">
        <select id="tx-type">
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
        <select id="tx-cat">
          ${monthState.envelopes.map((e) => `<option value="${e.id}">${e.name}</option>`).join('')}
          <option value="income">Salary / Income</option>
        </select>
        <input id="tx-method" type="text" value="Visa ••4812" style="width:115px">
        <input id="tx-amt" type="number" min="0.01" step="0.01" placeholder="$ Amount" required style="width:105px">
        <button type="submit" class="btn">Add Entry</button>
      </form>
    </section>
    <section class="card">
      <div class="card-head">
        <h2>Monthly Household Ledger (${monthState.label})</h2>
        <div style="display:flex;gap:6px">
          <button id="exp-csv" type="button" class="btn-ghost">Export CSV</button>
          <button id="exp-json" type="button" class="btn-ghost">Export JSON</button>
        </div>
      </div>
      <div class="toolbar">
        <input id="flt-q" type="search" value="${filterState.q}" placeholder="Filter merchant or method…" style="flex:1;min-width:160px">
        <select id="flt-type">
          <option value="all">All Types</option>
          <option value="expense">Expenses</option>
          <option value="income">Income</option>
        </select>
        <select id="flt-cat">
          <option value="all">All Envelopes</option>
          ${monthState.envelopes.map((e) => `<option value="${e.id}">${e.name}</option>`).join('')}
          <option value="income">Income</option>
        </select>
        <select id="flt-sort">
          <option value="date-desc">Newest First</option>
          <option value="amt-desc">Highest Amount</option>
          <option value="cat-asc">By Envelope</option>
        </select>
      </div>
      <div class="tbl-wrap">
        <table class="ledger">
          <thead><tr><th>Date</th><th>Merchant / Description</th><th>Envelope</th><th>Method</th><th class="num">Amount</th><th></th></tr></thead>
          <tbody id="ledger-body"></tbody>
        </table>
      </div>
      <div id="ledger-foot" class="sub-ribbon" style="margin:10px 0 0;background:var(--bg)"></div>
    </section>
  `;

  slot.querySelector('#flt-type').value = filterState.type;
  slot.querySelector('#flt-cat').value = filterState.cat;
  slot.querySelector('#flt-sort').value = filterState.sort;
  paintTable();

  slot.querySelector('#tx-add-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const type = slot.querySelector('#tx-type').value;
    const cat = type === 'income' ? 'income' : slot.querySelector('#tx-cat').value;
    const merchant = slot.querySelector('#tx-merchant').value.trim();
    const amount = Number(slot.querySelector('#tx-amt').value);
    if (!merchant || !(amount > 0)) return;
    monthState.transactions.unshift({
      id: `tx-${Date.now()}`,
      date: slot.querySelector('#tx-date').value || defaultDate,
      merchant,
      category: cat,
      type,
      amount: Math.round(amount * 100) / 100,
      method: slot.querySelector('#tx-method').value.trim() || 'Manual',
    });
    persistAndRender();
  });

  ['#flt-q', '#flt-type', '#flt-cat', '#flt-sort'].forEach((sel) => {
    slot.querySelector(sel).addEventListener('input', () => {
      filterState = {
        q: slot.querySelector('#flt-q').value,
        type: slot.querySelector('#flt-type').value,
        cat: slot.querySelector('#flt-cat').value,
        sort: slot.querySelector('#flt-sort').value,
      };
      paintTable();
    });
  });

  slot.querySelector('#ledger-body').addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-del]');
    if (!btn) return;
    monthState.transactions = monthState.transactions.filter((t) => t.id !== btn.dataset.del);
    persistAndRender();
  });

  slot.querySelector('#exp-csv').addEventListener('click', () => {
    exportTransactionsCsv(state.activeMonth, getFiltered(), envLookup);
  });
  slot.querySelector('#exp-json').addEventListener('click', () => {
    exportStateJson(state.activeMonth, monthState);
  });
}
