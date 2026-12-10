"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { input, PageTitle, td, th } from "@/components/admin/AdminShell";
import { api, errorMessage } from "@/lib/api";
import type { Paged, Product } from "@/lib/types";

function StockRow({ product, onSaved }: { product: Product; onSaved: () => void }) {
  const [value, setValue] = useState(String(product.stock));
  const [saving, setSaving] = useState(false);
  const dirty = value !== String(product.stock);
  const save = async () => {
    const stock = Number(value);
    if (!Number.isInteger(stock) || stock < 0) return toast.error("Нөөц 0 эсвэл түүнээс их бүхэл тоо байна");
    setSaving(true);
    try {
      await api.patch(`/product/${product.id}`, { stock });
      toast.success(`${product.name}: ${stock} ш`);
      onSaved();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <tr>
      <td className={td}><Link href={`/admin/products/${product.id}`} className="font-medium hover:text-primary-ink">{product.name}</Link><div className="text-xs text-gray-500">{product.brand.name} · {product.category.name}</div></td>
      <td className={`${td} tabular-nums ${product.stock === 0 ? "font-semibold text-red-600" : product.stock <= 5 ? "text-amber-700" : ""}`}>{product.stock}</td>
      <td className={td}>
        <form onSubmit={(e) => { e.preventDefault(); save(); }} className="flex gap-2">
          <input type="number" min={0} value={value} onChange={(e) => setValue(e.target.value)} aria-label={`${product.name} нөөц`} className={`${input} w-24`} />
          <button type="submit" disabled={!dirty || saving} className="rounded-md bg-primary px-3 text-sm text-primary-foreground disabled:opacity-40">Хадгалах</button>
        </form>
      </td>
    </tr>
  );
}

export default function InventoryPage() {
  const [lowOnly, setLowOnly] = useState(true);
  const [search, setSearch] = useState("");
  const [data, setData] = useState<Paged<Product> | null>(null);
  const load = useCallback(() => {
    api
      .get<Paged<Product>>("/product", { params: { includeInactive: 1, lowStock: lowOnly ? 1 : undefined, sort: "stock_asc", search: search || undefined, limit: 100 } })
      .then(({ data }) => setData(data));
  }, [lowOnly, search]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <>
      <PageTitle title="Нөөц" />
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Бараа хайх…" className={`${input} w-64`} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} /> Зөвхөн нөөц багассан</label>
        <span className="text-sm text-gray-500">{data?.total ?? 0} бараа</span>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full min-w-[600px]">
          <thead className="border-b bg-gray-50"><tr><th className={th}>Бараа</th><th className={th}>Үлдэгдэл</th><th className={th}>Шинэчлэх</th></tr></thead>
          <tbody className="divide-y">{data?.items.map((p) => <StockRow key={`${p.id}-${p.stock}`} product={p} onSaved={load} />)}</tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-gray-500">Төлбөр хүлээгдэж буй захиалгын бараа үлдэгдлээс аль хэдийн хасагдсан байгаа.</p>
    </>
  );
}
