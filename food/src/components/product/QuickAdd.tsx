"use client";

import { ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/lib/types";
import { useCartStore } from "@/stores/cart";

export function QuickAdd({ product }: { product: Product }) {
  const add = useCartStore((s) => s.add);
  if (product.stock <= 0) return null;
  return (
    <button
      type="button"
      aria-label={`${product.name} сагсанд нэмэх`}
      onClick={() => {
        const result = add(product);
        if (result === "limited") toast.warning(`Үлдэгдэл ${product.stock} ширхэг тул нэмэх боломжгүй`);
        else toast.success("Сагсанд нэмлээ");
      }}
      className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary transition hover:bg-primary hover:text-white"
    >
      <ShoppingCart className="size-4" />
    </button>
  );
}
