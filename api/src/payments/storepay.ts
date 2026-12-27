// Storepay: the customer pays in instalments through the Storepay app. Storepay's logo guide asks merchants never
// to call it a loan ("зээл") and not to show it together with lenders, since it is a split-payment service.
//
// Follows Storepay's merchant API guide v3.0 (2025): an OAuth token, an invoice (/merchant/loan) sent to the
// customer's phone, a check by invoice number or by our request id, and a cancellation request for a confirmed
// invoice (/merchant/loanChange) that Storepay approves. Storepay calls the callback URL with `id=<invoice number>`
// once the customer confirms; the check API stays the source of truth.
import { env } from "../config/env";
import { logError } from "../lib/logger";
import {
  fetchJson,
  ManualRefundRequired,
  parsePlans,
  PaymentProvider,
  ProviderError,
  TokenCache,
  type StoredPayment,
} from "./types";

const cfg = env.storepay;
const authUrl = cfg.authUrl.replace(/\/+$/, "");
const baseUrl = cfg.baseUrl.replace(/\/+$/, "");
const tokens = new TokenCache(`storepay:${cfg.appUsername}@${authUrl}`);

type Message = { code?: string | null; text?: string | null };
/** The invoice as the check APIs describe it. */
type Invoice = { loanId?: number; status?: string; amount?: string | number; isExist?: boolean; isConfirmed?: boolean };
type Reply<T> = { value?: T; data?: Invoice; msgList?: Message[]; status?: string };

const succeeded = (reply: Reply<unknown> | undefined) => String(reply?.status).toLowerCase() === "success";

/** Storepay's explanation from msgList. The sentence sits in `code` (its example has `text: null`). */
const messageOf = (reply: Reply<unknown> | undefined) =>
  (reply?.msgList ?? [])
    .map((m) => [m.code, m.text].filter(Boolean).join(" "))
    .filter(Boolean)
    .join(" ")
    .slice(0, 300) || undefined;

const failure = (what: string, reply: Reply<unknown> | undefined) =>
  new ProviderError("storepay", `${what}: ${messageOf(reply) ?? `status ${reply?.status ?? "?"}`}`, reply);

const token = () =>
  tokens.get(async () => {
    // The sheet's "App username" goes in the URL, its "Basic username" in the Basic header.
    const url = new URL(`${authUrl}/oauth/token`);
    url.searchParams.set("grant_type", "password");
    url.searchParams.set("username", cfg.appUsername!);
    url.searchParams.set("password", cfg.appPassword!);
    const basic = Buffer.from(`${cfg.basicUsername}:${cfg.basicPassword}`).toString("base64");
    const data = await fetchJson<{ access_token?: string; expires_in?: number }>("storepay", url.toString(), {
      method: "POST",
      headers: { Authorization: `Basic ${basic}` },
    });
    if (!data?.access_token) throw new ProviderError("storepay", "oauth/token returned no access_token");
    // expires_in is in seconds: 7200 (2 hours) in the guide.
    return { token: data.access_token, expiresAt: Date.now() + (Number(data.expires_in) || 7200) * 1000 };
  });

/** A call with the shared token. A 401 means Storepay dropped it: get a new one and retry once. */
const call = async <T>(path: string, body?: unknown): Promise<Reply<T>> => {
  const send = (bearer: string) =>
    fetchJson<Reply<T>>("storepay", `${baseUrl}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { Authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  const bearer = await token();
  try {
    return await send(bearer);
  } catch (error) {
    if (!(error instanceof ProviderError && error.status === 401)) throw error;
    await tokens.clear(bearer);
    return send(await token());
  }
};

/** Storepay wants the 8-digit local number. */
const localPhone = (phone: string) => phone.replace(/\D/g, "").replace(/^976(?=\d{8}$)/, "");

/** A confirmed invoice must still cover the order: a merchant can lower an invoice's amount through loanChange. */
const covers = (invoice: Invoice | undefined, payment: StoredPayment) => {
  const amount = Number(invoice?.amount);
  if (invoice?.amount == null || Number.isNaN(amount) || amount >= payment.amount) return true;
  logError("payment", "Storepay invoice confirmed for less than the payment", undefined, {
    paymentId: payment.id,
    amount,
    expected: payment.amount,
  });
  return false;
};

export const storepay: PaymentProvider = {
  method: "STOREPAY",
  key: "storepay",
  label: "Storepay",
  isEnabled: () =>
    Boolean(cfg.appUsername && cfg.appPassword && cfg.basicUsername && cfg.basicPassword && cfg.storeId),
  limits: { min: cfg.minAmount, max: cfg.maxAmount },
  kind: "split",
  plans: parsePlans(cfg.plans),
  waitMinutes: cfg.waitMinutes,
  feeRate: cfg.feeRate,
  pollStatus: true,

  async createPayment(input) {
    const mobileNumber = localPhone(input.phoneNumber ?? "");
    if (!mobileNumber) throw new ProviderError("storepay", "no phone number");
    const reply = await call<number | string>("/merchant/loan", {
      storeId: cfg.storeId,
      mobileNumber,
      description: input.description,
      amount: String(input.amount),
      callbackUrl: input.callbackUrl,
      // Finds the invoice later (checkRequest) even if this call's answer never arrives.
      requestId: input.paymentId,
    });
    if (!succeeded(reply) || reply.value == null || reply.value === "") {
      // Storepay explains a refusal (no limit yet, an unpaid first purchase…) in words meant for the customer.
      const message = messageOf(reply);
      throw new ProviderError("storepay", `loan: ${message ?? `status ${reply?.status ?? "?"}`}`, reply, undefined, message);
    }
    return {
      providerRef: String(reply.value),
      public: {
        instructions: `Нэхэмжлэх ${mobileNumber} дугаарын Storepay аппад илгээгдлээ. Аппаа нээж баталгаажуулна уу.`,
      },
      raw: reply,
    };
  },

  async checkPayment(payment) {
    if (!payment.providerRef) {
      // The invoice call failed or timed out, but Storepay may have made the invoice: find it by our request id.
      const reply = await call<Invoice>(`/merchant/loan/checkRequest/${encodeURIComponent(payment.id)}`);
      if (!succeeded(reply)) throw failure("checkRequest", reply);
      const invoice = reply.value;
      return {
        status: invoice?.isConfirmed === true && covers(reply.data, payment) ? "PAID" : "PENDING",
        providerPaymentId: invoice?.loanId != null ? String(invoice.loanId) : undefined,
        raw: reply,
      };
    }
    const reply = await call<boolean>(`/merchant/loan/check/${encodeURIComponent(payment.providerRef)}`);
    if (!succeeded(reply)) throw failure("check", reply);
    return { status: reply.value === true && covers(reply.data, payment) ? "PAID" : "PENDING", raw: reply };
  },

  // Storepay appends `id=<invoice number>` to our URL. Added with a second "?", it would land inside paymentId.
  handleCallback(query) {
    const raw = typeof query.paymentId === "string" ? query.paymentId : "";
    const id = typeof query.id === "string" ? query.id : raw.match(/[?&]id=([^&]+)/)?.[1];
    return { paymentId: raw.match(/^[0-9a-f-]{36}/i)?.[0], providerRef: id };
  },

  // There is no direct refund: the merchant asks Storepay to cancel the confirmed invoice (loanChange type 2),
  // and Storepay approves the request. The admin marks the payment refunded once it has.
  async refund(payment) {
    const loanId = Number(payment.providerRef ?? (payment.payload as { providerPaymentId?: string } | null)?.providerPaymentId);
    if (!Number.isInteger(loanId) || loanId <= 0) {
      throw new ManualRefundRequired("storepay", "Storepay-ийн мерчант порталаас нэхэмжлэхийг цуцлуулна уу.");
    }
    const reply = await call("/merchant/loanChange", { changeTypeId: 2, loanId, reason: "Neo Mall: төлбөр буцаах", amount: payment.amount });
    if (!succeeded(reply)) throw failure("loanChange", reply);
    throw new ManualRefundRequired(
      "storepay",
      `Storepay-д ${loanId} дугаартай нэхэмжлэхийг цуцлах хүсэлт илгээсэн. Storepay баталсны дараа буцаасан гэж тэмдэглэнэ үү.`,
    );
  },
};
