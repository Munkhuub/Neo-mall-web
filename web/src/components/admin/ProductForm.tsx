"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FieldArray, Form, Formik } from "formik";
import * as Yup from "yup";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/forms/Field";
import { api, errorMessage } from "@/lib/api";
import type { Brand, Category, Product, ProductDetail, Spec } from "@/lib/types";
import { fullName } from "@/lib/variants";
import { btnOutline, btnPrimary } from "./AdminShell";
import { BundleEditor, type BundleRow } from "./BundleEditor";
import { ImageUploader } from "./ImageUploader";

const COMMON_SPECS = ["Процессор", "RAM", "Хадгалах багтаамж", "Дэлгэцийн хэмжээ", "График карт", "Батерей", "Жин"];

type Values = {
  name: string;
  model: string;
  brandId: string;
  categoryId: string;
  price: number | "";
  salePrice: number | "";
  stock: number | "";
  warrantyMonths: number | "";
  description: string;
  isActive: boolean;
  images: string[];
  specs: Spec[];
  variantGroup: string;
  color: string;
  storage: string;
  bundle: BundleRow[];
};

const schema = Yup.object({
  name: Yup.string().trim().required("Нэр оруулна уу").max(200),
  model: Yup.string().max(100),
  brandId: Yup.string().required("Брэнд сонгоно уу"),
  categoryId: Yup.string().required("Ангилал сонгоно уу"),
  price: Yup.number().typeError("Тоо оруулна уу").integer().positive("Үнэ 0-ээс их").required("Үнэ оруулна уу"),
  salePrice: Yup.number()
    .transform((v, o) => (o === "" ? undefined : v))
    .integer()
    .positive()
    .test("lt-price", "Хямдралтай үнэ үндсэн үнээс бага байх ёстой", function (v) {
      return v === undefined || v < Number(this.parent.price);
    }),
  stock: Yup.number().typeError("Тоо оруулна уу").integer().min(0).required("Нөөц оруулна уу"),
  warrantyMonths: Yup.number().typeError("Тоо оруулна уу").integer().min(0).max(120),
  variantGroup: Yup.string().max(200),
  color: Yup.string().max(50),
  storage: Yup.string()
    .max(50)
    .test("option", "Бүлэгтэй бараанд багтаамж эсвэл өнгө оруулна уу", function (v) {
      return !this.parent.variantGroup?.trim() || !!v?.trim() || !!this.parent.color?.trim();
    }),
  specs: Yup.array(Yup.object({ label: Yup.string().trim().required("Нэр"), value: Yup.string().trim().required("Утга") })),
});

/** Category options indented by depth. */
const categoryOptions = (categories: Category[]) => {
  const out: { id: string; label: string }[] = [];
  const walk = (parentId: string | null, depth: number) => {
    for (const c of categories.filter((x) => x.parentId === parentId)) {
      out.push({ id: c.id, label: `${"— ".repeat(depth)}${c.name}` });
      walk(c.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
};

/** `copyFrom`: a new color/capacity of an existing product, with everything else filled in. */
export function ProductForm({ product, copyFrom }: { product?: ProductDetail; copyFrom?: ProductDetail }) {
  const source: Product | undefined = product ?? copyFrom;
  const router = useRouter();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    api.get<Brand[]>("/brand").then(({ data }) => setBrands(data));
    api.get<Category[]>("/category").then(({ data }) => setCategories(data));
  }, []);

  const initial: Values = {
    name: source?.name ?? "",
    model: source?.model ?? "",
    brandId: source?.brandId ?? "",
    categoryId: source?.categoryId ?? "",
    price: source?.price ?? "",
    salePrice: source?.salePrice ?? "",
    stock: product?.stock ?? 0, // never copied: each variant has its own
    warrantyMonths: source?.warrantyMonths ?? 12,
    description: source?.description ?? "",
    isActive: product?.isActive ?? true,
    variantGroup: source?.variantGroup ?? "",
    color: product?.color ?? "",
    storage: product?.storage ?? "",
    bundle: ((product ?? copyFrom)?.bundle ?? []).map((b) => ({ productId: b.product.id, name: fullName(b.product), price: b.product.finalPrice, discountPercent: b.discountPercent })),
    images: source?.images ?? [],
    specs: source?.specs ?? [],
  };

  const submit = async (v: Values) => {
    const body = {
      ...v,
      model: v.model || null,
      description: v.description || null,
      price: Number(v.price),
      salePrice: v.salePrice === "" ? null : Number(v.salePrice),
      stock: Number(v.stock),
      warrantyMonths: Number(v.warrantyMonths || 0),
      bundle: v.bundle.map(({ productId, discountPercent }) => ({ productId, discountPercent })),
    };
    try {
      if (product) await api.patch(`/product/${product.id}`, body);
      else await api.post("/product", body);
      toast.success(product ? "Хадгаллаа" : "Бүтээгдэхүүн нэмлээ");
      router.push("/admin/products");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <Formik initialValues={initial} validationSchema={schema} onSubmit={submit} enableReinitialize>
      {({ values, setFieldValue, isSubmitting }) => (
        <Form className="grid gap-6 xl:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            <section className="grid gap-4 rounded-xl border bg-white p-5 sm:grid-cols-2">
              <Field name="name" label="Нэр" className="sm:col-span-2" />
              <Field name="model" label="Загвар" />
              <Field as="select" name="brandId" label="Брэнд">
                <option value="">Сонгох…</option>
                {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Field>
              <Field as="select" name="categoryId" label="Ангилал">
                <option value="">Сонгох…</option>
                {categoryOptions(categories).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </Field>
              <Field name="warrantyMonths" label="Баталгаат хугацаа (сар)" type="number" min={0} />
              <Field as="textarea" name="description" label="Тайлбар" className="sm:col-span-2" />
            </section>

            <section className="rounded-xl border bg-white p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">Өнгө, багтаамжийн хувилбар</h2>
                {product?.variantGroup && (
                  <Link href={`/admin/products/new?from=${product.id}`} className={btnOutline}>
                    <Plus className="size-4" /> Хувилбар нэмэх
                  </Link>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field name="variantGroup" label="Бүлэг (загварын нэр)" placeholder="iPhone 17 Pro Max" className="sm:col-span-2" hint="Ижил бүлэгтэй бараанууд дэлгүүрт нэг бараа болж, дотроо сонгогдоно. Хоосон бол дангаараа." />
                <Field name="storage" label="Багтаамж" placeholder="256GB" />
                <Field name="color" label="Өнгө" placeholder="Хар" />
              </div>
              {product && !product.variantGroup && <p className="mt-3 text-xs text-gray-500">Бүлгийг хадгалсны дараа эндээс &quot;Хувилбар нэмэх&quot; товч гарна.</p>}
            </section>

            <section className="rounded-xl border bg-white p-5">
              <h2 className="font-semibold">Хамт авах бараа</h2>
              <p className="mb-3 text-xs text-gray-500">Энэ бараатай нэг захиалгад орвол хямдарна. Бүлгийн бүх хувилбарт адил хадгалагдана.</p>
              <BundleEditor value={values.bundle} onChange={(rows) => setFieldValue("bundle", rows)} excludeId={product?.id} excludeGroup={values.variantGroup.trim() || undefined} />
            </section>

            <section className="rounded-xl border bg-white p-5">
              <h2 className="mb-3 font-semibold">Зураг</h2>
              <ImageUploader value={values.images} onChange={(urls) => setFieldValue("images", urls)} />
            </section>

            <section className="rounded-xl border bg-white p-5">
              <h2 className="mb-3 font-semibold">Техник үзүүлэлт</h2>
              <FieldArray name="specs">
                {({ push, remove }) => (
                  <div className="space-y-2">
                    {values.specs.map((_, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <Field name={`specs.${i}.label`} label="" placeholder="Нэр (RAM)" aria-label="Үзүүлэлтийн нэр" className="w-2/5" />
                        <Field name={`specs.${i}.value`} label="" placeholder="Утга (16GB)" aria-label="Үзүүлэлтийн утга" className="flex-1" />
                        <button type="button" onClick={() => remove(i)} aria-label="Устгах" className="grid size-10 place-items-center text-gray-400 hover:text-red-600">
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-2 pt-2">
                      <button type="button" onClick={() => push({ label: "", value: "" })} className={btnOutline}>
                        <Plus className="size-4" /> Мөр нэмэх
                      </button>
                      {COMMON_SPECS.filter((l) => !values.specs.some((s) => s.label === l)).map((l) => (
                        <button key={l} type="button" onClick={() => push({ label: l, value: "" })} className="rounded-full border px-3 py-1 text-xs hover:border-primary">
                          + {l}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-gray-500">Шүүлтүүрт ашиглагдах тул нэг төрлийн утгыг ижил бичнэ үү (жишээ: &quot;16GB&quot;).</p>
                  </div>
                )}
              </FieldArray>
            </section>
          </div>

          <aside className="h-fit space-y-4 rounded-xl border bg-white p-5 xl:sticky xl:top-6">
            <Field name="price" label="Үнэ (₮)" type="number" min={0} />
            <Field name="salePrice" label="Хямдралтай үнэ (₮)" type="number" min={0} hint="Хоосон бол хямдралгүй" />
            <Field name="stock" label="Нөөц (ширхэг)" type="number" min={0} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={values.isActive} onChange={(e) => setFieldValue("isActive", e.target.checked)} className="size-4" />
              Идэвхтэй (дэлгүүрт харагдана)
            </label>
            <button type="submit" disabled={isSubmitting} className={`${btnPrimary} w-full justify-center`}>
              {product ? "Хадгалах" : "Нэмэх"}
            </button>
          </aside>
        </Form>
      )}
    </Formik>
  );
}
