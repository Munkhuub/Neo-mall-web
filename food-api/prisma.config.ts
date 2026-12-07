import "dotenv/config";
import { defineConfig } from "prisma/config";

// Migrations use the direct (non-pooled) Neon connection; the app uses the pooled one.
// `neon env pull` writes them as DATABASE_URL_UNPOOLED and DATABASE_URL.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
