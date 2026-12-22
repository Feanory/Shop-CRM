# Triage: Sale lookup by a number outside the id range

Date: 2026-12-22 · Branch: `feature/long-sale-number`

## Task
Typing or scanning a 13-digit barcode such as `4820000000017` into the "sale number" field on the Sales page calls `GET /api/sales/4820000000017`. The number is a valid JavaScript integer, so `ParseIntPipe` accepts it, but `Sale.id` is a PostgreSQL `Int` (int4, max 2147483647), so Prisma most likely rejects the query and the API answers 500. It should answer `404 SALE_NOT_FOUND` like any other missing sale. Scope: `GET /api/sales/:id` only.

## What it touches (from scout)
- `apps/api/src/sales/sales.controller.ts:35-38` — `get(@Param('id', ParseIntPipe) id)` calls `sales.get(id)`; the only pipe on the route.
- `apps/api/src/sales/sales.service.ts:45-63` — `get()` does `findUnique` and throws `CodedException('SALE_NOT_FOUND', { id })`.
- `apps/api/src/sales/sales.service.test.ts:408-411` — unit test for an unknown sale (id 5); no case for an id above int4.
- `apps/api/src/common/api-errors.ts:30` — `SALE_NOT_FOUND` is 404; no change needed.
- `apps/api/prisma/schema.prisma:229` — `Sale.id Int` (int4).
- Out of scope, same weakness: `POST /api/sales/:id/returns` (`sales.controller.ts:18`, `sale-returns.service.ts:122-127`) uses the same `ParseIntPipe`.
- Web, unchanged: `apps/web/src/pages/SalesPage.tsx:45-50` sends `Number(saleNumber)` to `getSale`; a 404 already shows the not-found message (`SalesPage.test.tsx:132-178`).
- Not reproduced: the 500 is read from the code, not run. `/implement` must first prove it with a failing test.
- `docs/architecture-map.md`: stale (9 commits since `2940f85`), but the sales row still matches these routes; nothing here changes the structure.

## Path: fast
Reason: a fix in one or two API files plus a test; no migration, money, stock or auth change; the route and its JSON stay the same, only the status for an out-of-range id changes from 500 to the existing 404.

## Handoff
Next: /acceptline:implement long-sale-number T-01
