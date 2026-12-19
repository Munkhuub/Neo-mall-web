"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Quote } from "@/lib/types";
import { cartSubtotal, type CartItem } from "@/stores/cart";

/**
 * The cart priced by the API, "buy together" discounts included, so what the customer sees is what the
 * order will cost. `quote` is null until it arrives; `subtotal` falls back to the cart's own prices.
 */
export function useQuote(items: CartItem[], enabled = true) {
  const key = items.map((i) => `${i.productId}:${i.quantity}`).join(",");
  const [result, setResult] = useState<{ key: string; quote: Quote } | null>(null);
  useEffect(() => {
    if (!enabled || !key) return;
    const abort = new AbortController();
    const t = setTimeout(() => {
      const lines = key.split(",").map((l) => ({ productId: l.split(":")[0], quantity: Number(l.split(":")[1]) }));
      api
        .post<Quote>("/order/quote", { items: lines }, { signal: abort.signal })
        .then(({ data }) => setResult({ key, quote: data }))
        .catch(() => {});
    }, 150);
    return () => {
      clearTimeout(t);
      abort.abort();
    };
  }, [key, enabled]);
  const quote = result?.key === key ? result.quote : null;
  return { quote, subtotal: quote?.subtotal ?? cartSubtotal(items), discount: quote?.discount ?? 0 };
}

/** What one cart line costs after its discount, and the best percent it earned. */
export const lineTotal = (quote: Quote | null, item: CartItem) => {
  const lines = quote?.lines.filter((l) => l.productId === item.productId) ?? [];
  const full = item.price * item.quantity;
  if (!lines.length) return { total: full, full, percent: 0 };
  return { total: lines.reduce((s, l) => s + l.price * l.quantity, 0), full, percent: Math.max(...lines.map((l) => l.discountPercent)) };
};
