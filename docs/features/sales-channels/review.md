# Review: Sales channels and surcharge

## Iteration 1 (2026-12-28, 42dada7)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/web/src/hooks/useSavedCart.ts:20 | apps/web/src/pages/PosPage.test.tsx:670 | ok |
| AC-2 | apps/web/src/utils/channelPrice.ts:16; apps/api/src/sales/channel-price.ts:10 | apps/web/src/utils/channelPrice.test.ts:6; apps/api/src/sales/channel-price.test.ts:6 | ok |
| AC-3 | apps/web/src/components/LinePriceButton.tsx; apps/api/src/sales/sales.dto.ts:28 | apps/web/src/pages/PosPage.test.tsx:689; apps/api/src/sales/sales.dto.test.ts:20 | ok, see 3 |
| AC-4 | apps/web/src/hooks/useSavedCart.ts:94 | apps/web/src/pages/PosPage.test.tsx:689 | ok |
| AC-5 | apps/api/src/sales/sale-totals.ts:63 | apps/api/src/sales/sale-totals.test.ts:24; apps/api/src/sales/sales-channels.int.test.ts:71 | ok |
| AC-6 | apps/api/src/sales/sale-totals.ts:88 | apps/api/src/sales/sale-totals.test.ts:42,55; apps/api/src/sales/sales-channels.int.test.ts:84 | ok |
| AC-7 | apps/web/src/hooks/useSavedCart.ts:20,135 | apps/web/src/pages/PosPage.test.tsx:670 | after payment ok; clearing and typed prices after a failure untested, see 5 |
| AC-8 | apps/web/src/hooks/useCartRefresh.ts:65; apps/web/src/utils/savedCart.ts:33 | apps/web/src/hooks/useCartRefresh.test.tsx:110; apps/web/src/pages/PosPage.test.tsx:705; apps/web/src/utils/savedCart.test.ts:158 | ok |
| AC-9 | apps/web/src/pages/PosPage.tsx:132; apps/api/src/sales/channel-surcharge.dto.ts:4 | apps/web/src/pages/PosPage.test.tsx:719; apps/api/src/sales/sales-channels.int.test.ts:107 | saving ok; refused values untested, see 5 |
| AC-10 | apps/api/src/sales/sales.service.ts:98; apps/api/src/sales/sale-totals.ts:84; apps/web/src/pages/PosPage.tsx:179 | apps/api/src/sales/sales-channels.int.test.ts:98; apps/web/src/pages/PosPage.test.tsx:734 | ok, see 4 |
| AC-11 | apps/web/src/pages/PosPage.tsx:80; apps/web/src/components/ChannelBar.tsx | apps/web/src/pages/PosPage.test.tsx:755 | ok |
| AC-12 | apps/web/src/components/SalesTable.tsx; apps/web/src/components/SaleCard.tsx:72 | apps/web/src/pages/SalesPage.test.tsx:311,328; e2e/sales-channels.spec.ts:9 | list channel and shown surcharge only in the failing e2e, see 1 |
| AC-13 | apps/api/src/sales/sales.service.ts:79; apps/web/src/pages/SalesPage.tsx:86 | apps/api/src/sales/sales-channels.int.test.ts:117,131; apps/web/src/pages/SalesPage.test.tsx:311 | ok, see 2 |
| AC-14 | apps/api/src/sales/sale-returns.service.ts:164 | apps/api/src/sales/sales-channels.int.test.ts:71 | ok |
| AC-15 | apps/api/src/reports/reports.service.ts:190; apps/web/src/components/SalesByChannelTable.tsx:22 | apps/api/src/sales/sales-channels.int.test.ts:146; apps/web/src/components/SalesByChannelTable.test.tsx:34 | ok |
| AC-16 | apps/api/src/reports/reports.service.ts:190 | apps/api/src/sales/sales-channels.int.test.ts:165; apps/web/src/components/SalesByChannelTable.test.tsx:34 | ok |
| AC-17 | apps/api/src/reports/reports.service.ts:190; apps/web/src/components/SalesByChannelTable.tsx:22 | apps/api/src/sales/sales-channels.int.test.ts:181; apps/web/src/components/SalesByChannelTable.test.tsx:34 | ok |
| AC-18 | apps/web/src/components/SalesByChannelTable.tsx:63; packages/shared/src/cost-keys.ts | apps/web/src/components/SalesByChannelTable.test.tsx:53; apps/api/src/auth/cost-redaction.test.ts; field names in apps/api/src/sales/sales-channels.int.test.ts:146 | ok |

## New findings
1. [major] e2e/sales-channels.spec.ts:42 The only e2e of the feature fails (overflow 276, expected <= 0), so CI is red and `Promote to production`, which needs the e2e job, will not run. The test measures the width once, right after `setViewportSize`, while the desktop table is still on the page: the check on line 41 already passes on the desktop layout. The layout itself is fine: in three runs the first measurement always overflowed, and in the two runs with probes the width was 360 of 360 after 100 ms and the rest of the test passed. Fix: retry the measurement with `expect.poll` (or `expect(...).toPass()`) until the phone layout is rendered.
2. [minor] apps/web/src/pages/SalesPage.tsx:92 A late answer to a channel change always calls `setOpened`. If the user presses "Back" meanwhile, the card opens again; if they have opened another sale, it is replaced by the first one. Fix: apply the answer only when that sale is still open, `setOpened((current) => (current?.id === saved.id ? saved : current))`.
3. [minor] apps/api/src/sales/sales.dto.ts:26,28 `unitPrice: null` and `basePrice: null` pass `@IsOptional()`, but `sale-totals.ts:83,87` checks only `undefined`, so `new Decimal(null)` throws and the answer is 500 instead of 400 (reproduced for `unitPrice` with the DTO and `calculateSaleTotals`). The till does not send null. Fix: use `@ValidateIf((_, value) => value !== undefined)` instead of `@IsOptional()` on both fields.
4. [minor] apps/web/src/pages/PosPage.tsx:180 If the user leaves the till while a payment is being sent, and it is refused with `PRICES_CHANGED`, `refresh()` of the closed till still runs: it takes a new run number after the cleanup, so the guard in `useCartRefresh.ts` does not stop it. If a new receipt was started meanwhile, its saved draft is overwritten by the old receipt (reproduced: the draft changed from the new product to the old one) and is lost on reload unless the receipt is changed again. Fix: remember in `useCartRefresh` that the hook is unmounted and make `refresh` do nothing then.
5. [minor] apps/api/src/sales/channel-surcharge.dto.ts:4, apps/web/src/hooks/useSavedCart.ts:20,135 Parts of AC-9 and AC-7 have no test: a lost limit would let a percent of 150 or 12.345 through, and a receipt cleared on Horoshop, or a typed price after a failed payment, could keep the wrong channel or price unnoticed. Fix: add DTO cases for refused percents, and extend the existing clear and failed-payment tests with the channel and a typed price.

## Checks
npm run typecheck: ok · npm run format:check: ok · npm test: ok, 2781 passed · npm run test:int -w api: ok, 239 passed · npm run test:e2e: FAILED, 12 passed, 1 failed (sales-channels.spec.ts), 1 did not run

## Verdict: changes requested

## Fixes after iteration 1
1. Fixed: the e2e waits for the phone layout and polls the width.
2. Fixed: the answer applies only to the sale that is still open; test in `SalesPage.test.tsx`.
3. Fixed: `null` prices are refused with 400; cases in `sales.dto.test.ts`.
4. Fixed: nothing in `useCartRefresh` runs after the till is closed; test in `PosPage.test.tsx`.
5. Fixed: percent limits in `sales.dto.test.ts`; clearing and a failed payment with a typed price in `PosPage.test.tsx`.

## Iteration 2 (2026-12-28, e2506fa)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/web/src/hooks/useSavedCart.ts:20 | apps/web/src/pages/PosPage.test.tsx:670 | ok |
| AC-2 | apps/web/src/utils/channelPrice.ts:16; apps/api/src/sales/channel-price.ts:10 | apps/web/src/utils/channelPrice.test.ts:6; apps/api/src/sales/channel-price.test.ts:6 | ok |
| AC-3 | apps/web/src/components/LinePriceButton.tsx; apps/api/src/sales/sales.dto.ts:31 | apps/web/src/pages/PosPage.test.tsx:689; apps/api/src/sales/sales.dto.test.ts:23 | ok |
| AC-4 | apps/web/src/hooks/useSavedCart.ts:94 | apps/web/src/pages/PosPage.test.tsx:689 | ok |
| AC-5 | apps/api/src/sales/sale-totals.ts:63 | apps/api/src/sales/sale-totals.test.ts:24; apps/api/src/sales/sales-channels.int.test.ts:71 | ok |
| AC-6 | apps/api/src/sales/sale-totals.ts:88 | apps/api/src/sales/sale-totals.test.ts:42,55; apps/api/src/sales/sales-channels.int.test.ts:84 | ok |
| AC-7 | apps/web/src/hooks/useSavedCart.ts:20,135 | apps/web/src/pages/PosPage.test.tsx:670,775 | ok |
| AC-8 | apps/web/src/hooks/useCartRefresh.ts:67; apps/web/src/utils/savedCart.ts:33 | apps/web/src/hooks/useCartRefresh.test.tsx:110; apps/web/src/pages/PosPage.test.tsx:705; apps/web/src/utils/savedCart.test.ts:158 | ok |
| AC-9 | apps/web/src/pages/PosPage.tsx:132; apps/api/src/sales/channel-surcharge.dto.ts:4 | apps/web/src/pages/PosPage.test.tsx:719; apps/api/src/sales/sales-channels.int.test.ts:107; apps/api/src/sales/sales.dto.test.ts:75 | ok, see 1 |
| AC-10 | apps/api/src/sales/sales.service.ts:98; apps/api/src/sales/sale-totals.ts:84; apps/web/src/pages/PosPage.tsx:179 | apps/api/src/sales/sales-channels.int.test.ts:98; apps/web/src/pages/PosPage.test.tsx:734,755 | ok |
| AC-11 | apps/web/src/pages/PosPage.tsx:80; apps/web/src/components/ChannelBar.tsx | apps/web/src/pages/PosPage.test.tsx:792 | ok |
| AC-12 | apps/web/src/components/SalesTable.tsx; apps/web/src/components/SaleCard.tsx:72 | apps/web/src/pages/SalesPage.test.tsx:311,344; e2e/sales-channels.spec.ts:9 | ok |
| AC-13 | apps/api/src/sales/sales.service.ts:79; apps/web/src/pages/SalesPage.tsx:86 | apps/api/src/sales/sales-channels.int.test.ts:117,131; apps/web/src/pages/SalesPage.test.tsx:311,328 | ok |
| AC-14 | apps/api/src/sales/sale-returns.service.ts:164 | apps/api/src/sales/sales-channels.int.test.ts:71 | ok |
| AC-15 | apps/api/src/reports/reports.service.ts:190; apps/web/src/components/SalesByChannelTable.tsx:22 | apps/api/src/sales/sales-channels.int.test.ts:146; apps/web/src/components/SalesByChannelTable.test.tsx:34 | ok |
| AC-16 | apps/api/src/reports/reports.service.ts:190 | apps/api/src/sales/sales-channels.int.test.ts:165; apps/web/src/components/SalesByChannelTable.test.tsx:34 | ok |
| AC-17 | apps/api/src/reports/reports.service.ts:190; apps/web/src/components/SalesByChannelTable.tsx:22 | apps/api/src/sales/sales-channels.int.test.ts:181; apps/web/src/components/SalesByChannelTable.test.tsx:34 | ok |
| AC-18 | apps/web/src/components/SalesByChannelTable.tsx:63; packages/shared/src/cost-keys.ts | apps/web/src/components/SalesByChannelTable.test.tsx:53; apps/api/src/auth/cost-redaction.test.ts | ok |

## Previous findings
- [1.1] fixed: e2e/sales-channels.spec.ts:41 waits for the phone layout and polls the width; the whole e2e run is green.
- [1.2] fixed: apps/web/src/pages/SalesPage.tsx:94 applies the answer only to the sale still open; test SalesPage.test.tsx:328.
- [1.3] fixed: apps/api/src/sales/sales.dto.ts:23,29,31 refuses `null`; cases in sales.dto.test.ts:21-22.
- [1.4] fixed: apps/web/src/hooks/useCartRefresh.ts:71 stops after the till is closed; test PosPage.test.tsx:755.
- [1.5] fixed: percent limits in sales.dto.test.ts:67-79; failed payment and clearing in PosPage.test.tsx:775.

## New findings
1. [minor] apps/web/src/pages/PosPage.tsx:135 The same late-answer problem as 1.4 remains when saving the percent (found by reading, not reproduced): if the user leaves the till before the answer, `setSurchargePercent` of the closed till still writes its old receipt to the saved draft (useSavedCart.ts:99). A receipt changed or paid on a reopened till meanwhile is overwritten, or comes back, after a reload. Needs a slow answer and a quick return to the till. Fix: make `save` in `useSavedCart` do nothing after unmount, keeping the write-back of a failed payment in `finishPayment`.

## Checks
npm run typecheck: ok · npm run format:check: ok · npm test: ok, 2792 passed · npm run test:int -w api: ok, 239 passed · npm run test:e2e: ok, 14 passed

## Verdict: approve

## Fixes after iteration 2
1. Fixed, not reviewed again: `setSurchargePercent` does nothing after the till is closed; test in `useSavedCart.test.tsx`. Only this call is blocked, not every `save`, so a product scanned just before leaving the till still reaches the draft.
