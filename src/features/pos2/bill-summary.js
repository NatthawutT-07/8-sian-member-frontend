// Combine repeated selections only when the saved item name and price are identical.
// The original bill snapshots are never modified.
export function receiptLines(items) {
  const lines = new Map();
  for (const item of items) {
    if (item.kind === 'ADDON' && item.priceSatang === 0) continue;
    const key = JSON.stringify([item.itemId, item.name, item.kind, item.priceSatang]);
    const previous = lines.get(key);
    if (previous) previous.quantity += item.quantity;
    else lines.set(key, { ...item });
  }
  return [...lines.values()];
}
