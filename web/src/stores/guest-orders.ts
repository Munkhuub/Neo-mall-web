import { create } from "zustand";
import { persist } from "zustand/middleware";

type GuestOrders = { keys: Record<string, string>; save: (orderId: string, key: string) => void };

/** Keys of orders placed without an account, kept in this browser so the customer can open them again. */
export const useGuestOrders = create<GuestOrders>()(
  persist((set, get) => ({ keys: {}, save: (orderId, key) => set({ keys: { ...get().keys, [orderId]: key } }) }), {
    name: "neomall-guest-orders",
  }),
);
