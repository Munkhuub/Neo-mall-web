-- CreateEnum
CREATE TYPE "LoanRequestStatus" AS ENUM ('NEW', 'CONTACTED', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "contactEmail" TEXT,
ADD COLUMN     "contactName" TEXT,
ALTER COLUMN "userId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "discountPercent" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "color" TEXT,
ADD COLUMN     "storage" TEXT,
ADD COLUMN     "variantGroup" TEXT;

-- CreateTable
CREATE TABLE "BundleItem" (
    "productId" UUID NOT NULL,
    "accessoryId" UUID NOT NULL,
    "discountPercent" INTEGER NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "BundleItem_pkey" PRIMARY KEY ("productId","accessoryId")
);

-- CreateTable
CREATE TABLE "LoanOffer" (
    "id" UUID NOT NULL,
    "lender" TEXT NOT NULL,
    "logo" TEXT,
    "months" INTEGER NOT NULL,
    "monthlyRateBp" INTEGER NOT NULL,
    "downPaymentPercent" INTEGER NOT NULL DEFAULT 0,
    "minAmount" INTEGER NOT NULL DEFAULT 0,
    "maxAmount" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LoanOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LoanRequest" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "registerEncrypted" TEXT NOT NULL,
    "productText" TEXT NOT NULL,
    "productId" UUID,
    "offerId" UUID,
    "status" "LoanRequestStatus" NOT NULL DEFAULT 'NEW',
    "adminNote" TEXT,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LoanRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BundleItem_accessoryId_idx" ON "BundleItem"("accessoryId");

-- CreateIndex
CREATE INDEX "LoanRequest_status_createdAt_idx" ON "LoanRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Product_variantGroup_idx" ON "Product"("variantGroup");

-- AddForeignKey
ALTER TABLE "BundleItem" ADD CONSTRAINT "BundleItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BundleItem" ADD CONSTRAINT "BundleItem_accessoryId_fkey" FOREIGN KEY ("accessoryId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanRequest" ADD CONSTRAINT "LoanRequest_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LoanRequest" ADD CONSTRAINT "LoanRequest_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "LoanOffer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
