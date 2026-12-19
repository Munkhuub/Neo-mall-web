import type { LoanOffer } from "./types";

/**
 * Equal monthly payments (annuity) on what is left after the down payment. An estimate:
 * the lender's own contract decides the real amount.
 */
export const loanPayment = (price: number, offer: Pick<LoanOffer, "months" | "monthlyRateBp" | "downPaymentPercent">) => {
  const downPayment = Math.round((price * offer.downPaymentPercent) / 100);
  const principal = price - downPayment;
  const r = offer.monthlyRateBp / 10_000;
  const monthly = r === 0 ? principal / offer.months : (principal * r) / (1 - (1 + r) ** -offer.months);
  return { downPayment, monthly: Math.ceil(monthly) };
};

export const offersFor = (price: number, offers: LoanOffer[]) =>
  offers
    .filter((o) => price >= o.minAmount && (o.maxAmount === null || price <= o.maxAmount))
    .map((offer) => ({ offer, ...loanPayment(price, offer) }))
    .sort((a, b) => a.offer.sortOrder - b.offer.sortOrder || a.monthly - b.monthly);

export const ratePercent = (bp: number) => `${bp / 100}%`;
