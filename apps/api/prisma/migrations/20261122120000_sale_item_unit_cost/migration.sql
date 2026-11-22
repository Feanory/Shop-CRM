-- Cost of goods at the moment of sale, so profit does not change when the average cost moves later.
ALTER TABLE "SaleItem" ADD COLUMN "unitCost" DECIMAL(10,2);

-- Existing sales: the current purchase price is the best estimate we have.
UPDATE "SaleItem" si
SET "unitCost" = p."purchasePrice"
FROM "Product" p
WHERE p.id = si."productId";

ALTER TABLE "SaleItem" ALTER COLUMN "unitCost" SET NOT NULL;
