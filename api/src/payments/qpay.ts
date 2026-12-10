// QPay merchant API v2. Sandbox: https://merchant-sandbox.qpay.mn/v2
import { env } from "../config/env";
import {
  callbackQuery,
  fetchJson,
  PaymentProvider,
  ProviderError,
  TokenCache,
  type StoredPayment,
} from "./types";

const cfg = env.qpay;
const tokens = new TokenCache();

type TokenResponse = { access_token: string; expires_in: number };
type InvoiceResponse = {
  invoice_id: string;
  qr_text: string;
  qr_image: string;
  qPay_shortUrl?: string;
  urls?: { name: string; description?: string; logo?: string; link: string }[];
};
type CheckResponse = {
  count: number;
  paid_amount?: number;
  rows: { payment_id: string; payment_status: string; payment_amount: number | string }[];
};

const authHeader = async () => {
  const token = await tokens.get(async () => {
    const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64");
    const data = await fetchJson<TokenResponse>("qpay", `${cfg.baseUrl}/auth/token`, {
      method: "POST",
      headers: { Authorization: `Basic ${basic}` },
    });
    // QPay returns expires_in as a Unix timestamp; accept a duration too.
    const expiresAt =
      data.expires_in > 1e9 ? data.expires_in * 1000 : Date.now() + data.expires_in * 1000;
    return { token: data.access_token, expiresAt };
  });
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
};

export const qpay: PaymentProvider = {
  method: "QPAY",
  key: "qpay",
  label: "QPay",
  isEnabled: () => Boolean(cfg.clientId && cfg.clientSecret && cfg.invoiceCode),
  limits: { min: cfg.minAmount, max: cfg.maxAmount },
  installments: 1,
  waitMinutes: cfg.waitMinutes,
  feeRate: cfg.feeRate,

  async createPayment(input) {
    const data = await fetchJson<InvoiceResponse>("qpay", `${cfg.baseUrl}/invoice`, {
      method: "POST",
      headers: await authHeader(),
      body: JSON.stringify({
        invoice_code: cfg.invoiceCode,
        sender_invoice_no: input.reference,
        invoice_receiver_code: input.phoneNumber || "terminal",
        invoice_description: input.description,
        amount: input.amount,
        callback_url: input.callbackUrl,
      }),
    });
    if (!data?.invoice_id) throw new ProviderError("qpay", "Invoice was not created", data);
    return {
      providerRef: data.invoice_id,
      public: {
        qrText: data.qr_text,
        qrImage: data.qr_image,
        shortUrl: data.qPay_shortUrl,
        urls: data.urls,
      },
      raw: data,
    };
  },

  async checkPayment(payment: StoredPayment) {
    if (!payment.providerRef) return { status: "PENDING", raw: null };
    const data = await fetchJson<CheckResponse>("qpay", `${cfg.baseUrl}/payment/check`, {
      method: "POST",
      headers: await authHeader(),
      body: JSON.stringify({
        object_type: "INVOICE",
        object_id: payment.providerRef,
        offset: { page_number: 1, page_limit: 100 },
      }),
    });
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
    const paymentId = (payment.payload as { providerPaymentId?: string } | null)?.providerPaymentId;
    if (!paymentId) throw new ProviderError("qpay", "No QPay payment_id stored for refund");
    await fetchJson("qpay", `${cfg.baseUrl}/payment/refund/${paymentId}`, {
      method: "DELETE",
      headers: await authHeader(),
      body: JSON.stringify({ callback_url: `${env.API_PUBLIC_URL}/payment/qpay/callback?paymentId=${payment.id}` }),
    });
  },
};
