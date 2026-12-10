import { apiGet } from "@/lib/server-api";
import type { Category } from "@/lib/types";
import { HeaderBar } from "./HeaderBar";

export type CategoryNode = Category & { children: Category[] };

export const buildTree = (categories: Category[]): CategoryNode[] =>
  categories
    .filter((c) => !c.parentId)
    .map((c) => ({ ...c, children: categories.filter((x) => x.parentId === c.id) }));

export async function Header() {
  // Never let the nav break the page (or a build) if the API is briefly unreachable.
  const categories = (await apiGet<Category[]>("/category", 300).catch(() => null)) ?? [];
  return <HeaderBar categories={buildTree(categories)} />;
}
