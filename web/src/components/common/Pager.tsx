import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Link-based pagination that keeps the other query params. */
export function Pager({
  page,
  totalPages,
  basePath,
  params,
}: {
  page: number;
  totalPages: number;
  basePath: string;
  params: Record<string, string | string[] | undefined>;
}) {
  if (totalPages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (k === "page" || v === undefined) continue;
      for (const value of Array.isArray(v) ? v : [v]) sp.append(k, value);
    }
    if (p > 1) sp.set("page", String(p));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 2,
  );
  const cell = "grid h-9 min-w-9 place-items-center rounded-md border px-2 text-sm";
  return (
    <nav className="mt-8 flex items-center justify-center gap-1" aria-label="Хуудаслалт">
      {page > 1 && (
        <Link href={href(page - 1)} className={`${cell} bg-white hover:bg-gray-100`} aria-label="Өмнөх">
          <ChevronLeft className="size-4" />
        </Link>
      )}
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-1">
          {i > 0 && p - pages[i - 1] > 1 && <span className="px-1 text-gray-400">…</span>}
          <Link
            href={href(p)}
            aria-current={p === page ? "page" : undefined}
            className={`${cell} ${p === page ? "border-primary bg-primary text-primary-foreground" : "bg-white hover:bg-gray-100"}`}
          >
            {p}
          </Link>
        </span>
      ))}
      {page < totalPages && (
        <Link href={href(page + 1)} className={`${cell} bg-white hover:bg-gray-100`} aria-label="Дараах">
          <ChevronRight className="size-4" />
        </Link>
      )}
    </nav>
  );
}
