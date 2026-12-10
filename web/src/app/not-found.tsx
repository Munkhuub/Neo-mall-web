import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-6xl font-bold text-primary-ink">404</p>
      <h1 className="text-xl font-semibold">Хуудас олдсонгүй</h1>
      <Link href="/" className="mt-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Нүүр хуудас руу</Link>
    </div>
  );
}
