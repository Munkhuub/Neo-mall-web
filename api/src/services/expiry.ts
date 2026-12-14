import type { NextFunction, Request, Response } from "express";
import { logError } from "../lib/logger";
import { cancelExpiredOrders } from "./order.service";
import { checkOrderPayments } from "./payment.service";

// Unpaid orders hold stock until they are canceled. The Vercel cron may run only daily (Hobby plan), so
// shop traffic also sweeps: at most once a minute per instance, up to 10 expired orders, each given the
// provider's final check first (QPay allows a check before an order expires).
const SWEEP_INTERVAL_MS = 60_000;
let lastSweep = 0;
let running: Promise<unknown> | null = null;

export const sweepExpiredOrders = async () => {
  if (running) return running;
  if (Date.now() - lastSweep < SWEEP_INTERVAL_MS) return;
  lastSweep = Date.now();
  running = cancelExpiredOrders(checkOrderPayments, 10)
    .catch((error) => logError("cron", "Expired-order sweep failed", error))
    .finally(() => {
      running = null;
    });
  return running;
};

/** Runs the sweep before routes that show or reserve stock. */
export const sweepBeforeStock = async (_req: Request, _res: Response, next: NextFunction) => {
  await sweepExpiredOrders();
  next();
};
