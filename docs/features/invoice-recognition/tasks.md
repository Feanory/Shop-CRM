# Tasks: Supplier invoice recognition

Order: T-01 → T-02 → T-03 → **T-04 (live check)** → T-05, T-06, T-09, T-10 → T-07 → T-08 → T-11 → T-12 → T-13, T-14 → T-15 → T-16 → T-17.
- **T-04 is a manual live check of Gemini** right after the request and the response parsing exist (the rule from the error-tracking retro). Its result may change the contracts (HEIC, the limit, the schema) before the rest is built on them.
- T-05, T-06, T-09 and T-10 do not depend on each other (different files) and can go in parallel.
- T-13 and T-14 (components) do not depend on each other.
- **T-17 is a manual check on the dev stand with the real Gemini.**

After every task `npm run typecheck` and `npm test` are green; for T-01, T-06, T-08, T-09, T-10 also `npm run test:int -w api`. No automated test calls Gemini: `fetch` or `GeminiClient` is replaced.

---

### [x] T-01 Schema, migration and shared types
Depends on: — · Closes: — (the base for AC-20, AC-24, AC-26, AC-28)
Files: `apps/api/prisma/schema.prisma`, a new migration `apps/api/prisma/migrations/<timestamp>_invoice_recognition/migration.sql`, `packages/shared/src/index.ts`

Context (copied, with its source):
- [contracts.md#DB schema] `SupplierItemMatch { id, supplierId → Supplier (onDelete Cascade), itemNo VarChar(40), productId → Product (onDelete Cascade), updatedAt; @@unique([supplierId, itemNo]) }`; `ProductTypeTranslation { id, source VarChar(200) @unique, target VarChar(200), updatedAt }`. `Supplier` and `Product` — the back relations `itemMatches`. Existing rows do not change.
- [contracts.md#Shared types] `RecognizeInvoiceFile { mimeType, data }`, `RecognizeInvoiceRequest { supplierId, rate, delivery?, files }`, `RecognizedLineStatus = 'memory' | 'check' | 'notFound'`, `RecognizedLine { itemNo, scent, type, typeUk, quantity, unitCost, status, product, candidates }`, `RecognizeInvoiceResponse { invoiceNumber, note, brand, linesSubtotal, expectedTotal, warnings, lines }`, `ItemMatch { itemNo, productId }`; `SaveReceiptRequest.itemMatches?: ItemMatch[]`; `NewProduct.invoiceLine?: { type, scent }` (the web type `NewProduct` in `apps/web/src/types/product.ts`, if it is not shared). Money is strings.

Checklist: the migration is created with `prisma migrate dev --create-only`, the SQL is checked · types only for the API contract, no logic.
Definition of done: `npm run db:migrate` applies the migration on a clean database; `npm run test:int -w api` is green (Testcontainers applies the migrations); typecheck is green.

---

### [x] T-02 Gemini client: error kind and response format
Depends on: — · Closes: AC-30, AC-31 (at the client level)
Files: `apps/api/src/report-questions/gemini-errors.ts`, `gemini-client.ts`, `report-questions.module.ts` with tests

Context:
- [contracts.md#Calling Gemini] `GeminiError` gets `kind`: `notConfigured`, `keyRejected` (a key with spaces; `401`/`403`/`400` with `API_KEY_INVALID`), `overloaded` (`429`, `5xx`, a network failure, a timeout), `badResponse` (the response body is not JSON), `rejected` (other `4xx`). `message` and `fallbackMayHelp` are unchanged, so report questions work as before.
- `createInteraction` gets an optional `responseFormat`; if it is set — `response_format` in the body. The module exports `GEMINI_CLIENT`.

Checklist: the existing `report-questions` tests do not change and are green · the key and bodies are not logged.
Definition of done: unit tests: every `kind` for every case; `response_format` is in the body when set and absent when not.

---

### [x] T-03 Gemini request and response parsing for invoices
Depends on: T-01, T-02 · Closes: AC-33 (the white list), AC-13 (normalization)
Files: new `apps/api/src/receipts/invoice-recognition/system-instruction.ts`, `recognition-request.ts`, `recognition-response.ts` with tests

Context:
- [contracts.md#Calling Gemini] Input: one `user_input` with pairs `{ type: 'text', text: 'Зображення N' }` + `{ type: 'image', data, mime_type }`; a PDF is one part `{ type: 'document', data, mime_type: 'application/pdf' }`. `response_format: { type: 'text', mime_type: 'application/json', schema }`. Schema: `header { orderNumber, brand, subtotal, tax, orderDiscount }`, `lines [{ image, itemNo, scent, type, typeUk, quantity, sum }]`, all fields may be `null`.
- The instruction: only product lines; sums are strings with a dot; `sum` is the line sum as printed; `typeUk` is a short type name in Ukrainian ("Антисептик"); nothing about the recipient, the address, the payment.
- Parsing: the text of the last `model_output` step → `JSON.parse`; not JSON or a wrong shape — a `GeminiError` `kind: 'rejected'` with the message "Could not recognise the invoice, please try again". Only the white list of fields is taken. Normalization: `quantity` — an integer ≥ 1, otherwise `null`; money (`sum`, `subtotal`, `tax`, `orderDiscount`) — remove `$`, `USD`, spaces, thousands commas, then `^\d+(\.\d{1,2})?$`, otherwise `null`; trim strings, empty → `null`; `itemNo` > 40 characters → `null`; `scent`, `type`, `typeUk` — up to 200, `orderNumber`, `brand` — up to 100 characters (longer ones are cut). More than 200 lines — the same error.
- [spec.md#AC-33] The recipient's name and address are not returned, not stored, not logged.

Checklist: pure functions · money as strings until T-05 (`Decimal` there) · no fields outside the schema.
Definition of done: unit tests: the request shape for images and a PDF; parsing a valid response; extra fields (for example `shipTo`) are dropped; every normalization rule; not JSON and a wrong shape → an error.

---

### [x] T-04 Live check with real Gemini on the sample screenshots (manual)
Depends on: T-03 · Closes: — (checks the assumptions G1–G7 from `contracts.md`)
Files: if needed `contracts.md`, `spec.md`, the T-02/T-03 code and its tests; the check script is in the scratchpad, it does not get into the repository.

Context: [contracts.md#Assumptions about Gemini] G1 the format of images and PDF; G2 HEIC; G3 a request up to ~14 MB; G4 `response_format` gives JSON in `model_output`; G5 `store: false` (we only record that the Files API is not used); G6 4 screenshots from `invoice/` → 16 lines, the sum $88.35, the right Item No and quantities, ≤ 90 s; G7 a sensible `typeUk`. The script builds the request with the T-03 functions and sends it through `GeminiClient` with the key from `.env` (the key and the response are not printed, only the parsed lines without the recipient's data).
Definition of done: the result is written here under the task (what works, on which model, the time); differences are fixed in the code, tests and contracts; if HEIC or 10 MB do not work — the spec and the contracts are changed, the owner agreed.

**Result (2026-12-12).** A script in the scratchpad built the request with the T-03 functions and sent it through `GeminiClient`; the key and raw responses were not printed.

| Input | Model | Time | Lines | Sum |
|---|---|---|---|---|
| 4 PNG (1.9 MB) | `gemini-3.8-flash` | 35.2 s | 16 | $88.35 |
| PDF, 4 pages (0.5 MB) | `gemini-3.8-flash` | 34.9 s | 16 | $88.35 |
| 4 HEIC (0.3 MB) | `gemini-3.8-flash` → `503` in 2.9 s → `gemini-3.5-flash-lite` | 3.4 s | 16 | $88.35 |
| 4 HEIC | `gemini-3.8-flash` | 43.6 s | 16 | $88.35 |
| 10 JPEG (11.4 MB) | `gemini-3.8-flash` | 48.4 s | 16 | $88.35 |
| 4 PNG | only `gemini-3.5-flash-lite` | 4.2 s | 16 | $88.35 |

- The Item No, scent, type, quantity and sum match the screenshots on both models; the header subtotal is `88.35`, the tax `0.00`, there is no order number on the screenshots (`null`), the brand is "Bath & Body Works".
- `typeUk`: "Антисептик" is stable; for "Car Fragrance Holder" the models give different results ("Тримач для автопарфуму", "Тримач ароматизатора", "Тримач") — the translation memory covers this.
- No changes are needed in the code, tests, spec and contracts; the G1–G7 statuses and the observations are written in `contracts.md`.

---

### [x] T-05 Dedupe, costs and note (Decimal)
Depends on: T-03 · Closes: AC-8, AC-9, AC-10, AC-11, AC-13, AC-14, AC-15, AC-16, AC-17 (server)
Files: new `apps/api/src/receipts/invoice-recognition/dedupe-lines.ts`, `invoice-costs.ts`, `recognition-note.ts` with tests

Context:
- [contracts.md#Calculation, step 2] The key is `itemNo|quantity|sum`, without `itemNo` — `scent|type|quantity|sum` (ignoring case and extra spaces). As many of each key stay as there are on the image where it appears most often; the first ones in order stay. [spec.md#AC-8] X once on 1 and once on 2 → 1; twice on 1 and twice on 2 → 2; twice on 1 and once on 2 → 2.
- [contracts.md#steps 3–6] `S` = the sum of `sum` over lines where `sum` is not `null`. `S` > 0: the share = `delivery × sum / S` without rounding. `S` = 0 and `delivery` > 0: the shares are 0, the warning "Delivery $20.00 is not distributed: no lines with a sum". Price = `(sum + share) × rate / quantity`, only the result gets `toDecimalPlaces(2, ROUND_HALF_UP)`; `null` if there is no `quantity` or `sum`. `expectedTotal` = `((S + spread delivery) × rate)` to a kopeck, half up. Warnings: AC-9 "Line total $84.17 does not match the invoice subtotal $88.35. A screenshot may be missing" (if `subtotal` was read and ≠ `S`); AC-11 "The invoice has tax $3.20 and an order discount $10.00. They are not included in the purchase price" (only the non-zero parts); the order is AC-9, AC-11, AC-14.
- [spec.md#AC-14…AC-17] Example: 16 lines, `S` 88.35, delivery 20.00, rate 41.50 → Leather Stitched (Qty 3, $15.73) 266.86; Mahogany Teakwood (Qty 5, $4.01) 40.82; without delivery 217.60 and 33.28; `expectedTotal` 4496.53. A $0.00 line → 0.00.
- [contracts.md#note] "Recognised: rate 41,50, delivery $20.00" (Ukrainian in the code): the rate with a comma and the typed decimals, not fewer than two (`41,5` → `41,50`, `41,5375` → `41,5375`), the delivery with a dot and two decimals (`$0.00`).

Checklist: only `Prisma.Decimal`, no `number` for money · pure functions.
Definition of done: unit tests with all 16 sample lines (prices, the receipt total 4496.65, `expectedTotal`), without delivery, a $0 line, `S` = 0 with delivery, missing `quantity`/`sum`, all three AC-8 examples, the warning texts, the `note` format.

---

### [x] T-06 Matching: item memory, type translation, name search
Depends on: T-01, T-03 · Closes: AC-20, AC-21, AC-22, AC-23, AC-24
Files: new `apps/api/src/receipts/invoice-recognition/line-matching.ts` (the pure status logic) and `line-matching.repository.ts` (queries) with tests; `line-matching.int.test.ts`

Context:
- [contracts.md#Matching] 1) there is an `itemNo` and a `SupplierItemMatch` (`supplierId`, `itemNo`) with an **active** product → `memory` (an archived one — as without memory). 2) no `scent` or `typeUk` → `notFound`. 3) `$queryRaw`: active products where `regexp_replace(lower(name), '\s+', ' ', 'g')` contains `scent` and `typeUk` (in lower case, collapsed spaces, `escapeLike`), `ORDER BY name LIMIT 6`. One → `check` with `product`, `candidates: []`; 2–6 → `check`, `product: null`, the first 5 in `candidates`; 0 → `notFound`. The memory is one query for all `itemNo`.
- [contracts.md#AC-24] `typeUk` comes from `ProductTypeTranslation` (`source` = `type` trimmed, collapsed spaces, lower case) if it is there, otherwise from Gemini.
- [spec.md#AC-21] "Mahogany Teakwood / PocketBac Hand Sanitizer", the translation "Антисептик" → the product "Антисептик Mahogany Teakwood".

Checklist: `escapeLike` from `prisma/like-pattern.ts` · read only.
Definition of done: unit tests for the statuses; integration on Postgres: the memory with an active and an archived product, a translation from memory wins over Gemini, double spaces and case in the product name, 7 products with the same scent and different types — the right one is found.

---

### [x] T-07 Recognition service
Depends on: T-02, T-03, T-05, T-06 · Closes: AC-7, AC-12, AC-30, AC-31, AC-34, AC-35 (the service)
Files: new `apps/api/src/receipts/invoice-recognition/invoice-recognition.service.ts` with a test; `apps/api/src/receipts/receipts.module.ts` (importing `ReportQuestionsModule` or the provider `GEMINI_CLIENT`)

Context:
- [contracts.md#Calling Gemini] One `AbortSignal.timeout(90_000)` for both models. Its own loop over `client.models`: a `GeminiError` with `fallbackMayHelp` and there is a next model → the next one; otherwise it throws on.
- [contracts.md#the error table] `notConfigured` → `503` `GEMINI_MESSAGES.notConfigured`; `keyRejected` → `502` `GEMINI_MESSAGES.keyRejected`; `overloaded` → `503` "Gemini is overloaded, try again in a minute"; `badResponse`/`rejected` → `502` "Could not recognise the invoice, please try again"; 0 lines → `422` "No products found in the images".
- It builds the response: parsing (T-03) → duplicates, prices, warnings, `note` (T-05) → matching (T-06) → `RecognizeInvoiceResponse`. Files only in memory; it writes nothing to the DB.

Checklist: `Decimal` → strings with two decimals in the response · only the status and the code in the log (through the client) · no DB writes.
Definition of done: unit tests with a replaced `GeminiClient`: success (the response shape), the fallback model on `429`, no fallback on `400`, a timeout → `503`, every `kind` → the code and the text, 0 lines → `422`, no Prisma write call.

---

### [x] T-08 Route, DTO and body limit
Depends on: T-07 · Closes: AC-2, AC-4, AC-5 (server), AC-33
Files: new `apps/api/src/receipts/invoice-recognition/invoice-recognition.dto.ts`, `recognize-body.ts` with tests; `apps/api/src/receipts/receipts.controller.ts`, `apps/api/src/main.ts`, `apps/api/src/auth/access-matrix.test.ts`; `apps/api/src/receipts/invoice-recognition/invoice-recognition.int.test.ts`

Context:
- [contracts.md#POST /api/receipts/recognize] The method `recognize` in `ReceiptsController` (the class has `@Roles('OWNER')`) + `@NoMcp()`, `@HttpCode(200)`. In `main.ts` on `/api/receipts/recognize`: `json({ limit: '14mb' })` and an error handler: `entity.too.large` → `413` "Up to 10 images or one PDF, 10 MB in total"; invalid JSON → `400` "Could not read the request".
- Validation (`400`): `supplierId` exists and is active — "Choose a supplier"; `rate` `^\d{1,4}([.,]\d{1,4})?$`, > 0, ≤ 1000 — "Rate must be a number from 0.0001 to 1000, at most 4 decimals"; `delivery` (`"0"` by default) `^\d{1,6}([.,]\d{1,2})?$` — "Delivery must be a number from 0, at most 2 decimals"; `files` 1–10, `mimeType` ∈ `image/jpeg|png|webp|heic`, `application/pdf`, one PDF and without images, `data` base64, decoded ≤ 10 485 760 bytes — "Up to 10 images or one PDF, 10 MB in total".

Checklist: the layers controller (HTTP) / service · the CSRF header as for other POST · the global limit of 100 KB does not change.
Definition of done: unit tests for the DTO and the error handler; integration (Postgres, a replaced `GEMINI_CLIENT`): the owner 200, a seller 403, the MCP token 403, an archived supplier 400, a 15 MB body → 413 with the text, another route with a 200 KB body still 413 (the limit did not grow); the response for the 16 sample lines with a replaced Gemini contains the prices 266.86 and 40.82 (AC-14 through the whole path); the access matrix is updated.

---

### [x] T-09 Save item matches with the receipt
Depends on: T-01 · Closes: AC-28, AC-29
Files: `apps/api/src/receipts/receipts.dto.ts`, `receipts.service.ts` with tests; `apps/api/src/receipts/receipts.int.test.ts` (or a new `item-matches.int.test.ts`)

Context:
- [contracts.md#Saving the match memory] `SaveReceiptDto.itemMatches?: [{ itemNo (1–40), productId (int) }]`, up to 1000; every `productId` must be among `items`, otherwise `400` "A remembered match is not part of this receipt". `create` and `update` are wrapped in `$transaction`; in it the pairs are upserted for the receipt's `supplierId` (a new product replaces the old one); `supplierId` `null` — the pairs are ignored. The transaction failed — nothing is saved.
- [spec.md#AC-28] The pair "the receipt's supplier at the moment of saving + Item No → the line's product". Without the field the routes behave as before.

Checklist: a DB transaction · a posted receipt is not editable (as now).
Definition of done: unit tests for the DTO and the service; integration: the pairs are written with the receipt; saving again with another product replaces the pair; without a supplier — nothing; an error in the transaction (a non-existent product) — neither the receipt nor the pairs.

---

### [x] T-10 Type translation memory on product create
Depends on: T-01 · Closes: AC-26, AC-35 (a translation only on "Create product")
Files: new `apps/api/src/products/type-translation.ts` with a test; `apps/api/src/products/products.dto.ts`, `products.service.ts`, `products.controller.ts` with tests; `apps/api/src/products/products.int.test.ts` (or a new `type-translation.int.test.ts`)

Context:
- [contracts.md#Translation memory] `CreateProductDto.invoiceLine?: { type (1–200), scent (1–200) }`. `create` in `$transaction`; `invoiceLine` is taken out before `product.create`. If the name (ignoring case, collapsed spaces) ends with `scent` and there is non-empty text before it — upsert `ProductTypeTranslation { source: type (trimmed, collapsed spaces, lower case), target: the text before the scent as the owner wrote it (trimmed, collapsed spaces) }`. Otherwise nothing.
- `@SellerForbids({ body: ['purchasePrice', 'invoiceLine'] })`; `UpdateProductDto` = `PartialType(OmitType(CreateProductDto, ['invoiceLine']))`.
- [spec.md#AC-26] "Санітайзер Mahogany Teakwood" → "PocketBac Hand Sanitizer → Санітайзер", replaces the previous one.

Checklist: a DB transaction · a pure function for the name rule.
Definition of done: unit tests for the rule (ends / does not end / an empty prefix / case and spaces); integration: the product and the translation in one transaction, replacing a translation, a seller with `invoiceLine` → 403, `PATCH` with `invoiceLine` does not fail and the field is ignored.

---

### [x] T-11 Web API modules and form helpers
Depends on: T-01 · Closes: AC-4, AC-5 (web)
Files: `apps/web/src/api/receipts.ts`, `apps/web/src/api/products.ts`, new `apps/web/src/utils/fileToBase64.ts`, `invoiceFiles.ts`, `invoiceForm.ts`; `apps/web/src/utils/notify.ts` — all with tests

Context:
- [contracts.md#Web] `recognizeInvoice(body, signal)` → `POST /receipts/recognize`; `createReceipt`/`updateReceipt` pass `itemMatches`; `createProduct` passes `invoiceLine`.
- `invoiceFiles`: the type from `File.type`, if empty — by the extension (`.jpg`/`.jpeg` → `image/jpeg`, `.png`, `.webp`, `.heic`, `.pdf`).
- `invoiceForm`: the same rules and texts as in the DTO (T-08); the sum of `File.size` ≤ 10 485 760.
- `notifyWarning(message)` — a yellow notification with `autoClose: 15_000` (changed after T-16).

Checklist: arrow functions · no `useMemo`/`useCallback` · the API only through `request.ts`.
Definition of done: unit tests for every form and file rule, `fileToBase64` without the `data:` prefix, the API request bodies.

---

### [x] T-12 Draft logic for recognized lines (kopecks)
Depends on: T-11 · Closes: AC-17, AC-18, AC-19, AC-20, AC-28 (web)
Files: `apps/web/src/types/receipt.ts`, new `apps/web/src/utils/invoiceLines.ts` with a test; `apps/web/src/utils/receiptDraft.ts` with a test (`emptyReceiptDraft`, `toSaveRequest` with `itemMatches`)

Context:
- [contracts.md#Web, ux-flow#After 200] `ReceiptLine.itemNos?`, `fromMemory?`; `ReceiptDraft.pendingLines`, `recognition: { expectedTotal, differenceVisible } | null`. Apply the response: the supplier; `invoiceNumber`/`note` only into empty fields; `memory` → `lines` (`retailPrice: ''`); `check`/`notFound` → `pendingLines`.
- [spec.md#AC-18] Merging in whole kopecks: (5 × 4082 + 3 × 4210) / 8 = 4130 → 41.30 UAH, half up; both Item No; no quantity in one → an empty quantity; no quantity or price → an empty price; the retail price — from the line that already had the product, otherwise from the second one.
- [spec.md#AC-17] Difference = the receipt total (kopecks) − `expectedTotal`; a minus sign if it is smaller; shown when `differenceVisible`, all lines (`lines` and `pendingLines`) have a quantity and a price and the difference ≠ 0; changing a quantity/price by hand, adding or removing a line → `differenceVisible: false`; confirming, choosing, creating a product, merging — no.
- `itemMatches` = all `itemNos` of all lines with a product.

Checklist: money in whole kopecks, not float · pure functions.
Definition of done: unit tests: applying the response, merging (all AC-18 variants), confirming from `pendingLines`, the difference (0.12 UAH, minus, hiding), `itemMatches`.

---

### [x] T-13 RecognizeInvoiceModal
Depends on: T-11 · Closes: AC-3, AC-4, AC-5, AC-32 (UI)
Files: new `apps/web/src/components/RecognizeInvoiceModal.tsx` with a test

Context: [ux-flow#The window] `Modal`, `Select` (only active suppliers, from the draft by default), `TextInput` rate and delivery (a comma or a dot), `FileInput multiple accept`; `useForm` with the `invoiceForm` rules; errors at the fields; during processing the fields and the button are disabled, the button is `loading`. Props: `opened`, `suppliers`, `defaultSupplierId`, `busy`, `onSubmit(values, files)`, `onClose`. The chosen files are not reset after an error.

Checklist: a presentational component, no API · Mantine without CSS.
Definition of done: tests: required fields, every AC-4/AC-5 error, `onSubmit` with the right values, `busy` blocks the fields and the button.

---

### [x] T-14 PendingInvoiceLines, editor button, memory badge
Depends on: T-12 · Closes: AC-1, AC-21, AC-22, AC-23 (UI), AC-20 (the badge)
Files: new `apps/web/src/components/PendingInvoiceLines.tsx` with a test; `apps/web/src/components/ReceiptEditor.tsx`, `ReceiptLinesTable.tsx` with tests

Context: [ux-flow#PendingInvoiceLines] columns: the name from the invoice ("Mahogany Teakwood · PocketBac Hand Sanitizer · Item No 028004921"), quantity, price, `Badge` "Check" (yellow) / "Not found" (red), actions: there is a `product` → the name + "Confirm"; non-empty `candidates` → `Select`; for all "Another product" (`ProductPicker`), "Remove"; only `notFound` — "Create product". The quantity and the price are not edited here. `ReceiptEditor.onRecognize?` — the "Recognise invoice" button (`IconFileInvoice`) when not `readOnly` and `lines` and `pendingLines` are empty. `ReceiptLinesTable` — the "From memory" badge for `fromMemory`.

Checklist: presentational components, events through callbacks.
Definition of done: tests for every action and for the conditions of showing the button, the badges.

---

### [x] T-15 ReceiptsPage wiring
Depends on: T-12, T-13, T-14 · Closes: AC-1, AC-6, AC-9, AC-11, AC-12, AC-25, AC-27, AC-30, AC-31 (the page)
Files: `apps/web/src/pages/ReceiptsPage.tsx` with a test

Context:
- [ux-flow#Flow] The button opens the window; "Recognise" → `fileToBase64` → `recognizeInvoice` with an `AbortController`; closing the window → `abort()`, a late response is ignored (AC-6). `200` → apply (T-12), every warning — `notifyWarning`, `notifySuccess('Lines recognised: 16')`, the window closes. An error → `notifyError(error)`, the window is open with the files.
- "Create product" → the existing `ProductForm` modal with `initialValues`: the name `${typeUk} ${scent}` (or what was read), the brand `brand`, the purchase price `unitCost`; `createProduct` with `invoiceLine` if `type` and `scent` were read; the new product becomes the product of **this** line (not an `addLine` with quantity 1) with merging (AC-25).
- `saveDraft` (for both "Save draft" and "Post"): non-empty `pendingLines` → `notifyError('Confirm the products in the lines marked "Check" and "Not found"')`, no request and no confirmation window (AC-27); otherwise `itemMatches`.

Checklist: data and state are in the page · `notify*` instead of inline messages · mock `src/api/*` and `utils/notify` in the test.
Definition of done: page tests: the full flow with a replaced API, cancelling during processing, the errors 422/502/503, creating a product from a line, blocking saving and posting with `pendingLines`, `itemMatches` in the request.

---

### [x] T-16 E2E: recognize, confirm, create, save
Depends on: T-08, T-09, T-10, T-15 · Closes: AC-7 (the flow), AC-27, AC-28 (end to end)
Files: new `e2e/invoice-recognition.spec.ts`

Context: [contracts.md#Production path] The stand's real API and Postgres; only `POST /api/receipts/recognize` is intercepted with `page.route` and returns a ready response: one `check` line with one candidate (a product created in the scenario in advance through the API), one `notFound` with an `itemNo`, the AC-9 warning. Scenario: the owner opens a new receipt → "Recognise invoice" → fills in the window → sees two lines and a yellow warning → "Save draft" is blocked with the AC-27 text → "Confirm" on the first one → "Create product" on the second one (the name "Антисептик Mahogany Teakwood" is filled in), fills in the rest, saves the product → "Save draft". Checks: the save request contains `itemMatches` with both Item No (`page.waitForRequest`); the draft is saved with two lines and the right prices. That the memory is really written to the DB is proved by the T-09 integration test.
Checklist: the stand does not touch the dev database · no calls to Gemini.
Definition of done: `npm run test:e2e` is green, the new scenario passes.

---

### [x] T-18 Pending line product search: own autocomplete per row
Depends on: T-14, T-15 · Closes: AC-21, AC-22, AC-23 (UI, fixes from the manual check)
Files: `apps/web/src/components/PendingInvoiceLines.tsx`, `apps/web/src/components/ReceiptEditor.tsx`, `apps/web/src/pages/ReceiptsPage.tsx` with tests

Context:
- The manual check (T-17): "Another product" opened a `ProductPicker` that shared the receipt's search state. The text was duplicated in the general "Find a product" field, and there were two blocks of results on the screen; the results block in the table took a lot of space.
- [ux-flow#PendingInvoiceLines] Every line has one searchable `Select` (searchable, the list is over the page) with the placeholder "Another product…": an empty field — the options from `candidates`; typed text — the search results for this line; a choice → `onConfirm(key, product)`. "Confirm" for a line with one product, "Create product" (only `notFound`) and "Remove" stay. The separate `ProductPicker` block and the separate `Select` of options are removed.
- The page keeps a separate state for the line search (`{ key, text }`, its own debounce and `getProducts` request), not connected to the receipt's `search`. Only one line searches at a time: the text is shown only in its field.
- The line search takes up to 30 products (the list scrolls, `maxDropdownHeight` 300): with a limit of 8, as in the general search, "A Thousand Wishes" (10 products) did not show "sanitizers" (the second manual check).

Checklist: components without API · state and requests are in the page · Mantine without CSS.
Definition of done: tests: typing in a line's search does not change the general search and does not show a second block; the `candidates` options are in the list when the field is empty; choosing a result → `onConfirm`; the full flow on the page with a replaced API.

### [x] T-17 Manual check on the dev stand with real Gemini; docs
Depends on: T-01…T-16, T-18 · Closes: — (confirms AC-7, AC-14, AC-20, AC-28 live)
Files: `docs/design-system.md` (new components), code and tests if needed

Context: the owner recognises their 4 screenshots with the rate and the delivery on the dev stand, checks the prices, confirms/creates products, saves; a second recognition of the same screenshots gives "From memory".
Definition of done: the result is written here; differences are fixed; `design-system.md` has `RecognizeInvoiceModal` and `PendingInvoiceLines`.

Result (2026-12-12, the owner, the dev stand, the real Gemini, 4 PNG screenshots): "Everything works".
- Before the check there were no suppliers in the dev database; the owner added one on the "Suppliers" page (as intended: the recognition window only lets you choose).
- Finding 1: the "Another product" search shared its state with the receipt's general search (the text was duplicated, two blocks of results, the block took space). Fixed in T-18 (921d3d0): every line has its own autocomplete.
- Finding 2: the line search cut the results to 8 ("A Thousand Wishes" has 10 products). Fixed (8e27128): up to 30, the list scrolls.
- Earlier, from the T-16 e2e: a permanent warning covered "Save draft"; now it closes after 15 s (77e161a).
- `design-system.md`: added `RecognizeInvoiceModal`, `PendingInvoiceLines`, the new props of `ReceiptEditor`, the badge in `ReceiptLinesTable`, `notifyWarning`.

### [x] T-19 (review 1.1) Empty delivery is sent as missing, not ""
Depends on: T-15 · Closes: AC-3
Files: `apps/web/src/pages/ReceiptsPage.tsx` (or `apps/web/src/api/receipts.ts`) with a test
Context: [review.md, iteration 1, finding 1] An empty "Delivery, $" field is sent as `delivery: ""`; the DTO puts in `'0'` only when the key is missing, and `""` gives a 400 "Delivery must be a number…". Empty delivery = the key is not sent.
Definition of done: a page test: recognition with an empty delivery calls `recognizeInvoice` without `delivery` (or with `'0'`); an API int test: a body without `delivery` → 200 already exists, check it.

### [x] T-20 (review 1.2) Flaky AC-12/30/31 page test
Depends on: T-15 · Closes: —
Files: `apps/web/src/pages/ReceiptsPage.test.tsx`
Context: [review.md, iteration 1, finding 2] In `it.each` (line ~378) the `toBeEnabled()` check is outside `waitFor`; `setRecognizing(false)` runs after `notifyError`, so the button is sometimes still `loading`.
Definition of done: the checks of the window state are inside `waitFor`; the file passes 10 runs in a row.

### [x] T-21 (review 1.3) Removing a pending line hides the rounding difference
Depends on: T-15 · Closes: AC-17
Files: `apps/web/src/pages/ReceiptsPage.tsx` with a test
Context: [review.md, iteration 1, finding 3] `handleRemovePending` does not call `hideDifference`; after "Remove" the difference row shows the whole sum of the removed line. By ux-flow removing a line sets `differenceVisible: false`.
Definition of done: a page test: after "Remove" on a "Check" line the text "Difference from the invoice due to rounding" disappears.

## Handoff
Tasks: 17. Order: T-01 → T-02 → T-03 → T-04 (live check) → T-05 ∥ T-06 ∥ T-09 ∥ T-10 → T-07 → T-08 → T-11 → T-12 → T-13 ∥ T-14 → T-15 → T-16 → T-17.
Next: /implement invoice-recognition T-01
