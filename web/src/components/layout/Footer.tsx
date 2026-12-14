import Link from "next/link";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/common/Logo";
import { getPaymentConfig } from "@/lib/server-api";
import { SITE } from "@/lib/site";

const col = "space-y-2.5 text-sm text-gray-600";

export async function Footer() {
  // Only the methods customers can actually use today.
  const methods = (await getPaymentConfig())?.methods ?? [];
  return (
    <footer className="mt-16 border-t bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-gray-500">Компьютер, гар утас, цахилгаан барааны цахим дэлгүүр. Албан ёсны баталгаатай бараа, хуваан төлөх боломжтой.</p>
          <ul className={`mt-4 ${col}`}>
            <li><a href={SITE.hotlineHref} className="flex items-center gap-2 font-semibold text-gray-900"><Phone className="size-4 text-primary-ink" /> {SITE.hotline}</a></li>
            <li className="flex items-center gap-2"><Mail className="size-4 text-primary-ink" /> {SITE.email}</li>
            <li className="flex items-center gap-2"><MapPin className="size-4 text-primary-ink" /> {SITE.address}</li>
            <li className="flex items-center gap-2"><Clock className="size-4 text-primary-ink" /> {SITE.hours}</li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold">Дэлгүүр</h3>
          <ul className={col}>
            <li><Link href="/products">Бүх бараа</Link></li>
            <li><Link href="/products?onSale=1">Хямдралтай бараа</Link></li>
            <li><Link href="/products?sort=newest">Шинээр ирсэн</Link></li>
            <li><Link href="/compare">Бараа харьцуулах</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold">Хэрэглэгч</h3>
          <ul className={col}>
            <li><Link href="/account">Миний мэдээлэл</Link></li>
            <li><Link href="/account/orders">Захиалга хянах</Link></li>
            <li><Link href="/wishlist">Хүслийн жагсаалт</Link></li>
            <li><Link href="/cart">Сагс</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold">Тусламж</h3>
          <ul className={col}>
            <li><Link href="/help#delivery">Хүргэлтийн нөхцөл</Link></li>
            <li><Link href="/help#payment">Төлбөрийн нөхцөл</Link></li>
            <li><Link href="/help#installments">Хуваан төлөх</Link></li>
            <li><Link href="/help#warranty">Баталгаат хугацаа</Link></li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {methods.map((m) => (
              <span key={m.key} className="rounded border px-2 py-1 text-xs font-medium text-gray-600">{m.label}</span>
            ))}
          </div>
        </div>
      </div>
      <div className="border-t py-4 text-center text-xs text-gray-500">© {new Date().getFullYear()} {SITE.name}. Бүх эрх хуулиар хамгаалагдсан.</div>
    </footer>
  );
}
