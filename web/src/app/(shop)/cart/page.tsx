"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { api } from "@/lib/api";
import { useMounted } from "@/lib/use-mounted";
import { formatPrice } from "@/lib/format";
import type { Paged, Product } from "@/lib/types";
import { useQuote } from "@/lib/use-quote";
import { useCartStore } from "@/stores/cart";
import { DiscountRow, LinePrice } from "@/components/cart/LinePrice";

export default function CartPage() {
  const { items, setQuantity, remove, clear, sync } = useCartStore();
  const mounted = useMounted();
  const { quote, subtotal, discount } = useQuote(items, mounted);

  // Refresh price and stock: the cart in localStorage may be days old.
  useEffect(() => {
    const ids = useCartStore.getState().items.map((i) => i.productId);
    if (!ids.length) return;
    api
      .get<Paged<Product>>("/product", { params: { ids: ids.join(","), limit: 100 } })
      .then(({ data }) => sync(data.items))
      .catch(() => {});
  }, [sync]);

  if (!mounted) return null;
  if (!items.length) {
    return <EmptyState icon={ShoppingCart} title="Таны сагс хоосон байна" text="Таалагдсан бараагаа сагсанд нэмээрэй." action={{ href: "/products", label: "Бараа үзэх" }} />;
  }

  return (
    <div>
      <div className="mb-6 flex items-center gap-4">
        <h1 className="text-2xl font-bold">Сагс ({items.length})</h1>
        <button onClick={() => confirm("Сагсыг хоослох уу?") && clear()} className="ml-auto text-sm text-gray-500 hover:text-red-600">
          Бүгдийг устгах
        </button>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <ul className="divide-y rounded-xl border bg-white">
          {items.map((item) => (
            <li key={item.productId} className="flex gap-4 p-4">
              <Link href={`/products/${item.slug}`} className="relative size-20 shrink-0 overflow-hidden rounded-lg border bg-white sm:size-24">
                {item.image && <Image src={item.image} alt="" fill sizes="96px" className="object-contain p-2" />}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex justify-between gap-2">
                  <Link href={`/products/${item.slug}`} className="line-clamp-2 text-sm font-medium hover:text-primary-ink">
                    {item.name}
                  </Link>
                  <button onClick={() => remove(item.productId)} aria-label={`${item.name} хасах`} className="text-gray-400 hover:text-red-600">
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center rounded-lg border">
                    <button onClick={() => setQuantity(item.productId, item.quantity - 1)} disabled={item.quantity <= 1} aria-label="Хасах" className="grid size-8 place-items-center disabled:opacity-30">
                      <Minus className="size-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm">{item.quantity}</span>
                    <button onClick={() => setQuantity(item.productId, item.quantity + 1)} disabled={item.quantity >= item.stock} aria-label="Нэмэх" className="grid size-8 place-items-center disabled:opacity-30">
                      <Plus className="size-3.5" />
                    </button>
                  </div>
                  {item.quantity >= item.stock && <span className="text-xs text-amber-600">Үлдэгдэл: {item.stock}</span>}
                  <LinePrice item={item} quote={quote} />
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit space-y-3 rounded-xl border bg-white p-5">
          <h2 className="font-semibold">Захиалгын дүн</h2>
          <div className="flex justify-between text-sm">
            <span>Барааны үнэ</span>
            <span>{formatPrice(subtotal + discount)}</span>
          </div>
          <DiscountRow discount={discount} />
          <div className="flex justify-between border-t pt-3 font-bold">
            <span>Нийт</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          <p className="text-xs text-gray-500">Хүргэлтийн төлбөрийг дараагийн алхамд тооцно.</p>
          <Link href="/checkout" className="block rounded-lg bg-primary py-3 text-center font-semibold text-primary-foreground hover:opacity-90">
            Захиалга хийх
          </Link>
          <Link href="/products" className="block text-center text-sm font-medium text-primary-ink">
            Худалдан авалтаа үргэлжлүүлэх
          </Link>
        </aside>
      </div>
    </div>
  );
}
