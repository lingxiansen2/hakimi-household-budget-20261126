// Offline CSV and JSON ledger exporter using Blob downloads.

function triggerDownload(filename, mime, content) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(val) {
  const s = String(val ?? '');
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function exportTransactionsCsv(monthKey, rows, envLookup) {
  const header = ['Date', 'Merchant', 'Type', 'Envelope', 'Method', 'AmountUSD'];
  const lines = [header.join(',')];
  for (const r of rows) {
    const envName = r.type === 'income' ? 'Income' : (envLookup[r.category] || r.category);
    const signed = r.type === 'income' ? r.amount : -r.amount;
    lines.push([r.date, r.merchant, r.type, envName, r.method, signed.toFixed(2)].map(csvCell).join(','));
  }
  triggerDownload(`hearthledger-${monthKey}.csv`, 'text/csv;charset=utf-8', lines.join('\n'));
}

export function exportStateJson(monthKey, monthState) {
  triggerDownload(
    `hearthledger-${monthKey}.json`,
    'application/json;charset=utf-8',
    JSON.stringify(monthState, null, 2),
  );
}
