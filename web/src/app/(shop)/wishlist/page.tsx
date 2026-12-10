"use client";

import { useEffect, useState } from "react";
import { Heart, Loader2 } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { RequireAuth } from "@/components/common/RequireAuth";
import { AccountNav } from "@/components/layout/AccountNav";
import { ProductGrid } from "@/components/product/ProductCard";
import { api } from "@/lib/api";
import type { Product } from "@/lib/types";
import { useWishlistStore } from "@/stores/wishlist";

function Wishlist() {
  const [fetched, setItems] = useState<Product[] | null>(null);
  // Hearts toggle the shared store; drop un-saved items without refetching.
  const ids = useWishlistStore((s) => s.ids);
  const loaded = useWishlistStore((s) => s.loaded);
  const items = fetched && loaded ? fetched.filter((p) => ids.has(p.id)) : fetched;
  useEffect(() => {
    api.get<Product[]>("/wishlist").then(({ data }) => setItems(data));
  }, []);
  if (!items) return <Loader2 className="mx-auto size-6 animate-spin text-gray-400" />;
  if (!items.length) return <EmptyState icon={Heart} title="Хүслийн жагсаалт хоосон" text="Барааны хуудсан дээрх ♡ товчоор хадгална." action={{ href: "/products", label: "Бараа үзэх" }} />;
  return <ProductGrid products={items} />;
}

export default function WishlistPage() {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Хүслийн жагсаалт</h1>
      <AccountNav />
      <RequireAuth>
        <Wishlist />
      </RequireAuth>
    </div>
  );
}
