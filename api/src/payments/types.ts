import { logError } from "../lib/logger";
import { prisma, type PaymentMethod } from "../lib/prisma";

export type CreatePaymentInput = {
  paymentId: string;
  orderNumber: string;
  /** Unique reference for this attempt, letters and digits only (QPay rejects reused numbers and asks for no special characters). */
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
  /**
   * Whether the order page's polling may ask the provider for the status. QPay forbids checking
   * constantly and reports payments through its callback, so it is checked only on the callback,
   * the customer's "Төлбөр шалгах" button and the final check before an order expires.
   */
  pollStatus: boolean;
  /** Exact plain-text body the provider requires in reply to its callback (QPay: HTTP 200 "SUCCESS"). */
  callbackReply?: string;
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
    /** What went wrong, without the "qpay: " prefix that `message` carries for the logs. Admins see this. */
    public reason: string,
    public detail?: unknown,
    /** HTTP status of the provider's response, when there was one. */
    public status?: number,
  ) {
    super(`${provider}: ${reason}`);
  }
}

/** The money has to go back outside the provider's API. The message (Mongolian) tells the admin how. */
export class ManualRefundRequired extends Error {
  constructor(
    public provider: string,
    message = "Төлбөрийг үйлчилгээ үзүүлэгчийн мерчант порталаар гараар буцаана уу.",
  ) {
    super(message);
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
  if (!res.ok) throw new ProviderError(provider, `HTTP ${res.status} on ${new URL(url).pathname}`, data, res.status);
  return data as T;
};

/** A token counts as usable until a minute before it expires. */
const isFresh = (expiresAt: number) => Date.now() < expiresAt - 60_000;

/**
 * Access-token cache shared by every API instance through the ProviderToken table, so a provider
 * gets one token request per validity period instead of one per cold start (QPay asks for this).
 * A warm instance answers from memory, and concurrent misses on one instance share a single request.
 */
export class TokenCache {
  private token?: string;
  private expiresAt = 0;
  private pending?: Promise<string>;

  /** `key` names the provider account, e.g. "qpay:<client id>@<base url>". */
  constructor(private readonly key: string) {}

  get(fetchToken: () => Promise<{ token: string; expiresAt: number }>): Promise<string> {
    if (this.token && isFresh(this.expiresAt)) return Promise.resolve(this.token);
    this.pending ??= this.load(fetchToken).finally(() => {
      this.pending = undefined;
    });
    return this.pending;
  }

  /** Forgets a token the provider rejected, unless another instance has already replaced it. */
  async clear(rejected: string) {
    if (this.token === rejected) {
      this.token = undefined;
      this.expiresAt = 0;
    }
    await prisma.providerToken.deleteMany({ where: { key: this.key, token: rejected } }).catch(() => {});
  }

  private async load(fetchToken: () => Promise<{ token: string; expiresAt: number }>) {
    // A database hiccup must not block payments: fall back to asking the provider.
    const stored = await prisma.providerToken.findUnique({ where: { key: this.key } }).catch(() => null);
    if (stored && isFresh(stored.expiresAt.getTime())) return this.remember(stored.token, stored.expiresAt.getTime());

    const { token, expiresAt } = await fetchToken();
    const data = { token, expiresAt: new Date(expiresAt) };
    await prisma.providerToken
      .upsert({ where: { key: this.key }, create: { key: this.key, ...data }, update: data })
      .catch((error) => logError("payment", "Could not store provider token", error, { key: this.key }));
    return this.remember(token, expiresAt);
  }

  private remember(token: string, expiresAt: number) {
    this.token = token;
    this.expiresAt = expiresAt;
    return token;
  }
}

export const callbackQuery = (query: Record<string, unknown>) => {
  const id = query.paymentId;
  return typeof id === "string" ? id : undefined;
};
