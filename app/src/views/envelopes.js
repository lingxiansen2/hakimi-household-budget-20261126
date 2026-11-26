// Envelopes & Planner view: live budget sliders, 50/30/20 tuner, donut chart, and 12-month surplus simulator.
import { computeMetrics, fmtUsd } from '../summary.js';
import { renderForecastChart, renderMixDonutChart } from '../charts/svgCharts.js';

export function renderEnvelopes(slot, ctx) {
  const { monthState, state, persistAndRender } = ctx;

  function computeGroupShare(m) {
    const needs = monthState.envelopes.filter((e) => e.group === 'Needs').reduce((s, e) => s + e.budget, 0);
    const wants = monthState.envelopes.filter((e) => e.group === 'Wants').reduce((s, e) => s + e.budget, 0);
    const debt = monthState.envelopes.filter((e) => e.group === 'Debt').reduce((s, e) => s + e.budget, 0);
    const saved = Math.max(0, m.income - (needs + wants + debt));
    const inc = Math.max(1, m.income);
    return {
      needsPct: Math.round((needs / inc) * 100),
      wantsPct: Math.round((wants / inc) * 100),
      savePct: Math.round(((debt + saved) / inc) * 100),
      needs,
      wants,
      debt,
      saved,
    };
  }

  function refreshLivePanels() {
    const m = computeMetrics(monthState);
    const g = computeGroupShare(m);
    const ribbon = document.querySelector('.sub-ribbon .ribbon-metrics');
    if (ribbon) {
      ribbon.innerHTML = `
        <span>Take-Home <b>${fmtUsd(m.income)}</b></span>
        <span>Budgeted <b>${fmtUsd(m.budgeted)}</b></span>
        <span>Spent <b>${fmtUsd(m.spent)}</b></span>
        <span>Safe-to-Spend <b>${fmtUsd(m.safeToSpend)}</b></span>
        <span>Savings Rate <b>${m.savingsRate.toFixed(1)}%</b></span>`;
    }
    const mixEl = slot.querySelector('#mix-summary');
    if (mixEl) {
      mixEl.innerHTML = `
        <div class="mix-bar">
          <span style="width:${g.needsPct}%;background:#16654E"></span>
          <span style="width:${g.wantsPct}%;background:#C25934"></span>
          <span style="width:${g.savePct}%;background:#2B5B84"></span>
        </div>
        <div class="mix-legend">
          <span><i class="dot" style="background:#16654E"></i>Needs <b>${g.needsPct}%</b> (target 50%)</span>
          <span><i class="dot" style="background:#C25934"></i>Wants <b>${g.wantsPct}%</b> (target 30%)</span>
          <span><i class="dot" style="background:#2B5B84"></i>Savings &amp; Debt <b>${g.savePct}%</b> (target 20%)</span>
        </div>`;
    }
    const donutEl = slot.querySelector('#donut-wrap');
    if (donutEl) donutEl.innerHTML = renderMixDonutChart(monthState.envelopes, m.budgeted);

    const emergency = state.goals.find((x) => x.id === 'emergency') || { current: 18500, target: 24000 };
    const monthlyBase = Math.max(200, Math.round(m.reserveSaved * 0.5));
    const boost = state.forecastBoost || 0;
    const monthsToGoal = Math.max(0, Math.ceil((emergency.target - emergency.current) / Math.max(50, monthlyBase + boost)));
    const forecastEl = slot.querySelector('#forecast-wrap');
    if (forecastEl) forecastEl.innerHTML = renderForecastChart(emergency.current, emergency.target, monthlyBase, boost);
    const forecastMeta = slot.querySelector('#forecast-meta');
    if (forecastMeta) {
      forecastMeta.innerHTML = `Base surplus <b>${fmtUsd(monthlyBase)}/mo</b> + boost <b>${fmtUsd(boost)}/mo</b> · Goal ${fmtUsd(emergency.target)} reached in <b>${monthsToGoal} mo</b>`;
    }
  }

  const m = computeMetrics(monthState);
  const rowsHtml = monthState.envelopes.map((e) => {
    const spent = m.spentByEnv[e.id] || 0;
    const rem = e.budget - spent;
    return `<div class="tuner-row" data-env-id="${e.id}">
      <div>
        <strong>${e.name}</strong>
        <div style="font-size:11.5px;color:var(--muted)">${e.group} · Spent <span class="num">${fmtUsd(spent)}</span></div>
      </div>
      <input type="range" min="100" max="2600" step="10" value="${e.budget}" aria-label="${e.name} slider">
      <input type="number" class="tuner-cap" min="0" max="5000" step="10" value="${e.budget}" aria-label="${e.name} amount">
      <span class="num" data-rem style="text-align:right;font-weight:700;color:${rem < 0 ? 'var(--terra)' : 'var(--emerald)'}">
        ${rem >= 0 ? `+${fmtUsd(rem)} left` : `${fmtUsd(rem)}`}
      </span>
    </div>`;
  }).join('');

  slot.innerHTML = `
    <div class="grid-env">
      <section class="card">
        <div class="card-head">
          <h2>Interactive Envelope Sliders &amp; 50/30/20 Mix</h2>
          <button type="button" id="apply-503020" class="btn-sm">Balance 50/30/20</button>
        </div>
        <div id="mix-summary"></div>
        <div id="tuner-list" style="margin-top:8px">${rowsHtml}</div>
        <form id="add-env-form" class="toolbar" style="margin-top:12px;margin-bottom:0">
          <input id="new-env-name" type="text" placeholder="New envelope (e.g. Pet Care)" required style="flex:1">
          <select id="new-env-group">
            <option value="Needs">Needs</option>
            <option value="Wants" selected>Wants</option>
            <option value="Debt">Debt</option>
          </select>
          <input id="new-env-cap" type="number" min="20" step="10" value="120" style="width:82px" required>
          <button type="submit" class="btn-sm">+ Envelope</button>
        </form>
      </section>
      <div style="display:flex;flex-direction:column;gap:12px">
        <section class="card">
          <div class="card-head">
            <h2>Category Share Breakdown</h2>
            <span class="sub">Updates live with sliders</span>
          </div>
          <div id="donut-wrap"></div>
        </section>
        <section class="card">
          <div class="card-head">
            <h2>12-Month Emergency Fund Simulator</h2>
            <span class="pill ok" id="boost-pill">+${fmtUsd(state.forecastBoost)}/mo</span>
          </div>
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;font-size:12.5px">
            <label for="boost-slider">Extra Monthly Savings:</label>
            <input id="boost-slider" type="range" min="0" max="800" step="25" value="${state.forecastBoost}" style="flex:1;accent-color:var(--emerald)">
          </div>
          <div id="forecast-meta" style="font-size:12px;color:var(--muted);margin-bottom:6px"></div>
          <div id="forecast-wrap"></div>
        </section>
      </div>
    </div>
  `;

  refreshLivePanels();

  slot.querySelector('#tuner-list').addEventListener('input', (ev) => {
    const row = ev.target.closest('.tuner-row');
    if (!row) return;
    const env = monthState.envelopes.find((e) => e.id === row.dataset.envId);
    if (!env) return;
    const val = Math.max(0, Number(ev.target.value) || 0);
    env.budget = val;
    row.querySelector('input[type=range]').value = String(Math.min(2600, val));
    row.querySelector('.tuner-cap').value = String(val);
    const mNow = computeMetrics(monthState);
    const spent = mNow.spentByEnv[env.id] || 0;
    const rem = val - spent;
    const remEl = row.querySelector('[data-rem]');
    remEl.textContent = rem >= 0 ? `+${fmtUsd(rem)} left` : fmtUsd(rem);
    remEl.style.color = rem < 0 ? 'var(--terra)' : 'var(--emerald)';
    refreshLivePanels();
  });

  slot.querySelector('#tuner-list').addEventListener('change', () => {
    persistAndRender();
  });

  slot.querySelector('#boost-slider').addEventListener('input', (ev) => {
    state.forecastBoost = Number(ev.target.value) || 0;
    slot.querySelector('#boost-pill').textContent = `+${fmtUsd(state.forecastBoost)}/mo`;
    refreshLivePanels();
  });

  slot.querySelector('#boost-slider').addEventListener('change', () => {
    persistAndRender();
  });

  slot.querySelector('#apply-503020').addEventListener('click', () => {
    const inc = computeMetrics(monthState).income;
    const targets = { Needs: inc * 0.5, Wants: inc * 0.25, Debt: inc * 0.1 };
    for (const grp of ['Needs', 'Wants', 'Debt']) {
      const items = monthState.envelopes.filter((e) => e.group === grp);
      const sum = items.reduce((s, e) => s + e.budget, 0) || 1;
      items.forEach((e) => {
        e.budget = Math.max(50, Math.round((e.budget / sum) * targets[grp] / 10) * 10);
      });
    }
    persistAndRender();
  });

  slot.querySelector('#add-env-form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const name = slot.querySelector('#new-env-name').value.trim();
    const group = slot.querySelector('#new-env-group').value;
    const budget = Math.max(20, Number(slot.querySelector('#new-env-cap').value) || 100);
    if (!name) return;
    monthState.envelopes.push({
      id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 18) || `env-${Date.now()}`,
      name,
      group,
      budget,
      color: group === 'Needs' ? '#247B60' : group === 'Wants' ? '#D97736' : '#6E5A7B',
    });
    persistAndRender();
  });
}
