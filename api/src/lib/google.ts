import { createPublicKey, type KeyObject } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { unauthorized } from "./http";

/**
 * Verifies a "Sign in with Google" ID token (the `credential` Google Identity Services hands the page)
 * against Google's published keys, so no Google library is needed. Keys are cached as long as Google's
 * Cache-Control allows and fetched again when a token names a key we don't have (Google rotates them).
 */
const CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
let keys = new Map<string, KeyObject>();
let keysUntil = 0;

const loadKeys = async () => {
  const res = await fetch(CERTS_URL);
  if (!res.ok) throw new Error(`Google certs: HTTP ${res.status}`);
  const body = (await res.json()) as { keys: (Record<string, string> & { kid: string })[] };
  keys = new Map(body.keys.map((k) => [k.kid, createPublicKey({ key: k, format: "jwk" })]));
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get("cache-control") ?? "")?.[1] ?? 3600);
  keysUntil = Date.now() + maxAge * 1000;
};

const keyFor = async (kid: string) => {
  if (!keys.has(kid) || Date.now() > keysUntil) await loadKeys();
  return keys.get(kid);
};

export type GoogleProfile = { sub: string; email: string; name?: string };

export const verifyGoogleIdToken = async (token: string): Promise<GoogleProfile> => {
  const clientId = env.GOOGLE_CLIENT_ID;
  if (!clientId) throw unauthorized("Google-ээр нэвтрэх тохируулагдаагүй байна");
  const kid = jwt.decode(token, { complete: true })?.header.kid;
  const key = kid ? await keyFor(kid) : undefined;
  if (!key) throw unauthorized("Google-ийн баталгаажуулалт хүчингүй байна");
  let claims: jwt.JwtPayload;
  try {
    claims = jwt.verify(token, key, {
      algorithms: ["RS256"],
      audience: clientId,
      issuer: ["https://accounts.google.com", "accounts.google.com"],
    }) as jwt.JwtPayload;
  } catch {
    throw unauthorized("Google-ийн баталгаажуулалт хүчингүй эсвэл хугацаа дууссан байна");
  }
  // Only an address Google has confirmed may sign in to (or create) the account that uses it.
  if (typeof claims.email !== "string" || (claims.email_verified !== true && claims.email_verified !== "true") || typeof claims.sub !== "string") {
    throw unauthorized("Google бүртгэлийн имэйл баталгаажаагүй байна");
  }
  return { sub: claims.sub, email: claims.email.trim().toLowerCase(), name: typeof claims.name === "string" ? claims.name : undefined };
};
