import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { env } from "./config/env";
import { errorHandler, notFoundHandler } from "./middlewares/error";
import { routes } from "./routes";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);
// On Vercel this API is the "api" service behind the site's /api/* rewrite and receives the full path (/api/brand).
// Locally, Next's /api proxy already strips the prefix (/brand). Strip it here too so routes live at the root either way.
app.use((req, _res, next) => {
  if (req.url === "/api" || req.url.startsWith("/api/") || req.url.startsWith("/api?")) req.url = req.url.slice(4) || "/";
  next();
});
// The API only returns JSON (and redirects): nothing in it should be framed, sniffed as HTML or run as script.
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");
  // Personal data (sessions, orders, accounts) must never be stored by a browser or proxy cache.
  if (req.headers.authorization || req.headers["x-order-key"] || req.url.startsWith("/auth")) res.setHeader("Cache-Control", "no-store");
  next();
});
app.use(cors({ origin: env.CLIENT_URLS, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

app.get("/", (_req, res) => {
  res.json({ name: "Neo Mall API", ok: true });
});
app.use(routes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
