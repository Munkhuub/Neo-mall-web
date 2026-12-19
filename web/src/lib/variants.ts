import type { Product, Variant } from "./types";

/** The name with its color/capacity added when it does not already say it (same rule as the API's lib/variants.ts). */
export const fullName = (p: Pick<Product, "name" | "color" | "storage">) => {
  const name = p.name.toLowerCase();
  const missing = [p.storage, p.color].filter((o): o is string => !!o && !name.includes(o.toLowerCase()));
  return missing.length ? `${p.name}, ${missing.join(", ")}` : p.name;
};

export type VariantChoice = { value: string; slug: string; active: boolean; exact: boolean; inStock: boolean };

/**
 * Choices for one option. Each links to the variant that changes only that option; if it doesn't exist
 * (`exact: false`), to the cheapest one with the chosen value. `variants` come cheapest first.
 */
export const variantChoices = (current: Variant, variants: Variant[], key: "color" | "storage"): VariantChoice[] => {
  const other = key === "color" ? "storage" : "color";
  const values = [...new Set(variants.map((v) => v[key]).filter((v): v is string => !!v))];
  if (key === "storage") values.sort((a, b) => sizeOf(a) - sizeOf(b));
  return values.map((value) => {
    const having = variants.filter((v) => v[key] === value);
    const same = having.find((v) => v[other] === current[other]);
    const target = same ?? having.find((v) => v.stock > 0) ?? having[0];
    return { value, slug: target.slug, active: current[key] === value, exact: !!same, inStock: target.stock > 0 };
  });
};

const sizeOf = (s: string) => (parseFloat(s) || 0) * (/tb/i.test(s) ? 1024 : 1);
