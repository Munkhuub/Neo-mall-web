"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from "@/components/ui/carousel";
import type { Banner } from "@/lib/types";

export function BannerCarousel({ banners }: { banners: Banner[] }) {
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setCurrent(api.selectedScrollSnap());
    api.on("select", onSelect);
    const timer = setInterval(() => api.scrollNext(), 6000);
    return () => {
      clearInterval(timer);
      api.off("select", onSelect);
    };
  }, [api]);

  if (!banners.length) return null;
  return (
    <section aria-label="Онцлох санал" className="relative">
      <Carousel setApi={setApi} opts={{ loop: true }}>
        <CarouselContent className="ml-0">
          {banners.map((b, i) => {
            const img = (
              // The whole picture is always shown. One that isn't 16:6 gets a blurred copy of itself at the sides, not a crop.
              <div className="relative aspect-[16/6] overflow-hidden rounded-xl bg-gray-100">
                <Image src={b.image} alt="" aria-hidden fill sizes="200px" className="scale-110 object-cover blur-xl" />
                <Image src={b.image} alt={b.title ?? "Neo Mall"} fill priority={i === 0} sizes="(max-width: 1280px) 100vw, 1280px" className="object-contain" />
              </div>
            );
            return (
              <CarouselItem key={b.id} className="pl-0">
                {b.link ? <Link href={b.link}>{img}</Link> : img}
              </CarouselItem>
            );
          })}
        </CarouselContent>
        {banners.length > 1 && (
          <>
            <CarouselPrevious className="left-3 hidden sm:flex" />
            <CarouselNext className="right-3 hidden sm:flex" />
          </>
        )}
      </Carousel>
      {banners.length > 1 && (
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
          {banners.map((b, i) => (
            <button
              key={b.id}
              aria-label={`Баннер ${i + 1}`}
              onClick={() => api?.scrollTo(i)}
              className={`h-1.5 rounded-full transition-all ${i === current ? "w-6 bg-white" : "w-1.5 bg-white/60"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
