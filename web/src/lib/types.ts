export type Role = "USER" | "ADMIN";
export type OrderStatus = "PENDING_PAYMENT" | "PAID" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELED";
export type PaymentMethod = "QPAY" | "STOREPAY" | "POCKET_ZERO";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "EXPIRED" | "REFUNDED";
export type DeliveryType = "DELIVERY" | "PICKUP";

export type User = {
  id: string;
  email: string;
  name: string | null;
  phoneNumber: string;
  address: string | null;
  role: Role;
  isVerified: boolean;
  createdAt: string;
};

export type Category = {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  parentId: string | null;
  _count?: { products: number };
};

export type Brand = { id: string; name: string; slug: string; logo: string | null; _count?: { products: number } };

export type Spec = { label: string; value: string };

export type Product = {
  id: string;
  name: string;
  slug: string;
  model: string | null;
  price: number;
  salePrice: number | null;
  finalPrice: number;
  stock: number;
  images: string[];
  specs: Spec[];
  description: string | null;
  warrantyMonths: number;
  /** Products sharing this are colors/capacities of one model. */
  variantGroup: string | null;
  color: string | null;
  storage: string | null;
  /** Lists only: how many variants this card stands for. */
  variantCount?: number;
  isActive: boolean;
  createdAt: string;
  brandId: string;
  categoryId: string;
  brand: { id: string; name: string; slug: string; logo: string | null };
  category: { id: string; name: string; slug: string; parentId?: string | null; parent?: { name: string; slug: string } | null };
};

export type Variant = Pick<Product, "id" | "slug" | "color" | "storage" | "finalPrice" | "stock">;
/** An accessory that costs `discountPercent` less when bought with the product. */
export type BundleOffer = { discountPercent: number; product: Product };
export type ProductDetail = Product & { similar: Product[]; variants: Variant[]; bundle: BundleOffer[] };

export type Quote = {
  lines: { productId: string; quantity: number; price: number; discountPercent: number }[];
  /** After bundle discounts, without delivery. */
  subtotal: number;
  discount: number;
  deliveryFee: number;
  freeDeliveryThreshold: number;
};

export type LoanOffer = {
  id: string;
  lender: string;
  logo: string | null;
  months: number;
  /** Hundredths of a percent a month: 250 = 2.5%. */
  monthlyRateBp: number;
  downPaymentPercent: number;
  minAmount: number;
  maxAmount: number | null;
  sortOrder: number;
  isActive: boolean;
};
export type LoanConfig = { offers: LoanOffer[]; acceptsRequests: boolean };
export type LoanRequestStatus = "NEW" | "CONTACTED" | "APPROVED" | "REJECTED";
export type LoanRequest = {
  id: string;
  name: string;
  phoneNumber: string;
  productText: string;
  status: LoanRequestStatus;
  adminNote: string | null;
  createdAt: string;
  product: { id: string; name: string; slug: string; finalPrice: number } | null;
  offer: { id: string; lender: string; months: number } | null;
};

export type Facets = {
  brands: { id: string; name: string; slug: string; count: number }[];
  specs: { label: string; values: { value: string; count: number }[] }[];
  price: { min: number; max: number };
};

export type Paged<T> = { items: T[]; total: number; page: number; limit: number; totalPages: number };

export type Banner = {
  id: string;
  title: string | null;
  image: string;
  link: string | null;
  sortOrder: number;
  isActive: boolean;
};

export type OrderItem = { id: string; productId: string | null; name: string; image: string | null; price: number; quantity: number; discountPercent: number };

export type PaymentSummary = {
  id: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  paidAt: string | null;
  createdAt: string;
  /** Admins only (order detail): why the provider would not create the payment, e.g. a QPay error. */
  error?: string | null;
  /** Admins only (order detail): a refund that failed, or one to make by hand (`error` says how). */
  refund?: { manual: boolean; error: string | null } | null;
  /** Admins only (order detail): paid back by hand and marked done. */
  refundedByHand?: { at: string; note: string | null } | null;
};

export type PublicPayment = PaymentSummary & {
  qrText?: string;
  qrImage?: string;
  deeplink?: string;
  shortUrl?: string;
  urls?: { name: string; description?: string; logo?: string; link: string }[];
  instructions?: string;
  /** Why the provider refused to create the payment, in its words (Storepay). */
  notice?: string;
};

export type Order = {
  id: string;
  orderNumber: string;
  /** Null for a guest order; contactName/contactEmail are set instead. */
  userId: string | null;
  contactName: string | null;
  contactEmail: string | null;
  totalPrice: number;
  deliveryFee: number;
  deliveryType: DeliveryType;
  deliveryAddress: string | null;
  phoneNumber: string;
  status: OrderStatus;
  expiresAt: string;
  paidAt: string | null;
  canceledAt: string | null;
  createdAt: string;
  items: OrderItem[];
  payments: PaymentSummary[];
  user?: { id: string; email: string; name: string | null; phoneNumber?: string } | null;
};

export type PaymentOption = {
  method: PaymentMethod;
  key: "qpay" | "storepay" | "pocket";
  label: string;
  /** direct (QPay), split (Storepay) or loan (Pocket Zero). Read it through `kindOf`. */
  kind?: "direct" | "split" | "loan";
  min: number;
  max: number;
  /** Split-payment plans, named as the provider names them; empty for QPay. Read them through `plansOf`. */
  plans: InstallmentPlan[];
  available: boolean;
};

/** `count` equal payments, e.g. { count: 4, label: "15 хоногоор 4 хуваах" }. */
export type InstallmentPlan = { count: number; label: string };

export type PaymentConfig = { methods: PaymentOption[]; deliveryFee: number; freeDeliveryThreshold: number };
