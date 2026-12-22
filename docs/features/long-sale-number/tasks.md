# Tasks: Sale lookup by a number outside the id range

### [x] T-01 Answer SALE_NOT_FOUND for a sale number above the id range
Depends on: — · Closes: AC-1, AC-2
Files: apps/api/src/sales/sales.service.ts, apps/api/src/sales/sales.service.test.ts (a controller change is allowed if it is simpler)
Context (from triage.md):
- AC-1. Given no sale has the number 4820000000017 (it does not fit the int4 `Sale.id`). When `GET /api/sales/4820000000017` is called. Then the answer is 404 `SALE_NOT_FOUND` with params `{ id: 4820000000017 }`, not 500, and the database is not queried with that value.
- AC-2. Given a sale with a valid id, or a missing id inside the range (for example 999). When `GET /api/sales/:id` is called. Then it works as before: the sale, or 404 `SALE_NOT_FOUND`.
- Scope: `GET /api/sales/:id` only; `POST /api/sales/:id/returns` is not changed.
Checklist: `CodedException` with an existing code · no new error code, no contract change · controller/service layers
Definition of done: a unit test in `sales.service.test.ts` for AC-1 (red first) and the existing unknown-sale test for AC-2 are green; typecheck and `npm test` are green. If the unit test cannot show the real Prisma behaviour, add one case to the existing HTTP integration test and run `npm run test:int -w api`.

## Handoff
Next: /acceptline:implement long-sale-number T-01
