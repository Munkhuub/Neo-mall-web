// Development seed: categories, brands, an admin account, sample products and banners.
// Run with `npm run db:seed`. Safe to re-run (upserts by slug / email).
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { slugify } from "../src/lib/slug";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const img = (text: string) => `https://placehold.co/800x800/png?text=${encodeURIComponent(text)}`;

const categoryTree: [string, string[]][] = [
  ["Компьютер", ["Зөөврийн компьютер", "Суурин компьютер"]],
  ["Гар утас", []],
  ["Таблет", []],
  ["Дэлгэц", []],
  ["Дагалдах хэрэгсэл", ["Гар, хулгана", "Чихэвч"]],
  ["Гэр ахуйн цахилгаан бараа", []],
];
const brandNames = ["Apple", "Samsung", "Lenovo", "ASUS", "Dell", "HP", "Xiaomi", "LG", "Logitech", "Sony"];

type SeedProduct = {
  name: string;
  model: string;
  brand: string;
  category: string;
  price: number;
  salePrice?: number;
  stock: number;
  warrantyMonths: number;
  specs: [string, string][];
};

const products: SeedProduct[] = [
  { name: "MacBook Air 13 M3", model: "MRXN3", brand: "Apple", category: "Зөөврийн компьютер", price: 4_299_000, salePrice: 3_999_000, stock: 8, warrantyMonths: 12,
    specs: [["Процессор", "Apple M3"], ["RAM", "8GB"], ["Хадгалах багтаамж", "256GB SSD"], ["Дэлгэцийн хэмжээ", "13.6\""]] },
  { name: "MacBook Pro 14 M3 Pro", model: "MRX33", brand: "Apple", category: "Зөөврийн компьютер", price: 7_499_000, stock: 3, warrantyMonths: 12,
    specs: [["Процессор", "Apple M3 Pro"], ["RAM", "18GB"], ["Хадгалах багтаамж", "512GB SSD"], ["Дэлгэцийн хэмжээ", "14.2\""]] },
  { name: "Lenovo IdeaPad Slim 5", model: "16IRL8", brand: "Lenovo", category: "Зөөврийн компьютер", price: 2_699_000, salePrice: 2_399_000, stock: 12, warrantyMonths: 12,
    specs: [["Процессор", "Intel Core i5-13420H"], ["RAM", "16GB"], ["Хадгалах багтаамж", "512GB SSD"], ["Дэлгэцийн хэмжээ", "16\""]] },
  { name: "ASUS ROG Strix G16", model: "G614JV", brand: "ASUS", category: "Зөөврийн компьютер", price: 5_299_000, stock: 4, warrantyMonths: 24,
    specs: [["Процессор", "Intel Core i7-13650HX"], ["RAM", "16GB"], ["Хадгалах багтаамж", "1TB SSD"], ["Дэлгэцийн хэмжээ", "16\""], ["График карт", "RTX 4060"]] },
  { name: "Dell XPS 13", model: "9340", brand: "Dell", category: "Зөөврийн компьютер", price: 5_899_000, stock: 2, warrantyMonths: 12,
    specs: [["Процессор", "Intel Core Ultra 7 155H"], ["RAM", "16GB"], ["Хадгалах багтаамж", "512GB SSD"], ["Дэлгэцийн хэмжээ", "13.4\""]] },
  { name: "HP Victus 15", model: "fb2063", brand: "HP", category: "Зөөврийн компьютер", price: 3_199_000, stock: 0, warrantyMonths: 12,
    specs: [["Процессор", "AMD Ryzen 5 7535HS"], ["RAM", "8GB"], ["Хадгалах багтаамж", "512GB SSD"], ["Дэлгэцийн хэмжээ", "15.6\""]] },
  { name: "iPhone 15", model: "A3090", brand: "Apple", category: "Гар утас", price: 3_499_000, salePrice: 3_199_000, stock: 15, warrantyMonths: 12,
    specs: [["Процессор", "A16 Bionic"], ["RAM", "6GB"], ["Хадгалах багтаамж", "128GB"], ["Дэлгэцийн хэмжээ", "6.1\""]] },
  { name: "Samsung Galaxy S24", model: "SM-S921", brand: "Samsung", category: "Гар утас", price: 3_299_000, stock: 10, warrantyMonths: 12,
    specs: [["Процессор", "Exynos 2400"], ["RAM", "8GB"], ["Хадгалах багтаамж", "256GB"], ["Дэлгэцийн хэмжээ", "6.2\""]] },
  { name: "Xiaomi Redmi Note 13", model: "23129RAA4G", brand: "Xiaomi", category: "Гар утас", price: 899_000, salePrice: 799_000, stock: 25, warrantyMonths: 12,
    specs: [["Процессор", "Snapdragon 685"], ["RAM", "8GB"], ["Хадгалах багтаамж", "256GB"], ["Дэлгэцийн хэмжээ", "6.67\""]] },
  { name: "iPad Air 11 M2", model: "MUWD3", brand: "Apple", category: "Таблет", price: 2_899_000, stock: 6, warrantyMonths: 12,
    specs: [["Процессор", "Apple M2"], ["RAM", "8GB"], ["Хадгалах багтаамж", "128GB"], ["Дэлгэцийн хэмжээ", "11\""]] },
  { name: "Samsung Galaxy Tab S9 FE", model: "SM-X510", brand: "Samsung", category: "Таблет", price: 1_599_000, salePrice: 1_399_000, stock: 9, warrantyMonths: 12,
    specs: [["Процессор", "Exynos 1380"], ["RAM", "6GB"], ["Хадгалах багтаамж", "128GB"], ["Дэлгэцийн хэмжээ", "10.9\""]] },
  { name: "LG UltraGear 27\" 165Hz", model: "27GR75Q", brand: "LG", category: "Дэлгэц", price: 1_299_000, stock: 7, warrantyMonths: 24,
    specs: [["Дэлгэцийн хэмжээ", "27\""], ["Нягтрал", "2560×1440"], ["Давтамж", "165Hz"]] },
  { name: "Samsung ViewFinity S8 32\"", model: "LS32B800", brand: "Samsung", category: "Дэлгэц", price: 1_899_000, stock: 3, warrantyMonths: 24,
    specs: [["Дэлгэцийн хэмжээ", "32\""], ["Нягтрал", "3840×2160"], ["Давтамж", "60Hz"]] },
  { name: "Logitech MX Master 3S", model: "910-006559", brand: "Logitech", category: "Гар, хулгана", price: 349_000, salePrice: 299_000, stock: 30, warrantyMonths: 12,
    specs: [["Холболт", "Bluetooth, USB receiver"], ["Батерей", "70 хоног"]] },
  { name: "Logitech MX Keys S", model: "920-011587", brand: "Logitech", category: "Гар, хулгана", price: 399_000, stock: 18, warrantyMonths: 12,
    specs: [["Холболт", "Bluetooth, USB receiver"], ["Гэрэлтүүлэг", "Тийм"]] },
  { name: "Sony WH-1000XM5", model: "WH1000XM5", brand: "Sony", category: "Чихэвч", price: 1_199_000, salePrice: 999_000, stock: 5, warrantyMonths: 12,
    specs: [["Холболт", "Bluetooth 5.2"], ["Дуу тусгаарлалт", "Тийм"], ["Батерей", "30 цаг"]] },
  { name: "Samsung Bespoke AI хөргөгч", model: "RB38C7B6AS9", brand: "Samsung", category: "Гэр ахуйн цахилгаан бараа", price: 3_899_000, stock: 2, warrantyMonths: 24,
    specs: [["Багтаамж", "390L"], ["Эрчим хүчний анги", "A"]] },
  { name: "LG угаалгын машин 9кг", model: "F2V5GS0W", brand: "LG", category: "Гэр ахуйн цахилгаан бараа", price: 1_999_000, salePrice: 1_799_000, stock: 4, warrantyMonths: 24,
    specs: [["Багтаамж", "9кг"], ["Эрчим хүчний анги", "A"]] },
];

async function main() {
  const categoryIds = new Map<string, string>();
  for (const [parentName, children] of categoryTree) {
    const parent = await prisma.category.upsert({
      where: { slug: slugify(parentName) },
      create: { name: parentName, slug: slugify(parentName), image: img(parentName) },
      update: {},
    });
    categoryIds.set(parentName, parent.id);
    for (const child of children) {
      const c = await prisma.category.upsert({
        where: { slug: slugify(child) },
        create: { name: child, slug: slugify(child), parentId: parent.id, image: img(child) },
        update: {},
      });
      categoryIds.set(child, c.id);
    }
  }

  const brandIds = new Map<string, string>();
  for (const name of brandNames) {
    const b = await prisma.brand.upsert({
      where: { slug: slugify(name) },
      create: { name, slug: slugify(name), logo: `https://placehold.co/240x120/png?text=${name}` },
      update: {},
    });
    brandIds.set(name, b.id);
  }

  for (const p of products) {
    const slug = slugify(`${p.name} ${p.model}`);
    const data = {
      name: p.name,
      model: p.model,
      brandId: brandIds.get(p.brand)!,
      categoryId: categoryIds.get(p.category)!,
      price: p.price,
      salePrice: p.salePrice ?? null,
      finalPrice: p.salePrice ?? p.price,
      stock: p.stock,
      warrantyMonths: p.warrantyMonths,
      images: [img(p.name), img(`${p.brand} ${p.model}`)],
      specs: p.specs.map(([label, value]) => ({ label, value })),
      description: `${p.brand} ${p.name} — албан ёсны баталгаат хугацаатай.`,
    };
    await prisma.product.upsert({ where: { slug }, create: { ...data, slug }, update: {} });
  }

  if ((await prisma.banner.count()) === 0) {
    await prisma.banner.createMany({
      data: [
        { title: "Шинэ MacBook Air M3", image: "https://placehold.co/1600x500/png?text=MacBook+Air+M3", link: "/products?brand=apple", sortOrder: 0 },
        { title: "Зөөврийн компьютер хямдарлаа", image: "https://placehold.co/1600x500/png?text=Laptop+Sale", link: "/products?category=zuuvriin-kompyuter&onSale=1", sortOrder: 1 },
        { title: "Хуваан төлөх боломжтой", image: "https://placehold.co/1600x500/png?text=StorePay+%7C+Pocket+Zero", link: "/products", sortOrder: 2 },
      ],
    });
  }

  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    await prisma.user.upsert({
      where: { email: adminEmail.toLowerCase() },
      create: {
        email: adminEmail.toLowerCase(),
        password: await bcrypt.hash(adminPassword, 10),
        name: "Admin",
        phoneNumber: "99999999",
        role: "ADMIN",
        isVerified: true,
      },
      update: { role: "ADMIN", isVerified: true },
    });
    console.log(`Admin user ready: ${adminEmail}`);
  } else {
    console.log("ADMIN_EMAIL / ADMIN_PASSWORD not set; no admin user created.");
  }
  console.log(`Seeded ${categoryIds.size} categories, ${brandIds.size} brands, ${products.length} products.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
