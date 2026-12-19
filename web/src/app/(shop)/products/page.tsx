import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PackageSearch } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { Pager } from "@/components/common/Pager";
import { ProductGrid } from "@/components/product/ProductCard";
import { ActiveFilters, Filters, MobileFilters, SortSelect } from "@/components/product/Filters";
import { apiGet, getPaymentConfig } from "@/lib/server-api";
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

const getCategories = () => apiGet<Category[]>("/category", 300).catch(() => null);

async function heading(params: Record<string, string | string[] | undefined>) {
  if (typeof params.search === "string") return `"${params.search}" хайлтын үр дүн`;
  if (typeof params.category === "string") {
    const categories = (await getCategories()) ?? [];
    return categories.find((c) => c.slug === params.category)?.name ?? "Бүтээгдэхүүн";
  }
  if (params.onSale === "1") return "Хямдралтай бараа";
  if (params.sort === "newest") return "Шинээр ирсэн";
  return "Бүх бүтээгдэхүүн";
}

/** Subcategories of the current category, or its siblings when it has none. */
function relatedCategories(categories: Category[], slug: unknown) {
  const current = typeof slug === "string" ? categories.find((c) => c.slug === slug) : undefined;
  if (!current) return { current, links: [] as Category[] };
  const children = categories.filter((c) => c.parentId === current.id);
  return { current, links: children.length ? children : categories.filter((c) => c.parentId && c.parentId === current.parentId) };
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const params = await searchParams;
  return { title: await heading(params) };
}

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  // Search results change constantly; cache briefly.
  const [data, title, categories, payment] = await Promise.all([
    apiGet<Paged<Product> & { facets: Facets }>(`/product?${toQuery(params)}`, 30),
    heading(params),
    getCategories(),
    getPaymentConfig(),
  ]);
  if (!data) return null;
  const { current, links } = relatedCategories(categories ?? [], params.category);
  const parent = current?.parentId ? categories?.find((c) => c.id === current.parentId) : undefined;

  // A parent category: keep each kind of product together (cases, then other accessories) instead of one mixed
  // grid. Only in the default order; a chosen sort must stay a single list.
  const groups = new Map<string, Product[]>();
  if (current && links.some((c) => c.parentId === current.id) && !params.sort) {
    for (const p of data.items) groups.set(p.category.name, [...(groups.get(p.category.name) ?? []), p]);
  }

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap gap-1 text-sm text-gray-500">
        <Link href="/" className="hover:text-primary-ink">Нүүр</Link> /
        {parent && (
          <>
            <Link href={`/products?category=${parent.slug}`} className="hover:text-primary-ink">{parent.name}</Link> /
          </>
        )}
        <span className="text-gray-700">{title}</span>
      </nav>
      <div className="mb-4 flex flex-wrap items-baseline gap-x-3">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="text-sm text-gray-500">{data.total} бараа</p>
      </div>
      {links.length > 0 && (
        <ul className="mb-5 flex flex-wrap gap-2">
          {links.map((c) => (
            <li key={c.id}>
              <Link
                href={`/products?category=${c.slug}`}
                className={`block rounded-full border px-3.5 py-1.5 text-sm ${c.slug === params.category ? "border-primary bg-primary text-primary-foreground" : "bg-white text-gray-700 hover:border-primary hover:text-primary-ink"}`}
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-6">
        <Suspense>
          <Filters facets={data.facets} />
        </Suspense>
        <div className="min-w-0 flex-1">
          <div className="mb-4 flex items-center justify-between gap-2 lg:justify-end">
            <Suspense>
              <MobileFilters facets={data.facets} />
            </Suspense>
            <Suspense>
              <SortSelect />
            </Suspense>
          </div>
          <Suspense>
            <ActiveFilters />
          </Suspense>
          {groups.size > 1 ? (
            <div className="space-y-8">
              {[...groups].map(([name, products]) => (
                <section key={name}>
                  <h2 className="mb-3 text-lg font-bold">{name}</h2>
                  <ProductGrid products={products} methods={payment?.methods} />
                </section>
              ))}
            </div>
          ) : data.items.length ? (
            <ProductGrid products={data.items} methods={payment?.methods} />
          ) : (
            <EmptyState icon={PackageSearch} title="Бараа олдсонгүй" text="Шүүлтүүрээ өөрчилж эсвэл өөр үгээр хайж үзнэ үү." action={{ href: "/products", label: "Бүх бараа харах" }} />
          )}
          <Pager page={data.page} totalPages={data.totalPages} basePath="/products" params={params} />
        </div>
      </div>
    </div>
  );
}
