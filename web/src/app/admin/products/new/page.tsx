"use client";

import { PageTitle } from "@/components/admin/AdminShell";
import { ProductForm } from "@/components/admin/ProductForm";

export default function NewProductPage() {
  return (
    <>
      <PageTitle title="Шинэ бүтээгдэхүүн" />
      <ProductForm />
    </>
  );
}
