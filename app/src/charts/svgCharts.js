// Crisp vector SVG charts with white-haloed direct labels and zero overlapping text.
import { fmtUsd } from '../model/reconcile.js';

function haloText(x, y, label, opts = {}) {
  const anchor = opts.anchor || 'start';
  const fill = opts.fill || '#16242E';
  const size = opts.size || 11;
  const weight = opts.weight || 700;
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="4" stroke-linejoin="round">${label}</text>`
    + `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${fill}">${label}</text>`;
}

export function renderCashflowChart(monthState, r, compact = false) {
  const W = compact ? 360 : 700;
  const H = compact ? 216 : 224;
  const padL = compact ? 40 : 52;
  const padR = compact ? 14 : 20;
  const plotW = W - padL - padR;

  const segs = [
    { label: 'Needs', val: r.needsBudget, pct: r.shares.needs, color: '#155E52' },
    { label: 'Wants', val: r.wantsBudget, pct: r.shares.wants, color: '#B85A2B' },
    { label: 'Debt & Sink', short: 'Debt', val: r.debtSinkBudget, pct: r.shares.debt, color: '#275882' },
    { label: 'Savings', short: 'Save', val: r.cashSavings, pct: r.shares.savings, color: '#6E9578' },
  ];
  const totalFlow = Math.max(1, segs.reduce((s, x) => s + x.val, 0));

  let flowSvg = '';
  let curX = padL;
  const barY = 20;
  const barH = 18;
  segs.forEach((s) => {
    const sw = (s.val / totalFlow) * plotW;
    if (sw > 1) {
      flowSvg += `<rect x="${curX.toFixed(1)}" y="${barY}" width="${Math.max(2, sw - 2).toFixed(1)}" height="${barH}" rx="4" fill="${s.color}"/>`;
      const lbl = sw > 160 ? `${s.label} ${fmtUsd(s.val)} (${s.pct}%)` : `${s.short || s.label} ${s.pct}%`;
      if (sw > (compact ? 62 : 76)) {
        flowSvg += `<text x="${(curX + 6).toFixed(1)}" y="${barY + 12.5}" font-size="${compact ? 9.5 : 10.5}" font-weight="700" fill="#FFFFFF">${lbl}</text>`;
      }
      curX += sw;
    }
  });

  // 4-column legend cleanly below bar
  const legY = barY + barH + 14;
  const stepX = plotW / 4;
  segs.forEach((s, i) => {
    const lx = padL + i * stepX;
    const txt = compact ? `${s.short || s.label} ${s.pct}%` : `${s.label} ${fmtUsd(s.val)} (${s.pct}%)`;
    flowSvg += `<rect x="${lx.toFixed(1)}" y="${legY - 7.5}" width="7.5" height="7.5" rx="2" fill="${s.color}"/>`;
    flowSvg += `<text x="${(lx + 10).toFixed(1)}" y="${legY}" font-size="${compact ? 9.5 : 10.2}" fill="#566470" font-weight="600">${txt}</text>`;
  });

  // Bottom Cumulative Daily Spend vs Payday Pace curve
  const chartTop = compact ? 74 : 74;
  const chartBot = H - 22;
  const chartH = chartBot - chartTop;
  const days = monthState.daysInMonth || 30;
  const curDay = Math.min(days, monthState.currentDay || 22);

  const daily = new Array(days + 1).fill(0);
  for (const t of monthState.transactions) {
    if (t.type !== 'expense') continue;
    const d = Math.min(days, Math.max(1, Number(t.date.slice(8, 10)) || 1));
    daily[d] += t.amount;
  }
  const cum = [0];
  for (let d = 1; d <= days; d++) cum[d] = cum[d - 1] + daily[d];

  const avgDaily = curDay > 0 ? cum[curDay] / curDay : 0;
  const projEnd = Math.round(Math.max(cum[curDay], r.plannedOutflow - Math.max(0, r.safeToSpend * 0.15), cum[curDay] + avgDaily * Math.max(0, (days - curDay) * 0.45)));
  const maxY = Math.max(r.plannedOutflow, cum[curDay], projEnd, 1000) * 1.12;

  const xOf = (d) => padL + ((d - 1) / (days - 1)) * plotW;
  const yOf = (v) => chartBot - (v / maxY) * chartH;

  let gridSvg = '';
  for (let i = 0; i <= 3; i++) {
    const val = (maxY / 3) * i;
    const gy = yOf(val);
    gridSvg += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="#ECE6DA" stroke-width="1"/>`;
    gridSvg += `<text x="${padL - 5}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" font-size="${compact ? 9 : 10}" fill="#566470">${val >= 1000 ? `$${(val / 1000).toFixed(1)}k` : `$${Math.round(val)}`}</text>`;
  }

  // Payday markers (Day 1 & Day 15)
  const paydays = monthState.paydays || [1, 15];
  const paydaySvg = paydays.map((pd, idx) => {
    const px = xOf(pd).toFixed(1);
    return `<line x1="${px}" y1="${chartTop + 2}" x2="${px}" y2="${chartBot}" stroke="#A8B5BC" stroke-width="1" stroke-dasharray="2 3"/>`
      + `<text x="${Number(px) + 3}" y="${chartTop + 11}" font-size="${compact ? 8.5 : 9.5}" font-weight="700" fill="#275882">Payday #${idx + 1}</text>`;
  }).join('');

  // Target pace line (0 -> plannedOutflow)
  const paceLine = `<line x1="${padL}" y1="${yOf(0).toFixed(1)}" x2="${(W - padR).toFixed(1)}" y2="${yOf(r.plannedOutflow).toFixed(1)}" stroke="#275882" stroke-width="1.6" stroke-dasharray="5 4"/>`;

  // Actual cumulative curve up to curDay + projected dashed segment to Day 30
  const pts = [];
  for (let d = 1; d <= curDay; d++) pts.push(`${xOf(d).toFixed(1)},${yOf(cum[d]).toFixed(1)}`);
  const areaPts = `${xOf(1).toFixed(1)},${chartBot} ${pts.join(' ')} ${xOf(curDay).toFixed(1)},${chartBot}`;
  const isAhead = cum[curDay] > (r.plannedOutflow * curDay) / days;
  const lineColor = isAhead ? '#B85A2B' : '#155E52';
  const fillCol = isAhead ? 'rgba(184,90,43,0.10)' : 'rgba(21,94,82,0.10)';

  const curXPos = xOf(curDay);
  const curYPos = yOf(cum[curDay]);
  const projPath = curDay < days
    ? `<line x1="${curXPos.toFixed(1)}" y1="${curYPos.toFixed(1)}" x2="${xOf(days).toFixed(1)}" y2="${yOf(projEnd).toFixed(1)}" stroke="${lineColor}" stroke-width="1.8" stroke-dasharray="3 3" opacity="0.65"/>`
    : '';

  const dayMarks = compact ? [1, 10, 20, days] : [1, 5, 10, 15, 20, 25, days];
  const xAxis = dayMarks.map((d, idx) => {
    const anchor = idx === 0 ? 'start' : idx === dayMarks.length - 1 ? 'end' : 'middle';
    return `<text x="${xOf(d).toFixed(1)}" y="${H - 6}" text-anchor="${anchor}" font-size="${compact ? 9 : 10}" fill="#566470">Day ${d}</text>`;
  }).join('');
  const curLblY = compact ? Math.min(chartBot - 8, curYPos + 15) : Math.max(chartTop + 13, curYPos - 8);
  const curLblX = compact ? curXPos - 4 : curXPos - 6;

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Income allocation and daily spend pace">
    <text x="${padL}" y="12" font-size="${compact ? 10.5 : 11.5}" font-weight="700" fill="#16242E">Income Allocation (${fmtUsd(r.takeHome)} Take-Home = 100.0%)</text>
    ${flowSvg}
    <text x="${padL}" y="${chartTop - 8}" font-size="${compact ? 10.5 : 11.5}" font-weight="700" fill="#16242E">Cumulative Daily Spend vs. Payday Pace</text>
    ${gridSvg}
    ${paydaySvg}
    ${paceLine}
    <polygon points="${areaPts}" fill="${fillCol}"/>
    <polyline fill="none" stroke="${lineColor}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="${pts.join(' ')}"/>
    ${projPath}
    <circle cx="${curXPos.toFixed(1)}" cy="${curYPos.toFixed(1)}" r="4" fill="${lineColor}" stroke="#FFFFFF" stroke-width="2"/>
    ${haloText((W - padR - 2).toFixed(1), Math.max(chartTop + 12, yOf(r.plannedOutflow) - 6).toFixed(1), `Plan ${fmtUsd(r.plannedOutflow)}`, { anchor: 'end', fill: '#275882', size: compact ? 9.5 : 10.5 })}
    ${haloText(curLblX.toFixed(1), curLblY.toFixed(1), `Day ${curDay}: ${fmtUsd(cum[curDay])}`, { anchor: curDay > days * 0.55 ? 'end' : 'start', fill: lineColor, size: compact ? 10 : 11 })}
    ${xAxis}
  </svg>`;
}

export function renderMixDonutChart(envelopes, totalOutflow) {
  const W = 440;
  const H = 172;
  const cx = 74;
  const cy = 86;
  const r = 56;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const slices = envelopes.map((e) => {
    const share = totalOutflow > 0 ? e.budget / totalOutflow : 0;
    const len = share * circ;
    const el = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${e.color}" stroke-width="19" stroke-dasharray="${len.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>`;
    offset += len;
    return { el, e, pct: Math.round(share * 100) };
  });

  const legend = slices.slice(0, 8).map((s, idx) => {
    const y = 20 + idx * 19.5;
    const name = s.e.name.length > 22 ? `${s.e.name.slice(0, 21)}…` : s.e.name;
    return `<rect x="166" y="${y - 8.5}" width="8.5" height="8.5" rx="2" fill="${s.e.color}"/>`
      + `<text x="180" y="${y}" font-size="11" fill="#16242E" font-weight="600">${name}</text>`
      + `<text x="434" y="${y}" text-anchor="end" font-size="11" fill="#566470" font-weight="700">${fmtUsd(s.e.budget)} · ${s.pct}%</text>`;
  }).join('');

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Category share breakdown">
    ${slices.map((s) => s.el).join('')}
    <text x="${cx}" y="${cy - 3}" text-anchor="middle" font-size="15" font-weight="700" fill="#16242E">${fmtUsd(totalOutflow)}</text>
    <text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="9.5" fill="#566470">Planned Outflow</text>
    ${legend}
  </svg>`;
}

export function renderForecastChart(startBalance, targetGoal, sim) {
  const W = 440;
  const H = 148;
  const padL = 48;
  const padR = 16;
  const top = 18;
  const bot = 124;
  const plotW = W - padL - padR;
  const plotH = bot - top;

  const maxY = Math.max(targetGoal * 1.12, sim.boostPts[12] * 1.05, startBalance + 2000);
  const minY = Math.max(0, startBalance * 0.88);
  const xOf = (m) => padL + (m / 12) * plotW;
  const yOf = (v) => bot - ((v - minY) / (maxY - minY)) * plotH;

  const baseLine = sim.basePts.map((v, m) => `${xOf(m).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
  const boostLine = sim.boostPts.map((v, m) => `${xOf(m).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
  const targetY = yOf(targetGoal).toFixed(1);

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="12-month emergency reserve projection">
    <line x1="${padL}" y1="${targetY}" x2="${W - padR}" y2="${targetY}" stroke="#A16207" stroke-width="1.5" stroke-dasharray="5 4"/>
    <polyline fill="none" stroke="#9AA5AE" stroke-width="2" stroke-dasharray="4 3" points="${baseLine}"/>
    <polyline fill="none" stroke="#155E52" stroke-width="2.5" points="${boostLine}"/>
    <circle cx="${xOf(12).toFixed(1)}" cy="${yOf(sim.boostPts[12]).toFixed(1)}" r="4" fill="#155E52"/>
    ${haloText(padL + 4, Number(targetY) - 5, `Target ${fmtUsd(targetGoal)}`, { fill: '#A16207', size: 10 })}
    ${haloText(xOf(12) - 4, Math.max(top + 10, yOf(sim.boostPts[12]) - 8), `12m: ${fmtUsd(sim.boostPts[12])}`, { anchor: 'end', fill: '#155E52', size: 10.5 })}
    <text x="${padL - 5}" y="${yOf(startBalance).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#566470">${fmtUsd(startBalance)}</text>
    <text x="${padL}" y="${H - 5}" font-size="9.5" fill="#566470">Now</text>
    <text x="${xOf(6).toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="9.5" fill="#566470">+6 mo</text>
    <text x="${xOf(12).toFixed(1)}" y="${H - 5}" text-anchor="end" font-size="9.5" fill="#566470">+12 mo</text>
  </svg>`;
}

export function renderPayoffChart(baseSeries, accelSeries) {
  const W = 540;
  const H = 144;
  const padL = 48;
  const padR = 16;
  const top = 18;
  const bot = 118;
  const plotW = W - padL - padR;
  const plotH = bot - top;
  const maxM = Math.max(baseSeries.length - 1, 1);
  const maxBal = Math.max(baseSeries[0] || 1000, 1000);

  const xOf = (m) => padL + (m / maxM) * plotW;
  const yOf = (v) => bot - (Math.max(0, v) / maxBal) * plotH;

  const basePts = baseSeries.map((v, m) => `${xOf(m).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
  const accelPts = accelSeries.map((v, m) => `${xOf(m).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
  const accelZeroM = accelSeries.length - 1;
  const midBaseM = Math.max(1, Math.floor(maxM * 0.62));

  // Place payoff label cleanly in top-right legend + simple non-overlapping dot marker
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Debt payoff timeline comparison">
    <line x1="${padL}" y1="${bot}" x2="${W - padR}" y2="${bot}" stroke="#E2DBD0" stroke-width="1"/>
    <polyline fill="none" stroke="#9AA5AE" stroke-width="2" stroke-dasharray="5 4" points="${basePts}"/>
    <polyline fill="none" stroke="#155E52" stroke-width="2.6" points="${accelPts}"/>
    <circle cx="${xOf(accelZeroM).toFixed(1)}" cy="${bot}" r="4.5" fill="#155E52" stroke="#FFFFFF" stroke-width="1.5"/>
    <line x1="${W - 185}" y1="12" x2="${W - 165}" y2="12" stroke="#155E52" stroke-width="2.5"/>
    <text x="${W - 161}" y="15.5" font-size="10" font-weight="700" fill="#155E52">Accelerated (${accelZeroM} mo)</text>
    <line x1="${W - 185}" y1="26" x2="${W - 165}" y2="26" stroke="#9AA5AE" stroke-width="2" stroke-dasharray="4 3"/>
    <text x="${W - 161}" y="29.5" font-size="10" font-weight="600" fill="#566470">Minimums only (${maxM} mo)</text>
    ${haloText(xOf(midBaseM), yOf(baseSeries[midBaseM]) - 7, `Baseline ${maxM} mo`, { anchor: 'middle', fill: '#566470', size: 9.5 })}
    <text x="${padL - 5}" y="${top + 6}" text-anchor="end" font-size="9.5" fill="#566470">${fmtUsd(maxBal)}</text>
    <text x="${padL - 5}" y="${bot}" text-anchor="end" font-size="9.5" fill="#566470">$0</text>
    <text x="${padL}" y="${H - 5}" font-size="9.5" fill="#566470">Month 0</text>
    <text x="${xOf(accelZeroM).toFixed(1)}" y="${H - 5}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#155E52">Mo ${accelZeroM}</text>
    <text x="${W - padR}" y="${H - 5}" text-anchor="end" font-size="9.5" fill="#566470">Month ${maxM}</text>
  </svg>`;
}
