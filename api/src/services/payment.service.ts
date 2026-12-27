import { env } from "../config/env";
import { badRequest, conflict, HttpError, notFound } from "../lib/http";
import { logError, logInfo } from "../lib/logger";
import { sendOrderPaidEmail } from "../lib/mailer";
import { signOrderKey } from "../lib/tokens";
import { Payment, PaymentStatus, Prisma, prisma } from "../lib/prisma";
import {
  ManualRefundRequired,
  providerByKey,
  providerByMethod,
  providers,
  ProviderError,
  type CheckPaymentResult,
  type PublicPaymentData,
} from "../payments";
import { assertOrderAccess, type OrderActor } from "./order-access";
import { InsufficientStockError, reserveStock } from "./stock";

type Payload = {
  public?: PublicPaymentData;
  create?: unknown;
  lastCheck?: unknown;
  providerPaymentId?: string;
  /** When the customer's check button last asked the provider (ISO time). */
  checkedAt?: string;
  /** When a callback last made us ask the provider (ISO time). */
  callbackAt?: string;
  refund?: {
    ok: boolean;
    manual?: boolean;
    reason: string;
    error?: string;
    at: string;
    /** Set when an admin paid the money back by hand and marked it done. */
    markedBy?: string;
    markedAt?: string;
    note?: string;
  };
  /** Why the provider would not create the payment, and its raw answer. */
  error?: string;
  detail?: unknown;
};

const payloadOf = (p: { payload: unknown }): Payload => (p.payload as Payload | null) ?? {};
const json = (value: unknown) => value as Prisma.InputJsonValue;

/** The text an admin sees for a failed provider call: a ProviderError's reason, without the "qpay: " prefix. */
const errorText = (error: unknown) =>
  error instanceof ProviderError ? error.reason : error instanceof Error ? error.message : String(error);

/** For admins: why a payment failed, and a refund that failed or has to be made by hand. */
export const paymentIssues = (payload: unknown) => {
  const { error, refund } = (payload as Payload | null) ?? {};
  return {
    error: error ?? null,
    refund: refund && !refund.ok ? { manual: Boolean(refund.manual), error: refund.error ?? null } : null,
    /** Paid back by hand and marked done by an admin. */
    refundedByHand: refund?.markedAt ? { at: refund.markedAt, note: refund.note ?? null } : null,
  };
};

export const publicPayment = (p: Payment) => ({
  id: p.id,
  method: p.method,
  status: p.status,
  amount: p.amount,
  createdAt: p.createdAt,
  paidAt: p.paidAt,
  ...payloadOf(p).public,
});

/** Payment methods the customer may pick for a given amount (TDD: BNPL only within provider limits). */
export const availableMethods = (amount?: number) =>
  providers
    .filter((p) => p.isEnabled())
    .map((p) => ({
      method: p.method,
      key: p.key,
      label: p.label,
      kind: p.kind,
      min: p.limits.min,
      max: p.limits.max,
      plans: p.plans,
      available: amount === undefined || (amount >= p.limits.min && amount <= p.limits.max),
    }));

export const createPayment = async (
  actor: OrderActor,
  providerKey: string,
  orderId: string,
  options: { phoneNumber?: string },
) => {
  const provider = providerByKey(providerKey);
  if (!provider || !provider.isEnabled()) throw badRequest("Энэ төлбөрийн хэрэгсэл идэвхгүй байна");

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw notFound("Захиалга олдсонгүй");
  assertOrderAccess(order, actor);
  if (order.status !== "PENDING_PAYMENT" || order.expiresAt < new Date()) {
    throw conflict("Захиалга төлбөр хүлээх төлөвт байхгүй байна");
  }
  if (order.totalPrice < provider.limits.min || order.totalPrice > provider.limits.max) {
    throw badRequest(`${provider.label}-ээр зөвхөн ${provider.limits.min}₮ - ${provider.limits.max}₮ хооронд төлөх боломжтой`);
  }

  // Reuse an open invoice for the same method instead of creating duplicates.
  const existing = await prisma.payment.findFirst({
    where: { orderId, method: provider.method, status: "PENDING", providerRef: { not: null } },
    orderBy: { createdAt: "desc" },
  });
  if (existing) return publicPayment(existing);

  const attempts = await prisma.payment.count({ where: { orderId } });
  const payment = await prisma.payment.create({
    data: { orderId, method: provider.method, amount: order.totalPrice },
  });

  try {
    const result = await provider.createPayment({
      paymentId: payment.id,
      orderNumber: order.orderNumber,
      reference: attempts ? `${order.orderNumber}R${attempts + 1}` : order.orderNumber,
      amount: order.totalPrice,
      description: `Neo Mall захиалга ${order.orderNumber}`,
      phoneNumber: options.phoneNumber ?? order.phoneNumber,
      callbackUrl: `${env.API_PUBLIC_URL}/payment/${provider.key}/callback?paymentId=${payment.id}`,
    });
    const updated = await prisma.payment.update({
      where: { id: payment.id },
      data: { providerRef: result.providerRef, payload: json({ public: result.public, create: result.raw }) },
    });
    // Give BNPL customers time to approve the loan in the provider's app.
    const holdUntil = new Date(Date.now() + provider.waitMinutes * 60_000);
    await prisma.order.updateMany({
      where: { id: orderId, status: "PENDING_PAYMENT", expiresAt: { lt: holdUntil } },
      data: { expiresAt: holdUntil },
    });
    return publicPayment(updated);
  } catch (error) {
    // A provider's own words for the customer (Storepay: why it refused) go to the checkout and the order page.
    const notice = error instanceof ProviderError ? error.customerMessage : undefined;
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: "FAILED",
        payload: json({ error: errorText(error), detail: (error as ProviderError).detail, ...(notice ? { public: { notice } } : {}) }),
      },
    });
    logError("payment", `${provider.label} createPayment failed`, error, { orderId });
    throw new HttpError(
      502,
      `${provider.label} төлбөр үүсгэж чадсангүй${notice ? `: ${notice}` : "."} Өөр төлбөрийн хэрэгсэл сонгоно уу.`,
      error instanceof ProviderError ? { provider: provider.key } : undefined,
    );
  }
};

class DuplicatePaymentError extends Error {}

/**
 * Idempotent: the payment row only moves to PAID once (conditional update), so
 * duplicate callbacks and polling are harmless. Late payments for a canceled
 * order reopen it if stock allows, otherwise the money is refunded.
 */
export const processPaidPayment = async (paymentId: string, check: CheckPaymentResult) => {
  const payment = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
  const provider = providerByMethod(payment.method);
  const now = new Date();
  const payload = {
    ...payloadOf(payment),
    lastCheck: check.raw,
    ...(check.providerPaymentId ? { providerPaymentId: check.providerPaymentId } : {}),
  };
  const markPaid = {
    where: { id: paymentId, status: { in: ["PENDING", "FAILED", "EXPIRED"] as PaymentStatus[] } },
    data: { status: "PAID" as const, paidAt: now, fee: Math.round(payment.amount * provider.feeRate), payload: json(payload) },
  };

  let outcome: "already-processed" | "paid" | "reopened";
  try {
    outcome = await prisma.$transaction(async (tx) => {
      const { count } = await tx.payment.updateMany(markPaid);
      if (count === 0) return "already-processed";

      const paid = await tx.order.updateMany({
        where: { id: payment.orderId, status: "PENDING_PAYMENT" },
        data: { status: "PAID", paidAt: now },
      });
      if (paid.count === 1) return "paid";

      const order = await tx.order.findUniqueOrThrow({ where: { id: payment.orderId }, include: { items: true } });
      if (order.status !== "CANCELED") throw new DuplicatePaymentError();
      await reserveStock(tx, order.items);
      const reopened = await tx.order.updateMany({
        where: { id: order.id, status: "CANCELED" },
        data: { status: "PAID", paidAt: now, canceledAt: null },
      });
      if (reopened.count === 0) throw new DuplicatePaymentError();
      return "reopened";
    });
  } catch (error) {
    if (error instanceof InsufficientStockError || error instanceof DuplicatePaymentError) {
      // Money arrived but the order cannot be fulfilled: record it, then refund.
      const { count } = await prisma.payment.updateMany(markPaid);
      if (count === 1) {
        const reason = error instanceof DuplicatePaymentError ? "order already paid" : "late payment, out of stock";
        logInfo("payment", "Refunding payment that cannot be applied", { paymentId, reason });
        await refundPayment(paymentId, reason);
      }
      return "not-applied" as const; // refunded, or flagged for manual refund
    }
    throw error;
  }

  if (outcome === "paid" || outcome === "reopened") {
    logInfo("payment", `Order ${outcome}`, { paymentId, orderId: payment.orderId, method: payment.method });
    const order = await prisma.order.findUnique({
      where: { id: payment.orderId },
      include: { items: true, user: { select: { email: true } } },
    });
    const to = order?.user?.email ?? order?.contactEmail;
    if (order && to) await sendOrderPaidEmail(to, order, order.userId ? undefined : signOrderKey(order.id));
  }
  return outcome;
};

export const refundPayment = async (paymentId: string, reason: string) => {
  const payment = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
  if (payment.status !== "PAID") return { paymentId, ok: false, message: "Payment is not in PAID state" };
  const provider = providerByMethod(payment.method);
  const at = new Date().toISOString();
  try {
    await provider.refund(payment);
    await prisma.payment.updateMany({
      where: { id: paymentId, status: "PAID" },
      data: { status: "REFUNDED", refundedAt: new Date(), payload: json({ ...payloadOf(payment), refund: { ok: true, reason, at } }) },
    });
    return { paymentId, ok: true, message: "Refunded" };
  } catch (error) {
    const manual = error instanceof ManualRefundRequired;
    if (!manual) logError("payment", "Refund failed", error, { paymentId });
    const message = errorText(error);
    await prisma.payment.update({
      where: { id: paymentId },
      data: { payload: json({ ...payloadOf(payment), refund: { ok: false, manual, reason, error: message, at } }) },
    });
    return { paymentId, ok: false, manual, message };
  }
};

/**
 * An admin paid the money back outside the provider's API (a bank transfer for a QPay bank-app payment,
 * StorePay/Pocket's merchant portal) and marks it done: the payment becomes REFUNDED, so it leaves the
 * report's "needs refund" list and counts as refunded.
 */
export const markManuallyRefunded = async (paymentId: string, adminId: string, note?: string) => {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { order: { select: { status: true } } } });
  if (!payment) throw notFound("Төлбөр олдсонгүй");
  if (payment.status !== "PAID") throw conflict("Зөвхөн төлөгдсөн төлбөрийг буцаасан гэж тэмдэглэнэ");
  const { order, ...rest } = payment;
  const refund = payloadOf(rest).refund;
  if (order.status !== "CANCELED" && refund?.ok !== false) {
    throw conflict("Энэ төлбөрийг буцаах шаардлагагүй: захиалга цуцлагдаагүй байна");
  }
  const now = new Date();
  const { count } = await prisma.payment.updateMany({
    where: { id: paymentId, status: "PAID" },
    data: {
      status: "REFUNDED",
      refundedAt: now,
      payload: json({
        ...payloadOf(rest),
        refund: {
          ...refund,
          reason: refund?.reason ?? "order canceled",
          at: refund?.at ?? now.toISOString(),
          ok: true,
          manual: true,
          markedBy: adminId,
          markedAt: now.toISOString(),
          ...(note ? { note } : {}),
        },
      }),
    },
  });
  if (count === 0) throw conflict("Төлбөрийн төлөв өөрчлөгдсөн байна. Хуудсаа шинэчилнэ үү.");
  logInfo("payment", "Refund made by hand and marked done", { paymentId, adminId });
  return prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
};

/**
 * Who is asking for a payment status:
 * - "final": the cron, once, before it cancels an expired order. Every provider is asked.
 * - "poll": the order page, every few seconds. Only providers with `pollStatus` are asked; QPay
 *   forbids constant checking, so its payments change through the callback instead.
 * - "manual": the customer's "Төлбөр шалгах" button. Every provider, but a callback-driven one
 *   at most once per MANUAL_CHECK_INTERVAL_MS for each payment.
 */
export type CheckMode = "final" | "poll" | "manual";
const MANUAL_CHECK_INTERVAL_MS = 30_000;
/** Anyone can call the callback URL; asking the provider once per 10 s per payment stops a flood reaching QPay. */
const CALLBACK_CHECK_INTERVAL_MS = 10_000;

/**
 * Claims the right to ask the provider about this payment now: false if it was asked through `field`
 * within `intervalMs`, or if a concurrent request claimed it first (the row changed since it was read).
 */
const claimCheck = async (payment: Payment, field: "checkedAt" | "callbackAt", intervalMs: number) => {
  const last = payloadOf(payment)[field];
  if (last && Date.now() - Date.parse(last) < intervalMs) return false;
  const { count } = await prisma.payment.updateMany({
    where: { id: payment.id, updatedAt: payment.updatedAt },
    data: { payload: json({ ...payloadOf(payment), [field]: new Date().toISOString() }) },
  });
  return count === 1;
};

/** Asks the providers about the order's open payments and applies the result. */
export const checkOrderPayments = async (orderId: string, mode: CheckMode = "final") => {
  const pending = await prisma.payment.findMany({
    where: { orderId, status: "PENDING", providerRef: { not: null } },
  });
  for (const payment of pending) {
    const provider = providerByMethod(payment.method);
    if (!provider.pollStatus && mode === "poll") continue;
    if (!provider.pollStatus && mode === "manual" && !(await claimCheck(payment, "checkedAt", MANUAL_CHECK_INTERVAL_MS))) continue;
    try {
      const result = await provider.checkPayment(payment);
      if (result.status === "PAID") await processPaidPayment(payment.id, result);
      else if (result.status === "FAILED") {
        await prisma.payment.updateMany({
          where: { id: payment.id, status: "PENDING" },
          data: { status: "FAILED", payload: json({ ...payloadOf(payment), lastCheck: result.raw }) },
        });
      }
    } catch (error) {
      logError("payment", `${provider.label} checkPayment failed`, error, { paymentId: payment.id });
    }
  }
};

export const getOrderPaymentState = async (
  orderId: string,
  actor: OrderActor,
  mode: Exclude<CheckMode, "final"> = "poll",
) => {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) throw notFound("Захиалга олдсонгүй");
  assertOrderAccess(order, actor);
  if (order.status === "PENDING_PAYMENT" || order.status === "CANCELED") await checkOrderPayments(orderId, mode);
  const fresh = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { payments: { orderBy: { createdAt: "desc" } } },
  });
  return {
    orderId,
    status: fresh.status,
    expiresAt: fresh.expiresAt,
    paidAt: fresh.paidAt,
    payments: fresh.payments.map(publicPayment),
  };
};

/** Provider callbacks only tell us *which* payment to re-check; the provider API is the source of truth. */
export const handleCallback = async (providerKey: string, query: Record<string, unknown>, body: unknown) => {
  const provider = providerByKey(providerKey);
  if (!provider) throw notFound();
  const { paymentId, providerRef } = provider.handleCallback(query, body);
  const uuid = /^[0-9a-f-]{36}$/i;
  const payment =
    paymentId && uuid.test(paymentId)
      ? await prisma.payment.findFirst({ where: { id: paymentId, method: provider.method } })
      : providerRef
        ? await prisma.payment.findFirst({ where: { method: provider.method, providerRef } })
        : null;
  if (!payment) {
    logError("payment", "Callback for unknown payment", undefined, { provider: providerKey, paymentId, providerRef });
    return { ok: false };
  }
  if (payment.status === "PAID" || payment.status === "REFUNDED") return { ok: true };
  if (!(await claimCheck(payment, "callbackAt", CALLBACK_CHECK_INTERVAL_MS))) return { ok: true };
  const result = await provider.checkPayment(payment);
  if (result.status === "PAID") await processPaidPayment(payment.id, result);
  else if (result.status === "FAILED") {
    await prisma.payment.updateMany({ where: { id: payment.id, status: "PENDING" }, data: { status: "FAILED" } });
  }
  return { ok: true };
};
