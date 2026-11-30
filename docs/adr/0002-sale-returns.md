# ADR 0002: Sale returns — data model, refund math and reporting

- **Status:** accepted (contracts approved by the owner 2026-11-30)
- **Date:** 2026-11-30
- **Feature:** [docs/features/sale-returns](../features/sale-returns/spec.md)

---

## 1. Where a return lives

**Context.** A customer returns some or all units of a POS sale. We must know how many units of
each sale line are already returned (to cap returns), keep an audit trail, and feed reports.
`MovementType.RETURN` already exists; nothing else does.

**Options.**
- (a) A negative `Sale` row (a "return receipt" in the same table).
- (b) Separate `SaleReturn` + `SaleReturnItem` tables, plus a `SaleItem.returnedQuantity` counter.
- (c) Separate tables, no counter: the remainder is computed by summing `SaleReturnItem` each time.

**Decision.** (b).
- (a) mixes two documents with different rules into `Sale`. Every existing query (reports,
  dead stock, discounts, the receipt count) would have to filter it out, and it has no link from
  a returned line to the sold line.
- (c) is fully normalized, but the card, the list badge and the over-return check would all need
  aggregate subqueries, and the concurrency guard would have to lock across two tables.
- The counter is denormalized, like `Product.stock`. A DB `CHECK (0 ≤ returnedQuantity ≤ quantity)`
  makes drift impossible to commit silently.

**Consequences.** One more counter to keep in sync, always in the same transaction as the
`SaleReturnItem` insert.

## 2. Concurrency

**Context.** Two returns of the last unit can arrive at once (AC-14). The sale code guards stock
with `updateMany ... where stock >= q`. Prisma cannot compare two columns in `where`
(`returnedQuantity + q <= quantity`), and the refund amount also depends on the current
`returnedQuantity`.

**Options.** A guarded `UPDATE ... WHERE "returnedQuantity" + q <= quantity` in raw SQL per line;
`SELECT ... FOR UPDATE` on the sale's lines; serializable isolation with retries.

**Decision.** `SELECT id, quantity, "returnedQuantity", ... FROM "SaleItem" WHERE "saleId" = $1
FOR UPDATE` at the start of the transaction. Then checks, amounts and updates use the locked values.
Returns of the same sale run one after another; returns of different sales do not block each other.
Serializable isolation would need retry logic for a shop that makes a few returns a week.

**Consequences.** One raw query in `SalesService` (or a returns service). It is covered by a
Testcontainers test with two parallel returns, like the existing concurrent-sale test.

## 3. Refund rounding

**Context.** A line stores its total discount (own + share of the receipt discount). The sum
S = price × n − discount does not divide evenly per unit. Rounding each partial return on its own
can over-refund in total: 150 single-unit returns of a 1,00 ₴ line refund 1,50 ₴.

**Decision.** Cumulative rule:
`refund = round(S × (r + q) / n) − round(S × r / n)`, where r is what was returned before.
Half-up to kopecks, `Decimal` only. The rounded running total never goes down as r grows, so
every refund is ≥ 0. The steps add up to exactly S when everything is returned.

**Consequences.** The same units can refund ±1 kopeck differently depending on the order of
returns. That is accepted and pinned by AC-5.

## 4. Reporting

**Context.** Revenue and profit reports aggregate `Sale` and `SaleItem` by sale date.

**Options.** Subtract a return from the sale's own day; or count it on the day of the return.

**Decision.** By the return date (owner's choice, matches cash and PRRO). Reports add return rows
as negatives: revenue −refund, cost −`unitCost` × q, using the `unitCost` copied from the sale
line. `Product.purchasePrice` is not changed by a return.

**Consequences.** A day with only returns shows negative revenue. Stock value at average cost can
differ slightly from the cost reversed in reports; this is accepted (spec, NFR).

## Rolling back

The migration only adds two tables, two nullable or defaulted columns and a check constraint. To
roll back:
1. Revert the code.
2. Drop `SaleReturnItem`, `SaleReturn`, `SaleItem.returnedQuantity` and `StockMovement.returnId`.
3. Leave the stock alone. Stock increases from returns already made stay in `Product.stock` and
   in the `RETURN` movements, so the ledger remains consistent.
