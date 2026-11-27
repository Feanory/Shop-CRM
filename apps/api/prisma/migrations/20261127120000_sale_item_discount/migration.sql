-- Whole discount per sale line: its own line discount plus its share of the receipt discount.
-- Sum of line discounts = Sale.discount, so reports can use price * quantity - discount directly.
ALTER TABLE "SaleItem" ADD COLUMN "discount" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- Existing sales had only a receipt discount: spread it over lines in proportion to their sum,
-- rounded to kopecks. The rounding remainder goes to the biggest line, like allocate-discount.ts does.
WITH shares AS (
  SELECT si.id,
         si."saleId",
         ROUND(si.price * si.quantity * s.discount / s.subtotal, 2) AS share,
         ROW_NUMBER() OVER (PARTITION BY si."saleId" ORDER BY si.price * si.quantity DESC, si.id) AS position
  FROM "SaleItem" si
  JOIN "Sale" s ON s.id = si."saleId"
  WHERE s.discount > 0 AND s.subtotal > 0
),
remainders AS (
  SELECT sh."saleId", s.discount - SUM(sh.share) AS remainder
  FROM shares sh
  JOIN "Sale" s ON s.id = sh."saleId"
  GROUP BY sh."saleId", s.discount
)
UPDATE "SaleItem" si
SET discount = sh.share + CASE WHEN sh.position = 1 THEN r.remainder ELSE 0 END
FROM shares sh
JOIN remainders r ON r."saleId" = sh."saleId"
WHERE si.id = sh.id;
