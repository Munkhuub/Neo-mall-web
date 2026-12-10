import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  const site = SITE_URL;
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/checkout", "/orders", "/cart"] },
    sitemap: `${site}/sitemap.xml`,
  };
}
