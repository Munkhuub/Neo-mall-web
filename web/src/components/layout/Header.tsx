import { apiGet } from "@/lib/server-api";
import type { Brand, Category } from "@/lib/types";
import { HeaderBar } from "./HeaderBar";

export type CategoryNode = Category & { children: Category[] };

export const buildTree = (categories: Category[]): CategoryNode[] =>
  categories
    .filter((c) => !c.parentId)
    .map((c) => ({ ...c, children: categories.filter((x) => x.parentId === c.id) }));

export async function Header() {
  // Never let the nav break the page (or a build) if the API is briefly unreachable.
  const [categories, brands] = await Promise.all([
    apiGet<Category[]>("/category", 300).catch(() => null),
    apiGet<Brand[]>("/brand", 300).catch(() => null),
  ]);
  // A brand without products would open an empty page.
  return <HeaderBar categories={buildTree(categories ?? [])} brands={(brands ?? []).filter((b) => b._count?.products !== 0)} />;
}
