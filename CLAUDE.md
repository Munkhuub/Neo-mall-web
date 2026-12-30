# Neo Mall: project map for Claude

Neo Mall is an electronics e-commerce site. The spec is the Mongolian TDD; README.md covers setup, deployment and the departures from the TDD.
Read this file first. Open source files only when you are about to change them.

## Layout

```
web/        Next.js 16 storefront + /admin (port 3000)
api/        Express 5 API, Prisma 7, PostgreSQL (port 4000)
```
Renamed from `food/` and `food-api/` (this repo was a food app). On Vercel, one project deploys both as services (root `vercel.json`); `web` reaches the API through the `API_URL` binding.

## Commands

```bash
# api
npm run dev            # tsx watch src/server.ts
npm run typecheck      # tsc --noEmit (TypeScript pinned to 5.x; TS 7 breaks @vercel/node)
npm run db:migrate     # prisma migrate dev  (prisma.config.ts reads DATABASE_URL_UNPOOLED ?? DIRECT_URL ?? DATABASE_URL)
npx neon@latest env pull   # refresh Neon vars in .env (project linked via .neon + neon.ts; neon CLI is not installed globally)
npm run db:seed        # prisma/seed.ts: categories, brands, 18 products, banners, admin from ADMIN_EMAIL/PASSWORD
npm run db:admin       # prisma/admin.ts: only the admin account (create, or reset password + promote) from ADMIN_EMAIL/PASSWORD
npm run db:restructure # prisma/restructure-catalog.ts: one-time category/variant change to an existing catalog; dry run unless `-- --apply`
npx prisma generate    # → src/generated/prisma (gitignored; postinstall runs it)

# web
npm run dev | npm run build     # build needs API_URL; home/header degrade to empty if the API is down
npx tsc --noEmit && npm run lint   # lint = eslint . (Next 16 dropped `next lint`; config: eslint.config.mjs, includes React's strict hook rules)
```

There are no automated tests. To verify a change, start a throwaway Postgres (Homebrew `postgresql@15`; needs `LC_ALL=en_US.UTF-8`) in the scratchpad on a spare port, run migrate and seed, then curl the API. Payment logic can be tested by calling `processPaidPayment(paymentId, {status:"PAID", raw:{}})` from a tsx script.

## API (api/src)

| Path | What it holds |
|---|---|
| `app.ts` / `server.ts` | Express app (also the Vercel entrypoint; strips a leading `/api`) / local listen. Deployed as the `api` service of the root `vercel.json` (services: `/api/*` → api, rest → web; cron daily for Hobby, set `* * * * *` on Pro; region sin1) |
| `config/env.ts` | **All** env vars, typed. Add new ones here and to `.env.example` |
| `routes/index.ts` | Every route in one file. **Order matters**: fixed paths before `/:param` (`/order/me`, `/order/bulk-status`, `/payment/:provider/callback` before `/payment/:provider/:orderId`) |
| `controllers/auth` | sign-up/in/out, refresh (httpOnly `SameSite=Strict` cookie `nm_refresh`; the token carries a fingerprint of the password hash, so a password change or reset signs out every device), verify-email, reset password. Email confirmation is enforced only when `REQUIRE_EMAIL_VERIFICATION` (default: on iff `SMTP_HOST` set); otherwise sign-up creates verified users. `POST /auth/google`: "Sign in with Google" (ID token checked against Google's keys in `lib/google.ts`; signs in the account with that email or creates one with a random password and empty phone; off without `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, which the API and web both read). Exports `phoneSchema`, `publicUser` |
| `controllers/catalog` | Category (tree via parentId, cycle check), Brand, Banner CRUD |
| `controllers/product` | list (filters, facets, `ids`, admin `includeInactive`/`lowStock`), detail by slug **or** UUID + `similar`, CRUD |
| `controllers/order` | create, admin list, `/me`, detail (never the payment payload; admins get each payment's `error` and failed/manual `refund` via `paymentIssues`), PATCH status (admin) or cancel (owner), bulk-status |
| `controllers/payment` | methods, create, callback (a provider's `callbackReply`, e.g. QPay's `SUCCESS`, is sent even on errors), check (page polling; `?manual=1` = the customer's "Төлбөр шалгах" button), report, `POST /payment/refunded/:paymentId` (admin marks a hand-made refund done → REFUNDED; route sits before `/:provider/:orderId`) |
| `controllers/loan` | lenders' terms (`/loan/offers`: public list, admin CRUD) and loan requests (`/loan/requests`: public create, admin list/status/delete; `/:id/register` decrypts one register number and logs who looked) |
| `controllers/misc` | wishlist, dashboard summary, cron cancel-expired (Bearer CRON_SECRET), Cloudinary upload signature |
| `services/order.service` | createOrder, cancelPendingOrder, cancelOrder, updateOrderStatus, cancelExpiredOrders |
| `services/payment.service` | createPayment, processPaidPayment, refundPayment, checkOrderPayments (`final` cron / `poll` page / `manual` button), handleCallback, availableMethods |
| `services/pricing.ts` | `priceCart`: the only place a cart is priced (bundle discounts split a line by percent); used by `POST /order/quote` and createOrder |
| `services/order-access.ts` | `orderActor(req)` + `assertOrderAccess`: admin, owner, or guest with the order's signed `X-Order-Key` |
| `services/expiry.ts` | `sweepBeforeStock` middleware (product list/detail, order create): at most once a minute per instance, cancels up to 10 expired unpaid orders after a final provider check, so stock returns even when the cron runs only daily |
| `services/stock.ts` | reserveStock / releaseStock (conditional updates), InsufficientStockError |
| `payments/` | `types.ts` (PaymentProvider interface, fetchJson, `ProviderError` (`reason` is the admin-facing text, `message` adds the `qpay: ` prefix for logs; `status`), `ManualRefundRequired` (message = Mongolian instruction for the admin), TokenCache: tokens live in the `ProviderToken` table so all instances share one, falls back to memory if the DB fails), `qpay.ts` (production API unless `QPAY_BASE_URL`; retries once on 401 with a new token), `qpay-errors.ts` (QPay's error keys → Mongolian text, generated from the spec's `error_message` sheet; `qpayFetch` applies it), `storepay.ts`, `pocket.ts`, `index.ts` (registry). Each provider has a `kind`: `direct` (QPay), `split` (Storepay), `loan` (Pocket Zero); the web groups methods by it (`isSplit`/`isLoan` in `lib/installment.ts`) |
| `lib/` | `prisma.ts` (client + re-exports generated types), `http.ts` (HttpError helpers, `parse(zodSchema, data)`, `pageParams`, `paged`), `tokens.ts` (JWTs), `mailer.ts` (logs instead of sending when SMTP_HOST unset), `slug.ts` (Cyrillic→Latin), `logger.ts` (JSON logs by area), `rate-limit.ts` (in-memory per-IP limits on sign-in/up, email, order and payment creation; per instance on Vercel), `format.ts` (MNT, Ulaanbaatar day/month start) |
| `middlewares/` | `auth.ts` (`authenticate`, `optionalAuth`, `requireAdmin` array, `isAdmin(req)`, `currentUser(req)`), `error.ts` (HttpError/Zod→400/Prisma P2002→409, P2025→404, P2003→409) |

### Invariants: don't break these
- **Money is whole tögrög `Int`.** `Product.finalPrice` must equal `salePrice ?? price`; create/update set it, and filters and sorts use it.
- **Stock** changes only through `reserveStock`/`releaseStock` (`updateMany where stock >= qty`). Reservation happens inside the order-creation transaction.
- **Order status changes are conditional** (`updateMany where status = X`). Fulfilment only moves forward: PAID→PROCESSING→SHIPPED→DELIVERED. Only payments set PAID; CANCELED goes through `cancelOrder` (returns stock exactly once; refunds paid orders).
- **Payments:** a callback only identifies the payment (`?paymentId=` in the callback URL); the provider's `checkPayment` is the source of truth. `processPaidPayment` is idempotent: it moves the payment row to PAID once. A late payment reopens a canceled order if stock allows; otherwise, or on a double payment, it refunds or flags for manual refund (`payload.refund.ok=false`, shown in the report's `needsRefund`).
- **Security:** JWTs are verified with `algorithms: ["HS256"]` only. Security headers: pages get CSP/X-Frame-Options/nosniff/COOP from `web/next.config.ts` `headers()` (add any new third-party script, API or iframe host to the CSP there); API responses get theirs in `app.ts` (`no-store` on authenticated and `/auth` responses). Links from admins or providers must pass `linkOrUrl` (API) or `safeAppLink` (bank links); post-login redirects go through `safeNext` (same-origin check, not a prefix check).
- **Abuse limits:** an account may hold at most 3 unpaid, unexpired orders (they reserve stock). A callback asks the provider at most once per 10 s per payment (`payload.callbackAt`, claimed atomically via `updatedAt`), but always replies `SUCCESS`.
- `Order.expiresAt`: base `ORDER_PAYMENT_TIMEOUT_MINUTES`, extended by a provider's `waitMinutes` when that method is chosen. The cron re-checks providers before canceling.
- `Order.deliveryAddress` is text composed by `formatAddress` (city, district, khoroo, building, entrance, floor, apartment, door code, recipient, note). Each provider exposes `plans` (`[{count, label}]`; Storepay's from `STOREPAY_PLANS`, Pocket's from `POCKET_INSTALLMENTS`, unset = none shown until Pocket confirms the number) via `GET /payment/methods`; the web reads them through `lib/installment.ts`.
- **QPay rules** (QPay's spec "2026.3.17 V2 API with Ebarimt 3.0" xlsx and merchant email; production credentials verified: token, invoice, check, cancel):
    - One token per validity period (`expires_in` is a Unix timestamp, ~24 h); a new token may invalidate the old one, so instances share it via `ProviderToken`.
    - No constant checking ("Cron Job ашиглан гүйлгээ байнга шалгахыг хориглоно"): QPay has `pollStatus: false`, so the order page's poll never calls it. QPay is asked on its callback, on the customer's button (at most once per 30 s per payment, `payload.checkedAt`) and in the cron's final check before an order expires.
    - The callback is a GET with `&qpay_payment_id=` appended; reply exactly HTTP 200 `SUCCESS`, nothing else.
    - `sender_invoice_no` is unique, letters and digits only (retries are `NM…R2`).
    - API refunds work for CARD payments only; P2P (bank app) payments go to the manual-refund list.
    - E-barimt is not built: it needs QPay to activate it, a separate VAT invoice code, `district_code`, and a GS1 classification code per product.
- **Storepay** follows its merchant API guide v3.0 (2025, a PDF Storepay sends merchants): token from `merchant-uaa/oauth/token` (the account sheet's App username/password in the URL, Basic username/password in the header; 2 h), invoice `POST /merchant/loan` with `requestId` = our payment id, `loan/check/{invoice}` value true = paid, `loan/checkRequest/{requestId}` when the invoice call's answer was lost, callback = our URL plus `id=<invoice>`. Refund = a `loanChange` type 2 request, then `ManualRefundRequired` until Storepay approves. Its API has no limit check. A refusal's `msgList` text reaches the customer (`ProviderError.customerMessage` → `public.notice`). Logo guide: never "зээл" wording, never in one block with lenders (PaymentOptions has a separate lease/loan card), plans are not monthly, so no "сард" for them. Not yet run against the real API.
- **Pocket Zero** follows Pocket's "Ecommerce Pocket Payment Gateway" v2.0.3.1 document: client_credentials token (10 min; `/realms/…`, falling back to `/auth/realms/…` on a 404), `generate-invoice` type ZERO with `orderNumber` = our payment id without hyphens (32 chars, so a webhook or a lost answer leads back to it), check by `invoice-id` or `order-number`. Only state `paid` is paid; `cancelled`/`rejected` fail; `processing`/`processed`/`unsuccess` stay pending. The webhook is merchant-wide (`/pg/config`, set on first use) and posts `{invoiceId, invoiceState, orderNumber}`. Terminal from `POCKET_TERMINAL_ID` or the only active one (Neo Mall's production account has three, so it must be set). Pocket stores the order number upper-cased; lookups ignore case. Its 400s carry `message` (Mongolian ones reach the customer as `notice`) or `detail`. `GET /pg/config` answers the current webhook as `host` ("*" = none); it is written only when different. No refund API: `refund()` throws `ManualRefundRequired`. It is credit: listed with loans, never in one block with Storepay. Run against Pocket's staging (invoice, checks, errors; the shared staging merchant's webhook must not be changed: `POCKET_SET_WEBHOOK=false` there) and production read-only (token, terminals); no real payment yet.

- **Variants:** products with the same `variantGroup` are one model (unique color+storage inside the group); each is a normal product with its own price, stock, slug. Public lists return one card per group (cheapest in stock, `variantCount`) via `collapseVariants`; `ids`, `variants=all` and admin lists return every product. Names shown or stored for a variant go through `fullName` (`api/src/lib/variants.ts`, same rule in `web/src/lib/variants.ts`).
- **Bundles:** `BundleItem` rows are copied to every variant of the main product's group; one main unit discounts one unit of each accessory. Never compute the discount in the browser for a total: use `useQuote`.
- **Guest orders** have `userId` null. Use `authenticateOrGuest` on routes guests may use (an expired token must stay a 401, not become a guest). The key is a JWT with purpose `order`; the browser keeps it in `stores/guest-orders.ts` and `lib/api.ts` adds the header. Guests: 5 orders/30 min per IP, 3 open orders per phone.
- **Loan requests** store the register number AES-256-GCM encrypted (`lib/crypto.ts`, `LOAN_DATA_KEY`). Never log it or return it in a list.
- **Never put `.default()` in a schema that is also used with `.partial()`:** zod applies it on PATCH (a stock-only save once wiped images and specs).

### Backend conventions
- Validate input with zod v4 (`z.uuid()`, `z.email()`) through `parse()`. Error messages are in **Mongolian**.
- Express 5 forwards async errors on its own; just `throw` HttpError. `req.body` is undefined when there is no JSON body.
- Prisma 7: generator `prisma-client`, `moduleFormat = "cjs"`, adapter `@prisma/adapter-pg`. Import models, enums and `Prisma` from `../lib/prisma`, not from `@prisma/client`.

## Data model (prisma/schema.prisma)
User(role USER|ADMIN, isVerified) · WishlistItem(userId+productId PK) · Category(slug, parentId self-tree, image) · Brand(slug, logo) · Product(slug, model, price, salePrice, finalPrice, stock, images[], specs Json `[{label,value}]`, warrantyMonths, isActive) · Banner(title, image, link, sortOrder, isActive) · Order(orderNumber `NMyymmdd######`, totalPrice incl. deliveryFee, deliveryType, deliveryAddress text, phoneNumber, status, expiresAt, paidAt, canceledAt) · OrderItem(productId nullable SetNull, name/image/price snapshot) · Payment(method, providerRef unique per method, amount, fee, status PENDING|PAID|FAILED|EXPIRED|REFUNDED, payload Json {public, create, lastCheck, providerPaymentId, refund}) · ProviderToken(key `<provider>:<client id>@<base url>`, token, expiresAt).

To change the schema, edit `schema.prisma`, then run `npm run db:migrate -- --name <change>`, and commit the migration.

## Web (web/src)

| Path | What it holds |
|---|---|
| `app/layout.tsx` | Inter (latin+cyrillic+cyrillic-ext), `<AuthInit/>`, Toaster |
| `app/(shop)/` | Layout follows pc-mall.mn's structure (own branding): layout (Header+Footer+CartDrawer+CompareBar, gray-50 bg), `page` (home, ISR 60s: full-width banner shown uncropped, loan banner, service strip, sale/new rows, one row per top category), `products` (listing, SSR, breadcrumb + subcategory chips), `products/[slug]` (detail: price box, VariantPicker, PaymentOptions aside: a payment card with logos and per-payment amounts, and a separate lease/loan card, BundleBox, tabs, JSON-LD, OG), `compare` (spec table, diff-only), `loan` (loan request form, `?product=<slug>&offer=<id>`), `help` (delivery/payment/instalments, reads `/payment/methods`), `cart`, `checkout` (guests allowed; 3 steps: delivery+recipient → payment → review+terms), `orders/[orderId]` (payment panel + polling), `account`, `account/orders`, `wishlist` |
| `app/(auth)/` | signin (`?next=`, `?verified=`), signup, forgot-password, reset-password |
| `app/admin/` | dashboard, products (list/new/[id]), inventory, categories, brands, banners, orders (bulk, [id]), loans (requests + lenders' terms), payments report, users. Guarded by `AdminShell` → `RequireAuth admin` |
| `lib/api.ts` | **Browser** axios (`baseURL "/api"`, Bearer from auth store, single-flight refresh on 401), `errorMessage(e)` |
| `lib/server-api.ts` | **Server** `apiGet<T>(path, revalidate)`: hits `API_URL` directly, null on 404, throws otherwise; `getPaymentConfig()` (never throws) |
| `lib/site.ts` | `SITE` hotline/email/address/location (short, top bar)/hours/delivery note; the hours are still a **placeholder** (email confirmed by the store) |
| `lib/installment.ts` | `plansOf`/`isSplit`, `installmentOffers`/`bestInstallment(price, methods)`, `smallestPayment`: the amount of one payment from each method's `plans` + min/max |
| `lib/loan.ts` / `use-quote.ts` | annuity estimate of a lease payment; cart priced by the API |
| `lib/types.ts` / `format.ts` / `validation.ts` | shared types; `formatPrice` (2,499,000₮), status/method labels & colors, `UB_DISTRICTS`; Yup `phone/email/password` |
| `lib/image-loader.ts` | next/image custom loader (Cloudinary `f_auto,q_auto,w_`) |
| `stores/auth.ts` | zustand: user, accessToken (in memory only), status loading/authenticated/guest |
| `stores/cart.ts` | zustand persist `neomall-cart`: add (clamps to stock), setQuantity, remove, sync(products) |
| `stores/compare.ts` / `wishlist.ts` / `ui.ts` | compare list (persist `neomall-compare`, max 4); wishlist ids loaded once by `AuthInit` (heart buttons read it, no per-card fetch); `cartOpen` for the drawer |
| `assets/` | images imported by components, so their URL changes with the file (`logo.png`: the wordmark; `qpay.png`, `storepay.png`: shown by PaymentOptions; `pocket-zero.png`: Pocket's wordmark, shown wide in place of icon and label) |
| `components/` | `layout/` Header (server, fetches categories) → HeaderBar (client: top bar, address ticker, BrandMenu, category row with dropdowns, icon actions), CategoryIcon (icon from category name); `cart/` CartDrawer; `compare/` CompareBar; `product/` ProductCard (+ StockState, ProductGrid, ProductRow; pass `methods` for the monthly amount; usable in client trees), Filters+SortSelect+ActiveFilters, Gallery (lightbox), ProductTabs, BuyBox, WishlistButton/CompareButton (`variant` box|icon); `order/` PaymentPanel, StatusTimeline; `admin/` AdminShell (+ shared class strings `btnPrimary`, `input`, `th`, `td`), ProductForm, ImageUploader (signed upload or URL), EntityDialog, SalesChart; `forms/` Field (Formik-bound), SubmitButton; `common/` Price, Pager, StatusBadge, RequireAuth, EmptyState, Logo; `ui/` shadcn |

### Frontend conventions
- Browser → API always goes through the `next.config.ts` rewrite `/api/:path*` → `API_URL` (keeps the refresh cookie first-party). Never call the API origin from the browser.
- Forms use Formik + Yup with `<Field>`. UI text is Mongolian. Show prices with `formatPrice`.
- Next 16 (Turbopack is the default bundler): `params`/`searchParams` are Promises (`await` in server components, `use()` in client ones).
- Read persisted zustand state only when `useMounted()` (`lib/use-mounted.ts`, a `useSyncExternalStore` flag) is true, to avoid hydration mismatch. Don't set a mounted flag with `setState` in an effect: the lint rule `react-hooks/set-state-in-effect` rejects it.
- Brand colors (from the logo): green `--primary` #71BF45 with **black** `--primary-foreground` #030708 (white on this green is 2.3:1, fails WCAG). Green text/links use `text-primary-ink` (#3A7D22, 5.1:1), never `text-primary`. Logo: the store's artwork (`assets/logo.png`, horizontal black lockup, trimmed) shown by `common/Logo.tsx`; its "o" is the site icon (`app/icon.png`, `apple-icon.png` on white, `favicon.ico`). The store also has white and stacked versions for dark backgrounds. The admin chart bar is still `#2563eb` (validated with the dataviz script).
- Keep globals.css rules inside `@layer`: an unlayered `* { margin: 0 }` once overrode every `m*-` utility (no centring, no gaps). Body uses `overflow-x: clip` (not hidden) so sticky headers work.
- An effect must not return a value: `useEffect(() => window.scrollTo(...))` returns a Promise in current Chrome and React errors. Use braces.
- Buttons that swap between `type="button"` and `type="submit"` in one spot need distinct `key`s, or the click submits the form.

## Gotchas
- macOS is case-insensitive but Vercel isn't. Keep route folders lowercase and check `git ls-files` casing after renames.
- The browser never sees `DELIVERY_FEE`/BNPL limits from env; it reads them from `GET /payment/methods`.
- Per-minute Vercel Cron needs the Pro plan.
- Code must typecheck on the pinned TS 5 and on the editor's TS 6/7: `api/tsconfig.json` uses `module`/`moduleResolution` `node16` (node10 is deprecated), and `web/src/css.d.ts` declares `*.css` for the global stylesheet import.
- `web/.env` `API_URL` must be the API's port (4000 locally). The `/api` proxy target is read when the dev server starts, so restart it after changing this.
- Old secrets (Mongo password, JWT secret) remain in git history. They've been flagged to the user for rotation.
