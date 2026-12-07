// Category, brand and banner CRUD.
import type { Request, Response } from "express";
import { z } from "zod";
import { badRequest, conflict, parse } from "../lib/http";
import { uniqueSlug } from "../lib/slug";
import { prisma } from "../lib/prisma";
import { isAdmin } from "../middlewares/auth";

const id = (req: Request, name: string) => z.uuid("ID буруу").parse(req.params[name]);
const url = z.url().max(1000);

// ── Category ───────────────────────────────────────────────
const categoryBody = z.object({
  name: z.string().trim().min(1).max(100),
  parentId: z.uuid().nullable().optional(),
  image: url.nullable().optional(),
});

export const listCategories = async (_req: Request, res: Response) => {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { products: { where: { isActive: true } } } } },
  });
  res.json(categories);
};

export const createCategory = async (req: Request, res: Response) => {
  const body = parse(categoryBody, req.body);
  const slug = await uniqueSlug(body.name, async (s) => !!(await prisma.category.findUnique({ where: { slug: s } })));
  res.status(201).json(await prisma.category.create({ data: { ...body, slug } }));
};

export const updateCategory = async (req: Request, res: Response) => {
  const categoryId = id(req, "categoryId");
  const body = parse(categoryBody.partial(), req.body);
  if (body.parentId === categoryId) throw badRequest("Ангилал өөрөө өөрийнхөө эцэг байж болохгүй");
  if (body.parentId) {
    // Walk up from the new parent to reject cycles.
    for (let cur: string | null = body.parentId; cur; ) {
      if (cur === categoryId) throw badRequest("Ангиллын мод давталттай болно");
      cur = (await prisma.category.findUnique({ where: { id: cur }, select: { parentId: true } }))?.parentId ?? null;
    }
  }
  res.json(await prisma.category.update({ where: { id: categoryId }, data: body }));
};

export const deleteCategory = async (req: Request, res: Response) => {
  const categoryId = id(req, "categoryId");
  const [products, children] = await Promise.all([
    prisma.product.count({ where: { categoryId } }),
    prisma.category.count({ where: { parentId: categoryId } }),
  ]);
  if (products || children) throw conflict("Ангилалд бараа эсвэл дэд ангилал байгаа тул устгах боломжгүй");
  await prisma.category.delete({ where: { id: categoryId } });
  res.status(204).end();
};

// ── Brand ──────────────────────────────────────────────────
const brandBody = z.object({ name: z.string().trim().min(1).max(100), logo: url.nullable().optional() });

export const listBrands = async (_req: Request, res: Response) => {
  res.json(
    await prisma.brand.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { products: { where: { isActive: true } } } } },
    }),
  );
};

export const createBrand = async (req: Request, res: Response) => {
  const body = parse(brandBody, req.body);
  const slug = await uniqueSlug(body.name, async (s) => !!(await prisma.brand.findUnique({ where: { slug: s } })));
  res.status(201).json(await prisma.brand.create({ data: { ...body, slug } }));
};

export const updateBrand = async (req: Request, res: Response) => {
  res.json(await prisma.brand.update({ where: { id: id(req, "brandId") }, data: parse(brandBody.partial(), req.body) }));
};

export const deleteBrand = async (req: Request, res: Response) => {
  const brandId = id(req, "brandId");
  if (await prisma.product.count({ where: { brandId } })) {
    throw conflict("Брэндэд бараа бүртгэлтэй тул устгах боломжгүй");
  }
  await prisma.brand.delete({ where: { id: brandId } });
  res.status(204).end();
};

// ── Banner ─────────────────────────────────────────────────
const bannerBody = z.object({
  title: z.string().trim().max(200).nullable().optional(),
  image: url,
  link: z.string().trim().max(1000).nullable().optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const listBanners = async (req: Request, res: Response) => {
  const all = isAdmin(req) && req.query.all === "1";
  res.json(
    await prisma.banner.findMany({
      where: all ? {} : { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    }),
  );
};

export const createBanner = async (req: Request, res: Response) => {
  res.status(201).json(await prisma.banner.create({ data: parse(bannerBody, req.body) }));
};

export const updateBanner = async (req: Request, res: Response) => {
  res.json(
    await prisma.banner.update({ where: { id: id(req, "bannerId") }, data: parse(bannerBody.partial(), req.body) }),
  );
};

export const deleteBanner = async (req: Request, res: Response) => {
  await prisma.banner.delete({ where: { id: id(req, "bannerId") } });
  res.status(204).end();
};
