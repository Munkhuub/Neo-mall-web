import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronRight, CreditCard, Landmark, QrCode } from "lucide-react";
import qpayLogo from "@/assets/qpay.png";
import { formatPrice } from "@/lib/format";
import { installmentOffers } from "@/lib/installment";
import { offersFor } from "@/lib/loan";
import type { LoanOffer, PaymentOption } from "@/lib/types";

const heading = "mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500";
const row = "flex items-center gap-3 rounded-xl border p-3";
const iconBox = "relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary/10 text-primary-ink";

/** Every way to pay for this product, with what each payment comes to. */
export function PaymentOptions({ price, slug, methods, loans }: { price: number; slug: string; methods: PaymentOption[]; loans: LoanOffer[] }) {
  const direct = methods.filter((m) => m.installments <= 1);
  const split = installmentOffers(price, methods);
  const leases = offersFor(price, loans);
  const loanHref = (offerId?: string) => `/loan?product=${encodeURIComponent(slug)}${offerId ? `&offer=${offerId}` : ""}`;
  return (
    <div className="space-y-5 rounded-xl border p-4 text-sm">
      <h2 className="text-base font-bold">Төлбөрийн боломжууд</h2>

      {direct.length > 0 && (
        <div>
          <h3 className={heading}>Шууд төлөх</h3>
          <ul className="space-y-2">
            {direct.map((m) => (
              <li key={m.key} className={row}>
                <span className={iconBox}>
                  {m.method === "QPAY" ? <Image src={qpayLogo} alt="" width={40} height={40} /> : <QrCode className="size-5" />}
                </span>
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
            {split.map((o) => (
              <li key={o.label} className={row}>
                <span className={iconBox}><CreditCard className="size-5" /></span>
                <span>
                  <b className="block font-semibold">{o.label} · {o.installments} хуваана</b>
                  <span className="text-gray-500">1 удаагийн төлөлт <b className="whitespace-nowrap text-gray-900">{formatPrice(o.perPayment)}</b></span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {leases.length > 0 && (
        <div>
          <h3 className={heading}>Лизинг, зээл</h3>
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
    </div>
  );
}
