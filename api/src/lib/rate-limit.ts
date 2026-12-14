import type { NextFunction, Request, Response } from "express";

// Fixed-window request limits per client IP, kept in memory. On Vercel each running instance keeps its
// own counts, so this slows down brute force and floods rather than stopping a distributed attack;
// the Vercel Firewall can add limits across all instances.
type Window = { count: number; resetAt: number };
const windows = new Map<string, Window>();
let lastCleanup = Date.now();

const cleanup = (now: number) => {
  if (now - lastCleanup < 60_000) return;
  lastCleanup = now;
  for (const [key, w] of windows) if (w.resetAt <= now) windows.delete(key);
};

/** At most `limit` requests per `windowMs` from one IP for this `name`; then 429 with a Mongolian message. */
export const rateLimit = (name: string, limit: number, windowMs: number) =>
  (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    cleanup(now);
    const key = `${name}:${req.ip ?? "unknown"}`;
    let w = windows.get(key);
    if (!w || w.resetAt <= now) {
      w = { count: 0, resetAt: now + windowMs };
      windows.set(key, w);
    }
    w.count++;
    if (w.count > limit) {
      res.setHeader("Retry-After", String(Math.ceil((w.resetAt - now) / 1000)));
      res.status(429).json({ message: "Хэт олон хүсэлт илгээлээ. Түр хүлээгээд дахин оролдоно уу." });
      return;
    }
    next();
  };
