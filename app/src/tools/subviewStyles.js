// Lazy-injected CSS for secondary views (envelopes, transactions, goals & calendar).
let injected = false;

export function ensureSubviewStyles() {
  if (injected) return;
  injected = true;
  const style = document.createElement('style');
  style.textContent = `
    .grid-env { display: grid; grid-template-columns: 1.24fr 1fr; gap: 9px; align-items: start; }
    .tuner-row { display: grid; grid-template-columns: 162px 1fr 72px 84px; align-items: center; gap: 8px; padding: 4.5px 0; border-bottom: 1px solid var(--sand); font-size: 12px; }
    .tuner-row:last-child { border-bottom: 0; }
    .tuner-row input[type=range] { width: 100%; accent-color: var(--teal); cursor: pointer; }
    .tuner-cap { width: 70px; text-align: right; background: var(--bg); border: 1px solid var(--line); border-radius: 6px; padding: 2.5px 6px; font-size: 12px; font-variant-numeric: tabular-nums; }
    .mix-bar { display: flex; height: 9px; border-radius: 99px; overflow: hidden; background: var(--sand); margin: 5px 0 4px; }
    .mix-legend { display: flex; gap: 12px; font-size: 11.5px; color: var(--muted); flex-wrap: wrap; }
    .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 4px; }
    .toolbar { display: flex; gap: 7px; flex-wrap: wrap; align-items: center; margin-bottom: 8px; }
    .toolbar input, .toolbar select { background: var(--bg); border: 1px solid var(--line); border-radius: 6px; padding: 4px 8px; font-size: 12px; }
    .tbl-wrap { overflow-x: auto; }
    table.ledger { width: 100%; border-collapse: collapse; font-size: 12px; }
    table.ledger th { text-align: left; font-size: 10.5px; color: var(--muted); text-transform: uppercase; letter-spacing: .03em; padding: 5px 7px; border-bottom: 1px solid var(--line); }
    table.ledger td { padding: 5px 7px; border-bottom: 1px solid var(--sand); }
    table.ledger th.num, table.ledger td.num { text-align: right; }
    .del-btn { background: none; border: 0; color: var(--muted); cursor: pointer; font-size: 14px; line-height: 1; padding: 1px 5px; border-radius: 4px; }
    .del-btn:hover { background: var(--copper-bg); color: var(--copper); }
    .goal-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; margin-bottom: 7px; }
    .goal-card { border: 1px solid var(--line); border-radius: 7px; padding: 6px 8px; background: #FFFEFC; }
    .cal-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 3px; }
    .cal-dow { text-align: center; font-size: 10px; font-weight: 700; color: var(--muted); padding-bottom: 1px; }
    .cal-day { min-height: 41px; border: 1px solid var(--sand); border-radius: 5px; padding: 2px 3px; font-size: 10px; background: #FFFEFC; cursor: pointer; display: flex; flex-direction: column; gap: 2px; }
    .cal-day.empty { background: transparent; border-color: transparent; cursor: default; }
    .cal-day.today { border-color: var(--teal); background: var(--teal-bg); }
    .cal-tag { padding: 1px 3px; border-radius: 3px; font-size: 9px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cal-tag.paid { background: var(--teal-bg); color: var(--teal); }
    .cal-tag.due { background: var(--copper-bg); color: var(--copper); }
    @media (max-width: 980px) { .grid-env, .goal-cards { grid-template-columns: 1fr; } }
    @media (max-width: 600px) {
      .tuner-row { grid-template-columns: 1fr 70px; gap: 5px; }
      .tuner-row input[type=range] { grid-column: 1 / -1; }
    }
  `;
  document.head.appendChild(style);
}
