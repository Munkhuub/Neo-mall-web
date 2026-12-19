"use client";

import { useCallback, useEffect, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { btnPrimary, td, th } from "@/components/admin/AdminShell";
import { EntityDialog } from "@/components/admin/EntityDialog";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { Field } from "@/components/forms/Field";
import { api, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { loanPayment, ratePercent } from "@/lib/loan";
import type { LoanConfig, LoanOffer } from "@/lib/types";

const SAMPLE = 1_000_000;
const num = (msg: string) => Yup.number().transform((v, o) => (o === "" ? undefined : v)).typeError("Тоо оруулна уу").required(msg);
const optional = Yup.number().transform((v, o) => (o === "" ? undefined : v)).typeError("Тоо оруулна уу").integer("Бүхэл тоо").min(0);

const schema = Yup.object({
  lender: Yup.string().trim().required("Нэр оруулна уу").max(100),
  months: num("Хугацаа оруулна уу").integer("Бүхэл тоо").min(1).max(120),
  // Required on purpose: an empty rate must not be shown to customers as 0%.
  rate: num("Сарын хүү оруулна уу. Хүүгүй бол 0").min(0).max(20),
  downPaymentPercent: optional.max(90),
  minAmount: optional,
  maxAmount: optional.test("range", "Доод дүнгээс их байна", function (v) {
    return v === undefined || v >= Number(this.parent.minAmount || 0);
  }),
});

export function LoanOffers() {
  const [items, setItems] = useState<LoanOffer[]>([]);
  const [acceptsRequests, setAcceptsRequests] = useState(true);
  const [editing, setEditing] = useState<Partial<LoanOffer> | null>(null);
  const load = useCallback(
    () =>
      api.get<LoanConfig>("/loan/offers", { params: { all: 1 } }).then(({ data }) => {
        setItems(data.offers);
        setAcceptsRequests(data.acceptsRequests);
      }),
    [],
  );
  useEffect(() => { load(); }, [load]);

  const remove = async (o: LoanOffer) => {
    if (!confirm(`"${o.lender}, ${o.months} сар" нөхцөлийг устгах уу?`)) return;
    try {
      await api.delete(`/loan/offers/${o.id}`);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <>
      {!acceptsRequests && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">LOAN_DATA_KEY тохируулаагүй тул зээлийн хүсэлтийн маягт хаалттай байна.</p>}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-gray-500">Энд оруулсан нөхцөлөөр барааны хуудсанд сарын төлбөрийг тооцож харуулна. Нэг байгууллага хэд хэдэн хугацаатай бол тус бүрийг нэмнэ.</p>
        <button onClick={() => setEditing({})} className={btnPrimary}><Plus className="size-4" /> Нэмэх</button>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full min-w-[720px]">
          <thead className="border-b bg-gray-50">
            <tr><th className={th}>Байгууллага</th><th className={th}>Хугацаа</th><th className={th}>Сарын хүү</th><th className={th}>Урьдчилгаа</th><th className={th}>Барааны үнэ</th><th className={th}>1 сая₮-д сард</th><th className={th} /></tr>
          </thead>
          <tbody className="divide-y">
            {items.map((o) => (
              <tr key={o.id} className={o.isActive ? "" : "bg-gray-50 text-gray-500"}>
                <td className={`${td} font-medium`}>{o.lender}{!o.isActive && " (идэвхгүй)"}</td>
                <td className={td}>{o.months} сар</td>
                <td className={td}>{ratePercent(o.monthlyRateBp)}</td>
                <td className={td}>{o.downPaymentPercent ? `${o.downPaymentPercent}%` : "Үгүй"}</td>
                <td className={td}>{formatPrice(o.minAmount)} – {o.maxAmount === null ? "∞" : formatPrice(o.maxAmount)}</td>
                <td className={`${td} tabular-nums`}>{formatPrice(loanPayment(SAMPLE, o).monthly)}</td>
                <td className={`${td} whitespace-nowrap text-right`}>
                  <button onClick={() => setEditing(o)} aria-label={`${o.lender}: засах`} className="inline-grid size-8 place-items-center rounded hover:bg-gray-100"><Pencil className="size-4" /></button>
                  <button onClick={() => remove(o)} aria-label={`${o.lender}: устгах`} className="inline-grid size-8 place-items-center rounded text-red-600 hover:bg-red-50"><Trash2 className="size-4" /></button>
                </td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={7} className={`${td} py-8 text-center text-gray-500`}>Нөхцөл оруулаагүй байна. Оруулах хүртэл барааны хуудсанд лизингийн дүн харагдахгүй.</td></tr>}
          </tbody>
        </table>
      </div>
      <EntityDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title={editing?.id ? "Нөхцөл засах" : "Шинэ нөхцөл"}>
        {editing && (
          <Formik
            initialValues={{
              lender: editing.lender ?? "",
              logo: editing.logo ?? "",
              months: editing.months ?? ("" as number | ""),
              rate: editing.monthlyRateBp === undefined ? ("" as number | "") : editing.monthlyRateBp / 100,
              downPaymentPercent: editing.downPaymentPercent ?? (0 as number | ""),
              minAmount: editing.minAmount ?? (0 as number | ""),
              maxAmount: editing.maxAmount ?? ("" as number | ""),
              sortOrder: editing.sortOrder ?? (0 as number | ""),
              isActive: editing.isActive ?? true,
            }}
            validationSchema={schema}
            onSubmit={async (v) => {
              const body = {
                lender: v.lender,
                logo: v.logo || null,
                months: Number(v.months),
                monthlyRateBp: Math.round(Number(v.rate) * 100),
                downPaymentPercent: Number(v.downPaymentPercent || 0),
                minAmount: Number(v.minAmount || 0),
                maxAmount: v.maxAmount === "" ? null : Number(v.maxAmount),
                sortOrder: Number(v.sortOrder || 0),
                isActive: v.isActive,
              };
              try {
                if (editing.id) await api.patch(`/loan/offers/${editing.id}`, body);
                else await api.post("/loan/offers", body);
                setEditing(null);
                load();
              } catch (e) {
                toast.error(errorMessage(e));
              }
            }}
          >
            {({ values, setFieldValue, isSubmitting }) => (
              <Form className="space-y-4">
                <Field name="lender" label="Байгууллага" placeholder="Хаан банк" />
                <div className="grid grid-cols-2 gap-4">
                  <Field name="months" label="Хугацаа (сар)" type="number" min={1} />
                  <Field name="rate" label="Сарын хүү (%)" type="number" min={0} step="0.01" placeholder="2.5" />
                  <Field name="downPaymentPercent" label="Урьдчилгаа (%)" type="number" min={0} />
                  <Field name="sortOrder" label="Дараалал" type="number" />
                  <Field name="minAmount" label="Доод үнэ (₮)" type="number" min={0} />
                  <Field name="maxAmount" label="Дээд үнэ (₮)" type="number" min={0} hint="Хоосон бол хязгааргүй" />
                </div>
                <div>
                  <p className="mb-1.5 text-sm font-medium">Лого</p>
                  <ImageUploader multiple={false} value={values.logo ? [values.logo] : []} onChange={(u) => setFieldValue("logo", u[0] ?? "")} />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={values.isActive} onChange={(e) => setFieldValue("isActive", e.target.checked)} className="size-4" /> Идэвхтэй
                </label>
                <button type="submit" disabled={isSubmitting} className={`${btnPrimary} w-full justify-center`}>Хадгалах</button>
              </Form>
            )}
          </Formik>
        )}
      </EntityDialog>
    </>
  );
}
