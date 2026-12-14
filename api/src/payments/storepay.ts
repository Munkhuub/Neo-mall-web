// StorePay BNPL.
// There is no public documentation; endpoints follow the open-source
// github.com/Fibocloud/payment-sdks/storepay client. Confirm them, the meaning of
// the loan-check `value` (true = confirmed) and the callback payload with StorePay
// before going live. StorePay has no refund API in that client: refunds go through
// the StorePay merchant portal.
import { env } from "../config/env";
import {
  callbackQuery,
  fetchJson,
  ManualRefundRequired,
  PaymentProvider,
  ProviderError,
  TokenCache,
} from "./types";

const cfg = env.storepay;
const tokens = new TokenCache(`storepay:${cfg.appUsername}@${cfg.authUrl}`);

type StorepayResponse<T> = { value: T; status: string; msgList?: { code: string; text: string }[] };

const authHeader = async () => {
  const token = await tokens.get(async () => {
    const url = new URL(`${cfg.authUrl}/oauth/token`);
    url.searchParams.set("grant_type", "password");
    url.searchParams.set("username", cfg.appUsername!);
    url.searchParams.set("password", cfg.appPassword!);
    const basic = Buffer.from(`${cfg.username}:${cfg.password}`).toString("base64");
    const data = await fetchJson<{ access_token: string; expires_in: number }>("storepay", url.toString(), {
      method: "POST",
      headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/json" },
    });
    return { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  });
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
};

const unwrap = <T>(data: StorepayResponse<T>): T => {
  if (data?.status !== "Success") {
    const msg = data?.msgList?.[0];
    throw new ProviderError("storepay", msg ? `${msg.code} - ${msg.text}` : `status ${data?.status}`, data);
  }
  return data.value;
};

const normalizePhone = (phone: string) => phone.replace(/\D/g, "").replace(/^976/, "");

/** Amount the customer can currently borrow (TDD: shown before choosing StorePay). */
export const storepayPossibleAmount = async (phoneNumber: string): Promise<number> => {
  const data = await fetchJson<StorepayResponse<number>>("storepay", `${cfg.baseUrl}/user/possibleAmount`, {
    method: "POST",
    headers: await authHeader(),
    body: JSON.stringify({ mobileNumber: normalizePhone(phoneNumber) }),
  });
  return Number(unwrap(data)) || 0;
};

export const storepay: PaymentProvider = {
  method: "STOREPAY",
  key: "storepay",
  label: "StorePay",
  isEnabled: () =>
    Boolean(cfg.authUrl && cfg.baseUrl && cfg.appUsername && cfg.username && cfg.storeId),
  limits: { min: cfg.minAmount, max: cfg.maxAmount },
  installments: cfg.installments,
  waitMinutes: cfg.waitMinutes,
  feeRate: cfg.feeRate,
  pollStatus: true,

  async createPayment(input) {
    if (!input.phoneNumber) throw new ProviderError("storepay", "Phone number is required");
    const possible = await storepayPossibleAmount(input.phoneNumber);
    if (possible < input.amount) {
      throw new ProviderError("storepay", `Insufficient StorePay limit (${possible})`, { possible });
    }
    const data = await fetchJson<StorepayResponse<number | string>>("storepay", `${cfg.baseUrl}/merchant/loan`, {
      method: "POST",
      headers: await authHeader(),
      body: JSON.stringify({
        storeId: cfg.storeId,
        mobileNumber: normalizePhone(input.phoneNumber),
        description: input.description,
        amount: input.amount.toFixed(2),
        callbackUrl: input.callbackUrl,
      }),
    });
    const loanId = String(unwrap(data));
    return {
      providerRef: loanId,
      public: {
        instructions: "StorePay аппликейшнд орж зээлийн хүсэлтээ баталгаажуулна уу.",
      },
      raw: data,
    };
  },

  async checkPayment(payment) {
    if (!payment.providerRef) return { status: "PENDING", raw: null };
    const data = await fetchJson<StorepayResponse<boolean>>(
      "storepay",
      `${cfg.baseUrl}/merchant/loan/check/${encodeURIComponent(payment.providerRef)}`,
      { method: "GET", headers: await authHeader() },
    );
    return { status: unwrap(data) === true ? "PAID" : "PENDING", raw: data };
  },

  handleCallback(query) {
    return { paymentId: callbackQuery(query) };
  },

  async refund() {
    throw new ManualRefundRequired("StorePay");
  },
};
