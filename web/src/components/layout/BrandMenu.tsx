"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { LayoutGrid } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Brand } from "@/lib/types";

export function BrandGrid({ brands, onSelect, className = "" }: { brands: Brand[]; onSelect?: () => void; className?: string }) {
  return (
    <ul className={`grid gap-2 ${className}`}>
      {brands.map((b) => (
        <li key={b.id}>
          <Link
            href={`/products?brand=${b.slug}`}
            onClick={onSelect}
            className="relative grid h-20 place-items-center rounded-lg border bg-white p-2 text-center text-sm font-semibold transition hover:border-primary hover:shadow-sm"
          >
            {b.logo ? <Image src={b.logo} alt={b.name} fill sizes="160px" className="object-contain p-5" /> : b.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Desktop brand panel. Categories are in the row below the header, so they are not repeated here. */
export function BrandMenu({ brands }: { brands: Brand[] }) {
  const [open, setOpen] = useState(false);
  if (!brands.length) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="hidden h-10 shrink-0 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 lg:flex">
        <LayoutGrid className="size-4" /> Брэндүүд
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={10} className="max-h-[70vh] w-[min(720px,90vw)] overflow-y-auto p-4">
        <BrandGrid brands={brands} onSelect={() => setOpen(false)} className="grid-cols-4" />
      </PopoverContent>
    </Popover>
  );
}
