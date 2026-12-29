import type { Metadata } from "next";
import { formatPrice } from "@/lib/format";
import { amountRange, isLoan, isSplit, plansOf } from "@/lib/installment";
import { getPaymentConfig } from "@/lib/server-api";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Тусламж" };
export const revalidate = 300;

function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 rounded-xl border bg-white p-5">
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      <div className="space-y-2 text-sm leading-relaxed text-gray-700">{children}</div>
    </section>
  );
}

export default async function HelpPage() {
  const payment = await getPaymentConfig();
  const methods = payment?.methods ?? [];
  const bnpl = methods.filter(isSplit);
  const credit = methods.filter(isLoan);
  const fee = payment?.deliveryFee ?? 0;
  const freeFrom = payment?.freeDeliveryThreshold ?? 0;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">Тусламж</h1>
      <nav className="flex flex-wrap gap-2 text-sm">
        {[["delivery", "Хүргэлт"], ["payment", "Төлбөр"], ["installments", "Хуваан төлөх"], ["loans", "Зээлээр авах"], ["warranty", "Баталгаа"], ["contact", "Холбоо барих"]].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="rounded-full border bg-white px-3 py-1 hover:border-primary hover:text-primary-ink">{label}</a>
        ))}
      </nav>

      <Block id="delivery" title="Хүргэлт">
        <p>{SITE.deliveryNote}. Хүргэлтийн төлбөр {fee ? formatPrice(fee) : "үнэгүй"}{freeFrom > 0 && `, ${formatPrice(freeFrom)}-өөс дээш захиалга үнэгүй хүргэгдэнэ`}.</p>
        <p>Дэлгүүрээс очиж авах бол хүргэлтийн төлбөргүй: {SITE.address}, {SITE.hours}.</p>
        <p>Захиалгын явцыг <a href="/account/orders" className="text-primary-ink">Миний захиалга</a> хэсгээс хянана.</p>
      </Block>

      <Block id="payment" title="Төлбөр">
        <p>Боломжит хэрэгсэл: {methods.map((m) => m.label).join(", ") || "QPay"}.</p>
        <p>Захиалга баталгаажмагц бараа танд захиалагдана. Тогтоосон хугацаанд төлбөр төлөгдөөгүй бол захиалга автоматаар цуцлагдаж, бараа буцаж худалдаалагдана.</p>
      </Block>

      <Block id="installments" title="Хуваан төлөх">
        {bnpl.length ? (
          <ul className="list-inside list-disc">
            {bnpl.map((m) => (
              <li key={m.key}>
                <b>{m.label}</b>: {amountRange(m)} дүнтэй захиалгад {plansOf(m).map((p) => p.label).join(", ")}. Дээд дүн нь таны {m.label}-ийн эрхээс хамаарна.
              </li>
            ))}
          </ul>
        ) : (
          <p>Одоогоор хуваан төлөх үйлчилгээ идэвхгүй байна.</p>
        )}
        <p>Барааны карт дээрх “… хуваан …₮” нь 1 удаагийн төлөлтийн ойролцоо дүн бөгөөд эцсийн нөхцөлийг үйлчилгээ үзүүлэгч баталгаажуулна.</p>
      </Block>

      <Block id="loans" title="Зээлээр авах">
        {credit.length > 0 && (
          <ul className="list-inside list-disc">
            {credit.map((m) => (
              <li key={m.key}>
                <b>{m.label}</b>: {amountRange(m)} дүнтэй захиалгад. Захиалга хийхдээ сонгоод {m.label.split(" ")[0]} аппаараа баталгаажуулна.
              </li>
            ))}
          </ul>
        )}
        <p>Банк, ББСБ-ын зээл, лизингээр авах бол <a href="/loan" className="text-primary-ink">зээлийн хүсэлт</a> илгээнэ үү. Бид эргэн холбогдоно.</p>
      </Block>

      <Block id="warranty" title="Баталгаа">
        <p>Бараа бүрийн баталгаат хугацааг барааны хуудасны “Хүргэлт ба баталгаа” хэсэгт заасан. Баталгаат засварт хандахдаа захиалгын дугаараа хэлнэ үү.</p>
      </Block>

      <Block id="contact" title="Холбоо барих">
        <p>Утас: <a href={SITE.hotlineHref} className="font-semibold text-primary-ink">{SITE.hotline}</a> · {SITE.hours}</p>
        <p>И-мэйл: {SITE.email}</p>
      </Block>
    </div>
  );
}
