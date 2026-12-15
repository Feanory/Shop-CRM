# UX flow: Product search at the till and selling below zero

## Screens
| Screen | Where (`src/pages/...`) | Components (from design-system.md) |
|---|---|---|
| Till | `PosPage.tsx` | `BarcodeForm` (unchanged), `ProductPicker` (`price="retail"`, `showBrand`), `CartTable` (+ shortage `Badge`), `CheckoutBar` (unchanged) |
| Products | `ProductsTable.tsx` | unchanged: the red `Badge` for `stock <= 0` already shows "-1" |
| Receipt, Stocktake | `ReceiptEditor.tsx`, `StocktakeCountPanel.tsx` | `ProductPicker` without the new props — the look does not change |

Till layout: the title "Till" → `BarcodeForm` (autoFocus, as now) → `ProductPicker` → `Paper` with the cart and payment. The picker's result list opens below the search field and pushes the cart down (as in receipts).

## Till page state
- `search` — the text of the search field; `debouncedSearch` = `useDebouncedValue(search, 300)`.
- `text = search.trim()`, `debouncedText = debouncedSearch.trim()`.
- `found = useLoad(() => debouncedText ? getProducts({ q: debouncedText, pageSize: 8 }).then((page) => ({ query: debouncedText, items: page.items })) : Promise.resolve(null), [debouncedText])`. Empty text or only spaces — no request (AC-7). The response carries the query text it answers.
- `answered = text !== '' && found.data?.query === text` — there is a response to exactly the current text.
- Passed to the picker:
  - `results` = `answered ? found.data.items : []`;
  - `loading` = `text !== '' && !answered && (text !== debouncedText || found.loading)`;
  - `answered` (a new prop, see the contracts) — "Nothing found" is shown only when `answered` and `results` is empty.
- Consequences (AC-10, AC-10a):
  - while I type or a new request runs, the old results are not shown and cannot be clicked;
  - if the request failed, `useLoad` keeps the old `data`, but their `query` does not match the text: the list is empty, there is no "Nothing found", only `notifyError`;
  - a late response after clearing the field shows nothing (`text === ''`); besides, `useLoad` ignores responses to outdated requests.

## Flow
```mermaid
flowchart TD
  idle[Till, cursor in the scanner] -->|scans a barcode| lookup[GET /products/barcode/:code]
  lookup -->|isActive=false| archived[notifyError 'Product X is archived'; cart unchanged; cursor in the scanner]
  lookup -->|active| add[addToCart: +1]
  lookup -->|404 / error| err1[notifyError]
  idle -->|types in the search field| wait[300 ms without key presses]
  wait --> search[GET /products?q=…&pageSize=8]
  search -->|results| list[List: name; brand · SKU · stock; retail price]
  search -->|0 results| empty['Nothing found']
  search -->|error| err2[notifyError; cart unchanged]
  list -->|click| add
  add -->|from search| reset[search field cleared, list hidden, focus in the scanner]
  add --> cart[Cart; Badge 'in stock N' if quantity > N]
  cart -->|Cash / Card| pay[POST /sales]
  pay -->|201| ok[notifySuccess 'Sale #… for … UAH, …']
  pay -->|400 archived / another error| err3[notifyError; the cart stays]
```

## States
- Loading: a `Loader` on the right of the search field during the 300 ms pause or the request.
- Empty: the search field is empty — nothing below it; a response without matches — "Nothing found"; the cart is empty — "The cart is empty. Scan or find a product."
- Error:
  - search: `notifyError(error)` (done by `useLoad`), AC-10;
  - scanning an archived product: `notifyError(new Error(\`Product "${product.name}" is archived\`))`, AC-24;
  - paying with an archived product: `notifyError` with the API text 'Product "…" is archived', AC-25.
- Success: `notifySuccess("Sale #… for … UAH, …")` — unchanged. Adding to the cart shows no notifications.
- Shortage: a yellow `Badge` "in stock N" in the cart line; payment is available (AC-11, AC-12, AC-12a).

## Focus
- After a choice from search: `barcodeInput.current?.focus()` (AC-8).
- After a scan (any result) and after payment — as now, focus in the scanner.

## Handoff
One changed screen (Till) and two changed components (`ProductPicker`, `CartTable`). Next: /tasks pos-name-search.
