import type { Request, Response } from "express";
import { z } from "zod";
import { env } from "../config/env";
import { badRequest, forbidden, notFound, paged, pageParams, parse } from "../lib/http";
import { OrderStatus, Prisma, prisma } from "../lib/prisma";
import { currentUser, isAdmin } from "../middlewares/auth";
import { signOrderKey } from "../lib/tokens";
import { assertOrderAccess, orderActor } from "../services/order-access";
import { cancelOrder, createOrder as createOrderService, deliveryFeeFor, orderInclude, updateOrderStatus } from "../services/order.service";
import { priceCart } from "../services/pricing";
import { paymentIssues } from "../services/payment.service";
import { phoneSchema } from "./auth.controller";

const statusSchema = z.enum(Object.values(OrderStatus) as [OrderStatus, ...OrderStatus[]]);

const cartItems = z
  .array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(100) }))
  .min(1, "Сагс хоосон байна")
  .max(50);

/** What the cart costs right now, bundle discounts included. The cart and checkout show this, so it matches the order. */
export const quote = async (req: Request, res: Response) => {
  const { items } = parse(z.object({ items: cartItems }), req.body);
  const { lines, subtotal, fullPrice } = await priceCart(items);
  res.json({
    lines: lines.map(({ productId, quantity, price, discountPercent }) => ({ productId, quantity, price, discountPercent })),
    subtotal,
    discount: fullPrice - subtotal,
    deliveryFee: deliveryFeeFor("DELIVERY", subtotal),
    freeDeliveryThreshold: env.FREE_DELIVERY_THRESHOLD,
  });
};

export const createOrder = async (req: Request, res: Response) => {
  const body = parse(
    z.object({
      items: cartItems,
      deliveryType: z.enum(["DELIVERY", "PICKUP"]),
      address: z
        .object({
          city: z.string().trim().max(50).optional(),
          district: z.string().trim().min(1).max(50),
          khoroo: z.string().trim().min(1).max(20),
          building: z.string().trim().min(1).max(50),
          entrance: z.string().trim().max(10).optional(),
          floor: z.string().trim().max(10).optional(),
          apartment: z.string().trim().min(1).max(20),
          doorCode: z.string().trim().max(20).optional(),
          recipientName: z.string().trim().max(80).optional(),
          note: z.string().trim().max(300).optional(),
        })
        .optional(),
      phoneNumber: phoneSchema,
      contactName: z.string().trim().max(100).optional(),
      contactEmail: z.email("Имэйл буруу байна").trim().toLowerCase().optional(),
    }),
    req.body,
  );
  const order = await createOrderService(req.user?.id ?? null, body);
  // A guest has no account to find the order in: the key is their only way back to it.
  res.status(201).json(order.userId ? order : { ...order, orderKey: signOrderKey(order.id) });
};

export const listOrders = async (req: Request, res: Response) => {
  const { page, limit, skip } = pageParams(req.query);
  const where: Prisma.OrderWhereInput = {};
  const status = statusSchema.safeParse(req.query.status);
  if (status.success) where.status = status.data;
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const term = req.query.search.trim();
    where.OR = [
      { orderNumber: { contains: term, mode: "insensitive" } },
      { phoneNumber: { contains: term } },
      { user: { email: { contains: term, mode: "insensitive" } } },
      { contactName: { contains: term, mode: "insensitive" } },
      { contactEmail: { contains: term, mode: "insensitive" } },
    ];
  }
  const [items, total] = await Promise.all([
    prisma.order.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: { ...orderInclude, user: { select: { id: true, email: true, name: true } } },
    }),
    prisma.order.count({ where }),
  ]);
  res.json(paged(items, total, page, limit));
};

export const listMyOrders = async (req: Request, res: Response) => {
  const { page, limit, skip } = pageParams(req.query, 10);
  const where = { userId: currentUser(req).id };
  const [items, total] = await Promise.all([
    prisma.order.findMany({ where, skip, take: limit, orderBy: { createdAt: "desc" }, include: orderInclude }),
    prisma.order.count({ where }),
  ]);
  res.json(paged(items, total, page, limit));
};

export const getOrder = async (req: Request, res: Response) => {
  const orderId = z.uuid().parse(req.params.orderId);
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      ...orderInclude,
      payments: { ...orderInclude.payments, select: { ...orderInclude.payments.select, payload: true } },
      user: { select: { id: true, email: true, name: true, phoneNumber: true } },
    },
  });
  if (!order) throw notFound("Захиалга олдсонгүй");
  const admin = isAdmin(req);
  assertOrderAccess(order, orderActor(req));
  // The payload never leaves the API; admins get why a payment failed or still needs a refund.
  const payments = order.payments.map(({ payload, ...p }) => (admin ? { ...p, ...paymentIssues(payload) } : p));
  res.json({ ...order, payments });
};

/** Admins move an order through fulfilment or cancel it; customers may only cancel their unpaid order. */
export const patchOrder = async (req: Request, res: Response) => {
  const orderId = z.uuid().parse(req.params.orderId);
  const { status } = parse(z.object({ status: statusSchema }), req.body);
  if (!isAdmin(req) && status !== "CANCELED") throw forbidden();
  const result = isAdmin(req)
    ? await updateOrderStatus(orderId, status, currentUser(req).id)
    : await cancelOrder(orderId, orderActor(req));
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: orderInclude });
  res.json({ order, refunds: result.refunds });
};

export const bulkStatus = async (req: Request, res: Response) => {
  const { orderIds, status } = parse(
    z.object({ orderIds: z.array(z.uuid()).min(1).max(200), status: statusSchema }),
    req.body,
  );
  if (status === "PAID" || status === "PENDING_PAYMENT") throw badRequest("Энэ төлөвийг гараар тогтоох боломжгүй");
  const results = [];
  for (const orderId of orderIds) {
    try {
      const r = await updateOrderStatus(orderId, status, currentUser(req).id);
      results.push({ orderId, ok: true, refunds: r.refunds });
    } catch (error) {
      results.push({ orderId, ok: false, message: error instanceof Error ? error.message : "Алдаа" });
    }
  }
  res.json({ results, updated: results.filter((r) => r.ok).length });
};
