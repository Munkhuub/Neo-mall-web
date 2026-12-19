import type { Request, Response } from "express";
import { z } from "zod";
import { env } from "../config/env";
import { badRequest, conflict, linkOrUrl, notFound, paged, pageParams, parse } from "../lib/http";
import { uniqueSlug } from "../lib/slug";
import { collapseVariants, fullName } from "../lib/variants";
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
    select: { id: true, variantGroup: true, brandId: true, specs: true, finalPrice: true },
    take: 5000,
  });
  // Counts are of cards, so the variants of one model count once (like the listing itself).
  const brandCounts = new Map<string, Set<string>>();
  const specs = new Map<string, Map<string, Set<string>>>();
  const count = (map: Map<string, Set<string>>, key: string, card: string) => map.set(key, (map.get(key) ?? new Set<string>()).add(card));
  let min = Infinity;
  let max = 0;
  for (const row of rows) {
    const card = row.variantGroup ?? row.id;
    count(brandCounts, row.brandId, card);
    min = Math.min(min, row.finalPrice);
    max = Math.max(max, row.finalPrice);
    for (const s of (row.specs as Spec[] | null) ?? []) {
      if (!s?.label || !s?.value) continue;
      const values = specs.get(s.label) ?? new Map<string, Set<string>>();
      count(values, s.value, card);
      specs.set(s.label, values);
    }
  }
  const brands = await prisma.brand.findMany({
    where: { id: { in: [...brandCounts.keys()] } },
    select: { id: true, name: true, slug: true },
    orderBy: { name: "asc" },
  });
  return {
    brands: brands.map((b) => ({ ...b, count: brandCounts.get(b.id)?.size ?? 0 })),
    // Only labels that make useful filters: shared by several products, with a short list of values.
    specs: [...specs.entries()]
      .filter(([, values]) => values.size >= 2 && values.size <= 20)
      .map(([label, values]) => ({
        label,
        values: [...values.entries()]
          .map(([value, cards]) => ({ value, count: cards.size }))
          .sort((a, b) => a.value.localeCompare(b.value, undefined, { numeric: true })),
      })),
    price: { min: rows.length ? min : 0, max },
  };
};

type OrderBy = Prisma.ProductOrderByWithRelationInput[];

const listAll = async (where: Prisma.ProductWhereInput, orderBy: OrderBy, skip: number, take: number) => {
  const [items, total] = await Promise.all([
    prisma.product.findMany({ where, include: productInclude, orderBy, skip, take }),
    prisma.product.count({ where }),
  ]);
  return { items, total };
};

/** Like listAll, but a variant group is one item (its cheapest in-stock match) with `variantCount`. */
const listCards = async (where: Prisma.ProductWhereInput, orderBy: OrderBy, skip: number, take: number) => {
  const rows = await prisma.product.findMany({
    where,
    select: { id: true, variantGroup: true, finalPrice: true, stock: true },
    orderBy,
    take: 5000,
  });
  const cards = collapseVariants(rows);
  const page = cards.slice(skip, skip + take);
  const groups = page.map((c) => c.variantGroup).filter((g) => g !== null);
  const [products, counts] = await Promise.all([
    prisma.product.findMany({ where: { id: { in: page.map((c) => c.id) } }, include: productInclude }),
    groups.length
      ? prisma.product.groupBy({ by: ["variantGroup"], where: { variantGroup: { in: groups }, isActive: true }, _count: true })
      : [],
  ]);
  const byId = new Map(products.map((p) => [p.id, p]));
  const countOf = new Map(counts.map((c) => [c.variantGroup, c._count]));
  return {
    items: page.flatMap((c) => {
      const p = byId.get(c.id);
      return p ? [{ ...p, variantCount: (p.variantGroup && countOf.get(p.variantGroup)) || 1 }] : [];
    }),
    total: cards.length,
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
        { variantGroup: { contains: term, mode: "insensitive" } },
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
  // Shoppers see one card per model; admins, id lookups (cart, compare) and the sitemap need every product.
  const everyVariant = ids.length > 0 || q.variants === "all" || (admin && (q.includeInactive === "1" || q.lowStock === "1"));
  const [{ items, total }, facets] = await Promise.all([
    everyVariant ? listAll(where, orderBy, skip, limit) : listCards(where, orderBy, skip, limit),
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
  const admin = isAdmin(req);
  const [similar, variants, bundle] = await Promise.all([
    listCards(
      {
        categoryId: product.categoryId,
        isActive: true,
        id: { not: product.id },
        // `not` alone would also drop products without a group (SQL: NULL <> x is not true).
        ...(product.variantGroup ? { OR: [{ variantGroup: null }, { variantGroup: { not: product.variantGroup } }] } : {}),
      },
      [{ stock: "desc" }, { createdAt: "desc" }],
      0,
      8,
    ),
    product.variantGroup
      ? prisma.product.findMany({
          where: { variantGroup: product.variantGroup, isActive: true },
          select: { id: true, slug: true, color: true, storage: true, finalPrice: true, stock: true },
          orderBy: [{ finalPrice: "asc" }, { createdAt: "asc" }],
        })
      : [],
    prisma.bundleItem.findMany({
      where: { productId: product.id, ...(admin ? {} : { accessory: { isActive: true } }) },
      select: { discountPercent: true, accessory: { include: productInclude } },
      orderBy: { sortOrder: "asc" },
    }),
  ]);
  res.json({
    ...product,
    similar: similar.items,
    variants,
    bundle: bundle.map((b) => ({ discountPercent: b.discountPercent, product: b.accessory })),
  });
};

/** Empty text from a form means "not set". */
const optionText = (max: number) =>
  z.string().trim().max(max).nullable().optional().transform((v) => (v === "" ? null : v));

// No .default() here: zod applies defaults inside .partial() too, so a PATCH of only the stock would
// reset images, specs, warranty and isActive. New products get their defaults in createProduct.
const productBody = z.object({
  name: z.string().trim().min(1).max(200),
  model: z.string().trim().max(100).nullable().optional(),
  brandId: z.uuid(),
  categoryId: z.uuid(),
  price: z.number().int().positive(),
  salePrice: z.number().int().positive().nullable().optional(),
  stock: z.number().int().min(0),
  images: z.array(linkOrUrl).max(12).optional(),
  specs: z
    .array(z.object({ label: z.string().trim().min(1).max(100), value: z.string().trim().min(1).max(300) }))
    .max(60)
    .optional(),
  description: z.string().max(20_000).nullable().optional(),
  warrantyMonths: z.number().int().min(0).max(120).optional(),
  isActive: z.boolean().optional(),
  variantGroup: optionText(200),
  color: optionText(50),
  storage: optionText(50),
  /** "Buy together" accessories. Saved for the whole variant group; leave out to keep the current ones. */
  bundle: z
    .array(z.object({ productId: z.uuid(), discountPercent: z.number().int().min(0).max(90, "Хямдрал 90%-иас ихгүй") }))
    .max(12, "Хамт авах бараа 12-оос ихгүй")
    .optional(),
});

type Options = { variantGroup?: string | null; color?: string | null; storage?: string | null };

/** In a group, every variant must be told apart by its color and/or capacity. */
const checkVariant = async ({ variantGroup, color, storage }: Options, selfId?: string) => {
  if (!variantGroup) return;
  if (!color && !storage) throw badRequest("Хувилбарын бүлэгтэй бараанд өнгө эсвэл багтаамж оруулна уу");
  const twin = await prisma.product.findFirst({
    where: { variantGroup, color: color ?? null, storage: storage ?? null, ...(selfId ? { id: { not: selfId } } : {}) },
    select: { name: true },
  });
  if (twin) throw conflict(`Энэ өнгө, багтаамжтай хувилбар бүртгэлтэй байна: "${twin.name}"`);
};

type BundleInput = { productId: string; discountPercent: number }[];

const saveBundle = async (tx: Prisma.TransactionClient, product: { id: string; variantGroup: string | null }, bundle: BundleInput) => {
  const mains = product.variantGroup
    ? (await tx.product.findMany({ where: { variantGroup: product.variantGroup }, select: { id: true } })).map((p) => p.id)
    : [product.id];
  if (bundle.some((b) => mains.includes(b.productId))) throw badRequest("Барааг өөртэй нь хамт багцлах боломжгүй");
  if (new Set(bundle.map((b) => b.productId)).size !== bundle.length) throw badRequest("Хамт авах бараа давхардсан байна");
  await tx.bundleItem.deleteMany({ where: { productId: { in: mains } } });
  await tx.bundleItem.createMany({
    data: mains.flatMap((productId) =>
      bundle.map((b, sortOrder) => ({ productId, accessoryId: b.productId, discountPercent: b.discountPercent, sortOrder })),
    ),
  });
};

const checkSalePrice = (price: number, salePrice?: number | null) => {
  if (salePrice != null && salePrice >= price) throw badRequest("Хямдралтай үнэ үндсэн үнээс бага байх ёстой");
};

export const createProduct = async (req: Request, res: Response) => {
  const { bundle, ...body } = parse(productBody, req.body);
  checkSalePrice(body.price, body.salePrice);
  await checkVariant(body);
  const slug = await uniqueSlug(
    [fullName(body), body.model].filter(Boolean).join(" "),
    async (s) => !!(await prisma.product.findUnique({ where: { slug: s } })),
  );
  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: { ...body, images: body.images ?? [], slug, finalPrice: body.salePrice ?? body.price },
      include: productInclude,
    });
    if (bundle) await saveBundle(tx, created, bundle);
    return created;
  });
  res.status(201).json(product);
};

export const updateProduct = async (req: Request, res: Response) => {
  const productId = z.uuid().parse(req.params.productId);
  const { bundle, ...body } = parse(productBody.partial(), req.body);
  const current = await prisma.product.findUnique({ where: { id: productId } });
  if (!current) throw notFound("Бараа олдсонгүй");
  const price = body.price ?? current.price;
  const salePrice = body.salePrice !== undefined ? body.salePrice : current.salePrice;
  checkSalePrice(price, salePrice);
  if (body.variantGroup !== undefined || body.color !== undefined || body.storage !== undefined) {
    await checkVariant(
      {
        variantGroup: body.variantGroup === undefined ? current.variantGroup : body.variantGroup,
        color: body.color === undefined ? current.color : body.color,
        storage: body.storage === undefined ? current.storage : body.storage,
      },
      productId,
    );
  }
  const product = await prisma.$transaction(async (tx) => {
    const updated = await tx.product.update({
      where: { id: productId },
      data: { ...body, finalPrice: salePrice ?? price },
      include: productInclude,
    });
    if (bundle) await saveBundle(tx, updated, bundle);
    return updated;
  });
  res.json(product);
};

/** Hard delete. Order history keeps its name/price snapshot (OrderItem.productId becomes null). */
export const deleteProduct = async (req: Request, res: Response) => {
  await prisma.product.delete({ where: { id: z.uuid().parse(req.params.productId) } });
  res.status(204).end();
};
