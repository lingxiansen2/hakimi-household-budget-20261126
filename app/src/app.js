// Minimal entry router: loads sample data, persisted state, and active view lazily via static import().
import { renderHeadlineStrip } from './summary.js';

const headlineSlot = document.getElementById('headline-slot');
const viewSlot = document.getElementById('view-slot');
const monthSel = document.getElementById('month-select');
const searchInput = document.getElementById('quick-search');
const searchPop = document.getElementById('search-results');
const resetBtn = document.getElementById('reset-demo');

let storeMod = null;
let dataMod = null;
let state = null;

async function ensureStore() {
  if (!storeMod) {
    [storeMod, dataMod] = await Promise.all([
      import('./tools/stateStore.js'),
      import('./data/sampleHousehold.js'),
    ]);
    state = storeMod.loadBudgetState(dataMod.createInitialState);
    monthSel.innerHTML = Object.entries(state.months)
      .map(([k, m]) => {
        const shortLabel = m.label.replace('October', 'Oct').replace('November', 'Nov').replace('December', 'Dec');
        return `<option value="${k}"${k === state.activeMonth ? ' selected' : ''}>${shortLabel}</option>`;
      })
      .join('');
  }
}

function activeRoute() {
  const raw = (location.hash || '#overview').replace(/^#\/?/, '').split('/')[0];
  return ['overview', 'envelopes', 'transactions', 'goals'].includes(raw) ? raw : 'overview';
}

function syncNav(route) {
  document.querySelectorAll('#nav-tabs a').forEach((a) => {
    a.classList.toggle('active', a.dataset.route === route);
  });
}

async function renderApp() {
  window.__shotReady = false;
  await ensureStore();
  const route = activeRoute();
  syncNav(route);
  const monthState = state.months[state.activeMonth];
  renderHeadlineStrip(headlineSlot, route, monthState);

  const ctx = {
    state,
    monthState,
    persistAndRender: () => {
      storeMod.saveBudgetState(state);
      renderApp();
    },
    navigate: (hash) => {
      location.hash = hash;
    },
  };

  if (route === 'overview') {
    const mod = await import('./views/overview.js');
    mod.renderOverview(viewSlot, ctx);
  } else if (route === 'envelopes') {
    const mod = await import('./views/envelopes.js');
    mod.renderEnvelopes(viewSlot, ctx);
  } else if (route === 'transactions') {
    const mod = await import('./views/transactions.js');
    mod.renderTransactions(viewSlot, ctx);
  } else {
    const mod = await import('./views/goals.js');
    mod.renderGoals(viewSlot, ctx);
  }
  window.__shotReady = true;
}

monthSel.addEventListener('change', () => {
  if (!state) return;
  state.activeMonth = monthSel.value;
  storeMod.saveBudgetState(state);
  renderApp();
});

resetBtn.addEventListener('click', () => {
  if (!storeMod || !dataMod) return;
  state = storeMod.resetBudgetState(dataMod.createInitialState);
  monthSel.value = state.activeMonth;
  searchInput.value = '';
  searchPop.hidden = true;
  renderApp();
});

searchInput.addEventListener('input', () => {
  if (!state) return;
  const q = searchInput.value.trim().toLowerCase();
  if (!q) { searchPop.hidden = true; return; }
  const m = state.months[state.activeMonth];
  const hits = [];
  for (const e of m.envelopes) {
    if (e.name.toLowerCase().includes(q)) hits.push({ label: e.name, kind: 'Envelope', route: '#envelopes' });
  }
  for (const b of m.bills) {
    if (b.name.toLowerCase().includes(q)) hits.push({ label: `${b.name} ($${b.amount})`, kind: `Due Nov ${b.dueDay}`, route: '#goals' });
  }
  for (const t of m.transactions) {
    if (t.merchant.toLowerCase().includes(q)) hits.push({ label: `${t.merchant} ($${t.amount})`, kind: t.date, route: '#transactions' });
  }
  searchPop.innerHTML = hits.length
    ? hits.slice(0, 7).map((h) => `<div class="search-item" data-go="${h.route}"><span>${h.label}</span><small>${h.kind}</small></div>`).join('')
    : '<div class="search-item"><span>No matching items</span></div>';
  searchPop.hidden = false;
});

searchPop.addEventListener('click', (ev) => {
  const row = ev.target.closest('[data-go]');
  if (!row) return;
  searchPop.hidden = true;
  location.hash = row.dataset.go;
});

document.addEventListener('click', (ev) => {
  if (!ev.target.closest('.search-wrap')) searchPop.hidden = true;
});

window.addEventListener('hashchange', renderApp);
renderApp();
