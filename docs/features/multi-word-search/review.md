# Review: Product search with words in any order

<!-- the reviewer appends each new iteration at the bottom; earlier ones do not change -->

## Iteration 1 (2026-12-14, ef66fac)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/api/src/products/product-search.ts:30-40, :55-59 | apps/api/src/products/product-search.test.ts:50, :61, :73, :93 | ok |
| AC-2 | apps/api/src/products/product-search.ts:53-57 | apps/api/src/products/product-search.test.ts:27, :44, :80 | ok |
| AC-3 | apps/api/src/products/product-search.ts:53-54 | apps/api/src/products/product-search.test.ts:86 | ok |

The `GET /products?q=` contract is unchanged (DTO `products.dto.ts:55`, service and controller untouched). Money, stock, fiscalization, AI and authorization are not touched. T-01 is marked `[x]` and has its own commit `ef66fac`.

## Previous findings
—

## New findings
1. [minor] apps/api/src/products/product-search.ts:37 — a scent note of several words (e.g. "white tea") used to be found by the query "white tea" through `scentNotes: { has: 'white tea' }`; now every word is checked separately with an exact `has`, so such a product is found only if the words are in the name/brand/SKU. The behaviour matches the letter of AC-1, but it is a silent regression for multi-word notes. Fix: add one more `OR` option `{ scentNotes: { has: text.toLowerCase() } }` for the whole query, or accept it on purpose as "won't fix".

## Checks
npm run typecheck: ok · npm test: 2264 passed (api 1416, mcp 15, web 833) · npm run test:int -w api: 220 passed

## Verdict: approve

## Iteration 2 (2026-12-14, 13bd1c7)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/api/src/products/product-search.ts:30-40, :55, :58-62 | apps/api/src/products/product-search.test.ts:54, :63, :76 | ok |
| AC-2 | apps/api/src/products/product-search.ts:53-57 | apps/api/src/products/product-search.test.ts:31, :48, :83, :102 | ok |
| AC-3 | apps/api/src/products/product-search.ts:53-54 | apps/api/src/products/product-search.test.ts:108 | ok |
| AC-4 | apps/api/src/products/product-search.ts:58-62 | apps/api/src/products/product-search.test.ts:89, :95 | ok |

The `GET /products?q=` contract is unchanged (only `product-search.ts` and its test are touched). Money, stock, fiscalization, AI and authorization are not touched. T-01 (`ef66fac`) and T-02 (`13bd1c7`) are marked `[x]`, each has its own commit.

## Previous findings
- [1.1] fixed: for a query of 2+ words the condition is now an `OR` of `{ AND: [OR_word...] }` and `{ scentNotes: { has: words.join(' ').toLowerCase() } }` (product-search.ts:60-62); repeated spaces are collapsed with `split(/\s+/)` + `join(' ')`; covered by the tests product-search.test.ts:89 ("  White  Tea " -> `'white tea'`) and :95 (an alternative, not an extra requirement). A one-word query did not change (:102).

## New findings
—

## Checks
npm run typecheck: ok · npm test: 2267 passed (api 1419, mcp 15, web 833) · npm run test:int -w api: 220 passed

## Verdict: approve
