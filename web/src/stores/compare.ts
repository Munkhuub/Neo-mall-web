import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Product } from "@/lib/types";

export const COMPARE_LIMIT = 4;

export type CompareItem = { id: string; slug: string; name: string; image: string | null; categoryId: string };

type CompareState = {
  items: CompareItem[];
  /** Returns false when the list is already full. */
  toggle: (product: Product) => "added" | "removed" | "full";
  remove: (id: string) => void;
  clear: () => void;
};

export const useCompareStore = create<CompareState>()(
  persist(
    (set, get) => ({
      items: [],
      toggle: (product) => {
        const items = get().items;
        if (items.some((i) => i.id === product.id)) {
          set({ items: items.filter((i) => i.id !== product.id) });
          return "removed";
        }
        if (items.length >= COMPARE_LIMIT) return "full";
        set({
          items: [
            ...items,
            { id: product.id, slug: product.slug, name: product.name, image: product.images[0] ?? null, categoryId: product.categoryId },
          ],
        });
        return "added";
      },
      remove: (id) => set({ items: get().items.filter((i) => i.id !== id) }),
      clear: () => set({ items: [] }),
    }),
    { name: "neomall-compare" },
  ),
);
