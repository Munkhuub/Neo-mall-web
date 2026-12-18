import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { HttpError } from "../lib/http";
import { logError } from "../lib/logger";
import { Prisma } from "../lib/prisma";

export const notFoundHandler = (_req: Request, res: Response) => {
  res.status(404).json({ message: "Endpoint олдсонгүй" });
};

export const errorHandler = (err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ message: err.message, details: err.details });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({ message: "Оролтын өгөгдөл буруу байна", details: err.issues });
    return;
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      res.status(409).json({ message: "Давхардсан утга байна" });
      return;
    }
    if (err.code === "P2025") {
      res.status(404).json({ message: "Олдсонгүй" });
      return;
    }
    if (err.code === "P2003") {
      res.status(409).json({ message: "Холбоотой өгөгдөл байгаа тул үйлдлийг хийх боломжгүй" });
      return;
    }
  }
  if (typeof err === "object" && err !== null && (err as { type?: string }).type === "entity.too.large") {
    res.status(413).json({ message: "Хүсэлт хэт том байна" });
    return;
  }
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ message: "JSON буруу байна" });
    return;
  }
  const area = req.path.startsWith("/payment") ? "payment" : req.path.startsWith("/order") ? "order" : "http";
  logError(area, `Unhandled error on ${req.method} ${req.path}`, err);
  res.status(500).json({ message: "Серверийн алдаа гарлаа" });
};
