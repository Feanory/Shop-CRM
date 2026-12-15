# Triage: Sale returns

Date: 2026-11-30 · Branch: `feature/sale-returns`

## Task
A customer returns a whole sale or some of its lines. The product goes back to stock with a `StockMovement` of type `RETURN`. The refund takes the line discounts into account, and it is not possible to return more than was sold. A return is made from the sale card, and the reports take it into account.

## What it touches (from scout)
- `apps/api/prisma/schema.prisma:200` `Sale`, `:219` `SaleItem` (`discount :231` already includes the share of the receipt discount), `:39` `MovementType` (`RETURN` already exists), `:47` `StockMovement`. There is no return model and no record of the returned quantity.
- `apps/api/src/sales/sales.service.ts:53` `saveSale()`: a sample transaction (stock decrease `:94`, movement `:103`). `sales.controller.ts`: there are `POST/GET /api/sales`, `GET /api/sales/:id`, no return route.
- `apps/api/src/sales/fiscal.service.ts:24`: only `fiscalize()`, no return through the PRRO.
- `apps/api/src/reports/reports.service.ts:47` `summary()`, `:86` `salesByDay()`, `:111` `salesByGroup()`, `:181` `deadStock()`: revenue and profit come from `Sale`/`SaleItem`, returns are not subtracted anywhere. The MCP tool `sales_summary` takes its data from `/reports/summary`, so it will be fixed together with the report.
- Web: there is no sales list and no sale card (`apps/web/src/api/sales.ts` has only `createSale`). The label `RETURN` → "Return" is already in `utils/movementType.ts:13`.
- `packages/shared/src/index.ts:101` `Sale`: there are no types for sale lines and returns.

## Path: hard
Reason: the very first rule. A new migration is needed (recording returns and the returned quantity), the money calculation changes (refund, revenue and profit in the reports), and stock movements (`RETURN`) and the PRRO (a return receipt) are touched.

The scope is larger than it looks from the description: a sales list screen and a sale card are needed first, because there is nowhere to start a return from.

## Handoff
Next: /spec sale-returns. Questions for the interview: how long after the sale a return is allowed; money by the same payment method or in cash; whether a fiscal return receipt is needed now, or a `PENDING` status until Checkbox arrives; who can make a return (anyone, until there is authorization).
