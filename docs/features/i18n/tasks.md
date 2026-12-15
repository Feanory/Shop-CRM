# Tasks: Interface languages

Sources: [spec.md](spec.md), [contracts.md](contracts.md), [ux-flow.md](ux-flow.md), [ADR 0008](../../adr/0008-i18n.md).

Ground rules for every task:
- Every source file keeps or gets a test next to it (`CLAUDE.md`).
- Web: arrow functions only; no `useMemo`/`useCallback`/`memo`; Mantine only; feedback via `utils/notify.ts`.
- UI texts go into **both** `apps/web/src/i18n/en.ts` and `uk.ts`; the Ukrainian text is the current text, word for word, unless the task says otherwise.
- A screen task moves its components' formatter calls to `useFormat()` (from T-06) and its tests to English, adding a Ukrainian-render test where the task names one.
- Until T-24 the web has mixed languages on screens not yet translated; that is expected inside the branch.

---

### [x] T-01 Shared types: error codes, language, system notes
Depends on: — · Closes: AC-22 (parsing), AC-23 (note building)
Files: packages/shared/src/api-errors.ts, packages/shared/src/system-notes.ts, packages/shared/src/system-notes.test.ts, packages/shared/src/index.ts
Context:
- [contracts.md#Shared types] `ApiErrorCode` = union of every code in the catalog table (66 codes); `ApiErrorParams = Record<string, string | number>`; `ApiErrorInfo { code; params?; message }`; `ApiErrorBody { statusCode; error?; message: string | string[]; code?; params?; errors?: { code?; params?; message }[] }`; `Language = 'en' | 'uk'`.
- [contracts.md#system-notes.ts] `STOCK_CORRECTION_NOTE = 'Інвентаризація'`, `TORGSOFT_IMPORT_NOTE = 'Імпорт залишків з Торгсофт'`, `stocktakeNote(id)` → `Ревізія №{id}`, `WRITE_OFF_REASONS` (damaged/expired/tester/lost/gift/other → current Ukrainian texts from `apps/web/src/components/StockOperationForm.tsx:8-13`), `writeOffNote(reason, typed)`, `parseSystemNote(note, type)`.
- [spec.md#AC-22] exact match for any type; reason prefix `"<reason>: "` only for WRITE_OFF; "Тестерний набір" and receipt "Інше: акція" → null.
- Do **not** change `RecognizeInvoiceResponse` / `AskQuestion*` yet (T-10, T-11 change them with their consumers).
Checklist: type-only `api-errors.ts` (no test needed); `system-notes.ts` pure functions with tests; `packages/shared` exports both (index is types only; runtime code through the `@crm/shared/system-notes` entry in `exports`, because Node runs these .ts files directly).
Definition of done: `system-notes.test.ts` covers every AC-22 example (exact texts, `Ревізія №5`, "Тестер: для вітрини", "Тестер" alone, "Тестерний набір", receipt "Інше: акція", typed "розбитий флакон", `null` note) and `writeOffNote`; typecheck green.

### [x] T-02 API: coded exceptions, validation factory, shared app setup
Depends on: T-01 · Closes: AC-15 (shape), AC-16
Files: apps/api/src/common/api-errors.ts, apps/api/src/common/coded-exception.ts, apps/api/src/common/validation-errors.ts, apps/api/src/app-setup.ts, apps/api/src/main.ts (+ tests; update pipes in products.dto.test.ts, sales.dto.test.ts, type-translation.int.test.ts, invoice-recognition.int.test.ts; e2e API start if it does not use main.ts)
Context:
- [contracts.md#Error JSON] coded: `{ statusCode, error, code, params?, message }`, English `message` from params; validation: `message: string[]` + `errors[]` per constraint (code from class-validator `context: { code }`), identical items once, top-level `code`/`params` copied when exactly one coded item; framework errors untouched.
- [contracts.md#Implementation] `API_ERRORS: Record<ApiErrorCode, { status, message(params) }>` with the catalog's statuses and English texts; `codedBody(code)` for middleware; `createValidationPipe()`; `configureApp(app)` moved out of `main.ts` `bootstrap()`.
- Statuses "as now": read them at the source lines in the catalog.
Checklist: no behaviour change for existing throws in this task (they move in T-07..T-11); `ReportExceptionsFilter` unchanged.
Definition of done: unit tests for catalog messages with params, `CodedException` body, factory (one item → top-level code, two items → none, duplicates removed, uncoded built-in item); int test boots `AppModule` via `configureApp` and gets one coded and one validation body; `npm run test:int -w api` green.

### [x] T-03 Web: i18n infrastructure
Depends on: T-01 · Closes: AC-6, AC-7, AC-26
Files: apps/web/package.json (i18next, react-i18next), apps/web/src/i18n/{en.ts,uk.ts,index.ts,language.ts,i18next.d.ts,dictionaries.test.ts,language.test.ts}, apps/web/src/hooks/useLanguage.ts (+test), apps/web/src/test/render.tsx, apps/web/vite.config.ts, apps/web/src/main.tsx
Context:
- [contracts.md#Web] `en.ts` defines the key type; `uk.ts satisfies Dictionary`; `CustomTypeOptions`; `fallbackLng: 'en'`; `LANGUAGES` EN / УКР; storage key `crm.language`; read/store catch errors; `<html lang>` and `document.title` ("Cosmetics store" / "Магазин косметики") on init and change.
- [spec.md#AC-6] unknown stored value ("de", "") → English, no error. [AC-7] storage throws → English on open, switch works for the page.
- [contracts.md#Web] `render(ui, { language })`, default `en`; test env `TZ=Europe/Kyiv`.
Checklist: `npm install` adds only i18next + react-i18next (commit package-lock); no component changes yet beyond the provider/init in `main.tsx`.
Definition of done: `dictionaries.test.ts` (equal flattened keys, non-empty strings); `language.test.ts` (AC-6, AC-7 cases with a throwing storage); `useLanguage` test (change → stored, `html lang`, title); typecheck fails on a wrong key (checked once by hand, noted in the commit body).

### [x] T-04 Web: translated API errors and common feedback
Depends on: T-02, T-03 · Closes: AC-15, AC-16, AC-17, AC-18 (web side)
Files: apps/web/src/api/request.ts, apps/web/src/utils/errorMessage.ts, apps/web/src/utils/notify.ts, apps/web/src/utils/confirm.tsx, apps/web/src/utils/clipboard.ts, i18n dictionaries (`errors` = every `ApiErrorCode` + `NO_CONNECTION`, `notify`, `confirm`, `clipboard`) (+ tests)
Context:
- [contracts.md#Web] `ApiError` gets `code?`, `params?`, `items?`; network failure or 502/503/504 with a non-JSON body → `code: 'NO_CONNECTION'`; `errorMessage`: items → translated by known code else `message`, joined by "; "; known code → `t('errors.<code>', params)`; else `message` (array joined by "; ").
- [spec.md] AC-17 unknown code "SOMETHING_NEW" → English `message`; AC-18 texts "No connection to the server" / "Немає зв'язку з сервером".
- Ukrainian error texts: from the catalog's source lines and the "Ukrainian texts for codes without a Ukrainian source" table in contracts.md.
- `notify` titles "Done"/"Error"/"Warning" ↔ "Готово"/"Помилка"/"Увага"; confirm/Modals labels "Confirm"/"Cancel" ↔ "Підтвердити"/"Скасувати".
Checklist: `errors` section typed `Record<ApiErrorCode, string>` so a missing code fails typecheck.
Definition of done: request/errorMessage tests for AC-13 body, AC-14 params, AC-15 two items, mixed coded/uncoded items, AC-16 array, AC-17, AC-18 (fetch throws; 502 HTML), each in `en` and `uk`.

### [x] T-05 Web: language switch, login page and shell
Depends on: T-03, T-04 · Closes: AC-1, AC-2, AC-3, AC-4, AC-5
Files: apps/web/src/components/LanguageSwitch.tsx (new), apps/web/src/pages/LoginPage.tsx, apps/web/src/components/LoginForm.tsx, apps/web/src/App.tsx, apps/web/src/components/UserMenu.tsx, apps/web/src/components/ErrorFallback.tsx, apps/web/src/components/ChangePasswordForm.tsx (+ tests)
Context:
- [ux-flow.md] `LanguageSwitch` = `SegmentedControl` size `xs`, props `value`, `onChange`; login: top-right above the card; shell: header `Group`, left of `UserMenu`, visible at 375 px with the navbar collapsed.
- [spec.md#AC-1/2] "Cosmetics store", "Login", "Password", "Sign in" ↔ "Магазин косметики", "Логін", "Пароль", "Увійти"; session-expired text; nav items (`App.tsx:40-49`), burger aria-label, change-password modal, ErrorFallback texts.
- [spec.md#AC-3] switching keeps state: no `key` on the app root, no remount.
Checklist: presentational component, state through `useLanguage()` in `App`.
Definition of done: page tests — fresh render English (AC-1); click «УКР» → Ukrainian, stored (AC-2); App test with a cart/search-like state kept across switch (AC-3, via PosPage mocked APIs); switch present in header markup with the navbar collapsed (AC-4); stored `uk` + re-login keeps Ukrainian (AC-5).

### [x] T-06 Web: formatters by language and useFormat
Depends on: T-03 · Closes: AC-8, AC-9, AC-10, AC-11 (formatting units)
Files: apps/web/src/utils/money.ts, date.ts, markup.ts, discount.ts, orderList.ts, apps/web/src/hooks/useFormat.ts (+ tests)
Context:
- [spec.md] AC-8 "1,234.50 UAH" / "-0.12 UAH" ↔ "1 234,50 грн" / "-0,12 грн"; AC-9 "15/12/2026, 09:05" / "15/12" ↔ "15.12.26, 09:05" / "15.12"; AC-10 "60.0%" ↔ "60,0 %", "—"; AC-11 "Stock for 1 day / 2 days / 5 days / 21 days" ↔ "Запас на 1 день / 2 дні / 5 днів / 21 день", "pcs" ↔ "шт".
- [contracts.md#Web] `en` → `en-GB` formats; plurals through i18next plural keys (`_one`/`_few`/`_many`/`_other`).
- Each function gets a `language: Language` parameter **with a temporary default `'uk'`** so untouched call sites keep today's output; T-24 removes the default.
Checklist: pure functions; `useFormat()` returns functions bound to the current language (new identities on change).
Definition of done: unit tests for every value above in both languages; `useFormat` test re-renders with new output after a language change.

### [x] T-07 API: auth and users errors with codes
Depends on: T-02 · Closes: AC-15, AC-19 (API side)
Files: apps/api/src/auth/{auth.service.ts,auth.guard.ts,csrf.guard.ts,roles.guard.ts,auth.controller.ts,users.service.ts,user-input.ts} (+ tests)
Context:
- [contracts.md#catalog] CREDENTIALS_REQUIRED, INVALID_CREDENTIALS, LOGIN_REQUIRED, FORBIDDEN, LOGIN_TAKEN, NAME_TAKEN, USER_NOT_FOUND, SELF_ACTION_FORBIDDEN, OWN_PASSWORD_VIA_PROFILE, USER_HAS_HISTORY, WRONG_CURRENT_PASSWORD, NAME_REQUIRED, NAME_TOO_LONG, LOGIN_INVALID, PASSWORD_TOO_SHORT, ROLE_UNKNOWN; statuses as now.
- [contracts.md#Validation error] `user-input.ts` checks every field and reports all problems in order name, login, password, role.
- [spec.md#AC-19] who may log in and role checks do not change.
Checklist: auth behaviour unchanged (existing guard tests stay green apart from message assertions).
Definition of done: tests assert `code` per throw; login "a" + password "123" → two items in order; wrong password → 401 `INVALID_CREDENTIALS`.

### [x] T-08 API: sales and returns errors with codes
Depends on: T-02 · Closes: AC-14
Files: apps/api/src/sales/{sales.service.ts,sale-totals.ts,sale-returns.service.ts,store-date.ts,return-request.ts} (+ tests)
Context:
- [contracts.md#catalog] SALE_NOT_FOUND{id}, PRODUCT_ARCHIVED{name}, PRODUCT_NOT_FOUND{id}, DISCOUNT_EXCEEDS_LINE{name}, DISCOUNT_EXCEEDS_SUBTOTAL, DISCOUNT_AMOUNT_AND_PERCENT, DATE_INVALID, RETURN_* codes.
- [spec.md#AC-14] return for sale 999 → 404 `SALE_NOT_FOUND`, `params: { id: 999 }`, "Sale #999 not found".
- `return-request.ts` reports all problems (items, quantity per item, duplicates, comment).
Checklist: money math and stock untouched; only the thrown exception type/content changes.
Definition of done: tests per code; `sale-returns` int test asserts the 404 body of AC-14.

### [x] T-09 API: products, suppliers, receipts, stocktakes, envelope; system notes from shared
Depends on: T-02 · Closes: AC-22 (storage unchanged), AC-13 (SUPPLIER_REQUIRED)
Files: apps/api/src/products/products.service.ts, apps/api/src/suppliers/suppliers.service.ts, apps/api/src/receipts/receipts.service.ts, apps/api/src/stocktakes/stocktakes.service.ts, apps/api/src/error-tracking/envelope.controller.ts, apps/api/src/torgsoft-import/import-products.ts, apps/api/Dockerfile (+ tests)
Context:
- [contracts.md#catalog] PRODUCT_NOT_FOUND, NOT_ENOUGH_STOCK{stock}, STOCK_CHANGED_RETRY, BARCODE_NOT_FOUND{barcode}, SUPPLIER_NOT_FOUND{id}, SUPPLIER_REQUIRED, RECEIPT_*, MATCH_NOT_IN_RECEIPT, STOCKTAKE_*{id}, ENVELOPE_INVALID, TOO_MANY_REQUESTS.
- [contracts.md#system-notes.ts] notes are written through `STOCK_CORRECTION_NOTE`, `stocktakeNote(id)`, `TORGSOFT_IMPORT_NOTE`; stored text byte-for-byte as today. Import them from `@crm/shared/system-notes`.
- This is the API's first **runtime** import from `packages/shared`. The final Docker stage does not contain that folder today, so `node_modules/@crm/shared` is a dangling link there: copy `packages/shared` into the final stage and fix the "erased at build time" comment.
Checklist: every stock change still in its transaction with its `StockMovement`; nothing else changes.
Definition of done: tests per code; tests assert the stored notes equal today's strings; `npm run test:int -w api` green; the API image is built and `node` inside it loads `dist/stocktakes/stocktakes.service.js`.

### [x] T-10 Invoice recognition: coded errors, coded warnings, rate and delivery instead of note
Depends on: T-02, T-04 · Closes: AC-13, AC-20, AC-24
Files: apps/api/src/receipts/invoice-recognition/{invoice-recognition.dto.ts,recognize-body.ts,invoice-recognition.service.ts,recognition-response.ts,invoice-costs.ts,recognition-note.ts (delete)}, apps/api/src/report-questions/gemini-errors.ts, packages/shared/src/index.ts, apps/web/src/pages/ReceiptsPage.tsx, apps/web/src/utils/invoiceLines.ts (or a new `utils/recognitionNote.ts`) (+ tests)
Context:
- [contracts.md#POST /api/receipts/recognize] response drops `note`, adds `rate` (2–4 decimals, ".") and `delivery` (2 decimals); `warnings: InvoiceWarning[]` with SUBTOTAL_MISMATCH{linesSum, subtotal}, EXTRAS_NOT_INCLUDED{tax|null, orderDiscount|null}, DELIVERY_NOT_DISTRIBUTED{delivery}; exact en/uk texts in contracts.md (EXTRAS_TAX / EXTRAS_DISCOUNT / EXTRAS_BOTH).
- [contracts.md#Implementation] `codedBody` in `recognize-body.ts` (BODY_TOO_LARGE 413, BODY_UNREADABLE 400); `GeminiError.code` set with the message (`codeForHttpError`); DTO rules carry `context: { code }` (RATE_INVALID, DELIVERY_INVALID, FILES_INVALID).
- [spec.md#AC-24] web builds "Recognised: rate 41.25, delivery $12.00" / "Розпізнано: курс 41,25, доставка $12.00" in the language at that moment.
- [spec.md#AC-13] archived supplier → 400 `SUPPLIER_REQUIRED`.
Checklist: AI still never writes (draft only); Decimal math unchanged; response allow-list unchanged apart from note/rate/delivery.
Definition of done: API unit tests for each warning and error code; int test on the recognize route asserts the new response shape and a coded 413; web test builds the note in both languages and shows each warning in both.

### [x] T-11 Report questions: language field, in-band error codes, translated Questions tab
Depends on: T-02, T-04, T-10 · Closes: AC-25
Files: apps/api/src/report-questions/{report-questions.dto.ts,system-instruction.ts,report-questions.service.ts,model-fallback.ts,gemini-client.ts}, packages/shared/src/index.ts, apps/web/src/pages/reports/QuestionsReport.tsx, apps/web/src/components/{QuestionForm.tsx,QuestionTurns.tsx}, apps/web/src/utils/questionHistory.ts, apps/web/src/api/reportQuestions.ts (+ tests)
Context:
- [contracts.md#POST /api/report-questions] `language?: 'en' | 'uk'` (missing → en, other → 400 LANGUAGE_INVALID); `error: ApiErrorInfo | null`; `buildSystemInstruction(now, language)` changes only the language line and tab names («Продажі»/«Склад» ↔ "Sales"/"Stock"); explain prompt unchanged.
- History marker from the dictionary: "[Shown order list: stock for 14 days, brand X]" ↔ current Ukrainian marker (`questionHistory.ts:15-17`).
- QUESTION_LENGTH via `context: { code }`; AI_* codes in-band.
Checklist: no new tool, no cost data to Gemini; MCP untouched.
Definition of done: API tests: instruction for en/uk, missing language → en, "de" → 400 with item LANGUAGE_INVALID, in-band error object with code; web tests: request carries the UI language, in-band error shown translated, Questions tab texts in both languages.

### [x] T-12 Live check: Gemini answers in the UI language (owner)
Depends on: T-11 · Closes: AC-25 (assumption from contracts.md#External services)
Files: docs/features/i18n/live-check.md
Context: [contracts.md#External services] not checked on a running instance. On the dev stand with the owner's key: ask "How much did we sell yesterday?" in English and the same in Ukrainian, plus "What to order?" in English; record the language of each answer.
Definition of done: `live-check.md` lists the three answers' languages; if Gemini answers Ukrainian in English mode, stop and fix the instruction before T-13.

### [x] T-13 Web: till (POS)
Depends on: T-05, T-06 · Closes: AC-3 (texts), AC-8 (call sites)
Files: apps/web/src/pages/PosPage.tsx, components/{CartTable.tsx,CheckoutBar.tsx,DiscountInput.tsx,LineDiscountButton.tsx,BarcodeForm.tsx,ProductPicker.tsx}, utils/{cart.ts,paymentMethod.ts} (+ tests)
Definition of done: tests in English; one Ukrainian-render test of the checkout bar total ("1 234,50 грн").

### [x] T-14 Web: catalog
Depends on: T-05, T-06 · Closes: AC-10, AC-12
Files: apps/web/src/pages/ProductsPage.tsx, components/{ProductsTable.tsx,ProductFilters.tsx,ProductCard.tsx,ProductForm.tsx,LowStockList.tsx}, utils/productForm.ts (+ tests)
Context: [spec.md#AC-12] "Крем ваніль", category "Креми", brand "Bioderma" shown as stored in English UI.
Definition of done: AC-12 page test; markup cell "60.0%" / "60,0 %" test.

### [x] T-15 Web: stock operations and movement history (system notes)
Depends on: T-01, T-05, T-06 · Closes: AC-22, AC-23
Files: apps/web/src/components/{StockOperationForm.tsx,MovementsTable.tsx}, utils/movementType.ts, pages/reports/MovementsReport.tsx (+ tests)
Context: [spec.md#AC-22] translations "Stock correction", "Stocktake #5", "Torgsoft stock import", "Damaged", "Expired", "Tester", "Lost / shortage", "Gift to a customer", "Other"; [AC-23] English write-off "Tester" + "for the shop window" stores "Тестер: for the shop window"; reason list translated; ADJUSTMENT label "Stock correction" / "Інвентаризація"; sale prefix "Sale #{id}" / "Чек №{id}".
Definition of done: MovementsTable tests for every AC-22 example in both languages; StockOperationForm test for the stored note of AC-23.

### [x] T-16 Web: sales and returns
Depends on: T-05, T-06 · Closes: AC-8 (return message)
Files: apps/web/src/pages/SalesPage.tsx, components/{SalesTable.tsx,SaleCard.tsx,ReturnForm.tsx}, utils/{returnMessage.ts,returnStatus.ts,saleSource.ts,fiscalStatus.ts} (+ tests)
Context: [spec.md#AC-8] the return message uses the money format ("₴" goes away).
Definition of done: return message test in both languages; sale date column "15/12/2026, 09:05" / "15.12.26, 09:05" (AC-9).

### [x] T-17 Web: receipts
Depends on: T-05, T-06, T-10 · Closes: — (texts)
Files: apps/web/src/pages/ReceiptsPage.tsx, components/{ReceiptsTable.tsx,ReceiptEditor.tsx,ReceiptLinesTable.tsx}, utils/{receiptStatus.ts,receiptDraft.ts} (+ tests)
Definition of done: page/component tests in English; draft validation messages in both languages.

### [x] T-18 Web: invoice recognition UI
Depends on: T-10, T-17 · Closes: AC-20 (display)
Files: apps/web/src/components/{RecognizeInvoiceModal.tsx,PendingInvoiceLines.tsx}, utils/{invoiceForm.ts,invoiceLines.ts} (+ tests)
Context: `invoiceForm.ts` messages mirror RATE_INVALID / DELIVERY_INVALID / FILES_INVALID texts (take them from the `errors` dictionary).
Definition of done: modal and pending-lines tests in English; warnings rendered in both languages.

### [x] T-19 Web: stocktakes (list and start)
Depends on: T-05, T-06 · Closes: — (texts)
Files: apps/web/src/pages/StocktakesPage.tsx, components/{StocktakeStartForm.tsx,StocktakesTable.tsx}, utils/{stocktakeStatus.ts,stocktake.ts} (+ tests)
Definition of done: tests in English; status labels in both languages.

### [x] T-20 Web: stocktakes (count, review, post)
Depends on: T-19 · Closes: — (texts)
Files: apps/web/src/components/{StocktakeCountPanel.tsx,StocktakeCountTable.tsx,StocktakePostDialog.tsx,StocktakeReviewTable.tsx,StocktakeSummary.tsx} (+ tests)
Definition of done: tests in English.

### [x] T-21 Web: reports — page and sales
Depends on: T-05, T-06 · Closes: AC-9 (chart/day labels)
Files: apps/web/src/pages/ReportsPage.tsx, pages/reports/SalesReport.tsx, components/{SalesSummary.tsx,SalesByDayChart.tsx,TopProductsList.tsx,ReportTable.tsx,PeriodPicker.tsx,TablePager.tsx}, utils/{reportGroups.ts,period.ts} (+ tests)
Definition of done: tests in English; day labels "15/12" / "15.12".

### [x] T-22 Web: reports — stock, dead stock, discounts, order list
Depends on: T-21 · Closes: AC-11
Files: apps/web/src/pages/reports/{StockReport.tsx,DeadStockReport.tsx,DiscountsReport.tsx}, components/OrderListTable.tsx, utils/orderList.ts call sites (+ tests)
Context: [spec.md#AC-11] title and copied supplier text in both languages ("Rose cream (A-1) — 3 pcs").
Definition of done: OrderListTable tests for 1/2/5/21 days and the copied text in both languages.

### [x] T-23 Web: suppliers and users
Depends on: T-05, T-07 · Closes: AC-15 (form display)
Files: apps/web/src/pages/{SuppliersPage.tsx,UsersPage.tsx}, components/{SuppliersTable.tsx,SupplierForm.tsx,UsersTable.tsx,UserForm.tsx,UserPasswordForm.tsx}, utils/{supplierForm.ts,userForm.ts} (+ tests)
Context: [spec.md#AC-15] login "a" → "Login: 3–32 characters, Latin letters, digits, . _ -" / "Логін: 3–32 символи, латиниця, цифри, . _ -" (client rule texts share the `errors` dictionary keys).
Definition of done: UsersPage test for AC-15 in both languages (API mocked with the coded body).

### [x] T-24 Guards: no Cyrillic outside allow-lists, formatter language required
Depends on: T-05..T-23 · Closes: AC-21, AC-26, AC-27
Files: apps/web/src/no-cyrillic.test.ts, apps/api/src/no-cyrillic.test.ts, apps/web/src/utils/{money.ts,date.ts,markup.ts,discount.ts,orderList.ts} (remove the `'uk'` default), any file the guards flag (comments to English, e.g. `money.ts:7`, `sales/fiscal.service.ts:10`, `torgsoft-import/torgsoft-checks.ts:4`)
Context: [contracts.md#Guards] exact allow-lists for web and API.
Definition of done: both guard tests green; typecheck green with required `language` (proves every call site passes it).

### [x] T-25 e2e in English plus the language scenario
Depends on: T-24 · Closes: AC-28
Files: e2e/{auth.spec.ts,auth.ts,error-tracking.spec.ts,invoice-recognition.spec.ts,report-questions.spec.ts,sale-returns.spec.ts,pos-name-search.spec.ts}, e2e/language.spec.ts (new)
Context: [ux-flow.md#e2e] new scenario: login page → «УКР» → sign in → "Каса" → reload → "Каса".
Definition of done: `npm run test:e2e` green.

### [x] T-26 Docs: CLAUDE.md, design system, architecture map
Depends on: T-25 · Closes: — (docs)
Files: CLAUDE.md, docs/design-system.md, docs/architecture-map.md
Context: CLAUDE.md "UI language: Ukrainian" → English by default, Ukrainian on demand; texts live in `apps/web/src/i18n/`; API errors via `CodedException`; formatters through `useFormat()`. Design system: `LanguageSwitch`. Architecture map: `i18n/`, `common/` in the API, `app-setup.ts`, header commit.
Definition of done: docs updated; typecheck and tests green.

### [x] T-27 Delete the unused recognition note (review 1.1)
Depends on: T-26 · Closes: AC-21
Files: apps/api/src/receipts/invoice-recognition/{recognition-note.ts,recognition-note.test.ts} (delete), apps/api/src/no-cyrillic.test.ts (drop the temporary allow-list entry)
Context: [contracts.md] "`recognition-note.ts` is deleted"; the web builds the note since T-11.
Definition of done: the API guard is green without the extra entry; nothing imports the file.

### [x] T-28 Dictionary fixes (review 1.2, 1.3, 1.5)
Depends on: T-26 · Closes: —
Files: apps/web/src/i18n/{en.ts,uk.ts}, apps/web/src/pages/reports/DiscountsReport.tsx (+ tests), apps/web/src/components/ProductForm.test.tsx
Context: the "Min. stock" hint names the report “Running out”, as its heading does; the sale number in the discounts report comes from the dictionary (en `#5`, uk `№5`); the unused `confirm.currency` key is removed.
Definition of done: ProductForm and DiscountsReport tests in both languages.

### [x] T-29 Long user name does not push the menu off a phone screen (review 1.4)
Depends on: T-26 · Closes: —
Files: apps/web/src/components/UserMenu.tsx, apps/web/src/App.tsx if needed (+ tests)
Context: at 375 px a 29-character name ends at 435 px; names can have 50 characters. The name is truncated with an ellipsis; the language switch stays visible.
Definition of done: UserMenu test with a 50-character name; checked in the browser at 375 px.

### [x] T-30 Number column header comes from the dictionary (review 2.1)
Depends on: T-29 · Closes: —
Files: apps/web/src/i18n/{en.ts,uk.ts}, apps/web/src/components/{SalesTable,StocktakesTable,ReceiptsTable}.tsx
Context: “№” was hardcoded in two tables; all three tables now use `common.number` (moved from `receipts.number`).
Definition of done: the existing header tests of the tables stay green in both languages.

## Handoff
30 tasks. Order: T-01 → T-02 → T-03 → T-04 → T-05 → T-06 → T-07 → T-08 → T-09 → T-10 → T-11 → T-12 (live check) → T-13 … T-23 → T-24 → T-25 → T-26 → T-27 … T-29 (review 1) → T-30 (review 2).
Next: /crm-ship i18n
