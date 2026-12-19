// Wishlist, dashboard, cron and upload-signature handlers.
import { createHash, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";
import { z } from "zod";
import { env } from "../config/env";
import { HttpError, unauthorized } from "../lib/http";
import { ubDayStart, ubMonthStart } from "../lib/format";
import { OrderStatus, prisma } from "../lib/prisma";
import { currentUser } from "../middlewares/auth";
import { cancelExpiredOrders } from "../services/order.service";
import { checkOrderPayments } from "../services/payment.service";

// ── Wishlist ───────────────────────────────────────────────
export const getWishlist = async (req: Request, res: Response) => {
  const items = await prisma.wishlistItem.findMany({
    where: { userId: currentUser(req).id },
    orderBy: { createdAt: "desc" },
    include: { product: { include: { brand: { select: { name: true, slug: true } } } } },
  });
  res.json(items.map((i) => i.product).filter((p) => p.isActive));
};

export const addToWishlist = async (req: Request, res: Response) => {
  const productId = z.uuid().parse(req.params.productId);
  const userId = currentUser(req).id;
  await prisma.wishlistItem.upsert({
    where: { userId_productId: { userId, productId } },
    create: { userId, productId },
    update: {},
  });
  res.status(201).json({ productId });
};

export const removeFromWishlist = async (req: Request, res: Response) => {
  const productId = z.uuid().parse(req.params.productId);
  await prisma.wishlistItem.deleteMany({ where: { userId: currentUser(req).id, productId } });
  res.status(204).end();
};

// ── Dashboard ──────────────────────────────────────────────
const SOLD: OrderStatus[] = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"];

export const dashboardSummary = async (_req: Request, res: Response) => {
  const today = ubDayStart();
  const month = ubMonthStart();
  const since30 = new Date(today.getTime() - 29 * 86400_000);

  const sales = (from: Date) =>
    prisma.order.aggregate({
      where: { status: { in: SOLD }, paidAt: { gte: from } },
      _sum: { totalPrice: true },
      _count: true,
    });

  const [todaySales, monthSales, byStatus, top, lowStock, daily, newLoanRequests] = await Promise.all([
    sales(today),
    sales(month),
    prisma.order.groupBy({ by: ["status"], _count: true }),
    prisma.orderItem.groupBy({
      by: ["productId", "name"],
      where: { order: { status: { in: SOLD } }, productId: { not: null } },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    prisma.product.findMany({
      where: { isActive: true, stock: { lte: env.LOW_STOCK_THRESHOLD } },
      select: { id: true, name: true, slug: true, stock: true },
      orderBy: { stock: "asc" },
      take: 10,
    }),
    prisma.$queryRaw<{ day: string; sales: number; orders: number }[]>`
      SELECT to_char(("paidAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Ulaanbaatar', 'YYYY-MM-DD') AS day,
             COALESCE(SUM("totalPrice"), 0)::int AS sales,
             COUNT(*)::int AS orders
      FROM "Order"
      WHERE "status" IN ('PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED') AND "paidAt" >= ${since30}
      GROUP BY 1 ORDER BY 1`,
    prisma.loanRequest.count({ where: { status: "NEW" } }),
  ]);

  res.json({
    today: { sales: todaySales._sum.totalPrice ?? 0, orders: todaySales._count },
    month: { sales: monthSales._sum.totalPrice ?? 0, orders: monthSales._count },
    ordersByStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count])),
    topProducts: top.map((t) => ({ productId: t.productId, name: t.name, quantity: t._sum.quantity ?? 0 })),
    lowStock,
    lowStockThreshold: env.LOW_STOCK_THRESHOLD,
    daily,
    newLoanRequests,
  });
};

// ── Internal (Vercel Cron) ─────────────────────────────────
export const cronCancelExpired = async (req: Request, res: Response) => {
  if (!env.CRON_SECRET) throw new HttpError(503, "CRON_SECRET is not configured");
  const given = Buffer.from(req.headers.authorization ?? "");
  const expected = Buffer.from(`Bearer ${env.CRON_SECRET}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw unauthorized();
  res.json(await cancelExpiredOrders(checkOrderPayments));
};

// ── Cloudinary signed upload ───────────────────────────────
export const uploadSignature = async (_req: Request, res: Response) => {
  const { CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: secret, CLOUDINARY_CLOUD_NAME: cloudName } = env;
  if (!apiKey || !secret || !cloudName) throw new HttpError(503, "Зураг хуулах тохиргоо (Cloudinary) хийгдээгүй байна. Зургийн хаягаар нэмнэ үү.");
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = env.CLOUDINARY_FOLDER;
  // Cloudinary signature: SHA-1 of the alphabetically sorted params + API secret.
  const signature = createHash("sha1").update(`folder=${folder}&timestamp=${timestamp}${secret}`).digest("hex");
  res.json({ cloudName, apiKey, timestamp, folder, signature });
};
