"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { formatPrice } from "@/lib/format";
import type { Facets } from "@/lib/types";

function useQueryUpdater() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (mutate: (sp: URLSearchParams) => void) => {
    const sp = new URLSearchParams(params.toString());
    mutate(sp);
    sp.delete("page"); // filters change the result set
    router.push(`${pathname}?${sp.toString()}`, { scroll: false });
  };
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-b py-4">
      <legend className="mb-2 text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

function Check({ checked, onChange, label, count }: { checked: boolean; onChange: () => void; label: string; count?: number }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 py-1 text-sm">
      <input type="checkbox" checked={checked} onChange={onChange} className="size-4 accent-[var(--primary)]" />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-xs text-gray-400">{count}</span>}
    </label>
  );
}

function FilterPanel({ facets }: { facets: Facets }) {
  const params = useSearchParams();
  const update = useQueryUpdater();
  const brands = (params.get("brand") ?? "").split(",").filter(Boolean);
  const specs = params.getAll("spec");
  const [min, setMin] = useState(params.get("minPrice") ?? "");
  const [max, setMax] = useState(params.get("maxPrice") ?? "");

  const toggleBrand = (slug: string) =>
    update((sp) => {
      const next = brands.includes(slug) ? brands.filter((b) => b !== slug) : [...brands, slug];
      if (next.length) sp.set("brand", next.join(","));
      else sp.delete("brand");
    });
  const toggleSpec = (value: string) =>
    update((sp) => {
      sp.delete("spec");
      const next = specs.includes(value) ? specs.filter((s) => s !== value) : [...specs, value];
      next.forEach((s) => sp.append("spec", s));
    });
  const toggleFlag = (key: string) => update((sp) => (sp.get(key) ? sp.delete(key) : sp.set(key, "1")));

  return (
    <div>
      <Group title="Төлөв">
        <Check label="Хямдралтай" checked={params.get("onSale") === "1"} onChange={() => toggleFlag("onSale")} />
        <Check label="Нөөцөд байгаа" checked={params.get("inStock") === "1"} onChange={() => toggleFlag("inStock")} />
      </Group>

      <Group title="Үнэ">
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update((sp) => {
              if (min) sp.set("minPrice", min); else sp.delete("minPrice");
              if (max) sp.set("maxPrice", max); else sp.delete("maxPrice");
            });
          }}
        >
          <input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} placeholder={String(facets.price.min)} aria-label="Доод үнэ" className="h-9 w-full rounded-md border px-2 text-base sm:text-sm" />
          <span className="text-gray-400">–</span>
          <input inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ""))} placeholder={String(facets.price.max)} aria-label="Дээд үнэ" className="h-9 w-full rounded-md border px-2 text-base sm:text-sm" />
          <button type="submit" className="h-9 rounded-md bg-primary px-3 text-sm text-primary-foreground">OK</button>
        </form>
        <p className="mt-1 text-xs text-gray-400">
          {formatPrice(facets.price.min)} – {formatPrice(facets.price.max)}
        </p>
      </Group>

      {facets.brands.length > 0 && (
        <Group title="Брэнд">
          {facets.brands.map((b) => (
            <Check key={b.id} label={b.name} count={b.count} checked={brands.includes(b.slug)} onChange={() => toggleBrand(b.slug)} />
          ))}
        </Group>
      )}

      {facets.specs.map((s) => (
        <Group key={s.label} title={s.label}>
          <div className="max-h-48 overflow-y-auto">
            {s.values.map((v) => {
              const key = `${s.label}:${v.value}`;
              return <Check key={key} label={v.value} count={v.count} checked={specs.includes(key)} onChange={() => toggleSpec(key)} />;
            })}
          </div>
        </Group>
      ))}
    </div>
  );
}

/** Desktop sidebar. On smaller screens `MobileFilters` opens the same panel in a sheet. */
export function Filters({ facets }: { facets: Facets }) {
  return (
    <aside className="hidden w-60 shrink-0 lg:block" aria-label="Шүүлтүүр">
      <FilterPanel facets={facets} />
    </aside>
  );
}

/** Button for the toolbar row: it must not sit in the page's flex row, where it would stretch into a tall empty column. */
export function MobileFilters({ facets }: { facets: Facets }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger className="flex items-center gap-2 rounded-md border bg-white px-3 py-2 text-sm lg:hidden">
          <SlidersHorizontal className="size-4" /> Шүүлтүүр
        </SheetTrigger>
        <SheetContent side="left" className="w-80 overflow-y-auto px-4">
          <SheetHeader className="px-0">
            <SheetTitle>Шүүлтүүр</SheetTitle>
          </SheetHeader>
          <FilterPanel facets={facets} />
        </SheetContent>
      </Sheet>
    </>
  );
}

export function SortSelect() {
  const params = useSearchParams();
  const update = useQueryUpdater();
  return (
    <select
      aria-label="Эрэмбэлэх"
      value={params.get("sort") ?? "newest"}
      onChange={(e) => update((sp) => sp.set("sort", e.target.value))}
      className="h-9 rounded-md border bg-white px-2 text-base sm:text-sm"
    >
      <option value="newest">Шинэ</option>
      <option value="price_asc">Үнэ өсөхөөр</option>
      <option value="price_desc">Үнэ буурахаар</option>
    </select>
  );
}

/** Chips for the active filters, each removable. */
export function ActiveFilters() {
  const params = useSearchParams();
  const update = useQueryUpdater();
  const chips: { label: string; remove: (sp: URLSearchParams) => void }[] = [];
  const search = params.get("search");
  if (search) chips.push({ label: `"${search}"`, remove: (sp) => sp.delete("search") });
  for (const b of (params.get("brand") ?? "").split(",").filter(Boolean)) {
    chips.push({
      label: b,
      remove: (sp) => {
        const rest = (sp.get("brand") ?? "").split(",").filter((x) => x && x !== b);
        if (rest.length) sp.set("brand", rest.join(",")); else sp.delete("brand");
      },
    });
  }
  for (const s of params.getAll("spec")) {
    chips.push({
      label: s.replace(":", ": "),
      remove: (sp) => {
        const rest = sp.getAll("spec").filter((x) => x !== s);
        sp.delete("spec");
        rest.forEach((x) => sp.append("spec", x));
      },
    });
  }
  if (params.get("minPrice") || params.get("maxPrice")) {
    chips.push({
      label: `${params.get("minPrice") ?? 0}₮ – ${params.get("maxPrice") ?? "∞"}₮`,
      remove: (sp) => {
        sp.delete("minPrice");
        sp.delete("maxPrice");
      },
    });
  }
  if (params.get("onSale")) chips.push({ label: "Хямдралтай", remove: (sp) => sp.delete("onSale") });
  if (params.get("inStock")) chips.push({ label: "Нөөцөд байгаа", remove: (sp) => sp.delete("inStock") });
  if (!chips.length) return null;
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {chips.map((c) => (
        <button key={c.label} onClick={() => update(c.remove)} className="flex items-center gap-1 rounded-full border bg-white px-3 py-1 text-xs hover:border-red-300">
          {c.label} <X className="size-3" />
        </button>
      ))}
    </div>
  );
}
