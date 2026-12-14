import { randomInt } from "node:crypto";
import { env } from "../config/env";
import { badRequest, conflict, forbidden, notFound } from "../lib/http";
import { logError, logInfo } from "../lib/logger";
import { DeliveryType, OrderStatus, Prisma, prisma } from "../lib/prisma";
import { InsufficientStockError, releaseStock, reserveStock, toConflict } from "./stock";
import { refundPayment } from "./payment.service";

export type CreateOrderInput = {
  items: { productId: string; quantity: number }[];
  deliveryType: DeliveryType;
  address?: {
    city?: string;
    district: string;
    khoroo: string;
    building: string;
    entrance?: string;
    floor?: string;
    apartment: string;
    doorCode?: string;
    recipientName?: string;
    note?: string;
  };
  phoneNumber: string;
};

export const orderInclude = {
  items: true,
  payments: {
    select: { id: true, method: true, status: true, amount: true, paidAt: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  },
} satisfies Prisma.OrderInclude;

export const deliveryFeeFor = (deliveryType: DeliveryType, subtotal: number) => {
  if (deliveryType === "PICKUP") return 0;
  if (env.FREE_DELIVERY_THRESHOLD > 0 && subtotal >= env.FREE_DELIVERY_THRESHOLD) return 0;
  return env.DELIVERY_FEE;
};

/** Order.deliveryAddress is free text: compose it once, in a fixed order couriers can read. */
const formatAddress = (a: NonNullable<CreateOrderInput["address"]>) => {
  const parts = [
    a.city,
    `${a.district} дүүрэг`,
    `${a.khoroo}-р хороо`,
    // "12" → "12 байр"; a street or "12-р байр" is kept as typed.
    /^\d+[а-яөүa-z]?$/i.test(a.building) ? `${a.building} байр` : a.building,
    a.entrance && `${a.entrance}-р орц`,
    a.floor && `${a.floor} давхар`,
    `${a.apartment} тоот`,
    a.doorCode && `орцны код ${a.doorCode}`,
  ].filter(Boolean);
  return (
    parts.join(", ") +
    (a.recipientName ? `. Хүлээн авагч: ${a.recipientName}` : "") +
    (a.note ? `. Нэмэлт: ${a.note}` : "")
  );
};

/** Unpaid, unexpired orders one account may have at a time. */
const MAX_OPEN_ORDERS = 3;

const newOrderNumber = () => {
  const ub = new Date(Date.now() + 8 * 3600_000);
  const ymd = ub.toISOString().slice(2, 10).replace(/-/g, "");
  return `NM${ymd}${randomInt(100000, 999999)}`;
};

/**
 * Prices and stock come from the database, never the client. Stock is reserved
 * inside the same transaction that creates the order.
 */
export const createOrder = async (userId: string, input: CreateOrderInput) => {
  // Unpaid orders hold stock: one account may not lock up the shop's stock with many of them.
  const open = await prisma.order.count({ where: { userId, status: "PENDING_PAYMENT", expiresAt: { gt: new Date() } } });
  if (open >= MAX_OPEN_ORDERS) {
    throw conflict(`Танд төлөгдөөгүй ${open} захиалга байна. Эхлээд тэдгээрийг төлөх эсвэл цуцална уу.`);
  }
  // Merge duplicate lines.
  const quantities = new Map<string, number>();
  for (const item of input.items) {
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }
  const products = await prisma.product.findMany({
    where: { id: { in: [...quantities.keys()] } },
    select: { id: true, name: true, finalPrice: true, isActive: true, stock: true, images: true },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines = [...quantities.entries()].map(([productId, quantity]) => {
    const product = byId.get(productId);
    if (!product || !product.isActive) throw conflict("Сагсанд худалдаалагдахгүй бараа байна", { productId });
    if (product.stock < quantity) throw toConflict(new InsufficientStockError(product.name));
    return {
      productId,
      quantity,
      name: product.name,
      price: product.finalPrice,
      image: product.images[0] ?? null,
    };
  });

  const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  const deliveryFee = deliveryFeeFor(input.deliveryType, subtotal);
  if (input.deliveryType === "DELIVERY" && !input.address) throw badRequest("Хүргэлтийн хаяг шаардлагатай");

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.$transaction(async (tx) => {
        await reserveStock(tx, lines);
        return tx.order.create({
          data: {
            orderNumber: newOrderNumber(),
            userId,
            totalPrice: subtotal + deliveryFee,
            deliveryFee,
            deliveryType: input.deliveryType,
            deliveryAddress: input.deliveryType === "DELIVERY" && input.address ? formatAddress(input.address) : null,
            phoneNumber: input.phoneNumber,
            expiresAt: new Date(Date.now() + env.ORDER_PAYMENT_TIMEOUT_MINUTES * 60_000),
            items: { create: lines },
          },
          include: orderInclude,
        });
      });
    } catch (error) {
      if (error instanceof InsufficientStockError) throw toConflict(error);
      // Order number collision: retry with a new number.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") continue;
      logError("order", "Failed to create order", error, { userId });
      throw error;
    }
  }
  throw conflict("Захиалгын дугаар үүсгэж чадсангүй, дахин оролдоно уу");
};

/**
 * Cancels an unpaid order and returns its stock exactly once: the conditional
 * update only matches PENDING_PAYMENT, so a payment that lands at the same time
 * wins and the order stays paid. Returns false if nothing was canceled.
 */
export const cancelPendingOrder = async (orderId: string) => {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({
      where: { id: orderId, status: "PENDING_PAYMENT" },
      data: { status: "CANCELED", canceledAt: new Date() },
    });
    if (count === 0) return false;
    const items = await tx.orderItem.findMany({ where: { orderId } });
    await releaseStock(tx, items);
    await tx.payment.updateMany({ where: { orderId, status: "PENDING" }, data: { status: "EXPIRED" } });
    return true;
  });
};

/** Admin cancel of an order that is already paid: return stock, then refund. */
const cancelPaidOrder = async (orderId: string) => {
  const canceled = await prisma.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({
      where: { id: orderId, status: { in: ["PAID", "PROCESSING", "SHIPPED"] } },
      data: { status: "CANCELED", canceledAt: new Date() },
    });
    if (count === 0) return false;
    const items = await tx.orderItem.findMany({ where: { orderId } });
    await releaseStock(tx, items);
    return true;
  });
  if (!canceled) return { canceled: false, refunds: [] };
  const paid = await prisma.payment.findMany({ where: { orderId, status: "PAID" } });
  const refunds = [];
  for (const payment of paid) refunds.push(await refundPayment(payment.id, "order canceled by admin"));
  return { canceled: true, refunds };
};

export const cancelOrder = async (orderId: string, actor: { id: string; isAdmin: boolean }) => {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw notFound("Захиалга олдсонгүй");
  if (!actor.isAdmin && order.userId !== actor.id) throw forbidden();

  if (order.status === "PENDING_PAYMENT") {
    const ok = await cancelPendingOrder(orderId);
    if (!ok) throw conflict("Захиалгын төлөв өөрчлөгдсөн тул цуцлах боломжгүй");
    return { refunds: [] };
  }
  if (!actor.isAdmin) throw conflict("Төлөгдсөн захиалгыг цуцлахын тулд дэлгүүртэй холбогдоно уу");
  if (order.status === "DELIVERED" || order.status === "CANCELED") {
    throw conflict("Энэ төлөвтэй захиалгыг цуцлах боломжгүй");
  }
  const result = await cancelPaidOrder(orderId);
  if (!result.canceled) throw conflict("Захиалгын төлөв өөрчлөгдсөн тул цуцлах боломжгүй");
  return { refunds: result.refunds };
};

// Fulfilment moves forward only. PAID is set by payments; CANCELED by cancelOrder.
const fulfilmentOrder: OrderStatus[] = ["PAID", "PROCESSING", "SHIPPED", "DELIVERED"];

export const updateOrderStatus = async (orderId: string, status: OrderStatus, actorId: string) => {
  if (status === "CANCELED") return cancelOrder(orderId, { id: actorId, isAdmin: true });
  if (status === "PAID" || status === "PENDING_PAYMENT") {
    throw badRequest("Төлбөрийн төлөвийг зөвхөн төлбөрийн систем өөрчилнө");
  }
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw notFound("Захиалга олдсонгүй");
  const from = fulfilmentOrder.indexOf(order.status);
  const to = fulfilmentOrder.indexOf(status);
  if (from === -1 || to <= from) {
    throw conflict(`"${order.status}" төлөвөөс "${status}" руу шилжих боломжгүй`);
  }
  const { count } = await prisma.order.updateMany({ where: { id: orderId, status: order.status }, data: { status } });
  if (count === 0) throw conflict("Захиалгын төлөв зэрэг өөрчлөгдсөн байна, дахин оролдоно уу");
  return { refunds: [] };
};

/** Called by Vercel Cron every minute. */
export const cancelExpiredOrders = async (checkPendingPayments: (orderId: string) => Promise<void>, limit = 100) => {
  const expired = await prisma.order.findMany({
    where: { status: "PENDING_PAYMENT", expiresAt: { lt: new Date() } },
    select: { id: true, orderNumber: true },
    take: limit,
    orderBy: { expiresAt: "asc" },
  });
  let canceled = 0;
  for (const order of expired) {
    try {
      // A callback may have been lost: ask the providers before canceling.
      await checkPendingPayments(order.id);
      if (await cancelPendingOrder(order.id)) {
        canceled++;
        logInfo("cron", "Canceled expired order", { orderNumber: order.orderNumber });
      }
    } catch (error) {
      logError("cron", "Failed to cancel expired order", error, { orderId: order.id });
    }
  }
  return { checked: expired.length, canceled };
};
