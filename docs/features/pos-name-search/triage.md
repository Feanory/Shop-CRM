# Triage: Product search by name at the till

Date: 2026-12-02 · Branch: `feature/pos-name-search`

## Task
The till now adds a product to the cart only by barcode. A seller must be able to find a product by name, brand or SKU right at the till and add it to the cart without going to another screen. This is for products without a label or with an unreadable barcode.

## What it touches (from scout)
- `apps/web/src/pages/PosPage.tsx:33` `handleScan`: `getProductByBarcode` → `addToCart`. `:74` `BarcodeForm` — now the only way to add a product.
- `apps/web/src/utils/cart.ts:6` `addToCart` (a new line with quantity 1, or +1 to the existing one). No change needed.
- `apps/web/src/components/ProductPicker.tsx:27`: a ready search by name or SKU (props `search`, `results`, `loading`, `onPick`, `hideStock`, `showCost`). Already used in receipts and stocktakes, not at the till.
- How to connect it: `apps/web/src/pages/StocktakesPage.tsx:79-96` (`useDebouncedValue` + `getProducts({ q, pageSize })`).
- The API can already search: `GET /api/products?q=` (`products.controller.ts:17`, `product-search.ts:40-51` — case-insensitive search in name, brand and SKU; exact match for barcode and scent note). Archived products are not returned by default (`product-search.ts:38`). The route is open to sellers, `CostRedactionInterceptor` cuts out the cost.
- Tests: `PosPage.test.tsx:27`; e2e `e2e/auth.spec.ts:61` (a sale by barcode). There is no e2e for search.
- There are no indexes for `contains` on brand or SKU (only a btree on `name`). With a few thousand products this is not a problem, no migration is needed.

## Path: hard (easy at first)
Reason: easy at first — there was no migration, money logic, stock movement, integration or authorization change, but new behaviour at the till means it is not fast.

Updated during /spec (2026-12-02): the owner decided to allow selling below zero when the system does not have enough stock. This changes stock movements (`sales.service.ts:107-113` now rejects the sale through `stock: { gte }`), so the hard rule applies. /design is now required.

## Handoff
Next: /spec pos-name-search. Questions for the interview: what to do with a product with stock 0 (show it but not let it be added, or add it with a warning); what to show in the results (price, stock, brand); one field for barcode and name or a separate search field; where the focus returns after a choice.
