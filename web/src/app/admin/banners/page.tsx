"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { btnPrimary, PageTitle } from "@/components/admin/AdminShell";
import { EntityDialog } from "@/components/admin/EntityDialog";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { Field } from "@/components/forms/Field";
import { api, errorMessage } from "@/lib/api";
import type { Banner } from "@/lib/types";

export default function BannersPage() {
  const [items, setItems] = useState<Banner[]>([]);
  const [editing, setEditing] = useState<Partial<Banner> | null>(null);
  const load = useCallback(() => api.get<Banner[]>("/banner", { params: { all: 1 } }).then(({ data }) => setItems(data)), []);
  useEffect(() => { load(); }, [load]);

  const patch = async (b: Banner, body: Partial<Banner>) => {
    try {
      await api.patch(`/banner/${b.id}`, body);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  const remove = async (b: Banner) => {
    if (!confirm("Баннерыг устгах уу?")) return;
    await api.delete(`/banner/${b.id}`).catch((e) => toast.error(errorMessage(e)));
    load();
  };

  return (
    <>
      <PageTitle title="Баннер">
        <button onClick={() => setEditing({ isActive: true, sortOrder: items.length })} className={btnPrimary}><Plus className="size-4" /> Нэмэх</button>
      </PageTitle>
      <p className="mb-4 text-sm text-gray-500">Нүүр хуудсанд дарааллын дугаараар (бага нь эхэнд) гүйнэ. Зөвлөмж: 1920×720 (16:6) зураг; өөр харьцаатай зураг тайрагдахгүй, хажуу тал нь бүдгэрч харагдана.</p>
      <div className="grid gap-4 md:grid-cols-2">
        {items.map((b) => (
          <div key={b.id} className={`overflow-hidden rounded-xl border bg-white ${b.isActive ? "" : "opacity-60"}`}>
            <div className="relative aspect-[16/6] bg-gray-100">
              <Image src={b.image} alt={b.title ?? ""} fill sizes="600px" className="object-cover" />
            </div>
            <div className="flex items-center gap-2 p-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{b.title || "Гарчиггүй"}</p>
                <p className="truncate text-xs text-gray-500">#{b.sortOrder} · {b.link || "холбоосгүй"}</p>
              </div>
              <label className="flex items-center gap-1 text-xs">
                <input type="checkbox" checked={b.isActive} onChange={() => patch(b, { isActive: !b.isActive })} /> Идэвхтэй
              </label>
              <button onClick={() => setEditing(b)} aria-label="Засах" className="grid size-8 place-items-center rounded hover:bg-gray-100"><Pencil className="size-4" /></button>
              <button onClick={() => remove(b)} aria-label="Устгах" className="grid size-8 place-items-center rounded text-red-600 hover:bg-red-50"><Trash2 className="size-4" /></button>
            </div>
          </div>
        ))}
      </div>
      <EntityDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title={editing?.id ? "Баннер засах" : "Шинэ баннер"}>
        {editing && (
          <Formik
            initialValues={{ title: editing.title ?? "", link: editing.link ?? "", image: editing.image ?? "", sortOrder: editing.sortOrder ?? 0, isActive: editing.isActive ?? true }}
            validationSchema={Yup.object({ image: Yup.string().required("Зураг оруулна уу"), sortOrder: Yup.number().integer() })}
            onSubmit={async (v) => {
              const body = { ...v, title: v.title || null, link: v.link || null, sortOrder: Number(v.sortOrder) };
              try {
                if (editing.id) await api.patch(`/banner/${editing.id}`, body);
                else await api.post("/banner", body);
                setEditing(null);
                load();
              } catch (e) {
                toast.error(errorMessage(e));
              }
            }}
          >
            {({ values, setFieldValue, isSubmitting, errors }) => (
              <Form className="space-y-4">
                <div>
                  <p className="mb-1.5 text-sm font-medium">Зураг</p>
                  <ImageUploader multiple={false} value={values.image ? [values.image] : []} onChange={(u) => setFieldValue("image", u[0] ?? "")} />
                  {errors.image && <p className="mt-1 text-xs text-red-600">{errors.image}</p>}
                </div>
                <Field name="title" label="Гарчиг" hint="Зургийн alt текст болно" />
                <Field name="link" label="Холбоос" placeholder="/products?onSale=1" />
                <Field name="sortOrder" label="Дараалал" type="number" />
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={values.isActive} onChange={(e) => setFieldValue("isActive", e.target.checked)} /> Идэвхтэй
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
