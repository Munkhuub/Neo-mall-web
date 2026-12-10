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
import type { Category } from "@/lib/types";

type Editing = Partial<Category> | null;

export default function CategoriesPage() {
  const [items, setItems] = useState<Category[]>([]);
  const [editing, setEditing] = useState<Editing>(null);
  const load = useCallback(() => api.get<Category[]>("/category").then(({ data }) => setItems(data)), []);
  useEffect(() => { load(); }, [load]);

  // Parents first, children under them.
  const ordered = items.filter((c) => !c.parentId).flatMap((p) => [p, ...items.filter((c) => c.parentId === p.id)]);
  const orphans = items.filter((c) => c.parentId && !items.some((p) => p.id === c.parentId));

  const remove = async (c: Category) => {
    if (!confirm(`"${c.name}" ангиллыг устгах уу?`)) return;
    try {
      await api.delete(`/category/${c.id}`);
      toast.success("Устгалаа");
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <>
      <PageTitle title="Ангилал">
        <button onClick={() => setEditing({})} className={btnPrimary}><Plus className="size-4" /> Нэмэх</button>
      </PageTitle>
      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full">
          <thead className="border-b bg-gray-50"><tr><th className={th}>Нэр</th><th className={th}>Slug</th><th className={th}>Бараа</th><th className={th} /></tr></thead>
          <tbody className="divide-y">
            {[...ordered, ...orphans].map((c) => (
              <tr key={c.id}>
                <td className={td}>
                  <div className={`flex items-center gap-3 ${c.parentId ? "pl-8" : "font-medium"}`}>
                    <div className="relative size-8 shrink-0 overflow-hidden rounded bg-gray-100">{c.image && <Image src={c.image} alt="" fill sizes="32px" className="object-cover" />}</div>
                    {c.name}
                  </div>
                </td>
                <td className={`${td} text-gray-500`}>{c.slug}</td>
                <td className={`${td} tabular-nums`}>{c._count?.products ?? 0}</td>
                <td className={`${td} text-right whitespace-nowrap`}>
                  <button onClick={() => setEditing(c)} aria-label="Засах" className="inline-grid size-8 place-items-center rounded hover:bg-gray-100"><Pencil className="size-4" /></button>
                  <button onClick={() => remove(c)} aria-label="Устгах" className="inline-grid size-8 place-items-center rounded text-red-600 hover:bg-red-50"><Trash2 className="size-4" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <EntityDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title={editing?.id ? "Ангилал засах" : "Шинэ ангилал"}>
        {editing && (
          <Formik
            initialValues={{ name: editing.name ?? "", parentId: editing.parentId ?? "", image: editing.image ?? "" }}
            validationSchema={Yup.object({ name: Yup.string().trim().required("Нэр оруулна уу") })}
            onSubmit={async (v) => {
              const body = { name: v.name, parentId: v.parentId || null, image: v.image || null };
              try {
                if (editing.id) await api.patch(`/category/${editing.id}`, body);
                else await api.post("/category", body);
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
                <Field as="select" name="parentId" label="Эцэг ангилал" hint="Хоосон бол үндсэн ангилал">
                  <option value="">—</option>
                  {items.filter((c) => !c.parentId && c.id !== editing.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Field>
                <div>
                  <p className="mb-1.5 text-sm font-medium">Зураг</p>
                  <ImageUploader multiple={false} value={values.image ? [values.image] : []} onChange={(u) => setFieldValue("image", u[0] ?? "")} />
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
