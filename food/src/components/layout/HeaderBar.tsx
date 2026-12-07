"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Heart, LayoutDashboard, LogOut, Menu, Package, Search, ShoppingCart, User } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Logo } from "@/components/common/Logo";
import { api } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";
import { cartCount, useCartStore } from "@/stores/cart";
import type { CategoryNode } from "./Header";

function SearchBox({ onDone }: { onDone?: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const [term, setTerm] = useState(params.get("search") ?? "");
  return (
    <form
      role="search"
      className="relative w-full"
      onSubmit={(e) => {
        e.preventDefault();
        const q = term.trim();
        router.push(q ? `/products?search=${encodeURIComponent(q)}` : "/products");
        onDone?.();
      }}
    >
      <input
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        placeholder="Бүтээгдэхүүн, загвар, брэнд хайх…"
        aria-label="Хайх"
        className="h-10 w-full rounded-full border border-gray-200 bg-gray-50 pl-4 pr-11 text-sm outline-none focus:border-primary focus:bg-white"
      />
      <button type="submit" aria-label="Хайх" className="absolute right-1 top-1 grid size-8 place-items-center rounded-full bg-primary text-white">
        <Search className="size-4" />
      </button>
    </form>
  );
}

function CartLink() {
  // Avoid hydration mismatch: the persisted cart is only known on the client.
  const items = useCartStore((s) => s.items);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const count = mounted ? cartCount(items) : 0;
  return (
    <Link href="/cart" className="relative grid size-10 place-items-center rounded-full hover:bg-gray-100" aria-label={`Сагс, ${count} бараа`}>
      <ShoppingCart className="size-5" />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-semibold text-white">
          {count}
        </span>
      )}
    </Link>
  );
}

function UserMenu() {
  const { user, status, clearSession } = useAuthStore();
  const router = useRouter();
  if (status === "loading") return <div className="size-10 animate-pulse rounded-full bg-gray-100" />;
  if (!user) {
    return (
      <Link href="/signin" className="rounded-full px-3 py-2 text-sm font-medium hover:bg-gray-100">
        Нэвтрэх
      </Link>
    );
  }
  const signOut = async () => {
    await api.post("/auth/sign-out").catch(() => {});
    clearSession();
    router.push("/");
  };
  const item = "flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-gray-100";
  return (
    <Popover>
      <PopoverTrigger className="grid size-10 place-items-center rounded-full hover:bg-gray-100" aria-label="Миний бүртгэл">
        <User className="size-5" />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-56 p-1">
        <div className="truncate px-2 py-2 text-xs text-gray-500">{user.email}</div>
        <Link href="/account" className={item}>
          <User className="size-4" /> Миний мэдээлэл
        </Link>
        <Link href="/account/orders" className={item}>
          <Package className="size-4" /> Миний захиалга
        </Link>
        <Link href="/wishlist" className={item}>
          <Heart className="size-4" /> Хүслийн жагсаалт
        </Link>
        {user.role === "ADMIN" && (
          <Link href="/admin" className={item}>
            <LayoutDashboard className="size-4" /> Админ
          </Link>
        )}
        <button onClick={signOut} className={`${item} text-red-600`}>
          <LogOut className="size-4" /> Гарах
        </button>
      </PopoverContent>
    </Popover>
  );
}

export function HeaderBar({ categories }: { categories: CategoryNode[] }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger className="grid size-10 place-items-center rounded-full hover:bg-gray-100 lg:hidden" aria-label="Цэс">
            <Menu className="size-5" />
          </SheetTrigger>
          <SheetContent side="left" className="w-80 overflow-y-auto">
            <SheetHeader>
              <SheetTitle>Ангилал</SheetTitle>
            </SheetHeader>
            <nav className="px-4 pb-6">
              {categories.map((c) => (
                <div key={c.id} className="border-b py-2">
                  <Link href={`/products?category=${c.slug}`} onClick={() => setMenuOpen(false)} className="block py-1 font-medium">
                    {c.name}
                  </Link>
                  {c.children.map((child) => (
                    <Link key={child.id} href={`/products?category=${child.slug}`} onClick={() => setMenuOpen(false)} className="block py-1 pl-3 text-sm text-gray-600">
                      {child.name}
                    </Link>
                  ))}
                </div>
              ))}
            </nav>
          </SheetContent>
        </Sheet>

        <Logo />

        <div className="mx-4 hidden flex-1 md:block">
          <Suspense>
            <SearchBox />
          </Suspense>
        </div>

        <div className="ml-auto flex items-center gap-1">
          <Link href="/wishlist" className="hidden size-10 place-items-center rounded-full hover:bg-gray-100 sm:grid" aria-label="Хүслийн жагсаалт">
            <Heart className="size-5" />
          </Link>
          <CartLink />
          <UserMenu />
        </div>
      </div>

      <div className="px-4 pb-3 md:hidden">
        <Suspense>
          <SearchBox />
        </Suspense>
      </div>

      <nav className="hidden border-t lg:block" aria-label="Ангилал">
        <ul className="mx-auto flex max-w-7xl gap-1 px-4">
          {categories.map((c) => (
            <li key={c.id} className="group relative">
              <Link href={`/products?category=${c.slug}`} className="block px-3 py-2.5 text-sm font-medium text-gray-700 hover:text-primary">
                {c.name}
              </Link>
              {c.children.length > 0 && (
                <div className="invisible absolute left-0 top-full z-50 min-w-52 rounded-b-lg border bg-white p-2 opacity-0 shadow-lg transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                  {c.children.map((child) => (
                    <Link key={child.id} href={`/products?category=${child.slug}`} className="block rounded px-3 py-2 text-sm hover:bg-gray-100">
                      {child.name}
                    </Link>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
