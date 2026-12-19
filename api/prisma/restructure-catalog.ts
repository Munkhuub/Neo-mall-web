// One-time change to an existing catalog (proposal of 2026-12, points 5 and 8). Safe to re-run; touches no price or stock.
//   - "Чихэвч" becomes a top-level category, next to "Ухаалаг цаг"
//   - "Дагалдах хэрэгсэл" holds "Утасны гэр" and "Бусад дагалдах хэрэгсэл"; products filed directly under it move to the latter
//   - the iPhone 17 Pro Max 256GB and 512GB products become two variants of one model
//
//   npm run db:restructure             show what would change
//   npm run db:restructure -- --apply  do it
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { slugify } from "../src/lib/slug";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const apply = process.argv.includes("--apply");
const bySlug = (name: string) => prisma.category.findUnique({ where: { slug: slugify(name) } });

/** Creates the category, or moves the existing one under `parentId`. */
async function place(name: string, parentId: string | null) {
  const current = await bySlug(name);
  if (current && current.parentId === parentId) return current;
  console.log(`${current ? "Move" : "Create"} category "${name}" → ${parentId ? "under its parent" : "top level"}`);
  if (!apply) return current;
  return prisma.category.upsert({ where: { slug: slugify(name) }, create: { name, slug: slugify(name), parentId }, update: { parentId } });
}

async function main() {
  await place("Чихэвч", null);
  await place("Ухаалаг цаг", null);
  const accessories = await place("Дагалдах хэрэгсэл", null);
  if (accessories) {
    await place("Утасны гэр", accessories.id);
    const other = await place("Бусад дагалдах хэрэгсэл", accessories.id);
    const loose = await prisma.product.findMany({ where: { categoryId: accessories.id }, select: { id: true, name: true } });
    for (const p of loose) console.log(`Move product "${p.name}" → "Бусад дагалдах хэрэгсэл"`);
    if (apply && other) await prisma.product.updateMany({ where: { id: { in: loose.map((p) => p.id) } }, data: { categoryId: other.id } });
  }

  for (const storage of ["256GB", "512GB"]) {
    const found = await prisma.product.findMany({ where: { name: `iPhone 17 Pro Max ${storage}`, variantGroup: null }, select: { id: true, name: true } });
    if (found.length > 1) console.log(`Skip "${found[0].name}": ${found.length} products share this name; group them in the admin`);
    if (found.length !== 1) continue;
    console.log(`Group product "${found[0].name}" → iPhone 17 Pro Max, ${storage}`);
    if (apply) await prisma.product.update({ where: { id: found[0].id }, data: { variantGroup: "iPhone 17 Pro Max", storage } });
  }
  console.log(apply ? "Done." : "Nothing was changed. Add -- --apply to do it.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
