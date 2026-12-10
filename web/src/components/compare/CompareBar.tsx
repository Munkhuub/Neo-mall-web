"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { GitCompareArrows, X } from "lucide-react";
import { COMPARE_LIMIT, useCompareStore } from "@/stores/compare";

/** Sticky tray listing the products picked for comparison. */
export function CompareBar() {
  const { items, remove, clear } = useCompareStore();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || !items.length || pathname === "/compare" || pathname.startsWith("/checkout")) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-white/95 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5">
        <GitCompareArrows className="hidden size-5 text-primary-ink sm:block" />
        <ul className="flex min-w-0 flex-1 gap-2 overflow-x-auto">
          {items.map((i) => (
            <li key={i.id} className="relative flex shrink-0 items-center gap-2 rounded-lg border bg-white py-1 pl-1 pr-7">
              <span className="relative size-9 overflow-hidden rounded bg-white">
                {i.image && <Image src={i.image} alt="" fill sizes="36px" className="object-contain" />}
              </span>
              <span className="hidden max-w-36 truncate text-xs md:block">{i.name}</span>
              <button onClick={() => remove(i.id)} aria-label={`${i.name} хасах`} className="absolute right-1 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                <X className="size-3.5" />
              </button>
            </li>
          ))}
          {Array.from({ length: COMPARE_LIMIT - items.length }).map((_, i) => (
            <li key={`empty-${i}`} className="hidden size-11 shrink-0 rounded-lg border border-dashed sm:block" aria-hidden />
          ))}
        </ul>
        <button onClick={clear} className="hidden text-sm text-gray-500 hover:text-gray-800 sm:block">
          Цэвэрлэх
        </button>
        <Link
          href="/compare"
          aria-disabled={items.length < 2}
          className={`shrink-0 rounded-lg px-4 py-2.5 text-sm font-semibold text-primary-foreground ${items.length < 2 ? "pointer-events-none bg-gray-300" : "bg-primary hover:opacity-90"}`}
        >
          Харьцуулах ({items.length})
        </Link>
      </div>
    </div>
  );
}
