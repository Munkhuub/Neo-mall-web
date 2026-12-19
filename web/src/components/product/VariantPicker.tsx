import Link from "next/link";
import type { ProductDetail } from "@/lib/types";
import { variantChoices } from "@/lib/variants";

/** Capacity and color of one model. Every choice is its own product page, so price, stock and photos change with it. */
export function VariantPicker({ product }: { product: ProductDetail }) {
  if (product.variants.length < 2) return null;
  const rows = [
    { label: "Багтаамж", choices: variantChoices(product, product.variants, "storage") },
    { label: "Өнгө", choices: variantChoices(product, product.variants, "color") },
  ].filter((r) => r.choices.length > 0);
  return (
    <div className="space-y-3">
      {rows.map(({ label, choices }) => (
        <div key={label}>
          <h2 className="mb-1.5 text-sm text-gray-600">{label}</h2>
          <ul className="flex flex-wrap gap-2">
            {choices.map((c) => (
              <li key={c.value}>
                <Link
                  href={`/products/${c.slug}`}
                  replace
                  scroll={false}
                  aria-current={c.active ? "true" : undefined}
                  title={!c.inStock ? "Дууссан" : undefined}
                  className={`block rounded-lg border-2 px-4 py-2 text-sm font-medium ${c.active ? "border-primary bg-primary/5" : "border-gray-200 hover:border-primary/50"} ${c.exact ? "" : "border-dashed"} ${c.inStock ? "" : "text-gray-400 line-through"}`}
                >
                  {c.value}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
