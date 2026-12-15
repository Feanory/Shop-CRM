# ADR 0004: Negative stock

- **Status:** accepted (contracts approved by the owner 2026-12-02)
- **Date:** 2026-12-02
- **Feature:** [docs/features/pos-name-search](../features/pos-name-search/spec.md)

## Context
Until now stock could never go below zero:
- a sale was rejected when any line had more units than `Product.stock` (checked twice: `calculateSaleTotals` and a guarded `updateMany … stock >= q`);
- a stocktake clamped its adjustment so stock never went below zero;
- a write-off was rejected above the stock.

In the shop the system is often behind reality: a delivery is on the shelf before its receipt is posted, or a stocktake counted wrong. The seller then cannot sell a product the customer is holding. The owner decided that a sale must never be blocked by the stock number (spec AC-13…AC-16).

## Options
1. **Keep stock ≥ 0; let the seller post a quick adjustment first.** No data change, but the seller needs owner rights (inventory is owner-only) and the customer waits.
2. **Allow negative stock on sales only.** Remove the stock checks from the sale. Stock may go negative, and the owner fixes it later with a receipt or a stocktake.
3. **Allow negative stock everywhere** (sales, write-offs, stocktakes).
4. **Record "sold short" sales separately** (a flag on the sale line or a separate report). This needs a migration and a new screen.

## Decision
Option 2, plus the stocktake without the clamp:
- Sales: no stock check, `UPDATE … SET stock = stock - q` (atomic, so parallel sales still add up correctly).
- Stocktakes: the adjustment is plainly `counted − expected`. With negative stock allowed, the old clamp would silently drop sales made after the count (spec AC-26).
- Write-offs stay limited to the stock: a write-off is a deliberate owner action, not a customer waiting.
- No new flag or report: negative stock is already visible (red badge in Products, "Out of stock" filter, "Running out" block). The owner chose this (spec, "Out of scope").
- Archived products are now rejected explicitly by the sale (`isActive` in the same guarded `updateMany`). Before, the stock check happened to block most of them.

## Consequences
- `Product.stock` may be negative. Reports already handle this:
  - stock value counts `stock > 0` only;
  - the low-stock report includes negative stock;
  - receipts take the delivery cost as the new average when stock was ≤ 0.
- A sale into minus records `unitCost` = the current `purchasePrice`. If the product has never been received, that is 0, so the profit of that line is overstated until the cost is known. This is accepted.
- The weighted average after a receipt onto negative stock ignores the units already sold. This is accepted for a small shop.
- No DB constraint protects the stock any more. Correctness relies on every stock change going through a transaction with a `StockMovement` (CLAUDE.md rule), so the movements still explain every number.

## Rolling back
No migration. Restore both stock checks in the sale and the clamp in `adjustment()`. Products already below zero stay negative until a receipt or stocktake fixes them. A rollback does not change existing rows.
