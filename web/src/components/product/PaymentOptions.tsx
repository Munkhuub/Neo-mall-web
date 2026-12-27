import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronRight, CreditCard, Landmark, QrCode } from "lucide-react";
import qpayLogo from "@/assets/qpay.png";
import pocketZeroLogo from "@/assets/pocket-zero.png";
import storepayLogo from "@/assets/storepay.png";
import { formatPrice } from "@/lib/format";
import { isLoan, isSplit, kindOf, plansOf } from "@/lib/installment";
import { offersFor } from "@/lib/loan";
import type { LoanOffer, PaymentMethod, PaymentOption } from "@/lib/types";

const card = "space-y-4 rounded-xl border p-4 text-sm";
const heading = "mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500";
const row = "flex items-center gap-3 rounded-xl border p-3";
const iconBox = "relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary/10 text-primary-ink";
const logos: Partial<Record<PaymentMethod, StaticImageData>> = { QPAY: qpayLogo, STOREPAY: storepayLogo };
/** Wordmarks that already spell the method's name: shown wide, in place of the square icon and the label. */
const wordmarks: Partial<Record<PaymentMethod, StaticImageData>> = { POCKET_ZERO: pocketZeroLogo };

function MethodIcon({ method }: { method: PaymentMethod }) {
  const logo = logos[method];
  return (
    <span className={iconBox}>
      {logo ? <Image src={logo} alt="" width={40} height={40} /> : method === "QPAY" ? <QrCode className="size-5" /> : <CreditCard className="size-5" />}
    </span>
  );
}

/**
 * Every way to pay for this product, with what each payment comes to. Credit (Pocket Zero), loans and leases get a
 * card of their own: Storepay's logo guide asks not to show it with lenders, since it is a split-payment service.
 */
export function PaymentOptions({ price, slug, methods, loans }: { price: number; slug: string; methods: PaymentOption[]; loans: LoanOffer[] }) {
  const fits = (m: PaymentOption) => price >= m.min && price <= m.max;
  const direct = methods.filter((m) => kindOf(m) === "direct");
  const split = methods.filter((m) => isSplit(m) && fits(m));
  const credit = methods.filter((m) => isLoan(m) && fits(m));
  const leases = offersFor(price, loans);
  const loanHref = (offerId?: string) => `/loan?product=${encodeURIComponent(slug)}${offerId ? `&offer=${offerId}` : ""}`;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-1">
      {(direct.length > 0 || split.length > 0) && (
        <section className={card}>
          <h2 className="text-base font-bold">Төлбөрийн боломжууд</h2>

          {direct.length > 0 && (
            <div>
              <h3 className={heading}>Шууд төлөх</h3>
              <ul className="space-y-2">
                {direct.map((m) => (
                  <li key={m.key} className={row}>
                    <MethodIcon method={m.method} />
                    <span>
                      <b className="block font-semibold">{m.label}</b>
                      <span className="text-gray-500">QR эсвэл банкны апп</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {split.length > 0 && (
            <div>
              <h3 className={heading}>Хуваан төлөх</h3>
              <ul className="space-y-2">
                {split.map((m) => (
                  <li key={m.key} className="rounded-xl border p-3">
                    <div className="flex items-center gap-3">
                      <MethodIcon method={m.method} />
                      <b className="flex-1 font-semibold">{m.label}</b>
                      <span className="text-xs text-gray-500">1 удаад</span>
                    </div>
                    <dl className="mt-2 space-y-1">
                      {plansOf(m).map((p) => (
                        <div key={p.label} className="flex items-baseline justify-between gap-2">
                          <dt className="text-gray-500">{p.label}</dt>
                          <dd className="whitespace-nowrap font-semibold">{formatPrice(Math.ceil(price / p.count))}</dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <section className={card}>
        <div>
          <h2 className="text-base font-bold">Лизинг, зээл</h2>
          <p className="mt-1 text-gray-500">Банк, ББСБ-ын зээл, лизингээр авах бол хүсэлтээ илгээнэ үү.</p>
        </div>
        {credit.length > 0 && (
          <ul className="space-y-2">
            {credit.map((m) => (
              <li key={m.key} className="rounded-xl border p-3">
                {wordmarks[m.method] ? (
                  <div>
                    <Image src={wordmarks[m.method]!} alt={m.label} className="h-6 w-auto" sizes="141px" />
                    <span className="mt-1.5 block text-gray-500">Захиалга хийхдээ сонгоно</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-3">
                    <MethodIcon method={m.method} />
                    <span className="min-w-0 flex-1">
                      <b className="block font-semibold">{m.label}</b>
                      <span className="text-gray-500">Захиалга хийхдээ сонгоно</span>
                    </span>
                  </div>
                )}
                {plansOf(m).length > 0 && (
                  <dl className="mt-2 space-y-1">
                    {plansOf(m).map((p) => (
                      <div key={p.label} className="flex items-baseline justify-between gap-2">
                        <dt className="text-gray-500">{p.label}</dt>
                        <dd className="whitespace-nowrap font-semibold">~{formatPrice(Math.ceil(price / p.count))}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </li>
            ))}
          </ul>
        )}
        {leases.length > 0 && (
          <div>
            <ul className="space-y-2">
              {leases.map(({ offer, monthly, downPayment }) => (
                <li key={offer.id}>
                  <Link href={loanHref(offer.id)} className={`${row} hover:border-primary`}>
                    <span className={iconBox}>
                      {offer.logo ? <Image src={offer.logo} alt="" fill sizes="40px" className="bg-white object-contain p-1" /> : <Landmark className="size-5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <b className="block font-semibold">{offer.lender} · {offer.months} сар</b>
                      <span className="block text-gray-500">{downPayment ? `Урьдчилгаа ${formatPrice(downPayment)}` : "Урьдчилгаагүй"}</span>
                      <span className="text-gray-500">Сард <b className="whitespace-nowrap text-gray-900">~{formatPrice(monthly)}</b></span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-gray-400" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-gray-500">Ойролцоо тооцоо. Эцсийн нөхцөлийг зээлдүүлэгч тогтооно.</p>
          </div>
        )}
        <Link href={loanHref()} className="flex h-12 items-center justify-center gap-2 rounded-lg bg-gray-900 px-3 font-semibold text-white hover:bg-gray-800">
          Зээлийн хүсэлт илгээх <ArrowRight className="size-4" />
        </Link>
      </section>
    </div>
  );
}
