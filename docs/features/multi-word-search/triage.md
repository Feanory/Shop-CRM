# Triage: Product search with words in any order

Date: 2026-12-14 · Branch: `feature/multi-word-search`

## Task
Product search now looks for the whole query as one substring, so "sanitizer A Thousand Wishes" does not find "A Thousand Wishes sanitizer". The query must be split into words: a product matches if every word is in its name, brand, SKU, barcode or scent notes. Order and case do not matter. The search is shared by the catalog, the till, receipts, stocktakes and the MCP tool `search_products`, so a fix on the server covers them all.

## What it touches (from scout)
- `apps/api/src/products/product-search.ts:40-51` — `buildProductFilter()`: one `OR` over name, brand, sku (`contains`, insensitive), barcode (exact match), scentNotes (`has`) for the whole string.
- `apps/api/src/products/product-search.test.ts:20-43` — checks the exact shape of the `OR` for `q: '  Vanilla '`.
- Callers, unchanged: `products.service.ts:26-29` (`list()`), `GET /products?q=` (`products.controller.ts:19-22`); web: `PosPage.tsx:46`, `ReceiptsPage.tsx:106,113`, `StocktakesPage.tsx:95`, `ProductsPage.tsx:70-71`; MCP: `apps/mcp/src/server.ts:13-19`.
- `docs/architecture-map.md`: since `356bd4d` there were only Prettier formatting and the webhook log lines; the structure did not change, no update needed.

## Path: fast
Reason: a change in one helper file and its test, with no migration, money or contract change: the route `GET /products?q=` and its JSON stay the same.

## Handoff
Next: /implement multi-word-search T-01
