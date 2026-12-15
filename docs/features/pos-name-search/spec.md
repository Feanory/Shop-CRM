# Product search at the till and selling below zero

## Problem and audience
The till now adds a product to the cart only with a barcode scanner. If there is no label or the barcode cannot be read, the seller has to go to the "Products" screen, look up the SKU and come back. The second problem: if the system says stock 0 but the product is physically on the counter (a receipt was not posted, a stocktake counted less), the till rejects the whole sale with an unclear English message. The customer waits, and the product cannot be sold.

Who: a seller or the owner at the till, while serving a customer.

## Goals / Out of scope
- Goals:
  - find a product at the till by name, brand or SKU and add it to the cart with one click;
  - sell a product even when the system does not have enough stock: the stock becomes negative, and the owner sees it in the product list and corrects it with a receipt or a stocktake.
- Out of scope:
  - choosing a search result with the arrow keys and Enter (the choice is by click; result buttons can be reached with Tab, as now in receipts and stocktakes);
  - searching by scent note at the till in a separate field (the API already searches by exact note in the same text, but there are no criteria for it);
  - writing off below zero: as now, a write-off cannot be larger than the stock;
  - a separate report or log of "sales below zero" and a mark on the sale line;
  - the cost of a sale below zero: the line takes the product's current purchase price, as now (if the product was never received, it is 0.00 UAH);
  - orders from Horoshop (a separate feature).

## Terms
- **Scanner field** — the existing field "Scan a barcode or type it in".
- **Search field** — a new field below it, "Or find by name or SKU".
- **Shortage in the cart** — the quantity in the cart line is larger than the stock the till knew when the product first got into the cart.
- **Sale below zero** — a sale after which the product's stock becomes less than 0.
- **Negative numbers** are written as "−1" in this document; on the screen they are shown with an ordinary minus, as a number prints ("-1").
- **Archived product** — a product with `isActive = false` ("Archived" in the status filter).

## User stories
- As a seller, I type "мусс" and choose a product from the list, so that I sell a product without a barcode and do not leave the till.
- As a seller, I sell a product that is on the counter even if the system says there is none, so that the customer does not leave without it.
- As the owner, I see products with negative stock in the product list, so that I post a receipt or run a stocktake.

## Acceptance criteria

### Search at the till
- AC-1. Given I am at the till. Then below the scanner field there is a search field with the hint "Or find by name or SKU"; the cursor is in the scanner field, as before.
- AC-2. Given the active products "Мус для волосся Kallos" (brand Kallos, SKU KL-101, stock 4, price 189.00 UAH) and "Шампунь Kallos" (KL-205), and the archived "Мус Old" (SKU OLD-1). When I type "мус" into the search field. Then while I type no request is sent; after 300 ms without key presses one request with the text "мус" is sent, and after the response I see "Мус для волосся Kallos" and do not see "Мус Old" and "Шампунь Kallos".
- AC-3. Given the same products. When I type "kallos" (brand) or "kl-205" (SKU, another case). Then I see both Kallos products or only "Шампунь Kallos", respectively.
- AC-4. Given "Мус для волосся Kallos" is found. Then in the result row I see the name and below it "Kallos · KL-101 · in stock 4", and on the right the retail price "189.00 UAH". Nobody sees the purchase price at the till, neither a seller nor the owner. For a product without a brand the line below the name is "KL-101 · in stock 4" (no brand and no extra "·").
- AC-5. Given 30 active products match the query. When I type the query. Then I see at most 8 results, sorted by name.
- AC-6. Given no active product contains "xyz". When I type "xyz". Then I see "Nothing found", the cart does not change.
- AC-7. Given the search field is empty or has only spaces. Then no request is sent to the server and the result list is not shown.
- AC-8. Given the cart is empty. When I find "Мус для волосся Kallos" and click it. Then the cart gets the line "Мус для волосся Kallos", 1 pc, 189.00 UAH; the search field is cleared, the result list disappears, the cursor moves to the scanner field.
- AC-9. Given the cart already has "Мус для волосся Kallos", 1 pc. When I find it by search and click it. Then the same line becomes 2 pcs (no new line), just as after a second scan.
- AC-10a. Given I typed "мус", the request was sent, but the response has not come yet. When I click a result of the previous search or clear the field. Then the response that comes later does not show the list again; while the field is empty, the list and "Nothing found" are not visible. "Nothing found" is shown only for a response to the current text of the field.
- AC-10. Given the server returns an error (for example, 500) or the request fails because of the network during a search. Then an error notification is shown through `notifyError`, the cart does not change, and the till can still be used with the scanner.

### Shortage in the cart
- AC-11. Given "Крем Nivea" with stock 0. When I add it to the cart (by search or scanner). Then the product is added; the cart line has a yellow badge "in stock 0". The payment buttons are available.
- AC-12. Given "Мус для волосся Kallos" with stock 2 in the cart, 2 pcs. Then there is no badge. When I press "+" and it becomes 3 pcs. Then the badge "in stock 2" appears. When I press the decrease button and it is 2 pcs again. Then the badge disappears.
- AC-12a. Given "Крем Nivea" with stock −1. When I add it to the cart. Then the line has the badge "in stock −1".

### Sale below zero
- AC-13. Given "Крем Nivea" with stock 0, price 120.00 UAH. When a seller sells 1 pc for cash. Then the sale goes through as a normal one (the notification "Sale #… for 120.00 UAH, …"); the cream's stock becomes −1; the movement log has a `SALE` −1 movement for this sale.
- AC-14. Given "Мус для волосся Kallos" with stock 1. When the owner sells 3 pcs. Then the stock becomes −2, a `SALE` −3 movement.
- AC-15. Given a product's stock is 1. When two tills sell 1 pc of this product at the same time. Then both sales go through, the stock becomes exactly −1, there are two `SALE` movements of −1 each (no decrease is lost).
- AC-16. Given the cart has "Крем Nivea" (stock 0) and "Шампунь Kallos" (stock 5), 1 pc each. When I take the payment. Then one sale with both lines goes through; the stocks are −1 and 4.

### What the owner sees after a sale below zero
- AC-17. Given the stock of "Крем Nivea" is −1. When the owner opens "Products". Then the stock is shown as "−1" in a red badge; the product is in the "Out of stock" filter and not in the "Low" filter; in the reports, the "Stock" tab, it is in the "Running out" block (min. stock 0).
- AC-18. Given the stock of "Крем Nivea" is −1, the purchase price is 60.00 UAH. When the owner opens the reports, the "Stock" tab, the "Stock value" block. Then this product is not counted there (neither −1 pc nor −60.00 UAH), like products with stock 0.
- AC-19. Given the stock of "Крем Nivea" is −2, the purchase price is 60.00 UAH. When the owner posts a receipt of 10 pcs at 70.00 UAH. Then the stock becomes 8 and the purchase price becomes 70.00 UAH (the price of the new delivery, because there was nothing in stock before it).
- AC-20. Given the stock of "Крем Nivea" is −2. When a stocktake records the actual quantity 3 and is posted. Then the stock becomes 3, an `ADJUSTMENT` +5 movement.
- AC-21. Given the stock of "Крем Nivea" is −1. When the customer returns 1 pc from the sale in AC-13. Then the stock becomes 0, a `RETURN` +1 movement.

### Archived products
- AC-24. Given "Мус Old" is archived, barcode 4820000000011. When I scan this barcode at the till. Then the error notification 'Product "Мус Old" is archived' is shown, the cart does not change, the cursor stays in the scanner field.
- AC-25. Given "Мус Old" is archived, stock 0. When `POST /api/sales` receives a line with this product (for example, the cart was filled before archiving). Then the sale is rejected with the message 'Product "Мус Old" is archived', no sale is created, stock and movements do not change.

### Stocktake with negative stock
- AC-26. Given the stock of "Крем Nivea" is 3; the stocktake counted 1 pc; after the count, before the stocktake is posted, 2 pcs were sold (stock 1). When the stocktake is posted. Then the stock becomes −1 (1 counted minus 2 sold after the count), an `ADJUSTMENT` −2 movement. The stock is no longer cut off at 0.

### What does not change
- AC-22. Given the stock of "Крем Nivea" is 0. When the owner writes off 1 pc (damaged). Then the form shows "Only 0 in stock", the write-off does not go through, the stock stays 0.
- AC-27. Given I look for a product through the search field in a receipt or a stocktake. Then the result row looks as before this feature: in a receipt — "SKU · in stock N" and the purchase price on the right; in a stocktake — only the SKU, without stock and price. Scanning a barcode in a receipt still finds an archived product too. The changes for the till do not affect these screens.
- AC-23. Given a product with id 999 does not exist. When `POST /api/sales` receives a line with `productId` 999. Then the sale is rejected with an error, stock and movements do not change (as now).

## Non-functional requirements
- Search must not slow the till down: the request is sent after a pause of ~300 ms in typing, returns at most 8 products, and the scanner field works all the time.
- Search uses the existing `GET /api/products?q=` (open to sellers, `CostRedactionInterceptor` cuts out the cost for a seller). No new route is needed.
- The sale and the stock decrease stay in one transaction with the `StockMovement`; the decrease is atomic (`decrement`), without the "stock ≥ quantity" check. There are two such checks now and both must go: `sale-totals.ts:64-66` ("Not enough stock…") and `sales.service.ts:107-113` (`updateMany … stock: { gte }`).
- Stocktake: the "not below 0" rule in `stocktake-math.ts` `adjustment()` is removed (AC-26).
- Fiscalization does not change.
- MCP tools do not change; they show negative stock as is.

## Open questions
- (none)

## Handoff
29 criteria (AC-1…AC-27, AC-10a, AC-12a). No open questions. The path changed to hard (selling below zero changes stock movements), so next is /design pos-name-search.
