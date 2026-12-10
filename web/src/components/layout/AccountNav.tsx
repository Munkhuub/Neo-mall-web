"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/account", label: "Миний мэдээлэл" },
  { href: "/account/orders", label: "Миний захиалга" },
  { href: "/wishlist", label: "Хүслийн жагсаалт" },
];

export function AccountNav() {
  const pathname = usePathname();
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto border-b">
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium ${pathname === l.href ? "border-primary text-primary-ink" : "border-transparent text-gray-600"}`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
