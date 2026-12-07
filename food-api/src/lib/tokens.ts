import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { UserRole } from "./prisma";

export type AccessPayload = { sub: string; role: UserRole };

export const ACCESS_TTL = "15m";
export const REFRESH_TTL_DAYS = 30;

export const signAccessToken = (payload: AccessPayload) =>
  jwt.sign({ role: payload.role }, env.JWT_SECRET, { subject: payload.sub, expiresIn: ACCESS_TTL });

export const verifyAccessToken = (token: string): AccessPayload => {
  const decoded = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
  if (decoded.purpose) throw new Error("Wrong token type");
  return { sub: decoded.sub as string, role: decoded.role as UserRole };
};

export const signRefreshToken = (userId: string) =>
  jwt.sign({ purpose: "refresh" }, env.JWT_REFRESH_SECRET, {
    subject: userId,
    expiresIn: `${REFRESH_TTL_DAYS}d`,
  });

export const verifyRefreshToken = (token: string) => {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as jwt.JwtPayload;
  if (decoded.purpose !== "refresh") throw new Error("Wrong token type");
  return decoded.sub as string;
};

export const signEmailVerifyToken = (userId: string) =>
  jwt.sign({ purpose: "verify-email" }, env.JWT_SECRET, { subject: userId, expiresIn: "24h" });

export const verifyEmailVerifyToken = (token: string) => {
  const decoded = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
  if (decoded.purpose !== "verify-email") throw new Error("Wrong token type");
  return decoded.sub as string;
};

// Reset tokens are signed with the current password hash mixed into the secret,
// so a link stops working once it has been used (the hash changes) or after 15 minutes.
const resetSecret = (passwordHash: string) => `${env.JWT_SECRET}:${passwordHash}`;

export const signResetToken = (userId: string, passwordHash: string) =>
  jwt.sign({ purpose: "reset-password" }, resetSecret(passwordHash), { subject: userId, expiresIn: "15m" });

/** Reads the user id without verifying, so the caller can load the hash and then verify. */
export const peekTokenSubject = (token: string): string | null => {
  const decoded = jwt.decode(token) as jwt.JwtPayload | null;
  return typeof decoded?.sub === "string" ? decoded.sub : null;
};

export const verifyResetToken = (token: string, passwordHash: string) => {
  const decoded = jwt.verify(token, resetSecret(passwordHash)) as jwt.JwtPayload;
  if (decoded.purpose !== "reset-password") throw new Error("Wrong token type");
  return decoded.sub as string;
};
