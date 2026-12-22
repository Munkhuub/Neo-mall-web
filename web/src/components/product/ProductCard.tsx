import Image from "next/image";
import Link from "next/link";
import { discountPercent, formatPrice } from "@/lib/format";
import { bestInstallment } from "@/lib/installment";
import type { PaymentOption, Product } from "@/lib/types";
import { CompareButton } from "./CompareButton";
import { QuickAdd } from "./QuickAdd";
import { WishlistButton } from "./WishlistButton";

/** `quiet`: say nothing while plenty is in stock (cards), only "few left" or "sold out". */
export function StockState({ stock, className = "", quiet = false }: { stock: number; className?: string; quiet?: boolean }) {
  if (quiet && stock > 5) return null;
  const [dot, text] =
    stock > 5 ? ["bg-green-500", "Бэлэн"] : stock > 0 ? ["bg-amber-500", `Цөөн үлдсэн (${stock})`] : ["bg-gray-400", "Дууссан"];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs text-gray-600 ${className}`}>
      <span className={`size-1.5 rounded-full ${dot}`} aria-hidden /> {text}
    </span>
  );
}

/** Works in server and client trees: pass `methods` to show the smallest split payment ("5 хуваан 99,800₮"). */
export function ProductCard({ product, methods, priority = false }: { product: Product; methods?: PaymentOption[] | null; priority?: boolean }) {
  const out = product.stock <= 0;
  const off = discountPercent(product.price, product.salePrice);
  const split = bestInstallment(product.finalPrice, methods);
  // A card for several colors/capacities shows the model's name and its lowest price.
  const many = (product.variantCount ?? 1) > 1;
  const name = many ? product.variantGroup! : product.name;
  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white transition hover:border-primary/40 hover:shadow-lg">
      <Link href={`/products/${product.slug}`} className="relative block aspect-square bg-white">
        {product.images[0] && (
          <Image
            src={product.images[0]}
            alt={name}
            fill
            priority={priority}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
            className={`object-contain p-5 transition duration-300 group-hover:scale-105 ${out ? "opacity-50 grayscale" : ""}`}
          />
        )}
        {off > 0 && (
          <span className="absolute left-2 top-2 rounded-md bg-red-600 px-1.5 py-0.5 text-xs font-bold text-white">-{off}%</span>
        )}
      </Link>
      <div className="absolute right-2 top-2 flex flex-col gap-1.5 transition sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
        <WishlistButton productId={product.id} variant="icon" />
        <CompareButton product={product} variant="icon" />
      </div>
      <div className="flex flex-1 flex-col gap-1 border-t border-gray-100 p-3">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{product.brand.name}</span>
        <Link href={`/products/${product.slug}`} className="line-clamp-2 min-h-10 text-sm font-medium leading-5 hover:text-primary-ink">
          {name}
        </Link>
        {many && <span className="text-xs text-gray-500">{product.variantCount} хувилбартай</span>}
        {!many && <StockState stock={product.stock} quiet />}
        {many && out && <StockState stock={0} />}
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="min-w-0">
            {product.salePrice && <div className="text-xs text-gray-400 line-through">{formatPrice(product.price)}</div>}
            <div className={`text-base font-bold ${product.salePrice ? "text-red-600" : ""}`}>{formatPrice(product.finalPrice)}{many && <span className="inline-block whitespace-nowrap text-xs font-medium">-өөс</span>}</div>
            {split && (
              <div className="truncate text-[11px] text-gray-500" title={`${split.label}: ${split.plan}`}>
                {split.count} хуваан <b className="font-semibold text-gray-700">{formatPrice(split.perPayment)}</b>
              </div>
            )}
          </div>
          <QuickAdd product={product} />
        </div>
      </div>
    </div>
  );
}

export function ProductGrid({ products, methods }: { products: Product[]; methods?: PaymentOption[] | null }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} methods={methods} priority={i < 4} />
      ))}
    </div>
  );
}

/** One line of cards: swipes on small screens, a 5-column grid on large ones. */
export function ProductRow({ products, methods }: { products: Product[]; methods?: PaymentOption[] | null }) {
  return (
    <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 lg:mx-0 lg:scroll-px-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0 lg:pb-0">
      {products.map((p) => (
        <div key={p.id} className="w-44 shrink-0 snap-start sm:w-52 lg:w-auto">
          <ProductCard product={p} methods={methods} />
        </div>
      ))}
    </div>
  );
}
