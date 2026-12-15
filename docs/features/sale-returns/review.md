# Review: Sale returns

<!-- the reviewer appends each new iteration at the bottom; earlier ones do not change -->

## Iteration 1 (2026-11-30, dd5a4af)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/api/src/sales/sales.service.ts:31, apps/api/src/sales/kyiv-day.ts:46, apps/web/src/components/SalesTable.tsx:15, apps/web/src/pages/SalesPage.tsx:24 | apps/api/src/sales/sales.int.test.ts:102, :113, :123; apps/api/src/sales/sales.service.test.ts:158; apps/web/src/pages/SalesPage.test.tsx:102, :110; apps/web/src/components/SalesTable.test.tsx:25 | ok |
| AC-2 | apps/api/src/sales/sales.service.ts:43, apps/web/src/pages/SalesPage.tsx:39 | apps/api/src/sales/sales.service.test.ts:259, :277; apps/web/src/pages/SalesPage.test.tsx:129, :163 | ok |
| AC-3 | apps/api/src/sales/sale-view.ts:79, apps/web/src/components/SaleCard.tsx:52, :74 | apps/api/src/sales/sale-view.test.ts:101, :156; apps/web/src/components/SaleCard.test.tsx:71, :84 | ok |
| AC-4 | apps/api/src/sales/sale-returns.service.ts:78, :166; apps/web/src/utils/returnMessage.ts:5; apps/web/src/components/MovementsTable.tsx:20 | apps/api/src/sales/sale-returns.int.test.ts:98; apps/web/src/pages/SalesPage.test.tsx:186; apps/web/src/components/MovementsTable.test.tsx:41; e2e/sale-returns.spec.ts:42 | ok |
| AC-5 | apps/api/src/sales/return-amount.ts:29 | apps/api/src/sales/return-amount.test.ts:30; apps/api/src/sales/sale-returns.int.test.ts:135 | ok |
| AC-6 | apps/api/src/sales/return-amount.ts:29 | apps/api/src/sales/return-amount.test.ts:41; apps/web/src/utils/returnAmount.test.ts:34 | ok |
| AC-7 | apps/api/src/sales/return-amount.ts:7, :29 | apps/api/src/sales/return-amount.test.ts:8, :53 | ok |
| AC-8 | apps/api/src/sales/return-amount.ts:29, apps/api/src/sales/sale-returns.service.ts:149 | apps/api/src/sales/sale-returns.int.test.ts:156 | ok |
| AC-9 | apps/web/src/components/ReturnForm.tsx:100, :101; apps/web/src/utils/returnAmount.ts:41 | apps/web/src/components/ReturnForm.test.tsx:45, :56, :77; apps/web/src/utils/returnAmount.test.ts:28 | ok |
| AC-10 | apps/api/src/sales/sale-returns.service.ts:142-148; apps/web/src/components/ReturnForm.tsx:87-94 | apps/api/src/sales/sale-returns.int.test.ts:170, :190, :206; apps/web/src/components/ReturnForm.test.tsx:89, :111 | ok (see finding 1) |
| AC-11 | apps/api/src/sales/return-request.ts:40; apps/web/src/components/ReturnForm.tsx:102 | apps/api/src/sales/return-request.test.ts:33-46; apps/web/src/components/ReturnForm.test.tsx:124 | ok |
| AC-12 | apps/api/src/sales/return-request.ts:48-63; apps/api/src/sales/sale-returns.service.ts:138 | apps/api/src/sales/return-request.test.ts:53-100; apps/api/src/sales/sale-returns.int.test.ts:228 | ok |
| AC-13 | apps/api/src/sales/sale-view.ts:12, :96; apps/web/src/components/SaleCard.tsx:22, :37; apps/web/src/components/SalesTable.tsx:48 | apps/api/src/sales/sale-view.test.ts:20, :180; apps/web/src/components/SaleCard.test.tsx:110; apps/web/src/components/SalesTable.test.tsx:45 | ok |
| AC-14 | apps/api/src/sales/sale-returns.service.ts:84 (FOR UPDATE); the CHECK in apps/api/prisma/migrations/20261201120000_sale_returns/migration.sql:58 | apps/api/src/sales/sale-returns.int.test.ts:250; apps/api/src/sales/sale-returns-schema.int.test.ts:61 | ok |
| AC-15 | apps/api/src/sales/sale-returns.service.ts:123; apps/api/src/sales/sale-view.ts:96; apps/web/src/components/SaleCard.tsx:37 | apps/api/src/sales/sale-returns.int.test.ts:275 (it.each IMPORT/HOROSHOP); apps/api/src/sales/sale-view.test.ts:195, :199; apps/web/src/components/SaleCard.test.tsx:118 | ok |
| AC-16 | apps/api/src/sales/sale-returns.service.ts:115 (the sale's fiscal status is not checked) | apps/api/src/sales/sale-returns.int.test.ts:303 (it.each SKIPPED/FAILED) | ok |
| AC-17 | apps/api/src/sales/sale-returns.service.ts:175 | apps/api/src/sales/sale-returns.int.test.ts:319 | ok |
| AC-18 | apps/api/src/sales/return-request.ts:20; apps/api/src/sales/sale-returns.service.ts:95, :187; apps/web/src/components/ReturnForm.tsx:99; apps/web/src/components/SaleCard.tsx:84 | apps/api/src/sales/return-request.test.ts:81; apps/api/src/sales/sale-returns.int.test.ts:331, :348; apps/web/src/components/ReturnForm.test.tsx:141; apps/web/src/components/MovementsTable.test.tsx:41 | ok |
| AC-19 | apps/api/src/sales/fiscal.service.ts:29; apps/api/src/sales/sale-returns.service.ts:192 | apps/api/src/sales/sale-returns.service.test.ts:45; apps/api/src/sales/fiscal.service.test.ts | ok |
| AC-20 | apps/api/src/sales/sale-returns.service.ts:199; apps/web/src/utils/returnMessage.ts:7 | apps/api/src/sales/sale-returns.service.test.ts:72; apps/api/src/sales/sale-returns.int.test.ts:379; apps/web/src/pages/SalesPage.test.tsx:204 | ok |
| AC-21 | apps/api/src/reports/reports.service.ts (salesByDay, UNION ALL with SaleReturn) | apps/api/src/reports/reports-returns.int.test.ts:209, :231 | ok |
| AC-22 | apps/api/src/reports/reports.service.ts (salesByGroup, UNION ALL with SaleReturnItem) | apps/api/src/reports/reports-returns.int.test.ts:327, :342 | ok |
| AC-23 | apps/api/src/reports/reports.service.ts (summary); apps/web/src/components/SalesSummary.tsx:39 | apps/api/src/reports/reports-returns.int.test.ts:83, :96, :131; apps/web/src/components/SalesSummary.test.tsx:20 | ok |
| AC-24 | apps/mcp/src/server.ts:34 (takes /reports/summary) | apps/mcp/src/server.test.ts:47, :55 | ok |

Contracts: the routes, statuses (201/400/404/409) and fields match contracts.md; money is `Decimal` on the server, strings in JSON (`toFixed(2)`); `summary.revenue` is now always a string. CLAUDE.md rules: the return, `returnedQuantity`, `Product.stock` and the `RETURN` movement are written in one transaction (apps/api/src/sales/sale-returns.service.ts:79-112); fiscalization is after the commit, and its failure does not cancel the return; components are presentational, requests go through `src/api/sales.ts` → `request.ts`. Tasks: T-01–T-15 are marked `[x]`, each has its own commit.

## Previous findings
—

## New findings
1. [minor] apps/web/src/components/ReturnForm.tsx:87 `NumberInput` uses Mantine's default `clampBehavior="blur"`, so while the field is focused, more than is left can be typed into it. Then "Total to refund" shows a sum larger than the rest of S, and Enter sends the form without limiting the value (the server answers 409, so the data is not damaged). AC-10 says: "the field does not let me type more than 1". The test ReturnForm.test.tsx:89 passes only because it does a `tab()` before the check. Fix: add `clampBehavior="strict"` and check the value without blur.
   → owner: fix it, task T-16.
2. [minor] apps/web/src/pages/SalesPage.tsx:61-69 if the return was created and the following `getSale` fails, the catch shows `notifyError` instead of `notifySuccess`. The seller sees an error after a return that was made and may make it a second time. Fix: show success right after `createSaleReturn`, and handle the card reload separately.
   → owner: fix it, task T-17.
3. [minor] apps/api/src/sales/sale-returns.service.ts:135-148 the checks go line by line, so for the request `[a line with too many, a foreign line]` the server answers 409 "You can return at most…", not 400 "This line is not from this sale". Contracts.md (the table, "the checks go from top to bottom") requires row 7 to be checked for all lines before rows 8–9. Fix: first check that all lines belong to the sale, then what is left.
   → owner: fix it, task T-18.
4. [minor] apps/api/src/sales/kyiv-day.ts:1 the store time zone is now set a second time (`KYIV_TIME_ZONE`) next to `STORE_TIME_ZONE` in apps/api/src/reports/reports.service.ts:12, while T-07 asked to take the same logic. Fix: extract one store time zone constant and use it in both places.
   → owner: fix it, task T-19.

## Checks
npm run typecheck: ok · npm test: 683 passed (316 + 10 + 357) · npm run test:int -w api: 49 passed · npm run test:e2e: 1 passed

## Verdict: approve

## Iteration 2 (2026-11-30, 9d15c2c)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/api/src/sales/sales.service.ts:31, apps/api/src/sales/kyiv-day.ts:46, apps/web/src/components/SalesTable.tsx:15, apps/web/src/pages/SalesPage.tsx:24 | apps/api/src/sales/sales.int.test.ts:102, :113, :123; apps/api/src/sales/sales.service.test.ts:158; apps/web/src/pages/SalesPage.test.tsx:102, :110; apps/web/src/components/SalesTable.test.tsx:25 | ok |
| AC-2 | apps/api/src/sales/sales.service.ts:43, apps/web/src/pages/SalesPage.tsx:39 | apps/api/src/sales/sales.service.test.ts:259, :277; apps/web/src/pages/SalesPage.test.tsx:129, :163 | ok |
| AC-3 | apps/api/src/sales/sale-view.ts:79, apps/web/src/components/SaleCard.tsx:52, :74 | apps/api/src/sales/sale-view.test.ts:101, :156; apps/web/src/components/SaleCard.test.tsx:71, :84 | ok |
| AC-4 | apps/api/src/sales/sale-returns.service.ts:78, :174-197; apps/web/src/pages/SalesPage.tsx:56-76; apps/web/src/utils/returnMessage.ts:5; apps/web/src/components/MovementsTable.tsx:20 | apps/api/src/sales/sale-returns.int.test.ts:98; apps/web/src/pages/SalesPage.test.tsx:186, :233; apps/web/src/components/MovementsTable.test.tsx:41; e2e/sale-returns.spec.ts:42 | ok |
| AC-5 | apps/api/src/sales/return-amount.ts:29 | apps/api/src/sales/return-amount.test.ts:30; apps/api/src/sales/sale-returns.int.test.ts:135 | ok |
| AC-6 | apps/api/src/sales/return-amount.ts:29 | apps/api/src/sales/return-amount.test.ts:41; apps/web/src/utils/returnAmount.test.ts:34 | ok |
| AC-7 | apps/api/src/sales/return-amount.ts:7, :29 | apps/api/src/sales/return-amount.test.ts:8, :53 | ok |
| AC-8 | apps/api/src/sales/return-amount.ts:29, apps/api/src/sales/sale-returns.service.ts:157 | apps/api/src/sales/sale-returns.int.test.ts:156 | ok |
| AC-9 | apps/web/src/components/ReturnForm.tsx:43, :108; apps/web/src/utils/returnAmount.ts:41 | apps/web/src/components/ReturnForm.test.tsx:45, :56, :65, :77, :100; apps/web/src/utils/returnAmount.test.ts:28 | ok |
| AC-10 | apps/api/src/sales/sale-returns.service.ts:150-156; apps/web/src/components/ReturnForm.tsx:87-102 | apps/api/src/sales/sale-returns.int.test.ts:170, :190, :206; apps/web/src/components/ReturnForm.test.tsx:89, :100, :112, :124, :135 | ok |
| AC-11 | apps/api/src/sales/return-request.ts:40; apps/web/src/components/ReturnForm.tsx:109 | apps/api/src/sales/return-request.test.ts:33-46; apps/web/src/components/ReturnForm.test.tsx:148 | ok |
| AC-12 | apps/api/src/sales/return-request.ts:48-63; apps/api/src/sales/sale-returns.service.ts:134-140 | apps/api/src/sales/return-request.test.ts:53-100; apps/api/src/sales/sale-returns.int.test.ts:228, :249 | ok |
| AC-13 | apps/api/src/sales/sale-view.ts:12, :96; apps/web/src/components/SaleCard.tsx:22, :37; apps/web/src/components/SalesTable.tsx:48 | apps/api/src/sales/sale-view.test.ts:20, :180; apps/web/src/components/SaleCard.test.tsx:110; apps/web/src/components/SalesTable.test.tsx:45 | ok |
| AC-14 | apps/api/src/sales/sale-returns.service.ts:84 (FOR UPDATE); the CHECK in apps/api/prisma/migrations/20261201120000_sale_returns/migration.sql:58 | apps/api/src/sales/sale-returns.int.test.ts:282; apps/api/src/sales/sale-returns-schema.int.test.ts:61 | ok |
| AC-15 | apps/api/src/sales/sale-returns.service.ts:123; apps/api/src/sales/sale-view.ts:96; apps/web/src/components/SaleCard.tsx:37 | apps/api/src/sales/sale-returns.int.test.ts:306, :326; apps/api/src/sales/sale-view.test.ts:195, :199; apps/web/src/components/SaleCard.test.tsx:118 | ok |
| AC-16 | apps/api/src/sales/sale-returns.service.ts:115 (the sale's fiscal status is not checked) | apps/api/src/sales/sale-returns.int.test.ts:335 | ok |
| AC-17 | apps/api/src/sales/sale-returns.service.ts:183 (stock increment without changing archived) | apps/api/src/sales/sale-returns.int.test.ts:351 | ok |
| AC-18 | apps/api/src/sales/return-request.ts:20; apps/api/src/sales/sale-returns.service.ts:95, :195; apps/web/src/components/ReturnForm.tsx:106; apps/web/src/components/SaleCard.tsx:84 | apps/api/src/sales/return-request.test.ts:81; apps/api/src/sales/sale-returns.int.test.ts:363, :380; apps/web/src/components/ReturnForm.test.tsx:165, :193; apps/web/src/components/MovementsTable.test.tsx:41 | ok |
| AC-19 | apps/api/src/sales/fiscal.service.ts:29; apps/api/src/sales/sale-returns.service.ts:200 | apps/api/src/sales/sale-returns.service.test.ts:45; apps/api/src/sales/fiscal.service.test.ts | ok |
| AC-20 | apps/api/src/sales/sale-returns.service.ts:207-216; apps/web/src/utils/returnMessage.ts:7; apps/web/src/pages/SalesPage.tsx:68 | apps/api/src/sales/sale-returns.service.test.ts:72; apps/api/src/sales/sale-returns.int.test.ts:411; apps/web/src/pages/SalesPage.test.tsx:204, :248 | ok |
| AC-21 | apps/api/src/reports/reports.service.ts:115-128 (salesByDay, UNION ALL with SaleReturn) | apps/api/src/reports/reports-returns.int.test.ts:209, :231 | ok |
| AC-22 | apps/api/src/reports/reports.service.ts (salesByGroup, UNION ALL with SaleReturnItem) | apps/api/src/reports/reports-returns.int.test.ts:327, :342 | ok |
| AC-23 | apps/api/src/reports/reports.service.ts (summary); apps/web/src/components/SalesSummary.tsx:39 | apps/api/src/reports/reports-returns.int.test.ts:83, :96, :131; apps/web/src/components/SalesSummary.test.tsx:20 | ok |
| AC-24 | apps/mcp/src/server.ts:34 (takes /reports/summary) | apps/mcp/src/server.test.ts:47, :55 | ok |

The iteration 2 diff (`git diff 167a8f1..HEAD`): only T-16–T-19, the contracts and the return transaction did not change. Tasks: T-01–T-19 are marked `[x]`; T-16 (0b857d9), T-17 (2f67505), T-18 (9d15c2c), T-19 (fb2b170) have a separate commit each.

## Previous findings
- [1.1] fixed: apps/web/src/components/ReturnForm.tsx:96-102 — our own `onChange` cuts a value larger than `remaining` down to `remaining` at once, so neither the field nor the sum in "Total to refund" can exceed what is left even before blur. Tests without removing the focus: ReturnForm.test.tsx:100 (the field is focused, value `2`, sum `200,00`) and :112 (Enter after `5` sends `quantity: 2`). Instead of `clampBehavior="strict"` from the DoD, cutting in `onChange` is used; the tests confirm the behaviour AC-10 requires.
- [1.2] fixed: apps/web/src/pages/SalesPage.tsx:60-75 — only `createSaleReturn` is in the `try`; then the modal closes, `notifySuccess` is shown, a `getSale` error goes to a separate `notifyError`, and `handleReturn` returns `true`. Tests: SalesPage.test.tsx:233 (AC-4) and :248 (AC-20), both check that `createSaleReturn` was called once.
- [1.3] fixed: apps/api/src/sales/sale-returns.service.ts:134-140 — the first pass checks that all lines belong to the sale, and only then the second pass checks what is left (409). Test: sale-returns.int.test.ts:249 (`it.each` for both orders) → 400 "This line is not from this sale", nothing is written, `stock`/`returnedQuantity` unchanged.
- [1.4] fixed: `STORE_TIME_ZONE` is defined once in apps/api/src/sales/kyiv-day.ts:2 and imported in apps/api/src/reports/reports.service.ts:4; `KYIV_TIME_ZONE` is gone (grep over `apps/api/src`). The existing tests did not change and are green (reports.service.test.ts:82).

## New findings
—

## Checks
npm run typecheck: ok · npm test: 687 passed (316 + 10 + 361) · npm run test:int -w api: 51 passed · npm run test:e2e: 1 passed

## Verdict: approve
