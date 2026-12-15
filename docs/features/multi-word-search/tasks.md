# Tasks: Product search with words in any order

### [x] T-01 Match every query word in any order
Depends on: — · Closes: AC-1, AC-2, AC-3
Files: apps/api/src/products/product-search.ts, apps/api/src/products/product-search.test.ts
Context (from triage.md):
- AC-1. Given a product named "A Thousand Wishes sanitizer". When searching for "sanitizer a thousand WISHES". Then the filter requires every word (`sanitizer`, `a`, `thousand`, `wishes`): an `AND` with a separate `OR` per word over name, brand, sku (`contains`, `mode: 'insensitive'`), barcode (exact match of the word) and scentNotes (`has` with the word in lower case). The order of words in the query does not affect the result.
- AC-2. Given a query of one word or the barcode "4820000000017" with spaces around it. When searching. Then it works as before: one `OR` over the same fields for the trimmed word; repeated spaces between words do not produce empty words.
- AC-3. Given a query of spaces only. When searching. Then there is no text condition (as now).
Checklist: a pure function, no change to the `GET /products` contract; tests — unit, on the shape of `where` in `product-search.test.ts`.
Definition of done: unit tests for AC-1..AC-3 in `product-search.test.ts` are green; typecheck and `npm test` are green.

### [x] T-02 (review 1.1) Match a multi-word scent note by the whole query
Depends on: T-01 · Closes: AC-4
Files: apps/api/src/products/product-search.ts, apps/api/src/products/product-search.test.ts
Context (from review.md, iteration 1, finding 1):
- AC-4. Given a product with the scent note "white tea" (these words are not in its name, brand or SKU). When searching for "White  Tea". Then the product is found: for a query of 2+ words the text condition is an `OR` of two options: `{ AND: [OR_word1, OR_word2, ...] }` (as in T-01) or `{ scentNotes: { has: 'white tea' } }` (the whole trimmed query in lower case, repeated spaces collapsed to one).
- A one-word query does not change (AC-2).
Checklist: a pure function, no change to the `GET /products` contract.
Definition of done: the AC-4 unit test in `product-search.test.ts` is green; the AC-1..AC-3 tests are updated for the new shape and green; typecheck and `npm test` are green.

## Handoff
