import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { env } from "./config/env";
import { errorHandler, notFoundHandler } from "./middlewares/error";
import { routes } from "./routes";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);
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
