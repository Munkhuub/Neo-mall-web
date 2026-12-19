"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { btnPrimary, input, PageTitle, td, th } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/common/StatusBadge";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatPrice, orderStatusLabel, paymentMethodLabel } from "@/lib/format";
import type { Order, OrderStatus, Paged } from "@/lib/types";

const STATUSES: OrderStatus[] = ["PENDING_PAYMENT", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELED"];
const SETTABLE: OrderStatus[] = ["PROCESSING", "SHIPPED", "DELIVERED", "CANCELED"];

function Orders() {
  const params = useSearchParams();
  const [status, setStatus] = useState<string>(params.get("status") ?? "");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<Order> | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulk, setBulk] = useState<OrderStatus | "">("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api
      .get<Paged<Order>>("/order", { params: { status: status || undefined, search: search || undefined, page } })
      .then(({ data }) => {
        setData(data);
        setSelected(new Set());
      });
  }, [status, search, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const applyBulk = async () => {
    if (!bulk || !selected.size) return;
    if (bulk === "CANCELED" && !confirm(`${selected.size} захиалгыг цуцлах уу? Төлөгдсөн бол төлбөрийг буцаана.`)) return;
    setBusy(true);
    try {
      const { data } = await api.patch("/order/bulk-status", { orderIds: [...selected], status: bulk });
      const failed = data.results.filter((r: { ok: boolean }) => !r.ok);
      toast[failed.length ? "warning" : "success"](`${data.updated} захиалга шинэчлэгдлээ${failed.length ? `, ${failed.length} амжилтгүй: ${failed[0].message}` : ""}`);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageTitle title="Захиалга" />
      <div className="mb-3 flex flex-wrap gap-1">
        {["", ...STATUSES].map((s) => (
          <button
            key={s}
            onClick={() => { setStatus(s); setPage(1); }}
            className={`rounded-full px-3 py-1.5 text-sm ${status === s ? "bg-primary text-primary-foreground" : "border bg-white"}`}
          >
            {s ? orderStatusLabel[s as OrderStatus] : "Бүгд"}
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Захиалгын дугаар, утас, имэйл…" className={`${input} w-72`} />
        <div className="ml-auto flex items-center gap-2">
          <span className="text-sm text-gray-500">{selected.size} сонгосон</span>
          <select value={bulk} onChange={(e) => setBulk(e.target.value as OrderStatus)} className={input} aria-label="Олноор нь төлөв өөрчлөх">
            <option value="">Төлөв сонгох…</option>
            {SETTABLE.map((s) => <option key={s} value={s}>{orderStatusLabel[s]}</option>)}
          </select>
          <button onClick={applyBulk} disabled={!bulk || !selected.size || busy} className={btnPrimary}>Хэрэгжүүлэх</button>
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full min-w-[860px]">
          <thead className="border-b bg-gray-50">
            <tr>
              <th className={th}>
                <input
                  type="checkbox"
                  aria-label="Бүгдийг сонгох"
                  checked={!!data?.items.length && selected.size === data.items.length}
                  onChange={(e) => setSelected(e.target.checked ? new Set(data?.items.map((o) => o.id)) : new Set())}
                />
              </th>
              <th className={th}>Дугаар</th><th className={th}>Огноо</th><th className={th}>Хэрэглэгч</th><th className={th}>Хүргэлт</th><th className={th}>Төлбөр</th><th className={th}>Дүн</th><th className={th}>Төлөв</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data?.items.map((o) => {
              const paid = o.payments.find((p) => p.status === "PAID");
              return (
                <tr key={o.id} className={selected.has(o.id) ? "bg-primary/5" : ""}>
                  <td className={td}><input type="checkbox" aria-label={`${o.orderNumber} сонгох`} checked={selected.has(o.id)} onChange={() => toggle(o.id)} /></td>
                  <td className={td}><Link href={`/admin/orders/${o.id}`} className="font-medium text-primary-ink hover:underline">{o.orderNumber}</Link></td>
                  <td className={`${td} whitespace-nowrap text-gray-500`}>{formatDate(o.createdAt)}</td>
                  <td className={td}>{o.user ? o.user.name || o.user.email : <>{o.contactName} <span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">Зочин</span></>}<div className="text-xs text-gray-500">{o.phoneNumber}</div></td>
                  <td className={td}>{o.deliveryType === "PICKUP" ? "Очиж авна" : "Хүргэлт"}</td>
                  <td className={td}>{paid ? paymentMethodLabel[paid.method] : "—"}</td>
                  <td className={`${td} tabular-nums`}>{formatPrice(o.totalPrice)}</td>
                  <td className={td}><StatusBadge status={o.status} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {data && data.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2 text-sm">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded border bg-white px-3 py-1 disabled:opacity-40">Өмнөх</button>
          <span>{page} / {data.totalPages} ({data.total})</span>
          <button disabled={page >= data.totalPages} onClick={() => setPage(page + 1)} className="rounded border bg-white px-3 py-1 disabled:opacity-40">Дараах</button>
        </div>
      )}
    </>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense>
      <Orders />
    </Suspense>
  );
}
