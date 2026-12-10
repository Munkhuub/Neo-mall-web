"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";
import { useWishlistStore } from "@/stores/wishlist";

export function WishlistButton({ productId, variant = "box" }: { productId: string; variant?: "box" | "icon" }) {
  const status = useAuthStore((s) => s.status);
  const saved = useWishlistStore((s) => s.ids.has(productId));
  const toggleStore = useWishlistStore((s) => s.toggle);
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    if (status !== "authenticated") {
      toast.info("Дуртай бараагаа хадгалахын тулд нэвтэрнэ үү");
      router.push(`/signin?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    setBusy(true);
    try {
      const now = await toggleStore(productId);
      toast.success(now ? "Хүслийн жагсаалтад нэмлээ" : "Хүслийн жагсаалтаас хаслаа");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const cls =
    variant === "icon"
      ? "grid size-8 place-items-center rounded-full bg-white/90 shadow-sm ring-1 ring-gray-200 hover:ring-red-300"
      : "grid size-12 shrink-0 place-items-center rounded-lg border bg-white hover:border-red-300";
  return (
    <button
      type="button"
      onClick={toggle}
      // While the session is restoring, a signed-in user would otherwise be sent to sign in.
      disabled={busy || status === "loading"}
      aria-pressed={saved}
      aria-label={saved ? "Хүслийн жагсаалтаас хасах" : "Хүслийн жагсаалтад нэмэх"}
      title={saved ? "Хүслийн жагсаалтаас хасах" : "Хүслийн жагсаалтад нэмэх"}
      className={cls}
    >
      <Heart className={`${variant === "icon" ? "size-4" : "size-5"} ${saved ? "fill-red-500 text-red-500" : "text-gray-600"}`} />
    </button>
  );
}
