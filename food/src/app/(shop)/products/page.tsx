import type { Metadata } from "next";
import { Suspense } from "react";
import { PackageSearch } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { Pager } from "@/components/common/Pager";
import { ProductGrid } from "@/components/product/ProductCard";
import { ActiveFilters, Filters, SortSelect } from "@/components/product/Filters";
import { apiGet } from "@/lib/server-api";
import type { Category, Facets, Paged, Product } from "@/lib/types";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const PASS_THROUGH = ["search", "category", "brand", "minPrice", "maxPrice", "sort", "page", "onSale", "inStock", "spec"];

const toQuery = (params: Record<string, string | string[] | undefined>) => {
  const sp = new URLSearchParams();
  for (const key of PASS_THROUGH) {
    const v = params[key];
    if (v === undefined) continue;
    for (const value of Array.isArray(v) ? v : [v]) sp.append(key, value);
  }
  sp.set("facets", "1");
  return sp.toString();
};

async function heading(params: Record<string, string | string[] | undefined>) {
  if (typeof params.search === "string") return `"${params.search}" хайлтын үр дүн`;
  if (typeof params.category === "string") {
    const categories = (await apiGet<Category[]>("/category", 300)) ?? [];
    return categories.find((c) => c.slug === params.category)?.name ?? "Бүтээгдэхүүн";
  }
  if (params.onSale === "1") return "Хямдралтай бараа";
  return "Бүх бүтээгдэхүүн";
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const params = await searchParams;
  return { title: await heading(params) };
}

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  // Search results change constantly; cache briefly.
  const [data, title] = await Promise.all([
    apiGet<Paged<Product> & { facets: Facets }>(`/product?${toQuery(params)}`, 30),
    heading(params),
  ]);
  if (!data) return null;

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold">{title}</h1>
      <p className="mb-4 text-sm text-gray-500">{data.total} бараа</p>
      <div className="flex gap-6">
        <Suspense>
          <Filters facets={data.facets} />
        </Suspense>
        <div className="min-w-0 flex-1">
          <div className="mb-4 flex items-center justify-end gap-2">
            <Suspense>
              <SortSelect />
            </Suspense>
          </div>
          <Suspense>
            <ActiveFilters />
          </Suspense>
          {data.items.length ? (
            <ProductGrid products={data.items} />
          ) : (
            <EmptyState icon={PackageSearch} title="Бараа олдсонгүй" text="Шүүлтүүрээ өөрчилж эсвэл өөр үгээр хайж үзнэ үү." action={{ href: "/products", label: "Бүх бараа харах" }} />
          )}
          <Pager page={data.page} totalPages={data.totalPages} basePath="/products" params={params} />
        </div>
      </div>
    </div>
  );
}
