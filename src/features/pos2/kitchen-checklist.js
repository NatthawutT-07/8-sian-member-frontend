const STORAGE_KEY = 'pos2-kitchen-checklist';
const LIMIT = 2000;

// Item contents are part of the key so a changed/replaced line is never checked by mistake.
export const kitchenCheckKey = (ticket, index) => JSON.stringify([ticket.id, index, ticket.items[index]]);

export function readKitchenChecks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
    return Object.fromEntries(Object.entries(saved).filter(([, time]) => Number.isFinite(time) && time > 0).slice(-LIMIT));
  } catch { return {}; }
}

export function saveKitchenChecks(checks) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(checks)); } catch { /* Keep working in memory. */ }
}

export function toggleKitchenCheck(checks, key) {
  const next = { ...checks };
  if (next[key]) delete next[key];
  else next[key] = Date.now();
  return Object.fromEntries(Object.entries(next).slice(-LIMIT));
}
