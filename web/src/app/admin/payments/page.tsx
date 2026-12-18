"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { btnOutline, input, PageTitle, td, th } from "@/components/admin/AdminShell";
import { MarkRefundedButton } from "@/components/admin/MarkRefundedButton";
import { api } from "@/lib/api";
import { formatDate, formatPrice, orderStatusLabel, paymentMethodLabel, paymentStatusLabel } from "@/lib/format";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/lib/types";

type Row = { method: PaymentMethod; paidCount: number; gross: number; fee: number; refundedCount: number; refundedAmount: number; net: number };
type Item = {
  id: string; orderId: string; method: PaymentMethod; status: PaymentStatus; amount: number; providerRef: string | null;
  createdAt: string; paidAt: string | null;
  order: { orderNumber: string; status?: OrderStatus; phoneNumber?: string };
  refund: { ok: boolean; manual?: boolean; reason: string; error?: string } | null;
};
type Report = { methods: Row[]; needsRefund: Item[]; recent: Item[] };

// Calendar day in Ulaanbaatar (UTC+8, no DST): plain toISOString() gave yesterday before 08:00 local.
const day = (d: Date) => new Date(d.getTime() + 8 * 3600_000).toISOString().slice(0, 10);

export default function PaymentsReportPage() {
  const [from, setFrom] = useState(() => day(new Date(Date.now() - 29 * 86400_000)));
  const [to, setTo] = useState(() => day(new Date()));
  const [data, setData] = useState<Report | null>(null);

  const load = useCallback(() => {
    // Interpret the dates as whole days in Ulaanbaatar time.
    api
      .get<Report>("/payment/report", { params: { from: `${from}T00:00:00+08:00`, to: `${to}T23:59:59+08:00` } })
      .then(({ data }) => setData(data));
  }, [from, to]);
  useEffect(() => { load(); }, [load]);

  const total = data?.methods.reduce((a, m) => ({ gross: a.gross + m.gross, fee: a.fee + m.fee, refunded: a.refunded + m.refundedAmount, net: a.net + m.net }), { gross: 0, fee: 0, refunded: 0, net: 0 });

  return (
    <>
      <PageTitle title="Төлбөрийн тайлан">
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={input} aria-label="Эхлэх огноо" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={input} aria-label="Дуусах огноо" />
        <button onClick={load} className={btnOutline}>Шинэчлэх</button>
      </PageTitle>

      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full min-w-[640px]">
          <thead className="border-b bg-gray-50">
            <tr><th className={th}>Хэрэгсэл</th><th className={th}>Гүйлгээ</th><th className={th}>Нийт орлого</th><th className={th}>Шимтгэл</th><th className={th}>Буцаалт</th><th className={th}>Цэвэр</th></tr>
          </thead>
          <tbody className="divide-y tabular-nums">
            {data?.methods.map((m) => (
              <tr key={m.method}>
                <td className={`${td} font-medium`}>{paymentMethodLabel[m.method]}</td>
                <td className={td}>{m.paidCount}</td>
                <td className={td}>{formatPrice(m.gross)}</td>
                <td className={td}>{formatPrice(m.fee)}</td>
                <td className={td}>{m.refundedCount ? `${formatPrice(m.refundedAmount)} (${m.refundedCount})` : "—"}</td>
                <td className={`${td} font-semibold`}>{formatPrice(m.net)}</td>
              </tr>
            ))}
            {total && (
              <tr className="bg-gray-50 font-semibold">
                <td className={td}>Нийт</td><td className={td} /><td className={td}>{formatPrice(total.gross)}</td><td className={td}>{formatPrice(total.fee)}</td><td className={td}>{formatPrice(total.refunded)}</td><td className={td}>{formatPrice(total.net)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-gray-500">Шимтгэлийг тохируулсан хувиар тооцсон тул банкны хуулгатай тулгаж баталгаажуулна уу.</p>

      {!!data?.needsRefund.length && (
        <section className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-5">
          <h2 className="mb-1 flex items-center gap-2 font-semibold text-amber-900"><AlertTriangle className="size-5" /> Буцаах шаардлагатай төлбөр ({data.needsRefund.length})</h2>
          <p className="mb-3 text-sm text-amber-900">Мөнгө орж ирсэн ч захиалга цуцлагдсан эсвэл давхар төлөгдсөн. Мөнгийг буцаасныхаа дараа &quot;Буцаасан&quot; товчийг дарж тэмдэглэнэ.</p>
          <ul className="space-y-1 text-sm">
            {data.needsRefund.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Link href={`/admin/orders/${p.orderId}`} className="font-medium underline">#{p.order.orderNumber}</Link>
                <span>{paymentMethodLabel[p.method]}</span>
                <span className="tabular-nums">{formatPrice(p.amount)}</span>
                {p.order.phoneNumber && <a href={`tel:${p.order.phoneNumber}`} className="tabular-nums underline">{p.order.phoneNumber}</a>}
                <span className="text-amber-800">
                  {!p.refund ? "Буцаалт хүлээгдэж буй" : p.refund.manual ? (p.refund.error ?? "Гараар буцаах") : `Буцаалт амжилтгүй${p.refund.error ? `: ${p.refund.error}` : ""}`}
                </span>
                <MarkRefundedButton paymentId={p.id} amount={p.amount} onDone={load} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6">
        <h2 className="mb-3 font-semibold">Сүүлийн гүйлгээнүүд</h2>
        <div className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full min-w-[720px]">
            <thead className="border-b bg-gray-50"><tr><th className={th}>Огноо</th><th className={th}>Захиалга</th><th className={th}>Хэрэгсэл</th><th className={th}>Лавлах дугаар</th><th className={th}>Дүн</th><th className={th}>Төлөв</th></tr></thead>
            <tbody className="divide-y">
              {data?.recent.map((p) => (
                <tr key={p.id}>
                  <td className={`${td} whitespace-nowrap text-gray-500`}>{formatDate(p.createdAt)}</td>
                  <td className={td}><Link href={`/admin/orders/${p.orderId}`} className="text-primary-ink hover:underline">#{p.order.orderNumber}</Link>{p.order.status && <div className="text-xs text-gray-500">{orderStatusLabel[p.order.status]}</div>}</td>
                  <td className={td}>{paymentMethodLabel[p.method]}</td>
                  <td className={`${td} font-mono text-xs`}>{p.providerRef ?? "—"}</td>
                  <td className={`${td} tabular-nums`}>{formatPrice(p.amount)}</td>
                  <td className={td}>{paymentStatusLabel[p.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
