# Review: Saved till receipt

## Iteration 1 (2026-12-22, 5a30f2d)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/web/src/hooks/useSavedCart.ts:34, apps/web/src/App.tsx:166 | apps/web/src/pages/PosPage.test.tsx:434, e2e/pos-saved-cart.spec.ts:14 | ok |
| AC-2 | apps/web/src/pages/PosPage.tsx (search stays page state, not in useSavedCart) | apps/web/src/pages/PosPage.test.tsx:456 | ok |
| AC-3 | apps/web/src/utils/savedCart.ts:9 (key per user), apps/web/src/App.tsx:166 | apps/web/src/pages/PosPage.test.tsx:468, apps/web/src/hooks/useSavedCart.test.tsx:63, e2e/pos-saved-cart.spec.ts:48 | ok |
| AC-4 | apps/web/src/hooks/useSavedCart.ts:34 | apps/web/src/hooks/useSavedCart.test.tsx:49, e2e/pos-saved-cart.spec.ts:54 | ok |
| AC-5 | apps/web/src/utils/savedCart.ts:81, apps/web/src/utils/date.ts:36 | apps/web/src/utils/savedCart.test.ts:97, apps/web/src/utils/date.test.ts:32 | ok |
| AC-6 | apps/web/src/utils/cartRefresh.ts:37, apps/web/src/hooks/useCartRefresh.ts:67 | apps/web/src/utils/cartRefresh.test.ts:12, apps/web/src/hooks/useCartRefresh.test.tsx:81 | ok |
| AC-7 | apps/web/src/pages/PosPage.tsx:174 (stock not in the pay rule) | apps/web/src/pages/PosPage.test.tsx:481 | ok |
| AC-8 | apps/web/src/hooks/useCartRefresh.ts:20, apps/web/src/hooks/useCartRefresh.ts:25, apps/web/src/utils/cartRefresh.ts:16 | apps/web/src/utils/cartRefresh.test.ts:49, apps/web/src/hooks/useCartRefresh.test.tsx:107 | ok |
| AC-9 | apps/web/src/hooks/useSavedCart.ts:89 | apps/web/src/hooks/useSavedCart.test.tsx:258, apps/web/src/hooks/useCartRefresh.test.tsx:125, apps/web/src/utils/cartRefresh.test.ts:61 | ok |
| AC-10 | apps/web/src/hooks/useSavedCart.ts:67 | apps/web/src/hooks/useSavedCart.test.tsx:73 | ok |
| AC-10a | apps/web/src/hooks/useSavedCart.ts:54 | apps/web/src/hooks/useSavedCart.test.tsx:73 | ok |
| AC-10b | apps/web/src/hooks/useSavedCart.ts:54 | apps/web/src/hooks/useSavedCart.test.tsx:112 | ok |
| AC-10c | apps/web/src/hooks/useSavedCart.ts:54 | apps/web/src/hooks/useSavedCart.test.tsx:138 | ok |
| AC-11 | apps/web/src/hooks/useSavedCart.ts:111, apps/web/src/pages/PosPage.tsx:127 | apps/web/src/pages/PosPage.test.tsx:554, apps/web/src/pages/PosPage.test.tsx:528, apps/web/src/hooks/useSavedCart.test.tsx:217 | ok |
| AC-12 | apps/web/src/hooks/useSavedCart.ts:103, apps/web/src/pages/PosPage.tsx:119, apps/web/src/components/CheckoutBar.tsx:105 | apps/web/src/pages/PosPage.test.tsx:528, apps/web/src/hooks/useSavedCart.test.tsx:138, apps/web/src/components/CheckoutBar.test.tsx:89 | ok |
| AC-12a | apps/web/src/hooks/useSavedCart.ts:118, apps/web/src/utils/savedCart.ts:109, apps/web/src/pages/PosPage.tsx:136 | apps/web/src/hooks/useSavedCart.test.tsx:159, apps/web/src/hooks/useSavedCart.test.tsx:181, apps/web/src/hooks/useSavedCart.test.tsx:195, apps/web/src/pages/PosPage.test.tsx:568, apps/web/src/pages/PosPage.test.tsx:582 | ok |
| AC-13 | apps/web/src/pages/PosPage.tsx:105, apps/web/src/hooks/useSavedCart.ts:84 | apps/web/src/pages/PosPage.test.tsx:597, apps/web/src/pages/PosPage.test.tsx:614, apps/web/src/components/CheckoutBar.test.tsx:81 | ok |
| AC-14 | apps/web/src/utils/cart.ts:53, apps/web/src/pages/PosPage.tsx:178 | apps/web/src/utils/cart.test.ts:163, apps/web/src/utils/cart.test.ts:168 | ok |
| AC-15 | apps/web/src/utils/savedCart.ts:46 | apps/web/src/utils/savedCart.test.ts:138 | ok |
| AC-15a | apps/web/src/utils/savedCart.ts:36 | apps/web/src/utils/savedCart.test.ts:145 | ok |
| AC-16 | apps/web/src/utils/savedCart.ts:81, apps/web/src/utils/savedCart.ts:109 (try/catch on every storage call) | apps/web/src/utils/savedCart.test.ts:179, apps/web/src/utils/savedCart.test.ts:196, apps/web/src/pages/PosPage.test.tsx:627 | ok |
| AC-17 | apps/web/src/utils/cartRefresh.ts:16 (line discount kept) | apps/web/src/utils/cartRefresh.test.ts:73 | ok |
| AC-18 | apps/web/src/hooks/useCartRefresh.ts:35, apps/web/src/pages/PosPage.tsx:174 | apps/web/src/pages/PosPage.test.tsx:492, apps/web/src/hooks/useCartRefresh.test.tsx:59 | ok |
| AC-18a | apps/web/src/hooks/useCartRefresh.ts:55, apps/web/src/hooks/useSavedCart.ts:89 | apps/web/src/hooks/useSavedCart.test.tsx:234, apps/web/src/hooks/useCartRefresh.test.tsx:188, apps/web/src/utils/cartRefresh.test.ts:120 | ok |
| AC-19 | apps/web/src/hooks/useCartRefresh.ts:67 | apps/web/src/pages/PosPage.test.tsx:518 | ok |
| AC-20 | apps/web/src/hooks/useCartRefresh.ts:73 | apps/web/src/hooks/useCartRefresh.test.tsx:140, apps/web/src/utils/cartRefresh.test.ts:83 | ok |
| AC-21 | apps/web/src/utils/cartRefresh.ts:16, apps/web/src/hooks/useCartRefresh.ts:70 | apps/web/src/utils/cartRefresh.test.ts:97, apps/web/src/hooks/useCartRefresh.test.tsx:154 | ok |
| AC-22 | apps/web/src/utils/savedCart.ts:109, apps/web/src/hooks/useSavedCart.ts:103 | apps/web/src/utils/savedCart.test.ts:167, apps/web/src/hooks/useSavedCart.test.tsx:138 | ok |
| AC-23 | apps/web/src/hooks/useSavedCart.ts:67 (stamp only on change) | apps/web/src/hooks/useSavedCart.test.tsx:98, apps/web/src/utils/savedCart.test.ts:105 | ok |

Tasks: T-01 to T-08 are all marked done in tasks.md, and each has its own commit (T-01 and T-05 have one follow-up commit each). Contracts: none (web only, no API change). CLAUDE.md rules checked for the diff: arrow functions only, no `useMemo`/`useCallback`, texts through `t()`, prices through `useFormat()`, notices through `utils/notify.ts`, components stay presentational, no API calls outside hooks/pages, no Cyrillic in `src` outside the allow-lists (the guard tests pass), no custom CSS. No violations found.

## Previous findings
None (first iteration).

## New findings
1. [minor] apps/web/src/utils/savedCart.ts:7 `COST_KEYS` is copied from `apps/api/src/auth/cost-redaction.ts:1`. If someone adds a cost key on the API side, the web side will not know about it, so drafts will keep that field in `localStorage` for the owner. The NFR says cost data is never stored. Fix: move the list to `packages/shared` and import it in both places.
2. [minor] apps/web/src/hooks/useCartRefresh.ts:54 The notices are built from the cart as it was when the refresh started (`fetchedFor`), not the cart the results are applied to. If the seller removes a line or clears the receipt while the refresh runs, a "price changed" or "no longer sold" notice still names products that are no longer on the receipt. Fix: build the notice lists from the same `computeRefresh(current, results)` call that `applyRefresh` uses.
3. [minor] apps/web/src/pages/PosPage.test.tsx:508 and apps/web/src/hooks/useCartRefresh.test.tsx:260 repeat behaviour that other tests already prove. The first: a failed refresh ending `refreshing` is covered at hook level (useCartRefresh.test.tsx:140, :178), and the page wiring is covered by PosPage.test.tsx:492. The second: if a late result reached `applyRefresh`, it would already fail :224 and :246. Fix: delete both tests.
4. [minor] apps/web/src/utils/date.test.ts:46 `kyivDay()` is compared with `kyivDay(new Date())`. This is a tautology and cannot catch a bug. Fix: delete it.

## Checks
npm run typecheck: ok · npm run format:check: ok · npm test: ok (shared 16, api 1489, mcp 15, web 1221 passed) · npm run test:int -w api: ok, 227 passed (19 files)

## Verdict: approve

## Iteration 2 (2026-12-22, ce21ab0)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/web/src/hooks/useSavedCart.ts:34, apps/web/src/App.tsx:166 | apps/web/src/pages/PosPage.test.tsx:434, e2e/pos-saved-cart.spec.ts:14 | ok |
| AC-2 | apps/web/src/pages/PosPage.tsx (search stays page state) | apps/web/src/pages/PosPage.test.tsx:456 | ok |
| AC-3 | apps/web/src/utils/savedCart.ts:7 (key per user), apps/web/src/App.tsx:166 | apps/web/src/pages/PosPage.test.tsx:468, apps/web/src/hooks/useSavedCart.test.tsx:63, e2e/pos-saved-cart.spec.ts:48 | ok |
| AC-4 | apps/web/src/hooks/useSavedCart.ts:34 | apps/web/src/hooks/useSavedCart.test.tsx:49, e2e/pos-saved-cart.spec.ts:54 | ok |
| AC-5 | apps/web/src/utils/savedCart.ts:79, apps/web/src/utils/date.ts:36 | apps/web/src/utils/savedCart.test.ts:97, apps/web/src/utils/date.test.ts:32 | ok |
| AC-6 | apps/web/src/utils/cartRefresh.ts:37, apps/web/src/hooks/useCartRefresh.ts:73 | apps/web/src/utils/cartRefresh.test.ts:12, apps/web/src/hooks/useCartRefresh.test.tsx:81 | ok |
| AC-7 | apps/web/src/pages/PosPage.tsx:174 (stock not in the pay rule) | apps/web/src/pages/PosPage.test.tsx:481 | ok |
| AC-8 | apps/web/src/hooks/useCartRefresh.ts:60, apps/web/src/hooks/useCartRefresh.ts:76, apps/web/src/utils/cartRefresh.ts:16 | apps/web/src/utils/cartRefresh.test.ts:49, apps/web/src/hooks/useCartRefresh.test.tsx:107, apps/web/src/hooks/useCartRefresh.test.tsx:261 | ok |
| AC-9 | apps/web/src/hooks/useSavedCart.ts:89 | apps/web/src/hooks/useSavedCart.test.tsx:258, apps/web/src/hooks/useCartRefresh.test.tsx:125, apps/web/src/utils/cartRefresh.test.ts:61 | ok |
| AC-10 | apps/web/src/hooks/useSavedCart.ts:67 | apps/web/src/hooks/useSavedCart.test.tsx:73 | ok |
| AC-10a | apps/web/src/hooks/useSavedCart.ts:54 | apps/web/src/hooks/useSavedCart.test.tsx:73 | ok |
| AC-10b | apps/web/src/hooks/useSavedCart.ts:54 | apps/web/src/hooks/useSavedCart.test.tsx:112 | ok |
| AC-10c | apps/web/src/hooks/useSavedCart.ts:54 | apps/web/src/hooks/useSavedCart.test.tsx:138 | ok |
| AC-11 | apps/web/src/hooks/useSavedCart.ts:111, apps/web/src/pages/PosPage.tsx:127 | apps/web/src/pages/PosPage.test.tsx:544, apps/web/src/pages/PosPage.test.tsx:518, apps/web/src/hooks/useSavedCart.test.tsx:217 | ok |
| AC-12 | apps/web/src/hooks/useSavedCart.ts:103, apps/web/src/pages/PosPage.tsx:119, apps/web/src/components/CheckoutBar.tsx:105 | apps/web/src/pages/PosPage.test.tsx:518, apps/web/src/hooks/useSavedCart.test.tsx:138, apps/web/src/components/CheckoutBar.test.tsx:89 | ok |
| AC-12a | apps/web/src/hooks/useSavedCart.ts:118, apps/web/src/utils/savedCart.ts:107, apps/web/src/pages/PosPage.tsx:136 | apps/web/src/hooks/useSavedCart.test.tsx:159, :181, :195, apps/web/src/pages/PosPage.test.tsx:558, apps/web/src/pages/PosPage.test.tsx:572 | ok |
| AC-13 | apps/web/src/pages/PosPage.tsx:105, apps/web/src/hooks/useSavedCart.ts:84 | apps/web/src/pages/PosPage.test.tsx:587, apps/web/src/pages/PosPage.test.tsx:604, apps/web/src/components/CheckoutBar.test.tsx:81 | ok |
| AC-14 | apps/web/src/utils/cart.ts:53, apps/web/src/pages/PosPage.tsx:178 | apps/web/src/utils/cart.test.ts:163, apps/web/src/utils/cart.test.ts:168 | ok |
| AC-15 | apps/web/src/utils/savedCart.ts:44 | apps/web/src/utils/savedCart.test.ts:138 | ok |
| AC-15a | apps/web/src/utils/savedCart.ts:34 | apps/web/src/utils/savedCart.test.ts:145 | ok |
| AC-16 | apps/web/src/utils/savedCart.ts:79, apps/web/src/utils/savedCart.ts:107 (try/catch on every storage call) | apps/web/src/utils/savedCart.test.ts:179, apps/web/src/utils/savedCart.test.ts:196, apps/web/src/pages/PosPage.test.tsx:617 | ok |
| AC-17 | apps/web/src/utils/cartRefresh.ts:16 (line discount kept) | apps/web/src/utils/cartRefresh.test.ts:73 | ok |
| AC-18 | apps/web/src/hooks/useCartRefresh.ts:35, apps/web/src/hooks/useCartRefresh.ts:81, apps/web/src/pages/PosPage.tsx:174 | apps/web/src/pages/PosPage.test.tsx:492, apps/web/src/hooks/useCartRefresh.test.tsx:59, apps/web/src/hooks/useCartRefresh.test.tsx:178 | ok |
| AC-18a | apps/web/src/hooks/useCartRefresh.ts:61, apps/web/src/hooks/useSavedCart.ts:89 | apps/web/src/hooks/useSavedCart.test.tsx:234, apps/web/src/hooks/useCartRefresh.test.tsx:188, apps/web/src/utils/cartRefresh.test.ts:120 | ok |
| AC-19 | apps/web/src/hooks/useCartRefresh.ts:73 | apps/web/src/pages/PosPage.test.tsx:508 | ok |
| AC-20 | apps/web/src/hooks/useCartRefresh.ts:79 | apps/web/src/hooks/useCartRefresh.test.tsx:140, apps/web/src/utils/cartRefresh.test.ts:83 | ok |
| AC-21 | apps/web/src/utils/cartRefresh.ts:16, apps/web/src/hooks/useCartRefresh.ts:60 | apps/web/src/utils/cartRefresh.test.ts:97, apps/web/src/hooks/useCartRefresh.test.tsx:154, apps/web/src/hooks/useCartRefresh.test.tsx:261 | ok |
| AC-22 | apps/web/src/utils/savedCart.ts:107, apps/web/src/hooks/useSavedCart.ts:103 | apps/web/src/utils/savedCart.test.ts:167, apps/web/src/hooks/useSavedCart.test.tsx:138 | ok |
| AC-23 | apps/web/src/hooks/useSavedCart.ts:67 (stamp only on change) | apps/web/src/hooks/useSavedCart.test.tsx:98, apps/web/src/utils/savedCart.test.ts:105 | ok |

Tasks: T-01 to T-09 are all marked done in tasks.md. Each has its own commit, and T-09 is commit ce21ab0. Contracts: none (web only, no route change). The API change is limited to `cost-redaction.ts`: it now re-exports `COST_KEYS` from `@crm/shared/cost-keys`, so its behaviour is the same. It resolves at runtime the same way the existing `@crm/shared/system-notes` entry does, and the integration tests that boot `AppModule` pass. CLAUDE.md rules for the T-09 diff: arrow functions, no `useMemo`/`useCallback`, no inline text, plain `if`s, no Cyrillic outside the allow-lists. No violations found.

## Previous findings
- [1.1] fixed: `packages/shared/src/cost-keys.ts:1` is now the only list. It is exported as `./cost-keys` in `packages/shared/package.json`, and both `apps/api/src/auth/cost-redaction.ts:1` and `apps/web/src/utils/savedCart.ts:2` import it. The copy in the web app is gone.
- [1.2] fixed: `apps/web/src/hooks/useCartRefresh.ts:60` now builds the notices from `latestCart.current`, which is the cart at the moment the results arrive. Before, it used the cart from when the refresh started. The new test `apps/web/src/hooks/useCartRefresh.test.tsx:261` removes lines 5, 8 and 9 while the refresh runs and checks that no notice names them. With the old code that test fails, because it would name P5, P8 and P9.
- [1.3] fixed: both duplicate tests are deleted (the old `PosPage.test.tsx:508` "AC-18: pay is enabled again when the refresh fails" and the old `useCartRefresh.test.tsx:260` "does not call applyRefresh with a late result"). They are still covered by `useCartRefresh.test.tsx:140`, `:178`, `:224`, `:246` and `PosPage.test.tsx:492`.
- [1.4] fixed: the tautological test "defaults to the current moment" is deleted from `apps/web/src/utils/date.test.ts`.

## New findings
None.

## Checks
npm run typecheck: ok · npm run format:check: ok · npm test: ok (shared 16, api 1489, mcp 15, web 1219 passed; web is down 2 from iteration 1 because 3 tests were deleted and 1 was added) · npm run test:int -w api: ok, 227 passed (19 files)

## Verdict: approve
