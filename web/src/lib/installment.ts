import type { PaymentOption } from "./types";

export type InstallmentOffer = { label: string; installments: number; perPayment: number };

/** BNPL offers whose amount range covers `price`, cheapest instalment first. */
export const installmentOffers = (price: number, methods: PaymentOption[] | null | undefined): InstallmentOffer[] =>
  (methods ?? [])
    .filter((m) => m.installments > 1 && price >= m.min && price <= m.max)
    .map((m) => ({ label: m.label, installments: m.installments, perPayment: Math.ceil(price / m.installments) }))
    .sort((a, b) => a.perPayment - b.perPayment);

export const bestInstallment = (price: number, methods: PaymentOption[] | null | undefined) =>
  installmentOffers(price, methods)[0] ?? null;
