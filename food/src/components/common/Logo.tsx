import Link from "next/link";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`flex items-center gap-2 font-bold text-xl tracking-tight ${className}`}>
      <span className="grid size-8 place-items-center rounded-lg bg-primary text-sm text-white">N</span>
      <span>
        Neo<span className="text-primary">Mall</span>
      </span>
    </Link>
  );
}
