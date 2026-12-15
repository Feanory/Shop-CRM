# Test plan: Product search at the till and selling below zero

| Criterion | Level | Test file | Edge cases |
|---|---|---|---|
| AC-1 | page | `apps/web/src/pages/PosPage.test.tsx` | focus in the scanner after rendering |
| AC-2 | page | `PosPage.test.tsx` | no request while typing; exactly one after 300 ms; the query text is trimmed |
| AC-3 | page (+ existing unit `product-search.test.ts`) | `PosPage.test.tsx` | a brand and a SKU in another case are passed as is; the API does the matching |
| AC-4 | component | `apps/web/src/components/ProductPicker.test.tsx` | without a brand; `showCost` together with `price="retail"` does not show the purchase price |
| AC-5 | page | `PosPage.test.tsx` | `pageSize: 8` in the request |
| AC-6 | page | `PosPage.test.tsx` | an empty response → "Nothing found", the cart is unchanged |
| AC-7 | page | `PosPage.test.tsx` | empty text; only spaces |
| AC-8 | page + e2e | `PosPage.test.tsx`, `e2e/pos-name-search.spec.ts` | cleared field, hidden results, focus in the scanner |
| AC-9 | page | `PosPage.test.tsx` | the same line, quantity 2 |
| AC-10 | page | `PosPage.test.tsx` | 500 from the API; network; the scanner still works |
| AC-10a | component + page | `ProductPicker.test.tsx`, `PosPage.test.tsx` | old results under a new text; an error after a successful search; clearing the field during a request |
| AC-11 | unit + component + page | `utils/cart.test.ts`, `CartTable.test.tsx`, `PosPage.test.tsx` | stock 0; payment is available |
| AC-12 | unit + component | `cart.test.ts`, `CartTable.test.tsx` | exactly the stock; 1 more; back |
| AC-12a | unit + component | `cart.test.ts`, `CartTable.test.tsx` | negative stock |
| AC-13 | unit + integration (Postgres) + e2e | `sale-totals.test.ts`, `sales.int.test.ts`, `e2e/pos-name-search.spec.ts` | stock 0 → −1; a `SALE` −1 movement |
| AC-14 | integration | `apps/api/src/sales/sales.int.test.ts` | the quantity is 2 more than the stock |
| AC-15 | integration | `sales.int.test.ts` | two parallel sales; exactly −1; two movements |
| AC-16 | integration | `sales.int.test.ts` | one line below zero, the other not, in one sale |
| AC-17 | integration + e2e | `apps/api/src/products/negative-stock.int.test.ts`, `e2e/pos-name-search.spec.ts` | the `out`/`low` filters; low-stock with min. 0 |
| AC-18 | integration | `negative-stock.int.test.ts` | stock-value without negative ones |
| AC-19 | integration | `negative-stock.int.test.ts` | a receipt at −2: the average = the delivery price |
| AC-20 | unit + integration | `stocktake-math.test.ts`, `negative-stock.int.test.ts` | −2 → 3, +5 |
| AC-21 | integration | `negative-stock.int.test.ts` | a return at −1 → 0 |
| AC-22 | integration (+ the existing web test `StockOperationForm`) | `negative-stock.int.test.ts` | a write-off from stock 0 |
| AC-23 | unit + integration | `sale-totals.test.ts`, `sales.int.test.ts` | an unknown product together with an archived one → `404` |
| AC-24 | page | `PosPage.test.tsx` | a scan of an archived product; the cart is unchanged |
| AC-25 | unit + integration | `sale-totals.test.ts`, `sales.service.test.ts`, `sales.int.test.ts` | an archived product in a sale with an active one → nothing is written; `updateMany` count 0 |
| AC-26 | unit + integration | `stocktake-math.test.ts`, `negative-stock.int.test.ts` | a sale after the count → −1 |
| AC-27 | component | `ProductPicker.test.tsx` | default props; `hideStock` |

Levels: unit (Vitest, mocked Prisma) · integration (Testcontainers, real Postgres) · component/page (Testing Library) · e2e (Playwright).

Hard path: every stock criterion (AC-13…AC-22, AC-25, AC-26) has an integration test on Postgres; the main flow is e2e (T-06).

## Handoff
All 29 criteria have a test. Next: /implement pos-name-search T-01.
