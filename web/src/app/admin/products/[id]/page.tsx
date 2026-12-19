"use client";

import { use, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { PageTitle } from "@/components/admin/AdminShell";
import { ProductForm } from "@/components/admin/ProductForm";
import { api, errorMessage } from "@/lib/api";
import type { ProductDetail } from "@/lib/types";
import { fullName } from "@/lib/variants";

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.get<ProductDetail>(`/product/${id}`).then(({ data }) => setProduct(data)).catch((e) => setError(errorMessage(e)));
  }, [id]);
  if (error) return <p className="text-red-600">{error}</p>;
  if (!product) return <Loader2 className="mx-auto mt-20 size-6 animate-spin text-gray-400" />;
  return (
    <>
      <PageTitle title={fullName(product)} />
      <ProductForm product={product} />
    </>
  );
}
