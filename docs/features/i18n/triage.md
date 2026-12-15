# Triage: Interface languages (English by default, Ukrainian by choice)

Date: 2026-12-15 · Branch: `feature/i18n`

## Task
The CRM interface is now only in Ukrainian. The code and the project are to be shown at job interviews, so English must be the default, and Ukrainian a choice (an EN/УКР switch in the header and on the login page, the choice is kept in `localStorage`). The library is react-i18next with typed keys. Money, dates, percents and plurals are formatted by language. The API returns English error messages and a stable `code` (types in `packages/shared`), the web translates an error by its code. Data (names, notes), Gemini prompts, Telegram alerts and the Torgsoft parsing patterns stay in Ukrainian.

## What it touches (from scout)
**Web** (86 files with Cyrillic outside tests, ~100 test files):
- `apps/web/src/main.tsx:14` — `ModalsProvider` labels; there is no i18n provider. `App.tsx:40-49` (the menu), `:91-105` (the header, a place for the switch next to `UserMenu`), `components/UserMenu.tsx:14-23`, `pages/LoginPage.tsx:30-32`, `components/LoginForm.tsx:31-43`, `components/ErrorFallback.tsx:11-12`.
- `src/test/render.tsx:11` — the test wrapper, i18n is added here.
- The locale `'uk-UA'` is hard-coded: `utils/date.ts:1-2`, `utils/money.ts:1,11` (" грн" by hand), `utils/markup.ts:1`, `utils/discount.ts:30`, `utils/orderList.ts:7-18` (plurals by hand). `utils/returnMessage.ts` writes "₴", and `money.ts` writes "грн".
- Labels in utils: `fiscalStatus`, `paymentMethod`, `movementType`, `receiptStatus`, `stocktakeStatus`, `returnStatus`, `returnMessage`, `saleSource`, `period`, `reportGroups`, `clipboard`, `notify.ts:6-16`, `confirm.tsx:18`, `receiptDraft.ts:65-68`, `questionHistory.ts:15-17`, validation in `productForm`, `supplierForm`, `userForm`, `invoiceForm`.
- API errors: `api/request.ts:33-53` reads only `body.message` (an array from ValidationPipe is joined), `utils/errorMessage.ts:2`.

**API** (the error format is the standard Nest `{ statusCode, message, error }`, there is no `code` field):
- The global filter `error-tracking/report-exceptions.filter.ts:33-68` (only reports 5xx), `main.ts:16` ValidationPipe.
- Ukrainian messages in ~14 modules: `auth/` (`auth.service.ts:20,30`, `auth.guard.ts:55,80`, `csrf.guard.ts:31`, `roles.guard.ts:75`, `auth.controller.ts:14`, `users.service.ts:16-22`, `user-input.ts:18-22`), `sales/` (`sales.service.ts:62,116`, `sale-totals.ts:65`, `sale-returns.service.ts:126-160`, `store-date.ts:14`, `return-request.ts:3-7`), `receipts/` (`receipts.service.ts:67,236`, `invoice-recognition.dto.ts:14-16`, `invoice-recognition.service.ts:18-20,49-59,86,143`, `recognize-body.ts:11-22`, `recognition-response.ts:32`, the warnings `invoice-costs.ts:34-51`, `recognition-note.ts:6`), `stocktakes/stocktakes.service.ts` (10 places), `report-questions/` (`gemini-errors.ts:2-6`, `report-questions.dto.ts:13`, `report-questions.service.ts:15-16`), `error-tracking/envelope.controller.ts:42,45`.
- Already in English: `products.service.ts`, a part of `receipts.service.ts`, `suppliers.service.ts:25`.
- Leave in Ukrainian: the prompts `receipts/invoice-recognition/system-instruction.ts`, `recognition-request.ts:49`, `report-questions/system-instruction.ts`, `report-questions.service.ts:85-86`; `telegram-alerts.ts`; `scrub.ts:1` (and the web copy); `torgsoft-import/*` (parsing and notes); `products.service.ts:129`, `users.bootstrap.ts:7` (data in the DB). The fiscal receipt (`fiscal.service.ts`) is a stub without text.

**Auth:** only the message texts are Ukrainian; the behaviour does not depend on the text.
**Prisma:** there are no user settings (`User`, `schema.prisma:313-329`); a language in `localStorage` needs no migration.
**e2e:** Ukrainian selectors in `auth.spec.ts`, `auth.ts`, `error-tracking.spec.ts`, `invoice-recognition.spec.ts`, `report-questions.spec.ts`, `sale-returns.spec.ts`, `pos-name-search.spec.ts`.
**MCP:** only the example «ваніль» ("vanilla") in a tool description — leave it.

## Path: easy
Reason: no hard rule matched — no migration (the language is in `localStorage`), money calculations and stock do not change (only the display format), Gemini prompts do not change, in auth only the message texts change. But it is not fast: a new API error contract (`code`), changes in many files and new behaviour (the language switch). Because of the decisions about the library and the error format I recommend `/design` with an ADR.

## Handoff
Next: /spec i18n
