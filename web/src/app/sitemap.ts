import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";
import { apiGet } from "@/lib/server-api";
import type { Category, Paged, Product } from "@/lib/types";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = SITE_URL;
  const [categories, products] = await Promise.all([
    apiGet<Category[]>("/category", 3600).catch(() => null),
    apiGet<Paged<Product>>("/product?variants=all&limit=100", 3600).catch(() => null),
  ]);
  const entries: MetadataRoute.Sitemap = [{ url: site, changeFrequency: "daily", priority: 1 }];
  for (const c of categories ?? []) entries.push({ url: `${site}/products?category=${c.slug}`, changeFrequency: "daily" });
  // First 100 products; page through /product for larger catalogs.
  for (const p of products?.items ?? []) entries.push({ url: `${site}/products/${p.slug}`, lastModified: p.createdAt });
  return entries;
}
