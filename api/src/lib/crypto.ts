import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { env } from "../config/env";
import { logError } from "./logger";

// AES-256-GCM for personal data that must not be readable from a database dump (register numbers).
// Format: base64(iv[12] + tag[16] + ciphertext). Losing or changing LOAN_DATA_KEY makes stored values unreadable.
const key = (() => {
  if (!env.LOAN_DATA_KEY) return null;
  const k = Buffer.from(env.LOAN_DATA_KEY, "base64");
  if (k.length === 32) return k;
  logError("config", "LOAN_DATA_KEY must be 32 bytes in base64 (openssl rand -base64 32); loan requests are off");
  return null;
})();

export const canEncrypt = () => key !== null;

export const encrypt = (text: string) => {
  if (!key) throw new Error("LOAN_DATA_KEY is not configured");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
};

/** Null when the key is missing or is not the one the value was encrypted with. */
export const decrypt = (value: string) => {
  if (!key) return null;
  try {
    const raw = Buffer.from(value, "base64");
    const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
};
