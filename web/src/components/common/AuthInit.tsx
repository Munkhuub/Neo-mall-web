"use client";

import { useEffect } from "react";
import { refreshSession } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";
import { useWishlistStore } from "@/stores/wishlist";

/** Restores the session from the refresh cookie on first load and keeps the wishlist in step with it. */
export function AuthInit() {
  const status = useAuthStore((s) => s.status);
  useEffect(() => {
    refreshSession();
  }, []);
  useEffect(() => {
    if (status === "authenticated") useWishlistStore.getState().load();
    if (status === "guest") useWishlistStore.getState().reset();
  }, [status]);
  return null;
}
