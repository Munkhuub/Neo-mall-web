import Image from "next/image";
import Link from "next/link";
import { Price } from "@/components/common/Price";
import type { Product } from "@/lib/types";
import { QuickAdd } from "./QuickAdd";

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const out = product.stock <= 0;
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border bg-white transition hover:shadow-md">
      <Link href={`/products/${product.slug}`} className="relative block aspect-square bg-gray-50">
        {product.images[0] && (
          <Image
            src={product.images[0]}
            alt={product.name}
            fill
            priority={priority}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
            className={`object-contain p-4 transition group-hover:scale-105 ${out ? "opacity-50" : ""}`}
          />
        )}
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          {product.salePrice && <span className="rounded bg-red-600 px-2 py-0.5 text-xs font-semibold text-white">Хямдрал</span>}
          {out && <span className="rounded bg-gray-700 px-2 py-0.5 text-xs font-semibold text-white">Дууссан</span>}
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <span className="text-xs uppercase tracking-wide text-gray-500">{product.brand.name}</span>
        <Link href={`/products/${product.slug}`} className="line-clamp-2 min-h-10 text-sm font-medium hover:text-primary">
          {product.name}
        </Link>
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <Price price={product.price} salePrice={product.salePrice} size="sm" />
          <QuickAdd product={product} />
        </div>
      </div>
    </div>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={i < 4} />
      ))}
    </div>
  );
}
