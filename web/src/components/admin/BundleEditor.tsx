"use client";

import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import type { Paged, Product } from "@/lib/types";
import { fullName } from "@/lib/variants";
import { input } from "./AdminShell";

export type BundleRow = { productId: string; name: string; price: number; discountPercent: number };

/** Accessories sold at a discount with this product. */
export function BundleEditor({ value, onChange, excludeId, excludeGroup }: { value: BundleRow[]; onChange: (rows: BundleRow[]) => void; excludeId?: string; excludeGroup?: string }) {
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<Product[]>([]);
  const term = search.trim();

  useEffect(() => {
    if (!term) return;
    const t = setTimeout(() => {
      api
        .get<Paged<Product>>("/product", { params: { includeInactive: 1, search: term, limit: 8 } })
        .then(({ data }) => setFound(data.items))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [term]);

  const options = term
    ? found.filter((p) => p.id !== excludeId && !(excludeGroup && p.variantGroup === excludeGroup) && !value.some((r) => r.productId === p.id))
    : [];

  return (
    <div className="space-y-3">
      {value.map((r, i) => (
        <div key={r.productId} className="flex flex-wrap items-center gap-2 rounded-lg border p-2 text-sm">
          <span className="min-w-0 flex-1 basis-40">{r.name}</span>
          <label className="flex items-center gap-1">
            <input
              type="number"
              min={0}
              max={90}
              value={r.discountPercent}
              onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, discountPercent: Math.min(90, Math.max(0, Math.round(Number(e.target.value)))) } : x)))}
              aria-label={`${r.name}: хямдралын хувь`}
              className={`${input} w-16`}
            />
            %
          </label>
          <span className="w-24 text-right font-medium tabular-nums">{formatPrice((r.price * (100 - r.discountPercent)) / 100)}</span>
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`${r.name} хасах`} className="grid size-8 place-items-center text-gray-400 hover:text-red-600">
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        // Enter here means "search", not "save the product".
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        placeholder="Нэмэх барааны нэрээр хайх…"
        aria-label="Хамт авах бараа хайх"
        className={`${input} w-full`}
      />
      {options.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {options.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  onChange([...value, { productId: p.id, name: fullName(p), price: p.finalPrice, discountPercent: 10 }]);
                  setSearch("");
                }}
                className="flex w-full justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-gray-50"
              >
                <span>{fullName(p)}</span>
                <span className="text-gray-500">{formatPrice(p.finalPrice)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
