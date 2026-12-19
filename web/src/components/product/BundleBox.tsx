"use client";

import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { formatPrice } from "@/lib/format";
import type { BundleOffer, Product } from "@/lib/types";
import { fullName } from "@/lib/variants";
import { useCartStore } from "@/stores/cart";
import { useUiStore } from "@/stores/ui";

/** "Buy together" accessories. The API takes the discount off when both are in one order; this only fills the cart. */
export function BundleBox({ product, offers }: { product: Product; offers: BundleOffer[] }) {
  const add = useCartStore((s) => s.add);
  const openCart = useUiStore((s) => s.setCartOpen);
  const usable = offers.filter((o) => o.product.stock > 0);
  if (!usable.length || product.stock <= 0) return null;

  const addBoth = (accessory: Product) => {
    if (!useCartStore.getState().items.some((i) => i.productId === product.id)) add(product);
    add(accessory);
    openCart(true);
  };

  return (
    <section className="mt-6 rounded-2xl border bg-white p-4 sm:p-6">
      <h2 className="text-lg font-bold">Хамт авбал хямд</h2>
      <p className="mb-4 text-sm text-gray-500">{product.variantGroup ?? product.name}-тай нэг захиалгаар авахад хямдарна.</p>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {usable.map(({ product: a, discountPercent }) => {
          const price = Math.round((a.finalPrice * (100 - discountPercent)) / 100);
          return (
            <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-xl border p-3 sm:flex-nowrap">
              <Link href={`/products/${a.slug}`} className="relative size-20 shrink-0">
                {a.images[0] && <Image src={a.images[0]} alt="" fill sizes="80px" className="object-contain" />}
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/products/${a.slug}`} className="line-clamp-2 text-sm font-medium hover:text-primary-ink">{fullName(a)}</Link>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
                  <span className={`font-bold ${discountPercent ? "text-red-600" : ""}`}>{formatPrice(price)}</span>
                  {discountPercent > 0 && (
                    <>
                      <s className="text-xs text-gray-400">{formatPrice(a.finalPrice)}</s>
                      <span className="rounded bg-red-600 px-1.5 py-0.5 text-xs font-bold text-white">-{discountPercent}%</span>
                    </>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => addBoth(a)}
                aria-label={`${fullName(a)} хамт сагсанд нэмэх`}
                className="flex h-10 w-full shrink-0 items-center justify-center gap-1 rounded-lg sm:w-auto bg-primary px-3 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                <Plus className="size-4" /> Хамт авах
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
