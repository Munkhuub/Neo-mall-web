import type { Request, Response } from "express";
import { z } from "zod";
import { env } from "../config/env";
import { badRequest, parse } from "../lib/http";
import { logError } from "../lib/logger";
import { PaymentMethod, prisma } from "../lib/prisma";
import { providerByKey } from "../payments";
import { storepay } from "../payments/storepay";
import { storepayPossibleAmount } from "../payments/storepay";
import { currentUser, isAdmin } from "../middlewares/auth";
import { phoneSchema } from "./auth.controller";
import {
  availableMethods,
  createPayment as createPaymentService,
  getOrderPaymentState,
  handleCallback,
  markManuallyRefunded,
} from "../services/payment.service";

export const getMethods = async (req: Request, res: Response) => {
  const amount = req.query.amount ? Number(req.query.amount) : undefined;
  res.json({
    methods: availableMethods(Number.isNaN(amount) ? undefined : amount),
    deliveryFee: env.DELIVERY_FEE,
    freeDeliveryThreshold: env.FREE_DELIVERY_THRESHOLD,
  });
};

export const createPayment = async (req: Request, res: Response) => {
  const orderId = z.uuid().parse(req.params.orderId);
  const body = parse(z.object({ phoneNumber: phoneSchema.optional() }), req.body ?? {});
  const payment = await createPaymentService(currentUser(req).id, String(req.params.provider), orderId, body);
  res.status(201).json(payment);
};

export const paymentCallback = async (req: Request, res: Response) => {
  // QPay forbids any reply but HTTP 200 "SUCCESS". A callback lost to an error here is caught by the
  // customer's check button or the cron's final check before the order expires.
  const reply = providerByKey(String(req.params.provider))?.callbackReply;
  try {
    const result = await handleCallback(
      String(req.params.provider),
      req.query as Record<string, unknown>,
      req.body,
    );
    if (reply) res.status(200).type("text/plain").send(reply);
    else res.json(result);
  } catch (error) {
    logError("payment", "Callback processing failed", error, { provider: req.params.provider });
    // Providers without a required reply get a 500 so they retry.
    if (reply) res.status(200).type("text/plain").send(reply);
    else res.status(500).json({ ok: false });
  }
};

/** Polled by the order page; `?manual=1` is the customer's "Төлбөр шалгах" button. */
export const checkPayment = async (req: Request, res: Response) => {
  const orderId = z.uuid().parse(req.params.orderId);
  const user = currentUser(req);
  const mode = req.query.manual === "1" ? "manual" : "poll";
  res.json(await getOrderPaymentState(orderId, { id: user.id, isAdmin: isAdmin(req) }, mode));
};

export const storepayLimit = async (req: Request, res: Response) => {
  if (!storepay.isEnabled()) throw badRequest("StorePay идэвхгүй байна");
  const phoneNumber = phoneSchema.parse(req.query.phoneNumber);
  try {
    res.json({ phoneNumber, possibleAmount: await storepayPossibleAmount(phoneNumber) });
  } catch (error) {
    logError("payment", "StorePay possibleAmount failed", error);
    res.json({ phoneNumber, possibleAmount: 0, error: "StorePay-с зээлийн эрх шалгаж чадсангүй" });
  }
};

/** Admin: the money was paid back by hand (bank transfer, merchant portal); close the payment as refunded. */
export const markRefunded = async (req: Request, res: Response) => {
  const paymentId = z.uuid().parse(req.params.paymentId);
  const { note } = parse(z.object({ note: z.string().trim().max(300, "Тэмдэглэл хэт урт байна").optional() }), req.body ?? {});
  const payment = await markManuallyRefunded(paymentId, currentUser(req).id, note || undefined);
  res.json({ id: payment.id, status: payment.status, refundedAt: payment.refundedAt });
};

/** Per-method sales, fees and reconciliation for the admin payment report. */
export const paymentReport = async (req: Request, res: Response) => {
  const from = req.query.from ? new Date(String(req.query.from)) : new Date(Date.now() - 30 * 86400_000);
  const to = req.query.to ? new Date(String(req.query.to)) : new Date();
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) throw badRequest("Огноо буруу");

  const range = { gte: from, lte: to };
  const [paid, refunded, needsRefund, recent] = await Promise.all([
    prisma.payment.groupBy({
      by: ["method"],
      where: { status: { in: ["PAID", "REFUNDED"] }, paidAt: range },
      _sum: { amount: true, fee: true },
      _count: true,
    }),
    prisma.payment.groupBy({
      by: ["method"],
      where: { status: "REFUNDED", refundedAt: range },
      _sum: { amount: true },
      _count: true,
    }),
    // Money received that we must give back: the order was canceled, or the
    // payment could not be applied (double payment) and the refund failed / is manual.
    prisma.payment.findMany({
      where: {
        status: "PAID",
        OR: [{ order: { status: "CANCELED" } }, { payload: { path: ["refund", "ok"], equals: false } }],
      },
      include: { order: { select: { orderNumber: true, phoneNumber: true } } },
      orderBy: { paidAt: "desc" },
    }),
    prisma.payment.findMany({
      where: { createdAt: range },
      include: { order: { select: { orderNumber: true, status: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  const methods = (Object.values(PaymentMethod) as PaymentMethod[]).map((method) => {
    const p = paid.find((r) => r.method === method);
    const r = refunded.find((x) => x.method === method);
    const gross = p?._sum.amount ?? 0;
    const fee = p?._sum.fee ?? 0;
    const refundedAmount = r?._sum.amount ?? 0;
    return {
      method,
      paidCount: p?._count ?? 0,
      gross,
      fee,
      refundedCount: r?._count ?? 0,
      refundedAmount,
      net: gross - fee - refundedAmount,
    };
  });

  const strip = <T extends { payload: unknown }>(p: T) => {
    const { payload, ...rest } = p;
    return { ...rest, refund: (payload as { refund?: unknown } | null)?.refund ?? null };
  };

  res.json({ from, to, methods, needsRefund: needsRefund.map(strip), recent: recent.map(strip) });
};
