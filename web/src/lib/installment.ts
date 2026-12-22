import type { InstallmentPlan, PaymentOption } from "./types";

/** A method's split plans; none for QPay (or from an API that predates plans). */
export const plansOf = (m: PaymentOption): InstallmentPlan[] => m.plans ?? [];
export const isSplit = (m: PaymentOption) => plansOf(m).length > 0;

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
