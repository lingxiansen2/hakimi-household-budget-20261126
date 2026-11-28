// Envelopes & Planner view: live budget sliders, allocation mix bar, donut chart, and reconciled 12-month simulator.
import { renderForecastChart, renderMixDonutChart } from '../charts/svgCharts.js';

export function renderEnvelopes(slot, ctx) {
  const { monthState, state, report, rec, persistAndRender } = ctx;

  function refreshPanels(rNow) {
    const ribbon = document.querySelector('.sub-ribbon .ribbon-metrics');
    if (ribbon) {
      ribbon.innerHTML = `
        <span>Take-Home <b>${rec.fmtUsd(rNow.takeHome)}</b></span>
        <span>Outflow <b>${rec.fmtUsd(rNow.plannedOutflow)}</b></span>
        <span>Spent <b>${rec.fmtUsd(rNow.spentToDate)}</b></span>
        <span>Safe-to-Spend <b>${rec.fmtUsd(rNow.safeToSpend)}</b></span>
        <span>Surplus <b>${rec.fmtUsd(rNow.monthlySurplus)} (${rNow.savingsRate.toFixed(1)}%)</b></span>`;
    }
    const mixEl = slot.querySelector('#mix-summary');
    if (mixEl) {
      const s = rNow.shares;
      mixEl.innerHTML = `
        <div class="mix-bar">
          <span style="width:${s.needs}%;background:#155E52"></span>
          <span style="width:${s.wants}%;background:#B85A2B"></span>
          <span style="width:${s.debt}%;background:#275882"></span>
          <span style="width:${s.savings}%;background:#6E9578"></span>
        </div>
        <div class="mix-legend">
          <span><i class="dot" style="background:#155E52"></i>Needs <b>${s.needs}%</b></span>
          <span><i class="dot" style="background:#B85A2B"></i>Wants <b>${s.wants}%</b></span>
          <span><i class="dot" style="background:#275882"></i>Debt &amp; Sink <b>${s.debt}%</b></span>
          <span><i class="dot" style="background:#6E9578"></i>Cash Savings <b>${s.savings}%</b></span>
        </div>`;
    }
    const donutEl = slot.querySelector('#donut-wrap');
    if (donutEl) donutEl.innerHTML = renderMixDonutChart(monthState.envelopes, rNow.plannedOutflow);

    const baseSurplus = Math.max(0, rNow.monthlySurplus);
    const boost = state.forecastBoost || 0;
    const sim = rec.simulateSurplus12m(rNow.emergencyCurrent, rNow.emergencyTarget, baseSurplus, boost);
    const forecastEl = slot.querySelector('#forecast-wrap');
    if (forecastEl) forecastEl.innerHTML = renderForecastChart(rNow.emergencyCurrent, rNow.emergencyTarget, sim);
    const metaEl = slot.querySelector('#forecast-meta');
    if (metaEl) {
      const reachTxt = sim.crossoverMonth === null ? '> 12 mo' : `${sim.crossoverMonth} mo`;
      metaEl.innerHTML = `Reconciled surplus <b>${rec.fmtUsd(baseSurplus)}/mo</b> + boost <b>${rec.fmtUsd(boost)}/mo</b> · Goal ${rec.fmtUsd(rNow.emergencyTarget)} in <b>${reachTxt}</b>`;
    }
  }

  const rowsHtml = monthState.envelopes.map((e) => {
    const spent = report.spentByEnv[e.id] || 0;
    const rem = e.budget - spent;
    return `<div class="tuner-row" data-env-id="${e.id}">
      <div>
        <strong>${e.name}</strong>
        <div style="font-size:11px;color:var(--muted)">${e.group} · Spent <span class="num">${rec.fmtUsd(spent)}</span></div>
      </div>
      <input type="range" min="100" max="2600" step="10" value="${e.budget}" aria-label="${e.name} slider">
      <input type="number" class="tuner-cap" min="0" max="5000" step="10" value="${e.budget}" aria-label="${e.name} amount">
      <span class="num" data-rem style="text-align:right;font-weight:700;color:${rem < 0 ? 'var(--copper)' : 'var(--teal)'}">
        ${rem >= 0 ? `+${rec.fmtUsd(rem)} left` : rec.fmtUsd(rem)}
      </span>
    </div>`;
  }).join('');

  slot.innerHTML = `
    <div class="grid-env">
      <section class="card">
        <div class="card-head">
          <h2>Interactive Envelope Sliders &amp; Allocation Mix</h2>
          <button type="button" id="apply-503020" class="btn-sm">Balance 55/15/15/15</button>
        </div>
        <div id="mix-summary"></div>
        <div id="tuner-list" style="margin-top:6px">${rowsHtml}</div>
        <form id="add-env-form" class="toolbar" style="margin-top:8px;margin-bottom:0">
          <input id="new-env-name" type="text" placeholder="New envelope (e.g. Pet Care)" required style="flex:1">
          <select id="new-env-group">
            <option value="Needs">Needs</option>
            <option value="Wants" selected>Wants</option>
            <option value="Debt">Debt</option>
          </select>
          <input id="new-env-cap" type="number" min="20" step="10" value="120" style="width:76px" required>
          <button type="submit" class="btn-sm">+ Envelope</button>
        </form>
      </section>
      <div style="display:flex;flex-direction:column;gap:9px">
        <section class="card">
          <div class="card-head">
            <h2>Category Share Breakdown</h2>
            <span class="sub">Updates live with sliders</span>
          </div>
          <div id="donut-wrap"></div>
        </section>
        <section class="card">
          <div class="card-head">
            <h2>12-Month Emergency Reserve Simulator</h2>
            <span class="pill ok" id="boost-pill">+${rec.fmtUsd(state.forecastBoost)}/mo</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;font-size:12px">
            <label for="boost-slider">Extra Monthly Boost:</label>
            <input id="boost-slider" type="range" min="0" max="800" step="25" value="${state.forecastBoost}" style="flex:1;accent-color:var(--teal)">
          </div>
          <div id="forecast-meta" style="font-size:11.5px;color:var(--muted);margin-bottom:4px"></div>
          <div id="forecast-wrap"></div>
        </section>
      </div>
    </div>
  `;

  refreshPanels(report);

  slot.querySelector('#tuner-list').addEventListener('input', (ev) => {
    const row = ev.target.closest('.tuner-row');
    if (!row) return;
    const env = monthState.envelopes.find((e) => e.id === row.dataset.envId);
    if (!env) return;
    const val = Math.max(0, Number(ev.target.value) || 0);
    env.budget = val;
    row.querySelector('input[type=range]').value = String(Math.min(2600, val));
    row.querySelector('.tuner-cap').value = String(val);
    const rNow = rec.reconcileMonth(state, monthState);
    const spent = rNow.spentByEnv[env.id] || 0;
    const rem = val - spent;
    const remEl = row.querySelector('[data-rem]');
    remEl.textContent = rem >= 0 ? `+${rec.fmtUsd(rem)} left` : rec.fmtUsd(rem);
    remEl.style.color = rem < 0 ? 'var(--copper)' : 'var(--teal)';
    refreshPanels(rNow);
  });

  slot.querySelector('#tuner-list').addEventListener('change', () => persistAndRender());

  slot.querySelector('#boost-slider').addEventListener('input', (ev) => {
    state.forecastBoost = Number(ev.target.value) || 0;
    slot.querySelector('#boost-pill').textContent = `+${rec.fmtUsd(state.forecastBoost)}/mo`;
    refreshPanels(rec.reconcileMonth(state, monthState));
  });

  slot.querySelector('#boost-slider').addEventListener('change', () => persistAndRender());

  slot.querySelector('#apply-503020').addEventListener('click', () => {
    const inc = report.takeHome;
    const targets = { Needs: inc * 0.55, Wants: inc * 0.15, Debt: inc * 0.15 };
    for (const grp of ['Needs', 'Wants', 'Debt']) {
      const items = monthState.envelopes.filter((e) => e.group === grp);
      const sum = items.reduce((s, e) => s + e.budget, 0) || 1;
      items.forEach((e) => {
        e.budget = Math.max(50, Math.round(((e.budget / sum) * targets[grp]) / 10) * 10);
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
      color: group === 'Needs' ? '#227A6B' : group === 'Wants' ? '#D37B48' : '#6A5A7B',
    });
    persistAndRender();
  });
}
