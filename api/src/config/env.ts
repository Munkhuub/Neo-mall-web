import "dotenv/config";

const str = (name: string, fallback?: string): string => {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === "") {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
};
const opt = (name: string): string | undefined => process.env[name] || undefined;
const num = (name: string, fallback: number): number => {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (Number.isNaN(value)) throw new Error(`Environment variable ${name} must be a number`);
  return value;
};

const bool = (name: string, fallback: boolean): boolean => {
  const raw = process.env[name]?.trim().toLowerCase();
  if (!raw) return fallback;
  if (["true", "1", "yes"].includes(raw)) return true;
  if (["false", "0", "no"].includes(raw)) return false;
  throw new Error(`Environment variable ${name} must be true or false`);
};

const isProduction = process.env.NODE_ENV === "production";
/** On Vercel the storefront and this API share one domain (API under /api); Vercel sets the production domain. */
const vercelSite = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined;

export const env = {
  isProduction,
  PORT: num("PORT", 4000),
  DATABASE_URL: str("DATABASE_URL"),
  JWT_SECRET: str("JWT_SECRET"),
  JWT_REFRESH_SECRET: str("JWT_REFRESH_SECRET"),
  /** Comma-separated list; the first entry is used in email links. */
  CLIENT_URLS: str("CLIENT_URL", vercelSite ?? "http://localhost:3000").split(",").map((s) => s.trim()),
  /** Public base URL of this API, used for payment provider callbacks and email links. */
  API_PUBLIC_URL: str("API_PUBLIC_URL", vercelSite ? `${vercelSite}/api` : "http://localhost:4000"),
  CRON_SECRET: opt("CRON_SECRET"),
  /** 32 bytes in base64; encrypts register numbers in loan requests. Without it the loan form is off. */
  LOAN_DATA_KEY: opt("LOAN_DATA_KEY"),

  SMTP_HOST: opt("SMTP_HOST"),
  SMTP_PORT: num("SMTP_PORT", 587),
  SMTP_USER: opt("SMTP_USER"),
  SMTP_PASS: opt("SMTP_PASS"),
  MAIL_FROM: str("MAIL_FROM", "Neo Mall <no-reply@neomall.mn>"),
  /** New accounts must confirm their email before signing in. Defaults to on only when SMTP is set, since without it no email arrives. */
  REQUIRE_EMAIL_VERIFICATION: bool("REQUIRE_EMAIL_VERIFICATION", Boolean(opt("SMTP_HOST"))),

  /** OAuth client ID (Google Cloud → Credentials → Web application) for "Sign in with Google". The web reads
   *  NEXT_PUBLIC_GOOGLE_CLIENT_ID, so one variable set for the whole Vercel project serves both. Unset = off. */
  GOOGLE_CLIENT_ID: opt("GOOGLE_CLIENT_ID") ?? opt("NEXT_PUBLIC_GOOGLE_CLIENT_ID"),

  CLOUDINARY_CLOUD_NAME: opt("CLOUDINARY_CLOUD_NAME"),
  CLOUDINARY_API_KEY: opt("CLOUDINARY_API_KEY"),
  CLOUDINARY_API_SECRET: opt("CLOUDINARY_API_SECRET"),
  CLOUDINARY_FOLDER: str("CLOUDINARY_FOLDER", "neomall"),

  DELIVERY_FEE: num("DELIVERY_FEE", 10_000),
  /** Orders at or above this subtotal ship free. 0 disables free delivery. */
  FREE_DELIVERY_THRESHOLD: num("FREE_DELIVERY_THRESHOLD", 0),
  ORDER_PAYMENT_TIMEOUT_MINUTES: num("ORDER_PAYMENT_TIMEOUT_MINUTES", 30),
  LOW_STOCK_THRESHOLD: num("LOW_STOCK_THRESHOLD", 5),

  qpay: {
    /** Production by default; set https://merchant-sandbox.qpay.mn/v2 to use QPay's sandbox. */
    baseUrl: str("QPAY_BASE_URL", "https://merchant.qpay.mn/v2"),
    clientId: opt("QPAY_CLIENT_ID"),
    clientSecret: opt("QPAY_CLIENT_SECRET"),
    invoiceCode: opt("QPAY_INVOICE_CODE"),
    feeRate: num("QPAY_FEE_RATE", 0.01),
    minAmount: num("QPAY_MIN_AMOUNT", 1),
    maxAmount: num("QPAY_MAX_AMOUNT", 100_000_000),
    waitMinutes: num("QPAY_WAIT_MINUTES", 30),
  },
  /** Storepay's merchant API guide v3.0 (2025); the names follow the account sheet Storepay sends a merchant. */
  storepay: {
    authUrl: str("STOREPAY_AUTH_URL", "https://service.storepay.mn/merchant-uaa"),
    baseUrl: str("STOREPAY_BASE_URL", "https://service.storepay.mn/lend-merchant"),
    /** The sheet's "App username" and the password made for it (the guide's "System" user): the token URL's username/password. */
    appUsername: opt("STOREPAY_APP_USERNAME"),
    appPassword: opt("STOREPAY_APP_PASSWORD"),
    /** The sheet's "Basic username/password": the token request's Basic header. */
    basicUsername: opt("STOREPAY_BASIC_USERNAME"),
    basicPassword: opt("STOREPAY_BASIC_PASSWORD"),
    storeId: opt("STOREPAY_STORE_ID"),
    feeRate: num("STOREPAY_FEE_RATE", 0),
    minAmount: num("STOREPAY_MIN_AMOUNT", 100_000),
    /** storepay.mn: purchases of 100,000 – 10,000,000₮. Within that, Storepay checks each customer's own limit when the invoice is made, and its refusal reaches the customer. */
    maxAmount: num("STOREPAY_MAX_AMOUNT", 10_000_000),
    waitMinutes: num("STOREPAY_WAIT_MINUTES", 60),
    /** Storepay's split plans from its logo guide, comma-separated; the number before "хуваах" is the number of payments. */
    plans: str("STOREPAY_PLANS", "15 хоногоор 4 хуваах, 30 хоногоор 3 хуваах, 4 сард 5 хуваах"),
  },
  pocket: {
    /** sandbox = Pocket's staging hosts (sso-staging.pocket.mn); production = sso.invescore.mn. */
    environment: str("POCKET_ENV", "sandbox") as "sandbox" | "production",
    /** Overrides for the hosts above (tests, or if Pocket moves them). */
    ssoUrl: opt("POCKET_SSO_URL"),
    baseUrl: opt("POCKET_BASE_URL"),
    clientId: opt("POCKET_CLIENT_ID"),
    clientSecret: opt("POCKET_CLIENT_SECRET"),
    /** The terminal that receives the money. Optional when the merchant has a single terminal. */
    terminalId: opt("POCKET_TERMINAL_ID"),
    /** Point Pocket's merchant-wide webhook (/pg/config) at this API on first use. Turn off if another system uses it. */
    setWebhook: bool("POCKET_SET_WEBHOOK", true),
    feeRate: num("POCKET_FEE_RATE", 0),
    /** Pocket's limits for a ZERO invoice: 100,000 – 10,000,000. */
    minAmount: num("POCKET_MIN_AMOUNT", 100_000),
    maxAmount: num("POCKET_MAX_AMOUNT", 10_000_000),
    /** A Zero loan may wait for Pocket's approval ("processed") before it is paid. */
    waitMinutes: num("POCKET_WAIT_MINUTES", 60),
    /** Number of payments shown to shoppers ("6 хуваах"). Not in Pocket's document, so hidden (0) until Pocket confirms it. */
    installments: num("POCKET_INSTALLMENTS", 0),
  },
};

export const clientUrl = env.CLIENT_URLS[0];
