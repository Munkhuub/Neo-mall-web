import "server-only";

const API_URL = process.env.API_URL ?? "http://localhost:4000";

/** Server-side GET with ISR caching. Returns null on 404. */
export async function apiGet<T>(path: string, revalidate = 60): Promise<T | null> {
  const res = await fetch(`${API_URL}${path}`, { next: { revalidate } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${res.status} for ${path}`);
  return res.json() as Promise<T>;
}

/** Payment methods, limits and delivery fee; never fails the page. */
export const getPaymentConfig = () =>
  apiGet<import("./types").PaymentConfig>("/payment/methods", 300).catch(() => null);
