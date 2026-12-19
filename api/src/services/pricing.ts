import { prisma } from "../lib/prisma";
import { fullName } from "../lib/variants";

export type CartInput = { productId: string; quantity: number }[];
export type PricedLine = {
  productId: string;
  quantity: number;
  name: string;
  image: string | null;
  /** Unit price after the bundle discount. */
  price: number;
  discountPercent: number;
};

type Bundle = { productId: string; accessoryId: string; discountPercent: number };

/**
 * Splits each product's quantity by the "buy together" discount it earns. Every unit of a main product
 * discounts one unit of each of its accessories; the best discount is used first, the rest is full price.
 */
export const splitByBundle = (quantities: Map<string, number>, bundles: Bundle[]) => {
  const out: { productId: string; quantity: number; discountPercent: number }[] = [];
  for (const [productId, quantity] of quantities) {
    let left = quantity;
    const offers = bundles
      .filter((b) => b.accessoryId === productId && b.discountPercent > 0)
      .sort((a, b) => b.discountPercent - a.discountPercent);
    const byPercent = new Map<number, number>();
    for (const offer of offers) {
      const n = Math.min(left, quantities.get(offer.productId) ?? 0);
      if (n <= 0) continue;
      byPercent.set(offer.discountPercent, (byPercent.get(offer.discountPercent) ?? 0) + n);
      left -= n;
    }
    for (const [discountPercent, n] of byPercent) out.push({ productId, quantity: n, discountPercent });
    if (left > 0) out.push({ productId, quantity: left, discountPercent: 0 });
  }
  return out;
};

export const discounted = (price: number, percent: number) => Math.round((price * (100 - percent)) / 100);

/** Prices a cart from the database. Unknown and inactive products are left out; callers decide if that is an error. */
export const priceCart = async (items: CartInput) => {
  const quantities = new Map<string, number>();
  for (const i of items) quantities.set(i.productId, (quantities.get(i.productId) ?? 0) + i.quantity);

  const products = await prisma.product.findMany({
    where: { id: { in: [...quantities.keys()] }, isActive: true },
    select: { id: true, name: true, color: true, storage: true, finalPrice: true, stock: true, images: true },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  for (const id of quantities.keys()) if (!byId.has(id)) quantities.delete(id);

  const ids = [...quantities.keys()];
  const bundles = await prisma.bundleItem.findMany({ where: { productId: { in: ids }, accessoryId: { in: ids } } });

  const lines: PricedLine[] = splitByBundle(quantities, bundles).map((l) => {
    const p = byId.get(l.productId)!;
    return { ...l, name: fullName(p), image: p.images[0] ?? null, price: discounted(p.finalPrice, l.discountPercent) };
  });
  return {
    lines,
    quantities,
    products: byId,
    subtotal: lines.reduce((sum, l) => sum + l.price * l.quantity, 0),
    fullPrice: lines.reduce((sum, l) => sum + byId.get(l.productId)!.finalPrice * l.quantity, 0),
  };
};
