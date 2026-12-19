/** The product's name with its color/capacity added when the name does not already say it. */
export const fullName = (p: { name: string; color?: string | null; storage?: string | null }) => {
  const name = p.name.toLowerCase();
  const missing = [p.storage, p.color].filter((o): o is string => !!o && !name.includes(o.toLowerCase()));
  return missing.length ? `${p.name}, ${missing.join(", ")}` : p.name;
};

type Row = { id: string; variantGroup: string | null; finalPrice: number; stock: number };

/**
 * One row per variant group, in the given order: the cheapest variant in stock, or the cheapest one
 * when the whole group is sold out. Products without a group are kept as they are.
 */
export const collapseVariants = <T extends Row>(rows: T[]): T[] => {
  const best = new Map<string, T>();
  for (const row of rows) {
    if (!row.variantGroup) continue;
    const cur = best.get(row.variantGroup);
    const better =
      !cur || (row.stock > 0 !== cur.stock > 0 ? row.stock > 0 : row.finalPrice < cur.finalPrice);
    if (better) best.set(row.variantGroup, row);
  }
  return rows.filter((r) => !r.variantGroup || best.get(r.variantGroup) === r);
};
