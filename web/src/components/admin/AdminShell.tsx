"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, Boxes, CreditCard, FolderTree, HandCoins, Image as ImageIcon, LayoutDashboard, Menu, Package, ShoppingBag, Store, Tags, Users, X } from "lucide-react";
import { Logo } from "@/components/common/Logo";
import { RequireAuth } from "@/components/common/RequireAuth";

const nav = [
  { href: "/admin", label: "Хянах самбар", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Захиалга", icon: ShoppingBag },
  { href: "/admin/loans", label: "Зээлийн хүсэлт", icon: HandCoins },
  { href: "/admin/products", label: "Бүтээгдэхүүн", icon: Package },
  { href: "/admin/inventory", label: "Нөөц", icon: Boxes },
  { href: "/admin/categories", label: "Ангилал", icon: FolderTree },
  { href: "/admin/brands", label: "Брэнд", icon: Tags },
  { href: "/admin/banners", label: "Баннер", icon: ImageIcon },
  { href: "/admin/payments", label: "Төлбөрийн тайлан", icon: CreditCard },
  { href: "/admin/users", label: "Хэрэглэгч", icon: Users },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/admin" ? pathname === href : pathname.startsWith(href));

  const links = (
    <nav className="space-y-1 p-3">
      {nav.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={() => setOpen(false)}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${active(href) ? "bg-primary text-primary-foreground" : "text-gray-700 hover:bg-gray-100"}`}
        >
          <Icon className="size-4" /> {label}
        </Link>
      ))}
      <Link href="/" className="mt-4 flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-gray-500 hover:bg-gray-100">
        <Store className="size-4" /> Дэлгүүр рүү
      </Link>
    </nav>
  );

  return (
    <RequireAuth admin>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r bg-white lg:block">
          <div className="flex h-16 items-center gap-2 border-b px-4">
            <Logo />
            <BarChart3 className="ml-auto size-4 text-gray-300" />
          </div>
          {links}
        </aside>
        {open && (
          <div className="fixed inset-0 z-50 bg-black/30 lg:hidden" onClick={() => setOpen(false)}>
            <aside className="h-full w-64 bg-white" onClick={(e) => e.stopPropagation()}>
              <div className="flex h-16 items-center justify-between border-b px-4">
                <Logo />
                <button onClick={() => setOpen(false)} aria-label="Хаах"><X className="size-5" /></button>
              </div>
              {links}
            </aside>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <header className="flex h-16 items-center border-b bg-white px-4 lg:hidden">
            <button onClick={() => setOpen(true)} aria-label="Цэс"><Menu className="size-5" /></button>
            <span className="ml-3 font-semibold">Админ</span>
          </header>
          <main className="p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </RequireAuth>
  );
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export const btn = "inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50";
export const btnPrimary = `${btn} bg-primary text-primary-foreground hover:opacity-90`;
export const btnOutline = `${btn} border bg-white hover:bg-gray-50`;
export const input = "h-9 rounded-md border bg-white px-3 text-sm outline-none focus:border-primary";
export const th = "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500";
export const td = "px-3 py-2.5 text-sm";
