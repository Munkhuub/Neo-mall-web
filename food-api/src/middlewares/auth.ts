import type { NextFunction, Request, Response } from "express";
import { forbidden, unauthorized } from "../lib/http";
import { verifyAccessToken } from "../lib/tokens";
import type { UserRole } from "../lib/prisma";

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: UserRole };
    }
  }
}

const readToken = (req: Request) => {
  const header = req.headers.authorization;
  if (!header) return null;
  return header.startsWith("Bearer ") ? header.slice(7) : header;
};

/** Sets req.user when a valid token is present; never rejects. */
export const optionalAuth = (req: Request, _res: Response, next: NextFunction) => {
  const token = readToken(req);
  if (token) {
    try {
      const { sub, role } = verifyAccessToken(token);
      req.user = { id: sub, role };
    } catch {
      // Treat an invalid token as anonymous on public routes.
    }
  }
  next();
};

export const authenticate = (req: Request, _res: Response, next: NextFunction) => {
  const token = readToken(req);
  if (!token) throw unauthorized();
  try {
    const { sub, role } = verifyAccessToken(token);
    req.user = { id: sub, role };
  } catch {
    throw unauthorized("Токен хүчингүй эсвэл хугацаа дууссан");
  }
  next();
};

export const requireAdmin = [
  authenticate,
  (req: Request, _res: Response, next: NextFunction) => {
    if (req.user?.role !== "ADMIN") throw forbidden();
    next();
  },
];

export const isAdmin = (req: Request) => req.user?.role === "ADMIN";

/** The authenticated user. Only call behind `authenticate`. */
export const currentUser = (req: Request) => {
  if (!req.user) throw unauthorized();
  return req.user;
};
