"use client";

import Image from "next/image";
import { useState } from "react";
import { ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export function Gallery({ images, alt }: { images: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState(false);
  if (!images.length) return <div className="aspect-square rounded-xl bg-gray-100" />;
  const step = (d: number) => setActive((i) => (i + d + images.length) % images.length);

  const thumbs = (size: string) =>
    images.length > 1 && (
      <div className="flex gap-2 overflow-x-auto">
        {images.map((src, i) => (
          <button
            key={src + i}
            onClick={() => setActive(i)}
            aria-label={`Зураг ${i + 1}`}
            aria-pressed={i === active}
            className={`relative ${size} shrink-0 overflow-hidden rounded-lg border-2 bg-white ${i === active ? "border-primary" : "border-gray-100"}`}
          >
            <Image src={src} alt="" fill sizes="80px" className="object-contain p-1" />
          </button>
        ))}
      </div>
    );

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => setZoom(true)}
        aria-label="Зургийг томруулах"
        className="group relative aspect-square cursor-zoom-in overflow-hidden rounded-xl bg-white"
      >
        <Image src={images[active]} alt={alt} fill priority sizes="(max-width: 1024px) 100vw, 560px" className="object-contain p-4" />
        <span className="absolute bottom-3 right-3 grid size-9 place-items-center rounded-full bg-white/90 text-gray-600 opacity-0 shadow ring-1 ring-gray-200 transition group-hover:opacity-100">
          <ZoomIn className="size-4" />
        </span>
      </button>
      {thumbs("size-16 sm:size-20")}

      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent className="max-w-[calc(100%-2rem)] gap-3 p-4 sm:max-w-4xl">
          <DialogTitle className="sr-only">{alt}</DialogTitle>
          <DialogDescription className="sr-only">Зургийн цомог</DialogDescription>
          <div className="relative aspect-square max-h-[75vh] w-full bg-white sm:aspect-[4/3]">
            <Image src={images[active]} alt={alt} fill sizes="(max-width: 1024px) 100vw, 900px" className="object-contain" />
            {images.length > 1 && (
              <>
                <button onClick={() => step(-1)} aria-label="Өмнөх зураг" className="absolute left-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white shadow ring-1 ring-gray-200">
                  <ChevronLeft className="size-5" />
                </button>
                <button onClick={() => step(1)} aria-label="Дараагийн зураг" className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white shadow ring-1 ring-gray-200">
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}
          </div>
          {thumbs("size-14")}
        </DialogContent>
      </Dialog>
    </div>
  );
}
