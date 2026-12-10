"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, LayoutGrid } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CategoryIcon } from "./CategoryIcon";
import type { CategoryNode } from "./Header";

/** Desktop "all categories" panel: top-level list on the left, the hovered one's children on the right. */
export function MegaMenu({ categories }: { categories: CategoryNode[] }) {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState(categories[0]?.id);
  const active = categories.find((c) => c.id === activeId) ?? categories[0];
  const close = () => setOpen(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="hidden h-10 shrink-0 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 lg:flex">
        <LayoutGrid className="size-4" /> Ангилал
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={10} className="flex w-[min(880px,90vw)] p-0">
        <ul className="w-64 shrink-0 border-r py-2" role="menu">
          {categories.map((c) => (
            <li key={c.id} role="none">
              <Link
                role="menuitem"
                href={`/products?category=${c.slug}`}
                onClick={close}
                onMouseEnter={() => setActiveId(c.id)}
                onFocus={() => setActiveId(c.id)}
                className={`flex items-center gap-3 px-4 py-2.5 text-sm ${c.id === active?.id ? "bg-primary/5 font-semibold text-primary-ink" : "text-gray-700"}`}
              >
                <CategoryIcon name={c.name} className="size-4 shrink-0" />
                <span className="flex-1">{c.name}</span>
                {c.children.length > 0 && <ChevronRight className="size-4 text-gray-400" />}
              </Link>
            </li>
          ))}
        </ul>
        {active && (
          <div className="min-h-72 flex-1 p-6">
            <Link href={`/products?category=${active.slug}`} onClick={close} className="text-lg font-bold hover:text-primary-ink">
              {active.name}
            </Link>
            {active.children.length > 0 ? (
              <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1 xl:grid-cols-3">
                {active.children.map((child) => (
                  <li key={child.id}>
                    <Link href={`/products?category=${child.slug}`} onClick={close} className="block rounded px-2 py-1.5 text-sm text-gray-600 hover:bg-gray-50 hover:text-primary-ink">
                      {child.name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-gray-500">Энэ ангиллын бүх барааг үзэх</p>
            )}
            <Link href={`/products?category=${active.slug}`} onClick={close} className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-primary-ink">
              Бүгдийг үзэх <ChevronRight className="size-4" />
            </Link>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
