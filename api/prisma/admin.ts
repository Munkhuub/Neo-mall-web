// Create or update the admin account only (no sample catalog), from ADMIN_EMAIL / ADMIN_PASSWORD in api/.env.
//
//   npm run db:admin
//
// Re-running sets the password to ADMIN_PASSWORD again and makes the account a verified ADMIN,
// so it also promotes an existing customer account with that email.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!email || !password) {
  console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD in api/.env first.");
  process.exit(1);
}
if (password.length < 8) {
  console.error("ADMIN_PASSWORD must be at least 8 characters.");
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

(async () => {
  const hash = await bcrypt.hash(password, 10);
  const user = await prisma.user.upsert({
    where: { email },
    create: { email, password: hash, name: "Admin", phoneNumber: "99999999", role: "ADMIN", isVerified: true },
    update: { password: hash, role: "ADMIN", isVerified: true },
  });
  console.log(`Admin account ready: ${user.email}`);
})()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
