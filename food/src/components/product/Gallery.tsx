"use client";

import Image from "next/image";
import { useState } from "react";

export function Gallery({ images, alt }: { images: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  if (!images.length) return <div className="aspect-square rounded-2xl bg-gray-100" />;
  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square overflow-hidden rounded-2xl border bg-white">
        <Image src={images[active]} alt={alt} fill priority sizes="(max-width: 1024px) 100vw, 600px" className="object-contain p-6" />
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {images.map((src, i) => (
            <button
              key={src + i}
              onClick={() => setActive(i)}
              aria-label={`Зураг ${i + 1}`}
              aria-pressed={i === active}
              className={`relative size-20 shrink-0 overflow-hidden rounded-lg border-2 bg-white ${i === active ? "border-primary" : "border-transparent"}`}
            >
              <Image src={src} alt="" fill sizes="80px" className="object-contain p-1" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
