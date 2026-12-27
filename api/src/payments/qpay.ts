// QPay merchant API v2, per QPay's spec "2026.3.17 V2 API with Ebarimt 3.0" and its Postman collection.
// Production: https://merchant.qpay.mn/v2, sandbox: https://merchant-sandbox.qpay.mn/v2. QPay's rules:
// - request a token once per validity period, never before it expires (TokenCache shares it);
// - no constant checking (no cron or polling of /payment/check): rely on the callback, then check;
// - answer the callback (a GET, with ?qpay_payment_id=) with HTTP 200 and the body "SUCCESS", nothing else;
// - sender_invoice_no is unique, without special characters;
// - refunds through the API work for card payments only.
// Errors come back as {"error": "INVOICE_CODE_INVALID", ...}; qpay-errors.ts has each key's Mongolian text.
import { env } from "../config/env";
import { describeQpayError } from "./qpay-errors";
import {
  callbackQuery,
  fetchJson,
  ManualRefundRequired,
  PaymentProvider,
  ProviderError,
  TokenCache,
  type StoredPayment,
} from "./types";

const cfg = env.qpay;
const tokens = new TokenCache(`qpay:${cfg.clientId}@${cfg.baseUrl}`);

type TokenResponse = { access_token: string; expires_in: number };
type BankLink = { name: string; description?: string; logo?: string; link: string };
type InvoiceResponse = {
  invoice_id: string;
  qr_text: string;
  qr_image: string;
  qPay_shortUrl?: string;
  /** The live API returns `urls`; the spec names the same list `qPay_deeplink`. */
  urls?: BankLink[];
  qPay_deeplink?: BankLink[];
};
type CheckResponse = {
  count: number;
  paid_amount?: number;
  rows: {
    payment_id: string;
    /** NEW, FAILED, PAID, PARTIAL or REFUNDED. */
    payment_status: string;
    payment_amount: number | string;
    /** P2P (bank app transfer) or CARD. */
    payment_type?: string;
  }[];
};

/** fetchJson for QPay: an error's key becomes its Mongolian text, e.g. "Нэхэмжлэлийн код буруу (INVOICE_CODE_INVALID)". */
const qpayFetch = async <T>(path: string, init: RequestInit): Promise<T> => {
  try {
    return await fetchJson<T>("qpay", `${cfg.baseUrl}${path}`, init);
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    const text = describeQpayError(error.detail);
    throw text ? new ProviderError("qpay", text, error.detail, error.status) : error;
  }
};

const getToken = () =>
  tokens.get(async () => {
    const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64");
    const data = await qpayFetch<TokenResponse>("/auth/token", {
      method: "POST",
      headers: { Authorization: `Basic ${basic}` },
    });
    if (!data?.access_token) throw new ProviderError("qpay", "QPay токен олгосонгүй (хариунд access_token алга)", data);
    // QPay returns expires_in as a Unix timestamp; accept a duration too.
    const expiresAt =
      data.expires_in > 1e9 ? data.expires_in * 1000 : Date.now() + data.expires_in * 1000;
    return { token: data.access_token, expiresAt };
  });

/** Runs a QPay call with the shared token. A 401 means QPay no longer accepts it: get a new one and retry once. */
const withToken = async <T>(call: (headers: Record<string, string>) => Promise<T>): Promise<T> => {
  const headers = (token: string) => ({ Authorization: `Bearer ${token}`, "Content-Type": "application/json" });
  const token = await getToken();
  try {
    return await call(headers(token));
  } catch (error) {
    if (!(error instanceof ProviderError && error.status === 401)) throw error;
    await tokens.clear(token);
    return call(headers(await getToken()));
  }
};

export const qpay: PaymentProvider = {
  method: "QPAY",
  key: "qpay",
  label: "QPay",
  isEnabled: () => Boolean(cfg.clientId && cfg.clientSecret && cfg.invoiceCode),
  limits: { min: cfg.minAmount, max: cfg.maxAmount },
  kind: "direct",
  plans: [],
  waitMinutes: cfg.waitMinutes,
  feeRate: cfg.feeRate,
  pollStatus: false,
  callbackReply: "SUCCESS",

  async createPayment(input) {
    const data = await withToken((headers) =>
      qpayFetch<InvoiceResponse>("/invoice", {
        method: "POST",
        headers,
        body: JSON.stringify({
          invoice_code: cfg.invoiceCode,
          sender_invoice_no: input.reference,
          invoice_receiver_code: input.phoneNumber || "terminal",
          invoice_description: input.description,
          amount: input.amount,
          callback_url: input.callbackUrl,
        }),
      }),
    );
    if (!data?.invoice_id) throw new ProviderError("qpay", "Нэхэмжлэл үүссэнгүй (хариунд invoice_id алга)", data);
    return {
      providerRef: data.invoice_id,
      public: {
        qrText: data.qr_text,
        qrImage: data.qr_image,
        shortUrl: data.qPay_shortUrl,
        urls: data.urls ?? data.qPay_deeplink,
      },
      raw: data,
    };
  },

  async checkPayment(payment: StoredPayment) {
    if (!payment.providerRef) return { status: "PENDING", raw: null };
    const data = await withToken((headers) =>
      qpayFetch<CheckResponse>("/payment/check", {
        method: "POST",
        headers,
        body: JSON.stringify({
          object_type: "INVOICE",
          object_id: payment.providerRef,
          offset: { page_number: 1, page_limit: 100 },
        }),
      }),
    );
    const paidRows = (data?.rows ?? []).filter((r) => r.payment_status === "PAID");
    const paidAmount = paidRows.reduce((sum, r) => sum + Number(r.payment_amount), 0);
    if (paidRows.length && paidAmount >= payment.amount) {
      return { status: "PAID", providerPaymentId: paidRows[0].payment_id, raw: data };
    }
    return { status: "PENDING", raw: data };
  },

  handleCallback(query) {
    return { paymentId: callbackQuery(query) };
  },

  async refund(payment) {
    const payload = payment.payload as { providerPaymentId?: string; lastCheck?: CheckResponse } | null;
    const paymentId = payload?.providerPaymentId;
    if (!paymentId) throw new ProviderError("qpay", "QPay-ийн гүйлгээний дугаар (payment_id) хадгалагдаагүй тул буцаах боломжгүй");
    // QPay refunds card payments only; a bank-app (P2P) transfer has to be paid back by hand.
    const row = payload?.lastCheck?.rows?.find((r) => r.payment_id === paymentId);
    if (row?.payment_type && row.payment_type !== "CARD") {
      throw new ManualRefundRequired(
        "qpay",
        "Банкны аппаар төлсөн тул QPay-ээр буцаах боломжгүй. Харилцагчтай холбогдож, дансанд нь гараар шилжүүлнэ үү.",
      );
    }
    await withToken((headers) =>
      qpayFetch(`/payment/refund/${paymentId}`, {
        method: "DELETE",
        headers,
        body: JSON.stringify({ note: "Neo Mall захиалгын буцаалт" }),
      }),
    );
  },
};
