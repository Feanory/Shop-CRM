# Test plan: Saved till receipt

Easy path, web only. Each behaviour is proved at one level, the lowest that can show it. Page tests cover the flow, not the texts of child components.

| Criterion | Level | Test file | Edge cases |
|---|---|---|---|
| AC-1 | page | apps/web/src/pages/PosPage.test.tsx | 2 lines, line discount 10%, receipt discount 50, phone; remount (return to the till) restores all |
| AC-1 (real reload) | e2e | e2e/pos-saved-cart.spec.ts | reload in a real browser; paired with AC-3 |
| AC-2 | page | PosPage.test.tsx | search text typed, remount → empty search field |
| AC-3 | page + e2e | PosPage.test.tsx (render with another `userId`), e2e/pos-saved-cart.spec.ts | key includes the user id; real logout/login proves `App` passes the id |
| AC-4 | hook | apps/web/src/hooks/useSavedCart.test.tsx | draft kept after unmount (logout), same user, same day → restored |
| AC-5 | unit | apps/web/src/utils/savedCart.test.ts, apps/web/src/utils/date.test.ts | saved 23:50 Kyiv, read at 00:05 next Kyiv day → null and removed; browser time zone differs from Kyiv; summer/winter offset |
| AC-6 | unit + hook | apps/web/src/utils/cartRefresh.test.ts, apps/web/src/hooks/useCartRefresh.test.tsx | two products changed → one notice; price unchanged → no notice; the notice carries both prices |
| AC-7 | page | PosPage.test.tsx | stock 4 → 1, quantity 3 kept, `isShort` badge, pay enabled after the refresh |
| AC-8 | unit + hook | cartRefresh.test.ts, useCartRefresh.test.tsx | archived, 404 (stored name used), one notice naming it, other line stays |
| AC-9 | unit + hook | cartRefresh.test.ts (cart empty), useSavedCart.test.tsx (`applyRefresh` to empty clears phone/discount, removes draft), useCartRefresh.test.tsx (one notice lists all) | every product gone |
| AC-10 | hook | useSavedCart.test.tsx | add product, quantity, line discount, receipt discount, phone each rewrite the draft; day stamp becomes today |
| AC-10a | hook | useSavedCart.test.tsx | empty receipt with no draft → first product creates a draft with current phone and discount |
| AC-10b | hook | useSavedCart.test.tsx | remove the last line → draft removed, phone/discount stay in state; phone typed on an empty receipt is not stored |
| AC-10c | hook | useSavedCart.test.tsx | edits while paying write nothing |
| AC-11 | page | PosPage.test.tsx | successful sale → empty receipt and no stored draft; remount shows empty; sale resolves after the till was unmounted → no draft written |
| AC-12 | hook + page | useSavedCart.test.tsx (draft removed in `startPayment`, before any request), PosPage.test.tsx (the request is sent after removal; "Clear receipt" disabled while paying) | leave and return mid-payment → empty |
| AC-12a | hook + unit | useSavedCart.test.tsx, savedCart.test.ts | failure writes back with the old day stamp under the ticket's user; existing newer draft kept (`writeDraftIfAbsent`); screen unchanged; edits made during payment not in the draft; failure after unmount and after another user logged in |
| AC-13 | page | PosPage.test.tsx | confirm → lines, line discounts, receipt discount, phone cleared and draft removed; cancel → nothing changes |
| AC-14 | unit + component | apps/web/src/utils/cart.test.ts, apps/web/src/components/CheckoutBar.test.tsx | empty and discount 0 (percent and amount) → disabled; phone only → enabled; non-zero discount only → enabled; disabled while paying |
| AC-15 | unit | savedCart.test.ts | invalid JSON; unknown version; empty lines; missing field; quantity 0, 1.5, "2"; negative or NaN/Infinity discount on a line and on the receipt; broken value removed |
| AC-15a | unit | savedCart.test.ts | 150% line discount and receipt discount are restored |
| AC-16 | unit + page | savedCart.test.ts (read and write throw → null / no throw), PosPage.test.tsx (throwing storage, receipt built in memory, sale paid, no error notice) | quota error on write |
| AC-17 | unit | cartRefresh.test.ts | amount discount 50 on a line, new price 40 → discount kept, `isLineDiscountValid` false (existing pay rule disables pay; no new page test) |
| AC-18 | page | PosPage.test.tsx | refresh pending (deferred promise): stored receipt visible, pay disabled; after it settles with success and with an error, pay enabled |
| AC-18a | hook + unit | useSavedCart.test.tsx (refreshed cart written with the stored day stamp), useCartRefresh.test.tsx (second mount shows new price, no second notice), cartRefresh.test.ts (a product added during the refresh is kept) | seller changes a quantity while the refresh runs |
| AC-19 | page | PosPage.test.tsx | one Ukrainian test: price-change notice with prices formatted in Ukrainian; English covered by the hook tests |
| AC-20 | hook | useCartRefresh.test.tsx | every request fails → lines unchanged, one warning naming 5 and 8, `refreshing` ends, draft kept |
| AC-21 | unit + hook | cartRefresh.test.ts, useCartRefresh.test.tsx | 5 ok with new price, 8 → 404, 9 → 500: line 5 updated, 8 removed, 9 kept; one "removed" notice and one "failed" notice naming 9 |
| AC-22 | hook + unit | useSavedCart.test.tsx (reload reads the last write; `startPayment` removes the draft), savedCart.test.ts (`writeDraftIfAbsent` keeps another tab's draft) | no storage-event listener exists; tabs do not sync live (nothing to test) |
| AC-23 | unit + hook | savedCart.test.ts (read on D+1 without a change → empty), useSavedCart.test.tsx (fake timers: open receipt stays after midnight, a change after midnight stamps D+1) | pay after midnight succeeds (no code path depends on the day) |

Not planned on purpose: a separate test per notice text (one Ukrainian page test is enough), copying the cost key list or the translations into tests, and a Playwright test for anything the page tests already prove.

## Handoff
Every AC (AC-1 to AC-23 plus AC-10a, AC-10b, AC-10c, AC-12a, AC-15a, AC-18a) is covered by a task and a planned test.
Next: /acceptline:implement pos-saved-cart T-01
