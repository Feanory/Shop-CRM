-- CreateEnum
CREATE TYPE "StocktakeStatus" AS ENUM ('IN_PROGRESS', 'POSTED');

-- CreateEnum
CREATE TYPE "StocktakeScope" AS ENUM ('ALL', 'BRAND', 'CATEGORY', 'CUSTOM');

-- AlterTable
ALTER TABLE "StockMovement" ADD COLUMN     "stocktakeId" INTEGER;

-- CreateTable
CREATE TABLE "Stocktake" (
    "id" SERIAL NOT NULL,
    "status" "StocktakeStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "scope" "StocktakeScope" NOT NULL,
    "scopeValue" TEXT,
    "note" TEXT,
    "shortageCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "surplusCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "postedAt" TIMESTAMP(3),

    CONSTRAINT "Stocktake_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StocktakeItem" (
    "id" SERIAL NOT NULL,
    "stocktakeId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "counted" INTEGER,
    "countedAt" TIMESTAMP(3),
    "expected" INTEGER,
    "unitCost" DECIMAL(10,2),

    CONSTRAINT "StocktakeItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Stocktake_createdAt_idx" ON "Stocktake"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "StocktakeItem_stocktakeId_productId_key" ON "StocktakeItem"("stocktakeId", "productId");

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_stocktakeId_fkey" FOREIGN KEY ("stocktakeId") REFERENCES "Stocktake"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StocktakeItem" ADD CONSTRAINT "StocktakeItem_stocktakeId_fkey" FOREIGN KEY ("stocktakeId") REFERENCES "Stocktake"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StocktakeItem" ADD CONSTRAINT "StocktakeItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

