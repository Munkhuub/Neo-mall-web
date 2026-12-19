import nodemailer from "nodemailer";
import { clientUrl, env } from "../config/env";
import { formatMnt } from "./format";
import { logError, logInfo } from "./logger";

const transporter = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    })
  : null;

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const layout = (title: string, body: string) => `
<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#111">
  <h2 style="color:#1d4ed8">Neo Mall</h2>
  <h3>${escapeHtml(title)}</h3>
  ${body}
  <p style="color:#666;font-size:12px;margin-top:32px">Энэ имэйлийг Neo Mall автоматаар илгээв.</p>
</div>`;

const button = (href: string, label: string) =>
  `<p><a href="${href}" style="display:inline-block;background:#1d4ed8;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">${escapeHtml(label)}</a></p>
   <p style="font-size:12px;color:#666">Товч ажиллахгүй бол энэ холбоосыг хуулна уу: ${href}</p>`;

/** Sends an email. Without SMTP settings (local dev) the message is logged instead. Never throws. */
export const sendMail = async (to: string, subject: string, html: string) => {
  if (!transporter) {
    logInfo("email", "SMTP not configured; email not sent", { to, subject, html });
    return;
  }
  try {
    await transporter.sendMail({ from: env.MAIL_FROM, to, subject, html });
  } catch (error) {
    logError("email", "Failed to send email", error, { to, subject });
  }
};

export const sendVerifyEmail = (to: string, token: string) => {
  const link = `${env.API_PUBLIC_URL}/auth/verify-email?token=${encodeURIComponent(token)}`;
  return sendMail(
    to,
    "Бүртгэлээ баталгаажуулна уу",
    layout("Бүртгэл баталгаажуулах", `<p>Neo Mall-д бүртгүүлсэнд баярлалаа. Доорх товчийг дарж бүртгэлээ идэвхжүүлнэ үү. Холбоос 24 цагийн дараа хүчингүй болно.</p>${button(link, "Бүртгэл баталгаажуулах")}`),
  );
};

export const sendResetPasswordEmail = (to: string, token: string) => {
  const link = `${clientUrl}/reset-password?token=${encodeURIComponent(token)}`;
  return sendMail(
    to,
    "Нууц үг сэргээх",
    layout("Нууц үг сэргээх", `<p>Нууц үг сэргээх хүсэлт ирлээ. Холбоос 15 минутын дотор, нэг удаа хүчинтэй.</p>${button(link, "Шинэ нууц үг тохируулах")}<p>Хэрэв та хүсэлт илгээгээгүй бол энэ имэйлийг үл тоомсорлоно уу.</p>`),
  );
};

type OrderMail = {
  id: string;
  orderNumber: string;
  totalPrice: number;
  deliveryFee: number;
  items: { name: string; price: number; quantity: number }[];
};

/** `orderKey` lets a guest open the order from the email without an account. */
export const sendOrderPaidEmail = (to: string, order: OrderMail, orderKey?: string) => {
  const rows = order.items
    .map(
      (i) =>
        `<tr><td style="padding:4px 0">${escapeHtml(i.name)} × ${i.quantity}</td><td style="text-align:right">${formatMnt(i.price * i.quantity)}</td></tr>`,
    )
    .join("");
  return sendMail(
    to,
    `Захиалга ${order.orderNumber} төлөгдлөө`,
    layout(
      `Таны захиалга ${order.orderNumber} амжилттай төлөгдлөө`,
      `<table style="width:100%;border-collapse:collapse">${rows}
        <tr><td style="padding:4px 0">Хүргэлт</td><td style="text-align:right">${formatMnt(order.deliveryFee)}</td></tr>
        <tr><td style="padding:8px 0;font-weight:bold">Нийт</td><td style="text-align:right;font-weight:bold">${formatMnt(order.totalPrice)}</td></tr>
      </table>${button(`${clientUrl}/orders/${order.id}${orderKey ? `?key=${encodeURIComponent(orderKey)}` : ""}`, "Захиалга харах")}`,
    ),
  );
};
