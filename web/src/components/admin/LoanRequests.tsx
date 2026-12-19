"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Eye, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { input, td, th } from "@/components/admin/AdminShell";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { LoanRequest, LoanRequestStatus, Paged } from "@/lib/types";

const STATUS: Record<LoanRequestStatus, string> = { NEW: "Шинэ", CONTACTED: "Холбогдсон", APPROVED: "Зөвшөөрсөн", REJECTED: "Татгалзсан" };

/** Hidden until asked for; the API logs who looked. */
function Register({ id }: { id: string }) {
  const [value, setValue] = useState<string | null>(null);
  if (value) return <span className="font-medium tabular-nums">{value}</span>;
  const show = async () => {
    try {
      setValue((await api.get<{ registerNumber: string }>(`/loan/requests/${id}/register`)).data.registerNumber);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  return <button onClick={show} className="inline-flex items-center gap-1 text-primary-ink hover:underline"><Eye className="size-4" /> Харах</button>;
}

export function LoanRequests() {
  const [data, setData] = useState<Paged<LoanRequest> | null>(null);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    api
      .get<Paged<LoanRequest>>("/loan/requests", { params: { status: status || undefined, search: search || undefined, page } })
      .then(({ data }) => setData(data))
      .catch((e) => toast.error(errorMessage(e)));
  }, [status, search, page]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const update = async (r: LoanRequest, body: { status?: LoanRequestStatus; adminNote?: string | null }) => {
    try {
      await api.patch(`/loan/requests/${r.id}`, body);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const remove = async (r: LoanRequest) => {
    if (!confirm(`"${r.name}"-н хүсэлт, хувийн мэдээллийг бүр мөсөн устгах уу?`)) return;
    try {
      await api.delete(`/loan/requests/${r.id}`);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Нэр, утас…" className={`${input} w-56`} />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Төлөв" className={input}>
          <option value="">Бүх төлөв</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full min-w-[980px]">
          <thead className="border-b bg-gray-50">
            <tr><th className={th}>Огноо</th><th className={th}>Хүсэлт гаргагч</th><th className={th}>Регистр</th><th className={th}>Бүтээгдэхүүн</th><th className={th}>Нөхцөл</th><th className={th}>Төлөв</th><th className={th}>Тэмдэглэл</th><th className={th} /></tr>
          </thead>
          <tbody className="divide-y">
            {data?.items.map((r) => (
              <tr key={r.id} className="align-top">
                <td className={`${td} whitespace-nowrap text-gray-500`}>{formatDate(r.createdAt)}</td>
                <td className={td}><div className="font-medium">{r.name}</div><a href={`tel:${r.phoneNumber}`} className="text-primary-ink">{r.phoneNumber}</a></td>
                <td className={`${td} whitespace-nowrap`}><Register id={r.id} /></td>
                <td className={`${td} max-w-64`}>
                  <span className="whitespace-pre-line break-words">{r.productText}</span>
                  {r.product && <Link href={`/products/${r.product.slug}`} target="_blank" className="block text-xs text-primary-ink hover:underline">Барааг нээх</Link>}
                </td>
                <td className={td}>{r.offer ? `${r.offer.lender}, ${r.offer.months} сар` : "—"}</td>
                <td className={td}>
                  <select value={r.status} onChange={(e) => update(r, { status: e.target.value as LoanRequestStatus })} aria-label={`${r.name}: төлөв`} className={input}>
                    {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </td>
                <td className={td}>
                  <input
                    defaultValue={r.adminNote ?? ""}
                    maxLength={1000}
                    aria-label={`${r.name}: тэмдэглэл`}
                    onBlur={(e) => e.target.value !== (r.adminNote ?? "") && update(r, { adminNote: e.target.value || null })}
                    className={`${input} w-44`}
                  />
                </td>
                <td className={td}><button onClick={() => remove(r)} aria-label={`${r.name}: устгах`} className="grid size-8 place-items-center rounded text-red-600 hover:bg-red-50"><Trash2 className="size-4" /></button></td>
              </tr>
            ))}
            {data?.items.length === 0 && <tr><td colSpan={8} className={`${td} py-8 text-center text-gray-500`}>Хүсэлт алга</td></tr>}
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
