# Review: Product search at the till and selling below zero

<!-- the reviewer appends each new iteration at the bottom; earlier ones do not change -->

## Iteration 1 (2026-12-03, 3f91047)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/web/src/pages/PosPage.tsx:107, apps/web/src/components/ProductPicker.tsx:66 | apps/web/src/pages/PosPage.test.tsx:160 | ok |
| AC-2 | apps/web/src/pages/PosPage.tsx:39-53; the active filter apps/api/src/products/product-search.ts (unchanged) | apps/web/src/pages/PosPage.test.tsx:167; apps/api/src/products/product-search.test.ts:8 | ok |
| AC-3 | apps/web/src/pages/PosPage.tsx:46 (the text as is); apps/api/src/products/product-search.ts (insensitive, unchanged) | apps/api/src/products/product-search.test.ts:17 (API only, no page test, see finding 1) | ok |
| AC-4 | apps/web/src/components/ProductPicker.tsx:25-45 | apps/web/src/components/ProductPicker.test.tsx:85, :95, :104, :113, :130 | ok |
| AC-5 | apps/web/src/pages/PosPage.tsx:28,46 | apps/web/src/pages/PosPage.test.tsx:177 (`pageSize: 8`); apps/api/src/products/products.service.test.ts:47 (sorting by name) | ok |
| AC-6 | apps/web/src/components/ProductPicker.tsx:60 | apps/web/src/pages/PosPage.test.tsx:180 | ok |
| AC-7 | apps/web/src/pages/PosPage.tsx:43-45 | apps/web/src/pages/PosPage.test.tsx:190 | ok |
| AC-8 | apps/web/src/pages/PosPage.tsx:68-72 | apps/web/src/pages/PosPage.test.tsx:201; e2e/pos-name-search.spec.ts:22 | ok |
| AC-9 | apps/web/src/pages/PosPage.tsx:69 (`addToCart`) | apps/web/src/pages/PosPage.test.tsx:215 | ok |
| AC-10 | apps/web/src/pages/PosPage.tsx:42 (`useLoad` → `notifyError`) | apps/web/src/pages/PosPage.test.tsx:236 | ok |
| AC-10a | apps/web/src/pages/PosPage.tsx:51-53; apps/web/src/components/ProductPicker.tsx:60 | apps/web/src/pages/PosPage.test.tsx:247, :266; apps/web/src/components/ProductPicker.test.tsx:173 | ok |
| AC-11 | apps/web/src/utils/cart.ts:50; apps/web/src/components/CartTable.tsx:37-44 | apps/web/src/utils/cart.test.ts:150; apps/web/src/components/CartTable.test.tsx:75; apps/web/src/pages/PosPage.test.tsx:288 | ok |
| AC-12 | apps/web/src/utils/cart.ts:50; apps/web/src/components/CartTable.tsx:39 | apps/web/src/utils/cart.test.ts:142, :146; apps/web/src/components/CartTable.test.tsx:81, :87, :93 | ok |
| AC-12a | apps/web/src/components/CartTable.tsx:41 | apps/web/src/utils/cart.test.ts:154; apps/web/src/components/CartTable.test.tsx:104 | ok |
| AC-13 | apps/api/src/sales/sale-totals.ts:64; apps/api/src/sales/sales.service.ts:106-118 | apps/api/src/sales/sales.int.test.ts:74; apps/api/src/sales/sale-totals.test.ts:123; e2e/pos-name-search.spec.ts:9 | ok |
| AC-14 | apps/api/src/sales/sales.service.ts:109-112 | apps/api/src/sales/sales.int.test.ts:86; apps/api/src/sales/sales.service.test.ts:127 | ok |
| AC-15 | apps/api/src/sales/sales.service.ts:109-112 (atomic `decrement`) | apps/api/src/sales/sales.int.test.ts:97 | ok |
| AC-16 | apps/api/src/sales/sales.service.ts:106-118 | apps/api/src/sales/sales.int.test.ts:111 | ok |
| AC-17 | apps/web/src/components/ProductsTable.tsx:29-31; apps/api/src/reports/reports.service.ts:41 (unchanged) | apps/api/src/products/negative-stock.int.test.ts:115; e2e/pos-name-search.spec.ts:36-41 | ok |
| AC-18 | apps/api/src/reports/reports.service.ts:196 (unchanged) | apps/api/src/products/negative-stock.int.test.ts:127, :135 | ok |
| AC-19 | apps/api/src/receipts/receipt-costs.ts:31 (unchanged) | apps/api/src/products/negative-stock.int.test.ts:90 | ok |
| AC-20 | apps/api/src/stocktakes/stocktake-math.ts:45-47; apps/api/src/stocktakes/stocktakes.service.ts:193 | apps/api/src/products/negative-stock.int.test.ts:77; apps/api/src/stocktakes/stocktake-math.test.ts:48; apps/api/src/stocktakes/stocktakes.service.test.ts:301 | ok |
| AC-21 | apps/api/src/sales/sale-returns.service.ts:192 (unchanged) | apps/api/src/products/negative-stock.int.test.ts:101 | ok |
| AC-22 | apps/api/src/products/products.service.ts:88 (unchanged) | apps/api/src/products/negative-stock.int.test.ts:147 | ok |
| AC-23 | apps/api/src/sales/sale-totals.ts:61-63 | apps/api/src/sales/sales.int.test.ts:169; apps/api/src/sales/sale-totals.test.ts:160 | ok |
| AC-24 | apps/web/src/pages/PosPage.tsx:58-61 | apps/web/src/pages/PosPage.test.tsx:276 | ok |
| AC-25 | apps/api/src/sales/sale-totals.ts:64-66; apps/api/src/sales/sales.service.ts:109-116 | apps/api/src/sales/sales.int.test.ts:133, :147; apps/api/src/sales/sales.service.test.ts:141, :149; apps/api/src/sales/sale-totals.test.ts:139, :146 | ok |
| AC-26 | apps/api/src/stocktakes/stocktake-math.ts:45-47 | apps/api/src/products/negative-stock.int.test.ts:60; apps/api/src/stocktakes/stocktake-math.test.ts:42; apps/api/src/stocktakes/stocktakes.service.test.ts:283 | ok |
| AC-27 | apps/web/src/components/ProductPicker.tsx:25-45 (defaults `price='cost'`, `showBrand=false`, `answered=true`) | apps/web/src/components/ProductPicker.test.tsx:50, :56, :145, :164 | ok |

Contracts: `POST /api/sales` without the stock check, `400 Product "…" is archived` with a transaction rollback, the order 404 → archived → discounts; `adjustment(counted, expected)` without the cut-off; the props of `ProductPicker` and `CartTable` match `contracts.md`. Money did not change (`Decimal` on the server). CLAUDE.md rules: the sale, `decrement` and `StockMovement` in one transaction; fiscalization after the commit is unchanged; components without API calls, errors through `notifyError`, no `useMemo`/`useCallback`. No traces of the old messages `Not enough stock…`/`Stock changed for product…` in sales. All 6 tasks in `tasks.md` are marked `[x]`, each has its own commit (6880c50, 7bbe0a3, 295c4cf, 31db370, 6060c84, 3f91047).

## Previous findings
—

## New findings
1. [minor] apps/web/src/pages/PosPage.test.tsx:159 — the test plan has a page test for AC-3 (the brand "kallos" and the SKU "kl-205" in another case are passed to the request as is); it is missing, the criterion is covered only by the filter unit test apps/api/src/products/product-search.test.ts:17. Fix: add a test to `PosPage.test.tsx` that "kl-205" goes into `getProducts({ q: 'kl-205', pageSize: 8 })` and only "Шампунь Kallos" is shown.
   - Owner: fix it → T-07.
2. [minor] apps/web/src/pages/PosPage.test.tsx:236, :247 — edge cases from the plan are not checked: after a search error the scanner still adds a product (AC-10), and a late response after clearing the field or clicking a result does not show the list again (AC-10a). The code handles it (`PosPage.tsx:51`, `text === ''` → `answered = false`). Fix: add two page tests: a scan after a search error and clearing the field before the response.
   - Owner: fix it → T-07.

## Checks
npm run typecheck: ok · npm test: 1178 passed (639 + 15 + 524, 156 files) · npm run test:int -w api: 121 passed (10 files). The reviewer did not run `npm run test:e2e`.

## Verdict: approve

## Iteration 2 (2026-12-03, f6787d4)
After iteration 1 (3f91047) only `apps/web/src/pages/PosPage.test.tsx` (+67 lines, T-07 commit f6787d4) and the feature documents changed; production code did not change, so the code references from iteration 1 are still valid. The updated test rows are below.

| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/web/src/pages/PosPage.tsx:107, apps/web/src/components/ProductPicker.tsx:66 | apps/web/src/pages/PosPage.test.tsx:160 | ok |
| AC-2 | apps/web/src/pages/PosPage.tsx:39-53 | apps/web/src/pages/PosPage.test.tsx:167; apps/api/src/products/product-search.test.ts:8 | ok |
| AC-3 | apps/web/src/pages/PosPage.tsx:46; apps/api/src/products/product-search.ts (unchanged) | apps/web/src/pages/PosPage.test.tsx:276; apps/api/src/products/product-search.test.ts:17 | ok |
| AC-4 | apps/web/src/components/ProductPicker.tsx:25-45 | apps/web/src/components/ProductPicker.test.tsx:85, :95, :104, :113, :130 | ok |
| AC-5 | apps/web/src/pages/PosPage.tsx:28,46 | apps/web/src/pages/PosPage.test.tsx:167 (`pageSize: 8`); apps/api/src/products/products.service.test.ts:47 | ok |
| AC-6 | apps/web/src/components/ProductPicker.tsx:60 | apps/web/src/pages/PosPage.test.tsx:180 | ok |
| AC-7 | apps/web/src/pages/PosPage.tsx:43-45 | apps/web/src/pages/PosPage.test.tsx:190 | ok |
| AC-8 | apps/web/src/pages/PosPage.tsx:68-72 | apps/web/src/pages/PosPage.test.tsx:201; e2e/pos-name-search.spec.ts:22 | ok |
| AC-9 | apps/web/src/pages/PosPage.tsx:69 | apps/web/src/pages/PosPage.test.tsx:215 | ok |
| AC-10 | apps/web/src/pages/PosPage.tsx:42 | apps/web/src/pages/PosPage.test.tsx:236, :294 | ok |
| AC-10a | apps/web/src/pages/PosPage.tsx:51-53; apps/web/src/components/ProductPicker.tsx:60 | apps/web/src/pages/PosPage.test.tsx:247, :266, :306, :321; apps/web/src/components/ProductPicker.test.tsx:173 | ok |
| AC-11 | apps/web/src/utils/cart.ts:50; apps/web/src/components/CartTable.tsx:37-44 | apps/web/src/utils/cart.test.ts:150; apps/web/src/components/CartTable.test.tsx:75; apps/web/src/pages/PosPage.test.tsx:355 | ok |
| AC-12 | apps/web/src/utils/cart.ts:50; apps/web/src/components/CartTable.tsx:39 | apps/web/src/utils/cart.test.ts:142, :146; apps/web/src/components/CartTable.test.tsx:81, :87, :93 | ok |
| AC-12a | apps/web/src/components/CartTable.tsx:41 | apps/web/src/utils/cart.test.ts:154; apps/web/src/components/CartTable.test.tsx:104 | ok |
| AC-13 | apps/api/src/sales/sale-totals.ts:64; apps/api/src/sales/sales.service.ts:106-118 | apps/api/src/sales/sales.int.test.ts:74; apps/api/src/sales/sale-totals.test.ts:123; e2e/pos-name-search.spec.ts:9 | ok |
| AC-14 | apps/api/src/sales/sales.service.ts:109-112 | apps/api/src/sales/sales.int.test.ts:86; apps/api/src/sales/sales.service.test.ts:127 | ok |
| AC-15 | apps/api/src/sales/sales.service.ts:109-112 | apps/api/src/sales/sales.int.test.ts:97 | ok |
| AC-16 | apps/api/src/sales/sales.service.ts:106-118 | apps/api/src/sales/sales.int.test.ts:111 | ok |
| AC-17 | apps/web/src/components/ProductsTable.tsx:29-31; apps/api/src/reports/reports.service.ts:41 | apps/api/src/products/negative-stock.int.test.ts:115; e2e/pos-name-search.spec.ts:36-41 | ok |
| AC-18 | apps/api/src/reports/reports.service.ts:196 | apps/api/src/products/negative-stock.int.test.ts:127, :135 | ok |
| AC-19 | apps/api/src/receipts/receipt-costs.ts:31 | apps/api/src/products/negative-stock.int.test.ts:90 | ok |
| AC-20 | apps/api/src/stocktakes/stocktake-math.ts:45-47; apps/api/src/stocktakes/stocktakes.service.ts:193 | apps/api/src/products/negative-stock.int.test.ts:77; apps/api/src/stocktakes/stocktake-math.test.ts:48; apps/api/src/stocktakes/stocktakes.service.test.ts:301 | ok |
| AC-21 | apps/api/src/sales/sale-returns.service.ts:192 | apps/api/src/products/negative-stock.int.test.ts:101 | ok |
| AC-22 | apps/api/src/products/products.service.ts:88 | apps/api/src/products/negative-stock.int.test.ts:147 | ok |
| AC-23 | apps/api/src/sales/sale-totals.ts:61-63 | apps/api/src/sales/sales.int.test.ts:169; apps/api/src/sales/sale-totals.test.ts:160 | ok |
| AC-24 | apps/web/src/pages/PosPage.tsx:58-61 | apps/web/src/pages/PosPage.test.tsx:343 | ok |
| AC-25 | apps/api/src/sales/sale-totals.ts:64-66; apps/api/src/sales/sales.service.ts:109-116 | apps/api/src/sales/sales.int.test.ts:133, :147; apps/api/src/sales/sales.service.test.ts:141, :149; apps/api/src/sales/sale-totals.test.ts:139, :146 | ok |
| AC-26 | apps/api/src/stocktakes/stocktake-math.ts:45-47 | apps/api/src/products/negative-stock.int.test.ts:60; apps/api/src/stocktakes/stocktake-math.test.ts:42; apps/api/src/stocktakes/stocktakes.service.test.ts:283 | ok |
| AC-27 | apps/web/src/components/ProductPicker.tsx:25-45 | apps/web/src/components/ProductPicker.test.tsx:50, :56, :145, :164 | ok |

Tasks: all 7 in `tasks.md` are marked `[x]`, each with its own commit (T-07 — f6787d4, tests only, as the task's checklist says).

## Previous findings
- [1.1] fixed: apps/web/src/pages/PosPage.test.tsx:276 — "kallos" goes into `getProducts({ q: 'kallos', pageSize: 8 })` and shows both Kallos products; "kl-205" goes into `getProducts({ q: 'kl-205', pageSize: 8 })` and shows only "Шампунь Kallos".
- [1.2] fixed: apps/web/src/pages/PosPage.test.tsx:294 — after a search error a scan of "111" adds "Мило" and the total is 50.00 UAH (AC-10); :306 — a response that came after clearing the field shows neither the list nor "Nothing found"; :321 — after a click on a result a late response does not show the list again, the field is empty, the product name is only in the cart (AC-10a).

## New findings
—

## Checks
npm run typecheck: ok · npm test: 1182 passed (639 + 15 + 528, 156 files) · npm run test:int -w api: 121 passed (10 files; "Error: PRRO down" in the log is the expected output of the fiscalization test). The reviewer did not run `npm run test:e2e`.

## Verdict: approve
