"use client";

import { useEffect, useState } from "react";
import { GitCompareArrows } from "lucide-react";
import { toast } from "sonner";
import type { Product } from "@/lib/types";
import { COMPARE_LIMIT, useCompareStore } from "@/stores/compare";

export function CompareButton({ product, variant = "box" }: { product: Product; variant?: "box" | "icon" }) {
  const toggle = useCompareStore((s) => s.toggle);
  const inList = useCompareStore((s) => s.items.some((i) => i.id === product.id));
  // The list is persisted, so only trust it after mount.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const active = mounted && inList;

  const onClick = () => {
    const result = toggle(product);
    if (result === "full") toast.warning(`Нэг дор ${COMPARE_LIMIT} хүртэл бараа харьцуулна`);
    else if (result === "added") toast.success("Харьцуулах жагсаалтад нэмлээ");
  };

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        aria-label={active ? "Харьцуулалтаас хасах" : "Харьцуулах"}
        title={active ? "Харьцуулалтаас хасах" : "Харьцуулах"}
        className={`grid size-8 place-items-center rounded-full shadow-sm ring-1 ${active ? "bg-primary text-primary-foreground ring-primary" : "bg-white/90 text-gray-600 ring-gray-200 hover:ring-primary"}`}
      >
        <GitCompareArrows className="size-4" />
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center gap-2 text-sm font-medium ${active ? "text-primary-ink" : "text-gray-600 hover:text-primary-ink"}`}
    >
      <GitCompareArrows className="size-4" />
      {active ? "Харьцуулж байна" : "Харьцуулах"}
    </button>
  );
}
