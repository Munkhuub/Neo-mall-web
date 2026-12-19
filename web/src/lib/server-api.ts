import "server-only";

/**
 * Base URL of the API for server-side fetches.
 * - Vercel runtime: the "api" service binding injects API_URL (see the root vercel.json). Don't set it by hand there.
 * - Vercel build: bindings don't resolve during `next build`, so prerendering reads the live production site.
 *   On the very first deploy that fails, pages render empty and ISR refills them once the API is up.
 * - Local: API_URL from web/.env (http://localhost:4000).
 */
function apiBase() {
  if (process.env.API_URL) return process.env.API_URL.replace(/\/+$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:4000";
}

/** Server-side GET with ISR caching. Returns null on 404. */
export async function apiGet<T>(path: string, revalidate = 60): Promise<T | null> {
  // Always under /api: that reaches the API service through the site's rewrite as well as directly
  // (the API strips the prefix, so http://localhost:4000/api/brand works too).
  const res = await fetch(`${apiBase()}/api${path}`, { next: { revalidate } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${res.status} for ${path}`);
  return res.json() as Promise<T>;
}

/** Lenders' terms set in the admin; never fails the page. */
export const getLoanConfig = () => apiGet<import("./types").LoanConfig>("/loan/offers", 60).catch(() => null);

/** Payment methods, limits and delivery fee; never fails the page. */
export const getPaymentConfig = () =>
  apiGet<import("./types").PaymentConfig>("/payment/methods", 300).catch(() => null);
