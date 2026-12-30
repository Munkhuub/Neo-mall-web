import type { NextConfig } from "next";
import path from "node:path";

const API_URL = process.env.API_URL ?? "http://localhost:4000";
const dev = process.env.NODE_ENV !== "production";
// Vercel's comment toolbar on preview deployments loads from vercel.live.
const preview = process.env.VERCEL_ENV === "preview" ? " https://vercel.live" : "";

// What a page may load. Scripts and connections stay on this site (plus the Cloudinary upload API used by
// /admin); images may come from any https host because product photos are pasted as URLs. The page can't be
// framed by another site (clickjacking) and forms can only post here. Google's sign-in button (accounts.google.com/gsi)
// loads its script, styles and an iframe.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""} https://accounts.google.com/gsi/client${preview}`,
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://api.cloudinary.com https://accounts.google.com/gsi/${dev ? " ws:" : ""}${preview}`,
  `frame-src 'self' https://accounts.google.com/gsi/${preview}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  // Vercel always serves https; a local production build runs on plain http and must not be upgraded.
  ...(process.env.VERCEL ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
];
// same-origin everywhere, except the pages with Google's button: its popup must be able to answer the page.
const coop = (value: string) => [{ key: "Cross-Origin-Opener-Policy", value }];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    // When two entries set the same header for a path, the later one wins.
    return [
      { source: "/:path*", headers: [...securityHeaders, ...coop("same-origin")] },
      { source: "/(signin|signup)", headers: coop("same-origin-allow-popups") },
    ];
  },
  // This app lives in a subfolder of the repo; keep Next from picking a parent lockfile as the root.
  outputFileTracingRoot: path.join(__dirname),
  // The browser talks to the API through /api on this domain, so the refresh-token cookie is first-party.
  // On Vercel the root vercel.json routes /api/* to the "api" service before Next sees it; this proxy is for local dev.
  async rewrites() {
    if (process.env.VERCEL) return [];
    return [{ source: "/api/:path*", destination: `${API_URL}/:path*` }];
  },
  // Cloudinary resizes and compresses images (f_auto,q_auto), not Vercel.
  images: { loader: "custom", loaderFile: "./src/lib/image-loader.ts" },
};

export default nextConfig;
