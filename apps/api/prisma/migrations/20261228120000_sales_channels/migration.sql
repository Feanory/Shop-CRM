-- CreateEnum
CREATE TYPE "SalesChannel" AS ENUM ('INSTAGRAM', 'HOROSHOP');

-- CreateTable
CREATE TABLE "ChannelSurcharge" (
    "channel" "SalesChannel" NOT NULL,
    "percent" DECIMAL(5,2) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChannelSurcharge_pkey" PRIMARY KEY ("channel")
);

-- AlterTable: existing sales have no channel ("Not specified").
ALTER TABLE "Sale" ADD COLUMN "channel" "SalesChannel";

-- AlterTable: existing lines were sold at the base price, so their surcharge is 0.
ALTER TABLE "SaleItem" ADD COLUMN "basePrice" DECIMAL(10,2);
UPDATE "SaleItem" SET "basePrice" = "price";
ALTER TABLE "SaleItem" ALTER COLUMN "basePrice" SET NOT NULL;

-- A price below the base price is stored as a discount (ADR 0009).
ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_price_not_below_base_check" CHECK ("price" >= "basePrice");
