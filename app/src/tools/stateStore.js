// Offline persistence layer using localStorage with safe fallback.
const STORAGE_KEY = 'hearthledger_budget_v1';

export function loadBudgetState(createFallback) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.months && parsed.activeMonth && parsed.months[parsed.activeMonth]) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors in restricted contexts.
  }
  const initial = createFallback();
  saveBudgetState(initial);
  return initial;
}

export function saveBudgetState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors.
  }
}

export function resetBudgetState(createFallback) {
  const fresh = createFallback();
  saveBudgetState(fresh);
  return fresh;
}
