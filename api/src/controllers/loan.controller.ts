// Lenders' terms (admin CRUD, public list) and customers' loan requests.
import type { Request, Response } from "express";
import { z } from "zod";
import { badRequest, HttpError, linkOrUrl, notFound, paged, pageParams, parse } from "../lib/http";
import { canEncrypt, decrypt, encrypt } from "../lib/crypto";
import { logInfo } from "../lib/logger";
import { LoanRequestStatus, Prisma, prisma } from "../lib/prisma";
import { currentUser, isAdmin } from "../middlewares/auth";
import { phoneSchema } from "./auth.controller";

// ── Offers ─────────────────────────────────────────────────
const offerBody = z.object({
  lender: z.string().trim().min(1, "Байгууллагын нэр оруулна уу").max(100),
  logo: linkOrUrl.nullable().optional(),
  months: z.number().int().min(1, "Хугацаа 1 сараас багагүй").max(120, "Хугацаа 120 сараас ихгүй"),
  monthlyRateBp: z.number().int().min(0, "Хүү 0-ээс багагүй").max(2000, "Сарын хүү 20%-иас ихгүй"),
  downPaymentPercent: z.number().int().min(0).max(90, "Урьдчилгаа 90%-иас ихгүй").optional(),
  minAmount: z.number().int().min(0).optional(),
  maxAmount: z.number().int().positive().nullable().optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

const checkRange = (min: number, max: number | null | undefined) => {
  if (max != null && max < min) throw badRequest("Дээд дүн доод дүнгээс бага байна");
};

export const listOffers = async (req: Request, res: Response) => {
  const all = isAdmin(req) && req.query.all === "1";
  const offers = await prisma.loanOffer.findMany({
    where: all ? {} : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { lender: "asc" }, { months: "asc" }],
  });
  res.json({ offers, acceptsRequests: canEncrypt() });
};

export const createOffer = async (req: Request, res: Response) => {
  const body = parse(offerBody, req.body);
  checkRange(body.minAmount ?? 0, body.maxAmount);
  res.status(201).json(await prisma.loanOffer.create({ data: body }));
};

export const updateOffer = async (req: Request, res: Response) => {
  const id = z.uuid().parse(req.params.offerId);
  const body = parse(offerBody.partial(), req.body);
  const current = await prisma.loanOffer.findUnique({ where: { id } });
  if (!current) throw notFound();
  checkRange(body.minAmount ?? current.minAmount, body.maxAmount === undefined ? current.maxAmount : body.maxAmount);
  res.json(await prisma.loanOffer.update({ where: { id }, data: body }));
};

export const deleteOffer = async (req: Request, res: Response) => {
  await prisma.loanOffer.delete({ where: { id: z.uuid().parse(req.params.offerId) } });
  res.status(204).end();
};

// ── Requests ───────────────────────────────────────────────
export const createRequest = async (req: Request, res: Response) => {
  if (!canEncrypt()) throw new HttpError(503, "Онлайн зээлийн хүсэлт түр хаалттай байна. Дэлгүүртэй утсаар холбогдоно уу.");
  const body = parse(
    z.object({
      name: z.string().trim().min(1, "Нэрээ оруулна уу").max(100),
      phoneNumber: phoneSchema,
      registerNumber: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[А-ЯЁӨҮ]{2}\d{8}$/, "Регистрийн дугаар 2 кирилл үсэг, 8 цифр байна"),
      productText: z.string().trim().min(1, "Хүсэж буй бүтээгдэхүүнээ бичнэ үү").max(500),
      productId: z.uuid().optional(),
      offerId: z.uuid().optional(),
      consent: z.literal(true, { error: "Хувийн мэдээлэл ашиглахыг зөвшөөрнө үү" }),
    }),
    req.body,
  );
  // A product or offer deleted while the form was open must not block the request.
  const [product, offer] = await Promise.all([
    body.productId ? prisma.product.findUnique({ where: { id: body.productId }, select: { id: true } }) : null,
    body.offerId ? prisma.loanOffer.findUnique({ where: { id: body.offerId }, select: { id: true } }) : null,
  ]);
  const request = await prisma.loanRequest.create({
    data: {
      name: body.name,
      phoneNumber: body.phoneNumber,
      registerEncrypted: encrypt(body.registerNumber),
      productText: body.productText,
      productId: product?.id,
      offerId: offer?.id,
      consentAt: new Date(),
    },
    select: { id: true, createdAt: true },
  });
  res.status(201).json(request);
};

const requestSelect = {
  id: true,
  name: true,
  phoneNumber: true,
  productText: true,
  status: true,
  adminNote: true,
  consentAt: true,
  createdAt: true,
  product: { select: { id: true, name: true, slug: true, finalPrice: true } },
  offer: { select: { id: true, lender: true, months: true } },
} satisfies Prisma.LoanRequestSelect;

const statusSchema = z.enum(Object.values(LoanRequestStatus) as [LoanRequestStatus, ...LoanRequestStatus[]]);

export const listRequests = async (req: Request, res: Response) => {
  const { page, limit, skip } = pageParams(req.query);
  const where: Prisma.LoanRequestWhereInput = {};
  const status = statusSchema.safeParse(req.query.status);
  if (status.success) where.status = status.data;
  if (typeof req.query.search === "string" && req.query.search.trim()) {
    const term = req.query.search.trim();
    where.OR = [{ name: { contains: term, mode: "insensitive" } }, { phoneNumber: { contains: term } }];
  }
  const [items, total] = await Promise.all([
    prisma.loanRequest.findMany({ where, skip, take: limit, orderBy: { createdAt: "desc" }, select: requestSelect }),
    prisma.loanRequest.count({ where }),
  ]);
  res.json(paged(items, total, page, limit));
};

/** The register number is sent only when an admin asks for that one request, and each look is logged. */
export const revealRegister = async (req: Request, res: Response) => {
  const id = z.uuid().parse(req.params.requestId);
  const request = await prisma.loanRequest.findUnique({ where: { id }, select: { registerEncrypted: true } });
  if (!request) throw notFound("Хүсэлт олдсонгүй");
  const registerNumber = decrypt(request.registerEncrypted);
  if (!registerNumber) throw new HttpError(503, "Регистрийн дугаарыг тайлж чадсангүй: LOAN_DATA_KEY тохиргоог шалгана уу");
  logInfo("loan", "Register number viewed", { requestId: id, adminId: currentUser(req).id });
  res.json({ registerNumber });
};

export const updateRequest = async (req: Request, res: Response) => {
  const id = z.uuid().parse(req.params.requestId);
  const body = parse(
    z.object({ status: statusSchema.optional(), adminNote: z.string().trim().max(1000).nullable().optional() }),
    req.body,
  );
  res.json(await prisma.loanRequest.update({ where: { id }, data: body, select: requestSelect }));
};

/** Personal data should not be kept longer than needed: admins can delete a finished request. */
export const deleteRequest = async (req: Request, res: Response) => {
  await prisma.loanRequest.delete({ where: { id: z.uuid().parse(req.params.requestId) } });
  res.status(204).end();
};
