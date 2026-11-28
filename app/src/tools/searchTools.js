// Lazy-loaded header quick-search across envelopes, bills, and ledger entries.

export function runQuickSearch(query, popEl, monthState) {
  const q = (query || '').trim().toLowerCase();
  if (!q) {
    popEl.hidden = true;
    return;
  }
  const hits = [];
  for (const e of monthState.envelopes) {
    if (e.name.toLowerCase().includes(q)) {
      hits.push({ label: e.name, kind: `Envelope · $${e.budget}`, route: '#envelopes' });
    }
  }
  for (const b of monthState.bills) {
    if (b.name.toLowerCase().includes(q)) {
      hits.push({ label: `${b.name} ($${b.amount})`, kind: `Due Day ${b.dueDay}`, route: '#goals' });
    }
  }
  for (const t of monthState.transactions) {
    if (t.merchant.toLowerCase().includes(q) || t.method.toLowerCase().includes(q)) {
      hits.push({ label: `${t.merchant} ($${t.amount})`, kind: t.date, route: '#transactions' });
    }
  }
  popEl.innerHTML = hits.length
    ? hits.slice(0, 7).map((h) => `<div class="search-item" data-go="${h.route}"><span>${h.label}</span><small>${h.kind}</small></div>`).join('')
    : '<div class="search-item"><span>No matching items</span></div>';
  popEl.hidden = false;
}

export function bindQuickSearch(inputEl, popEl, getMonthState) {
  popEl.addEventListener('click', (ev) => {
    const row = ev.target.closest('[data-go]');
    if (!row) return;
    popEl.hidden = true;
    location.hash = row.dataset.go;
  });
  document.addEventListener('click', (ev) => {
    if (!ev.target.closest('.search-wrap')) popEl.hidden = true;
  });
  inputEl.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      popEl.hidden = true;
      inputEl.blur();
    } else if (ev.key === 'Enter') {
      const first = popEl.querySelector('[data-go]');
      if (first) {
        popEl.hidden = true;
        location.hash = first.dataset.go;
      } else {
        runQuickSearch(inputEl.value, popEl, getMonthState());
      }
    }
  });
}
