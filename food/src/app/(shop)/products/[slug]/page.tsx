import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CreditCard, ShieldCheck, Truck } from "lucide-react";
import { Price } from "@/components/common/Price";
import { BuyBox } from "@/components/product/BuyBox";
import { Gallery } from "@/components/product/Gallery";
import { ProductGrid } from "@/components/product/ProductCard";
import { apiGet } from "@/lib/server-api";
import type { PaymentOption, ProductDetail } from "@/lib/types";

type Params = Promise<{ slug: string }>;

export const revalidate = 60;

const getProduct = (slug: string) => apiGet<ProductDetail>(`/product/${encodeURIComponent(slug)}`);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return { title: "Бараа олдсонгүй" };
  const description =
    product.description?.slice(0, 160) ??
    `${product.brand.name} ${product.name}. ${product.specs.slice(0, 4).map((s) => `${s.label}: ${s.value}`).join(", ")}`;
  return {
    title: `${product.name}${product.model ? ` (${product.model})` : ""}`,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: { title: product.name, description, images: product.images.slice(0, 1), type: "website" },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const [product, payment] = await Promise.all([
    getProduct(slug),
    apiGet<{ methods: PaymentOption[] }>("/payment/methods", 300),
  ]);
  if (!product) notFound();

  const price = product.finalPrice;
  const bnpl = (payment?.methods ?? []).filter((m) => m.method !== "QPAY" && price >= m.min && price <= m.max);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: product.images,
    sku: product.model ?? product.id,
    brand: { "@type": "Brand", name: product.brand.name },
    offers: {
      "@type": "Offer",
      priceCurrency: "MNT",
      price,
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap gap-1 text-sm text-gray-500">
        <Link href="/">Нүүр</Link> /
        {product.category.parent && (
          <>
            <Link href={`/products?category=${product.category.parent.slug}`}>{product.category.parent.name}</Link> /
          </>
        )}
        <Link href={`/products?category=${product.category.slug}`}>{product.category.name}</Link>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <Gallery images={product.images} alt={product.name} />

        <div className="space-y-5">
          <div>
            <Link href={`/products?brand=${product.brand.slug}`} className="text-sm font-semibold uppercase tracking-wide text-primary">
              {product.brand.name}
            </Link>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{product.name}</h1>
            {product.model && <p className="mt-1 text-sm text-gray-500">Загвар: {product.model}</p>}
          </div>

          <Price price={product.price} salePrice={product.salePrice} size="lg" />

          <div className="flex flex-wrap gap-2 text-sm">
            <span className={`rounded-full px-3 py-1 font-medium ${product.stock > 0 ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-700"}`}>
              {product.stock > 5 ? "Нөөцөд байгаа" : product.stock > 0 ? `Цөөн үлдсэн (${product.stock})` : "Нөөцөд байхгүй"}
            </span>
            {product.warrantyMonths > 0 && (
              <span className="flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-blue-800">
                <ShieldCheck className="size-4" /> {product.warrantyMonths} сарын баталгаа
              </span>
            )}
          </div>

          {bnpl.length > 0 && (
            <div className="flex items-start gap-3 rounded-lg border border-violet-200 bg-violet-50 p-3 text-sm text-violet-900">
              <CreditCard className="mt-0.5 size-5 shrink-0" />
              <span>
                <b>{bnpl.map((m) => m.label).join(", ")}</b>-ээр хуваан төлөх боломжтой
              </span>
            </div>
          )}

          <BuyBox product={product} />

          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Truck className="size-4" /> Хүргэлтээр эсвэл дэлгүүрээс очиж авах боломжтой
          </div>
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {product.specs.length > 0 && (
          <section>
            <h2 className="mb-3 text-xl font-bold">Техник үзүүлэлт</h2>
            <table className="w-full overflow-hidden rounded-lg border bg-white text-sm">
              <tbody>
                {product.specs.map((s, i) => (
                  <tr key={s.label + i} className="border-b last:border-0">
                    <th scope="row" className="w-2/5 bg-gray-50 px-4 py-2.5 text-left font-medium text-gray-600">{s.label}</th>
                    <td className="px-4 py-2.5">{s.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
        {product.description && (
          <section>
            <h2 className="mb-3 text-xl font-bold">Тайлбар</h2>
            <div className="whitespace-pre-line rounded-lg border bg-white p-4 text-sm leading-relaxed text-gray-700">{product.description}</div>
          </section>
        )}
      </div>

      {product.similar.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-xl font-bold">Ижил төстэй бүтээгдэхүүн</h2>
          <ProductGrid products={product.similar} />
        </section>
      )}
    </>
  );
}
