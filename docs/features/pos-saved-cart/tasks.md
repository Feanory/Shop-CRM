# Tasks: Saved till receipt

Web only. No API, Prisma, shared-type or MCP change. Every task ends with `npm run format`, `npm run typecheck`, `npm test` green. `test:int` is not needed (no api file changes).
Draft shape (used by all tasks): `{ version: 1, day: 'YYYY-MM-DD' (Kyiv), cart: CartLine[] (product without cost keys), phone: string, discount: CartDiscount }`. Storage key: `crm.cart.<userId>`.

### [x] T-01 Draft storage: Kyiv day, validation, per-user read/write
Depends on: — · Closes: AC-5, AC-15, AC-15a, AC-16, AC-22 (write-back never overwrites a newer draft); NFR: per-user key, no cost fields, Kyiv day
Files: apps/web/src/types/savedCart.ts, apps/web/src/utils/date.ts (add `kyivDay(now?: Date)`), apps/web/src/utils/date.test.ts, apps/web/src/utils/savedCart.ts, apps/web/src/utils/savedCart.test.ts
Context (copied, with its source):
- [spec.md#AC-5] Receipt saved at 23:50 Kyiv on day D; opened on D+1 (Kyiv date) → empty, phone empty, stored draft removed.
- [spec.md#AC-15] Not valid JSON, unknown shape (missing fields, wrong types, quantity not an integer > 0, non-finite or negative discount value on a line or on the receipt, empty list of lines) or unknown version → empty receipt, no error, broken value removed.
- [spec.md#AC-15a] A finite non-negative out-of-range discount (e.g. 150%) is a valid shape and is restored.
- [spec.md#AC-16] `localStorage` throws on read or write → no error, everything keeps working in memory.
- [spec.md#NFR] Key includes the user id; only cart, discounts, phone, day stamp, version are stored; cost keys of `apps/api/src/auth/cost-redaction.ts` are never stored (read that file for the key list and strip them from each stored product, for any role); Kyiv time zone, not the browser's.
- [spec.md#AC-12a] Write-back after a failed payment must keep an existing draft (needs `writeDraftIfAbsent`).
API to expose (pure, `now` injectable, every storage call wrapped in try/catch): `readDraft(userId, now?) → Draft | null` (removes expired/broken values), `writeDraft(userId, draft)`, `writeDraftIfAbsent(userId, draft) → boolean`, `removeDraft(userId)`, `toDraft(cart, phone, discount, day)`.
Checklist: arrow functions only · no Cyrillic · no inline UI text · plain `if`s · no `useMemo`/`useCallback` · tests next to source with explicit vitest imports · no copied catalogs in tests (list the cost keys in one place, a test checks that a product with `purchasePrice` is stored without it)
Definition of done: `savedCart.test.ts` and `date.test.ts` green (cases in test-plan.md); typecheck and `npm test` green.

### [x] T-02 Refresh logic: apply fresh product data to a cart
Depends on: T-01 (types) · Closes: AC-6, AC-7 (quantity kept), AC-8, AC-9 (cart part), AC-17, AC-18a (per-product application), AC-20, AC-21 (cart part)
Files: apps/web/src/utils/cartRefresh.ts, apps/web/src/utils/cartRefresh.test.ts
Context:
- [spec.md#AC-6] Stored price 100.00, server 120.00 → line shows 120.00; one notice lists every changed product with old and new price.
- [spec.md#AC-8] Product archived (`isActive === false`) or 404 → line removed; others stay; the notice names the product (stored name when it no longer exists).
- [spec.md#AC-17] A line discount stays on the line even if it becomes invalid; the existing `isLineDiscountValid` shows it.
- [spec.md#AC-20/21] Any error other than 404 → the line keeps its stored data and its product is listed as "could not be refreshed".
- [spec.md#AC-18a] Results apply per product to the cart as it is now (seller's added products and quantity changes are kept).
API: `applyRefresh(cart, results)` where `results` maps product id → `{ kind: 'ok', product } | { kind: 'missing' } | { kind: 'failed' }`; returns `{ cart, priceChanges: {name, oldPrice, newPrice}[], removed: string[] (names), failed: string[] (names) }`. Also `isNotFound(error)` (ApiError status 404) or a small `settleProduct(id)` helper used by T-04; keep money as the strings from the API, compare as `Decimal`-safe strings/numbers (display only, no totals math).
Checklist: pure functions, no React · no float math beyond what `utils/cart.ts` already does · tests next to source
Definition of done: `cartRefresh.test.ts` green; typecheck and `npm test` green.

### [x] T-03 Texts: notices, Clear receipt button, confirmation
Depends on: — · Closes: AC-19 (texts exist in both languages)
Files: apps/web/src/i18n/en.ts, apps/web/src/i18n/uk.ts
Context:
- [spec.md#AC-6/8/9/19/20] Three notices: price changed (list with old → new price per product), no longer sold (list of names), could not be refreshed (list of names). Prices are passed in already formatted (components use `useFormat()`), so the keys take plain strings.
- [spec.md#AC-13] "Clear receipt" button, confirm dialog title/message/confirm label.
Checklist: `en.ts` defines the shape, `uk.ts` matches it (typecheck proves it) · Ukrainian text only in `uk.ts` (allow-listed) · lists are joined by the component, not stored in the dictionary
Definition of done: typecheck green (typed keys); no dedicated test (no logic). Ukrainian rendering is proved by T-07.

### [x] T-04 `useSavedCart` hook: state, write-through, payment lifecycle
Depends on: T-01 · Closes: AC-1 (restore), AC-2, AC-3, AC-4, AC-9 (clear phone/discount and remove draft), AC-10, AC-10a, AC-10b, AC-10c, AC-11, AC-12, AC-12a, AC-13 (data part), AC-18a (write-back keeps the stamp), AC-23, AC-22
Files: apps/web/src/hooks/useSavedCart.ts, apps/web/src/hooks/useSavedCart.test.tsx
Context:
- [spec.md#AC-10/10a/10b] Every change on a receipt with ≥1 line writes the draft with today's Kyiv day; the first added product creates it; removing the last line removes it and phone/discount typed on an empty receipt are not saved (they stay on screen).
- [spec.md#AC-10c, AC-12] While paying, nothing is written; `startPayment()` removes the draft before the request and returns a ticket `{ userId, draft }` holding the receipt as it stood with its previous day stamp.
- [spec.md#AC-12a] `finishPayment(ticket, false)` calls `writeDraftIfAbsent(ticket.userId, ticket.draft)`; screen state is not changed; writes resume on the next change. `finishPayment(ticket, true)` empties cart, phone, discount and writes nothing. Both are safe to call after the page is unmounted (use the ticket and the storage helpers, not state).
- [spec.md#AC-4] Logout leaves the draft; the key includes the user id, so user B never reads A's draft (AC-3).
- [spec.md#AC-18a] `applyRefresh(updater)` applies `updater` to the current cart and writes the result with the **stored** day stamp (not today); an empty result clears phone and discount and removes the draft (AC-9).
- [spec.md#AC-23] The day stamp is set only on a change (no timers); an open receipt stays after midnight.
- Search text is not part of the hook (AC-2): it stays in `PosPage` state.
API: `useSavedCart(userId) → { cart, phone, discount, restored, setCart, setPhone, setDiscount, clear, startPayment, finishPayment, applyRefresh }` (setters accept a value or an updater). `restored` is true when the initial value came from a valid, same-day draft with lines.
Checklist: lazy initial state read once per mount · no `useMemo`/`useCallback` · arrow functions · no API calls in the hook
Definition of done: `useSavedCart.test.tsx` green (cases in test-plan.md); typecheck and `npm test` green.

### [x] T-05 `useCartRefresh` hook: refresh a restored receipt and tell the seller
Depends on: T-02, T-03, T-04 · Closes: AC-6 (notification), AC-8 (notification), AC-9 (notification), AC-18, AC-19, AC-20, AC-21 (notification)
Files: apps/web/src/hooks/useCartRefresh.ts, apps/web/src/hooks/useCartRefresh.test.tsx
Context:
- [spec.md#AC-18] While the refresh runs the receipt is visible and `refreshing` is true; it becomes false when all requests have settled, with success or error.
- [spec.md#NFR] The refresh is read-only: `getProduct(id)` per line, in parallel; 404 → `missing`; `isActive === false` → `missing`; any other error → `failed`.
- [spec.md#AC-6/8/9/20/21] After all settle: `applyRefresh` from `useSavedCart` with `utils/cartRefresh.ts`, then at most one notice per kind (price changed → `notifyWarning`; no longer sold → `notifyWarning`; could not refresh → `notifyWarning`), prices via `useFormat().formatMoney`, text via `t(...)`.
- Runs once per mount, only when the receipt was restored (`restored`); not on a fresh receipt; mocked `src/api/products`.
API: `useCartRefresh({ restored, cart, applyRefresh }) → { refreshing }`; the initial `refreshing` is `restored` so pay is disabled from the first render.
Checklist: no API call in components (hook is fine) · notices through `utils/notify.ts` · prices through `useFormat()` · no `useMemo`/`useCallback`
Definition of done: `useCartRefresh.test.tsx` green; typecheck and `npm test` green.

### [x] T-06 "Clear receipt" button in `CheckoutBar`
Depends on: T-03 · Closes: AC-14 (visibility rule), AC-13 (button)
Files: apps/web/src/components/CheckoutBar.tsx, apps/web/src/components/CheckoutBar.test.tsx, apps/web/src/utils/cart.ts (add `hasReceiptContent(cart, phone, discount)`), apps/web/src/utils/cart.test.ts
Context:
- [spec.md#AC-14] Visible always; disabled when no lines, no phone and a receipt discount of value 0 in either mode; enabled with a phone or a non-zero discount even without lines.
- [spec.md#AC-12] Disabled while a payment runs (`paying`).
- The button only calls `onClear`; the confirmation lives in the page (T-07).
Checklist: Mantine components and style props · `t()` keys from T-03 · presentational: props in, callbacks out
Definition of done: `cart.test.ts` covers `hasReceiptContent`; `CheckoutBar.test.tsx` covers disabled while paying and `onClear` call; typecheck and `npm test` green.

### [x] T-07 Wire `PosPage` and `App`
Depends on: T-04, T-05, T-06 · Closes: AC-1, AC-2, AC-3, AC-4, AC-7, AC-10b, AC-11, AC-12, AC-12a, AC-13, AC-16, AC-18, AC-19
Files: apps/web/src/pages/PosPage.tsx, apps/web/src/pages/PosPage.test.tsx, apps/web/src/App.tsx (pass `user.id` to `<PosPage userId={...} />`)
Context:
- [triage.md] `PosPage.tsx:37-41` holds cart, phone, discount in `useState`; `:97` clears them after a sale.
- Replace the three `useState` with `useSavedCart(userId)`; keep `paying` and `search` as page state. `handlePay`: `const ticket = startPayment()` before `createSale`; success → `finishPayment(ticket, true)`; error → `finishPayment(ticket, false)` then `notifyError`.
- Pay disabled while `refreshing` (in addition to the current rule); short stock never disables pay (AC-7).
- Clear: `confirmAction` (utils/confirm.tsx) → `clear()`; cancel changes nothing.
- App: `Shell` already has `user`; pass `user.id` to `PosPage`. Switching users remounts nothing, so give the page `key={user.id}` if the hook does not re-read on `userId` change.
Checklist: page loads data and holds state, components stay presentational · no `function` declarations · all texts via `t()` · no new CSS
Definition of done: `PosPage.test.tsx` new cases green (see test-plan.md) and the existing cases still green; typecheck and `npm test` green.

### [x] T-08 End-to-end: the receipt survives a reload and stays per user
Depends on: T-07 · Closes: AC-1, AC-3 (real browser)
Files: e2e/pos-saved-cart.spec.ts
Context: follow `e2e/pos-name-search.spec.ts` and `e2e/auth.ts` (own Postgres, API :3100, Vite :5174). One test: owner adds a product to the receipt, reloads, sees the line; logs out, a seller logs in and sees an empty receipt; owner logs in again and sees the line.
Checklist: no test of texts already covered by page tests · uses the existing login helpers · does not touch the dev DB
Definition of done: `npm run test:e2e -- pos-saved-cart` green (needs Docker); typecheck and `npm test` green.

### [x] T-09 (review 1.1-1.4)
Depends on: T-08 · Closes: AC-8, AC-9, AC-21 (notices name only products still on the receipt); NFR (cost keys single source)
Files: packages/shared/src/cost-keys.ts, packages/shared/package.json (export `./cost-keys`), apps/api/src/auth/cost-redaction.ts (import and re-export `COST_KEYS`, `.js` endings), apps/web/src/utils/savedCart.ts, apps/web/src/hooks/useCartRefresh.ts, apps/web/src/hooks/useCartRefresh.test.tsx, apps/web/src/pages/PosPage.test.tsx, apps/web/src/utils/date.test.ts
Context:
- [review.md 1.1] Move `COST_KEYS` to `packages/shared` as a runtime entry, like `@crm/shared/system-notes`; API and web import it; behaviour unchanged.
- [review.md 1.2] Build the notices from the cart the results are applied to, so a line removed while the refresh runs is not named. Red test first.
- [review.md 1.3, 1.4] Delete the duplicate tests (`PosPage.test.tsx:508`, `useCartRefresh.test.tsx:260`) and the tautological `date.test.ts:46`.
Definition of done: typecheck, `npm test` and `npm run test:int -w api` green.

## Handoff
Tasks: 9. Order: T-01 → T-02 → T-03 → T-04 → T-05 → T-06 → T-07 → T-08 → T-09
Next: /acceptline:implement pos-saved-cart T-01
