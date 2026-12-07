import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { env } from "../config/env";

// One client per function instance. On Vercel, DATABASE_URL must be Neon's *pooled* URL.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });

if (!env.isProduction) globalForPrisma.prisma = prisma;

export * from "../generated/prisma/client";
