"use client";

import { useEffect, useState } from "react";
import { input, PageTitle, td, th } from "@/components/admin/AdminShell";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Paged, User } from "@/lib/types";

type Row = User & { _count: { orders: number } };

export default function UsersPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<Row> | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      api.get<Paged<Row>>("/user", { params: { search: search || undefined, page } }).then(({ data }) => setData(data));
    }, 250);
    return () => clearTimeout(t);
  }, [search, page]);

  return (
    <>
      <PageTitle title="Хэрэглэгч" />
      <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Имэйл, нэр, утас…" className={`${input} mb-4 w-72`} />
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full min-w-[640px]">
          <thead className="border-b bg-gray-50"><tr><th className={th}>Имэйл</th><th className={th}>Нэр</th><th className={th}>Утас</th><th className={th}>Эрх</th><th className={th}>Захиалга</th><th className={th}>Бүртгүүлсэн</th></tr></thead>
          <tbody className="divide-y">
            {data?.items.map((u) => (
              <tr key={u.id}>
                <td className={td}>{u.email}{!u.isVerified && <span className="ml-2 rounded bg-amber-100 px-1.5 text-xs text-amber-800">баталгаажаагүй</span>}</td>
                <td className={td}>{u.name ?? "—"}</td>
                <td className={td}>{u.phoneNumber}</td>
                <td className={td}>{u.role === "ADMIN" ? <b>Админ</b> : "Хэрэглэгч"}</td>
                <td className={`${td} tabular-nums`}>{u._count.orders}</td>
                <td className={`${td} text-gray-500`}>{formatDate(u.createdAt, false)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data && data.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-end gap-2 text-sm">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded border bg-white px-3 py-1 disabled:opacity-40">Өмнөх</button>
          <span>{page} / {data.totalPages}</span>
          <button disabled={page >= data.totalPages} onClick={() => setPage(page + 1)} className="rounded border bg-white px-3 py-1 disabled:opacity-40">Дараах</button>
        </div>
      )}
    </>
  );
}
