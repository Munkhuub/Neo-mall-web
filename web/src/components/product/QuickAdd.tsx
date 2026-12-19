"use client";

import Link from "next/link";
import { ChevronRight, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/lib/types";
import { useCartStore } from "@/stores/cart";
import { useUiStore } from "@/stores/ui";

export function QuickAdd({ product }: { product: Product }) {
  const add = useCartStore((s) => s.add);
  const openCart = useUiStore((s) => s.setCartOpen);
  if (product.stock <= 0) return null;
  // Several colors/capacities: the customer chooses on the product page.
  if ((product.variantCount ?? 1) > 1) {
    return (
      <Link
        href={`/products/${product.slug}`}
        aria-label={`${product.variantGroup}: хувилбар сонгох`}
        className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground transition hover:opacity-90"
      >
        <ChevronRight className="size-5" />
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-label={`${product.name} сагсанд нэмэх`}
      onClick={() => {
        const result = add(product);
        if (result === "limited") toast.warning(`Үлдэгдэл ${product.stock} ширхэг тул нэмэх боломжгүй`);
        else openCart(true);
      }}
      className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground transition hover:opacity-90"
    >
      <ShoppingCart className="size-4" />
    </button>
  );
}
