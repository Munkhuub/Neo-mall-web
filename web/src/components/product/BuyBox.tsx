"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/lib/types";
import { useCartStore } from "@/stores/cart";
import { useUiStore } from "@/stores/ui";
import { WishlistButton } from "./WishlistButton";

export function BuyBox({ product }: { product: Product }) {
  const [qty, setQty] = useState(1);
  const add = useCartStore((s) => s.add);
  const openCart = useUiStore((s) => s.setCartOpen);
  const router = useRouter();
  const out = product.stock <= 0;

  const addToCart = () => {
    const result = add(product, qty);
    if (result === "limited") toast.warning(`Үлдэгдэл ${product.stock} ширхэг тул сагсанд байгаа тоог хязгаарлалаа`);
    return result;
  };

  return (
    <div className="space-y-4">
      {!out && (
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-600">Тоо ширхэг</span>
          <div className="flex items-center rounded-lg border bg-white">
            <button onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Хасах" className="grid size-10 place-items-center disabled:opacity-30">
              <Minus className="size-4" />
            </button>
            <span className="w-10 text-center font-medium" aria-live="polite">{qty}</span>
            <button onClick={() => setQty((q) => Math.min(product.stock, q + 1))} disabled={qty >= product.stock} aria-label="Нэмэх" className="grid size-10 place-items-center disabled:opacity-30">
              <Plus className="size-4" />
            </button>
          </div>
        </div>
      )}
      <div className="flex gap-2">
        <button onClick={() => addToCart() !== "out-of-stock" && openCart(true)} disabled={out} className="h-12 flex-1 whitespace-nowrap rounded-lg border-2 border-primary px-2 text-[15px] font-semibold text-primary-ink sm:text-base hover:bg-primary/5 disabled:border-gray-300 disabled:text-gray-400">
          {out ? "Нөөцөд байхгүй" : "Сагсанд нэмэх"}
        </button>
        {!out && (
          <button
            onClick={() => {
              addToCart();
              router.push("/checkout");
            }}
            className="h-12 flex-1 whitespace-nowrap rounded-lg bg-primary px-2 text-[15px] font-semibold text-primary-foreground hover:opacity-90 sm:text-base"
          >
            Шууд авах
          </button>
        )}
        <WishlistButton productId={product.id} />
      </div>
    </div>
  );
}
