import type { Request, Response } from "express";
import { z } from "zod";
import { notFound, paged, pageParams, parse } from "../lib/http";
import { Prisma, prisma } from "../lib/prisma";
import { currentUser } from "../middlewares/auth";
import { phoneSchema, publicUser } from "./auth.controller";

export const getMe = async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({ where: { id: currentUser(req).id } });
  if (!user) throw notFound();
  res.json(publicUser(user));
};

export const updateMe = async (req: Request, res: Response) => {
  const body = parse(
    z.object({
      name: z.string().trim().max(100).optional(),
      phoneNumber: phoneSchema.optional(),
      address: z.string().trim().max(500).optional(),
    }),
    req.body,
  );
  const user = await prisma.user.update({ where: { id: currentUser(req).id }, data: body });
  res.json(publicUser(user));
};

export const listUsers = async (req: Request, res: Response) => {
  const { page, limit, skip } = pageParams(req.query);
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const where: Prisma.UserWhereInput = search
    ? {
        OR: [
          { email: { contains: search, mode: "insensitive" } },
          { name: { contains: search, mode: "insensitive" } },
          { phoneNumber: { contains: search } },
        ],
      }
    : {};
  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      omit: { password: true },
      include: { _count: { select: { orders: true } } },
    }),
    prisma.user.count({ where }),
  ]);
  res.json(paged(items, total, page, limit));
};
