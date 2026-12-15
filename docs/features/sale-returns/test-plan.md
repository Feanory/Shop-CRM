# Test plan: Sale returns

Levels: **unit** (Vitest, mocked Prisma) · **int** (Testcontainers, real Postgres 16) · **page** (Testing Library + `userEvent`, mocked `src/api/*` and `utils/notify`) · **e2e** (Playwright, the full stand).
Hard path: every money or stock criterion has an int test; the main flow has an e2e.

| Criterion | Level | Test file | Task | Edge cases |
|---|---|---|---|---|
| AC-1 the day's list | int, page | `sales.int.test.ts`, `SalesTable.test.tsx`, `SalesPage.test.tsx` | T-07, T-11, T-13 | a sale at 23:30 Kyiv time in its own day; an empty day; without `date` — today; a wrong date → 400 |
| AC-2 search by number | unit, page | `sales.service.test.ts`, `SalesPage.test.tsx` | T-07, T-13 | a sale from another day and source; 404 "Sale #999 not found" |
| AC-3 the card | unit, page | `sale-view.test.ts`, `SaleCard.test.tsx` | T-07, T-11 | a line with a partial return; several returns in chronological order |
| AC-4 a full return | int, page, e2e | `sale-returns.int.test.ts`, `SalesPage.test.tsx`, `MovementsTable.test.tsx`, `e2e/sale-returns.spec.ts` | T-05, T-13, T-14, T-15 | stock 5 → 7; a RETURN +2 movement with `saleId` and `returnId`; the method = the sale's method; "Sale #101" in the log |
| AC-5 accumulated rounding | unit, int, e2e | `return-amount.test.ts`, `sale-returns.int.test.ts`, `e2e/sale-returns.spec.ts` | T-02, T-05, T-15 | 146.67 → 146.66 → 146.67, 440.00 in total |
| AC-6 small sums | unit | `return-amount.test.ts` | T-02 | S = 1.00, n = 150: every step ≥ 0, Σ = 1.00; also the web calculation in `returnAmount.test.ts` |
| AC-7 receipt discount | unit | `return-amount.test.ts`, `returnAmount.test.ts` | T-02, T-10 | the share of the receipt discount is already in the line's `discount` |
| AC-8 sum 0.00 | unit, int | `return-amount.test.ts`, `sale-returns.int.test.ts` | T-02, T-05 | a return of 0.00, the stock grows |
| AC-9 the sum and the method in the form | unit, page | `returnAmount.test.ts`, `ReturnForm.test.tsx` | T-10, T-12 | the sum changes with the quantity; the method is not editable |
| AC-10 more than is left | int, page | `sale-returns.int.test.ts`, `ReturnForm.test.tsx` | T-05, T-12 | 409 "at most 1 pcs"; 409 "has already been fully returned"; nothing is written; the field does not accept more than is left |
| AC-11 nothing is chosen | unit, page | `return-request.test.ts`, `ReturnForm.test.tsx` | T-03, T-12 | empty / missing `items`; the button is disabled |
| AC-12 a wrong request | unit, int | `return-request.test.ts`, `sale-returns.int.test.ts`, `sales.dto.test.ts` | T-03, T-05, T-06 | quantity 0, −1, 0.5; a duplicate line; a line from another sale; the order of checks; the fields pass `whitelist` |
| AC-13 fully returned | unit, page | `sale-view.test.ts`, `SaleCard.test.tsx`, `SalesTable.test.tsx` | T-07, T-11 | `returnStatus FULL`, `returnable false`, the badge in the list and the card |
| AC-14 simultaneous returns | int | `sale-returns.int.test.ts` | T-05 | two parallel requests for the last piece: one 201, one 409; stock +1; one movement |
| AC-15 import / Horoshop | unit, int | `sale-view.test.ts`, `sale-returns.int.test.ts`, `SaleCard.test.tsx` | T-05, T-07, T-11 | IMPORT and HOROSHOP: `returnable false`, 400, nothing is written |
| AC-16 a sale that is not fiscalized | int | `sale-returns.int.test.ts` | T-05 | a SKIPPED and a FAILED sale can be returned |
| AC-17 an archived product | int | `sale-returns.int.test.ts` | T-05 | the stock grows, `isActive` stays `false` |
| AC-18 the comment | unit, int, page | `return-request.test.ts`, `sale-returns.int.test.ts`, `ReturnForm.test.tsx`, `MovementsTable.test.tsx` | T-03, T-05, T-12, T-14 | without a comment; 500 characters pass, 501 → 400; the comment in the movement's `note` and in the card |
| AC-19 without Checkbox | unit | `fiscal.service.test.ts`, `sale-returns.service.test.ts` | T-04, T-05 | `fiscalStatus SKIPPED` |
| AC-20 the PRRO with an error | unit, page | `sale-returns.service.test.ts`, `SalesPage.test.tsx` | T-05, T-13 | an exception → `FAILED`, the return and the stock are saved; the message with a warning |
| AC-21 the report by day | int, e2e | `reports-returns.int.test.ts`, `e2e/sale-returns.spec.ts` | T-09, T-15 | a day with only a return (receipts 0, discount 0); 1 December does not change; the total 150 / 80 / 70; the Kyiv day boundary |
| AC-22 the report by group | int | `reports-returns.int.test.ts` | T-09 | a negative quantity in a period with only returns |
| AC-23 the summary and the top | int, unit | `reports-returns.int.test.ts`, `SalesSummary.test.tsx` | T-08, T-14 | `revenue` is a string even without sales; a product with net ≤ 0 is not in the top; the average receipt (revenue + returns) / receipts |
| AC-24 MCP | unit | `apps/mcp/src/server.test.ts` | T-10 | the description mentions returns; the tool passes `returns` from the API unchanged |

## Coverage
Each of the 24 criteria has a task and a planned test. The money and stock criteria (AC-4, 5, 8, 10, 12, 14–18, 21–23) have int tests on Postgres. The main flow (a sale → a partial return → the stock → the report) is covered by the e2e in T-15.

## Handoff
24/24 criteria are covered. Next: `/implement sale-returns T-01`.
