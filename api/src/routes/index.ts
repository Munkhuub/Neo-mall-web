import { Router, type RequestHandler } from "express";
import * as auth from "../controllers/auth.controller";
import * as catalog from "../controllers/catalog.controller";
import * as loan from "../controllers/loan.controller";
import * as misc from "../controllers/misc.controller";
import * as order from "../controllers/order.controller";
import * as payment from "../controllers/payment.controller";
import * as product from "../controllers/product.controller";
import * as user from "../controllers/user.controller";
import { rateLimit } from "../lib/rate-limit";
import { authenticate, authenticateOrGuest, optionalAuth, requireAdmin } from "../middlewares/auth";
import { sweepBeforeStock } from "../services/expiry";

const MIN = 60_000;

/** Guests have no account to hold to a limit, and their unpaid orders reserve stock: a stricter per-IP limit. */
const guestOrderLimit = rateLimit("guest-order", 5, 30 * MIN);
const limitGuests: RequestHandler = (req, res, next) => (req.user ? next() : guestOrderLimit(req, res, next));

const authRouter = Router()
  .get("/refresh", auth.refresh)
  .post("/sign-in", rateLimit("sign-in", 10, 15 * MIN), auth.signIn)
  .post("/sign-up", rateLimit("sign-up", 5, 60 * MIN), auth.signUp)
  .post("/google", rateLimit("sign-in", 10, 15 * MIN), auth.googleSignIn)
  .post("/sign-out", auth.signOut)
  .post("/resend-verification", rateLimit("email", 5, 60 * MIN), auth.resendVerification)
  .get("/verify-email", auth.verifyEmail)
  .post("/reset-password-request", rateLimit("email", 5, 60 * MIN), auth.resetPasswordRequest)
  .get("/verify-reset-password-request", auth.verifyResetPasswordRequest)
  .post("/reset-password", rateLimit("reset-password", 10, 15 * MIN), auth.resetPassword);

const userRouter = Router()
  .get("/me", authenticate, user.getMe)
  .patch("/me", authenticate, user.updateMe)
  .get("/", requireAdmin, user.listUsers);

const categoryRouter = Router()
  .get("/", catalog.listCategories)
  .post("/", requireAdmin, catalog.createCategory)
  .patch("/:categoryId", requireAdmin, catalog.updateCategory)
  .delete("/:categoryId", requireAdmin, catalog.deleteCategory);

const brandRouter = Router()
  .get("/", catalog.listBrands)
  .post("/", requireAdmin, catalog.createBrand)
  .patch("/:brandId", requireAdmin, catalog.updateBrand)
  .delete("/:brandId", requireAdmin, catalog.deleteBrand);

const bannerRouter = Router()
  .get("/", optionalAuth, catalog.listBanners)
  .post("/", requireAdmin, catalog.createBanner)
  .patch("/:bannerId", requireAdmin, catalog.updateBanner)
  .delete("/:bannerId", requireAdmin, catalog.deleteBanner);

const productRouter = Router()
  .get("/", sweepBeforeStock, optionalAuth, product.listProducts)
  .get("/:slug", sweepBeforeStock, optionalAuth, product.getProduct)
  .post("/", requireAdmin, product.createProduct)
  .patch("/:productId", requireAdmin, product.updateProduct)
  .delete("/:productId", requireAdmin, product.deleteProduct);

// Fixed paths must come before /:orderId.
const orderRouter = Router()
  .post("/", rateLimit("order", 10, 10 * MIN), authenticateOrGuest, limitGuests, sweepBeforeStock, order.createOrder)
  .post("/quote", rateLimit("quote", 120, MIN), order.quote)
  .get("/", requireAdmin, order.listOrders)
  .get("/me", authenticate, order.listMyOrders)
  .patch("/bulk-status", requireAdmin, order.bulkStatus)
  .get("/:orderId", authenticateOrGuest, order.getOrder)
  .patch("/:orderId", authenticateOrGuest, order.patchOrder);

// Callback and fixed paths must come before /:provider/:orderId.
const paymentRouter = Router()
  .get("/methods", payment.getMethods)
  .get("/report", requireAdmin, payment.paymentReport)
  .get("/check/:orderId", authenticateOrGuest, payment.checkPayment)
  .get("/:provider/callback", payment.paymentCallback)
  .post("/:provider/callback", payment.paymentCallback)
  .post("/refunded/:paymentId", requireAdmin, payment.markRefunded)
  .post("/:provider/:orderId", rateLimit("payment", 20, 10 * MIN), authenticateOrGuest, payment.createPayment);

const loanRouter = Router()
  .get("/offers", optionalAuth, loan.listOffers)
  .post("/offers", requireAdmin, loan.createOffer)
  .patch("/offers/:offerId", requireAdmin, loan.updateOffer)
  .delete("/offers/:offerId", requireAdmin, loan.deleteOffer)
  .post("/requests", rateLimit("loan", 5, 60 * MIN), loan.createRequest)
  .get("/requests", requireAdmin, loan.listRequests)
  .get("/requests/:requestId/register", requireAdmin, loan.revealRegister)
  .patch("/requests/:requestId", requireAdmin, loan.updateRequest)
  .delete("/requests/:requestId", requireAdmin, loan.deleteRequest);

const wishlistRouter = Router()
  .use(authenticate)
  .get("/", misc.getWishlist)
  .post("/:productId", misc.addToWishlist)
  .delete("/:productId", misc.removeFromWishlist);

export const routes = Router()
  .use("/auth", authRouter)
  .use("/user", userRouter)
  .use("/category", categoryRouter)
  .use("/brand", brandRouter)
  .use("/banner", bannerRouter)
  .use("/product", productRouter)
  .use("/order", orderRouter)
  .use("/payment", paymentRouter)
  .use("/wishlist", wishlistRouter)
  .use("/loan", loanRouter)
  .get("/dashboard/summary", requireAdmin, misc.dashboardSummary)
  .post("/upload/signature", requireAdmin, misc.uploadSignature)
  .get("/internal/cancel-expired-orders", misc.cronCancelExpired);
