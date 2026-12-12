-- CreateTable
CREATE TABLE "SupplierItemMatch" (
    "id" SERIAL NOT NULL,
    "supplierId" INTEGER NOT NULL,
    "itemNo" VARCHAR(40) NOT NULL,
    "productId" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplierItemMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductTypeTranslation" (
    "id" SERIAL NOT NULL,
    "source" VARCHAR(200) NOT NULL,
    "target" VARCHAR(200) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductTypeTranslation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SupplierItemMatch_supplierId_itemNo_key" ON "SupplierItemMatch"("supplierId", "itemNo");

-- CreateIndex
CREATE UNIQUE INDEX "ProductTypeTranslation_source_key" ON "ProductTypeTranslation"("source");

-- AddForeignKey
ALTER TABLE "SupplierItemMatch" ADD CONSTRAINT "SupplierItemMatch_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierItemMatch" ADD CONSTRAINT "SupplierItemMatch_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
