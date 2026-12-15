# Tasks: Product search at the till and selling below zero

Order: T-01 → T-02 → T-03 → T-04 → T-05 → T-06. T-01/T-02 (API) and T-03/T-04 (web components) do not depend on each other; T-05 needs T-03 and T-04; T-06 needs all of them.
After every task `npm run typecheck` and `npm test` are green; for T-01, T-02 also `npm run test:int -w api`.

Some existing tests check the old behaviour (rejecting a shortage, cutting a stocktake off at 0). `test-writer` rewrites them in the task that changes this behaviour; `implementer` does not touch tests.

---

### [x] T-01 Sale without stock check, archived products rejected
Depends on: — · Closes: AC-13, AC-14, AC-15, AC-16, AC-23, AC-25
Files:
- `apps/api/src/sales/sale-totals.ts`, `apps/api/src/sales/sale-totals.test.ts`
- `apps/api/src/sales/sales.service.ts`, `apps/api/src/sales/sales.service.test.ts`
- `apps/api/src/sales/sales.int.test.ts`

Context (copied, with its source):
- [spec.md#AC-13] Stock 0, price 120.00 UAH. A sale of 1 pc for cash goes through; stock −1; a `SALE` −1 movement for this sale.
- [spec.md#AC-14] Stock 1, a sale of 3 pcs → stock −2, a `SALE` −3 movement.
- [spec.md#AC-15] Stock 1, two tills sell 1 pc each at the same time → both sales go through, stock exactly −1, two `SALE` movements of −1 each.
- [spec.md#AC-16] Cream (stock 0) and shampoo (stock 5), 1 pc each → one sale with both lines; stocks −1 and 4.
- [spec.md#AC-23] A line with `productId` 999, which does not exist → the sale is rejected (as now, `404`), stock and movements do not change.
- [spec.md#AC-25] The archived "Мус Old" (stock 0) in `POST /api/sales` → `400` 'Product "Мус Old" is archived', no sale is created, stock and movements do not change.
- [contracts.md#POST /api/sales]
  - `calculateSaleTotals`: remove the branch `product.stock < line.quantity`; `PricedProduct` without `stock`, with `isActive: boolean`; `isActive === false` → `BadRequestException('Product "<name>" is archived')`. Order: unknown product (`404`) → archived (`400`) → discounts.
  - `saveSale`: `tx.product.updateMany({ where: { id, isActive: true }, data: { stock: { decrement: q } } })`; `count === 0` → `BadRequestException('Product "<name>" is archived')` (the product was archived between the read and the write), the transaction rolls back.
  - The messages `Not enough stock…` and `Stock changed for product N, retry` are no longer returned.

Checklist: the sale, the stock decrease and the `StockMovement` in one transaction · the decrease is atomic (`decrement`) · money only as `Decimal`, the totals calculation does not change · the controller and the DTO do not change.
Definition of done:
- unit `sale-totals.test.ts`: a quantity larger than the stock is calculated without an error; archived → `400` with the text; unknown → `404` before archived.
- unit `sales.service.test.ts`: `updateMany` with `{ id, isActive: true }` and no condition on `stock`; `count 0` → `400` "… is archived".
- integration `sales.int.test.ts`: AC-13, AC-14, AC-16 (stock and movements), AC-15 (two parallel sales → −1, two movements; replaces the test "only one of two concurrent sales"), AC-25 (nothing is written); the test "rejects a sale over the stock" is replaced with a sale below zero.

---

### [x] T-02 Stocktake without the zero clamp; negative stock regression tests
Depends on: — · Closes: AC-19, AC-20, AC-21, AC-26 (and fixes AC-17, AC-18, AC-22 with tests at the API level)
Files:
- `apps/api/src/stocktakes/stocktake-math.ts`, `apps/api/src/stocktakes/stocktake-math.test.ts`
- `apps/api/src/stocktakes/stocktakes.service.ts`, `apps/api/src/stocktakes/stocktakes.service.test.ts`
- new: `apps/api/src/products/negative-stock.int.test.ts`

Context (copied, with its source):
- [spec.md#AC-26] Stock 3; the stocktake counted 1; after the count, before posting, 2 were sold (stock 1). Posting → stock −1, an `ADJUSTMENT` −2 movement.
- [spec.md#AC-20] Stock −2, the stocktake records 3 → stock 3, `ADJUSTMENT` +5.
- [spec.md#AC-19] Stock −2, purchase price 60.00; a receipt of 10 pcs at 70.00 → stock 8, purchase price 70.00.
- [spec.md#AC-21] Stock −1; a return of 1 pc from the sale → stock 0, a `RETURN` +1 movement.
- [spec.md#AC-17] Stock −1: in the filter `stock=out`, not in `stock=low`; in `GET /reports/low-stock` (min. stock 0).
- [spec.md#AC-18] Stock −1, purchase price 60.00: not counted in `GET /reports/stock-value` (neither −1 pc nor −60.00).
- [spec.md#AC-22] Stock 0, a write-off of 1 pc → `400`, stock 0.
- [contracts.md#Posting a stocktake] `adjustment(counted, expected)` = `counted − expected`, without the cut-off; remove the `currentStock` parameter; the call is in `stocktakes.service.ts:193`.

Checklist: posting a stocktake is one transaction with `ADJUSTMENT` movements · `costTotals` from the same difference · money as `Decimal`.
Definition of done:
- unit `stocktake-math.test.ts`: `adjustment(1, 3)` = −2, `adjustment(3, -2)` = 5; the old cut-off test (`adjustment(0, 3, 2)` = −2) is rewritten.
- integration `negative-stock.int.test.ts`: AC-26 and AC-20 (posting a stocktake), AC-19 (posting a receipt), AC-21 (a return), AC-17 (filters and low-stock), AC-18 (stock-value), AC-22 (a write-off). The tests AC-17…AC-22, except AC-20/AC-26, fix the existing behaviour and may be green right away — test-writer marks them so in its report.

---

### [x] T-03 ProductPicker: retail price, brand, answered
Depends on: — · Closes: AC-4, AC-27 (and the component part of AC-10, AC-10a)
Files: `apps/web/src/components/ProductPicker.tsx`, `apps/web/src/components/ProductPicker.test.tsx`

Context (copied, with its source):
- [spec.md#AC-4] The row: the name; below it "Kallos · KL-101 · in stock 4"; on the right the retail price "189.00 UAH". Nobody sees the purchase price at the till. Without a brand — "KL-101 · in stock 4".
- [spec.md#AC-27] In a receipt — "SKU · in stock N" and the purchase price on the right; in a stocktake (`hideStock`) — only the SKU, without stock and price.
- [contracts.md#ProductPicker] New optional props:
  ```ts
  /** What price to show on the right: purchase price (receipts, default) or retail price (till). */
  price?: 'cost' | 'retail';
  /** Show the brand before the SKU: "Kallos · KL-101 · in stock 4". */
  showBrand?: boolean;
  /** False while the results do not answer the current text (typing, loading, failed request). Default true. */
  answered?: boolean;
  ```
  `price: 'retail'` → `formatMoney(retailPrice)`, never `purchasePrice`, regardless of `showCost`; `hideStock` hides both the stock and the price. A `null`/empty brand is skipped together with " · ". "Nothing found" only when `answered`, the text is not empty, `!loading`, `results` is empty.

Checklist: a presentational component, no API calls · only Mantine and style props · arrow functions · the default values give the current look.
Definition of done: `ProductPicker.test.tsx` — the retail price and the brand with `price="retail" showBrand`; without a brand; `purchasePrice` is not shown with `price="retail"` even with `showCost`; the default look is as before (existing tests are green); `answered={false}` hides "Nothing found".

---

### [x] T-04 Cart shortage badge
Depends on: — · Closes: AC-11, AC-12, AC-12a
Files: `apps/web/src/utils/cart.ts`, `apps/web/src/utils/cart.test.ts`, `apps/web/src/components/CartTable.tsx`, `apps/web/src/components/CartTable.test.tsx`

Context (copied, with its source):
- [spec.md#AC-11] The cream with stock 0 in the cart → a yellow badge "in stock 0"; the payment buttons are available.
- [spec.md#AC-12] Stock 2, 2 pcs — no badge; 3 pcs — "in stock 2"; 2 pcs again — it disappears.
- [spec.md#AC-12a] Stock −1 → "in stock -1" (an ordinary minus on the screen).
- [contracts.md#CartTable] `Badge color="yellow"` below the name, the text `in stock ${line.product.stock}` when `line.quantity > line.product.stock`. A new pure helper `isShort(line)` in `utils/cart.ts`. The empty cart text: "The cart is empty. Scan or find a product."

Checklist: the logic is in `utils/`, the component only displays · no `useMemo` · Mantine `Badge`.
Definition of done: `cart.test.ts` — `isShort` for 2/2, 3/2, 1/0, 1/−1; `CartTable.test.tsx` — the badge is there/not there for these cases, the new empty cart text.

---

### [x] T-05 Till: name search, archived scan, focus
Depends on: T-03, T-04 · Closes: AC-1, AC-2, AC-3, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10, AC-10a, AC-24 (and the page part of AC-11, AC-13)
Files: `apps/web/src/pages/PosPage.tsx`, `apps/web/src/pages/PosPage.test.tsx`

Context (copied, with its source):
- [spec.md#AC-1] Below the scanner field, the search field "Or find by name or SKU"; the cursor is in the scanner field.
- [spec.md#AC-2/AC-3/AC-5] While I type — no request; after 300 ms without key presses — one request `getProducts({ q: 'мус', pageSize: 8 })`; only the active products found are shown (the API filters).
- [spec.md#AC-6/AC-7] "xyz" without matches → "Nothing found"; empty text or spaces — no request, no list.
- [spec.md#AC-8/AC-9] A click → +1 in the cart (the same line if the product is already there); the search field is cleared, the list is hidden, focus in the scanner field.
- [spec.md#AC-10/AC-10a] A search error → `notifyError`, the cart is unchanged; old results are not shown and cannot be clicked for a new text; "Nothing found" only for a response to the current text.
- [spec.md#AC-24] A scan of the archived "Мус Old" → `notifyError` 'Product "Мус Old" is archived', the cart is unchanged, the cursor is in the scanner.
- [ux-flow.md#Till page state] `text = search.trim()`, `debouncedText = debouncedSearch.trim()` (`useDebouncedValue(search, 300)`); `found = useLoad(() => debouncedText ? getProducts({ q: debouncedText, pageSize: 8 }).then((page) => ({ query: debouncedText, items: page.items })) : Promise.resolve(null), [debouncedText])`; `answered = text !== '' && found.data?.query === text`; `results = answered ? found.data.items : []`; `loading = text !== '' && !answered && (text !== debouncedText || found.loading)`. Picker: `price="retail" showBrand answered={answered}`.

Checklist: the page loads data, components only display · API through `src/api/products` · errors through `notifyError` · no `useMemo`/`useCallback` · arrow functions.
Definition of done: `PosPage.test.tsx` (mocked `api/products`, `api/sales`, `utils/notify`, fake timers or `waitFor`) — one test each for AC-1, AC-2 (one request after the pause), AC-6, AC-7, AC-8 (cart, cleared field, focus), AC-9, AC-10, AC-10a (old results are not visible under a new text; no "Nothing found" after an error), AC-24; paying for a cart with a product with stock 0 calls `createSale` (AC-11/AC-13 on the page).

---

### [x] T-06 E2E: sell a product found by name into minus
Depends on: T-01 … T-05 · Closes: e2e for AC-8, AC-13, AC-17
Files: new `e2e/pos-name-search.spec.ts`

Context (copied, with its source):
- Main flow: a seller at the till searches for "Nivea" (stock 0), clicks the result, sees the badge "in stock 0", takes cash → the notification "Sale #… for 120.00 UAH, …"; the owner in "Products" sees the stock "-1" (red badge).
- Prepare the data through the API, as in `e2e/sale-returns.spec.ts`; login — `e2e/auth.ts`.

Checklist: its own stand (Testcontainers, API :3100, Vite :5174), the dev database is not touched.
Definition of done: `npm run test:e2e` is green with the new scenario.

### [x] T-07 (review 1.1, 1.2) Till page tests for AC-3, AC-10, AC-10a edge cases
Depends on: T-05 · Closes: AC-3, AC-10, AC-10a (extra page tests)
Files: `apps/web/src/pages/PosPage.test.tsx`

Context (copied, with its source):
- [review.md#1.1] A page test for AC-3: "kl-205" goes into `getProducts({ q: 'kl-205', pageSize: 8 })` and only "Шампунь Kallos" is shown; the same for the brand "kallos".
- [review.md#1.2] AC-10: after a search error the scanner still adds a product to the cart. AC-10a: a response that came after clearing the field (and after a click on a result) does not show the list again.
- The code already exists (`PosPage.tsx`), so the tests fix the behaviour and may be green right away; the implementer is not needed if they are green.

Checklist: mock `api/products`, `api/sales`, `utils/notify`; no production code changes.
Definition of done: the new tests in `PosPage.test.tsx` are green; `npm test` is green.

## Handoff
6 tasks. Order: T-01 → T-02 → T-03 → T-04 → T-05 → T-06. Next: /implement pos-name-search T-01.
