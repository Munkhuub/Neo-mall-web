import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { UserRole } from "./prisma";

export type AccessPayload = { sub: string; role: UserRole };

export const ACCESS_TTL = "15m";
export const REFRESH_TTL_DAYS = 30;

// Only HS256 is ever issued; verifying with a fixed list rejects "none" and algorithm-confusion tokens.
const verifyOptions: jwt.VerifyOptions = { algorithms: ["HS256"] };

export const signAccessToken = (payload: AccessPayload) =>
  jwt.sign({ role: payload.role }, env.JWT_SECRET, { subject: payload.sub, expiresIn: ACCESS_TTL });

export const verifyAccessToken = (token: string): AccessPayload => {
  const decoded = jwt.verify(token, env.JWT_SECRET, verifyOptions) as jwt.JwtPayload;
  if (decoded.purpose) throw new Error("Wrong token type");
  return { sub: decoded.sub as string, role: decoded.role as UserRole };
};

/**
 * A short fingerprint of the password hash goes into each refresh token, so changing or resetting
 * the password signs the account out everywhere (a stolen session cookie stops working).
 */
export const passwordFingerprint = (passwordHash: string) =>
  createHash("sha256").update(passwordHash).digest("base64url").slice(0, 16);

export const signRefreshToken = (userId: string, passwordHash: string) =>
  jwt.sign({ purpose: "refresh", pv: passwordFingerprint(passwordHash) }, env.JWT_REFRESH_SECRET, {
    subject: userId,
    expiresIn: `${REFRESH_TTL_DAYS}d`,
  });

/** Returns the user id and the password fingerprint the token was issued for. */
export const verifyRefreshToken = (token: string) => {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, verifyOptions) as jwt.JwtPayload;
  if (decoded.purpose !== "refresh") throw new Error("Wrong token type");
  return { userId: decoded.sub as string, pv: typeof decoded.pv === "string" ? decoded.pv : null };
};

/** Opens one guest order without an account; sent back in the X-Order-Key header and in email links. */
export const signOrderKey = (orderId: string) =>
  jwt.sign({ purpose: "order" }, env.JWT_SECRET, { subject: orderId, expiresIn: "180d" });

export const verifyOrderKey = (key: string, orderId: string) => {
  try {
    const decoded = jwt.verify(key, env.JWT_SECRET, verifyOptions) as jwt.JwtPayload;
    return decoded.purpose === "order" && decoded.sub === orderId;
  } catch {
    return false;
  }
};

export const signEmailVerifyToken = (userId: string) =>
  jwt.sign({ purpose: "verify-email" }, env.JWT_SECRET, { subject: userId, expiresIn: "24h" });

export const verifyEmailVerifyToken = (token: string) => {
  const decoded = jwt.verify(token, env.JWT_SECRET, verifyOptions) as jwt.JwtPayload;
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
  const decoded = jwt.verify(token, resetSecret(passwordHash), verifyOptions) as jwt.JwtPayload;
  if (decoded.purpose !== "reset-password") throw new Error("Wrong token type");
  return decoded.sub as string;
};
