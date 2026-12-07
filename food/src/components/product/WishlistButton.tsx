"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import type { Product } from "@/lib/types";
import { useAuthStore } from "@/stores/auth";

export function WishlistButton({ productId }: { productId: string }) {
  const { status } = useAuthStore();
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status !== "authenticated") return;
    api.get<Product[]>("/wishlist").then(({ data }) => setSaved(data.some((p) => p.id === productId))).catch(() => {});
  }, [status, productId]);

  const toggle = async () => {
    if (status !== "authenticated") {
      toast.info("Хүслийн жагсаалтад хадгалахын тулд нэвтэрнэ үү");
      router.push(`/signin?next=${encodeURIComponent(location.pathname)}`);
      return;
    }
    setBusy(true);
    try {
      if (saved) await api.delete(`/wishlist/${productId}`);
      else await api.post(`/wishlist/${productId}`);
      setSaved(!saved);
      toast.success(saved ? "Хүслийн жагсаалтаас хаслаа" : "Хүслийн жагсаалтад нэмлээ");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      onClick={toggle}
      disabled={busy}
      aria-pressed={saved}
      aria-label={saved ? "Хүслийн жагсаалтаас хасах" : "Хүслийн жагсаалтад нэмэх"}
      className="grid size-12 shrink-0 place-items-center rounded-lg border bg-white hover:border-red-300"
    >
      <Heart className={`size-5 ${saved ? "fill-red-500 text-red-500" : ""}`} />
    </button>
  );
}
