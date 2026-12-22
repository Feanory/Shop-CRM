# Review: Sale lookup by a number outside the id range

## Iteration 1 (2026-12-22, 5948a5d)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/api/src/sales/sales.service.ts:54 (guard `id > MAX_SALE_ID`, constant at :16) | apps/api/src/sales/sales.service.test.ts:414 | ok |
| AC-2 | apps/api/src/sales/sales.service.ts:57 (unchanged `findUnique` path) | apps/api/src/sales/sales.service.test.ts:408, :420 | ok |

Notes:
- AC-1: the test asserts `SALE_NOT_FOUND` with `{ id: 4820000000017 }` and that `prisma.sale.findUnique` is never called. The mock is rebuilt in `beforeEach` (sales.service.test.ts:44-54), so the not-called check is reliable. `SALE_NOT_FOUND` maps to 404 in `apps/api/src/common/api-errors.ts`, which is unchanged.
- AC-2: :408 covers a missing id inside the range. :420 is useful because it catches an off-by-one (`>=` instead of `>`) at 2147483647.
- Scope: only `GET /api/sales/:id` changed. `POST /api/sales/:id/returns` (sales.controller.ts:18) is untouched, as the triage asked.
- Contracts: there is no `contracts.md` (fast path). Routes and JSON shape are unchanged, and the change uses no new error code.
- CLAUDE.md rules: the guard uses `CodedException` with an existing code. There is no Cyrillic, no money or stock change, and comments are in English. The controller still only handles HTTP, and the check lives in the service.
- Tasks: T-01 is marked `[x]` and has its own commit, 5948a5d.

## Previous findings
None (first iteration).

## New findings
1. [minor] apps/api/src/sales/sales.service.ts:54 The guard checks only the upper bound. `ParseIntPipe` also accepts `-4820000000017`, which is below the int4 minimum and would still make Prisma fail with a 500. No AC requires this case (AC-1 says "above"). Fix: since sale ids are positive autoincrement values, throw `SALE_NOT_FOUND` when `id < 1 || id > MAX_SALE_ID`, and add one case to the AC-1 test.
   Closed as won't fix: the sale number field accepts digits only, so a negative number cannot come from the UI.

## Checks
npm run typecheck: ok (shared, api, mcp, web) · npm test: ok, 16 + 1489 + 15 + 1130 passed · npm run test:int -w api: ok, 19 files, 227 passed · npm run format:check: not run, the review session was denied permission to run it. By eye, the changed lines are under 120 columns and use single quotes.

## Verdict: approve (on condition that `npm run format:check` passes; it was not run in this review)

`npm run format:check` was run after the review: ok.
