# Contracts: Interface languages

Decision record: [ADR 0008](../../adr/0008-i18n.md). Spec: [spec.md](spec.md).

## Database (Prisma)
No changes, no migration. The language lives in the browser (AC-5..AC-7). System notes keep their stored text (AC-22).

## Error JSON (all routes)

### Coded error (one problem) — AC-13, AC-14, AC-15, AC-17, AC-19
Nest's usual fields plus `code` and, when the text has values, `params`:
```json
{ "statusCode": 404, "error": "Not Found", "code": "SALE_NOT_FOUND", "params": { "id": 999 }, "message": "Sale #999 not found" }
```
- `message` is always English and is built from the same `params`.
- `params` values are strings or numbers; money is a string with 2 decimals (`"120.00"`).
- Statuses do not change: every code keeps the status its message has today.

### Validation error (one or more failed rules) — AC-15, AC-16
Produced by the global `ValidationPipe` through an `exceptionFactory`:
```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": ["Login: 3–32 characters, Latin letters, digits, . _ -", "Password must be at least 8 characters"],
  "errors": [
    { "code": "LOGIN_INVALID", "message": "Login: 3–32 characters, Latin letters, digits, . _ -" },
    { "code": "PASSWORD_TOO_SHORT", "message": "Password must be at least 8 characters" }
  ]
}
```
- `errors` has one item per failed constraint, in the order class-validator reports them; `message` is the same texts as a string array (unchanged shape for old readers).
- A custom rule carries its code through class-validator's `context: { code }`; a built-in rule without a custom message has no `code` in its item.
- When `errors` holds exactly one item and it has a code, the top-level `code` and `params` copy it (so AC-15 "400 with `code: LOGIN_INVALID`" and AC-25 hold for single problems); with several items there is no top-level `code`.
- Identical items (same code and params, or same uncoded message) are reported once, at the first place: several decorators on `files` share FILES_INVALID.
- `auth/user-input.ts` and `sales/return-request.ts` validate by hand. Behaviour change: they now check every field before throwing and report all problems, in request-field order (user: name, login, password, role; return: items, quantity per item, duplicate items, comment), through the same helper and shape.

### Uncoded errors — AC-16
Framework errors keep Nest's shape without `code`: built-in class-validator messages, `ParseIntPipe` (`Validation failed (numeric string is expected)`), unknown route 404 (`Cannot GET …`), the global 100 KB body-parser 413 on all routes except `/api/receipts/recognize`. One deliberate exception in our code: the alert webhook (`error-tracking/alerts.controller.ts:33,37`) answers a bare 404 so a wrong secret looks like an unknown route; it stays uncoded.

### Implementation in the API
- `apps/api/src/common/coded-exception.ts`: `CodedException extends HttpException`, built from `(code, params?)`; status and English text come from a catalog `API_ERRORS: Record<ApiErrorCode, { status, message(params) }>` in `apps/api/src/common/api-errors.ts`.
- `apps/api/src/common/validation-errors.ts`: the `exceptionFactory` for `ValidationPipe` (`main.ts`) and the helper for hand-written validation.
- `ReportExceptionsFilter` is unchanged: `BaseExceptionFilter` sends `getResponse()` as is, so `code`/`params`/`errors` reach the client.
- `apps/api/src/app-setup.ts` exports `configureApp(app)` (global prefix, body parsers incl. the recognize middleware, `ValidationPipe` via `createValidationPipe()`), moved out of `main.ts`'s `bootstrap()`. `main.ts`, the e2e API start and every int test that boots `AppModule` call `configureApp`; unit/int tests that build a pipe by hand (`products.dto.test.ts`, `sales.dto.test.ts`, `type-translation.int.test.ts`, `invoice-recognition.int.test.ts`) use `createValidationPipe()`. An int test checks one coded and one validation response through `configureApp`.
- The recognize body middleware (`recognize-body.ts`) writes JSON itself, outside Nest; it sends the coded body through `codedBody(code)` from `api-errors.ts`: `{ "statusCode": 413, "error": "Payload Too Large", "code": "BODY_TOO_LARGE", "message": "…" }` and `{ "statusCode": 400, "error": "Bad Request", "code": "BODY_UNREADABLE", "message": "…" }`.
- `GeminiError` gets `code: ApiErrorCode` next to `kind`, set where the message is chosen today (`messageForHttpError` → `codeForHttpError`: 401/403/bad key → AI_KEY_REJECTED, 429 → AI_RATE_LIMITED, ≥500 → AI_UNAVAILABLE, other → AI_REQUEST_REJECTED; not configured → AI_NOT_CONFIGURED; unreadable model answer → RECOGNITION_FAILED on the invoice route, AI_ANSWER_FAILED on questions). `model-fallback.ts` puts `{ code, params, message }` into `AskQuestionResponse.error`.

## Error code catalog (`ApiErrorCode` in `packages/shared`)
English text below. The Ukrainian dictionary text is the current message at the source line (unchanged wording) when that message is Ukrainian; when the current message is English or the code is new, the Ukrainian text is given in the table after the catalog. `{x}` = param.

| Code | Status | Params | English message | Source (current text) |
|---|---|---|---|---|
| CREDENTIALS_REQUIRED | 400 | — | Enter login and password | auth/auth.service.ts:20 |
| INVALID_CREDENTIALS | 401 | — | Wrong login or password | auth/auth.service.ts:30 |
| LOGIN_REQUIRED | 401 | — | Please sign in | auth/auth.guard.ts:55, :80 |
| FORBIDDEN | 403 | — | Not enough rights | auth/auth.controller.ts:14, roles.guard.ts:75, csrf.guard.ts:31 |
| LOGIN_TAKEN | as now | — | This login is already taken | auth/users.service.ts:16 |
| NAME_TAKEN | as now | — | This name is already taken | users.service.ts:17 |
| USER_NOT_FOUND | 404 | — | User not found | users.service.ts:18 |
| SELF_ACTION_FORBIDDEN | as now | — | You cannot deactivate, delete or demote yourself | users.service.ts:19 |
| OWN_PASSWORD_VIA_PROFILE | as now | — | Change your own password via "Change password" | users.service.ts:20 |
| USER_HAS_HISTORY | as now | — | The user has sales or returns; deactivate them instead of deleting | users.service.ts:21 |
| WRONG_CURRENT_PASSWORD | as now | — | Current password is wrong | users.service.ts:22 |
| NAME_REQUIRED | 400 | — | Enter a name | auth/user-input.ts:18 |
| NAME_TOO_LONG | 400 | — | Name: up to 50 characters | user-input.ts:19 |
| LOGIN_INVALID | 400 | — | Login: 3–32 characters, Latin letters, digits, . _ - | user-input.ts:20 |
| PASSWORD_TOO_SHORT | 400 | — | Password must be at least 8 characters | user-input.ts:21 |
| ROLE_UNKNOWN | 400 | — | Unknown role | user-input.ts:22 |
| SALE_NOT_FOUND | 404 | id | Sale #{id} not found | sales.service.ts:62, sale-returns.service.ts:126 |
| PRODUCT_ARCHIVED | 400 | name | Product "{name}" is archived | sales.service.ts:116, sale-totals.ts:65 |
| PRODUCT_NOT_FOUND | 404 | id | Product {id} not found | sale-totals.ts:62, products.service.ts:81,109,139, receipts.service.ts:143,181,226, stocktakes.service.ts:132,199 |
| DISCOUNT_EXCEEDS_LINE | 400 | name | Discount exceeds the sum for "{name}" | sale-totals.ts:71 |
| DISCOUNT_EXCEEDS_SUBTOTAL | 400 | — | Discount exceeds subtotal | sale-totals.ts:91 |
| DISCOUNT_AMOUNT_AND_PERCENT | 400 | — | Send either a discount amount or a discount percent, not both | sale-totals.ts:106 |
| DATE_INVALID | 400 | — | Date must be in YYYY-MM-DD format | sales/store-date.ts:14 |
| RETURN_ONLY_TILL_SALES | 400 | — | Only till sales can be returned | sale-returns.service.ts:129 |
| RETURN_ITEM_NOT_FROM_SALE | 400 | — | This line is not from this sale | sale-returns.service.ts:143,152, return-request.ts:7 |
| RETURN_ALREADY_FULL | 409 | name | "{name}" has already been fully returned | sale-returns.service.ts:157 |
| RETURN_QUANTITY_TOO_HIGH | 409 | available, name | You can return at most {available} pcs of "{name}" | sale-returns.service.ts:160 |
| RETURN_NO_ITEMS | 400 | — | Choose at least one line | return-request.ts:3 |
| RETURN_BAD_QUANTITY | 400 | — | Quantity must be a whole number from 1 | return-request.ts:4 |
| RETURN_DUPLICATE_ITEM | 400 | — | This line is repeated | return-request.ts:5 |
| RETURN_COMMENT_TOO_LONG | 400 | — | Comment: up to 500 characters | return-request.ts:6 |
| NOT_ENOUGH_STOCK | 400 | stock | Not enough stock: {stock} left | products.service.ts:89 |
| STOCK_CHANGED_RETRY | 400 | — | Stock changed while counting, retry | products.service.ts:121 |
| BARCODE_NOT_FOUND | 404 | barcode | No product with barcode {barcode} | products.service.ts:147, stocktakes.service.ts:123 |
| SUPPLIER_NOT_FOUND | 404 | id | Supplier {id} not found | suppliers.service.ts:25, receipts.service.ts:214 |
| SUPPLIER_REQUIRED | 400 | — | Choose a supplier | receipts.service.ts:67 |
| RECEIPT_NOT_FOUND | 404 | id | Receipt {id} not found | receipts.service.ts:58,163,260 |
| RECEIPT_EMPTY | 400 | — | Receipt has no items | receipts.service.ts:166 |
| RECEIPT_ALREADY_POSTED | 400 | — | Receipt is already posted | receipts.service.ts:175 |
| RECEIPT_POSTED_READONLY | 400 | — | Posted receipt cannot be changed | receipts.service.ts:262 |
| MATCH_NOT_IN_RECEIPT | 400 | — | A remembered match is not part of this receipt | receipts.service.ts:236 |
| RATE_INVALID | 400 | — | Rate must be a number from 0.0001 to 1000, at most 4 decimals | invoice-recognition.dto.ts:14 |
| DELIVERY_INVALID | 400 | — | Delivery must be a number from 0, at most 2 decimals | invoice-recognition.dto.ts:15 |
| FILES_INVALID | 400 | — | Up to 10 images or one PDF, 10 MB in total | invoice-recognition.dto.ts:16 |
| BODY_TOO_LARGE | 413 | — | Up to 10 images or one PDF, 10 MB in total | recognize-body.ts:11 |
| BODY_UNREADABLE | 400 | — | Could not read the request | recognize-body.ts:12 |
| NO_LINES_FOUND | 422 | — | No products found in the images | invoice-recognition.service.ts:20 |
| RECOGNITION_FAILED | 502 | — | Could not recognise the invoice, please try again | invoice-recognition.service.ts:19, recognition-response.ts:32 |
| AI_OVERLOADED | 503 | — | Gemini is overloaded, try again in a minute | invoice-recognition.service.ts:18 |
| AI_NOT_CONFIGURED | 503 (invoice) / in-band (questions) | — | AI is not set up: add a Gemini key to the server settings | gemini-errors.ts:2 |
| AI_KEY_REJECTED | 502 (invoice) / in-band (questions) | — | Gemini did not accept the key. Check it in the server settings | gemini-errors.ts:3 |
| AI_RATE_LIMITED | in-band | — | The free Gemini limit is used up. Try later | gemini-errors.ts:4 |
| AI_UNAVAILABLE | in-band | — | AI is not answering now. Try again | gemini-errors.ts:5 |
| AI_REQUEST_REJECTED | in-band | — | Gemini rejected the request. Check the model settings on the server | gemini-errors.ts:6 |
| AI_ANSWER_FAILED | in-band | — | AI could not answer. Try asking differently | report-questions.service.ts:15 |
| AI_EXPLAIN_FAILED | in-band | — | AI could not explain the list | report-questions.service.ts:16 |
| QUESTION_LENGTH | 400 | — | A question must be 1 to 500 characters | report-questions.dto.ts:13 |
| LANGUAGE_INVALID | 400 | — | Language must be "en" or "uk" | new (AC-25) |
| STOCKTAKE_NOT_FOUND | 404 | id | Stocktake #{id} not found | stocktakes.service.ts:70,162,280 |
| STOCKTAKE_ALREADY_ACTIVE | 400 | id | Stocktake #{id} is already in progress. Finish or delete it first | stocktakes.service.ts:91 |
| STOCKTAKE_NO_PRODUCTS | 400 | — | No active products for this stocktake | stocktakes.service.ts:100 |
| STOCKTAKE_EMPTY | 400 | — | The stocktake has no products | stocktakes.service.ts:165 |
| STOCKTAKE_ALREADY_POSTED | 400 | — | The stocktake is already posted | stocktakes.service.ts:175 |
| STOCKTAKE_POSTED_READONLY | 400 | — | The stocktake is posted and cannot be changed | stocktakes.service.ts:283 |
| ENVELOPE_INVALID | 400 | — | Invalid format | error-tracking/envelope.controller.ts:42 |
| TOO_MANY_REQUESTS | 429 | — | Too many requests | envelope.controller.ts:45 |

Ukrainian texts for codes without a Ukrainian source:

| Code | Ukrainian text |
|---|---|
| PRODUCT_NOT_FOUND | Товар {id} не знайдено |
| BARCODE_NOT_FOUND | Товар зі штрихкодом {barcode} не знайдено |
| DISCOUNT_EXCEEDS_LINE | Знижка більша за суму товару «{name}» |
| DISCOUNT_EXCEEDS_SUBTOTAL | Знижка більша за суму чека |
| DISCOUNT_AMOUNT_AND_PERCENT | Вкажіть знижку або сумою, або відсотком, не обидва |
| NOT_ENOUGH_STOCK | Недостатньо товару: залишок {stock} |
| STOCK_CHANGED_RETRY | Залишок змінився під час підрахунку, повторіть |
| SUPPLIER_NOT_FOUND | Постачальника {id} не знайдено |
| RECEIPT_NOT_FOUND | Прихід {id} не знайдено |
| RECEIPT_EMPTY | У приході немає товарів |
| RECEIPT_ALREADY_POSTED | Прихід уже проведено |
| RECEIPT_POSTED_READONLY | Проведений прихід не можна змінити |
| LANGUAGE_INVALID | Мова має бути "en" або "uk" |

- "as now" = the status the current throw uses (read it in the source line).
- "in-band" = returned inside a 200 answer (`AskQuestionResponse.error`), and also used by `GeminiError` mapping where the invoice route turns them into 502/503 as today.
- "Source" lines are where the Ukrainian dictionary text is copied from; the implementer reads the full sentence there (several are cut in this table).

## Changed endpoints

### `POST /api/receipts/recognize` (AC-20, AC-24)
Request unchanged. Response `200` (`RecognizeInvoiceResponse`):
```json
{
  "invoiceNumber": "A-1",
  "rate": "41.25",
  "delivery": "12.00",
  "brand": "Bath & Body Works",
  "linesSubtotal": "120.00",
  "expectedTotal": "125.00",
  "warnings": [
    { "code": "SUBTOTAL_MISMATCH", "params": { "linesSum": "120.00", "subtotal": "125.00" } },
    { "code": "EXTRAS_NOT_INCLUDED", "params": { "tax": "5.00", "orderDiscount": null } },
    { "code": "DELIVERY_NOT_DISTRIBUTED", "params": { "delivery": "12.00" } }
  ],
  "lines": []
}
```
- `note` is removed. `rate` is the parsed rate with at least 2 and at most 4 decimals, `.` as separator (41.25 → "41.25", 41.2 → "41.20", 41.1234 → "41.1234"); `delivery` has 2 decimals. The web builds the draft note (AC-24):
  - en: `Recognised: rate 41.25, delivery $12.00`
  - uk: `Розпізнано: курс 41,25, доставка $12.00` (rate with `,`, as `recognition-note.ts` does today; `recognition-note.ts` is deleted).
- Warnings (`InvoiceWarning`): `EXTRAS_NOT_INCLUDED` has `tax` and `orderDiscount`, each a string or `null`; at least one is not null. Texts:
  - SUBTOTAL_MISMATCH — en "Line total ${linesSum} does not match the invoice subtotal ${subtotal}. A screenshot may be missing"; uk = invoice-costs.ts:34.
  - EXTRAS_NOT_INCLUDED — three dictionary entries, picked by which params are not null:
    - tax only: en "The invoice has tax ${tax}. It is not included in the purchase price"; uk "У накладній є податок ${tax}. У ціну закупівлі вони не враховані"
    - discount only: en "The invoice has an order discount ${orderDiscount}. It is not included in the purchase price"; uk "У накладній є знижка на замовлення ${orderDiscount}. У ціну закупівлі вони не враховані"
    - both: en "The invoice has tax ${tax} and an order discount ${orderDiscount}. They are not included in the purchase price"; uk "У накладній є податок ${tax} і знижка на замовлення ${orderDiscount}. У ціну закупівлі вони не враховані" (the current texts, word for word).
  - DELIVERY_NOT_DISTRIBUTED — en "Delivery ${delivery} is not distributed: no lines with a sum"; uk = invoice-costs.ts:51.
- Errors: as in the catalog (RATE_INVALID, DELIVERY_INVALID, FILES_INVALID in `errors[]`; SUPPLIER_REQUIRED; BODY_TOO_LARGE; BODY_UNREADABLE; NO_LINES_FOUND; RECOGNITION_FAILED; AI_OVERLOADED; AI_NOT_CONFIGURED; AI_KEY_REJECTED).

### `POST /api/report-questions` (AC-25)
Request (`AskQuestionRequest`) gets `language`:
```json
{ "question": "How much did we sell yesterday?", "history": [], "language": "en" }
```
- `language`: `"en"` | `"uk"`, optional; the web always sends the current UI language. Missing → English. Any other value → `400` validation error with item `LANGUAGE_INVALID`.
- Response `200` (`AskQuestionResponse`): `error` changes from `string | null` to `ApiErrorInfo | null`:
```json
{ "answer": null, "orderList": null, "error": { "code": "AI_RATE_LIMITED", "message": "The free Gemini limit is used up. Try later" } }
```
- Prompt changes (`report-questions/system-instruction.ts`, `buildSystemInstruction(now, language)`): the first line ends with "Відповідай українською мовою." for `uk` and "Відповідай англійською мовою (answer in English)." for `en`; the tab-name line names «Продажі» / «Склад» for `uk` and "Sales" / "Stock" (the English tab labels) for `en`. All other lines and the explain-mode prompt (`report-questions.service.ts:85-86`) stay as they are; they are model context, not UI text.
- History markers are built by the web from the dictionary (`[Shown order list: stock for 14 days, brand X]` / current Ukrainian text), so they follow the UI language.

### Every other route
Same paths, bodies and statuses; only error bodies change as described above.

## Shared types (`packages/shared`)
- `src/api-errors.ts`:
  - `ApiErrorCode` — union of every code in the catalog.
  - `ApiErrorParams = Record<string, string | number>`.
  - `ApiErrorInfo { code: ApiErrorCode; params?: ApiErrorParams; message: string }`.
  - `ApiErrorBody { statusCode: number; error?: string; message: string | string[]; code?: ApiErrorCode; params?: ApiErrorParams; errors?: { code?: ApiErrorCode; params?: ApiErrorParams; message: string }[] }`.
- `src/index.ts`: `InvoiceWarning` (union of the three warnings), `RecognizeInvoiceResponse` (`note` removed, `rate`, `delivery` added, `warnings: InvoiceWarning[]`), `AskQuestionRequest.language?: Language`, `AskQuestionResponse.error: ApiErrorInfo | null`, `Language = 'en' | 'uk'`.
- `src/system-notes.ts` (AC-22, AC-23) — the only place system note texts live:
  - `STOCK_CORRECTION_NOTE = 'Інвентаризація'`, `TORGSOFT_IMPORT_NOTE = 'Імпорт залишків з Торгсофт'`, `stocktakeNote(id)` → `Ревізія №{id}`.
  - `WRITE_OFF_REASONS` — `{ damaged: 'Брак / пошкодження', expired: 'Закінчився термін придатності', tester: 'Тестер', lost: 'Втрата / нестача', gift: 'Подарунок клієнту', other: 'Інше' }`; `WriteOffReason` = its keys; `writeOffNote(reason, typed)` → `"<text>"` or `"<text>: <typed>"`.
  - `parseSystemNote(note, type): SystemNote | null` where `SystemNote` = `{ kind: 'stockCorrection' } | { kind: 'stocktake'; id: number } | { kind: 'torgsoftImport' } | { kind: 'writeOff'; reason: WriteOffReason; rest: string | null }`.
    - Exact equality with a fixed text or `Ревізія №<digits>` → that kind, for any movement type.
    - Only for `WRITE_OFF`: a note equal to a reason → `rest: null`; a note starting with `<reason>: ` → `rest` = the remainder (kept as typed).
    - Anything else → `null` (shown as stored).
  - The API writes notes through these constants (`products.service.ts:129`, `stocktakes.service.ts:221`, `torgsoft-import/import-products.ts:4`); the stored text is byte-for-byte what it is today.

## Web
- `src/i18n/`:
  - `en.ts` — the English dictionary, `as const`-free plain object; its shape defines the key type.
  - `uk.ts` — `satisfies Dictionary` (same keys, strings), so a missing or extra key fails typecheck (AC-26).
  - `i18next.d.ts` — `CustomTypeOptions { resources: { translation: typeof en } }`, so `t('missing.key')` fails typecheck.
  - `index.ts` — creates the i18next instance (`fallbackLng: 'en'`, `interpolation.escapeValue: false`), reads the stored language, sets `<html lang>` and `document.title` on init and on every change.
  - `language.ts` — `LANGUAGES = [{ value: 'en', label: 'EN' }, { value: 'uk', label: 'УКР' }]`, `readStoredLanguage()` / `storeLanguage()` with key `crm.language`; both catch storage errors (AC-6, AC-7).
  - `errors` section of the dictionary: `Record<ApiErrorCode, string>` plus `NO_CONNECTION`; `warnings` section: SUBTOTAL_MISMATCH, DELIVERY_NOT_DISTRIBUTED, and EXTRAS_TAX / EXTRAS_DISCOUNT / EXTRAS_BOTH for EXTRAS_NOT_INCLUDED.
- Formatting (AC-8..AC-11): `utils/money.ts`, `date.ts`, `markup.ts`, `discount.ts`, `orderList.ts` take a `Language` argument (`en` → `en-GB` number/date formats, `UAH`; `uk` → `uk-UA`, `грн`). `hooks/useFormat.ts` returns formatters bound to the current language (`money`, `amount`, `dateTime`, `day`, `markup`, `share`, `days`).
- `api/request.ts` (AC-15..AC-18): `ApiError` gets `code?`, `params?`, `items?` (from `errors`). A network failure, or a 502/503/504 whose body is not JSON, throws `ApiError` with `code: 'NO_CONNECTION'` and status 0/502/503/504.
- `utils/errorMessage.ts`: `items` → each item translated by code when the code is known, else its `message`, joined by `"; "`; `code` known → `t('errors.<code>', params)`; else `message` (array joined by `"; "`).
- `utils/notify.ts`, `utils/confirm.tsx`, `ModalsProvider` labels, `ErrorFallback` read texts through the i18n instance.
- System notes (AC-22, AC-23): `MovementsTable` shows `parseSystemNote(...)` results through the dictionary (`notes.stockCorrection`, `notes.stocktake` with `{id}`, `notes.torgsoftImport`, `notes.writeOff.<reason>`), the sale prefix `Sale #{id}` / `Чек №{id}` too; `StockOperationForm` lists reasons from `WRITE_OFF_REASONS` keys with translated labels and sends `writeOffNote(reason, typed)`; `movementType.ts` labels move to the dictionary (ADJUSTMENT = "Stock correction" / "Інвентаризація").
- Tests: `src/test/render.tsx` initialises i18n and takes `{ language?: Language }` (default `en`); `vite.config.ts` test env sets `TZ=Europe/Kyiv` (AC-9).

## Guards
- `apps/web/src/no-cyrillic.test.ts` (AC-27): scans `apps/web/src/**/*.{ts,tsx}`; allowed: `src/i18n/**`, `**/*.test.{ts,tsx}`, `src/test/**`, `src/utils/scrub.ts`.
- `apps/api/src/no-cyrillic.test.ts` (AC-21): scans `apps/api/src/**/*.ts` except `generated/` and tests; allowed: `receipts/invoice-recognition/system-instruction.ts`, `receipts/invoice-recognition/recognition-request.ts`, `report-questions/system-instruction.ts`, `report-questions/report-questions.service.ts` (explain prompt only — the test allows only those two lines by content), `error-tracking/telegram-alerts.ts`, `error-tracking/scrub.ts`, `torgsoft-import/torgsoft-sales.ts` (parsing patterns; other Torgsoft files get English comments and take the import note from `packages/shared`), `auth/users.bootstrap.ts`.
- `apps/web/src/i18n/dictionaries.test.ts` (AC-26): the flattened key sets of `en` and `uk` are equal and every value is a non-empty string.

## Production path
Unchanged: browser → Tailscale Funnel → nginx (basic auth) → web container → `/api` → API. No new routes, env vars or services. MCP reads `message` and `note` as before (English messages now, same notes). CI runs the two Cyrillic guards as part of `npm test`.

## External services
- Gemini (report questions): the design assumes Gemini answers in English when the system instruction says so, while tool results and the explain prompt stay partly Ukrainian. Checked: not on a running instance → early live-check task right after the prompt change (ask one question in English and one in Ukrainian on the dev stand with the owner's key; record the answers' language).
- Gemini (invoice recognition): prompt unchanged; no new assumption.

## Handoff
2 changed endpoints (`POST /api/receipts/recognize`, `POST /api/report-questions`) plus a new error-body contract for all routes; migration: no; ADR: 0008. Every AC is served: AC-1..7 (i18n/, language.ts, switch), AC-8..12 (formatters), AC-13..19 (error contract + catalog), AC-20 (warnings), AC-21/27 (guards), AC-22..24 (system-notes, recognize response), AC-25 (report-questions), AC-26 (dictionaries), AC-28 (e2e, see ux-flow).
