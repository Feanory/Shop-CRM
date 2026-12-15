# Review: Interface languages (i18n)

<!-- the reviewer appends each new iteration at the bottom; earlier ones do not change -->

## Iteration 1 (2026-12-15, 60d32db)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/web/src/i18n/language.ts:12, apps/web/src/i18n/index.ts:9 | apps/web/src/pages/LoginPage.test.tsx:70, apps/web/src/i18n/index.test.ts:32 | ok |
| AC-2 | apps/web/src/hooks/useLanguage.ts:10, apps/web/src/pages/LoginPage.tsx | apps/web/src/pages/LoginPage.test.tsx:88, e2e/language.spec.ts:5 | ok |
| AC-3 | apps/web/src/App.tsx:113 | apps/web/src/App.test.tsx:503, apps/web/src/pages/PosPage.test.tsx:204 | ok |
| AC-4 | apps/web/src/App.tsx:106 | apps/web/src/App.test.tsx:603 (also checked in Chromium at 375 px) | ok |
| AC-5 | apps/web/src/i18n/language.ts:12 | apps/web/src/App.test.tsx:641 | ok |
| AC-6 | apps/web/src/i18n/language.ts:12 | apps/web/src/i18n/index.test.ts:57 | ok |
| AC-7 | apps/web/src/i18n/language.ts:12 | apps/web/src/i18n/index.test.ts:65, apps/web/src/hooks/useLanguage.test.tsx:32 | ok |
| AC-8 | apps/web/src/utils/money.ts, apps/web/src/utils/returnMessage.ts | apps/web/src/utils/money.test.ts:31, apps/web/src/utils/returnMessage.test.ts:27 | ok |
| AC-9 | apps/web/src/utils/date.ts | apps/web/src/utils/date.test.ts:34 | ok |
| AC-10 | apps/web/src/utils/markup.ts | apps/web/src/utils/markup.test.ts:31, apps/web/src/components/ProductCard.test.tsx:132 | ok |
| AC-11 | apps/web/src/utils/orderList.ts | apps/web/src/utils/orderList.test.ts:74 | ok |
| AC-12 | apps/web/src/components/ProductsTable.tsx | apps/web/src/components/ProductsTable.test.tsx:124 | ok |
| AC-13 | apps/api/src/receipts/receipts.service.ts:68 | apps/api/src/receipts/invoice-recognition/invoice-recognition.int.test.ts:182, apps/web/src/utils/errorMessage.test.ts:40 | ok |
| AC-14 | apps/api/src/sales/sale-returns.service.ts:127 | apps/api/src/sales/sale-returns.int.test.ts:490, apps/web/src/utils/errorMessage.test.ts:48 | ok |
| AC-15 | apps/api/src/common/validation-errors.ts, apps/api/src/auth/user-input.ts:50 | apps/api/src/app-setup.int.test.ts:83, apps/api/src/auth/user-input.test.ts:157, apps/web/src/utils/errorMessage.test.ts:117 | ok |
| AC-16 | apps/api/src/common/validation-errors.ts | apps/api/src/app-setup.int.test.ts:119, apps/web/src/utils/errorMessage.test.ts:177 | ok |
| AC-17 | apps/web/src/utils/errorMessage.ts | apps/web/src/utils/errorMessage.test.ts:186 | ok |
| AC-18 | apps/web/src/api/request.ts:46, :80 | apps/web/src/api/request.test.ts:261 | ok |
| AC-19 | apps/api/src/auth/auth.service.ts:31 | apps/api/src/auth/auth.service.test.ts:27, apps/web/src/utils/errorMessage.test.ts:72 | ok |
| AC-20 | apps/api/src/receipts/invoice-recognition/invoice-costs.ts, apps/web/src/utils/invoiceWarning.ts | apps/api/src/receipts/invoice-recognition/invoice-recognition.int.test.ts:142, apps/web/src/utils/invoiceWarning.test.ts:12 | ok |
| AC-21 | apps/api/src/common/api-errors.ts | apps/api/src/no-cyrillic.test.ts | not met: an extra file in the allow-list, see 1.1 |
| AC-22 | packages/shared/src/system-notes.ts, apps/web/src/components/MovementsTable.tsx:24 | packages/shared/src/system-notes.test.ts:46, apps/web/src/components/MovementsTable.test.tsx:150 | ok |
| AC-23 | apps/web/src/components/StockOperationForm.tsx:79 | apps/web/src/components/StockOperationForm.test.tsx:54 | ok |
| AC-24 | apps/web/src/utils/recognitionNote.ts, apps/web/src/pages/ReceiptsPage.tsx:193 | apps/web/src/pages/ReceiptsPage.test.tsx:367, :379 | ok |
| AC-25 | apps/api/src/report-questions/report-questions.dto.ts:38, apps/api/src/report-questions/system-instruction.ts | apps/api/src/report-questions/report-questions.dto.test.ts:102, apps/api/src/report-questions/report-questions.service.test.ts:650, apps/web/src/pages/reports/QuestionsReport.test.tsx:460; live-check.md | ok |
| AC-26 | apps/web/src/i18n/en.ts:655, apps/web/src/i18n/uk.ts:651, apps/web/src/i18n/i18next.d.ts | apps/web/src/i18n/dictionaries.test.ts, typecheck | ok |
| AC-27 | apps/web/src/i18n/ | apps/web/src/no-cyrillic.test.ts:53 | ok |
| AC-28 | e2e/*.spec.ts | e2e/language.spec.ts:5 | ok |

Tasks: T-01..T-26 are marked done, each has its own commit. T-10 is not done in full (see 1.1).

## Previous findings
—

## New findings
1. [major] apps/api/src/receipts/invoice-recognition/recognition-note.ts:3 — the file was to be deleted (contracts.md:165, T-10 "recognition-note.ts (delete)"), but it stayed with Ukrainian text; only its own test imports it. To make the guard pass, the file was put into the allow-list as "Temporary" (apps/api/src/no-cyrillic.test.ts:18-19), and AC-21 and contracts.md#Guards have no such exception. Fix: delete `recognition-note.ts`, `recognition-note.test.ts` and the allow-list entry.
2. [minor] apps/web/src/i18n/en.ts:218 — the hint of the "Min. stock" field refers to the report “Running low”, while the block in the report is called “Running out” (en.ts:562); in Ukrainian the names match («Закінчується»). Fix: write “Running out” in the hint and in ProductForm.test.tsx:122.
3. [minor] apps/web/src/pages/reports/DiscountsReport.tsx:28 — the sale number is built in the code as `№5`, past the dictionary, so in the English interface it differs from "Sale #5" on other screens. Fix: add a dictionary key with `#{{id}}` / `№{{id}}`.
4. [minor] apps/web/src/App.tsx:106,112 — because of `wrap="nowrap"` at 375 px the user menu with a long name goes past the right edge (a name of 29 characters: the button ends at 435 px; up to 50 are allowed). The language switch is visible, AC-4 is met. Fix: limit the width of the `UserMenu` button and truncate the name.
5. [minor] apps/web/src/i18n/en.ts:55, apps/web/src/i18n/uk.ts:56 — the key `confirm.currency` is not used anywhere (the currency comes from `common.currency`). Fix: delete the key from both dictionaries.

## Checks
npm run typecheck: ok · npm test: 3039 passed (shared 16, api 1638, mcp 15, web 1370) · npm run test:int -w api: 227 passed · npm run format:check: ok · npm run test:e2e: 12 passed (run in a separate clone of 60d32db, so as not to rebuild `apps/api/dist` under a running dev server)

Not checked: the API Docker image build with the runtime import `@crm/shared/system-notes` (CI does it); live Gemini answers (taken from live-check.md).

## Verdict: changes requested

After the review: the API Docker image was built and started on an empty temporary database. The migrations passed, the API started, the import `@crm/shared/system-notes` works, `GET /api/health` — 200.
Proposed tasks: 1.1 → T-27, 1.2, 1.3 and 1.5 → T-28, 1.4 → T-29.

## Iteration 2 (2026-12-15, e330524)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/web/src/i18n/language.ts:12, apps/web/src/i18n/index.ts:9 | apps/web/src/pages/LoginPage.test.tsx:70, apps/web/src/i18n/index.test.ts:32 | ok |
| AC-2 | apps/web/src/hooks/useLanguage.ts:10, apps/web/src/pages/LoginPage.tsx | apps/web/src/pages/LoginPage.test.tsx:88, e2e/language.spec.ts:5 | ok |
| AC-3 | apps/web/src/App.tsx:113 | apps/web/src/App.test.tsx:503, apps/web/src/pages/PosPage.test.tsx:204 | ok |
| AC-4 | apps/web/src/App.tsx:106 | apps/web/src/App.test.tsx:603 (also checked in Chromium at 375 px) | ok |
| AC-5 | apps/web/src/i18n/language.ts:12 | apps/web/src/App.test.tsx:641 | ok |
| AC-6 | apps/web/src/i18n/language.ts:12 | apps/web/src/i18n/index.test.ts:57 | ok |
| AC-7 | apps/web/src/i18n/language.ts:12 | apps/web/src/i18n/index.test.ts:65, apps/web/src/hooks/useLanguage.test.tsx:32 | ok |
| AC-8 | apps/web/src/utils/money.ts, apps/web/src/utils/returnMessage.ts | apps/web/src/utils/money.test.ts:31, apps/web/src/utils/returnMessage.test.ts:27 | ok |
| AC-9 | apps/web/src/utils/date.ts | apps/web/src/utils/date.test.ts:34 | ok |
| AC-10 | apps/web/src/utils/markup.ts | apps/web/src/utils/markup.test.ts:31, apps/web/src/components/ProductCard.test.tsx:132 | ok |
| AC-11 | apps/web/src/utils/orderList.ts | apps/web/src/utils/orderList.test.ts:74 | ok |
| AC-12 | apps/web/src/components/ProductsTable.tsx | apps/web/src/components/ProductsTable.test.tsx:124 | ok |
| AC-13 | apps/api/src/receipts/receipts.service.ts:68 | apps/api/src/receipts/invoice-recognition/invoice-recognition.int.test.ts:182, apps/web/src/utils/errorMessage.test.ts:40 | ok |
| AC-14 | apps/api/src/sales/sale-returns.service.ts:127 | apps/api/src/sales/sale-returns.int.test.ts:490, apps/web/src/utils/errorMessage.test.ts:48 | ok |
| AC-15 | apps/api/src/common/validation-errors.ts, apps/api/src/auth/user-input.ts:50 | apps/api/src/app-setup.int.test.ts:83, apps/api/src/auth/user-input.test.ts:157, apps/web/src/utils/errorMessage.test.ts:117 | ok |
| AC-16 | apps/api/src/common/validation-errors.ts | apps/api/src/app-setup.int.test.ts:119, apps/web/src/utils/errorMessage.test.ts:177 | ok |
| AC-17 | apps/web/src/utils/errorMessage.ts | apps/web/src/utils/errorMessage.test.ts:186 | ok |
| AC-18 | apps/web/src/api/request.ts:46, :80 | apps/web/src/api/request.test.ts:261 | ok |
| AC-19 | apps/api/src/auth/auth.service.ts:31 | apps/api/src/auth/auth.service.test.ts:27, apps/web/src/utils/errorMessage.test.ts:72 | ok |
| AC-20 | apps/api/src/receipts/invoice-recognition/invoice-costs.ts, apps/web/src/utils/invoiceWarning.ts | apps/api/src/receipts/invoice-recognition/invoice-recognition.int.test.ts:142, apps/web/src/utils/invoiceWarning.test.ts:12 | ok |
| AC-21 | apps/api/src/common/api-errors.ts | apps/api/src/no-cyrillic.test.ts:81 | ok (the extra allow-list entry is removed) |
| AC-22 | packages/shared/src/system-notes.ts, apps/web/src/components/MovementsTable.tsx:24 | packages/shared/src/system-notes.test.ts:46, apps/web/src/components/MovementsTable.test.tsx:150 | ok |
| AC-23 | apps/web/src/components/StockOperationForm.tsx:79 | apps/web/src/components/StockOperationForm.test.tsx:54 | ok |
| AC-24 | apps/web/src/utils/recognitionNote.ts, apps/web/src/pages/ReceiptsPage.tsx:193 | apps/web/src/pages/ReceiptsPage.test.tsx:367, :379 | ok |
| AC-25 | apps/api/src/report-questions/report-questions.dto.ts:38, apps/api/src/report-questions/system-instruction.ts | apps/api/src/report-questions/report-questions.dto.test.ts:102, apps/api/src/report-questions/report-questions.service.test.ts:650, apps/web/src/pages/reports/QuestionsReport.test.tsx:460; live-check.md | ok |
| AC-26 | apps/web/src/i18n/en.ts:655, apps/web/src/i18n/uk.ts:651, apps/web/src/i18n/i18next.d.ts | apps/web/src/i18n/dictionaries.test.ts, typecheck | ok |
| AC-27 | apps/web/src/i18n/ | apps/web/src/no-cyrillic.test.ts:53 | ok |
| AC-28 | e2e/*.spec.ts | e2e/language.spec.ts:5 | ok |

Tasks: T-01..T-29 are marked done, each has its own commit.

## Previous findings
- [1.1] fixed: `recognition-note.ts` and its test are deleted, there are no references in the code; the temporary entry is removed from the allow-list (apps/api/src/no-cyrillic.test.ts:10-18), the guard passes.
- [1.2] fixed: the hint refers to “Running out” (apps/web/src/i18n/en.ts:217), the test is apps/web/src/components/ProductForm.test.tsx:122.
- [1.3] fixed: the sale number comes from `reports.receiptNumber` (apps/web/src/pages/reports/DiscountsReport.tsx:28), tests in both languages are apps/web/src/pages/reports/DiscountsReport.test.tsx:49, :111.
- [1.4] fixed: the button width is limited, the name is truncated (apps/web/src/components/UserMenu.tsx:18-21), the test is apps/web/src/components/UserMenu.test.tsx:58. In Chromium at 375 px with a name of 50 characters the button ends at 359 px, there is no horizontal scroll, the language switch is visible, the menu opens; it fits at 320 px too.
- [1.5] fixed: `confirm.currency` is deleted from both dictionaries, there are no usages.

## New findings
1. [minor] apps/web/src/components/SalesTable.tsx:34, apps/web/src/components/StocktakesTable.tsx:40 — the column header `№` is written in the code past the dictionary (CLAUDE.md: "No UI text outside the dictionaries"), although ReceiptsTable.tsx:32 takes the same header from `receipts.number`. Missed in iteration 1; it does not affect how the screens look now. Fix: move both headers to the dictionaries.

## Checks
npm run typecheck: ok · npm test: 3034 passed (shared 16, api 1632, mcp 15, web 1371) · npm run test:int -w api: 227 passed · npm run format:check: ok · npm run test:e2e: 12 passed (all run in a separate clone of e330524, so as not to touch the running dev servers)

There are 6 fewer API tests than in iteration 1: that is the deleted `recognition-note.test.ts`.

Not checked: live Gemini answers (taken from live-check.md); the API Docker image was not built again after iteration 1.

## Verdict: approve

After the iteration: finding 2.1 is fixed in T-30 (a shared key `common.number` for the three tables); there was no separate review iteration after that.
