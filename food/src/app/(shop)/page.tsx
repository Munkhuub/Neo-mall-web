import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { BannerCarousel } from "@/components/home/BannerCarousel";
import { ProductGrid } from "@/components/product/ProductCard";
import { apiGet } from "@/lib/server-api";
import type { Banner, Brand, Category, Paged, Product } from "@/lib/types";

// Home is regenerated at most once a minute (ISR).
export const revalidate = 60;

function Section({ title, href, children }: { title: string; href?: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-bold">{title}</h2>
        {href && (
          <Link href={href} className="flex items-center text-sm font-medium text-primary">
            Бүгдийг харах <ChevronRight className="size-4" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export default async function HomePage() {
  // Sections degrade to empty rather than failing the page (or the build) if the API is down.
  const safe = <T,>(p: Promise<T | null>) => p.catch(() => null);
  const [banners, categories, brands, sale, fresh] = await Promise.all([
    safe(apiGet<Banner[]>("/banner")),
    safe(apiGet<Category[]>("/category")),
    safe(apiGet<Brand[]>("/brand")),
    safe(apiGet<Paged<Product>>("/product?onSale=1&inStock=1&limit=10")),
    safe(apiGet<Paged<Product>>("/product?sort=newest&limit=10")),
  ]);
  const topCategories = (categories ?? []).filter((c) => !c.parentId);

  return (
    <>
      <BannerCarousel banners={banners ?? []} />

      <Section title="Онцлох ангилал">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {topCategories.map((c) => (
            <Link key={c.id} href={`/products?category=${c.slug}`} className="flex flex-col items-center gap-2 rounded-xl border bg-white p-3 text-center transition hover:border-primary hover:shadow-sm">
              <div className="relative size-16 overflow-hidden rounded-full bg-gray-100 sm:size-20">
                {c.image && <Image src={c.image} alt="" fill sizes="80px" className="object-cover" />}
              </div>
              <span className="text-xs font-medium sm:text-sm">{c.name}</span>
            </Link>
          ))}
        </div>
      </Section>

      {!!sale?.items.length && (
        <Section title="Хямдралтай бараа" href="/products?onSale=1">
          <ProductGrid products={sale.items} />
        </Section>
      )}

      {!!fresh?.items.length && (
        <Section title="Шинээр ирсэн" href="/products?sort=newest">
          <ProductGrid products={fresh.items} />
        </Section>
      )}

      {!!brands?.length && (
        <Section title="Брэндүүд">
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-10">
            {brands.map((b) => (
              <Link key={b.id} href={`/products?brand=${b.slug}`} className="relative grid h-16 place-items-center rounded-xl border bg-white p-2 text-sm font-semibold transition hover:border-primary">
                {b.logo ? <Image src={b.logo} alt={b.name} fill sizes="120px" className="object-contain p-3" /> : b.name}
              </Link>
            ))}
          </div>
        </Section>
      )}
    </>
  );
}
