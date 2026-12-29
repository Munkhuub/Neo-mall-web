import { formatPrice } from "./format";
import type { InstallmentPlan, PaymentOption } from "./types";

/** A maximum this high means the method sets no cap of its own (QPay, Storepay: Storepay checks each customer's limit). */
const NO_CAP = 100_000_000;
/** "100,000₮ – 10,000,000₮", or "100,000₮-өөс дээш" for a method with no cap. Reads before "дүнтэй". */
export const amountRange = (m: PaymentOption) =>
  m.max >= NO_CAP ? `${formatPrice(m.min)}-өөс дээш` : `${formatPrice(m.min)} – ${formatPrice(m.max)}`;

/** A method's split plans; none for QPay (or from an API that predates plans). */
export const plansOf = (m: PaymentOption): InstallmentPlan[] => m.plans ?? [];
/** direct, split or loan; an API that predates `kind` is read from the plans. */
export const kindOf = (m: PaymentOption) => m.kind ?? (plansOf(m).length > 0 ? "split" : "direct");
/** Split-payment services (Storepay). Storepay's logo guide keeps them apart from credit (`isLoan`). */
export const isSplit = (m: PaymentOption) => kindOf(m) === "split";
/** Credit bought through a provider's app (Pocket Zero), shown with loans and leases. */
export const isLoan = (m: PaymentOption) => kindOf(m) === "loan";

export type InstallmentOffer = { label: string; plan: string; count: number; perPayment: number };

/** Every split plan whose method covers `price`, smallest payment first. */
export const installmentOffers = (price: number, methods: PaymentOption[] | null | undefined): InstallmentOffer[] =>
  (methods ?? [])
    .filter((m) => price >= m.min && price <= m.max)
    .flatMap((m) => plansOf(m).map((p) => ({ label: m.label, plan: p.label, count: p.count, perPayment: Math.ceil(price / p.count) })))
    .sort((a, b) => a.perPayment - b.perPayment);

export const bestInstallment = (price: number, methods: PaymentOption[] | null | undefined) =>
  installmentOffers(price, methods)[0] ?? null;

/** The smallest single payment a method's plans come to, or null for a method paid at once. */
export const smallestPayment = (m: PaymentOption, amount: number) => {
  const most = Math.max(0, ...plansOf(m).map((p) => p.count));
  return most > 1 ? Math.ceil(amount / most) : null;
};
