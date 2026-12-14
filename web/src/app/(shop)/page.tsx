import Image from "next/image";
import Link from "next/link";
import { ChevronRight, CreditCard, Headset, ShieldCheck, Truck } from "lucide-react";
import { BannerCarousel } from "@/components/home/BannerCarousel";
import { CategoryIcon } from "@/components/layout/CategoryIcon";
import { buildTree, type CategoryNode } from "@/components/layout/Header";
import { ProductRow } from "@/components/product/ProductCard";
import { apiGet, getPaymentConfig } from "@/lib/server-api";
import { SITE } from "@/lib/site";
import type { Banner, Brand, Category, Paged, PaymentOption, Product } from "@/lib/types";

// Home is regenerated at most once a minute (ISR).
export const revalidate = 60;

/** How many top-level categories get their own product row. */
const CATEGORY_ROWS = 5;

function Section({
  title,
  href,
  links,
  children,
}: {
  title: string;
  href?: string;
  links?: { href: string; label: string }[];
  children: React.ReactNode;
}) {
  return (
    <section className="mt-10">
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="text-xl font-bold">{title}</h2>
        {links && links.length > 0 && (
          <ul className="hidden flex-wrap gap-1.5 md:flex">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="rounded-full border bg-white px-3 py-1 text-xs text-gray-600 hover:border-primary hover:text-primary-ink">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
        {href && (
          <Link href={href} className="ml-auto flex items-center text-sm font-medium text-primary-ink">
            Бүгдийг үзэх <ChevronRight className="size-4" />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function CategorySidebar({ categories }: { categories: CategoryNode[] }) {
  return (
    <nav aria-label="Ангилал" className="hidden rounded-xl border bg-white py-2 lg:block">
      <ul>
        {categories.slice(0, 10).map((c) => (
          <li key={c.id}>
            <Link href={`/products?category=${c.slug}`} className="flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-primary/5 hover:text-primary-ink">
              <CategoryIcon name={c.name} className="size-4 shrink-0 text-gray-500" />
              <span className="flex-1 truncate">{c.name}</span>
              <ChevronRight className="size-3.5 text-gray-300" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ServiceStrip({ freeFrom, methods }: { freeFrom: number; methods: PaymentOption[] }) {
  const bnpl = methods.filter((m) => m.installments > 1).map((m) => m.label);
  const tiles = [
    {
      icon: Truck,
      title: freeFrom > 0 ? "Үнэгүй хүргэлт" : "Шуурхай хүргэлт",
      text: freeFrom > 0 ? `${freeFrom.toLocaleString("en-US")}₮-өөс дээш захиалгад` : SITE.deliveryNote,
    },
    bnpl.length
      ? { icon: CreditCard, title: "Хуваан төлөх", text: bnpl.join(", ") }
      : { icon: CreditCard, title: "Онлайн төлбөр", text: "QPay · бүх банкны апп" },
    { icon: ShieldCheck, title: "Албан ёсны баталгаа", text: "Бараа бүр баталгаат хугацаатай" },
    { icon: Headset, title: "Зөвлөгөө авах", text: `${SITE.hotline} · ${SITE.hours}` },
  ];
  return (
    <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex flex-col items-start gap-2 rounded-xl border bg-white p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-4">
          <span className="grid size-9 shrink-0 sm:size-10 place-items-center rounded-full bg-primary/10 text-primary-ink">
            <Icon className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold leading-5">{title}</span>
            <span className="line-clamp-2 text-xs text-gray-500">{text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default async function HomePage() {
  // Sections degrade to empty rather than failing the page (or the build) if the API is down.
  const safe = <T,>(p: Promise<T | null>) => p.catch(() => null);
  const [banners, categories, brands, sale, fresh, payment] = await Promise.all([
    safe(apiGet<Banner[]>("/banner")),
    safe(apiGet<Category[]>("/category")),
    safe(apiGet<Brand[]>("/brand")),
    safe(apiGet<Paged<Product>>("/product?onSale=1&inStock=1&limit=10")),
    safe(apiGet<Paged<Product>>("/product?sort=newest&limit=10")),
    getPaymentConfig(),
  ]);
  const tree = buildTree(categories ?? []);
  const methods = payment?.methods ?? [];

  // One row per top-level category (its subcategories included by the API), skipping empty ones.
  const rows = (
    await Promise.all(
      tree.slice(0, CATEGORY_ROWS + 3).map(async (c) => ({
        category: c,
        products: (await safe(apiGet<Paged<Product>>(`/product?category=${encodeURIComponent(c.slug)}&inStock=1&limit=5`)))?.items ?? [],
      })),
    )
  )
    .filter((r) => r.products.length > 0)
    .slice(0, CATEGORY_ROWS);

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <CategorySidebar categories={tree} />
        <div className="min-w-0">
          <BannerCarousel banners={banners ?? []} />
        </div>
      </div>

      <ServiceStrip freeFrom={payment?.freeDeliveryThreshold ?? 0} methods={methods} />

      {tree.length > 0 && (
        <section className="mt-8" aria-label="Ангилал">
          <ul className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(0,1fr))] lg:px-0">
            {tree.slice(0, 8).map((c) => (
              <li key={c.id} className="w-24 shrink-0 lg:w-auto">
                <Link href={`/products?category=${c.slug}`} className="flex h-full flex-col items-center gap-2 rounded-xl border bg-white p-3 text-center transition hover:border-primary hover:shadow-sm">
                  <span className="relative grid size-14 place-items-center overflow-hidden rounded-full bg-primary/5 text-primary-ink">
                    {c.image ? <Image src={c.image} alt="" fill sizes="56px" className="object-cover" /> : <CategoryIcon name={c.name} className="size-6" />}
                  </span>
                  <span className="line-clamp-2 text-xs font-medium">{c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!!sale?.items.length && (
        <Section title="Онцлох хямдрал" href="/products?onSale=1">
          <ProductRow products={sale.items.slice(0, 5)} methods={methods} />
        </Section>
      )}

      {!!fresh?.items.length && (
        <Section title="Шинээр ирсэн" href="/products?sort=newest">
          <ProductRow products={fresh.items.slice(0, 5)} methods={methods} />
        </Section>
      )}

      {rows.map(({ category, products }) => (
        <Section
          key={category.id}
          title={category.name}
          href={`/products?category=${category.slug}`}
          links={category.children.slice(0, 5).map((c) => ({ href: `/products?category=${c.slug}`, label: c.name }))}
        >
          <ProductRow products={products} methods={methods} />
        </Section>
      ))}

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
