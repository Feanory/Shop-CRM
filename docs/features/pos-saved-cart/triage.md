# Triage: Saved till cart

Date: 2026-12-22 · Branch: `feature/pos-saved-cart`

## Task
The sale being rung up on the till (`PosPage`) lives only in component state, so it is lost when the seller opens another section, reloads or closes the browser. Keep the unfinished sale (cart lines with quantities and line discounts, receipt discount, customer phone) in the browser and restore it when the seller returns to the till. Nothing is written to the database before payment.

## What it touches (from scout)
- `apps/web/src/pages/PosPage.tsx:37-41` — `cart`, `phone`, receipt discount, `paying`, `search` are plain `useState`; `:97` the phone is cleared after a sale (the saved draft must be cleared there too).
- `apps/web/src/pages/PosPage.test.tsx:50-202` — cart, discount, payment and language-switch tests; new restore cases belong here.
- `apps/web/src/types/cart.ts:4-15` — `CartLine`, `DiscountMode`, `CartDiscount`; no draft type exists yet.
- `apps/web/src/utils/cart.ts`, `apps/web/src/utils/discount.ts` — cart and discount math; restored data must keep the same shapes.
- `apps/web/src/i18n/language.ts:12,23` — the only existing `localStorage` use (`crm.language`); `apps/web/src/hooks/useLanguage.ts` is the closest hook pattern. A new storage helper and hook (for example `useSavedCart`) are needed.
- `apps/web/src/test/setup.ts:36` — clears `localStorage` between tests.
- `apps/web/src/App.tsx:96-104,213` — logout and session-expiry handling; the saved cart must not leak to the next user on a shared till.
- No API, Prisma, shared-type or MCP change (`POST /api/sales` stays as is).
- Open questions for `/spec`: stored prices and stock may be outdated after a restore; a product deleted in the meantime; draft scope per user or per browser; draft lifetime; invalid stored data.
- `docs/architecture-map.md`: stale (10 commits under `apps/` since `2940f85`); it has no section on the cart state, so nothing in it conflicts with this task.

## Path: easy
Reason: new behaviour to specify (what is restored, when it is cleared, what happens to outdated data) across more than 3 files (storage helper, hook, page, types, tests), but no risk area matches: no migration, no change to how totals are calculated, no stock movement, no integration, no auth change. Not fast, because there is new behaviour and a new hook.

## Handoff
Next: /acceptline:spec pos-saved-cart
