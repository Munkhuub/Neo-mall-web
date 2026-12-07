"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { Loader2, Store, Truck } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/forms/Field";
import { RequireAuth } from "@/components/common/RequireAuth";
import { api, errorMessage } from "@/lib/api";
import { formatPrice, UB_DISTRICTS } from "@/lib/format";
import type { DeliveryType, Order, PaymentOption } from "@/lib/types";
import { phone } from "@/lib/validation";
import { useAuthStore } from "@/stores/auth";
import { cartSubtotal, useCartStore } from "@/stores/cart";

type Values = {
  deliveryType: DeliveryType;
  district: string;
  khoroo: string;
  building: string;
  apartment: string;
  note: string;
  phoneNumber: string;
  payment: string; // provider key
};

const required = (msg: string) =>
  Yup.string().when("deliveryType", { is: "DELIVERY", then: (s) => s.trim().required(msg) });

const schema = Yup.object({
  deliveryType: Yup.mixed<DeliveryType>().oneOf(["DELIVERY", "PICKUP"]).required(),
  district: required("Дүүрэг сонгоно уу"),
  khoroo: required("Хороо оруулна уу"),
  building: required("Байр оруулна уу"),
  apartment: required("Тоот оруулна уу"),
  note: Yup.string().max(300),
  phoneNumber: phone,
  payment: Yup.string().required("Төлбөрийн хэрэгсэл сонгоно уу"),
});

function Checkout() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const { items, clear } = useCartStore();
  const [mounted, setMounted] = useState(false);
  const [methods, setMethods] = useState<PaymentOption[] | null>(null);
  const [fees, setFees] = useState({ deliveryFee: 0, freeDeliveryThreshold: 0 });
  const [storepayLimit, setStorepayLimit] = useState<{ phone: string; amount: number } | null>(null);
  const [checkingLimit, setCheckingLimit] = useState(false);

  useEffect(() => {
    setMounted(true);
    api
      .get<{ methods: PaymentOption[]; deliveryFee: number; freeDeliveryThreshold: number }>("/payment/methods")
      .then(({ data }) => {
        setMethods(data.methods);
        setFees({ deliveryFee: data.deliveryFee, freeDeliveryThreshold: data.freeDeliveryThreshold });
      })
      .catch(() => setMethods([]));
  }, []);

  useEffect(() => {
    if (mounted && !items.length) router.replace("/cart");
  }, [mounted, items.length, router]);

  if (!mounted || !items.length) return null;

  const subtotal = cartSubtotal(items);
  const feeFor = (type: DeliveryType) =>
    type === "PICKUP" || (fees.freeDeliveryThreshold > 0 && subtotal >= fees.freeDeliveryThreshold) ? 0 : fees.deliveryFee;

  const checkStorepay = async (phoneNumber: string) => {
    setCheckingLimit(true);
    try {
      const { data } = await api.get("/payment/storepay/limit", { params: { phoneNumber } });
      setStorepayLimit({ phone: phoneNumber, amount: data.possibleAmount });
      if (data.error) toast.error(data.error);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setCheckingLimit(false);
    }
  };

  const submit = async (values: Values) => {
    let order: Order;
    try {
      ({ data: order } = await api.post<Order>("/order", {
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        deliveryType: values.deliveryType,
        phoneNumber: values.phoneNumber,
        address:
          values.deliveryType === "DELIVERY"
            ? { district: values.district, khoroo: values.khoroo, building: values.building, apartment: values.apartment, note: values.note || undefined }
            : undefined,
      }));
    } catch (e) {
      toast.error(errorMessage(e, "Захиалга үүсгэж чадсангүй"));
      return;
    }
    clear();
    try {
      await api.post(`/payment/${values.payment}/${order.id}`, { phoneNumber: values.phoneNumber });
    } catch (e) {
      // The order is reserved; the customer can pick another method on the order page.
      toast.error(errorMessage(e, "Төлбөр үүсгэж чадсангүй. Өөр төлбөрийн хэрэгсэл сонгоно уу."));
    }
    router.push(`/orders/${order.id}`);
  };

  const initial: Values = {
    deliveryType: "DELIVERY",
    district: "",
    khoroo: "",
    building: "",
    apartment: "",
    note: "",
    phoneNumber: user?.phoneNumber ?? "",
    payment: "",
  };

  return (
    <Formik initialValues={initial} validationSchema={schema} onSubmit={submit}>
      {({ values, setFieldValue, isSubmitting, errors, touched }) => {
        const deliveryFee = feeFor(values.deliveryType);
        const total = subtotal + deliveryFee;
        const usable = (m: PaymentOption) => total >= m.min && total <= m.max;
        const storepayBlocked =
          values.payment === "storepay" &&
          (!storepayLimit || storepayLimit.phone !== values.phoneNumber || storepayLimit.amount < total);
        return (
          <Form className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <div className="space-y-6">
              <section className="rounded-xl border bg-white p-5">
                <h2 className="mb-4 font-semibold">1. Хүргэлтийн хэлбэр</h2>
                <div className="grid gap-3 sm:grid-cols-2" role="radiogroup">
                  {([
                    ["DELIVERY", "Хүргэлтээр авах", Truck, feeFor("DELIVERY") ? formatPrice(feeFor("DELIVERY")) : "Үнэгүй"],
                    ["PICKUP", "Дэлгүүрээс очиж авах", Store, "Үнэгүй"],
                  ] as const).map(([value, label, Icon, note]) => (
                    <label key={value} className={`flex cursor-pointer items-center gap-3 rounded-lg border-2 p-4 ${values.deliveryType === value ? "border-primary bg-primary/5" : ""}`}>
                      <input type="radio" name="deliveryType" value={value} checked={values.deliveryType === value} onChange={() => setFieldValue("deliveryType", value)} className="sr-only" />
                      <Icon className="size-5 text-primary" />
                      <span className="flex-1 text-sm font-medium">{label}</span>
                      <span className="text-xs text-gray-500">{note}</span>
                    </label>
                  ))}
                </div>
              </section>

              <section className="rounded-xl border bg-white p-5">
                <h2 className="mb-4 font-semibold">2. {values.deliveryType === "DELIVERY" ? "Хүргэлтийн хаяг" : "Холбоо барих"}</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {values.deliveryType === "DELIVERY" && (
                    <>
                      <Field as="select" name="district" label="Дүүрэг">
                        <option value="">Сонгох…</option>
                        {UB_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                      </Field>
                      <Field name="khoroo" label="Хороо" inputMode="numeric" placeholder="5" />
                      <Field name="building" label="Байр" placeholder="12" />
                      <Field name="apartment" label="Тоот" placeholder="34" />
                      <Field as="textarea" name="note" label="Нэмэлт тайлбар" placeholder="Орцны код, давхар гэх мэт" className="sm:col-span-2" />
                    </>
                  )}
                  <Field name="phoneNumber" label="Утасны дугаар" inputMode="tel" placeholder="99112233" />
                </div>
              </section>

              <section className="rounded-xl border bg-white p-5">
                <h2 className="mb-4 font-semibold">3. Төлбөрийн хэрэгсэл</h2>
                {methods === null ? (
                  <Loader2 className="size-5 animate-spin text-gray-400" />
                ) : methods.length === 0 ? (
                  <p className="text-sm text-red-600">Төлбөрийн хэрэгсэл тохируулагдаагүй байна. Дэлгүүртэй холбогдоно уу.</p>
                ) : (
                  <div className="space-y-3" role="radiogroup">
                    {methods.map((m) => {
                      const ok = usable(m);
                      return (
                        <label key={m.key} className={`flex items-start gap-3 rounded-lg border-2 p-4 ${!ok ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${values.payment === m.key ? "border-primary bg-primary/5" : ""}`}>
                          <input type="radio" name="payment" value={m.key} disabled={!ok} checked={values.payment === m.key} onChange={() => setFieldValue("payment", m.key)} className="mt-1 accent-[var(--primary)]" />
                          <div className="flex-1">
                            <div className="text-sm font-medium">{m.label}{m.method !== "QPAY" && " — хуваан төлөх"}</div>
                            <div className="text-xs text-gray-500">
                              {m.method === "QPAY" ? "Банкны аппликейшнээр QR уншуулж төлнө" : ok ? `${m.label} аппаар баталгаажуулна` : `${formatPrice(m.min)} – ${formatPrice(m.max)} дүнтэй захиалгад боломжтой`}
                            </div>
                            {m.key === "storepay" && values.payment === "storepay" && (
                              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                                <button type="button" onClick={() => checkStorepay(values.phoneNumber)} disabled={checkingLimit || !!errors.phoneNumber} className="rounded-md border bg-white px-3 py-1.5 text-xs font-medium">
                                  {checkingLimit ? "Шалгаж байна…" : `${values.phoneNumber || "утас"} дугаарын зээлийн эрх шалгах`}
                                </button>
                                {storepayLimit && storepayLimit.phone === values.phoneNumber && (
                                  <span className={storepayLimit.amount >= total ? "text-green-700" : "text-red-600"}>
                                    Боломжит дүн: {formatPrice(storepayLimit.amount)}
                                    {storepayLimit.amount < total && " — хүрэлцэхгүй, өөр хэрэгсэл сонгоно уу"}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </label>
                      );
                    })}
                    {touched.payment && errors.payment && <p className="text-xs text-red-600">{errors.payment}</p>}
                  </div>
                )}
              </section>
            </div>

            <aside className="h-fit space-y-4 rounded-xl border bg-white p-5 lg:sticky lg:top-24">
              <h2 className="font-semibold">Таны захиалга</h2>
              <ul className="max-h-64 space-y-3 overflow-y-auto">
                {items.map((i) => (
                  <li key={i.productId} className="flex gap-3 text-sm">
                    <div className="relative size-12 shrink-0 rounded bg-gray-50">
                      {i.image && <Image src={i.image} alt="" fill sizes="48px" className="object-contain p-1" />}
                    </div>
                    <span className="line-clamp-2 flex-1">{i.name} × {i.quantity}</span>
                    <span className="font-medium">{formatPrice(i.price * i.quantity)}</span>
                  </li>
                ))}
              </ul>
              <dl className="space-y-2 border-t pt-4 text-sm">
                <div className="flex justify-between"><dt>Барааны үнэ</dt><dd>{formatPrice(subtotal)}</dd></div>
                <div className="flex justify-between"><dt>Хүргэлт</dt><dd>{deliveryFee ? formatPrice(deliveryFee) : "Үнэгүй"}</dd></div>
                <div className="flex justify-between border-t pt-2 text-base font-bold"><dt>Нийт</dt><dd>{formatPrice(total)}</dd></div>
              </dl>
              <button type="submit" disabled={isSubmitting || storepayBlocked || !methods?.length} className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary font-semibold text-white hover:opacity-90 disabled:opacity-50">
                {isSubmitting && <Loader2 className="size-4 animate-spin" />} Захиалга баталгаажуулах
              </button>
              {storepayBlocked && <p className="text-xs text-gray-500">StorePay сонгосон бол зээлийн эрхээ шалгана уу.</p>}
              <p className="text-xs text-gray-500">Захиалга баталгаажсанаас хойш төлбөрөө тогтоосон хугацаанд төлөөгүй бол автоматаар цуцлагдана.</p>
            </aside>
          </Form>
        );
      }}
    </Formik>
  );
}

export default function CheckoutPage() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">Захиалга баталгаажуулах</h1>
      <RequireAuth>
        <Checkout />
      </RequireAuth>
    </div>
  );
}
