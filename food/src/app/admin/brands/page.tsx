"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { Form, Formik } from "formik";
import * as Yup from "yup";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { btnPrimary, PageTitle, td, th } from "@/components/admin/AdminShell";
import { EntityDialog } from "@/components/admin/EntityDialog";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { Field } from "@/components/forms/Field";
import { api, errorMessage } from "@/lib/api";
import type { Brand } from "@/lib/types";

export default function BrandsPage() {
  const [items, setItems] = useState<Brand[]>([]);
  const [editing, setEditing] = useState<Partial<Brand> | null>(null);
  const load = useCallback(() => api.get<Brand[]>("/brand").then(({ data }) => setItems(data)), []);
  useEffect(() => { load(); }, [load]);

  const remove = async (b: Brand) => {
    if (!confirm(`"${b.name}" брэндийг устгах уу?`)) return;
    try {
      await api.delete(`/brand/${b.id}`);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <>
      <PageTitle title="Брэнд">
        <button onClick={() => setEditing({})} className={btnPrimary}><Plus className="size-4" /> Нэмэх</button>
      </PageTitle>
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full">
          <thead className="border-b bg-gray-50"><tr><th className={th}>Брэнд</th><th className={th}>Slug</th><th className={th}>Бараа</th><th className={th} /></tr></thead>
          <tbody className="divide-y">
            {items.map((b) => (
              <tr key={b.id}>
                <td className={td}>
                  <div className="flex items-center gap-3 font-medium">
                    <div className="relative h-8 w-14 shrink-0 rounded bg-gray-100">{b.logo && <Image src={b.logo} alt="" fill sizes="56px" className="object-contain p-1" />}</div>
                    {b.name}
                  </div>
                </td>
                <td className={`${td} text-gray-500`}>{b.slug}</td>
                <td className={`${td} tabular-nums`}>{b._count?.products ?? 0}</td>
                <td className={`${td} text-right whitespace-nowrap`}>
                  <button onClick={() => setEditing(b)} aria-label="Засах" className="inline-grid size-8 place-items-center rounded hover:bg-gray-100"><Pencil className="size-4" /></button>
                  <button onClick={() => remove(b)} aria-label="Устгах" className="inline-grid size-8 place-items-center rounded text-red-600 hover:bg-red-50"><Trash2 className="size-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <EntityDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title={editing?.id ? "Брэнд засах" : "Шинэ брэнд"}>
        {editing && (
          <Formik
            initialValues={{ name: editing.name ?? "", logo: editing.logo ?? "" }}
            validationSchema={Yup.object({ name: Yup.string().trim().required("Нэр оруулна уу") })}
            onSubmit={async (v) => {
              const body = { name: v.name, logo: v.logo || null };
              try {
                if (editing.id) await api.patch(`/brand/${editing.id}`, body);
                else await api.post("/brand", body);
                setEditing(null);
                load();
              } catch (e) {
                toast.error(errorMessage(e));
              }
            }}
          >
            {({ values, setFieldValue, isSubmitting }) => (
              <Form className="space-y-4">
                <Field name="name" label="Нэр" />
                <div>
                  <p className="mb-1.5 text-sm font-medium">Лого</p>
                  <ImageUploader multiple={false} value={values.logo ? [values.logo] : []} onChange={(u) => setFieldValue("logo", u[0] ?? "")} />
                </div>
                <button type="submit" disabled={isSubmitting} className={`${btnPrimary} w-full justify-center`}>Хадгалах</button>
              </Form>
            )}
          </Formik>
        )}
      </EntityDialog>
    </>
  );
}
