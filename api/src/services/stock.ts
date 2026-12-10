import { conflict } from "../lib/http";
import type { Prisma } from "../lib/prisma";

type Tx = Prisma.TransactionClient;
type Line = { productId: string | null; quantity: number; name: string };

export class InsufficientStockError extends Error {
  constructor(public productName: string) {
    super(`Insufficient stock for ${productName}`);
  }
}

/**
 * Decrements stock with a conditional update (stock >= quantity), so two
 * concurrent orders can never oversell. Throws InsufficientStockError; the
 * caller's transaction then rolls back every decrement made so far.
 */
export const reserveStock = async (tx: Tx, lines: Line[]) => {
  for (const line of lines) {
    if (!line.productId) throw new InsufficientStockError(line.name);
    const { count } = await tx.product.updateMany({
      where: { id: line.productId, isActive: true, stock: { gte: line.quantity } },
      data: { stock: { decrement: line.quantity } },
    });
    if (count === 0) throw new InsufficientStockError(line.name);
  }
};

export const releaseStock = async (tx: Tx, lines: Line[]) => {
  for (const line of lines) {
    if (!line.productId) continue; // product was deleted
    await tx.product.updateMany({
      where: { id: line.productId },
      data: { stock: { increment: line.quantity } },
    });
  }
};

export const toConflict = (error: InsufficientStockError) =>
  conflict(`"${error.productName}" барааны үлдэгдэл хүрэлцэхгүй байна`, { product: error.productName });
