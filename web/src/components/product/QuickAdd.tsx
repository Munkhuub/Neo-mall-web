"use client";

import { ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/lib/types";
import { useCartStore } from "@/stores/cart";
import { useUiStore } from "@/stores/ui";

export function QuickAdd({ product }: { product: Product }) {
  const add = useCartStore((s) => s.add);
  const openCart = useUiStore((s) => s.setCartOpen);
  if (product.stock <= 0) return null;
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
