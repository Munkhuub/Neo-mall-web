"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ChevronDown, Flame, GitCompareArrows, HandCoins, Heart, LayoutDashboard, LogOut, MapPin, Menu, Package, Phone, Search, ShoppingCart, User } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Logo } from "@/components/common/Logo";
import { api } from "@/lib/api";
import { useMounted } from "@/lib/use-mounted";
import { SITE } from "@/lib/site";
import { useAuthStore } from "@/stores/auth";
import { cartCount, useCartStore } from "@/stores/cart";
import { useCompareStore } from "@/stores/compare";
import { useUiStore } from "@/stores/ui";
import { useWishlistStore } from "@/stores/wishlist";
import type { Brand } from "@/lib/types";
import { CategoryIcon } from "./CategoryIcon";
import { BrandGrid, BrandMenu } from "./BrandMenu";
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
        className="h-11 w-full rounded-lg border-2 border-primary/80 bg-white pl-4 pr-14 text-base outline-none focus:border-primary sm:text-sm"
      />
      <button type="submit" aria-label="Хайх" className="absolute right-1 top-1 grid h-9 w-11 place-items-center rounded-md bg-primary text-primary-foreground">
        <Search className="size-4" />
      </button>
    </form>
  );
}


const iconBtn = "relative flex flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 text-gray-700 hover:bg-gray-100 hover:text-primary-ink";
const iconLabel = "hidden text-[11px] leading-none xl:block";

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="absolute right-0.5 top-0 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
      {count}
    </span>
  );
}

function CartButton() {
  // The persisted cart is only known on the client: avoid a hydration mismatch.
  const items = useCartStore((s) => s.items);
  const open = useUiStore((s) => s.setCartOpen);
  const count = useMounted() ? cartCount(items) : 0;
  return (
    <button type="button" onClick={() => open(true)} className={iconBtn} aria-label={`Сагс, ${count} бараа`}>
      <ShoppingCart className="size-5" />
      <span className={iconLabel}>Сагс</span>
      <CountBadge count={count} />
    </button>
  );
}

function CompareLink() {
  const count = useCompareStore((s) => s.items.length);
  const mounted = useMounted();
  return (
    <Link href="/compare" className={`${iconBtn} hidden sm:flex`} aria-label={`Харьцуулах, ${mounted ? count : 0} бараа`}>
      <GitCompareArrows className="size-5" />
      <span className={iconLabel}>Харьцуулах</span>
      <CountBadge count={mounted ? count : 0} />
    </Link>
  );
}

function WishlistLink() {
  const count = useWishlistStore((s) => s.ids.size);
  return (
    <Link href="/wishlist" className={`${iconBtn} hidden sm:flex`} aria-label="Хүслийн жагсаалт">
      <Heart className="size-5" />
      <span className={iconLabel}>Хүсэл</span>
      <CountBadge count={count} />
    </Link>
  );
}

function UserMenu() {
  const { user, status, clearSession } = useAuthStore();
  const router = useRouter();
  if (status === "loading") return <div className="size-10 animate-pulse rounded-lg bg-gray-100" />;
  if (!user) {
    return (
      <Link href="/signin" className={iconBtn}>
        <User className="size-5" />
        <span className="text-[11px] leading-none">Нэвтрэх</span>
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
      <PopoverTrigger className={iconBtn} aria-label="Миний бүртгэл">
        <User className="size-5" />
        <span className={`${iconLabel} max-w-20 truncate`}>{user.name ?? "Бүртгэл"}</span>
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

/** The store's address, scrolling. It stops on hover, and stands still for people who turned motion off. */
function AddressTicker() {
  const text = (hidden: boolean) => (
    <span aria-hidden={hidden} className={`flex shrink-0 items-center gap-1.5 pr-16 ${hidden ? "motion-reduce:hidden" : ""}`}>
      <MapPin className="size-3.5 shrink-0" /> {SITE.address}
    </span>
  );
  return (
    <div className="min-w-0 flex-1 overflow-hidden">
      {/* Four equal copies moved by half their width: the loop has no visible seam or gap. */}
      <div className="flex w-max animate-ticker hover:[animation-play-state:paused] motion-reduce:animate-none">
        {text(false)}
        {text(true)}
        {text(true)}
        {text(true)}
      </div>
    </div>
  );
}

function TopBar() {
  const link = "hover:text-white";
  return (
    <div className="bg-gray-900 text-xs text-gray-300">
      <div className="mx-auto flex h-9 max-w-7xl items-center gap-4 px-4 lg:gap-6">
        <div className="flex shrink-0 items-center gap-4">
          <a href={SITE.hotlineHref} className={`flex items-center gap-1.5 font-semibold text-white ${link}`}>
            <Phone className="size-3.5" /> {SITE.hotline}
          </a>
          <span className="hidden sm:inline">{SITE.hours}</span>
        </div>
        <AddressTicker />
        <nav className="hidden shrink-0 items-center gap-5 lg:flex" aria-label="Туслах цэс">
          <Link href="/account/orders" className={link}>Захиалга хянах</Link>
          <Link href="/help#delivery" className={link}>Хүргэлт</Link>
          <Link href="/help#installments" className={link}>Хуваан төлөх</Link>
          <Link href="/help" className={link}>Тусламж</Link>
        </nav>
      </div>
    </div>
  );
}

/** Categories once, in the row under the header; subcategories drop down on hover or keyboard focus. */
function CategoryLinks({ categories }: { categories: CategoryNode[] }) {
  return categories.slice(0, 8).map((c, i) => (
    <li key={c.id} className={`group relative ${i >= 6 ? "hidden xl:block" : ""}`}>
      <Link href={`/products?category=${c.slug}`} className="flex items-center gap-1 whitespace-nowrap px-3 py-2.5 text-gray-700 hover:text-primary-ink">
        {c.name}
        {c.children.length > 0 && <ChevronDown className="size-3.5 text-gray-400" aria-hidden />}
      </Link>
      {c.children.length > 0 && (
        <ul className={`invisible absolute ${i >= 4 ? "right-0" : "left-0"} top-full z-50 min-w-56 rounded-b-lg border bg-white py-2 opacity-0 shadow-lg transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100`}>
          {c.children.map((child) => (
            <li key={child.id}>
              <Link href={`/products?category=${child.slug}`} className="block px-4 py-2 text-gray-600 hover:bg-gray-50 hover:text-primary-ink">
                {child.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  ));
}

export function HeaderBar({ categories, brands }: { categories: CategoryNode[]; brands: Brand[] }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  return (
    <>
      <TopBar />
      <header className="sticky top-0 z-40 border-b bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 lg:h-[72px]">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger className="grid size-10 place-items-center rounded-lg hover:bg-gray-100 lg:hidden" aria-label="Цэс">
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="left" className="w-80 overflow-y-auto">
              <SheetHeader>
                <SheetTitle>Ангилал</SheetTitle>
              </SheetHeader>
              <nav className="px-4 pb-6">
                {categories.map((c) => (
                  <div key={c.id} className="border-b py-2">
                    <Link href={`/products?category=${c.slug}`} onClick={closeMenu} className="flex items-center gap-3 py-1.5 font-medium">
                      <CategoryIcon name={c.name} className="size-4 text-primary-ink" /> {c.name}
                    </Link>
                    {c.children.map((child) => (
                      <Link key={child.id} href={`/products?category=${child.slug}`} onClick={closeMenu} className="block py-1 pl-7 text-sm text-gray-600">
                        {child.name}
                      </Link>
                    ))}
                  </div>
                ))}
                {brands.length > 0 && (
                  <div className="pt-4">
                    <h3 className="mb-2 font-medium">Брэндүүд</h3>
                    <BrandGrid brands={brands} onSelect={closeMenu} className="grid-cols-2" />
                  </div>
                )}
                <div className="space-y-2 pt-4 text-sm">
                  <Link href="/loan" onClick={closeMenu} className="flex items-center gap-2 font-semibold text-primary-ink">
                    <HandCoins className="size-4" /> Зээлийн хүсэлт илгээх
                  </Link>
                  <Link href="/compare" onClick={closeMenu} className="block">Харьцуулах</Link>
                  <Link href="/help" onClick={closeMenu} className="block">Тусламж</Link>
                  <a href={SITE.hotlineHref} className="flex items-center gap-2 font-semibold text-primary-ink">
                    <Phone className="size-4" /> {SITE.hotline}
                  </a>
                </div>
              </nav>
            </SheetContent>
          </Sheet>

          <Logo />

          <div className="ml-4 hidden lg:block">
            <BrandMenu brands={brands} />
          </div>

          <div className="mx-2 hidden flex-1 md:block">
            <Suspense>
              <SearchBox />
            </Suspense>
          </div>

          <div className="ml-auto flex items-center gap-0.5">
            <Link href="/loan" className="mr-1 hidden h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-gray-900 px-3 text-sm font-semibold text-white hover:bg-gray-800 md:flex">
              <HandCoins className="size-4 text-primary" /> Зээлийн хүсэлт
            </Link>
            <CompareLink />
            <WishlistLink />
            <CartButton />
            <UserMenu />
          </div>
        </div>

        <div className="px-4 pb-3 md:hidden">
          <Suspense>
            <SearchBox />
          </Suspense>
        </div>

        <nav className="hidden border-t lg:block" aria-label="Шуурхай холбоос">
          <ul className="mx-auto flex max-w-7xl items-center gap-1 px-4 text-sm">
            <li>
              <Link href="/products?onSale=1" className="flex items-center gap-1.5 px-3 py-2.5 font-semibold text-red-600">
                <Flame className="size-4" /> Хямдрал
              </Link>
            </li>
            <li>
              <Link href="/products?sort=newest" className="block px-3 py-2.5 font-medium text-gray-700 hover:text-primary-ink">Шинэ бараа</Link>
            </li>
            <CategoryLinks categories={categories} />
          </ul>
        </nav>
      </header>
    </>
  );
}
