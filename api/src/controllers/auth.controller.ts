import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Request, Response } from "express";
import { z } from "zod";
import { clientUrl, env } from "../config/env";
import { badRequest, forbidden, parse, unauthorized } from "../lib/http";
import { verifyGoogleIdToken } from "../lib/google";
import { sendResetPasswordEmail, sendVerifyEmail } from "../lib/mailer";
import { prisma } from "../lib/prisma";
import {
  passwordFingerprint,
  peekTokenSubject,
  REFRESH_TTL_DAYS,
  signAccessToken,
  signEmailVerifyToken,
  signRefreshToken,
  signResetToken,
  verifyEmailVerifyToken,
  verifyRefreshToken,
  verifyResetToken,
} from "../lib/tokens";

export const REFRESH_COOKIE = "nm_refresh";

const password = z.string().min(8, "Нууц үг хамгийн багадаа 8 тэмдэгт").max(72);
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(\+?976)?[0-9]{8}$/, "Утасны дугаар 8 оронтой байна");

export const publicUser = <T extends { password?: string }>(user: T) => {
  const { password: _omit, ...rest } = user;
  return rest;
};

// A real bcrypt hash of a random value: signing in with an unknown email still runs one bcrypt
// comparison, so response times don't reveal which emails have accounts.
const DUMMY_HASH = "$2b$10$Slk2gjS3c0yBvWtBz5THFuwVOf/5d.qwn28GmWDdFOQxgAzrrGsPC";

const setRefreshCookie = (res: Response, user: { id: string; password: string }) => {
  res.cookie(REFRESH_COOKIE, signRefreshToken(user.id, user.password), {
    httpOnly: true,
    secure: env.isProduction,
    // Only the site's own pages read this cookie (through /api), so no cross-site request ever needs it.
    sameSite: "strict",
    path: "/",
    maxAge: REFRESH_TTL_DAYS * 24 * 3600 * 1000,
  });
};

export const signUp = async (req: Request, res: Response) => {
  const body = parse(
    z.object({
      email: z.email("Имэйл буруу байна").trim().toLowerCase(),
      phoneNumber: phoneSchema,
      password,
      name: z.string().trim().max(100).optional(),
    }),
    req.body,
  );
  const exists = await prisma.user.findUnique({ where: { email: body.email } });
  if (exists) throw badRequest("Энэ имэйлээр бүртгэл үүссэн байна");
  const verify = env.REQUIRE_EMAIL_VERIFICATION;
  const user = await prisma.user.create({
    data: { ...body, password: await bcrypt.hash(body.password, 10), isVerified: !verify },
  });
  if (!verify) {
    res.status(201).json({ message: "Бүртгэл үүслээ. Нэвтэрнэ үү.", verificationRequired: false, user: publicUser(user) });
    return;
  }
  await sendVerifyEmail(user.email, signEmailVerifyToken(user.id));
  res.status(201).json({
    message: "Бүртгэл үүслээ. Имэйлээ шалгаж бүртгэлээ баталгаажуулна уу.",
    verificationRequired: true,
    user: publicUser(user),
  });
};

export const resendVerification = async (req: Request, res: Response) => {
  const { email } = parse(z.object({ email: z.email().trim().toLowerCase() }), req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  if (user && !user.isVerified) await sendVerifyEmail(user.email, signEmailVerifyToken(user.id));
  res.json({ message: "Баталгаажуулах имэйл илгээлээ" });
};

export const verifyEmail = async (req: Request, res: Response) => {
  const token = String(req.query.token ?? "");
  try {
    const userId = verifyEmailVerifyToken(token);
    await prisma.user.update({ where: { id: userId }, data: { isVerified: true } });
    res.redirect(`${clientUrl}/signin?verified=1`);
  } catch {
    res.redirect(`${clientUrl}/signin?verified=0`);
  }
};

export const signIn = async (req: Request, res: Response) => {
  const body = parse(z.object({ email: z.email().trim().toLowerCase(), password: z.string() }), req.body);
  const user = await prisma.user.findUnique({ where: { email: body.email } });
  const passwordOk = await bcrypt.compare(body.password, user?.password ?? DUMMY_HASH);
  if (!user || !passwordOk) {
    throw unauthorized("Имэйл эсвэл нууц үг буруу байна");
  }
  if (!user.isVerified && env.REQUIRE_EMAIL_VERIFICATION) throw forbidden("Имэйл хаягаа баталгаажуулна уу");
  setRefreshCookie(res, user);
  res.json({ accessToken: signAccessToken({ sub: user.id, role: user.role }), user: publicUser(user) });
};

/**
 * "Sign in with Google": the page sends the ID token Google gave it. Google has confirmed the email, so
 * an account with that email is signed in (and marked verified), and a new one is created otherwise.
 * A new account gets a random password nobody knows; "Нууц үгээ мартсан" sets a real one. Its phone stays
 * empty until the user adds it (checkout asks for a phone on every order anyway).
 */
export const googleSignIn = async (req: Request, res: Response) => {
  const { credential } = parse(z.object({ credential: z.string().min(20).max(4096) }), req.body);
  const google = await verifyGoogleIdToken(credential);
  let user = await prisma.user.findUnique({ where: { email: google.email } });
  if (!user) {
    user = await prisma.user
      .create({
        data: {
          email: google.email,
          name: google.name?.slice(0, 100),
          phoneNumber: "",
          password: await bcrypt.hash(randomBytes(32).toString("base64url"), 10),
          isVerified: true,
        },
      })
      // Two clicks at once: the other request created it.
      .catch(async () => prisma.user.findUniqueOrThrow({ where: { email: google.email } }));
  } else if (!user.isVerified) {
    user = await prisma.user.update({ where: { id: user.id }, data: { isVerified: true } });
  }
  setRefreshCookie(res, user);
  res.json({ accessToken: signAccessToken({ sub: user.id, role: user.role }), user: publicUser(user) });
};

/**
 * Every page asks this on load. A visitor without a valid session gets 200 with nulls rather than 401,
 * so guests don't see a failed request in the browser console on every page.
 */
export const refresh = async (req: Request, res: Response) => {
  const guest = () => res.json({ accessToken: null, user: null });
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) return guest();
  let claims: ReturnType<typeof verifyRefreshToken>;
  try {
    claims = verifyRefreshToken(token);
  } catch {
    res.clearCookie(REFRESH_COOKIE, { path: "/" });
    return guest();
  }
  const user = await prisma.user.findUnique({ where: { id: claims.userId } });
  // A token issued before the last password change (or before fingerprints existed) no longer counts.
  if (!user || claims.pv !== passwordFingerprint(user.password)) {
    res.clearCookie(REFRESH_COOKIE, { path: "/" });
    return guest();
  }
  setRefreshCookie(res, user); // sliding session
  res.json({ accessToken: signAccessToken({ sub: user.id, role: user.role }), user: publicUser(user) });
};

export const signOut = async (_req: Request, res: Response) => {
  res.clearCookie(REFRESH_COOKIE, { path: "/" });
  res.json({ ok: true });
};

export const resetPasswordRequest = async (req: Request, res: Response) => {
  const { email } = parse(z.object({ email: z.email().trim().toLowerCase() }), req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  if (user) await sendResetPasswordEmail(user.email, signResetToken(user.id, user.password));
  // Same answer whether or not the email exists.
  res.json({ message: "Хэрэв бүртгэл байгаа бол сэргээх холбоос илгээгдлээ" });
};

const userFromResetToken = async (token: string) => {
  const userId = peekTokenSubject(token);
  const user = userId ? await prisma.user.findUnique({ where: { id: userId } }) : null;
  if (!user) throw badRequest("Холбоос хүчингүй эсвэл хугацаа дууссан");
  try {
    verifyResetToken(token, user.password);
  } catch {
    throw badRequest("Холбоос хүчингүй эсвэл хугацаа дууссан");
  }
  return user;
};

export const verifyResetPasswordRequest = async (req: Request, res: Response) => {
  const user = await userFromResetToken(String(req.query.token ?? ""));
  res.json({ valid: true, email: user.email });
};

export const resetPassword = async (req: Request, res: Response) => {
  const body = parse(z.object({ token: z.string(), password }), req.body);
  const user = await userFromResetToken(body.token);
  await prisma.user.update({
    where: { id: user.id },
    // Clicking the reset link also proves the email address.
    data: { password: await bcrypt.hash(body.password, 10), isVerified: true },
  });
  res.json({ message: "Нууц үг шинэчлэгдлээ" });
};
