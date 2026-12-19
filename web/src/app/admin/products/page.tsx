"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { btnPrimary, input, PageTitle, td, th } from "@/components/admin/AdminShell";
import { api, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import type { Category, Paged, Product } from "@/lib/types";

export default function AdminProductsPage() {
  const [data, setData] = useState<Paged<Product> | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    api
      .get<Paged<Product>>("/product", { params: { includeInactive: 1, search: search || undefined, category: category || undefined, page, limit: 20 } })
      .then(({ data }) => setData(data));
  }, [search, category, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);
  useEffect(() => {
    api.get<Category[]>("/category").then(({ data }) => setCategories(data));
  }, []);

  const toggle = async (p: Product) => {
    try {
      await api.patch(`/product/${p.id}`, { isActive: !p.isActive });
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const remove = async (p: Product) => {
    if (!confirm(`"${p.name}"-г бүр мөсөн устгах уу? Захиалгын түүхэнд нэр, үнэ нь хадгалагдана.`)) return;
    try {
      await api.delete(`/product/${p.id}`);
      toast.success("Устгалаа");
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <>
      <PageTitle title="Бүтээгдэхүүн">
        <Link href="/admin/products/new" className={btnPrimary}><Plus className="size-4" /> Нэмэх</Link>
      </PageTitle>
      <div className="mb-4 flex flex-wrap gap-2">
        <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Нэр, загвар, брэнд…" className={`${input} w-64`} />
        <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className={input}>
          <option value="">Бүх ангилал</option>
          {categories.map((c) => <option key={c.id} value={c.slug}>{c.parentId ? "— " : ""}{c.name}</option>)}
        </select>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full min-w-[760px]">
          <thead className="border-b bg-gray-50">
            <tr><th className={th}>Бараа</th><th className={th}>Ангилал</th><th className={th}>Үнэ</th><th className={th}>Нөөц</th><th className={th}>Төлөв</th><th className={th} /></tr>
          </thead>
          <tbody className="divide-y">
            {data?.items.map((p) => (
              <tr key={p.id} className={p.isActive ? "" : "bg-gray-50 text-gray-500"}>
                <td className={td}>
                  <div className="flex items-center gap-3">
                    <div className="relative size-10 shrink-0 rounded bg-gray-100">{p.images[0] && <Image src={p.images[0]} alt="" fill sizes="40px" className="object-contain" />}</div>
                    <div>
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-gray-500">{[p.brand.name, p.model, p.storage, p.color].filter(Boolean).join(" · ")}</div>
                    </div>
                  </div>
                </td>
                <td className={td}>{p.category.name}</td>
                <td className={td}>
                  {formatPrice(p.finalPrice)}
                  {p.salePrice && <div className="text-xs text-gray-400 line-through">{formatPrice(p.price)}</div>}
                </td>
                <td className={`${td} tabular-nums ${p.stock === 0 ? "text-red-600" : ""}`}>{p.stock}</td>
                <td className={td}>{p.isActive ? <span className="text-green-700">Идэвхтэй</span> : "Идэвхгүй"}</td>
                <td className={`${td} whitespace-nowrap text-right`}>
                  <Link href={`/admin/products/${p.id}`} aria-label="Засах" className="inline-grid size-8 place-items-center rounded hover:bg-gray-100"><Pencil className="size-4" /></Link>
                  <button onClick={() => toggle(p)} aria-label={p.isActive ? "Идэвхгүй болгох" : "Идэвхжүүлэх"} className="inline-grid size-8 place-items-center rounded hover:bg-gray-100">
                    {p.isActive ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                  <button onClick={() => remove(p)} aria-label="Устгах" className="inline-grid size-8 place-items-center rounded text-red-600 hover:bg-red-50"><Trash2 className="size-4" /></button>
                </td>
              </tr>
            ))}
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
