"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import type { Paged, Product } from "@/lib/types";
import { useQuote } from "@/lib/use-quote";
import { cartCount, useCartStore } from "@/stores/cart";
import { useUiStore } from "@/stores/ui";
import { DiscountRow, LinePrice } from "./LinePrice";

/** Slide-in cart, opened from the header and after "add to cart". */
export function CartDrawer() {
  const open = useUiStore((s) => s.cartOpen);
  const setOpen = useUiStore((s) => s.setCartOpen);
  const { items, setQuantity, remove, sync } = useCartStore();

  // Refresh price and stock each time it opens: the persisted cart may be stale.
  useEffect(() => {
    if (!open) return;
    const ids = useCartStore.getState().items.map((i) => i.productId);
    if (!ids.length) return;
    api
      .get<Paged<Product>>("/product", { params: { ids: ids.join(","), limit: 100 } })
      .then(({ data }) => sync(data.items))
      .catch(() => {});
  }, [open, sync]);

  const close = () => setOpen(false);
  const { quote, subtotal, discount } = useQuote(items, open);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-[440px]">
        <SheetHeader className="border-b">
          <SheetTitle>Миний сагс ({cartCount(items)})</SheetTitle>
          <SheetDescription className="sr-only">Сагсанд байгаа бараанууд</SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <ShoppingCart className="size-10 text-gray-300" />
            <p className="font-medium">Таны сагс хоосон байна</p>
            <Link href="/products" onClick={close} className="text-sm font-medium text-primary-ink">
              Бараа үзэх
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y overflow-y-auto px-4">
              {items.map((item) => (
                <li key={item.productId} className="flex gap-3 py-4">
                  <Link href={`/products/${item.slug}`} onClick={close} className="relative size-20 shrink-0 overflow-hidden rounded-lg border bg-white">
                    {item.image && <Image src={item.image} alt="" fill sizes="80px" className="object-contain p-1.5" />}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex justify-between gap-2">
                      <Link href={`/products/${item.slug}`} onClick={close} className="line-clamp-2 text-sm font-medium hover:text-primary-ink">
                        {item.name}
                      </Link>
                      <button onClick={() => remove(item.productId)} aria-label={`${item.name} хасах`} className="self-start text-gray-400 hover:text-red-600">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <div className="mt-auto flex items-center justify-between gap-2">
                      <div className="flex items-center rounded-lg border">
                        <button onClick={() => setQuantity(item.productId, item.quantity - 1)} disabled={item.quantity <= 1} aria-label="Хасах" className="grid size-8 place-items-center disabled:opacity-30">
                          <Minus className="size-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm" aria-live="polite">{item.quantity}</span>
                        <button onClick={() => setQuantity(item.productId, item.quantity + 1)} disabled={item.quantity >= item.stock} aria-label="Нэмэх" className="grid size-8 place-items-center disabled:opacity-30">
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                      <span className="text-sm"><LinePrice item={item} quote={quote} /></span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-3 border-t bg-gray-50 p-4">
              <DiscountRow discount={discount} />
              <div className="flex justify-between text-base font-bold">
                <span>Нийт</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              <p className="text-xs text-gray-500">Хүргэлтийн төлбөрийг захиалах үед тооцно.</p>
              <div className="grid grid-cols-2 gap-2">
                <Link href="/cart" onClick={close} className="rounded-lg border border-primary py-3 text-center text-sm font-semibold text-primary-ink hover:bg-primary/5">
                  Сагс харах
                </Link>
                <Link href="/checkout" onClick={close} className="rounded-lg bg-primary py-3 text-center text-sm font-semibold text-primary-foreground hover:opacity-90">
                  Захиалах
                </Link>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
