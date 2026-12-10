import type { PaymentMethod } from "../lib/prisma";

export type CreatePaymentInput = {
  paymentId: string;
  orderNumber: string;
  /** Unique reference for this attempt (some providers reject a reused order number). */
  reference: string;
  amount: number;
  description: string;
  phoneNumber?: string;
  callbackUrl: string;
};

/** What the customer needs to complete the payment; stored in Payment.payload.public. */
export type PublicPaymentData = {
  qrText?: string;
  qrImage?: string;
  deeplink?: string;
  shortUrl?: string;
  urls?: { name: string; description?: string; logo?: string; link: string }[];
  instructions?: string;
};

export type CreatePaymentResult = {
  providerRef: string;
  public: PublicPaymentData;
  raw: unknown;
};

export type CheckPaymentResult = {
  status: "PAID" | "PENDING" | "FAILED";
  /** Provider-side id needed later for refunds (QPay payment_id). */
  providerPaymentId?: string;
  raw: unknown;
};

export type StoredPayment = {
  id: string;
  providerRef: string | null;
  amount: number;
  payload: unknown;
};

export interface PaymentProvider {
  method: PaymentMethod;
  label: string;
  /** Path segment used in /payment/:provider/... */
  key: "qpay" | "storepay" | "pocket";
  isEnabled(): boolean;
  limits: { min: number; max: number };
  /** Number of equal instalments shown to shoppers ("сард ~X₮"); 1 = paid at once. */
  installments: number;
  /** How long an unpaid order stays reserved once this method is chosen. */
  waitMinutes: number;
  feeRate: number;
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  /** Always the source of truth: callbacks only trigger this check. */
  checkPayment(payment: StoredPayment): Promise<CheckPaymentResult>;
  /** Extracts our payment id / provider reference from a callback request. */
  handleCallback(query: Record<string, unknown>, body: unknown): { paymentId?: string; providerRef?: string };
  /** Throws ManualRefundRequired when the provider has no refund API. */
  refund(payment: StoredPayment): Promise<void>;
}

export class ProviderError extends Error {
  constructor(
    public provider: string,
    message: string,
    public detail?: unknown,
  ) {
    super(`${provider}: ${message}`);
  }
}

export class ManualRefundRequired extends Error {
  constructor(provider: string) {
    super(`${provider}: refunds must be made in the provider's merchant portal`);
  }
}

/** Reads JSON, throwing ProviderError on non-2xx. */
export const fetchJson = async <T>(provider: string, url: string, init: RequestInit): Promise<T> => {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
  const text = await res.text();
  let data: unknown = undefined;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = text;
  }
  if (!res.ok) throw new ProviderError(provider, `HTTP ${res.status} on ${new URL(url).pathname}`, data);
  return data as T;
};

/** Small in-memory token cache (per function instance). */
export class TokenCache {
  private token?: string;
  private expiresAt = 0;
  async get(fetchToken: () => Promise<{ token: string; expiresAt: number }>) {
    if (this.token && Date.now() < this.expiresAt - 60_000) return this.token;
    const { token, expiresAt } = await fetchToken();
    this.token = token;
    this.expiresAt = expiresAt;
    return token;
  }
  clear() {
    this.token = undefined;
  }
}

export const callbackQuery = (query: Record<string, unknown>) => {
  const id = query.paymentId;
  return typeof id === "string" ? id : undefined;
};
