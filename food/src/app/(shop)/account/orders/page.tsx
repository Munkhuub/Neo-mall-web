"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Loader2, Package } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { RequireAuth } from "@/components/common/RequireAuth";
import { StatusBadge } from "@/components/common/StatusBadge";
import { AccountNav } from "@/components/layout/AccountNav";
import { api } from "@/lib/api";
import { formatDate, formatPrice } from "@/lib/format";
import type { Order, Paged } from "@/lib/types";

function OrderList() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<Order> | null>(null);

  useEffect(() => {
    api.get<Paged<Order>>("/order/me", { params: { page } }).then(({ data }) => setData(data));
  }, [page]);

  if (!data) return <Loader2 className="mx-auto size-6 animate-spin text-gray-400" />;
  if (!data.items.length) return <EmptyState icon={Package} title="Захиалга алга" action={{ href: "/products", label: "Дэлгүүр хэсэх" }} />;

  return (
    <div className="space-y-3">
      {data.items.map((o) => (
        <Link key={o.id} href={`/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 hover:border-primary">
          <div>
            <p className="font-semibold">#{o.orderNumber}</p>
            <p className="text-xs text-gray-500">{formatDate(o.createdAt)} · {o.items.length} төрлийн бараа</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="font-semibold">{formatPrice(o.totalPrice)}</span>
            <StatusBadge status={o.status} />
          </div>
        </Link>
      ))}
      {data.totalPages > 1 && (
        <div className="flex justify-center gap-2 pt-2">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-md border bg-white px-3 py-1.5 text-sm disabled:opacity-40">Өмнөх</button>
          <span className="px-2 py-1.5 text-sm">{page} / {data.totalPages}</span>
          <button disabled={page >= data.totalPages} onClick={() => setPage(page + 1)} className="rounded-md border bg-white px-3 py-1.5 text-sm disabled:opacity-40">Дараах</button>
        </div>
      )}
    </div>
  );
}

export default function MyOrdersPage() {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Миний захиалга</h1>
      <AccountNav />
      <RequireAuth>
        <OrderList />
      </RequireAuth>
    </div>
  );
}
