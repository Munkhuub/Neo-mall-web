"use client";

import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { btnOutline, btnPrimary, PageTitle } from "@/components/admin/AdminShell";
import { MarkRefundedButton } from "@/components/admin/MarkRefundedButton";
import { StatusBadge } from "@/components/common/StatusBadge";
import { StatusTimeline } from "@/components/order/StatusTimeline";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatPrice, orderStatusFlow, orderStatusLabel, paymentMethodLabel, paymentStatusLabel } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";

type Refund = { paymentId: string; ok: boolean; manual?: boolean; message: string };

export default function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [order, setOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api.get<Order>(`/order/${id}`).then(({ data }) => setOrder(data)), [id]);
  useEffect(() => { load(); }, [load]);

  const setStatus = async (status: OrderStatus) => {
    if (status === "CANCELED" && !confirm("Захиалгыг цуцлах уу? Нөөц буцаж, төлөгдсөн бол төлбөр буцаагдана.")) return;
    setBusy(true);
    try {
      const { data } = await api.patch<{ order: Order; refunds: Refund[] }>(`/order/${id}`, { status });
      setOrder({ ...order!, ...data.order });
      toast.success(`Төлөв: ${orderStatusLabel[status]}`);
      for (const r of data.refunds) {
        if (!r.ok) toast.warning(r.manual ? r.message : `Буцаалт амжилтгүй: ${r.message}`, { duration: 10000 });
      }
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!order) return <Loader2 className="mx-auto mt-20 size-6 animate-spin text-gray-400" />;
  const idx = orderStatusFlow.indexOf(order.status);
  const next = idx >= 1 && idx < orderStatusFlow.length - 1 ? orderStatusFlow[idx + 1] : null;
  const cancellable = !["DELIVERED", "CANCELED"].includes(order.status);

  return (
    <>
      <Link href="/admin/orders" className="mb-3 inline-flex items-center gap-1 text-sm text-gray-500"><ArrowLeft className="size-4" /> Захиалга</Link>
      <PageTitle title={`#${order.orderNumber}`}>
        {next && <button onClick={() => setStatus(next)} disabled={busy} className={btnPrimary}>→ {orderStatusLabel[next]}</button>}
        {cancellable && <button onClick={() => setStatus("CANCELED")} disabled={busy} className={`${btnOutline} text-red-600`}>Цуцлах</button>}
      </PageTitle>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <section className="rounded-xl border bg-white p-5">
            <div className="mb-4 flex items-center justify-between"><StatusBadge status={order.status} /><span className="text-sm text-gray-500">{formatDate(order.createdAt)}</span></div>
            <StatusTimeline status={order.status} />
          </section>
          <section className="rounded-xl border bg-white p-5">
            <h2 className="mb-3 font-semibold">Бараа</h2>
            <table className="w-full text-sm">
              <tbody className="divide-y">
                {order.items.map((i) => (
                  <tr key={i.id}><td className="py-2">{i.name}{i.discountPercent > 0 && <span className="ml-2 text-xs text-green-700">хамт авсан −{i.discountPercent}%</span>}</td><td className="py-2 text-right tabular-nums">{formatPrice(i.price)} × {i.quantity}</td><td className="py-2 text-right font-medium tabular-nums">{formatPrice(i.price * i.quantity)}</td></tr>
                ))}
                <tr><td className="py-2" colSpan={2}>Хүргэлт</td><td className="py-2 text-right tabular-nums">{formatPrice(order.deliveryFee)}</td></tr>
                <tr className="font-bold"><td className="py-2" colSpan={2}>Нийт</td><td className="py-2 text-right tabular-nums">{formatPrice(order.totalPrice)}</td></tr>
              </tbody>
            </table>
          </section>
          <section className="rounded-xl border bg-white p-5">
            <h2 className="mb-3 font-semibold">Төлбөр</h2>
            {order.payments.length ? (
              <table className="w-full text-sm">
                <tbody className="divide-y">
                  {order.payments.map((p) => (
                    <tr key={p.id} className="align-top">
                      <td className="py-2">{paymentMethodLabel[p.method]}</td>
                      <td className="py-2">
                        {paymentStatusLabel[p.status]}
                        {p.error && <p className="text-xs text-red-700">{p.error}</p>}
                        {p.refund && (
                          <p className="text-xs text-amber-800">
                            {p.refund.manual ? (p.refund.error ?? "Гараар буцаана уу.") : `Буцаалт амжилтгүй${p.refund.error ? `: ${p.refund.error}` : ""}`}
                          </p>
                        )}
                        {p.status === "PAID" && (p.refund || order.status === "CANCELED") && (
                          <div className="mt-1"><MarkRefundedButton paymentId={p.id} amount={p.amount} onDone={load} /></div>
                        )}
                        {p.refundedByHand && (
                          <p className="text-xs text-gray-500">
                            Гараар буцаасан ({formatDate(p.refundedByHand.at)}){p.refundedByHand.note ? `: ${p.refundedByHand.note}` : ""}
                          </p>
                        )}
                      </td>
                      <td className="py-2 tabular-nums">{formatPrice(p.amount)}</td>
                      <td className="py-2 text-gray-500">{p.paidAt ? formatDate(p.paidAt) : formatDate(p.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="text-sm text-gray-500">Төлбөрийн оролдлого алга</p>}
          </section>
        </div>
        <aside className="h-fit space-y-3 rounded-xl border bg-white p-5 text-sm">
          <div><p className="text-gray-500">Хэрэглэгч</p><p className="font-medium">{order.user ? order.user.name ?? "—" : `${order.contactName} (зочин)`}</p><p>{order.user?.email ?? order.contactEmail}</p></div>
          <div><p className="text-gray-500">Утас</p><p>{order.phoneNumber}</p></div>
          <div><p className="text-gray-500">Хүргэлт</p><p>{order.deliveryType === "PICKUP" ? "Дэлгүүрээс очиж авна" : order.deliveryAddress}</p></div>
          {order.paidAt && <div><p className="text-gray-500">Төлсөн</p><p>{formatDate(order.paidAt)}</p></div>}
          {order.status === "PENDING_PAYMENT" && <div><p className="text-gray-500">Төлбөрийн хугацаа</p><p>{formatDate(order.expiresAt)}</p></div>}
        </aside>
      </div>
    </>
  );
}
