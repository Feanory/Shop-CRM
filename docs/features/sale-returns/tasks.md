# Tasks: Sale returns

Order: T-01 → T-02 → T-03 → T-04 → T-05 → T-06 → T-07 → T-08 → T-09 → T-10 → T-11 → T-12 → T-13 → T-14 → T-15.
After every task `npm run typecheck`, `npm test` and (for API tasks with the DB) `npm run test:int -w api` are green.

---

### [x] T-01 Schema, migration and shared types for returns
Depends on: — · Closes: the base for AC-4, AC-10, AC-14 (DB constraints)
Files:
- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/migrations/<timestamp>_sale_returns/migration.sql`
- `packages/shared/src/index.ts`
- test: `apps/api/src/sales/sale-returns-schema.int.test.ts`

Context (copied, with its source):
- [contracts.md#DB schema] New models `SaleReturn` (saleId, total Decimal(10,2), paymentMethod, comment VarChar(500)?, fiscalStatus default PENDING, fiscalId?, createdAt; indexes createdAt, saleId) and `SaleReturnItem` (returnId → SaleReturn onDelete Cascade, saleItemId → SaleItem, quantity Int, amount Decimal(10,2), unitCost Decimal(10,2); index saleItemId).
- [contracts.md#Changes in existing models] `SaleItem.returnedQuantity Int @default(0)` + `CHECK ("returnedQuantity" >= 0 AND "returnedQuantity" <= quantity)` by hand in migration.sql; `StockMovement.returnId Int?` + the relation and an index; back relations `Sale.returns`, `SaleItem.returnItems`.
- [contracts.md#Shared types] `SaleSource`, `ReturnStatus`, `SaleListItem`, `SaleDetailItem`, `SaleReturnItem`, `SaleReturn`, `SaleDetail`, `CreateSaleReturnRequest`; `StockMovement.returnId: number | null`.

Checklist: generate the migration with `prisma migrate dev --create-only`, add the CHECK by hand · existing data does not change · `prisma generate` after the schema · types only in `packages/shared`.
Definition of done: an integration test applies all migrations; a new `SaleItem` has `returnedQuantity = 0`; writing `returnedQuantity > quantity` or `< 0` fails on the CHECK.

---

### [x] T-02 Refund amount helper
Depends on: T-01 · Closes: AC-5, AC-6, AC-7, AC-8 (the calculation)
Files: `apps/api/src/sales/return-amount.ts`, `apps/api/src/sales/return-amount.test.ts`

Context:
- [spec.md#AC-5] `sum = round(S × (returned before + q) / n) − round(S × returned before / n)`, to a kopeck, half up. S = 440.00, n = 3: 146.67 → 146.66 → 146.67, 440.00 in total.
- [spec.md#AC-6] S = 1.00 UAH, n = 150, 1 pc at a time 150 times: none is negative, exactly 1.00 in total.
- [spec.md#AC-7] A 200.00 with a discount of 20.00 and B 100.00 with a discount of 10.00 → the return of B = 90.00 (S comes from the line's `price × quantity − discount`).
- [spec.md#AC-8] S = 0,00 → 0,00.

Checklist: only `Prisma.Decimal`, no `Number()` · a pure function `refundAmount({ lineAmount, sold, returnedBefore, quantity })` + `lineAmount(price, quantity, discount)` · `ROUND_HALF_UP`.
Definition of done: unit tests for all four examples and for the invariant (Σ over all steps = S, every step ≥ 0) are green.

---

### [x] T-03 Return request shape validation
Depends on: T-01 · Closes: AC-11, AC-12, AC-18 (stage 1 of the checks)
Files: `apps/api/src/sales/return-request.ts`, `apps/api/src/sales/return-request.test.ts`

Context:
- [contracts.md#POST /api/sales/:id/returns, rows 1–4, in this order] `400` "Choose at least one line" (items empty/missing/not an array) → `400` "Quantity must be a whole number from 1" → `400` "This line is repeated" → `400` "Comment: up to 500 characters". Also: `saleItemId` is not an integer → "This line is not from this sale"; `comment` is not a string → "Comment: up to 500 characters".
- The function throws a `BadRequestException` with one string; returns a normalized `{ items: { saleItemId, quantity }[], comment: string | null }` (an empty comment → null).

Checklist: a pure function, no DB · messages word for word as in the contract · the order of checks is fixed.
Definition of done: unit tests for every row, for the order (for example, empty items and a long comment → the first message) and for normalization are green.

---

### [x] T-04 Fiscalize a return (stub)
Depends on: — · Closes: AC-19 (at the service level)
Files: `apps/api/src/sales/fiscal.service.ts`, `apps/api/src/sales/fiscal.service.test.ts`

Context:
- [contracts.md#POST, step 3] `FiscalService.fiscalizeReturn({ id })` returns a `FiscalResult`: without `CHECKBOX_LICENSE_KEY` → `{ status: 'SKIPPED', fiscalId: null }`; with the key → throws "Checkbox integration not implemented yet" (like `fiscalize`).

Checklist: the same style as `fiscalize`, with a TODO for Checkbox `/receipts/sell` with `is_return`.
Definition of done: unit tests for SKIPPED and for the exception are green.

---

### [x] T-05 Create a return: transaction, stock, movements, fiscalization
Depends on: T-01, T-02, T-03, T-04 · Closes: AC-4, AC-5, AC-8, AC-10, AC-12 (a line not from the sale), AC-14, AC-15, AC-16, AC-17, AC-18 (saving), AC-19, AC-20
Files:
- `apps/api/src/sales/sale-returns.service.ts`
- `apps/api/src/sales/sales.module.ts`
- tests: `apps/api/src/sales/sale-returns.service.test.ts` (mocked Prisma for the fiscalization branches), `apps/api/src/sales/sale-returns.int.test.ts`

Context:
- [contracts.md#POST] Steps: `validateReturnRequest` (T-03) → transaction: the sale (404 "Sale #N not found") → `source ≠ POS` → 400 "Only till sales can be returned" → `SELECT ... FROM "SaleItem" WHERE "saleId" = $1 FOR UPDATE` → a line not from the sale → 400 "This line is not from this sale" → n − r = 0 → 409 '"X" has already been fully returned' → q > n − r → 409 'You can return at most N pcs of "X"' → create `SaleReturn` (+ items with `amount` by T-02, `unitCost` from `SaleItem`), `returnedQuantity += q`, `Product.stock += q`, `StockMovement { type: RETURN, quantity: +q, saleId, returnId, unitCost, note: comment }` → commit → `fiscalizeReturn`; an exception → `fiscalStatus FAILED`, the return stays.
- [spec.md#AC-4] cream 150.00 × 2, CARD, stock 5 → a return of 300.00 CARD, stock 7, a RETURN +2 movement with saleId.
- [spec.md#AC-14] two parallel returns of the last piece → one goes through, the other gets 409 "has already been fully returned", stock +1 once, one movement.
- [spec.md#AC-16, AC-17] the sale's fiscal status and an archived product (`isActive = false`) are not obstacles; the product stays archived.

Checklist: one transaction for all writes · `Decimal` · `purchasePrice` does not change · fiscalization after the commit · the service only does DB work, no HTTP.
Definition of done: integration tests on Postgres for AC-4, AC-5 (three returns in a row), AC-10, AC-14, AC-15, AC-16, AC-17, AC-18 are green; unit tests for AC-19/AC-20 (SKIPPED and FAILED) are green.

---

### [x] T-06 POST /api/sales/:id/returns endpoint
Depends on: T-05 · Closes: AC-11, AC-12 (through the HTTP layer)
Files: `apps/api/src/sales/sales.controller.ts`, `apps/api/src/sales/sales.dto.ts`, tests `sales.controller.test.ts`, `sales.dto.test.ts`

Context:
- [contracts.md#POST] The DTO `CreateSaleReturnDto` with `@Allow()` on `items` and `comment` (so that the global `whitelist` does not drop them); `return-request.ts` in the service validates. `@Post(':id/returns')` with `ParseIntPipe`, response `201` `SaleReturn`.

Checklist: the controller is HTTP only · the global `ValidationPipe` does not change.
Definition of done: the controller test calls the service with the id and the body; the DTO test: `items`/`comment` survive `whitelist`, extra fields are dropped.

---

### [x] T-07 Sales list by day and sale detail with returns
Depends on: T-01, T-02 · Closes: AC-1, AC-2, AC-3, AC-13, AC-15 (`returnable`)
Files:
- `apps/api/src/sales/sale-view.ts` (a pure transformation: `returnStatus`, `returnable`, `amount`)
- `apps/api/src/sales/sales.service.ts` (`list(date)`, `get(id)`)
- `apps/api/src/sales/sales.controller.ts` (`@Query('date')`, 400 "Date must be in YYYY-MM-DD format")
- tests: `sale-view.test.ts`, `sales.service.test.ts`, `sales.controller.test.ts`, `sales.int.test.ts` (Europe/Kyiv day boundaries)

Context:
- [contracts.md#GET /api/sales] `SaleListItem[]` for a store day (Europe/Kyiv), newest first, without a limit on the number; without `date` — today; remove `from`/`to`.
- [contracts.md#GET /api/sales/:id] `SaleDetail`: lines with `returnedQuantity` and `amount = price × quantity − discount`, `returns` from old to new (with `saleId` and lines with `productName`), `returnStatus` NONE/PARTIAL/FULL, `returnable = source = POS && returnStatus ≠ FULL`; 404 "Sale #N not found".
- [spec.md#AC-3] shampoo 3 / 1, 440.00; cream 2 / 0, 300.00.

Checklist: money as strings · day boundaries use the same time zone logic as `reports.service.ts` (`STORE_TIME_ZONE`) · no N+1 queries.
Definition of done: `sale-view` unit tests for three statuses and `returnable` for POS/IMPORT/HOROSHOP; an integration test: a sale at 23:30 Kyiv time falls into its own day, not the next one by UTC.

---

### [x] T-08 Summary report with returns
Depends on: T-05 · Closes: AC-23, AC-24 (the data)
Files: `apps/api/src/reports/reports.service.ts` (`summary`), tests `reports.service.test.ts`, `apps/api/src/reports/reports-returns.int.test.ts`

Context:
- [contracts.md#summary] `revenue` = Σ Sale.total − Σ SaleReturn.total for the period (always a string); `returns` = Σ SaleReturn.total (a string); `receipts` — sales only; `topProducts.quantity` = sold − returned in the period, ≤ 0 are dropped, then the top 10.
- [spec.md#AC-21/23] 1 December cream 150 × 2, 5 December a return of 1 pc: for 1–5 December revenue 150.00, returns 150.00, receipts 1, cream 1 pc.

Checklist: `Decimal`/SQL sums, no float · returns by `SaleReturn.createdAt`.
Definition of done: an integration test with the AC-21 scenario for `summary` for 1–5 and for 5 December is green.

---

### [x] T-09 Sales by day and by group with returns
Depends on: T-05 · Closes: AC-21, AC-22
Files: `apps/api/src/reports/reports.service.ts` (`salesByDay`, `salesByGroup`), tests `reports-returns.int.test.ts`

Context:
- [contracts.md#sales-by-day] a day = sales + returns: receipts and discount only from sales; revenue −= Σ SaleReturn.total; cost −= Σ SaleReturnItem.unitCost × quantity; profit = revenue − cost; a day with only returns appears (receipts 0, discount 0).
- [contracts.md#sales-by-group] quantity −= q, discount unchanged, revenue −= amount, cost −= unitCost × q; negative values as is.
- [spec.md#AC-21] 1 December 300 / 160 / 140, 5 December −150 / −80 / −70.

Checklist: raw SQL only with parameters · the same `STORE_TIME_ZONE` · the columns and types of the response do not change.
Definition of done: integration tests for AC-21 (both days and the total) and AC-22 are green; the existing report tests are green.

---

### [x] T-10 Web API module, types, refund preview, MCP description
Depends on: T-01 · Closes: AC-9 (the calculation in the form), AC-24 (the tool description)
Files:
- `apps/web/src/api/sales.ts` (`getSales(date)`, `getSale(id)`, `createSaleReturn(id, request)`)
- `apps/web/src/types/reports.ts` (`Summary.returns`, `revenue: string`, `MovementWithProduct.saleId`)
- `apps/web/src/utils/returnAmount.ts` (the same calculation in whole kopecks, only for display)
- `apps/mcp/src/server.ts` (the `sales_summary` description)
- tests: `api/sales.test.ts`, `utils/returnAmount.test.ts`, `apps/mcp/src/server.test.ts`

Context:
- [ux-flow.md#Behaviour] the sum to pay out is recalculated by the AC-5 rule; the server calculates by itself.
- [contracts.md#MCP] "Net revenue (after returns), returns total, receipt count and top products for a period…".

Checklist: all requests through `request.ts` · money as strings from the API, `Number` only for display · MCP stays read-only.
Definition of done: `returnAmount` unit tests for the AC-5/AC-6/AC-7/AC-8 examples (the same numbers as on the server) and tests for the API module are green.

---

### [x] T-11 SalesTable and SaleCard components
Depends on: T-10 · Closes: AC-1, AC-3, AC-13, AC-15 (UI)
Files: `apps/web/src/components/SalesTable.tsx`, `apps/web/src/components/SaleCard.tsx`, `apps/web/src/utils/returnStatus.ts`, `apps/web/src/utils/saleSource.ts` + tests next to them

Context:
- [ux-flow.md#Behaviour] the list: "№", "Time", "Total", "Payment", "Source" (Till / Import / Horoshop), "Returns" (`Badge`: nothing / "Partly returned" / "Fully returned"), a row opens the card; empty — "No sales on this day".
- the card: lines "Product", "Sold / Returned", "Price", "Discount", "Total"; the list of returns (date, sum, method, `fiscalStatusLabel`, comment); the "Return" button only when `returnable`, for FULL — a `Badge` "Fully returned".

Checklist: presentational, no API · Mantine and style props, no CSS · money through `utils/money.ts` · status labels in `utils/` (like `receiptStatus.ts`).
Definition of done: Testing Library tests: rows and a click in `SalesTable`; in `SaleCard` the AC-3 numbers, the button for POS, its absence for FULL and IMPORT.

---

### [x] T-12 ReturnForm component
Depends on: T-10 · Closes: AC-9, AC-10, AC-11, AC-12, AC-18 (UI)
Files: `apps/web/src/components/ReturnForm.tsx`, `apps/web/src/components/ReturnForm.test.tsx`

Context:
- [ux-flow.md#Form] a `NumberInput` per line from 0 to `quantity − returnedQuantity`, integers only; lines returned in full are disabled; "Return all" sets the maximums; a comment `Textarea` with `maxLength={500}`; the sum to pay out (`utils/returnAmount.ts`); "Refund method: Card/Cash" is not editable; "Confirm" is disabled when all are 0 or during a request; `onSubmit` gets only the lines with a quantity > 0.

Checklist: presentational, `onSubmit(request)` returns `Promise<boolean>` · `@mantine/form` · no CSS.
Definition of done: tests with `userEvent`: "Return all" and the sum 300.00; the field does not accept more than is left; "Confirm" is disabled with zeros; the comment is cut at 500; `onSubmit` gets only non-zero lines.

---

### [x] T-13 SalesPage and navigation
Depends on: T-11, T-12 · Closes: AC-1, AC-2, AC-4 (the message), AC-20 (the warning)
Files: `apps/web/src/pages/SalesPage.tsx`, `apps/web/src/App.tsx`, tests `pages/SalesPage.test.tsx`, `App.test.tsx`

Context:
- [ux-flow.md] the "Sales" tab (`IconReceipt`) between "Till" and "Products"; the date `TextInput type="date"`, today by default; search by number (digits only, Enter or "Find") → `getSale` → the card, the date does not change; "← Back to the list"; `ReturnForm` in a `Modal`.
- After 201: close the modal, reload the card and the list; `notifySuccess("Return of 300.00 UAH completed")`, with `fiscalStatus FAILED` — `"... completed. The return receipt was not fiscalized"`. Errors → `notifyError(error)`, the form stays open.

Checklist: the page loads data through `useLoad` and `src/api/*` · mock `src/api/sales` and `utils/notify` in the test · arrow functions, no `useMemo`.
Definition of done: a page test: the list by date, search → the card, "Sale #999 not found" through `notifyError`, a successful return → `notifySuccess` with the AC-4 text, FAILED → the AC-20 text.

---

### [x] T-14 Reports UI: returns card, average receipt, receipt link in movements
Depends on: T-10 · Closes: AC-4 (the log), AC-23 (UI)
Files: `apps/web/src/components/SalesSummary.tsx`, `apps/web/src/components/MovementsTable.tsx`, tests next to them

Context:
- [ux-flow.md#Reports] `SalesSummary`: the "Returns" card; "Average receipt" = (revenue + returns) / receipts (approved by the owner).
- [contracts.md#movements] `MovementsTable` in the "Comment" column shows "Sale #101" before `note` when there is a `saleId`; `MovementRow.saleId?`.

Checklist: money through `utils/money.ts` · presentational components.
Definition of done: tests: the "Returns" card with the sum; the average receipt 300.00 with revenue 150, returns 150, receipts 1; a movement row with `saleId: 101` and `note: "Алергія"` shows "Sale #101 · Алергія".

---

### [x] T-15 End-to-end: sale, partial return, stock and report (Playwright)
Depends on: T-13, T-14 · Closes: AC-4, AC-5, AC-21 (end to end)
Files: `e2e/playwright.config.ts`, `e2e/sale-returns.spec.ts`, `package.json` (the `test:e2e` script, devDependency `@playwright/test`), `.github/workflows/ci.yml` (the `e2e` job), `README.md`, `CLAUDE.md` (the command)

Context:
- The first e2e in the project. The stand: Postgres through `docker compose up -d db` (a service container in CI), the API with `prisma migrate deploy` on a clean DB, and Vite; the scenario creates a product and a sale through the API, everything else goes through the UI.
- Scenario: a product 150.00, stock 5 → a sale of 3 pcs with a line discount of 10.00 at the till → "Sales" → the card → return 1 pc → the message "Return of 146.67 UAH completed" → the product's stock 3 → the report for today: revenue 293.33 UAH, "Returns: 146.67 UAH".

Checklist: the e2e does not touch the dev DB (a separate DB or schema) · `npm install-scripts approve` for Playwright if needed (`allowScripts`) · the `e2e` job is in the `needs` of the `promote` job.
Definition of done: `npm run test:e2e` is green locally and in CI.

---

## After the review (iteration 1)

### [x] T-16 (review 1.1) Strict quantity clamp in ReturnForm
Depends on: T-12 · Closes: AC-10 (UI), AC-9
Files: `apps/web/src/components/ReturnForm.tsx`, `apps/web/src/components/ReturnForm.test.tsx`
Context: [review.md#Iteration 1, 1] while the quantity field is focused, it accepts more than is left, the sum to pay out is too high, and Enter sends the too large value. [spec.md#AC-10] "the field in the form does not let me type more than 1".
Definition of done: the test types more than is left into the field without removing the focus and sees the maximum in the field and the right sum; `clampBehavior="strict"`.

### [x] T-17 (review 1.2) Success notice must not depend on reloading the card
Depends on: T-13 · Closes: AC-4 (the message), AC-20
Files: `apps/web/src/pages/SalesPage.tsx`, `apps/web/src/pages/SalesPage.test.tsx`
Context: [review.md#Iteration 1, 2] if `createSaleReturn` succeeds and `getSale` after it fails, the seller sees `notifyError` instead of success and may make the return a second time.
Definition of done: a test — `createSaleReturn` is ok, `getSale` fails → the modal is closed, `notifySuccess` with the AC-4 text is shown, the reload error is shown separately (`notifyError`), `handleReturn` returns `true`.

### [x] T-18 (review 1.3) Check that all lines belong to the sale before stock checks
Depends on: T-05 · Closes: AC-12, the order of checks from contracts.md
Files: `apps/api/src/sales/sale-returns.service.ts`, `apps/api/src/sales/sale-returns.int.test.ts`
Context: [review.md#Iteration 1, 3] [contracts.md#POST, the table] row 7 ("This line is not from this sale") is checked for all lines before rows 8–9 (409).
Definition of done: an integration test `[a line with too many, a foreign line]` → 400 "This line is not from this sale", nothing is written.

### [x] T-19 (review 1.4) One store time zone constant
Depends on: T-07, T-09 · Closes: —
Files: `apps/api/src/sales/kyiv-day.ts`, `apps/api/src/reports/reports.service.ts`, if needed a new `apps/api/src/store-time-zone.ts`
Context: [review.md#Iteration 1, 4] `KYIV_TIME_ZONE` in `kyiv-day.ts` duplicates `STORE_TIME_ZONE` in `reports.service.ts:12`.
Definition of done: the store time zone is set in one place and used by both; the behaviour and the existing tests do not change (a refactoring; no new tests are needed, except a test for a new file if it has logic).

## Handoff
19 tasks (15 + 4 after the review). Next: `/implement sale-returns T-01`.
