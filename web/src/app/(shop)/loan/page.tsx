import type { Metadata } from "next";
import { ClipboardList, PackageCheck, ShieldCheck } from "lucide-react";
import { LoanForm } from "@/components/loan/LoanForm";
import { apiGet, getLoanConfig } from "@/lib/server-api";
import { SITE } from "@/lib/site";
import type { ProductDetail } from "@/lib/types";

export const metadata: Metadata = { title: "Зээлийн хүсэлт", description: "Хүссэн бараагаа зээл, лизингээр авах хүсэлтээ онлайнаар илгээнэ үү." };

type SearchParams = Promise<{ product?: string | string[]; offer?: string | string[] }>;

export default async function LoanPage({ searchParams }: { searchParams: SearchParams }) {
  const { product: slug, offer } = await searchParams;
  const [config, product] = await Promise.all([
    getLoanConfig(),
    typeof slug === "string" ? apiGet<ProductDetail>(`/product/${encodeURIComponent(slug)}`).catch(() => null) : null,
  ]);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section className="rounded-2xl border bg-white p-5 sm:p-8">
        <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary-ink"><ClipboardList className="size-6" /></span>
        <h1 className="mt-5 text-2xl font-bold sm:text-3xl">Зээлийн хүсэлт илгээх</h1>
        <p className="mt-3 text-gray-600">Мэдээллээ үнэн зөв бөглөнө үү. Хүсэлтийг тань манай ажилтан шалгаад, бүртгүүлсэн утсаар тань холбогдоно.</p>
        <ul className="mt-6 space-y-4 text-sm">
          <li className="flex gap-3">
            <ShieldCheck className="size-5 shrink-0 text-primary-ink" />
            <span><b className="block">Мэдээллийн нууцлал</b><span className="text-gray-600">Регистрийн дугаарыг шифрлэж хадгалах бөгөөд зөвхөн эрх бүхий ажилтан харна.</span></span>
          </li>
          <li className="flex gap-3">
            <PackageCheck className="size-5 shrink-0 text-primary-ink" />
            <span><b className="block">Бүтээгдэхүүнээ тодорхой бичээрэй</b><span className="text-gray-600">Нэр, загвар, өнгө, багтаамжийг бичвэл хурдан шийдвэрлэнэ.</span></span>
          </li>
        </ul>
        <p className="mt-6 border-t pt-4 text-sm text-gray-600">
          Асуух зүйл байвал: <a href={SITE.hotlineHref} className="font-semibold text-primary-ink">{SITE.hotline}</a> · {SITE.hours}
        </p>
      </section>
      {config && !config.acceptsRequests ? (
        <section className="rounded-2xl border bg-white p-5 sm:p-8">
          <p className="font-semibold">Онлайн хүсэлт түр хаалттай байна.</p>
          <p className="mt-2 text-sm text-gray-600">Зээлийн хүсэлтээ <a href={SITE.hotlineHref} className="font-semibold text-primary-ink">{SITE.hotline}</a> дугаараар өгнө үү.</p>
        </section>
      ) : (
        <LoanForm key={product?.id} offers={config?.offers ?? []} product={product} offerId={typeof offer === "string" ? offer : undefined} />
      )}
    </div>
  );
}
