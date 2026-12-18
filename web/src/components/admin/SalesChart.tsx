"use client";

import { useState } from "react";
import { formatPrice } from "@/lib/format";

type Day = { day: string; sales: number; orders: number };

const compact = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n);

/** Daily sales for the last 30 days (Ulaanbaatar time). Single series, so no legend; the title names it. */
export function SalesChart({ daily }: { daily: Day[] }) {
  const [hover, setHover] = useState<number | null>(null);
  // Today in Ulaanbaatar (UTC+8), read once so re-renders draw the same 30 days.
  const [ubToday] = useState(() => new Date(Date.now() + 8 * 3600_000));

  // Fill missing days with zero so the time axis is continuous.
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const days: Day[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(ubToday.getTime() - i * 86400_000).toISOString().slice(0, 10);
    days.push(byDay.get(d) ?? { day: d, sales: 0, orders: 0 });
  }
  const max = Math.max(...days.map((d) => d.sales), 1);
  // Round the axis top to a tidy number.
  const step = 10 ** Math.floor(Math.log10(max));
  const top = Math.ceil(max / step) * step;
  const ticks = [0, top / 2, top];
  const h = 180;

  return (
    <figure>
      <figcaption className="mb-4 text-sm font-semibold">Өдрийн борлуулалт, сүүлийн 30 хоног (₮)</figcaption>
      <div className="flex gap-2">
        <div className="relative w-10 shrink-0 text-right text-[11px] text-gray-500" style={{ height: h }} aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: h - (t / top) * h }}>
              {compact(t)}
            </span>
          ))}
        </div>
        <div className="relative flex-1" style={{ height: h }}>
          {ticks.map((t) => (
            <div key={t} className={`absolute inset-x-0 border-t ${t === 0 ? "border-gray-300" : "border-gray-100"}`} style={{ top: h - (t / top) * h }} aria-hidden />
          ))}
          <div className="absolute inset-0 flex items-end gap-[2px]">
            {days.map((d, i) => (
              <button
                key={d.day}
                type="button"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={`${d.day}: ${formatPrice(d.sales)}, ${d.orders} захиалга`}
                className="group flex h-full flex-1 items-end justify-center outline-none"
              >
                <span
                  className={`block w-full max-w-6 rounded-t-[4px] transition-colors ${hover === i ? "bg-[#1d4ed8]" : "bg-[#2563eb]"}`}
                  style={{ height: d.sales ? Math.max(2, (d.sales / top) * h) : 0 }}
                />
              </button>
            ))}
          </div>
          {hover !== null && (
            <div
              role="tooltip"
              className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-md border bg-white px-3 py-2 text-xs shadow-lg"
              style={{ left: `${((hover + 0.5) / days.length) * 100}%`, bottom: Math.min(h - 40, (days[hover].sales / top) * h + 8) }}
            >
              <div className="font-semibold">{days[hover].day}</div>
              <div>{formatPrice(days[hover].sales)}</div>
              <div className="text-gray-500">{days[hover].orders} захиалга</div>
            </div>
          )}
        </div>
      </div>
      <div className="ml-12 mt-1 flex justify-between text-[11px] text-gray-500" aria-hidden>
        <span>{days[0].day.slice(5)}</span>
        <span>{days[14].day.slice(5)}</span>
        <span>{days[29].day.slice(5)}</span>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs text-gray-500">Хүснэгтээр харах</summary>
        <table className="mt-2 w-full text-xs">
          <thead>
            <tr className="text-left text-gray-500"><th className="py-1">Өдөр</th><th>Борлуулалт</th><th>Захиалга</th></tr>
          </thead>
          <tbody>
            {days.filter((d) => d.orders).map((d) => (
              <tr key={d.day} className="border-t"><td className="py-1">{d.day}</td><td>{formatPrice(d.sales)}</td><td>{d.orders}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
