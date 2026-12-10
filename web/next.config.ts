import type { NextConfig } from "next";
import path from "node:path";

const API_URL = process.env.API_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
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
