// Crisp vector SVG charts with white-haloed direct labels and zero overlapping text.
import { fmtUsd } from '../summary.js';

function haloText(x, y, label, opts = {}) {
  const anchor = opts.anchor || 'start';
  const fill = opts.fill || '#18242E';
  const size = opts.size || 11.5;
  const weight = opts.weight || 700;
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="4" stroke-linejoin="round">${label}</text>`
    + `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${fill}">${label}</text>`;
}

export function renderCashflowChart(monthState, metrics, compact = false) {
  const W = compact ? 360 : 700;
  const H = compact ? 226 : 238;
  const padL = compact ? 42 : 54;
  const padR = compact ? 16 : 24;
  const plotW = W - padL - padR;

  // Top flow bar: Income allocation into Needs, Wants, Debt/Sinking, Unallocated Savings
  const needs = monthState.envelopes.filter((e) => e.group === 'Needs').reduce((s, e) => s + e.budget, 0);
  const wants = monthState.envelopes.filter((e) => e.group === 'Wants').reduce((s, e) => s + e.budget, 0);
  const debt = monthState.envelopes.filter((e) => e.group === 'Debt').reduce((s, e) => s + e.budget, 0);
  const saved = Math.max(0, metrics.income - (needs + wants + debt));
  const totalFlow = Math.max(1, needs + wants + debt + saved);

  const segs = [
    { label: 'Needs', val: needs, color: '#16654E' },
    { label: 'Wants', val: wants, color: '#C25934' },
    { label: 'Debt', val: debt, color: '#2B5B84' },
    { label: 'Saved', val: saved, color: '#709775' },
  ];

  let flowSvg = '';
  let curX = padL;
  const barY = compact ? 22 : 23;
  const barH = compact ? 18 : 19;
  segs.forEach((s) => {
    const sw = (s.val / totalFlow) * plotW;
    if (sw > 1) {
      flowSvg += `<rect x="${curX.toFixed(1)}" y="${barY}" width="${Math.max(2, sw - 2).toFixed(1)}" height="${barH}" rx="4" fill="${s.color}"/>`;
      const pct = Math.round((s.val / totalFlow) * 100);
      const lbl = sw > 155 ? `${s.label} ${fmtUsd(s.val)} (${pct}%)` : `${s.label} ${pct}%`;
      if (sw > (compact ? 68 : 74)) {
        flowSvg += `<text x="${(curX + 6).toFixed(1)}" y="${barY + 13.5}" font-size="${compact ? 10 : 10.5}" font-weight="700" fill="#FFFFFF">${lbl}</text>`;
      }
      curX += sw;
    }
  });

  // Legend below bar so smaller segments never collide
  const legY = barY + barH + 14;
  const stepX = plotW / 4;
  segs.forEach((s, i) => {
    const lx = padL + i * stepX;
    const pct = Math.round((s.val / totalFlow) * 100);
    const txt = compact ? `${s.label} ${pct}%` : `${s.label} ${fmtUsd(s.val)}`;
    flowSvg += `<rect x="${lx.toFixed(1)}" y="${legY - 8}" width="8" height="8" rx="2" fill="${s.color}"/>`;
    flowSvg += `<text x="${(lx + 11).toFixed(1)}" y="${legY}" font-size="${compact ? 10 : 11}" fill="#586570" font-weight="600">${txt}</text>`;
  });

  // Bottom cumulative daily spend vs safe pace curve
  const chartTop = compact ? 80 : 78;
  const chartBot = H - 24;
  const chartH = chartBot - chartTop;
  const days = monthState.daysInMonth || 30;
  const curDay = Math.min(days, monthState.currentDay || 22);
  const maxY = Math.max(metrics.budgeted, metrics.spent, 1000) * 1.12;

  const daily = new Array(days + 1).fill(0);
  for (const t of monthState.transactions) {
    if (t.type !== 'expense') continue;
    const d = Math.min(days, Math.max(1, Number(t.date.slice(8, 10)) || 1));
    daily[d] += t.amount;
  }
  const cum = [0];
  for (let d = 1; d <= days; d++) cum[d] = cum[d - 1] + daily[d];

  const xOf = (d) => padL + ((d - 1) / (days - 1)) * plotW;
  const yOf = (v) => chartBot - (v / maxY) * chartH;

  let gridSvg = '';
  const ticks = 3;
  for (let i = 0; i <= ticks; i++) {
    const val = (maxY / ticks) * i;
    const gy = yOf(val);
    gridSvg += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="#EDE8DE" stroke-width="1"/>`;
    gridSvg += `<text x="${padL - 6}" y="${(gy + 3.5).toFixed(1)}" text-anchor="end" font-size="${compact ? 9.5 : 10.5}" fill="#586570">${val >= 1000 ? `$${(val / 1000).toFixed(1)}k` : `$${Math.round(val)}`}</text>`;
  }

  // Pace line (0 -> budgeted)
  const paceY0 = yOf(0).toFixed(1);
  const paceY1 = yOf(metrics.budgeted).toFixed(1);
  const paceLine = `<line x1="${padL}" y1="${paceY0}" x2="${(W - padR).toFixed(1)}" y2="${paceY1}" stroke="#2B5B84" stroke-width="1.8" stroke-dasharray="5 4"/>`;

  // Actual cumulative path up to curDay
  const pts = [];
  for (let d = 1; d <= curDay; d++) pts.push(`${xOf(d).toFixed(1)},${yOf(cum[d]).toFixed(1)}`);
  const areaPts = `${xOf(1).toFixed(1)},${chartBot} ${pts.join(' ')} ${xOf(curDay).toFixed(1)},${chartBot}`;
  const isAhead = cum[curDay] > (metrics.budgeted * curDay) / days;
  const lineColor = isAhead ? '#C25934' : '#16654E';
  const fillCol = isAhead ? 'rgba(194,89,52,0.12)' : 'rgba(22,101,78,0.12)';

  const curXPos = xOf(curDay);
  const curYPos = yOf(cum[curDay]);
  const budgetCapY = yOf(metrics.budgeted);

  // X-axis day markers
  const dayMarks = compact ? [1, 10, 20, days] : [1, 5, 10, 15, 20, 25, days];
  const xAxis = dayMarks.map((d) => `<text x="${xOf(d).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="${compact ? 9.5 : 10.5}" fill="#586570">Day ${d}</text>`).join('');

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly cashflow allocation and cumulative daily spend pace">
    <text x="${padL}" y="14" font-size="${compact ? 11 : 12}" font-weight="700" fill="#18242E">Income Allocation (${fmtUsd(metrics.income)})</text>
    ${flowSvg}
    <text x="${padL}" y="${chartTop - 10}" font-size="${compact ? 11 : 12}" font-weight="700" fill="#18242E">Cumulative Daily Spend vs. Safe Pace</text>
    ${gridSvg}
    ${paceLine}
    <polygon points="${areaPts}" fill="${fillCol}"/>
    <polyline fill="none" stroke="${lineColor}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${pts.join(' ')}"/>
    <circle cx="${curXPos.toFixed(1)}" cy="${curYPos.toFixed(1)}" r="4.5" fill="${lineColor}" stroke="#FFFFFF" stroke-width="2"/>
    ${haloText((W - padR - 4).toFixed(1), Math.max(chartTop + 11, budgetCapY - 6).toFixed(1), `Cap ${fmtUsd(metrics.budgeted)}`, { anchor: 'end', fill: '#2B5B84', size: compact ? 10 : 11 })}
    ${haloText((curXPos - 6).toFixed(1), Math.max(chartTop + 14, curYPos - 9).toFixed(1), `Day ${curDay}: ${fmtUsd(cum[curDay])}`, { anchor: curDay > days * 0.55 ? 'end' : 'start', fill: lineColor, size: compact ? 10.5 : 11.5 })}
    ${xAxis}
  </svg>`;
}

export function renderMixDonutChart(envelopes, totalBudget) {
  const W = 440;
  const H = 186;
  const cx = 78;
  const cy = 93;
  const r = 60;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const slices = envelopes.map((e) => {
    const share = totalBudget > 0 ? e.budget / totalBudget : 0;
    const len = share * circ;
    const el = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${e.color}" stroke-width="20" stroke-dasharray="${len.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>`;
    offset += len;
    return { el, e, pct: Math.round(share * 100) };
  });

  const legend = slices.slice(0, 8).map((s, idx) => {
    const y = 22 + idx * 21;
    const name = s.e.name.length > 23 ? `${s.e.name.slice(0, 22)}…` : s.e.name;
    return `<rect x="174" y="${y - 9}" width="9" height="9" rx="2" fill="${s.e.color}"/>`
      + `<text x="188" y="${y}" font-size="11.5" fill="#18242E" font-weight="600">${name}</text>`
      + `<text x="434" y="${y}" text-anchor="end" font-size="11.5" fill="#586570" font-weight="700">${fmtUsd(s.e.budget)} · ${s.pct}%</text>`;
  }).join('');

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Category share donut chart">
    ${slices.map((s) => s.el).join('')}
    <text x="${cx}" y="${cy - 3}" text-anchor="middle" font-size="16" font-weight="700" fill="#18242E">${fmtUsd(totalBudget)}</text>
    <text x="${cx}" y="${cy + 13}" text-anchor="middle" font-size="10" fill="#586570">Total Envelopes</text>
    ${legend}
  </svg>`;
}

export function renderForecastChart(startBalance, targetGoal, monthlyBase, boost) {
  const W = 440;
  const H = 154;
  const padL = 48;
  const padR = 16;
  const top = 20;
  const bot = 130;
  const plotW = W - padL - padR;
  const plotH = bot - top;

  const basePts = [];
  const boostPts = [];
  let hitMonth = null;
  for (let m = 0; m <= 12; m++) {
    const bVal = startBalance + monthlyBase * m;
    const sVal = startBalance + (monthlyBase + boost) * m;
    basePts.push(bVal);
    boostPts.push(sVal);
    if (hitMonth === null && sVal >= targetGoal) hitMonth = m;
  }

  const maxY = Math.max(targetGoal * 1.15, boostPts[12] * 1.05, startBalance + 2000);
  const minY = Math.max(0, startBalance * 0.85);
  const xOf = (m) => padL + (m / 12) * plotW;
  const yOf = (v) => bot - ((v - minY) / (maxY - minY)) * plotH;

  const baseLine = basePts.map((v, m) => `${xOf(m).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
  const boostLine = boostPts.map((v, m) => `${xOf(m).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
  const targetY = yOf(targetGoal).toFixed(1);

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="12-month emergency fund projection">
    <line x1="${padL}" y1="${targetY}" x2="${W - padR}" y2="${targetY}" stroke="#B45309" stroke-width="1.5" stroke-dasharray="5 4"/>
    <polyline fill="none" stroke="#9AA5AE" stroke-width="2" stroke-dasharray="4 3" points="${baseLine}"/>
    <polyline fill="none" stroke="#16654E" stroke-width="2.6" points="${boostLine}"/>
    <circle cx="${xOf(12).toFixed(1)}" cy="${yOf(boostPts[12]).toFixed(1)}" r="4" fill="#16654E"/>
    ${haloText(padL + 4, Number(targetY) - 5, `Goal ${fmtUsd(targetGoal)}`, { fill: '#B45309', size: 10.5 })}
    ${haloText(xOf(12) - 4, Math.max(top + 10, yOf(boostPts[12]) - 8), `12m: ${fmtUsd(boostPts[12])}`, { anchor: 'end', fill: '#16654E', size: 11 })}
    <text x="${padL - 6}" y="${yOf(startBalance).toFixed(1)}" text-anchor="end" font-size="10" fill="#586570">${fmtUsd(startBalance)}</text>
    <text x="${padL}" y="${H - 6}" font-size="10" fill="#586570">Now</text>
    <text x="${xOf(6).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#586570">+6 mo</text>
    <text x="${xOf(12).toFixed(1)}" y="${H - 6}" text-anchor="end" font-size="10" fill="#586570">+12 mo</text>
  </svg>`;
}

export function renderPayoffChart(baseSeries, accelSeries) {
  const W = 540;
  const H = 162;
  const padL = 48;
  const padR = 16;
  const top = 20;
  const bot = 134;
  const plotW = W - padL - padR;
  const plotH = bot - top;
  const maxM = Math.max(baseSeries.length - 1, 1);
  const maxBal = Math.max(baseSeries[0] || 1000, 1000);

  const xOf = (m) => padL + (m / maxM) * plotW;
  const yOf = (v) => bot - (Math.max(0, v) / maxBal) * plotH;

  const basePts = baseSeries.map((v, m) => `${xOf(m).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
  const accelPts = accelSeries.map((v, m) => `${xOf(m).toFixed(1)},${yOf(v).toFixed(1)}`).join(' ');
  const accelZeroM = accelSeries.length - 1;
  const midM = Math.max(1, Math.floor(maxM * 0.56));

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Debt payoff timeline comparison">
    <line x1="${padL}" y1="${bot}" x2="${W - padR}" y2="${bot}" stroke="#E5DFD3" stroke-width="1"/>
    <polyline fill="none" stroke="#9AA5AE" stroke-width="2" stroke-dasharray="5 4" points="${basePts}"/>
    <polyline fill="none" stroke="#16654E" stroke-width="2.8" points="${accelPts}"/>
    <circle cx="${xOf(accelZeroM).toFixed(1)}" cy="${bot}" r="4.5" fill="#16654E" stroke="#FFFFFF" stroke-width="1.5"/>
    ${haloText(xOf(accelZeroM) - 8, bot - 10, `Paid off in ${accelZeroM} mo`, { anchor: 'end', fill: '#16654E', size: 11 })}
    ${haloText(xOf(midM), yOf(baseSeries[midM]) - 10, `Min only: ${maxM} mo`, { anchor: 'middle', fill: '#586570', size: 10.5 })}
    <text x="${padL - 6}" y="${top + 6}" text-anchor="end" font-size="10" fill="#586570">${fmtUsd(maxBal)}</text>
    <text x="${padL - 6}" y="${bot}" text-anchor="end" font-size="10" fill="#586570">$0</text>
    <text x="${padL}" y="${H - 6}" font-size="10" fill="#586570">Month 0</text>
    <text x="${(W - padR)}" y="${H - 6}" text-anchor="end" font-size="10" fill="#586570">Month ${maxM}</text>
  </svg>`;
}
