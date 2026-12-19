import type { Request } from "express";
import { forbidden, unauthorized } from "../lib/http";
import { verifyOrderKey } from "../lib/tokens";
import { isAdmin } from "../middlewares/auth";

/** Who is asking for an order: an account, an admin, or a guest holding the order's signed key. */
export type OrderActor = { id?: string; isAdmin: boolean; orderKey?: string };

/** Guests send the key they got when ordering (or from the emailed link) in the X-Order-Key header. */
export const orderActor = (req: Request): OrderActor => ({
  id: req.user?.id,
  isAdmin: isAdmin(req),
  orderKey: req.get("x-order-key") || undefined,
});

/** Throws unless the actor may see and act on the order. A key only opens the guest order it was signed for. */
export const assertOrderAccess = (order: { id: string; userId: string | null }, actor: OrderActor) => {
  if (actor.isAdmin) return;
  if (order.userId) {
    if (order.userId === actor.id) return;
  } else if (actor.orderKey && verifyOrderKey(actor.orderKey, order.id)) return;
  throw actor.id ? forbidden() : unauthorized();
};
