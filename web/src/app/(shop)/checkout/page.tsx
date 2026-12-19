"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Form, Formik, type FormikErrors, type FormikProps } from "formik";
import * as Yup from "yup";
import { Check, ChevronLeft, CreditCard, Loader2, MapPin, Store, Truck, User } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/forms/Field";
import { DiscountRow, LinePrice } from "@/components/cart/LinePrice";
import { useMounted } from "@/lib/use-mounted";
import { api, errorMessage } from "@/lib/api";
import { formatPrice, UB_DISTRICTS } from "@/lib/format";
import { SITE } from "@/lib/site";
import type { DeliveryType, Order, PaymentConfig, PaymentOption } from "@/lib/types";
import { useQuote } from "@/lib/use-quote";
import { phone } from "@/lib/validation";
import { useAuthStore } from "@/stores/auth";
import { useCartStore } from "@/stores/cart";
import { useGuestOrders } from "@/stores/guest-orders";

const CITY = "Улаанбаатар";

type Values = {
  /** Set when nobody is signed in: then a name is required, since there is no account to take it from. */
  guest: boolean;
  contactName: string;
  contactEmail: string;
  deliveryType: DeliveryType;
  district: string;
  khoroo: string;
  building: string;
  entrance: string;
  floor: string;
  apartment: string;
  doorCode: string;
  note: string;
  recipient: "self" | "other";
  recipientName: string;
  phoneNumber: string;
  payment: string; // provider key
  agree: boolean;
};

const STEPS = [
  { title: "Хүргэлт", icon: Truck, fields: ["deliveryType", "district", "khoroo", "building", "entrance", "floor", "apartment", "doorCode", "note", "recipient", "recipientName", "phoneNumber", "contactName", "contactEmail"] },
  { title: "Төлбөр", icon: CreditCard, fields: ["payment"] },
  { title: "Баталгаажуулах", icon: Check, fields: ["agree"] },
] as const satisfies readonly { title: string; icon: unknown; fields: readonly (keyof Values)[] }[];

const whenDelivery = (msg: string) =>
  Yup.string().when("deliveryType", { is: "DELIVERY", then: (s) => s.trim().required(msg) });

const schema = Yup.object({
  guest: Yup.boolean(),
  contactName: Yup.string().max(100).when("guest", { is: true, then: (s) => s.trim().required("Нэрээ оруулна уу") }),
  contactEmail: Yup.string().trim().email("Имэйл буруу байна"),
  deliveryType: Yup.mixed<DeliveryType>().oneOf(["DELIVERY", "PICKUP"]).required(),
  district: whenDelivery("Дүүрэг сонгоно уу"),
  khoroo: whenDelivery("Хороо оруулна уу"),
  building: whenDelivery("Байр, гудамж оруулна уу"),
  entrance: Yup.string().max(10),
  floor: Yup.string().max(10),
  apartment: whenDelivery("Тоот оруулна уу"),
  doorCode: Yup.string().max(20),
  note: Yup.string().max(300),
  recipient: Yup.mixed<"self" | "other">().oneOf(["self", "other"]).required(),
  recipientName: Yup.string().when("recipient", { is: "other", then: (s) => s.trim().required("Хүлээн авагчийн нэр оруулна уу").max(80) }),
  phoneNumber: phone,
  payment: Yup.string().required("Төлбөрийн хэрэгсэл сонгоно уу"),
  agree: Yup.boolean().oneOf([true], "Үйлчилгээний нөхцөлийг зөвшөөрнө үү"),
});

const opt = (v: string) => v.trim() || undefined;

function Stepper({ step, onGo }: { step: number; onGo: (i: number) => void }) {
  return (
    <ol className="mb-6 flex items-center gap-2 rounded-xl border bg-white p-3 sm:gap-4 sm:p-4">
      {STEPS.map((s, i) => {
        const done = i < step;
        const current = i === step;
        return (
          <li key={s.title} className="flex flex-1 items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => done && onGo(i)}
              disabled={!done}
              aria-current={current ? "step" : undefined}
              className="flex items-center gap-2 text-left disabled:cursor-default"
            >
              <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${current ? "bg-primary text-primary-foreground" : done ? "bg-primary/15 text-primary-ink" : "bg-gray-100 text-gray-500"}`}>
                {done ? <Check className="size-4" /> : i + 1}
              </span>
              <span className={`hidden text-sm sm:block ${current ? "font-semibold" : "text-gray-600"}`}>{s.title}</span>
            </button>
            {i < STEPS.length - 1 && <span className={`h-px flex-1 ${done ? "bg-primary" : "bg-gray-200"}`} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}

function Choice({ checked, onSelect, disabled, children }: { checked: boolean; onSelect: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <label className={`flex items-start gap-3 rounded-lg border-2 p-4 ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:border-primary/50"} ${checked ? "border-primary bg-primary/5" : ""}`}>
      <input type="radio" checked={checked} disabled={disabled} onChange={onSelect} className="mt-1 accent-[var(--primary)]" />
      <div className="flex-1">{children}</div>
    </label>
  );
}

function Checkout() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const saveKey = useGuestOrders((s) => s.save);
  const { items, clear } = useCartStore();
  const mounted = useMounted();
  const [step, setStep] = useState(0);
  const [config, setConfig] = useState<PaymentConfig | null>(null);
  const [configFailed, setConfigFailed] = useState(false);
  const [storepayLimit, setStorepayLimit] = useState<{ phone: string; amount: number } | null>(null);
  const [checkingLimit, setCheckingLimit] = useState(false);
  // Set once the order exists: the cart is emptied then, and the page must not bounce to the empty cart.
  const [placed, setPlaced] = useState(false);
  const { quote, subtotal, discount } = useQuote(items, mounted);

  useEffect(() => {
    api
      .get<PaymentConfig>("/payment/methods")
      .then(({ data }) => setConfig(data))
      .catch(() => setConfigFailed(true));
  }, []);

  useEffect(() => {
    if (mounted && !items.length && !placed) router.replace("/cart");
  }, [mounted, items.length, placed, router]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  if (placed) {
    return (
      <div className="flex flex-col items-center gap-3 py-24 text-center">
        <Loader2 className="size-8 animate-spin text-primary-ink" />
        <p className="font-medium">Захиалга үүслээ. Төлбөр бэлдэж байна…</p>
      </div>
    );
  }
  if (!mounted || !items.length) return null;

  const methods = config?.methods ?? [];
  const feeFor = (type: DeliveryType) => {
    if (!config || type === "PICKUP") return 0;
    return config.freeDeliveryThreshold > 0 && subtotal >= config.freeDeliveryThreshold ? 0 : config.deliveryFee;
  };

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

  /** Validates only the current step's fields before moving on. */
  const next = async (f: FormikProps<Values>) => {
    const fields = STEPS[step].fields;
    const errors: FormikErrors<Values> = await f.validateForm();
    f.setTouched({ ...f.touched, ...Object.fromEntries(fields.map((k) => [k, true])) }, false);
    if (fields.some((k) => errors[k])) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const submit = async (values: Values) => {
    let order: Order & { orderKey?: string };
    try {
      ({ data: order } = await api.post<Order & { orderKey?: string }>("/order", {
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        deliveryType: values.deliveryType,
        phoneNumber: values.phoneNumber,
        ...(values.guest ? { contactName: values.contactName, contactEmail: opt(values.contactEmail) } : {}),
        address:
          values.deliveryType === "DELIVERY"
            ? {
                city: CITY,
                district: values.district,
                khoroo: values.khoroo,
                building: values.building,
                entrance: opt(values.entrance),
                floor: opt(values.floor),
                apartment: values.apartment,
                doorCode: opt(values.doorCode),
                recipientName: values.recipient === "other" ? opt(values.recipientName) : undefined,
                note: opt(values.note),
              }
            : undefined,
      }));
    } catch (e) {
      toast.error(errorMessage(e, "Захиалга үүсгэж чадсангүй"));
      return;
    }
    if (order.orderKey) saveKey(order.id, order.orderKey);
    setPlaced(true);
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
    guest: !user,
    contactName: "",
    contactEmail: "",
    deliveryType: "DELIVERY",
    district: "",
    khoroo: "",
    building: "",
    entrance: "",
    floor: "",
    apartment: "",
    doorCode: "",
    note: "",
    recipient: "self",
    recipientName: "",
    phoneNumber: user?.phoneNumber ?? "",
    payment: "",
    agree: false,
  };

  return (
    <Formik initialValues={initial} validationSchema={schema} onSubmit={submit}>
      {(f) => {
        const { values, setFieldValue, isSubmitting, errors, touched } = f;
        const deliveryFee = feeFor(values.deliveryType);
        const total = subtotal + deliveryFee;
        const usable = (m: PaymentOption) => total >= m.min && total <= m.max;
        const chosen = methods.find((m) => m.key === values.payment);
        const storepayBlocked =
          values.payment === "storepay" &&
          // Looking up a phone number's credit needs an account; a guest's is checked by StorePay itself.
          !!user &&
          (!storepayLimit || storepayLimit.phone !== values.phoneNumber || storepayLimit.amount < total);
        const isLast = step === STEPS.length - 1;

        return (
          <Form
            // Enter in a field advances a step instead of submitting the whole order.
            onKeyDown={(e) => {
              if (e.key === "Enter" && !isLast && (e.target as HTMLElement).tagName === "INPUT") {
                e.preventDefault();
                next(f);
              }
            }}
          >
            <Stepper step={step} onGo={setStep} />
            <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
              <div className="space-y-6">
                {step === 0 && (
                  <>
                    {!user && (
                      <p className="rounded-xl border bg-white p-4 text-sm text-gray-600">
                        Бүртгэлгүйгээр захиалж болно. Бүртгэлтэй бол{" "}
                        <Link href="/signin?next=/checkout" className="font-semibold text-primary-ink underline">нэвтэрч</Link> захиалгаа түүхэндээ хадгална уу.
                      </p>
                    )}
                    <section className="rounded-xl border bg-white p-5">
                      <h2 className="mb-4 font-semibold">Хүргэлтийн төрөл</h2>
                      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup">
                        <Choice checked={values.deliveryType === "DELIVERY"} onSelect={() => setFieldValue("deliveryType", "DELIVERY")}>
                          <div className="flex items-center gap-2 text-sm font-medium"><Truck className="size-4 text-primary-ink" /> Хүргүүлэх</div>
                          <div className="mt-1 text-xs text-gray-500">{config ? (feeFor("DELIVERY") ? formatPrice(feeFor("DELIVERY")) : "Үнэгүй") : "…"} · {SITE.deliveryNote}</div>
                        </Choice>
                        <Choice checked={values.deliveryType === "PICKUP"} onSelect={() => setFieldValue("deliveryType", "PICKUP")}>
                          <div className="flex items-center gap-2 text-sm font-medium"><Store className="size-4 text-primary-ink" /> Очиж авах</div>
                          <div className="mt-1 text-xs text-gray-500">Үнэгүй · {SITE.address}</div>
                        </Choice>
                      </div>
                    </section>

                    {values.deliveryType === "DELIVERY" && (
                      <section className="rounded-xl border bg-white p-5">
                        <h2 className="mb-4 flex items-center gap-2 font-semibold"><MapPin className="size-4 text-primary-ink" /> Хүргэлтийн хаяг</h2>
                        <div className="grid gap-4 sm:grid-cols-6">
                          <div className="sm:col-span-2">
                            <span className="mb-1.5 block text-sm font-medium">Хот</span>
                            <div className="flex h-10 items-center rounded-md border bg-gray-50 px-3 text-sm text-gray-600">{CITY}</div>
                          </div>
                          <Field as="select" name="district" label="Дүүрэг" className="sm:col-span-2">
                            <option value="">Сонгох…</option>
                            {UB_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                          </Field>
                          <Field name="khoroo" label="Хороо" inputMode="numeric" placeholder="5" className="sm:col-span-2" />
                          <Field name="building" label="Байр / гудамж" placeholder="12-р байр" className="sm:col-span-3" />
                          <Field name="entrance" label="Орц" placeholder="1" className="sm:col-span-1" />
                          <Field name="floor" label="Давхар" placeholder="4" className="sm:col-span-1" />
                          <Field name="apartment" label="Тоот" placeholder="34" className="sm:col-span-1" />
                          <Field name="doorCode" label="Орцны код" placeholder="Заавал биш" className="sm:col-span-2" />
                          <Field as="textarea" name="note" label="Нэмэлт тайлбар" placeholder="Хүргэлтийн үед анхаарах зүйл" className="sm:col-span-6" />
                        </div>
                      </section>
                    )}

                    <section className="rounded-xl border bg-white p-5">
                      <h2 className="mb-4 flex items-center gap-2 font-semibold"><User className="size-4 text-primary-ink" /> Хүлээн авагч</h2>
                      <div className="mb-4 flex flex-wrap gap-4 text-sm" role="radiogroup">
                        {([["self", "Би өөрөө хүлээн авна"], ["other", "Өөр хүн хүлээн авна"]] as const).map(([v, label]) => (
                          <label key={v} className="flex cursor-pointer items-center gap-2">
                            <input type="radio" checked={values.recipient === v} onChange={() => setFieldValue("recipient", v)} className="accent-[var(--primary)]" />
                            {label}
                          </label>
                        ))}
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        {!user && <Field name="contactName" label="Таны нэр" autoComplete="name" />}
                        {!user && <Field name="contactEmail" label="Имэйл (заавал биш)" type="email" autoComplete="email" hint="Захиалгын баримт, холбоос авах бол" />}
                        {values.recipient === "other" && <Field name="recipientName" label="Хүлээн авагчийн нэр" autoComplete="name" />}
                        <Field
                          name="phoneNumber"
                          label={values.recipient === "other" ? "Хүлээн авагчийн утас" : "Утасны дугаар"}
                          inputMode="tel"
                          autoComplete="tel"
                          placeholder="99112233"
                          hint="Хүргэлт болон StorePay/Pocket баталгаажуулалтад ашиглана"
                        />
                      </div>
                    </section>
                  </>
                )}

                {step === 1 && (
                  <section className="rounded-xl border bg-white p-5">
                    <h2 className="mb-4 font-semibold">Төлбөрийн хэрэгсэл</h2>
                    {!config && !configFailed ? (
                      <Loader2 className="size-5 animate-spin text-gray-400" />
                    ) : methods.length === 0 ? (
                      <p className="text-sm text-red-600">Төлбөрийн хэрэгсэл тохируулагдаагүй байна. Дэлгүүртэй холбогдоно уу.</p>
                    ) : (
                      <div className="space-y-5" role="radiogroup">
                        {([["Бэлнээр төлөх", methods.filter((m) => m.installments <= 1)], ["Хуваан төлөх", methods.filter((m) => m.installments > 1)]] as const).map(
                          ([group, list]) =>
                            list.length > 0 && (
                              <div key={group}>
                                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">{group}</h3>
                                <div className="space-y-3">
                                  {list.map((m) => {
                                    const ok = usable(m);
                                    return (
                                      <Choice key={m.key} checked={values.payment === m.key} disabled={!ok} onSelect={() => setFieldValue("payment", m.key)}>
                                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                                          <span className="text-sm font-medium">{m.label}</span>
                                          {m.installments > 1 && ok && (
                                            <span className="text-sm text-gray-600">{m.installments} × {formatPrice(Math.ceil(total / m.installments))}</span>
                                          )}
                                        </div>
                                        <div className="text-xs text-gray-500">
                                          {!ok
                                            ? `${formatPrice(m.min)} – ${formatPrice(m.max)} дүнтэй захиалгад боломжтой`
                                            : m.method === "QPAY"
                                              ? "Банкны аппаар QR уншуулж төлнө"
                                              : `${m.label} аппаар баталгаажуулна`}
                                        </div>
                                        {m.key === "storepay" && values.payment === "storepay" && user && (
                                          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                                            <button type="button" onClick={() => checkStorepay(values.phoneNumber)} disabled={checkingLimit || !!errors.phoneNumber} className="rounded-md border bg-white px-3 py-1.5 text-xs font-medium">
                                              {checkingLimit ? "Шалгаж байна…" : `${values.phoneNumber} дугаарын зээлийн эрх шалгах`}
                                            </button>
                                            {storepayLimit && storepayLimit.phone === values.phoneNumber && (
                                              <span className={storepayLimit.amount >= total ? "text-green-700" : "text-red-600"}>
                                                Боломжит дүн: {formatPrice(storepayLimit.amount)}
                                                {storepayLimit.amount < total && " — хүрэлцэхгүй"}
                                              </span>
                                            )}
                                          </div>
                                        )}
                                      </Choice>
                                    );
                                  })}
                                </div>
                              </div>
                            ),
                        )}
                        {touched.payment && errors.payment && <p className="text-xs text-red-600">{errors.payment}</p>}
                      </div>
                    )}
                  </section>
                )}

                {step === 2 && (
                  <section className="space-y-4 rounded-xl border bg-white p-5 text-sm">
                    <h2 className="font-semibold">Захиалгаа шалгана уу</h2>
                    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[160px_1fr]">
                      <dt className="text-gray-500">Хүргэлт</dt>
                      <dd>
                        {values.deliveryType === "PICKUP"
                          ? `Очиж авах — ${SITE.address}`
                          : [CITY, `${values.district} дүүрэг`, `${values.khoroo}-р хороо`, values.building, values.entrance && `${values.entrance}-р орц`, values.floor && `${values.floor} давхар`, `${values.apartment} тоот`]
                              .filter(Boolean)
                              .join(", ")}
                        {values.deliveryType === "DELIVERY" && values.note && <div className="text-gray-500">{values.note}</div>}
                      </dd>
                      <dt className="text-gray-500">Хүлээн авагч</dt>
                      <dd>{values.recipient === "other" ? values.recipientName : values.guest ? values.contactName : user?.name ?? user?.email} · {values.phoneNumber}</dd>
                      <dt className="text-gray-500">Төлбөр</dt>
                      <dd>{chosen?.label ?? "—"}</dd>
                    </dl>
                    <label className="flex items-start gap-2 border-t pt-4">
                      <input type="checkbox" checked={values.agree} onChange={(e) => setFieldValue("agree", e.target.checked)} className="mt-0.5 accent-[var(--primary)]" />
                      <span>
                        <Link href="/help" target="_blank" className="text-primary-ink underline">Үйлчилгээний нөхцөл</Link>-ийг уншиж, зөвшөөрч байна. Тогтоосон хугацаанд төлбөр төлөгдөөгүй бол захиалга автоматаар цуцлагдана.
                      </span>
                    </label>
                    {touched.agree && errors.agree && <p className="text-xs text-red-600">{errors.agree}</p>}
                  </section>
                )}

                <div className="flex items-center justify-between gap-3">
                  {step > 0 ? (
                    <button type="button" onClick={() => setStep(step - 1)} className="flex items-center gap-1 text-sm font-medium text-gray-600 hover:text-gray-900">
                      <ChevronLeft className="size-4" /> Буцах
                    </button>
                  ) : (
                    <Link href="/cart" className="flex items-center gap-1 text-sm font-medium text-gray-600 hover:text-gray-900">
                      <ChevronLeft className="size-4" /> Сагс руу
                    </Link>
                  )}
                  {isLast ? (
                    // Distinct keys: reusing one <button> would turn the "next" click into a submit.
                    <button key="submit" type="submit" disabled={isSubmitting || storepayBlocked || !methods.length} className="flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-8 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50">
                      {isSubmitting && <Loader2 className="size-4 animate-spin" />} Захиалга баталгаажуулах
                    </button>
                  ) : (
                    <button key="next" type="button" onClick={() => next(f)} disabled={step === 1 && storepayBlocked} className="h-12 rounded-lg bg-primary px-8 font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50">
                      Үргэлжлүүлэх
                    </button>
                  )}
                </div>
                {storepayBlocked && <p className="text-right text-xs text-gray-500">StorePay сонгосон бол зээлийн эрхээ шалгана уу.</p>}
              </div>

              <aside className="h-fit space-y-4 rounded-xl border bg-white p-5 lg:sticky lg:top-28">
                <h2 className="font-semibold">Таны захиалга ({items.length})</h2>
                <ul className="max-h-64 space-y-3 overflow-y-auto">
                  {items.map((i) => (
                    <li key={i.productId} className="flex gap-3 text-sm">
                      <div className="relative size-12 shrink-0 rounded border bg-white">
                        {i.image && <Image src={i.image} alt="" fill sizes="48px" className="object-contain p-1" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="line-clamp-2">{i.name} × {i.quantity}</span>
                        <LinePrice item={i} quote={quote} />
                      </div>
                    </li>
                  ))}
                </ul>
                <dl className="space-y-2 border-t pt-4 text-sm">
                  <div className="flex justify-between"><dt>Барааны үнэ</dt><dd>{formatPrice(subtotal + discount)}</dd></div>
                  <DiscountRow discount={discount} />
                  <div className="flex justify-between"><dt>Хүргэлт</dt><dd>{deliveryFee ? formatPrice(deliveryFee) : "Үнэгүй"}</dd></div>
                  <div className="flex justify-between border-t pt-2 text-base font-bold"><dt>Нийт</dt><dd>{formatPrice(total)}</dd></div>
                </dl>
              </aside>
            </div>
          </Form>
        );
      }}
    </Formik>
  );
}

export default function CheckoutPage() {
  // Wait until we know whether someone is signed in: their name and phone prefill the form.
  const status = useAuthStore((s) => s.status);
  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Захиалга хийх</h1>
      {status === "loading" ? <Loader2 className="mx-auto mt-20 size-6 animate-spin text-gray-400" /> : <Checkout key={status} />}
    </div>
  );
}
