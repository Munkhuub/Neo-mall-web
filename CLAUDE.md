# Neo Mall: project map for Claude

Neo Mall is an electronics e-commerce site. The spec is the Mongolian TDD; README.md covers setup, deployment and the departures from the TDD.
Read this file first. Open source files only when you are about to change them.

## Layout

```
food/       Next.js 15 storefront + /admin (port 3000)
food-api/   Express 5 API, Prisma 7, PostgreSQL (port 4000)
```
The folder names are legacy (this repo was a food app). Don't rename them: the Vercel projects point at them.

## Commands

```bash
# food-api
npm run dev            # tsx watch src/server.ts
npm run typecheck      # tsc --noEmit (TypeScript pinned to 5.x; TS 7 breaks @vercel/node)
npm run db:migrate     # prisma migrate dev  (prisma.config.ts reads DATABASE_URL_UNPOOLED ?? DIRECT_URL ?? DATABASE_URL)
npx neon@latest env pull   # refresh Neon vars in .env (project linked via .neon + neon.ts; neon CLI is not installed globally)
npm run db:seed        # prisma/seed.ts: categories, brands, 18 products, banners, admin from ADMIN_EMAIL/PASSWORD
npx prisma generate    # → src/generated/prisma (gitignored; postinstall runs it)

# food
npm run dev | npm run build     # build needs API_URL; home/header degrade to empty if the API is down
npx tsc --noEmit && npx next lint
```

There are no automated tests. To verify a change, start a throwaway Postgres (Homebrew `postgresql@15`; needs `LC_ALL=en_US.UTF-8`) in the scratchpad on a spare port, run migrate and seed, then curl the API. Payment logic can be tested by calling `processPaidPayment(paymentId, {status:"PAID", raw:{}})` from a tsx script.

## API (food-api/src)

| Path | What it holds |
|---|---|
| `app.ts` / `server.ts` / `../api/index.ts` | Express app / local listen / Vercel entry (vercel.json rewrites all to /api, cron every minute, region sin1) |
| `config/env.ts` | **All** env vars, typed. Add new ones here and to `.env.example` |
| `routes/index.ts` | Every route in one file. **Order matters**: fixed paths before `/:param` (`/order/me`, `/order/bulk-status`, `/payment/:provider/callback` before `/payment/:provider/:orderId`) |
| `controllers/auth` | sign-up/in/out, refresh (httpOnly cookie `nm_refresh`), verify-email, reset password. Exports `phoneSchema`, `publicUser` |
| `controllers/catalog` | Category (tree via parentId, cycle check), Brand, Banner CRUD |
| `controllers/product` | list (filters, facets, `ids`, admin `includeInactive`/`lowStock`), detail by slug **or** UUID + `similar`, CRUD |
| `controllers/order` | create, admin list, `/me`, detail, PATCH status (admin) or cancel (owner), bulk-status |
| `controllers/payment` | methods, create, callback, check (polling), storepay limit, report |
| `controllers/misc` | wishlist, dashboard summary, cron cancel-expired (Bearer CRON_SECRET), Cloudinary upload signature |
| `services/order.service` | createOrder, cancelPendingOrder, cancelOrder, updateOrderStatus, cancelExpiredOrders |
| `services/payment.service` | createPayment, processPaidPayment, refundPayment, checkOrderPayments, handleCallback, availableMethods |
| `services/stock.ts` | reserveStock / releaseStock (conditional updates), InsufficientStockError |
| `payments/` | `types.ts` (PaymentProvider interface, fetchJson, TokenCache), `qpay.ts`, `storepay.ts`, `pocket.ts`, `index.ts` (registry) |
| `lib/` | `prisma.ts` (client + re-exports generated types), `http.ts` (HttpError helpers, `parse(zodSchema, data)`, `pageParams`, `paged`), `tokens.ts` (JWTs), `mailer.ts` (logs instead of sending when SMTP_HOST unset), `slug.ts` (Cyrillic→Latin), `logger.ts` (JSON logs by area), `format.ts` (MNT, Ulaanbaatar day/month start) |
| `middlewares/` | `auth.ts` (`authenticate`, `optionalAuth`, `requireAdmin` array, `isAdmin(req)`, `currentUser(req)`), `error.ts` (HttpError/Zod→400/Prisma P2002→409, P2025→404, P2003→409) |

### Invariants: don't break these
- **Money is whole tögrög `Int`.** `Product.finalPrice` must equal `salePrice ?? price`; create/update set it, and filters and sorts use it.
- **Stock** changes only through `reserveStock`/`releaseStock` (`updateMany where stock >= qty`). Reservation happens inside the order-creation transaction.
- **Order status changes are conditional** (`updateMany where status = X`). Fulfilment only moves forward: PAID→PROCESSING→SHIPPED→DELIVERED. Only payments set PAID; CANCELED goes through `cancelOrder` (returns stock exactly once; refunds paid orders).
- **Payments:** a callback only identifies the payment (`?paymentId=` in the callback URL); the provider's `checkPayment` is the source of truth. `processPaidPayment` is idempotent: it moves the payment row to PAID once. A late payment reopens a canceled order if stock allows; otherwise, or on a double payment, it refunds or flags for manual refund (`payload.refund.ok=false`, shown in the report's `needsRefund`).
- `Order.expiresAt`: base `ORDER_PAYMENT_TIMEOUT_MINUTES`, extended by a provider's `waitMinutes` when that method is chosen. The cron re-checks providers before canceling.
- **StorePay/Pocket adapters are unverified** (no public docs; based on Go SDKs). StorePay `loan/check` value true = paid; Pocket states come from env. Both `refund()` throw `ManualRefundRequired`.

### Backend conventions
- Validate input with zod v4 (`z.uuid()`, `z.email()`) through `parse()`. Error messages are in **Mongolian**.
- Express 5 forwards async errors on its own; just `throw` HttpError. `req.body` is undefined when there is no JSON body.
- Prisma 7: generator `prisma-client`, `moduleFormat = "cjs"`, adapter `@prisma/adapter-pg`. Import models, enums and `Prisma` from `../lib/prisma`, not from `@prisma/client`.

## Data model (prisma/schema.prisma)
User(role USER|ADMIN, isVerified) · WishlistItem(userId+productId PK) · Category(slug, parentId self-tree, image) · Brand(slug, logo) · Product(slug, model, price, salePrice, finalPrice, stock, images[], specs Json `[{label,value}]`, warrantyMonths, isActive) · Banner(title, image, link, sortOrder, isActive) · Order(orderNumber `NMyymmdd######`, totalPrice incl. deliveryFee, deliveryType, deliveryAddress text, phoneNumber, status, expiresAt, paidAt, canceledAt) · OrderItem(productId nullable SetNull, name/image/price snapshot) · Payment(method, providerRef unique per method, amount, fee, status PENDING|PAID|FAILED|EXPIRED|REFUNDED, payload Json {public, create, lastCheck, providerPaymentId, refund}).

To change the schema, edit `schema.prisma`, then run `npm run db:migrate -- --name <change>`, and commit the migration.

## Web (food/src)

| Path | What it holds |
|---|---|
| `app/layout.tsx` | Inter (latin+cyrillic+cyrillic-ext), `<AuthInit/>`, Toaster |
| `app/(shop)/` | layout (Header+Footer), `page` (home, ISR 60s), `products` (listing, SSR, searchParams→API), `products/[slug]` (detail, JSON-LD, OG), `cart`, `checkout`, `orders/[orderId]` (payment panel + polling), `account`, `account/orders`, `wishlist` |
| `app/(auth)/` | signin (`?next=`, `?verified=`), signup, forgot-password, reset-password |
| `app/admin/` | dashboard, products (list/new/[id]), inventory, categories, brands, banners, orders (bulk, [id]), payments report, users. Guarded by `AdminShell` → `RequireAuth admin` |
| `lib/api.ts` | **Browser** axios (`baseURL "/api"`, Bearer from auth store, single-flight refresh on 401), `errorMessage(e)` |
| `lib/server-api.ts` | **Server** `apiGet<T>(path, revalidate)`: hits `API_URL` directly, null on 404, throws otherwise |
| `lib/types.ts` / `format.ts` / `validation.ts` | shared types; `formatPrice` (2,499,000₮), status/method labels & colors, `UB_DISTRICTS`; Yup `phone/email/password` |
| `lib/image-loader.ts` | next/image custom loader (Cloudinary `f_auto,q_auto,w_`) |
| `stores/auth.ts` | zustand: user, accessToken (in memory only), status loading/authenticated/guest |
| `stores/cart.ts` | zustand persist `neomall-cart`: add (clamps to stock), setQuantity, remove, sync(products) |
| `components/` | `layout/` Header (server, fetches categories) → HeaderBar (client); `product/` ProductCard/Grid, Filters+SortSelect+ActiveFilters, Gallery, BuyBox, WishlistButton; `order/` PaymentPanel, StatusTimeline; `admin/` AdminShell (+ shared class strings `btnPrimary`, `input`, `th`, `td`), ProductForm, ImageUploader (signed upload or URL), EntityDialog, SalesChart; `forms/` Field (Formik-bound), SubmitButton; `common/` Price, Pager, StatusBadge, RequireAuth, EmptyState, Logo; `ui/` shadcn |

### Frontend conventions
- Browser → API always goes through the `next.config.ts` rewrite `/api/:path*` → `API_URL` (keeps the refresh cookie first-party). Never call the API origin from the browser.
- Forms use Formik + Yup with `<Field>`. UI text is Mongolian. Show prices with `formatPrice`.
- Next 15: `params`/`searchParams` are Promises (`await` in server components, `use()` in client ones).
- Read persisted zustand state after mount (`mounted` flag) to avoid hydration mismatch.
- The primary color is blue (`--primary` in globals.css); the chart bar color `#2563eb` passed the dataviz validator.

## Gotchas
- macOS is case-insensitive but Vercel isn't. Keep route folders lowercase and check `git ls-files` casing after renames.
- The browser never sees `DELIVERY_FEE`/BNPL limits from env; it reads them from `GET /payment/methods`.
- Per-minute Vercel Cron needs the Pro plan.
- Old secrets (Mongo password, JWT secret) remain in git history. They've been flagged to the user for rotation.
