"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { GitCompareArrows, Loader2, X } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { QuickAdd } from "@/components/product/QuickAdd";
import { useMounted } from "@/lib/use-mounted";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { bestInstallment } from "@/lib/installment";
import type { Paged, PaymentConfig, Product } from "@/lib/types";
import { useCompareStore } from "@/stores/compare";

type Row = { label: string; values: string[] };

export default function ComparePage() {
  const { items, remove, clear } = useCompareStore();
  const mounted = useMounted();
  const [fetched, setFetched] = useState<Product[] | null>(null);
  const [methods, setMethods] = useState<PaymentConfig["methods"]>([]);
  const [diffOnly, setDiffOnly] = useState(false);
  const ids = items.map((i) => i.id).join(",");
  // An empty list needs no request: show nothing instead of the last fetched products.
  const products = useMemo(() => (ids ? fetched : []), [ids, fetched]);

  useEffect(() => {
    api.get<PaymentConfig>("/payment/methods").then(({ data }) => setMethods(data.methods)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!ids) return;
    api
      .get<Paged<Product>>("/product", { params: { ids, limit: 10 } })
      // Keep the order the shopper picked them in.
      .then(({ data }) => setFetched(ids.split(",").map((id) => data.items.find((p) => p.id === id)).filter((p): p is Product => !!p)))
      .catch(() => setFetched([]));
  }, [ids]);

  const rows = useMemo<Row[]>(() => {
    if (!products?.length) return [];
    const fixed: [string, (p: Product) => string][] = [
      ["Брэнд", (p) => p.brand.name],
      ["Ангилал", (p) => p.category.name],
      ["Загвар", (p) => p.model ?? "—"],
      ["Үнэ", (p) => formatPrice(p.finalPrice)],
      ["Хуваан төлөх", (p) => {
        const m = bestInstallment(p.finalPrice, methods);
        return m ? `${m.label}: ${m.count} хуваан ${formatPrice(m.perPayment)}` : "—";
      }],
      ["Төлөв", (p) => (p.stock > 0 ? "Бэлэн" : "Дууссан")],
      ["Баталгаа", (p) => (p.warrantyMonths ? `${p.warrantyMonths} сар` : "—")],
    ];
    const labels = [...new Set(products.flatMap((p) => p.specs.map((s) => s.label)))];
    const specRows: [string, (p: Product) => string][] = labels.map((label) => [
      label,
      (p) => p.specs.find((s) => s.label === label)?.value ?? "—",
    ]);
    return [...fixed, ...specRows].map(([label, get]) => {
      return { label, values: products.map(get) };
    });
  }, [products, methods]);

  if (!mounted) return null;
  if (!items.length) {
    return (
      <EmptyState
        icon={GitCompareArrows}
        title="Харьцуулах бараа алга"
        text="Барааны карт дээрх харьцуулах товчоор 4 хүртэл бараа сонгоно уу."
        action={{ href: "/products", label: "Бараа үзэх" }}
      />
    );
  }
  if (!products) return <Loader2 className="mx-auto size-6 animate-spin text-gray-400" />;

  const visible = diffOnly ? rows.filter((r) => new Set(r.values).size > 1) : rows;
  const mixedCategories = new Set(products.map((p) => p.categoryId)).size > 1;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">Бараа харьцуулах</h1>
        <label className="ml-auto flex items-center gap-2 text-sm">
          <input type="checkbox" checked={diffOnly} onChange={(e) => setDiffOnly(e.target.checked)} className="accent-[var(--primary)]" />
          Зөвхөн ялгааг харуулах
        </label>
        <button onClick={clear} className="text-sm text-gray-500 hover:text-red-600">Бүгдийг арилгах</button>
      </div>
      {mixedCategories && (
        <p className="mb-4 rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-800">Өөр ангиллын бараа сонгосон тул зарим үзүүлэлт таарахгүй байж болно.</p>
      )}
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full min-w-[640px] table-fixed text-sm">
          <colgroup>
            <col className="w-40" />
            {products.map((p) => <col key={p.id} />)}
          </colgroup>
          <thead>
            <tr className="border-b align-top">
              <th scope="col" className="p-4 text-left text-xs font-medium uppercase text-gray-500">{products.length} бараа</th>
              {products.map((p) => (
                <th key={p.id} scope="col" className="relative p-4 text-left font-normal">
                  <button onClick={() => remove(p.id)} aria-label={`${p.name} хасах`} className="absolute right-2 top-2 grid size-7 place-items-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                    <X className="size-4" />
                  </button>
                  <Link href={`/products/${p.slug}`} className="relative mb-3 block aspect-square w-full max-w-40 bg-white">
                    {p.images[0] && <Image src={p.images[0]} alt="" fill sizes="160px" className="object-contain" />}
                  </Link>
                  <Link href={`/products/${p.slug}`} className="line-clamp-2 font-medium hover:text-primary-ink">{p.name}</Link>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className={`text-base font-bold ${p.salePrice ? "text-red-600" : ""}`}>{formatPrice(p.finalPrice)}</span>
                    <QuickAdd product={p} />
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.label} className="border-b last:border-0 even:bg-gray-50/60">
                <th scope="row" className="p-3 pl-4 text-left font-medium text-gray-500">{r.label}</th>
                {r.values.map((v, i) => (
                  <td key={products[i].id} className="p-3">{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
