import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Product } from "@/lib/types";
import { fullName } from "@/lib/variants";

export type CartItem = {
  productId: string;
  slug: string;
  name: string;
  image: string | null;
  price: number;
  stock: number;
  quantity: number;
};

type CartState = {
  items: CartItem[];
  add: (product: Product, quantity?: number) => "added" | "limited" | "out-of-stock";
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  /** Refresh price/stock from the server; drops products that no longer sell. */
  sync: (products: Product[]) => void;
};

const clamp = (q: number, stock: number) => Math.max(1, Math.min(q, stock));

/** Cart lives in localStorage so guests keep it across visits (TDD: Zustand + localStorage). */
export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (product, quantity = 1) => {
        if (product.stock <= 0) return "out-of-stock";
        const existing = get().items.find((i) => i.productId === product.id);
        const wanted = (existing?.quantity ?? 0) + quantity;
        const next = clamp(wanted, product.stock);
        const item: CartItem = {
          productId: product.id,
          slug: product.slug,
          name: fullName(product),
          image: product.images[0] ?? null,
          price: product.finalPrice,
          stock: product.stock,
          quantity: next,
        };
        set({
          items: existing
            ? get().items.map((i) => (i.productId === product.id ? item : i))
            : [...get().items, item],
        });
        return next < wanted ? "limited" : "added";
      },
      setQuantity: (productId, quantity) =>
        set({
          items: get().items.map((i) => (i.productId === productId ? { ...i, quantity: clamp(quantity, i.stock) } : i)),
        }),
      remove: (productId) => set({ items: get().items.filter((i) => i.productId !== productId) }),
      clear: () => set({ items: [] }),
      sync: (products) => {
        const byId = new Map(products.map((p) => [p.id, p]));
        set({
          items: get()
            .items.filter((i) => (byId.get(i.productId)?.stock ?? 0) > 0)
            .map((i) => {
              const p = byId.get(i.productId)!;
              return { ...i, price: p.finalPrice, stock: p.stock, name: fullName(p), quantity: clamp(i.quantity, p.stock) };
            }),
        });
      },
    }),
    { name: "neomall-cart" },
  ),
);

export const cartSubtotal = (items: CartItem[]) => items.reduce((s, i) => s + i.price * i.quantity, 0);
export const cartCount = (items: CartItem[]) => items.reduce((s, i) => s + i.quantity, 0);
