// Pocket Zero (Invescore) BNPL.
// There is no public documentation; endpoints follow the open-source
// github.com/techpartners-asia/pocket-go client. That client does not show how the
// webhook is registered or which invoice `state` values exist, so the paid/failed
// states are configurable (POCKET_PAID_STATES / POCKET_FAILED_STATES) and the order
// page polls /payment/check. Refunds go through the Pocket merchant portal.
import { env } from "../config/env";
import {
  callbackQuery,
  fetchJson,
  ManualRefundRequired,
  PaymentProvider,
  ProviderError,
  TokenCache,
} from "./types";

const cfg = env.pocket;
const tokens = new TokenCache(`pocket:${cfg.clientId}@${cfg.environment}`);

const hosts =
  cfg.environment === "production"
    ? { sso: "https://sso.invescore.mn", api: "https://service.invescore.mn/merchant" }
    : { sso: "https://sso-staging.invescore.mn", api: "https://service-staging.invescore.mn/merchant" };

const authHeader = async () => {
  const token = await tokens.get(async () => {
    const data = await fetchJson<{ access_token: string; expires_in: number }>(
      "pocket",
      `${hosts.sso}/auth/realms/invescore/protocol/openid-connect/token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: cfg.clientId!,
          client_secret: cfg.clientSecret!,
        }),
      },
    );
    if (!data?.access_token) throw new ProviderError("pocket", "No access token", data);
    return { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  });
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
};

type InvoiceResponse = { id: number; qr: string; orderNumber: string; deeplink: string };
type InvoiceDetail = { id: number; state: string; amount: number; orderNumber: string };

export const pocket: PaymentProvider = {
  method: "POCKET_ZERO",
  key: "pocket",
  label: "Pocket Zero",
  isEnabled: () => Boolean(cfg.clientId && cfg.clientSecret && cfg.terminalId),
  limits: { min: cfg.minAmount, max: cfg.maxAmount },
  plans: cfg.installments > 1 ? [{ count: cfg.installments, label: `${cfg.installments} хуваах` }] : [],
  waitMinutes: cfg.waitMinutes,
  feeRate: cfg.feeRate,
  pollStatus: true,

  async createPayment(input) {
    const data = await fetchJson<InvoiceResponse>("pocket", `${hosts.api}/v2/invoicing/generate-invoice`, {
      method: "POST",
      headers: await authHeader(),
      body: JSON.stringify({
        terminalId: Number(cfg.terminalId),
        amount: input.amount,
        info: input.description,
        orderNumber: input.reference,
        invoiceType: "ZERO",
        channel: "ecommerce",
      }),
    });
    if (!data?.id) throw new ProviderError("pocket", "Invoice was not created", data);
    return {
      providerRef: String(data.id),
      public: {
        qrText: data.qr,
        deeplink: data.deeplink,
        instructions: "Pocket аппликейшнээр QR кодыг уншуулах эсвэл холбоосоор орж хуваан төлөлтөө баталгаажуулна уу.",
      },
      raw: data,
    };
  },

  async checkPayment(payment) {
    if (!payment.providerRef) return { status: "PENDING", raw: null };
    const data = await fetchJson<InvoiceDetail>("pocket", `${hosts.api}/v2/invoicing/invoices/invoice-id`, {
      method: "POST",
      headers: await authHeader(),
      body: JSON.stringify({ terminalId: Number(cfg.terminalId), invoiceId: payment.providerRef }),
    });
    const state = String(data?.state ?? "").toLowerCase();
    if (cfg.paidStates.includes(state)) return { status: "PAID", raw: data };
    if (cfg.failedStates.includes(state)) return { status: "FAILED", raw: data };
    return { status: "PENDING", raw: data };
  },

  handleCallback(query, body) {
    const invoiceId = (body as { invoiceId?: unknown } | undefined)?.invoiceId;
    return {
      paymentId: callbackQuery(query),
      providerRef: invoiceId !== undefined ? String(invoiceId) : undefined,
    };
  },

  async refund() {
    throw new ManualRefundRequired("Pocket Zero");
  },
};
