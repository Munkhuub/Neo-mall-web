// Mock catalog for testing, modelled on Neo Mall's own promo lineup (Apple, DJI, Fossibot, cases).
// Prices are MOCK values, back-solved so the promo bundles add up (bundle price + discount).
// Replace them with real prices before launch.
//
//   npm run db:mock              create or refresh the mock catalog (safe to re-run)
//   npm run db:mock -- --remove  delete the mock products, banners and any now-empty mock brands/categories
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { slugify } from "../src/lib/slug";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

// Served by the storefront (web/src/app/placeholder/route.ts), so test pages never depend on an outside service.
const img = (text: string) => `/placeholder?text=${encodeURIComponent(text)}`;

// Product photos cut from Neo Mall's promo banners, uploaded to the project's Cloudinary as neomall/products/<id>.
// Keyed by product name. Products without an entry (or without CLOUDINARY_CLOUD_NAME set) keep placeholders.
const photoIds: Record<string, string> = {
  "iPhone 17 Pro Max 256GB": "iphone-17-pro-max",
  "iPhone 17 Pro Max 512GB": "iphone-17-pro-max",
  "AirPods Pro 3": "airpods-pro-3",
  "Apple Watch Series 11 42mm": "apple-watch-s11",
  "Samsung Galaxy A07": "galaxy-a07",
  "DJI Air 3S Fly More Combo (DJI RC 2)": "dji-air-3s",
  "DJI Neo 2 Fly More Combo": "dji-neo-2",
  "DJI Avata 2 Fly More Combo (3 батерей)": "dji-avata-2",
  "DJI Osmo Action 6 Adventure Combo": "osmo-action-6",
  "DJI Osmo Mobile 8": "osmo-mobile-8",
  "Fossibot F1800 зөөврийн цахилгаан станц": "fossibot-f1800",
  "Fossibot F2400 зөөврийн цахилгаан станц": "fossibot-f2400",
  "Fossibot SP200 нарны хавтан": "fossibot-sp200",
  "Fossibot SP420 нарны хавтан": "fossibot-sp420",
  "Pitaka MagEZ Case 6 iPhone 17 Pro Max": "pitaka-magez-6",
};
const cloud = process.env.CLOUDINARY_CLOUD_NAME;
const brandLogo = (name: string) =>
  cloud && brandsWithLogo.has(slugify(name)) ? `https://res.cloudinary.com/${cloud}/image/upload/neomall/brands/${slugify(name)}.png` : null;
const productImages = (p: MockProduct) => {
  const id = photoIds[p.name];
  return id && cloud
    ? [`https://res.cloudinary.com/${cloud}/image/upload/neomall/products/${id}.png`]
    : [img(p.name), img(`${p.brand} ${p.model}`)];
};

/** [parent, children]. Products may point at a parent or a child. */
const categoryTree: [string, string[]][] = [
  ["Гар утас", []],
  ["Ухаалаг цаг", []],
  ["Дрон, камер", ["Дрон", "Экшн камер", "Гимбал"]],
  ["Цахилгаан станц", ["Зөөврийн цахилгаан станц", "Нарны хавтан"]],
  ["Чихэвч", []],
  ["Дагалдах хэрэгсэл", ["Утасны гэр", "Бусад дагалдах хэрэгсэл"]],
];
const brandNames = ["Apple", "Samsung", "DJI", "Fossibot", "OtterBox", "Pitaka", "CASETiFY"];
// Brand logos (Wikimedia Commons, or the brand's own site for Fossibot), uploaded to Cloudinary as neomall/brands/<slug>.png.
// OtterBox and Pitaka have none yet: the storefront shows their name instead.
const brandsWithLogo = new Set(["apple", "samsung", "dji", "fossibot", "casetify"]);

type MockProduct = {
  name: string;
  model: string;
  brand: string;
  category: string;
  price: number;
  salePrice?: number;
  stock: number;
  warrantyMonths: number;
  specs: [string, string][];
  description: string;
  /** Color/capacity versions of one model share a group and are chosen on one product page. */
  variantGroup?: string;
  color?: string;
  storage?: string;
};

/** "Buy together" demo: every product of the main group offers these at a discount. */
const bundle = { mainGroup: "iPhone 17 Pro Max", accessories: [["Pitaka MagEZ Case 6 iPhone 17 Pro Max", 10], ["AirPods Pro 3", 10]] as [string, number][] };

const products: MockProduct[] = [
  // Apple
  { name: "iPhone 17 Pro Max 256GB", variantGroup: "iPhone 17 Pro Max", storage: "256GB", model: "LL/A", brand: "Apple", category: "Гар утас", price: 5_290_000, salePrice: 4_990_000, stock: 12, warrantyMonths: 12,
    specs: [["Дэлгэц", "6.9\" Super Retina XDR, 120Hz"], ["Санах ой", "256GB"], ["Камер", "48MP гурвалсан"], ["Чип", "A19 Pro"], ["Хувилбар", "LL/A (АНУ)"]],
    description: "Хамгийн том дэлгэцтэй Pro загвар. 4 өнгөөр: цагаан, улбар шар, хар хөх, мөнгөлөг." },
  { name: "iPhone 17 Pro Max 512GB", variantGroup: "iPhone 17 Pro Max", storage: "512GB", model: "LL/A", brand: "Apple", category: "Гар утас", price: 6_190_000, stock: 5, warrantyMonths: 12,
    specs: [["Дэлгэц", "6.9\" Super Retina XDR, 120Hz"], ["Санах ой", "512GB"], ["Камер", "48MP гурвалсан"], ["Чип", "A19 Pro"], ["Хувилбар", "LL/A (АНУ)"]],
    description: "Илүү их багтаамжтай Pro Max." },
  { name: "AirPods Pro 3", model: "MFHP4", brand: "Apple", category: "Чихэвч", price: 990_000, salePrice: 890_000, stock: 20, warrantyMonths: 12,
    specs: [["Төрөл", "Чихэнд суудаг, утасгүй"], ["Дуу тусгаарлалт", "Идэвхтэй (ANC)"], ["Батерей", "8 цаг (кейстэй 30 цаг)"], ["Холболт", "Bluetooth 5.3, USB-C"]],
    description: "Идэвхтэй дуу тусгаарлалттай, зүрхний цохилт хэмжигчтэй." },
  { name: "Apple Watch Series 11 42mm", model: "S11-42", brand: "Apple", category: "Ухаалаг цаг", price: 1_490_000, stock: 8, warrantyMonths: 12,
    specs: [["Хэмжээ", "42mm"], ["Их бие", "Хөнгөн цагаан"], ["Холболт", "GPS"], ["Батерей", "24 цаг"]],
    description: "Эрүүл мэнд, дасгал хөдөлгөөнөө хянах ухаалаг цаг." },

  // Samsung
  { name: "Samsung Galaxy A07", model: "SM-A075", brand: "Samsung", category: "Гар утас", price: 390_000, salePrice: 349_000, stock: 30, warrantyMonths: 12,
    specs: [["Дэлгэц", "6.7\" 90Hz"], ["Санах ой", "128GB"], ["RAM", "4GB"], ["Батерей", "5000mAh"]],
    description: "Үнэ хямд, том батерейтай ухаалаг утас. 3 өнгөөр." },

  // DJI
  { name: "DJI Air 3S Fly More Combo (DJI RC 2)", model: "AIR3S-FMC-RC2", brand: "DJI", category: "Дрон", price: 5_590_000, stock: 4, warrantyMonths: 12,
    specs: [["Камер", "1\" CMOS + 70mm tele"], ["Видео", "4K/60fps HDR"], ["Нислэгийн хугацаа", "45 мин"], ["Удирдлага", "DJI RC 2"], ["Багц", "3 батерей, цэнэглэгч, цүнх"]],
    description: "Аялал, ландшафтын зураг авалтад тохирсон хос камертай дрон." },
  { name: "DJI Neo 2 Fly More Combo", model: "NEO2-FMC", brand: "DJI", category: "Дрон", price: 1_090_000, salePrice: 1_025_000, stock: 10, warrantyMonths: 12,
    specs: [["Жин", "≈151г"], ["Видео", "4K/60fps"], ["Удирдлага", "Гар хөдөлгөөн, апп, дуу"], ["Багц", "3 батерей, цэнэглэх хаб"]],
    description: "Алган дээрээс хөөргөдөг, дагаж бичдэг хөнгөн дрон." },
  { name: "DJI Avata 2 Fly More Combo (3 батерей)", model: "AVATA2-FMC3", brand: "DJI", category: "Дрон", price: 3_190_000, stock: 3, warrantyMonths: 12,
    specs: [["Төрөл", "FPV дрон"], ["Видео", "4K/60fps, 155° FOV"], ["Нислэгийн хугацаа", "23 мин"], ["Багц", "Goggles 3, RC Motion 3, 3 батерей"]],
    description: "Нүдний шилээр удирддаг FPV дрон." },
  { name: "DJI Osmo Action 6 Adventure Combo", model: "OA6-ADV", brand: "DJI", category: "Экшн камер", price: 1_390_000, stock: 7, warrantyMonths: 12,
    specs: [["Видео", "4K/120fps"], ["Ус нэвтэрдэггүй", "20м (кейсгүй)"], ["Дэлгэц", "Хоёр талын OLED"], ["Багц", "3 батерей, бэхэлгээнүүд"]],
    description: "Экстрем спорт, аялалд зориулсан экшн камер." },
  { name: "DJI Osmo Mobile 8", model: "OM8", brand: "DJI", category: "Гимбал", price: 590_000, salePrice: 529_000, stock: 15, warrantyMonths: 12,
    specs: [["Тэнхлэг", "3 тэнхлэгт"], ["Даац", "300г хүртэл утас"], ["Онцлог", "Дагах горим, сунадаг бариул"], ["Батерей", "10 цаг"]],
    description: "Reel, vlog, story бичихэд зориулсан утасны гимбал." },

  // Fossibot
  { name: "Fossibot F1800 зөөврийн цахилгаан станц", model: "F1800", brand: "Fossibot", category: "Зөөврийн цахилгаан станц", price: 2_090_000, stock: 9, warrantyMonths: 24,
    specs: [["Багтаамж", "1024Wh LiFePO4"], ["Гаралт", "1800W (оргил 3600W)"], ["Залгуур", "AC ×4, USB-C ×2, USB-A ×4"], ["Цэнэглэлт", "AC, нар, машин"]],
    description: "Аялал, хөдөө гарахад зориулсан зөөврийн цахилгаан станц." },
  { name: "Fossibot F2400 зөөврийн цахилгаан станц", model: "F2400", brand: "Fossibot", category: "Зөөврийн цахилгаан станц", price: 3_890_000, salePrice: 3_690_000, stock: 5, warrantyMonths: 24,
    specs: [["Багтаамж", "2048Wh LiFePO4"], ["Гаралт", "2400W (оргил 4800W)"], ["Залгуур", "AC ×6, USB-C ×4, USB-A ×4"], ["Цэнэглэлт", "AC, нар, машин"]],
    description: "Том багтаамжтай, гэр ахуйн нөөц тэжээлд ч тохирно." },
  { name: "Fossibot SP200 нарны хавтан", model: "SP200", brand: "Fossibot", category: "Нарны хавтан", price: 610_000, stock: 14, warrantyMonths: 12,
    specs: [["Чадал", "200W"], ["Төрөл", "Эвхэгддэг, зөөврийн"], ["Хамгаалалт", "IP67"]],
    description: "F1800/F2400-тэй хамт хэрэглэх эвхэгддэг нарны хавтан." },
  { name: "Fossibot SP420 нарны хавтан", model: "SP420", brand: "Fossibot", category: "Нарны хавтан", price: 1_030_000, stock: 6, warrantyMonths: 12,
    specs: [["Чадал", "420W"], ["Төрөл", "Эвхэгддэг, зөөврийн"], ["Хамгаалалт", "IP67"]],
    description: "Өндөр чадалтай нарны хавтан." },

  // Cases
  { name: "OtterBox Defender гэр iPhone 17 Pro Max", model: "OB-DEF-17PM", brand: "OtterBox", category: "Утасны гэр", price: 189_000, stock: 25, warrantyMonths: 6,
    specs: [["Таарах загвар", "iPhone 17 Pro Max"], ["Хамгаалалт", "Олон давхар, унахаас хамгаална"], ["MagSafe", "Тийм"]],
    description: "Бат бөх хамгаалалттай гэр." },
  { name: "Pitaka MagEZ Case 6 iPhone 17 Pro Max", model: "PTK-MEZ6-17PM", brand: "Pitaka", category: "Утасны гэр", price: 259_000, salePrice: 229_000, stock: 18, warrantyMonths: 6,
    specs: [["Таарах загвар", "iPhone 17 Pro Max"], ["Материал", "Арамид шилэн утас"], ["MagSafe", "Тийм"]],
    description: "Нимгэн, хөнгөн арамид гэр." },
  { name: "CASETiFY Impact гэр iPhone 17 Pro Max", model: "CTF-IMP-17PM", brand: "CASETiFY", category: "Утасны гэр", price: 229_000, stock: 0, warrantyMonths: 6,
    specs: [["Таарах загвар", "iPhone 17 Pro Max"], ["Хамгаалалт", "2.5м өндрөөс унахад"], ["MagSafe", "Тийм"]],
    description: "Загварлаг хэвлэлттэй хамгаалалтын гэр. (Дууссан төлөвийг шалгах туршилтын бараа)" },
];

// Demo banners: official press/product images (Apple Newsroom, dji.com, samsung.com) cropped to 16:6 and uploaded
// to Cloudinary as neomall/banners/<image>.jpg. Replace with Neo Mall's own artwork before launch.
// Each banner links to the product it shows.
const banners = [
  { title: "iPhone 17 Pro Max", product: "iPhone 17 Pro Max 256GB", image: "iphone-17-pro" },
  { title: "DJI Osmo Action 6", product: "DJI Osmo Action 6 Adventure Combo", image: "osmo-action-6" },
  { title: "DJI Avata 2", product: "DJI Avata 2 Fly More Combo (3 батерей)", image: "dji-avata-2" },
  { title: "Apple Watch Series 11", product: "Apple Watch Series 11 42mm", image: "apple-watch-s11" },
  { title: "AirPods Pro 3", product: "AirPods Pro 3", image: "airpods-pro-3" },
  { title: "Samsung Galaxy A07", product: "Samsung Galaxy A07", image: "galaxy-a07" },
];
/** Banners from earlier versions of this script; deleted on refresh. */
const retiredBannerTitles = ["Apple Pro багц", "Drone-той аялал багц", "Fossibot аялал багц"];
const bannerImage = (b: (typeof banners)[number]) =>
  cloud
    ? `https://res.cloudinary.com/${cloud}/image/upload/neomall/banners/${b.image}.jpg`
    : `/placeholder?size=1600x600&bg=71bf45&fg=030708&text=${encodeURIComponent(b.title)}`;
const bannerLink = (b: (typeof banners)[number]) => {
  const p = products.find((x) => x.name === b.product);
  if (!p) throw new Error(`Banner "${b.title}" points at unknown product "${b.product}"`);
  return `/products/${productSlug(p)}`;
};

const productSlug = (p: MockProduct) => slugify(`${p.name} ${p.model}`);

async function remove() {
  const slugs = products.map(productSlug);
  const deleted = await prisma.product.deleteMany({ where: { slug: { in: slugs } } });
  const b = await prisma.banner.deleteMany({ where: { title: { in: [...banners.map((x) => x.title), ...retiredBannerTitles] } } });
  // Only drop brands/categories this script owns and that nothing else uses now.
  const brands = await prisma.brand.deleteMany({ where: { slug: { in: brandNames.map(slugify) }, products: { none: {} } } });
  const childNames = categoryTree.flatMap(([, children]) => children);
  const children = await prisma.category.deleteMany({ where: { slug: { in: childNames.map(slugify) }, products: { none: {} }, children: { none: {} } } });
  const parents = await prisma.category.deleteMany({ where: { slug: { in: categoryTree.map(([p]) => slugify(p)) }, products: { none: {} }, children: { none: {} } } });
  console.log(`Removed ${deleted.count} products, ${b.count} banners, ${brands.count} brands, ${children.count + parents.count} categories.`);
}

async function create() {
  const categoryIds = new Map<string, string>();
  for (const [parentName, children] of categoryTree) {
    const parent = await prisma.category.upsert({
      where: { slug: slugify(parentName) },
      create: { name: parentName, slug: slugify(parentName) },
      update: { parentId: null },
    });
    categoryIds.set(parentName, parent.id);
    for (const child of children) {
      const c = await prisma.category.upsert({
        where: { slug: slugify(child) },
        create: { name: child, slug: slugify(child), parentId: parent.id },
        update: { parentId: parent.id },
      });
      categoryIds.set(child, c.id);
    }
  }

  const brandIds = new Map<string, string>();
  for (const name of brandNames) {
    const logo = brandLogo(name);
    const b = await prisma.brand.upsert({
      where: { slug: slugify(name) },
      create: { name, slug: slugify(name), logo },
      update: logo ? { logo } : {},
    });
    brandIds.set(name, b.id);
  }

  for (const p of products) {
    const data = {
      name: p.name,
      model: p.model,
      brandId: brandIds.get(p.brand)!,
      categoryId: categoryIds.get(p.category)!,
      price: p.price,
      salePrice: p.salePrice ?? null,
      finalPrice: p.salePrice ?? p.price, // invariant: finalPrice = salePrice ?? price
      stock: p.stock,
      warrantyMonths: p.warrantyMonths,
      images: productImages(p),
      specs: p.specs.map(([label, value]) => ({ label, value })),
      description: p.description,
      isActive: true,
      variantGroup: p.variantGroup ?? null,
      color: p.color ?? null,
      storage: p.storage ?? null,
    };
    // Re-running refreshes the mock data (prices, stock) instead of skipping it.
    await prisma.product.upsert({ where: { slug: productSlug(p) }, create: { ...data, slug: productSlug(p) }, update: data });
  }

  const mains = await prisma.product.findMany({ where: { variantGroup: bundle.mainGroup }, select: { id: true } });
  for (const [sortOrder, [name, discountPercent]] of bundle.accessories.entries()) {
    const accessory = await prisma.product.findUniqueOrThrow({ where: { slug: productSlug(products.find((p) => p.name === name)!) } });
    for (const { id: productId } of mains) {
      await prisma.bundleItem.upsert({
        where: { productId_accessoryId: { productId, accessoryId: accessory.id } },
        create: { productId, accessoryId: accessory.id, discountPercent, sortOrder },
        update: { discountPercent, sortOrder },
      });
    }
  }

  await prisma.banner.deleteMany({ where: { title: { in: retiredBannerTitles } } });
  for (const [i, b] of banners.entries()) {
    const existing = await prisma.banner.findFirst({ where: { title: b.title } });
    const data = { title: b.title, image: bannerImage(b), link: bannerLink(b), sortOrder: i, isActive: true };
    if (existing) await prisma.banner.update({ where: { id: existing.id }, data });
    else await prisma.banner.create({ data });
  }

  console.log(`Mock catalog ready: ${categoryIds.size} categories, ${brandIds.size} brands, ${products.length} products, ${banners.length} banners.`);
}

(process.argv.includes("--remove") ? remove() : create())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
