import { Router } from "express";
import * as auth from "../controllers/auth.controller";
import * as catalog from "../controllers/catalog.controller";
import * as misc from "../controllers/misc.controller";
import * as order from "../controllers/order.controller";
import * as payment from "../controllers/payment.controller";
import * as product from "../controllers/product.controller";
import * as user from "../controllers/user.controller";
import { rateLimit } from "../lib/rate-limit";
import { authenticate, optionalAuth, requireAdmin } from "../middlewares/auth";
import { sweepBeforeStock } from "../services/expiry";

const MIN = 60_000;

const authRouter = Router()
  .get("/refresh", auth.refresh)
  .post("/sign-in", rateLimit("sign-in", 10, 15 * MIN), auth.signIn)
  .post("/sign-up", rateLimit("sign-up", 5, 60 * MIN), auth.signUp)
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
  .post("/", rateLimit("order", 10, 10 * MIN), authenticate, sweepBeforeStock, order.createOrder)
  .get("/", requireAdmin, order.listOrders)
  .get("/me", authenticate, order.listMyOrders)
  .patch("/bulk-status", requireAdmin, order.bulkStatus)
  .get("/:orderId", authenticate, order.getOrder)
  .patch("/:orderId", authenticate, order.patchOrder);

// Callback and fixed paths must come before /:provider/:orderId.
const paymentRouter = Router()
  .get("/methods", payment.getMethods)
  .get("/report", requireAdmin, payment.paymentReport)
  .get("/storepay/limit", authenticate, payment.storepayLimit)
  .get("/check/:orderId", authenticate, payment.checkPayment)
  .get("/:provider/callback", payment.paymentCallback)
  .post("/:provider/callback", payment.paymentCallback)
  .post("/refunded/:paymentId", requireAdmin, payment.markRefunded)
  .post("/:provider/:orderId", rateLimit("payment", 20, 10 * MIN), authenticate, payment.createPayment);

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
  .get("/dashboard/summary", requireAdmin, misc.dashboardSummary)
  .post("/upload/signature", requireAdmin, misc.uploadSignature)
  .get("/internal/cancel-expired-orders", misc.cronCancelExpired);
