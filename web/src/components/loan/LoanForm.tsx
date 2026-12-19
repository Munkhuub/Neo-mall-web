"use client";

import Link from "next/link";
import { useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { api, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { offersFor, ratePercent } from "@/lib/loan";
import type { LoanOffer, Product } from "@/lib/types";
import { phone } from "@/lib/validation";
import { fullName } from "@/lib/variants";

const schema = Yup.object({
  phoneNumber: phone,
  registerNumber: Yup.string()
    .trim()
    .matches(/^[А-ЯЁӨҮа-яёөү]{2}\d{8}$/, "2 кирилл үсэг, 8 цифр байна. Жишээ: АБ12110514")
    .required("Регистрийн дугаар оруулна уу"),
  name: Yup.string().trim().max(100).required("Нэрээ оруулна уу"),
  productText: Yup.string().trim().max(500, "500 тэмдэгтээс ихгүй").required("Хүсэж буй бүтээгдэхүүнээ бичнэ үү"),
  consent: Yup.boolean().oneOf([true], "Зөвшөөрөл шаардлагатай"),
});

export function LoanForm({ offers, product, offerId }: { offers: LoanOffer[]; product: Product | null; offerId?: string }) {
  const [sent, setSent] = useState(false);
  // For a known product only the offers that cover its price, with the amount; otherwise the terms alone.
  const choices = product
    ? offersFor(product.finalPrice, offers).map(({ offer, monthly }) => ({ id: offer.id, label: `${offer.lender} · ${offer.months} сар · сард ~${formatPrice(monthly)}` }))
    : offers.map((o) => ({ id: o.id, label: `${o.lender} · ${o.months} сар · сарын хүү ${ratePercent(o.monthlyRateBp)}` }));

  if (sent) {
    return (
      <section className="rounded-2xl border bg-white p-8 text-center" role="status">
        <CheckCircle2 className="mx-auto size-12 text-primary-ink" />
        <h2 className="mt-4 text-xl font-bold">Хүсэлт илгээгдлээ</h2>
        <p className="mt-2 text-gray-600">Манай ажилтан таны утсаар холбогдоно.</p>
        <Link href="/products" className="mt-6 inline-block font-medium text-primary-ink">Бараа үзэх</Link>
      </section>
    );
  }

  return (
    <Formik
      initialValues={{
        phoneNumber: "",
        registerNumber: "",
        name: "",
        productText: product ? fullName(product) : "",
        offerId: choices.some((c) => c.id === offerId) ? offerId! : "",
        consent: false,
      }}
      validationSchema={schema}
      onSubmit={async (v) => {
        try {
          await api.post("/loan/requests", {
            ...v,
            registerNumber: v.registerNumber.trim().toUpperCase(),
            offerId: v.offerId || undefined,
            productId: product?.id,
          });
          setSent(true);
        } catch (e) {
          toast.error(errorMessage(e, "Хүсэлт илгээж чадсангүй. Дахин оролдоно уу."));
        }
      }}
    >
      {({ values, setFieldValue, errors, touched, isSubmitting }) => (
        <Form className="space-y-5 rounded-2xl border bg-white p-5 sm:p-8">
          <Field name="phoneNumber" label="Холбогдох утасны дугаар" inputMode="tel" autoComplete="tel" placeholder="99112233" />
          <Field name="registerNumber" label="Регистрийн дугаар" placeholder="АБ12345678" autoComplete="off" maxLength={10} hint="Эхний 2 кирилл үсэг, дараа нь 8 цифр" />
          <Field name="name" label="Нэр" autoComplete="name" placeholder="Таны нэр" />
          <Field as="textarea" name="productText" label="Хүсэж буй бүтээгдэхүүн" placeholder="iPhone 17 Pro Max 256GB, 1 ширхэг" />
          {choices.length > 0 && (
            <Field as="select" name="offerId" label="Зээлийн нөхцөл">
              <option value="">Зөвлөгөө авч сонгоно</option>
              {choices.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </Field>
          )}
          <div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={values.consent} onChange={(e) => setFieldValue("consent", e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]" />
              <span>Нэр, утас, регистрийн дугаараа зөвхөн энэ зээлийн хүсэлтийг шийдвэрлэх зорилгоор ашиглахыг зөвшөөрч байна.</span>
            </label>
            {touched.consent && errors.consent && <p className="mt-1 text-xs text-red-600">{errors.consent}</p>}
          </div>
          <SubmitButton loading={isSubmitting}>Хүсэлт илгээх</SubmitButton>
        </Form>
      )}
    </Formik>
  );
}
