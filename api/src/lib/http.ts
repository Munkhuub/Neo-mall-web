import { z } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const badRequest = (message: string, details?: unknown) => new HttpError(400, message, details);
export const unauthorized = (message = "Нэвтрэх шаардлагатай") => new HttpError(401, message);
export const forbidden = (message = "Хандах эрхгүй") => new HttpError(403, message);
export const notFound = (message = "Олдсонгүй") => new HttpError(404, message);
export const conflict = (message: string, details?: unknown) => new HttpError(409, message, details);

/** Parse untrusted input with a zod schema; throws 400 with field errors on failure. */
export const parse = <T extends z.ZodType>(schema: T, data: unknown): z.infer<T> => {
  const result = schema.safeParse(data);
  if (!result.success) {
    // Our own messages are Mongolian; zod's built-in ones are English. Surface the first
    // Mongolian one (e.g. "Хаяг буруу байна …") so the user learns what to fix.
    const specific = result.error.issues.map((i) => i.message).find((m) => /[Ѐ-ӿ]/.test(m));
    throw badRequest(specific ?? "Оролтын өгөгдөл буруу байна", z.flattenError(result.error).fieldErrors);
  }
  return result.data;
};

export const pageParams = (query: { page?: unknown; limit?: unknown }, defaultLimit = 20, maxLimit = 100) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number(query.limit) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
};

export const paged = <T>(items: T[], total: number, page: number, limit: number) => ({
  items,
  total,
  page,
  limit,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

/**
 * An http(s) URL (e.g. Cloudinary) or a site-relative path such as "/products?brand=apple" or the
 * storefront's "/placeholder?…" images. Rejects javascript:, data: and protocol-relative "//host" values.
 */
export const linkOrUrl = z
  .union([z.url({ protocol: /^https?$/ }), z.string().regex(/^\/(?!\/)\S*$/)], { error: "Хаяг буруу байна (https://… эсвэл /…)" })
  .refine((v) => v.length <= 1000, "Хаяг хэт урт байна");
