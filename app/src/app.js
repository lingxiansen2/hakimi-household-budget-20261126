// Ultra-lean entry router: lazy-loads data, reconciliation engine, subviews, and tools via static literal import().
const headlineSlot = document.getElementById('headline-slot');
const viewSlot = document.getElementById('view-slot');
const monthSel = document.getElementById('month-select');
const searchInput = document.getElementById('quick-search');
const searchPop = document.getElementById('search-results');
const resetBtn = document.getElementById('reset-demo');

let deps = null;
let state = null;
let searchBound = false;

async function ensureDeps() {
  if (!deps) {
    const [store, data, rec] = await Promise.all([
      import('./tools/stateStore.js'),
      import('./data/datasets.js'),
      import('./model/reconcile.js'),
    ]);
    deps = { store, data, rec };
    state = store.loadBudgetState(data.createInitialState);
    monthSel.innerHTML = Object.entries(state.months)
      .map(([k, m]) => `<option value="${k}"${k === state.activeMonth ? ' selected' : ''}>${m.shortLabel}</option>`)
      .join('');
  }
}

function activeRoute() {
  const raw = (location.hash || '#overview').replace(/^#\/?/, '').split('/')[0];
  return ['overview', 'envelopes', 'transactions', 'goals'].includes(raw) ? raw : 'overview';
}

async function renderApp() {
  window.__shotReady = false;
  await ensureDeps();
  const route = activeRoute();
  document.querySelectorAll('#nav-tabs a').forEach((a) => a.classList.toggle('active', a.dataset.route === route));

  const monthState = state.months[state.activeMonth];
  const report = deps.rec.reconcileMonth(state, monthState);
  headlineSlot.innerHTML = deps.rec.renderHeaderSummary(route, monthState, report);

  const ctx = {
    state,
    monthState,
    report,
    rec: deps.rec,
    persistAndRender: () => {
      deps.store.saveBudgetState(state);
      renderApp();
    },
  };

  if (route === 'overview') {
    const mod = await import('./views/overview.js');
    mod.renderOverview(viewSlot, ctx);
  } else {
    const cssMod = await import('./tools/subviewStyles.js');
    cssMod.ensureSubviewStyles();
    if (route === 'envelopes') {
      (await import('./views/envelopes.js')).renderEnvelopes(viewSlot, ctx);
    } else if (route === 'transactions') {
      (await import('./views/transactions.js')).renderTransactions(viewSlot, ctx);
    } else {
      (await import('./views/goals.js')).renderGoals(viewSlot, ctx);
    }
  }
  window.__shotReady = true;
}

monthSel.addEventListener('change', () => {
  if (!state) return;
  state.activeMonth = monthSel.value;
  deps.store.saveBudgetState(state);
  renderApp();
});

resetBtn.addEventListener('click', () => {
  if (!deps) return;
  state = deps.store.resetBudgetState(deps.data.createInitialState);
  monthSel.value = state.activeMonth;
  searchInput.value = '';
  searchPop.hidden = true;
  renderApp();
});

searchInput.addEventListener('focus', async () => {
  if (!searchBound && state) {
    searchBound = true;
    const mod = await import('./tools/searchTools.js');
    mod.bindQuickSearch(searchInput, searchPop, () => state.months[state.activeMonth]);
  }
});

searchInput.addEventListener('input', async () => {
  if (!state) return;
  const mod = await import('./tools/searchTools.js');
  if (!searchBound) {
    searchBound = true;
    mod.bindQuickSearch(searchInput, searchPop, () => state.months[state.activeMonth]);
  }
  mod.runQuickSearch(searchInput.value, searchPop, state.months[state.activeMonth]);
});

window.addEventListener('hashchange', renderApp);
renderApp();
