// Categories are display groups; the API independently validates package eligibility.
export function addonGroups(items, mainItemIds = []) {
  const groups = new Map();
  for (const item of items) {
    if (item.kind !== 'ADDON' || !item.active) continue;
    const category =
      item.category ||
      (item.priceSatang > 0
        ? { id: 'other', name: 'อื่นๆ', billingMode: 'PAID', active: true, sortOrder: 10001 }
        : null);
    if (
      !category?.active ||
      (category.parentMainItemId && !mainItemIds.includes(category.parentMainItemId))
    )
      continue;
    if (!groups.has(category.id)) groups.set(category.id, { ...category, items: [] });
    groups.get(category.id).items.push(item);
  }
  return [...groups.values()].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'th'),
  );
}
