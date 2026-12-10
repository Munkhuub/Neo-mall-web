import type { OrderStatus, PaymentMethod, PaymentStatus } from "./types";

/** 2499000 → "2,499,000₮" */
export const formatPrice = (amount: number) => `${Math.round(amount).toLocaleString("en-US")}₮`;

export const formatDate = (iso: string | Date, withTime = true) =>
  new Date(iso).toLocaleString("mn-MN", {
    timeZone: "Asia/Ulaanbaatar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });

export const orderStatusLabel: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Төлбөр хүлээгдэж буй",
  PAID: "Төлбөр төлөгдсөн",
  PROCESSING: "Бэлтгэгдэж байна",
  SHIPPED: "Хүргэлтэд гарсан",
  DELIVERED: "Хүргэгдсэн",
  CANCELED: "Цуцлагдсан",
};

export const orderStatusClass: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "bg-amber-100 text-amber-800",
  PAID: "bg-blue-100 text-blue-800",
  PROCESSING: "bg-indigo-100 text-indigo-800",
  SHIPPED: "bg-violet-100 text-violet-800",
  DELIVERED: "bg-green-100 text-green-800",
  CANCELED: "bg-gray-200 text-gray-700",
};

export const orderStatusFlow: OrderStatus[] = ["PENDING_PAYMENT", "PAID", "PROCESSING", "SHIPPED", "DELIVERED"];

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  QPAY: "QPay",
  STOREPAY: "StorePay",
  POCKET_ZERO: "Pocket Zero",
};

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  PENDING: "Хүлээгдэж буй",
  PAID: "Төлөгдсөн",
  FAILED: "Амжилтгүй",
  EXPIRED: "Хугацаа дууссан",
  REFUNDED: "Буцаагдсан",
};

export const discountPercent = (price: number, salePrice: number | null) =>
  salePrice ? Math.round(((price - salePrice) / price) * 100) : 0;

export const UB_DISTRICTS = [
  "Багануур",
  "Багахангай",
  "Баянгол",
  "Баянзүрх",
  "Налайх",
  "Сонгинохайрхан",
  "Сүхбаатар",
  "Хан-Уул",
  "Чингэлтэй",
];
