# Contracts: Product search at the till and selling below zero

The decision about negative stock is in [ADR 0004](../../adr/0004-negative-stock.md). The server returns the error messages that a user sees in Ukrainian (`notifyError` shows them); they are quoted here in English.

## DB schema (Prisma)
No changes, no migration. `Product.stock` is an `Int` without a check constraint, so the database already allows negative values. Existing rows do not change.

## API

### `GET /api/products?q=…&pageSize=8` — unchanged (AC-2…AC-7, AC-27)
An existing route, open to sellers and the owner. Search: a case-insensitive substring in `name`, `brand`, `sku`; an exact match of `barcode` and a scent note; only `isActive = true` (by default `status=active`); sorted by name, then `id`. For a seller `CostRedactionInterceptor` removes `purchasePrice`. The till does not send `sort`, so the `SellerForbids` restriction does not concern it.

Response `200` (unchanged):
```json
{ "items": [{ "id": 12, "sku": "KL-101", "barcode": "4820000000028", "name": "Мус для волосся Kallos", "brand": "Kallos", "retailPrice": "189.00", "stock": 4, "isActive": true }], "total": 1, "page": 1, "pageSize": 8 }
```

### `GET /api/products/barcode/:code` — unchanged (AC-24, AC-27)
As before, it also returns an archived product (with `"isActive": false`): receipts rely on it. The web does the "product is archived" check for the till (see the UX flow).

### `POST /api/sales` — changes (AC-11, AC-13…AC-16, AC-25, AC-23)
The request and the successful `201` response do not change.

Behaviour changes:
1. **No stock check.** Remove:
   - `sale-totals.ts` `calculateSaleTotals`: the branch `product.stock < line.quantity` → `400 Not enough stock…`; the `stock` field is no longer needed in `PricedProduct`.
   - `sales.service.ts` `saveSale`: the condition `stock: { gte: item.quantity }` in `updateMany`.
   The stock decreases atomically: `UPDATE … SET stock = stock - q`. Two simultaneous sales are not lost (AC-15).
2. **An archived product is rejected.**
   - `calculateSaleTotals`: if `product.isActive === false` → `400 Product "<name>" is archived`. `PricedProduct` gets `isActive: boolean`.
   - `saveSale`: `updateMany({ where: { id, isActive: true }, data: { stock: { decrement: q } } })`; `count === 0` (the product was archived between the read and the write) → `400 Product "<name>" is archived`. The whole transaction rolls back: no sale, no movements, no stock changes.
   - Order of checks: unknown product (`404`, as now, AC-23) → archived (`400`) → discounts (as now).

Errors (new or changed):
- `400` — `Product "Мус Old" is archived` (AC-25).
- ~~`400 Not enough stock for "…": N left`~~ and ~~`400 Stock changed for product N, retry`~~ — no longer returned.
- The other errors are unchanged (`404 Product N not found`, discount errors, `401`/`403`).

### Posting a stocktake `POST /api/stocktakes/:id/post` — changes (AC-20, AC-26)
`stocktake-math.ts` `adjustment(counted, expected, currentStock)` returns simply `counted − expected`, without cutting off at `−currentStock`. The `currentStock` parameter is removed. The stock after posting = the current stock + the difference, and it can be negative. The cost of the shortage/surplus (`costTotals`) is calculated from the same difference, as now. Requests and responses do not change.

### Unchanged, but fixed with tests
- `POST /api/products/:id/write-off` — `400 Not enough stock: N left` when the quantity is larger than the stock; the web form shows "Only N in stock" (AC-22).
- Posting a receipt: `averageCost` with `stockBefore ≤ 0` takes the delivery price (AC-19).
- Return: `increment` of the stock, a `RETURN` movement (AC-21).
- Reports: `low-stock` (`stock <= minStock`) includes negative ones; `stock-value` (`stock > 0`) does not count them; the filters "Out of stock" (`stock <= 0`) and "Low" (`stock > 0 AND stock <= minStock`) (AC-17, AC-18).

## Shared types (`packages/shared`)
No changes: `Product` already has `brand: string | null`, `retailPrice: string`, `stock: number`, `isActive: boolean`.

## Web (component contracts)

### `ProductPicker` — new optional props (AC-4, AC-27)
```ts
/** What price to show on the right: purchase price (receipts, default) or retail price (till). */
price?: 'cost' | 'retail';
/** Show the brand before the SKU: "Kallos · KL-101 · in stock 4". */
showBrand?: boolean;
/** False while the results do not answer the current text (typing, loading, failed request). Default true. */
answered?: boolean;
```
- The default values (`price: 'cost'`, `showBrand: false`) give exactly the current look — receipts and stocktakes do not change (AC-27).
- `price: 'retail'` shows `formatMoney(retailPrice)` and never `purchasePrice`, regardless of `showCost`; `hideStock` still hides both the stock and the price.
- The brand is `null` or empty → the brand part is skipped together with " · " (AC-4).
- "Nothing found" is shown only when `answered` (`true` by default, so receipts and stocktakes behave as now), the text is not empty, `loading` is false and `results` is empty (AC-10, AC-10a).

### `CartTable` — shortage badge (AC-11, AC-12, AC-12a)
In the "Product" column below the name: `Badge color="yellow"` with the text `in stock ${line.product.stock}` when `line.quantity > line.product.stock`. `product` is a snapshot from the first time it was added (as now in `addToCart`). A new pure helper `isShort(line)` in `utils/cart.ts`. The empty cart text: "The cart is empty. Scan or find a product."

### `PosPage` (AC-1, AC-8…AC-10a, AC-24)
Described in [ux-flow.md](ux-flow.md).

## Production path
No new clients, routes or environment variables. The browser goes the same way as before: Funnel → nginx basic auth → `/api` with the session cookie. MCP and CI are not affected.

## Environment variables
No new ones.

## AC coverage
| AC | Contract |
|---|---|
| AC-1, AC-8, AC-9, AC-10, AC-10a | PosPage + ux-flow |
| AC-2, AC-3, AC-5, AC-6, AC-7 | `GET /products` (unchanged) + PosPage (300 ms debounce, 8 results, no request for empty text) |
| AC-4 | `ProductPicker` `price: 'retail'`, `showBrand` |
| AC-10, AC-10a | `ProductPicker` `answered` + the search response with `query` (ux-flow) |
| AC-11, AC-12, AC-12a | `CartTable` + `isShort` |
| AC-13, AC-14, AC-15, AC-16 | `POST /sales` without the stock check |
| AC-17, AC-18 | reports and filters unchanged |
| AC-19 | `averageCost` unchanged |
| AC-20, AC-26 | `adjustment()` without the cut-off |
| AC-21 | returns unchanged |
| AC-22 | write-off unchanged |
| AC-23 | `POST /sales` `404` unchanged |
| AC-24 | PosPage: `isActive` check after a scan |
| AC-25 | `POST /sales` `400 Product "…" is archived` |
| AC-27 | `ProductPicker` unchanged by default; `GET /products/barcode/:code` unchanged |

## Handoff
Endpoints changed: 2 (`POST /api/sales`, posting a stocktake); no new ones. No migration. ADR 0004. Next: /tasks pos-name-search.
