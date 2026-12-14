import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, CreditCard, Headset, ShieldCheck, Store, Truck } from "lucide-react";
import { BuyBox } from "@/components/product/BuyBox";
import { CompareButton } from "@/components/product/CompareButton";
import { Gallery } from "@/components/product/Gallery";
import { ProductRow, StockState } from "@/components/product/ProductCard";
import { ProductTabs, type ProductTab } from "@/components/product/ProductTabs";
import { discountPercent, formatPrice } from "@/lib/format";
import { installmentOffers } from "@/lib/installment";
import { apiGet, getPaymentConfig } from "@/lib/server-api";
import { SITE } from "@/lib/site";
import type { ProductDetail } from "@/lib/types";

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

function SpecTable({ specs }: { specs: ProductDetail["specs"] }) {
  return (
    <table className="w-full overflow-hidden rounded-lg border bg-white text-sm">
      <tbody>
        {specs.map((s, i) => (
          <tr key={s.label + i} className="border-b last:border-0">
            <th scope="row" className="w-2/5 bg-gray-50 px-4 py-2.5 text-left font-medium text-gray-600">{s.label}</th>
            <td className="px-4 py-2.5">{s.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const [product, payment] = await Promise.all([getProduct(slug), getPaymentConfig()]);
  if (!product) notFound();

  const price = product.finalPrice;
  const methods = payment?.methods ?? [];
  const offers = installmentOffers(price, methods);
  const off = discountPercent(product.price, product.salePrice);
  const deliveryFee = payment?.deliveryFee ?? 0;
  const freeFrom = payment?.freeDeliveryThreshold ?? 0;
  const freeDelivery = deliveryFee === 0 || (freeFrom > 0 && price >= freeFrom);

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

  const tabs: ProductTab[] = [
    product.description && {
      id: "description",
      label: "Тайлбар",
      content: <div className="whitespace-pre-line text-sm leading-relaxed text-gray-700">{product.description}</div>,
    },
    product.specs.length > 0 && { id: "specs", label: "Техник үзүүлэлт", content: <SpecTable specs={product.specs} /> },
    {
      id: "service",
      label: "Хүргэлт ба баталгаа",
      content: (
        <ul className="space-y-3 text-sm text-gray-700">
          <li><b>Хүргэлт:</b> {SITE.deliveryNote}. {freeDelivery ? "Энэ бараа үнэгүй хүргэгдэнэ." : `Хүргэлтийн төлбөр ${formatPrice(deliveryFee)}${freeFrom > 0 ? ` (${formatPrice(freeFrom)}-өөс дээш захиалгад үнэгүй)` : ""}.`}</li>
          <li><b>Очиж авах:</b> {SITE.address} ({SITE.hours}). Төлбөр төлөгдсөний дараа бэлэн болно.</li>
          <li><b>Баталгаа:</b> {product.warrantyMonths > 0 ? `${product.warrantyMonths} сарын албан ёсны баталгаатай.` : "Баталгааны нөхцөлийг худалдагчаас лавлана уу."}</li>
          <li><b>Төлбөр:</b> {methods.map((m) => m.label).join(", ") || "QPay"}. Захиалга баталгаажсанаас хойш тогтоосон хугацаанд төлөөгүй бол автоматаар цуцлагдана.</li>
        </ul>
      ),
    },
  ].filter(Boolean) as ProductTab[];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-sm text-gray-500">
        <Link href="/" className="hover:text-primary-ink">Нүүр</Link>
        <ChevronRight className="size-3.5" />
        {product.category.parent && (
          <>
            <Link href={`/products?category=${product.category.parent.slug}`} className="hover:text-primary-ink">{product.category.parent.name}</Link>
            <ChevronRight className="size-3.5" />
          </>
        )}
        <Link href={`/products?category=${product.category.slug}`} className="hover:text-primary-ink">{product.category.name}</Link>
      </nav>

      <div className="grid gap-6 rounded-2xl border bg-white p-4 sm:p-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)] xl:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_280px]">
        <Gallery images={product.images} alt={product.name} />

        <div className="space-y-5">
          <div>
            <Link href={`/products?brand=${product.brand.slug}`} className="text-sm font-semibold uppercase tracking-wide text-primary-ink">
              {product.brand.name}
            </Link>
            <h1 className="mt-1 text-2xl font-bold leading-tight">{product.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500">
              {product.model && <span>Загвар: <b className="font-medium text-gray-700">{product.model}</b></span>}
              <StockState stock={product.stock} className="text-sm" />
              <CompareButton product={product} />
            </div>
          </div>

          <div className="rounded-xl bg-gray-50 p-4">
            {product.salePrice && (
              <div className="flex items-center gap-2 text-sm">
                <span className="text-gray-400 line-through">{formatPrice(product.price)}</span>
                <span className="rounded bg-red-600 px-1.5 py-0.5 text-xs font-bold text-white">-{off}%</span>
              </div>
            )}
            <div className={`text-3xl font-bold ${product.salePrice ? "text-red-600" : ""}`}>{formatPrice(price)}</div>
            {product.salePrice && <div className="mt-1 text-sm text-green-700">Хэмнэлт: {formatPrice(product.price - product.salePrice)}</div>}

            {offers.length > 0 && (
              <ul className="mt-3 space-y-1.5 border-t pt-3">
                {offers.map((o) => (
                  <li key={o.label} className="flex items-center gap-2 text-sm">
                    <CreditCard className="size-4 text-violet-600" />
                    <span className="font-medium">{o.label}</span>
                    <span className="text-gray-500">{o.installments} хуваан</span>
                    <span className="ml-auto font-semibold">сард {formatPrice(o.perPayment)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {product.specs.length > 0 && (
            <ul className="space-y-1.5 text-sm">
              {product.specs.slice(0, 5).map((s, i) => (
                <li key={s.label + i} className="flex gap-2">
                  <span className="w-36 shrink-0 text-gray-500">{s.label}</span>
                  <span className="font-medium">{s.value}</span>
                </li>
              ))}
            </ul>
          )}

          <BuyBox product={product} />
        </div>

        <aside className="space-y-3 text-sm lg:col-span-2 lg:grid lg:grid-cols-3 lg:gap-3 lg:space-y-0 xl:col-span-1 xl:block xl:space-y-3">
          <div className="rounded-xl border p-4">
            <div className="flex items-start gap-3">
              <Truck className="mt-0.5 size-5 shrink-0 text-primary-ink" />
              <div>
                <div className="font-semibold">{freeDelivery ? "Үнэгүй хүргэлт" : `Хүргэлт ${formatPrice(deliveryFee)}`}</div>
                <div className="text-gray-500">{SITE.deliveryNote}</div>
              </div>
            </div>
            <div className="mt-3 flex items-start gap-3 border-t pt-3">
              <Store className="mt-0.5 size-5 shrink-0 text-primary-ink" />
              <div>
                <div className="font-semibold">Очиж авах · үнэгүй</div>
                <div className="text-gray-500">{SITE.address}</div>
              </div>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border p-4">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary-ink" />
            <div>
              <div className="font-semibold">{product.warrantyMonths > 0 ? `${product.warrantyMonths} сарын баталгаа` : "Баталгаа"}</div>
              <div className="text-gray-500">Албан ёсны баталгаат бараа</div>
            </div>
          </div>
          <a href={SITE.hotlineHref} className="flex items-start gap-3 rounded-xl border bg-primary/5 p-4 hover:border-primary">
            <Headset className="mt-0.5 size-5 shrink-0 text-primary-ink" />
            <div>
              <div className="font-semibold">Тусламж хэрэгтэй юу?</div>
              <div className="text-gray-500">Мэргэжилтэнтэй холбогдох: <b className="whitespace-nowrap text-gray-800">{SITE.hotline}</b></div>
            </div>
          </a>
        </aside>
      </div>

      <section className="mt-6 rounded-2xl border bg-white p-4 sm:p-6">
        <ProductTabs tabs={tabs} />
      </section>

      <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-gray-500">Холбоотой:</span>
        {product.category.parent && (
          <Link href={`/products?category=${product.category.parent.slug}`} className="rounded-full border bg-white px-3 py-1 hover:border-primary hover:text-primary-ink">{product.category.parent.name}</Link>
        )}
        <Link href={`/products?category=${product.category.slug}`} className="rounded-full border bg-white px-3 py-1 hover:border-primary hover:text-primary-ink">{product.category.name}</Link>
        <Link href={`/products?brand=${product.brand.slug}`} className="rounded-full border bg-white px-3 py-1 hover:border-primary hover:text-primary-ink">{product.brand.name}</Link>
      </div>

      {product.similar.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-bold">Ижил төстэй бүтээгдэхүүн</h2>
          <ProductRow products={product.similar.slice(0, 5)} methods={methods} />
        </section>
      )}
    </>
  );
}
