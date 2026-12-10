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
