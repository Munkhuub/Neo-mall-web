# Neo Mall

Computer, phone and electronics store: Next.js storefront and admin panel, Express API, PostgreSQL (Neon) through Prisma, payments through QPay, Storepay and Pocket Zero.

```
web/        Next.js 16 storefront + /admin panel (Zustand, Formik/Yup, shadcn/ui, Tailwind)
api/        Express 5 API on Vercel Functions (Prisma 7, PostgreSQL, JWT, Nodemailer)
```

The folders keep their old names so the existing Vercel project links still work. Rename them and update the Vercel "Root Directory" settings together if you want new names.

## Local setup

Requirements: Node 22 and a PostgreSQL database (a Neon branch or a local Postgres).

```bash
# API
cd api
cp .env.example .env          # fill JWT_SECRET, JWT_REFRESH_SECRET, ADMIN_EMAIL/PASSWORD
npx neon@latest env pull      # writes DATABASE_URL + DATABASE_URL_UNPOOLED from the linked Neon project
npm install                   # also runs `prisma generate`
npm run db:migrate            # applies prisma/migrations
npm run db:seed               # categories, brands, sample products, banners, admin user
npm run dev                   # http://localhost:4000

# Storefront + admin
cd ../web
cp .env.example .env
npm install
npm run dev                   # http://localhost:3000, admin at /admin
```

Without SMTP settings the API prints emails, including verification and reset links, to the console. Payment methods appear at checkout only once their credentials are set. QPay uses its production API (`https://merchant.qpay.mn/v2`) unless `QPAY_BASE_URL` points at the sandbox; its access token is stored in the `ProviderToken` table and shared by every instance until it expires, as QPay requires.

## Deployment (Vercel)

One Vercel project deploys both apps as **services** (beta), configured in the root `vercel.json`. Leave the project's Root Directory empty (the repo root).

* **Routing:** `/api/*` goes to the `api` service (Express, `api/src/app.ts`), everything else to `web` (Next.js). The API strips the `/api` prefix itself, so its routes are the same as locally.
* **Binding:** `web` gets the API's internal URL in `API_URL` at runtime. Don't set `API_URL` in Vercel. Bindings don't resolve during the build, so prerendering reads the live production site instead; on the very first deploy those pages start empty and ISR fills them within a minute.
* **Environment variables** (one set for the project): everything in `api/.env.example`. `DATABASE_URL` must be Neon's **pooled** URL and `DATABASE_URL_UNPOOLED` the direct one. `CLIENT_URL`, `API_PUBLIC_URL` and `NEXT_PUBLIC_SITE_URL` default to the production domain (`https://<domain>` and `https://<domain>/api`); set them only to override.
* **Database:** run `npm run db:deploy` in `api/` against production before or right after deploying. `regions` pins functions to `sin1` (Singapore); create the Neon project in **AWS ap-southeast-1** so both sit in the same region.
* **Cron:** calls `/api/internal/cancel-expired-orders` with `Authorization: Bearer $CRON_SECRET`. It is set to **once a day** (`0 0 * * *`) because Hobby allows nothing more frequent, so unpaid orders hold their stock until then. **On Vercel Pro, change the schedule to `* * * * *`** so they are canceled within a minute of `expiresAt`.
* Environments: use a separate Neon branch and QPay **sandbox** for Preview, and production credentials only in Production.

## How the critical paths work

* **Stock** is reserved when the order is created, in the same transaction, with a conditional `UPDATE … WHERE stock >= qty`. Concurrent orders cannot oversell.
* **Unpaid orders:** the cron first re-checks open payments with the provider, then cancels with `UPDATE … WHERE status = 'PENDING_PAYMENT'` and returns stock exactly once. Choosing Storepay or Pocket Zero extends the hold (`*_WAIT_MINUTES`).
* **Payments are idempotent.** A callback only says which payment to re-check, and the provider API is the source of truth. The `Payment` row moves to `PAID` with a conditional update, so duplicate callbacks and polling are harmless.
* **Late payment** on a canceled order: the order reopens if stock allows; otherwise the payment is refunded. QPay refunds card payments through its API. For Storepay the site sends a cancellation request (`loanChange`), which Storepay approves; the payment waits under "Буцаах шаардлагатай төлбөр" in the admin payment report until an admin marks it refunded. Pocket Zero has no refund API, so its payments go to the same list for a manual refund through Pocket. A second payment on an already-paid order is handled the same way.
* **Sessions:** a 15-minute access token is kept in memory. A 30-day refresh token sits in an httpOnly cookie, which stays first-party because the browser calls the API through the storefront's `/api` rewrite.

## Before going live with BNPL

Storepay sends merchants its API guide (PDF, v3.0, 2025) and logo guide; `api/src/payments/storepay.ts` follows them. Still to see on the first real payments: how Storepay adds `id=` to a callback URL that already has a query (both forms are handled), and that its `loanChange` cancellation request works as a refund.

Storepay's logo guide also sets the wording: Storepay is a split-payment service, never "зээл", it is not shown in the same block as lenders, and its plans are "15 хоногоор 4 хуваах", "30 хоногоор 3 хуваах" and "4 сард 5 хуваах" (`STOREPAY_PLANS`).

Pocket sends merchants its "Ecommerce Pocket Payment Gateway" document (v2.0.3.1) and a Postman collection; `api/src/payments/pocket.ts` follows them. Pocket Zero is credit, so the site lists it with loans and leases, apart from Storepay. To turn it on, set `POCKET_ENV=production`, `POCKET_CLIENT_ID` and `POCKET_CLIENT_SECRET`. `POCKET_TERMINAL_ID` may stay empty while the merchant has one terminal; with several, the first payment fails and the admin's order page lists the terminals to choose from. On first use the API points Pocket's merchant-wide webhook at `<API_PUBLIC_URL>/payment/pocket/callback` (`POCKET_SET_WEBHOOK=false` if another system of the merchant uses it). Tested against Pocket's staging environment (invoices, checks, refusals) and, read-only, against production (token, terminals). Still to see on the first real payment: the webhook arriving at the callback URL (the order page and the cron ask Pocket anyway), and how many payments Pocket Zero splits into (`POCKET_INSTALLMENTS`; not shown until Pocket confirms it). When testing on Pocket's staging, set `POCKET_SET_WEBHOOK=false`: its test merchant is shared.

## Changes from the TDD's ERD

| TDD | Implemented | Why |
|---|---|---|
| `User.wishlist UUID[]` | `WishlistItem` join table | Foreign keys; deleting a product cleans up wishlists |
| Money as `NUMERIC` | `Int` (whole tögrög) | MNT has no subunit in practice; avoids decimal-string handling |
| — | `Product.finalPrice` (= salePrice ?? price) | Price filter and sort on the price the customer pays |
| — | `Product.model`, `Brand.slug`, `Category.image`, `Banner.title/sortOrder` | Search by model, SEO URLs, home page sections |
| — | `Order.expiresAt` | Per-provider payment wait time (TDD: BNPL wait per provider) |
| — | `Payment.fee`, `Payment.refundedAt` | Payment report: fees and reconciliation |
| — | `Product.variantGroup/color/storage` | One card and one page per model; each color/capacity keeps its own price and stock |
| — | `BundleItem`, `OrderItem.discountPercent` | "Buy together" discounts |
| `Order.userId` required | nullable, plus `contactName/contactEmail` | Guest checkout |
| — | `LoanOffer`, `LoanRequest` | Monthly lease amounts and loan requests |
| `OrderItem.productId` required | nullable, `ON DELETE SET NULL` | Admin can delete products; order history keeps its name and price snapshot |
| Separate client and admin apps | One Next.js app, admin under `/admin` | The existing app was a single project; the admin is guarded client-side and every admin API route requires the `ADMIN` role |

The TDD's StorePay limit check before choosing it is not built: Storepay's merchant API has no such call. Storepay checks the customer's limit when it receives the invoice, and its reason for a refusal is shown at checkout and on the order page.

Extra endpoints not in the TDD's list: `POST /order/quote` (cart price with bundle discounts), `/loan/offers` and `/loan/requests`, `POST /auth/sign-out`, `POST /auth/resend-verification`, `GET /payment/methods` (BNPL limits and delivery fee for checkout), `POST /upload/signature` (signed Cloudinary uploads).

Search uses case-insensitive `ILIKE` on name, model and brand. Postgres full-text search or a `pg_trgm` index is the next step once the catalog grows.
