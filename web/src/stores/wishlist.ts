import { create } from "zustand";
import { api } from "@/lib/api";
import type { Product } from "@/lib/types";

type WishlistState = {
  ids: Set<string>;
  loaded: boolean;
  /** Loads the signed-in user's wishlist once; every heart button reads from here. */
  load: () => Promise<void>;
  toggle: (productId: string) => Promise<boolean>;
  reset: () => void;
};

let loading: Promise<void> | null = null;

export const useWishlistStore = create<WishlistState>((set, get) => ({
  ids: new Set(),
  loaded: false,
  load: () => {
    if (get().loaded) return Promise.resolve();
    loading ??= api
      .get<Product[]>("/wishlist")
      .then(({ data }) => set({ ids: new Set(data.map((p) => p.id)), loaded: true }))
      .catch(() => {})
      .finally(() => {
        loading = null;
      });
    return loading;
  },
  toggle: async (productId) => {
    await get().load(); // a click before the list arrived must not re-add a saved product
    const saved = get().ids.has(productId);
    if (saved) await api.delete(`/wishlist/${productId}`);
    else await api.post(`/wishlist/${productId}`);
    const ids = new Set(get().ids);
    if (saved) ids.delete(productId);
    else ids.add(productId);
    set({ ids });
    return !saved;
  },
  reset: () => set({ ids: new Set(), loaded: false }),
}));
