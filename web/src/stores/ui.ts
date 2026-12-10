import { create } from "zustand";

/** Transient UI state shared across the shop (not persisted). */
export const useUiStore = create<{ cartOpen: boolean; setCartOpen: (open: boolean) => void }>((set) => ({
  cartOpen: false,
  setCartOpen: (cartOpen) => set({ cartOpen }),
}));
