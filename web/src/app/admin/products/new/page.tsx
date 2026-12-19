"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { PageTitle } from "@/components/admin/AdminShell";
import { ProductForm } from "@/components/admin/ProductForm";
import { api, errorMessage } from "@/lib/api";
import type { ProductDetail } from "@/lib/types";

/** `?from=<product id>` starts a new color/capacity of that product. */
function NewProduct() {
  const from = useSearchParams().get("from");
  const [source, setSource] = useState<ProductDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!from) return;
    api.get<ProductDetail>(`/product/${from}`).then(({ data }) => setSource(data)).catch((e) => setError(errorMessage(e)));
  }, [from]);
  if (error) return <p className="text-red-600">{error}</p>;
  if (from && !source) return <Loader2 className="mx-auto mt-20 size-6 animate-spin text-gray-400" />;
  return (
    <>
      <PageTitle title={source ? `Шинэ хувилбар: ${source.variantGroup ?? source.name}` : "Шинэ бүтээгдэхүүн"} />
      <ProductForm copyFrom={source ?? undefined} />
    </>
  );
}

export default function NewProductPage() {
  return (
    <Suspense>
      <NewProduct />
    </Suspense>
  );
}
