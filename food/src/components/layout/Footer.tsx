import Link from "next/link";
import { Logo } from "@/components/common/Logo";

export function Footer() {
  return (
    <footer className="mt-16 border-t bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-3 text-sm text-gray-500">Компьютер, гар утас, цахилгаан барааны цахим дэлгүүр.</p>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold">Дэлгүүр</h3>
          <ul className="space-y-2 text-sm text-gray-600">
            <li><Link href="/products">Бүх бараа</Link></li>
            <li><Link href="/products?onSale=1">Хямдралтай бараа</Link></li>
            <li><Link href="/products?sort=newest">Шинээр ирсэн</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold">Хэрэглэгч</h3>
          <ul className="space-y-2 text-sm text-gray-600">
            <li><Link href="/account">Миний мэдээлэл</Link></li>
            <li><Link href="/account/orders">Захиалга хянах</Link></li>
            <li><Link href="/wishlist">Хүслийн жагсаалт</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold">Төлбөр</h3>
          <p className="text-sm text-gray-600">QPay · StorePay · Pocket Zero</p>
          <p className="mt-2 text-sm text-gray-600">Хүргэлт эсвэл дэлгүүрээс очиж авах</p>
        </div>
      </div>
      <div className="border-t py-4 text-center text-xs text-gray-500">© {new Date().getFullYear()} Neo Mall</div>
    </footer>
  );
}
