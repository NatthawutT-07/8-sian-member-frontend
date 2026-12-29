// Record the attempt before invoking the printer. An uncertain hardware result is
// reviewed manually; a replayed business operation must never print automatically twice.
const attempted = new Set();
export function claimAutomaticPrint(storage, key) {
  if (!key || attempted.has(key)) return false;
  try {
    const previous = JSON.parse(storage.getItem('pos2-auto-print-attempts') || '[]');
    const keys = Array.isArray(previous) ? previous : [];
    if (keys.includes(key)) {
      attempted.add(key);
      return false;
    }
    storage.setItem('pos2-auto-print-attempts', JSON.stringify([...keys, key].slice(-400)));
  } catch {
    // Printing must still start when browser storage is unavailable or corrupt.
    // The current page retains the claim; native print jobs also deduplicate by key.
  }
  attempted.add(key);
  return true;
}
export function automaticPrintFor(operation) {
  return operation &&
    (operation.path === '/bills' || /^\/bills\/[a-f0-9-]{36}\/pay$/.test(operation.path))
    ? operation.body.key
    : null;
}
