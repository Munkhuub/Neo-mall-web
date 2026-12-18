import type { Request, Response } from "express";
import { z } from "zod";
import { env } from "../config/env";
import { badRequest, linkOrUrl, notFound, paged, pageParams, parse } from "../lib/http";
import { uniqueSlug } from "../lib/slug";
import { Prisma, prisma } from "../lib/prisma";
import { isAdmin } from "../middlewares/auth";

const productInclude = {
  brand: { select: { id: true, name: true, slug: true, logo: true } },
  category: { select: { id: true, name: true, slug: true, parentId: true } },
} satisfies Prisma.ProductInclude;

const list = (v: unknown): string[] =>
  (Array.isArray(v) ? v : typeof v === "string" ? [v] : [])
    .flatMap((s) => String(s).split(","))
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 100);

const descendantIds = async (slug: string) => {
  const all = await prisma.category.findMany({ select: { id: true, slug: true, parentId: true } });
  const root = all.find((c) => c.slug === slug);
  if (!root) return [];
  const ids = [root.id];
  for (let i = 0; i < ids.length; i++) {
    for (const c of all) if (c.parentId === ids[i]) ids.push(c.id);
  }
  return ids;
};

type Spec = { label: string; value: string };

/** Spec filters arrive as repeated `spec=Label:Value`; OR within a label, AND across labels. */
const specFilters = (raw: unknown): Prisma.ProductWhereInput[] => {
  const byLabel = new Map<string, string[]>();
  for (const entry of list(raw)) {
    const i = entry.indexOf(":");
    if (i <= 0) continue;
    const label = entry.slice(0, i);
    byLabel.set(label, [...(byLabel.get(label) ?? []), entry.slice(i + 1)]);
  }
  return [...byLabel.entries()].map(([label, values]) => ({
    OR: values.map((value) => ({ specs: { array_contains: [{ label, value }] } })),
  }));
};

const computeFacets = async (where: Prisma.ProductWhereInput) => {
  const rows = await prisma.product.findMany({
    where,
    select: { brandId: true, specs: true, finalPrice: true },
    take: 5000,
  });
  const brandCounts = new Map<string, number>();
  const specs = new Map<string, Map<string, number>>();
  let min = Infinity;
  let max = 0;
  for (const row of rows) {
    brandCounts.set(row.brandId, (brandCounts.get(row.brandId) ?? 0) + 1);
    min = Math.min(min, row.finalPrice);
    max = Math.max(max, row.finalPrice);
    for (const s of (row.specs as Spec[] | null) ?? []) {
      if (!s?.label || !s?.value) continue;
      const values = specs.get(s.label) ?? new Map<string, number>();
      values.set(s.value, (values.get(s.value) ?? 0) + 1);
      specs.set(s.label, values);
    }
  }
  const brands = await prisma.brand.findMany({
    where: { id: { in: [...brandCounts.keys()] } },
    select: { id: true, name: true, slug: true },
    orderBy: { name: "asc" },
  });
  return {
    brands: brands.map((b) => ({ ...b, count: brandCounts.get(b.id) ?? 0 })),
    // Only labels that make useful filters: shared by several products, with a short list of values.
    specs: [...specs.entries()]
      .filter(([, values]) => values.size >= 2 && values.size <= 20)
      .map(([label, values]) => ({
        label,
        values: [...values.entries()]
          .map(([value, count]) => ({ value, count }))
          .sort((a, b) => a.value.localeCompare(b.value, undefined, { numeric: true })),
      })),
    price: { min: rows.length ? min : 0, max },
  };
};

export const listProducts = async (req: Request, res: Response) => {
  const q = req.query;
  const admin = isAdmin(req);
  const { page, limit, skip } = pageParams(q, 24, 100);

  const base: Prisma.ProductWhereInput[] = [];
  if (!(admin && q.includeInactive === "1")) base.push({ isActive: true });
  if (typeof q.search === "string" && q.search.trim()) {
    const term = q.search.trim();
    base.push({
      OR: [
        { name: { contains: term, mode: "insensitive" } },
        { model: { contains: term, mode: "insensitive" } },
        { brand: { name: { contains: term, mode: "insensitive" } } },
      ],
    });
  }
  if (typeof q.category === "string" && q.category) {
    base.push({ categoryId: { in: await descendantIds(q.category) } });
  }
  const ids = list(q.ids).filter((s) => z.uuid().safeParse(s).success);
  if (ids.length) base.push({ id: { in: ids } });

  const filters: Prisma.ProductWhereInput[] = [];
  const brands = list(q.brand);
  if (brands.length) filters.push({ brand: { slug: { in: brands } } });
  const minPrice = Number(q.minPrice);
  const maxPrice = Number(q.maxPrice);
  if (q.minPrice && !Number.isNaN(minPrice)) filters.push({ finalPrice: { gte: minPrice } });
  if (q.maxPrice && !Number.isNaN(maxPrice)) filters.push({ finalPrice: { lte: maxPrice } });
  if (q.onSale === "1") filters.push({ salePrice: { not: null } });
  if (q.inStock === "1") filters.push({ stock: { gt: 0 } });
  if (admin && q.lowStock === "1") filters.push({ stock: { lte: env.LOW_STOCK_THRESHOLD } });
  filters.push(...specFilters(q.spec));

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    q.sort === "price_asc"
      ? [{ finalPrice: "asc" }]
      : q.sort === "price_desc"
        ? [{ finalPrice: "desc" }]
        : q.sort === "stock_asc"
          ? [{ stock: "asc" }]
          : [{ createdAt: "desc" }];
  orderBy.push({ id: "asc" }); // stable pagination

  const where: Prisma.ProductWhereInput = { AND: [...base, ...filters] };
  const [items, total, facets] = await Promise.all([
    prisma.product.findMany({ where, include: productInclude, orderBy, skip, take: limit }),
    prisma.product.count({ where }),
    // Facets ignore the user's own filters so options don't disappear when one is picked.
    q.facets === "1" ? computeFacets({ AND: base }) : undefined,
  ]);
  res.json({ ...paged(items, total, page, limit), facets });
};

export const getProduct = async (req: Request, res: Response) => {
  const key = String(req.params.slug);
  const byId = z.uuid().safeParse(key).success;
  const product = await prisma.product.findUnique({
    where: byId ? { id: key } : { slug: key },
    include: {
      ...productInclude,
      category: { select: { id: true, name: true, slug: true, parent: { select: { name: true, slug: true } } } },
    },
  });
  if (!product || (!product.isActive && !isAdmin(req))) throw notFound("Бараа олдсонгүй");
  const similar = await prisma.product.findMany({
    where: { categoryId: product.categoryId, isActive: true, id: { not: product.id } },
    include: productInclude,
    orderBy: [{ stock: "desc" }, { createdAt: "desc" }],
    take: 8,
  });
  res.json({ ...product, similar });
};

const productBody = z.object({
  name: z.string().trim().min(1).max(200),
  model: z.string().trim().max(100).nullable().optional(),
  brandId: z.uuid(),
  categoryId: z.uuid(),
  price: z.number().int().positive(),
  salePrice: z.number().int().positive().nullable().optional(),
  stock: z.number().int().min(0),
  images: z.array(linkOrUrl).max(12).default([]),
  specs: z
    .array(z.object({ label: z.string().trim().min(1).max(100), value: z.string().trim().min(1).max(300) }))
    .max(60)
    .default([]),
  description: z.string().max(20_000).nullable().optional(),
  warrantyMonths: z.number().int().min(0).max(120).default(0),
  isActive: z.boolean().default(true),
});

const checkSalePrice = (price: number, salePrice?: number | null) => {
  if (salePrice != null && salePrice >= price) throw badRequest("Хямдралтай үнэ үндсэн үнээс бага байх ёстой");
};

export const createProduct = async (req: Request, res: Response) => {
  const body = parse(productBody, req.body);
  checkSalePrice(body.price, body.salePrice);
  const slug = await uniqueSlug(
    [body.name, body.model].filter(Boolean).join(" "),
    async (s) => !!(await prisma.product.findUnique({ where: { slug: s } })),
  );
  const product = await prisma.product.create({
    data: { ...body, slug, finalPrice: body.salePrice ?? body.price },
    include: productInclude,
  });
  res.status(201).json(product);
};

export const updateProduct = async (req: Request, res: Response) => {
  const productId = z.uuid().parse(req.params.productId);
  const body = parse(productBody.partial(), req.body);
  const current = await prisma.product.findUnique({ where: { id: productId } });
  if (!current) throw notFound("Бараа олдсонгүй");
  const price = body.price ?? current.price;
  const salePrice = body.salePrice !== undefined ? body.salePrice : current.salePrice;
  checkSalePrice(price, salePrice);
  const product = await prisma.product.update({
    where: { id: productId },
    data: { ...body, finalPrice: salePrice ?? price },
    include: productInclude,
  });
  res.json(product);
};

/** Hard delete. Order history keeps its name/price snapshot (OrderItem.productId becomes null). */
export const deleteProduct = async (req: Request, res: Response) => {
  await prisma.product.delete({ where: { id: z.uuid().parse(req.params.productId) } });
  res.status(204).end();
};
