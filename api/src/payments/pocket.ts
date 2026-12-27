// Pocket Zero (Invescore): the customer buys on Pocket's interest-free credit in the Pocket app.
//
// Follows Pocket's "Ecommerce Pocket Payment Gateway v2.0.3.1" document and its Postman collection: a
// client_credentials token (10 minutes), an invoice (/v2/invoicing/generate-invoice, type ZERO) paid by QR or the
// pckt:// deep link, and a check by invoice id or by our order number. Only state "paid" means paid; "processing"
// and "processed" (a pending Zero loan waiting for approval) are still unpaid. Pocket posts its webhook to one
// merchant-wide address set through /pg/config, which this adapter sets on first use; the webhook only says which
// invoice to check. Pocket has no refund API.
import { env } from "../config/env";
import { logError, logInfo } from "../lib/logger";
import {
  fetchJson,
  ManualRefundRequired,
  PaymentProvider,
  ProviderError,
  TokenCache,
  type StoredPayment,
} from "./types";

const cfg = env.pocket;
const hosts =
  cfg.environment === "production"
    ? { sso: "https://sso.invescore.mn", api: "https://service.invescore.mn/merchant" }
    : { sso: "https://sso-staging.pocket.mn", api: "https://service-staging.pocket.mn/merchant" };
const sso = (cfg.ssoUrl ?? hosts.sso).replace(/\/+$/, "");
const api = (cfg.baseUrl ?? hosts.api).replace(/\/+$/, "");
const tokens = new TokenCache(`pocket:${cfg.clientId}@${api}`);

/** Pocket's states (3.1/3.2). The webhook sends the same states as numbers. */
const STATE_CODES: Record<string, string> = {
  "10": "pending",
  "20": "paid",
  "30": "cancelled",
  "40": "rejected",
  "50": "unsuccess",
  "60": "processing",
  "70": "processed",
};
/** Final refusals. "unsuccess" is a failed attempt the customer may retry on the same invoice, so it stays open. */
const FAILED_STATES = ["cancelled", "rejected"];

type Invoice = { id?: number; state?: string; amount?: number; orderNumber?: string; invoiceType?: string };
type Created = { id?: number; qr?: string; orderNumber?: string; deeplink?: string };
type Page<T> = { content?: T[] };

/**
 * The document gives the token path as /realms/{realm}/…, the older Postman collection as /auth/realms/{realm}/…
 * (Keycloak's old prefix). Try the document's path and fall back once on a 404.
 */
let tokenPaths = ["/realms/invescore/protocol/openid-connect/token", "/auth/realms/invescore/protocol/openid-connect/token"];

const requestToken = async () => {
  for (const [i, path] of tokenPaths.entries()) {
    try {
      const data = await fetchJson<{ access_token?: string; expires_in?: number }>("pocket", `${sso}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: cfg.clientId!,
          client_secret: cfg.clientSecret!,
          grant_type: "client_credentials",
        }),
      });
      if (!data?.access_token) throw new ProviderError("pocket", "Token endpoint returned no access_token");
      if (i > 0) tokenPaths = [path];
      // expires_in is in seconds: 600 in the document.
      return { token: data.access_token, expiresAt: Date.now() + (Number(data.expires_in) || 600) * 1000 };
    } catch (error) {
      if (!(error instanceof ProviderError && error.status === 404) || i === tokenPaths.length - 1) throw error;
    }
  }
  throw new ProviderError("pocket", "No token path");
};

/** A call with the shared token. A 401 means the token was dropped: get a new one and retry once. */
const call = async <T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> => {
  for (let attempt = 0; ; attempt++) {
    const token = await tokens.get(requestToken);
    try {
      return await fetchJson<T>("pocket", `${api}${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      if (attempt === 0 && error instanceof ProviderError && error.status === 401) {
        await tokens.clear(token);
        continue;
      }
      throw error;
    }
  }
};

/**
 * POCKET_TERMINAL_ID, or the merchant's only active terminal. With several terminals the admin has to choose one,
 * since the terminal decides which branch account receives the money.
 */
let terminal: Promise<number> | undefined;
const terminalId = () =>
  (terminal ??= (async () => {
    if (cfg.terminalId) return Number(cfg.terminalId);
    const branches = (await call<Page<{ id: number; name?: string }>>("GET", "/payment-gateway/branch/list")).content ?? [];
    const terminals = [];
    for (const branch of branches) {
      const list = await call<Page<{ id: number; aliasName?: string; status?: boolean }>>(
        "GET",
        `/payment-gateway/terminal/list/${branch.id}`,
      );
      terminals.push(...(list.content ?? []).filter((t) => t.status !== false).map((t) => ({ ...t, branch: branch.name })));
    }
    if (terminals.length === 1) {
      logInfo("payment", "Pocket terminal found", { terminalId: terminals[0].id, branch: terminals[0].branch });
      return terminals[0].id;
    }
    const found = terminals.map((t) => `${t.id} (${t.branch ?? "?"} / ${t.aliasName ?? "?"})`).join(", ");
    throw new ProviderError(
      "pocket",
      terminals.length
        ? `Pocket-д ${terminals.length} терминал байна. POCKET_TERMINAL_ID-д аль нэгийг нь тохируулна уу: ${found}`
        : "Pocket-ийн мерчант бүртгэлд идэвхтэй терминал олдсонгүй. POCKET_TERMINAL_ID тохируулна уу.",
    );
  })().catch((error) => {
    terminal = undefined;
    throw error;
  }));

/**
 * Points Pocket's merchant-wide webhook at this API, checked once per instance: GET /pg/config answers the current
 * address as `host` ("*" while none is set), and it is written only when it differs. Payments work without it,
 * since the order page and the cron ask Pocket, so a failure is only logged.
 */
let webhookChecked = false;
const ensureWebhook = async () => {
  if (webhookChecked || !cfg.setWebhook) return;
  webhookChecked = true;
  const fallBackUrl = `${env.API_PUBLIC_URL.replace(/\/+$/, "")}/payment/pocket/callback`;
  try {
    const current = await call<{ host?: string }>("GET", "/pg/config").catch(() => undefined);
    if (current?.host === fallBackUrl) return;
    await call("POST", "/pg/config", { fallBackUrl });
    logInfo("payment", "Pocket webhook set", { fallBackUrl, previous: current?.host ?? null });
  } catch (error) {
    webhookChecked = false;
    logError("payment", "Could not set the Pocket webhook", error, { fallBackUrl });
  }
};

/** Our payment id without hyphens (32 characters, Pocket's limit), so a webhook or a lost answer leads back to it. */
const orderNumberOf = (paymentId: string) => paymentId.replace(/-/g, "");
const paymentIdOf = (orderNumber: string) =>
  /^[0-9a-f]{32}$/i.test(orderNumber)
    ? orderNumber.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5").toLowerCase()
    : undefined;

/**
 * Pocket's error text: `message` ("Pocket Zero үйлчилгээний хамгийн бага дүнгийн шаардлага хангаагүй.",
 * "order_number already exists.") or, for a malformed request, `detail` ("Invalid request content.").
 */
const reasonOf = (error: unknown) => {
  if (!(error instanceof ProviderError)) return undefined;
  const d = error.detail as { message?: unknown; detail?: unknown; error?: unknown } | string | undefined;
  const text = typeof d === "string" ? d : (d?.message ?? d?.detail ?? d?.error);
  return typeof text === "string" && text ? text.slice(0, 300) : undefined;
};
/** Pocket's Mongolian messages are written for people; English ones are technical and stay with the admin. */
const forCustomer = (text?: string) => (text && /[А-Яа-яӨөҮүЁё]/.test(text) && !/терминал|terminal/i.test(text) ? text : undefined);

const lookup = async (payment: StoredPayment) => {
  const terminalIdValue = await terminalId();
  return payment.providerRef
    ? call<Invoice>("POST", "/v2/invoicing/invoices/invoice-id", { terminalId: terminalIdValue, invoiceId: Number(payment.providerRef) })
    : call<Invoice>("POST", "/v2/invoicing/invoices/order-number", { terminalId: terminalIdValue, orderNumber: orderNumberOf(payment.id) });
};

export const pocket: PaymentProvider = {
  method: "POCKET_ZERO",
  key: "pocket",
  label: "Pocket Zero",
  kind: "loan",
  isEnabled: () => Boolean(cfg.clientId && cfg.clientSecret),
  limits: { min: cfg.minAmount, max: cfg.maxAmount },
  plans: cfg.installments > 1 ? [{ count: cfg.installments, label: `${cfg.installments} хуваах` }] : [],
  waitMinutes: cfg.waitMinutes,
  feeRate: cfg.feeRate,
  pollStatus: true,

  async createPayment(input) {
    await ensureWebhook();
    let data: Created;
    try {
      data = await call<Created>("POST", "/v2/invoicing/generate-invoice", {
        terminalId: await terminalId(),
        amount: input.amount,
        info: input.description.slice(0, 200),
        orderNumber: orderNumberOf(input.paymentId),
        invoiceType: "ZERO",
        channel: "ecommerce",
      });
    } catch (error) {
      const reason = reasonOf(error);
      if (reason && error instanceof ProviderError) {
        throw new ProviderError("pocket", `${error.reason}: ${reason}`, error.detail, error.status, error.status === 400 ? forCustomer(reason) : undefined);
      }
      throw error;
    }
    if (!data?.id) throw new ProviderError("pocket", "generate-invoice returned no id", data);
    return {
      providerRef: String(data.id),
      public: {
        qrText: data.qr,
        deeplink: data.deeplink,
        instructions: "Pocket аппаар QR кодыг уншуулах эсвэл утсан дээрээ “Pocket апп нээх” товчийг дарж Pocket Zero-гоор баталгаажуулна уу.",
      },
      raw: data,
    };
  },

  async checkPayment(payment) {
    const data = await lookup(payment);
    const state = String(data?.state ?? "").toLowerCase();
    if (state === "paid") {
      // amount is a Float at Pocket; a missing or smaller amount is not a payment of this order.
      if (!(Number(data.amount) + 0.5 >= payment.amount)) {
        throw new ProviderError("pocket", `Invoice ${data.id} is paid for ${data.amount}, less than ${payment.amount}`, data);
      }
      return { status: "PAID", providerPaymentId: data.id ? String(data.id) : undefined, raw: data };
    }
    if (FAILED_STATES.includes(state)) return { status: "FAILED", raw: data };
    return { status: "PENDING", raw: data };
  },

  handleCallback(query, body) {
    const b = (body ?? {}) as { invoiceId?: unknown; orderNumber?: unknown; invoiceState?: unknown };
    const orderNumber = typeof b.orderNumber === "string" ? b.orderNumber : undefined;
    const invoiceId = typeof b.invoiceId === "number" || typeof b.invoiceId === "string" ? String(b.invoiceId) : undefined;
    if (b.invoiceState !== undefined) {
      logInfo("payment", "Pocket webhook", { invoiceId, state: STATE_CODES[String(b.invoiceState)] ?? b.invoiceState });
    }
    const fromQuery = typeof query.paymentId === "string" ? query.paymentId : undefined;
    return { paymentId: fromQuery ?? (orderNumber ? paymentIdOf(orderNumber) : undefined), providerRef: invoiceId };
  },

  async refund(payment) {
    const invoice = payment.providerRef ? `${payment.providerRef} дугаартай нэхэмжлэхийн` : "Энэ";
    throw new ManualRefundRequired(
      "Pocket Zero",
      `Pocket-д буцаалтын API байхгүй. ${invoice} төлбөрийг Pocket-ийн мерчант порталаар эсвэл Pocket-тэй холбогдож буцаагаад, буцаасан гэж тэмдэглэнэ үү.`,
    );
  },
};
