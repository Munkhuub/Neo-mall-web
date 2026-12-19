"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { PageTitle } from "@/components/admin/AdminShell";
import { SalesChart } from "@/components/admin/SalesChart";
import { StatusBadge } from "@/components/common/StatusBadge";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

type Summary = {
  today: { sales: number; orders: number };
  month: { sales: number; orders: number };
  ordersByStatus: Partial<Record<OrderStatus, number>>;
  topProducts: { productId: string; name: string; quantity: number }[];
  lowStock: { id: string; name: string; slug: string; stock: number }[];
  lowStockThreshold: number;
  newLoanRequests: number;
  daily: { day: string; sales: number; orders: number }[];
};

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border bg-white p-4">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-xs text-gray-500">{sub}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<Summary | null>(null);
  useEffect(() => {
    api.get<Summary>("/dashboard/summary").then(({ data }) => setData(data));
  }, []);
  if (!data) return <Loader2 className="mx-auto mt-20 size-6 animate-spin text-gray-400" />;

  const statuses: OrderStatus[] = ["PENDING_PAYMENT", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELED"];
  return (
    <>
      <PageTitle title="Хянах самбар" />
      {data.newLoanRequests > 0 && (
        <Link href="/admin/loans" className="mb-4 block rounded-xl border border-primary bg-primary/5 p-4 text-sm font-medium hover:bg-primary/10">
          {data.newLoanRequests} шинэ зээлийн хүсэлт хариу хүлээж байна →
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Өнөөдрийн борлуулалт" value={formatPrice(data.today.sales)} sub={`${data.today.orders} захиалга`} />
        <Tile label="Энэ сарын борлуулалт" value={formatPrice(data.month.sales)} sub={`${data.month.orders} захиалга`} />
        <Tile label="Бэлтгэх захиалга" value={String((data.ordersByStatus.PAID ?? 0) + (data.ordersByStatus.PROCESSING ?? 0))} sub="Төлөгдсөн + бэлтгэгдэж буй" />
        <Tile label="Төлбөр хүлээгдэж буй" value={String(data.ordersByStatus.PENDING_PAYMENT ?? 0)} />
      </div>

      <div className="mt-4 rounded-xl border bg-white p-5">
        <SalesChart daily={data.daily} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="rounded-xl border bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold">Захиалга төлөвөөр</h2>
          <ul className="space-y-2">
            {statuses.map((s) => (
              <li key={s} className="flex items-center justify-between">
                <Link href={`/admin/orders?status=${s}`}><StatusBadge status={s} /></Link>
                <span className="text-sm font-medium tabular-nums">{data.ordersByStatus[s] ?? 0}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-xl border bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold">Их зарагдсан бараа</h2>
          {data.topProducts.length ? (
            <ol className="space-y-2 text-sm">
              {data.topProducts.map((p, i) => (
                <li key={p.productId} className="flex justify-between gap-2">
                  <span className="truncate">{i + 1}. {p.name}</span>
                  <span className="shrink-0 font-medium tabular-nums">{p.quantity} ш</span>
                </li>
              ))}
            </ol>
          ) : <p className="text-sm text-gray-500">Борлуулалт алга</p>}
        </section>
        <section className="rounded-xl border bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold">Нөөц багассан (≤ {data.lowStockThreshold})</h2>
          {data.lowStock.length ? (
            <ul className="space-y-2 text-sm">
              {data.lowStock.map((p) => (
                <li key={p.id} className="flex justify-between gap-2">
                  <span className="truncate">{p.name}</span>
                  <span className={`shrink-0 font-medium tabular-nums ${p.stock === 0 ? "text-red-600" : "text-amber-700"}`}>{p.stock === 0 ? "Дууссан" : `${p.stock} ш`}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-gray-500">Бүх бараа хангалттай</p>}
          <Link href="/admin/inventory" className="mt-3 block text-sm text-primary-ink hover:underline">Нөөц удирдах</Link>
        </section>
      </div>
    </>
  );
}
