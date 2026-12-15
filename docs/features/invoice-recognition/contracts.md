# Contracts: Supplier invoice recognition

Why Gemini, why the files go in the request and not through the Files API, and where the boundary "AI suggests — a person confirms" is — in [ADR 0007](../../adr/0007-invoice-recognition.md).

## DB schema (Prisma)
A new migration `invoice_recognition` creates two empty tables. Existing rows do not change.

```prisma
/// "Item No 028004921 at this supplier is this product" (AC-20, AC-28).
model SupplierItemMatch {
  id         Int      @id @default(autoincrement())
  supplierId Int
  supplier   Supplier @relation(fields: [supplierId], references: [id], onDelete: Cascade)
  itemNo     String   @db.VarChar(40)
  productId  Int
  product    Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  updatedAt  DateTime @updatedAt

  @@unique([supplierId, itemNo])
}

/// "PocketBac Hand Sanitizer -> Антисептик", shared by all suppliers (AC-24, AC-26).
model ProductTypeTranslation {
  id        Int      @id @default(autoincrement())
  /// English type, trimmed, inner spaces collapsed, lower case.
  source    String   @unique @db.VarChar(200)
  /// Ukrainian type as the owner wrote it, trimmed, inner spaces collapsed.
  target    String   @db.VarChar(200)
  updatedAt DateTime @updatedAt
}
```
`Supplier` and `Product` get the back relations `itemMatches SupplierItemMatch[]`. There are no new fields in `Receipt`: the order number goes into the existing `invoiceNumber`, the rate and the delivery into `note` (AC-10).

## API

### `POST /api/receipts/recognize` (AC-2…AC-5, AC-7…AC-17, AC-19…AC-24, AC-30, AC-31, AC-33…AC-35)
The method `recognize` in the existing `ReceiptsController` (the class already has `@Roles('OWNER')`; `POST /receipts/recognize` does not clash with `POST /receipts` and `POST /receipts/:id/post`), plus `@NoMcp()` for clarity: the MCP token gets `403` for any non-GET anyway, a seller — through `@Roles` (AC-2). The logic is in a separate `InvoiceRecognitionService`. It writes nothing to the DB (AC-35).

The body is JSON, the files are base64. For this route a separate parser `json({ limit: '14mb' })` is mounted in `main.ts` (10 MB of files in base64 is about 13.4 MB); the global limit of 100 KB does not change. Right after the parser an express error handler (`recognizeBodyErrors`) is mounted on the same path: the body-parser error `entity.too.large` → `413` `{ "statusCode": 413, "message": "Up to 10 images or one PDF, 10 MB in total" }`; invalid JSON → `400` `{ "message": "Could not read the request" }`. Other errors are passed on.

Request:
```json
{
  "supplierId": 3,
  "rate": "41,50",
  "delivery": "20.00",
  "files": [
    { "mimeType": "image/png", "data": "<base64>" },
    { "mimeType": "image/png", "data": "<base64>" }
  ]
}
```
Validation (DTO + service), all errors are `400` with a text for the owner (AC-4, AC-5), quoted here in English:

| Field | Rule | Text |
|---|---|---|
| `supplierId` | an integer, exists and is `isActive` | "Choose a supplier" (we do not return `404`: for the owner it is the same error) |
| `rate` | `^\d{1,4}([.,]\d{1,4})?$`, > 0, ≤ 1000 | "Rate must be a number from 0.0001 to 1000, at most 4 decimals" |
| `delivery` | optional, `"0"` by default; `^\d{1,6}([.,]\d{1,2})?$` | "Delivery must be a number from 0, at most 2 decimals" |
| `files` | 1–10; `mimeType` ∈ `image/jpeg`, `image/png`, `image/webp`, `image/heic`, `application/pdf`; a PDF — only one and without images; `data` — base64; the sum of decoded bytes ≤ 10 MB (10 485 760) | "Up to 10 images or one PDF, 10 MB in total" |

Response `200`:
```json
{
  "invoiceNumber": "BBW1234567",
  "note": "Recognised: rate 41,50, delivery $20.00",
  "brand": "Bath & Body Works",
  "linesSubtotal": "88.35",
  "expectedTotal": "4496.53",
  "warnings": [],
  "lines": [
    {
      "itemNo": "028004921",
      "scent": "Mahogany Teakwood",
      "type": "PocketBac Hand Sanitizer",
      "typeUk": "Антисептик",
      "quantity": 5,
      "unitCost": "40.82",
      "status": "memory",
      "product": { "id": 41, "name": "Антисептик Mahogany Teakwood", "...": "the full Product" },
      "candidates": []
    }
  ]
}
```
- `invoiceNumber`, `brand` — from the invoice header or `null` (AC-10, AC-25); cut to 100 characters (`invoiceNumber` has `@MaxLength(100)` in `SaveReceiptDto`).
- `note` — a ready text for "Comment" (AC-10), in Ukrainian in the real response: the rate with a comma and the typed decimals, but not fewer than two (`41,5` → `41,50`, `41,5375` → `41,5375`); the delivery with a dot and two decimals (`$0.00`). Whether to insert it (only into an empty field) is decided by the browser.
- `linesSubtotal` — the line total (lines with a read sum after removing duplicates), a string with two decimals.
- `expectedTotal` — (`linesSubtotal` + the spread delivery) × the rate, rounded to a kopeck half up; if the delivery was not spread, without it (AC-17). The browser calculates the difference from the receipt total in kopecks.
- `warnings` — the texts from AC-9, AC-11, AC-14 in this order; an empty array if there are no warnings.
- `lines` — in the invoice order (images in the order of the request, lines from top to bottom), without merging the same products: the browser merges them (AC-18).
  - `itemNo` (up to 40 characters, otherwise `null`), `scent`, `type`, `typeUk` (up to 200 characters, longer ones are cut) — a string or `null`. `typeUk` — from the translation memory if it is there, otherwise from Gemini (AC-24).
  - `quantity` — an integer ≥ 1 or `null` (AC-13). `unitCost` — a string with two decimals or `null` (no quantity or sum, AC-13).
  - `status`: `memory` (AC-20) — `product` is filled, `candidates` `[]`; `check` with one candidate (AC-21) — `product` is filled, `candidates` `[]`; `check` with several (AC-22) — `product` `null`, `candidates` — the first 5 by name (the owner finds the rest with the "Another product" search); `notFound` (AC-23) — `product` `null`, `candidates` `[]`. The web distinguishes them only by whether there is a `product` and whether `candidates` is not empty.
- The response has neither the recipient's name nor address, nor the raw Gemini text (AC-33): the server builds it from a white list of fields.

Errors after the request validation — a code and a `message` for the owner; the window in the web stays open (AC-12, AC-30, AC-31). To tell the cases apart, `GeminiError` gets a field `kind` (see "Calling Gemini"):

| What happened | Code | `message` | AC |
|---|---|---|---|
| `GEMINI_API_KEY` is empty (`kind: notConfigured`) | `503` | AI is not set up: add a Gemini key to the server settings | AC-30 |
| The key has spaces, or Gemini answered `401`, `403`, `400` with `API_KEY_INVALID` (`kind: keyRejected`) | `502` | Gemini did not accept the key. Check it in the server settings | AC-30 |
| `429`, `5xx` on both models; a network failure; 90 s passed (`kind: overloaded`) | `503` | Gemini is overloaded, try again in a minute | AC-31 |
| The Gemini response body is not JSON (`kind: badResponse`), the model text is not JSON or does not match the schema, other `4xx` (`kind: rejected`) | `502` | Could not recognise the invoice, please try again | AC-31 |
| The response was parsed, but there are 0 lines | `422` | No products found in the images | AC-12 |
| `401` (no session), `403` (a seller, MCP) | | the existing texts | AC-2 |

The messages about the key are the same strings as in `report-questions/gemini-errors.ts` (`GEMINI_MESSAGES`), without copying the text.

The filter `ReportExceptionsFilter` sends these `502`/`503` to GlitchTip, like any status ≥ 500. That is intended: a missing or rejected key must be noticed. GlitchTip groups the same errors into one issue, so a Telegram message comes once per kind of error, not for every attempt. Only the `message` text and the route get into the event, without the request body.

### Calculation (server, `Decimal`) (AC-8, AC-13…AC-17)
Pure functions in `receipts/invoice-recognition/`; all sums are `Prisma.Decimal`, no `number` for money.
1. **Line normalization:** `quantity` — an integer ≥ 1, otherwise `null`; `sum` — ≥ 0, at most 2 decimals, otherwise `null`; string fields are trimmed, empty ones → `null`.
2. **Duplicates (AC-8):** the key is `itemNo|quantity|sum`, and for lines without `itemNo` — `scent|type|quantity|sum` (strings are compared ignoring case and extra spaces). For every key as many lines stay as there are on the image where the key appears most often; the first ones in order stay.
3. **Delivery (AC-14, AC-16):** `S` = the sum of `sum` over all lines where `sum` is not `null`. If `S` > 0: a line's share = `delivery × sum / S`, without rounding. If `S` = 0 and `delivery` > 0: the shares are 0 and there is the warning "Delivery $20.00 is not distributed: no lines with a sum".
4. **Price per piece (AC-14, AC-15):** `(sum + share) × rate / quantity`, and only the result gets `toDecimalPlaces(2, ROUND_HALF_UP)`. `null` if `quantity` or `sum` is `null`.
5. **`expectedTotal` (AC-17):** `((S + spread delivery) × rate).toDecimalPlaces(2, ROUND_HALF_UP)`.
6. **Warnings:** AC-9 — if `subtotal` was read and ≠ `S`; AC-11 — if `tax` or `orderDiscount` > 0 (only the non-zero one is mentioned). Money from the header is parsed in the same way as `sum`: `$`, `USD`, spaces and thousands commas are removed, then `^\d+(\.\d{1,2})?$`, otherwise `null`. In the texts sums have `$` and two decimals with a dot ("$88.35").

Check on the example from the spec (16 lines, `S` = 88.35, delivery 20.00, rate 41.50): Leather Stitched 266.86, Mahogany Teakwood 40.82, the receipt total 4496.65, `expectedTotal` 4496.53.

### Matching (server) (AC-20…AC-24)
For every line (after removing duplicates):
1. If there is an `itemNo` and (`supplierId`, `itemNo`) has a `SupplierItemMatch` with an active product → `memory`. An archived product — as if there were no memory.
2. Otherwise, if `scent` or `type`/`typeUk` is `null` → `notFound`.
3. Otherwise — one `$queryRaw` per line: active products where `regexp_replace(lower(name), '\s+', ' ', 'g')` contains both `scent` and `typeUk` (both are lowercased in JS with collapsed spaces and escaped with `escapeLike`), `ORDER BY name`, `LIMIT 6`. The limit applies after both conditions, so the right product does not get lost among other products with the same scent. One → `check` with `product`; 2–6 → `check` with the first 5 in `candidates`; zero → `notFound`.
The memory is one query for all `itemNo`. There are at most 200 invoice lines (more — `502` "Could not recognise the invoice, please try again").

### Saving the match memory: `POST /api/receipts`, `PUT /api/receipts/:id` (AC-27, AC-28, AC-29)
`SaveReceiptDto` gets an optional field:
```json
{ "itemMatches": [{ "itemNo": "028004921", "productId": 41 }, { "itemNo": "028038204", "productId": 41 }] }
```
- `itemNo` 1–40 characters, `productId` — an integer; up to 1000 pairs; every `productId` must be among `items`, otherwise `400` "A remembered match is not part of this receipt".
- `ReceiptsService.create` is now one nested `receipt.create` without a transaction, and `update` is its own set of queries. Both are wrapped in `$transaction`, and in it every pair is upserted for the receipt's `supplierId` (a new product replaces the old one). If `supplierId` is `null`, the pairs are ignored. If the transaction failed, nothing is saved, the response is the same error as now (AC-28).
- Without the field the routes behave as before. The browser sends pairs only for lines that came from recognition (all Item No of a merged line, AC-18). The browser checks AC-27 (not saving with "Check"/"Not found" lines): such lines do not get into `items`, because they have no product yet.

### Translation memory: `POST /api/products` (AC-25, AC-26, AC-35)
`CreateProductDto` gets an optional field:
```json
{ "invoiceLine": { "type": "PocketBac Hand Sanitizer", "scent": "Mahogany Teakwood" } }
```
- `type`, `scent` — 1–200 characters. `ProductsService.create` is wrapped in `$transaction`; `invoiceLine` is taken out of the data before `product.create` (otherwise Prisma fails on an unknown field). In the same transaction: if the product name (ignoring case, with collapsed spaces) ends with `scent` and non-empty text is left before it, upsert `ProductTypeTranslation { source: type (trimmed, collapsed spaces, lower case), target: this text as the owner wrote it (trimmed, collapsed spaces, case kept) }`. Otherwise the translation memory does not change.
- The route stays open for `OWNER` and a seller, as now, but with `@SellerForbids({ body: ['purchasePrice', 'invoiceLine'] })`: a seller with this field gets `403`, because the translation memory is only for the owner. Without the field the behaviour does not change.
- `UpdateProductDto` is built from `OmitType(CreateProductDto, ['invoiceLine'])`, so `PATCH /api/products/:id` does not accept the field (`whitelist` drops it).

## Calling Gemini (`receipts/invoice-recognition/`)
It reuses `GeminiClient` from `report-questions/` (the same key, `store: false`, only the status and the code are logged). Changes in the client, without changing the behaviour of report questions:
- `createInteraction` gets an optional `responseFormat`; the module `report-questions` exports `GEMINI_CLIENT`.
- `GeminiError` gets `kind`: `notConfigured`, `keyRejected` (a key with spaces; `401`/`403`/`400` with `API_KEY_INVALID`), `overloaded` (`429`, `5xx`, a network failure, a timeout), `badResponse` (the response body is not JSON), `rejected` (other `4xx`). `message` and `fallbackMayHelp` stay as they are, so `report-questions` works unchanged.

```json
{
  "model": "gemini-3.8-flash",
  "store": false,
  "system_instruction": "…",
  "input": [{ "type": "user_input", "content": [
    { "type": "text", "text": "Зображення 1" }, { "type": "image", "data": "<base64>", "mime_type": "image/png" },
    { "type": "text", "text": "Зображення 2" }, { "type": "image", "data": "<base64>", "mime_type": "image/png" }
  ] }],
  "response_format": { "type": "text", "mime_type": "application/json", "schema": { "…": "the schema below" } },
  "generation_config": { "thinking_level": "low" }
}
```
A PDF is one part `{ "type": "document", "data", "mime_type": "application/pdf" }`; the "image" number for duplicates is the page number that the model returns.

The response schema (required fields may be `null`):
```json
{
  "header": { "orderNumber": "string|null", "brand": "string|null", "subtotal": "string|null", "tax": "string|null", "orderDiscount": "string|null" },
  "lines": [{ "image": 1, "itemNo": "string|null", "scent": "string|null", "type": "string|null", "typeUk": "string|null", "quantity": "integer|null", "sum": "string|null" }]
}
```
The model instruction: only product lines; sums are strings with a dot; `sum` is the line sum as printed; `typeUk` is a short product type name in Ukrainian ("Антисептик"); nothing about the recipient, the address, the payment. The server still takes only the schema fields from the response and checks them itself (documentation: schema constraints are not guaranteed during generation).
- One `AbortSignal.timeout(90_000)` for both models (AC-31). `onEachModel` is tied to the response of report questions, so `InvoiceRecognitionService` has its own short loop: over `client.models` in turn; a `GeminiError` with `fallbackMayHelp` and a next model — tries the next one; any other error or the last model — throws it on. It turns the error into HTTP by the table `kind` → code.
- The log and GlitchTip get only the status and the code; no files, no response text, no product names (AC-33). `GeminiError` does not contain the response body.
- The files live only in the request memory; they are not written to disk or to the DB (AC-34).

## Assumptions about Gemini

| # | Assumption | How it was checked | Live |
|---|---|---|---|
| G1 | Images in `input`: `{ "type": "image", "data", "mime_type" }`; PDF: `{ "type": "document", … }` | the Interactions API documentation (image-understanding, document-processing) | yes, 2026-12-12 (T-04): 4 PNG, 4 JPEG and a PDF of 4 pages were accepted |
| G2 | PNG, JPEG, WebP are accepted; HEIC is in question (the documentation pages contradict each other) | documentation | yes, 2026-12-12: PNG, JPEG and HEIC (4 files from `sips`) were recognised in full on both models; WebP was not checked separately |
| G3 | A request up to 20 MB including base64 is accepted inline | documentation (the strictest of the limits given is 20 MB) | yes, 2026-12-12: 10 JPEG of 11.4 MB in total (≈ 15.2 MB base64) were accepted, the response took 48 s |
| G4 | `response_format` with `mime_type: application/json` and `schema` returns JSON in the text of the last `model_output` step | the structured-output documentation | yes, 2026-12-12: the text of the last `model_output` is JSON with exactly the schema fields |
| G5 | `store: false` also applies to media in the request | not documented; that is why we do not use the Files API | cannot be checked from outside; stays as is: media go only in the request itself, the Files API is not used |
| G6 | `gemini-3.8-flash` / `gemini-3.5-flash-lite` recognise the 4 screenshots from `invoice/` correctly (16 lines, $88.35, Item No, quantities) in ≤ 90 s | — | yes, 2026-12-12: both models — 16 lines, $88.35, Item No and quantities match the screenshots; `gemini-3.8-flash` 35–48 s, `gemini-3.5-flash-lite` 3–4 s |
| G7 | The model gives a sensible `typeUk` ("PocketBac Hand Sanitizer" → "Антисептик") | — | yes, with a caveat: "Антисептик" is stable; "Car Fragrance Holder" is "Тримач для автопарфуму", "Тримач ароматизатора" or "Тримач" depending on the model and the run. The translation memory makes it stable (AC-24, AC-26) |

Checked in T-04 (2026-12-12) with a real key on the samples from `invoice/`. The contracts and the spec need no changes: HEIC stays, the 10 MB limit has a reserve.

Observations from the live check:
- The model itself does not repeat a line visible on two overlapping screenshots: every line came once with the number of one image (image 3 got no line at all). The AC-8 rule does not break because of this: if the model does return a line twice from different images, the server removes it.
- There is no order number on these screenshots, so `orderNumber` is `null`, as it should be (AC-10).
- The main model answers in 35–48 s, so there is no time left for the fallback after a timeout of the main one. The fallback is used on `429`/`5xx`, which come quickly (live: `503` in 2.9 s, then the fallback in 3.4 s), so the total of 90 s stays.

## Web
- `src/api/receipts.ts`: `recognizeInvoice(body, signal)`; `createReceipt`/`updateReceipt` pass `itemMatches`.
- `src/api/products.ts`: `createProduct` passes `invoiceLine` if there is one.
- `src/utils/fileToBase64.ts` — `File` → base64 without the `data:` prefix.
- `src/utils/invoiceFiles.ts` — the file type: `File.type`, and if it is empty (it happens with HEIC) — by the extension (`.jpg`/`.jpeg`, `.png`, `.webp`, `.heic`, `.pdf`); unknown — the AC-5 error.
- `src/utils/invoiceForm.ts` — checking the window fields before the request (AC-4, AC-5), the same rules as in the DTO.
- `src/utils/invoiceLines.ts` — pure functions in whole kopecks (AC-17, AC-18): apply the response to the draft (`memory` lines — straight into `lines` with merging; `check`/`notFound` — into `pendingLines`), confirm a line (move it to `lines` with merging), the difference from `expectedTotal`, the `itemMatches` pairs to save.
- `src/types/receipt.ts`: `ReceiptLine` gets `itemNos?: string[]` and `fromMemory?: boolean`; `ReceiptDraft` — `pendingLines: PendingInvoiceLine[]` and `recognition: { expectedTotal: string; differenceVisible: boolean } | null`.
- Components: `RecognizeInvoiceModal` (the window), `PendingInvoiceLines` ("Check"/"Not found" lines). The page is `ReceiptsPage` (state, `AbortController`, API calls). Details are in `ux-flow.md`.

## Shared types (`packages/shared`)
`RecognizeInvoiceFile`, `RecognizeInvoiceRequest`, `RecognizedLineStatus` (`'memory' | 'check' | 'notFound'`), `RecognizedLine`, `RecognizeInvoiceResponse`, `ItemMatch`; `SaveReceiptRequest.itemMatches?: ItemMatch[]`; `NewProduct.invoiceLine?: { type: string; scent: string }`.

## Modules
- `receipts/receipts.controller.ts`: a new method `recognize`. `receipts/invoice-recognition/`: `invoice-recognition.service.ts`, `recognize-body.ts` (the parser and the error handler for `main.ts`), `invoice-recognition.dto.ts`, `recognition-request.ts` (the body for Gemini), `recognition-response.ts` (parsing and the white list), `dedupe-lines.ts`, `invoice-costs.ts`, `line-matching.ts`, `recognition-note.ts`, `system-instruction.ts`.
- `receipts.service.ts` — the `itemMatches` upsert in the `create`/`update` transaction. `products.service.ts` — the translation upsert in the `create` transaction; `type-translation.ts` — a pure function "name + scent → a translation or nothing".
- The new route is in `auth/access-matrix.test.ts`.

## Production path
- **Browser:** Funnel → nginx (basic auth, `client_max_body_size 20m`, waits 120 s) → `/api/receipts/recognize` with the cookie and `X-Requested-With: crm`. A 14 MB body and 90 s fit; nginx does not change.
- **API → Google:** outgoing HTTPS to `generativelanguage.googleapis.com:443`, as for report questions.
- **MCP:** `403` (`@NoMcp()`); there are no other changes for MCP.
- **CI, integration, e2e:** they do not call Gemini. Unit tests replace `fetch`/`GeminiClient`; e2e intercepts `POST /api/receipts/recognize` in the browser (`page.route`) and returns a ready response. `e2e/stand.ts` already sets `GEMINI_API_KEY: ''`.

## Environment variables
There are no new ones. The existing `GEMINI_API_KEY` and `GEMINI_MODEL` are used with their rules and messages (ADR 0005).

## AC coverage
| AC | Contract |
|---|---|
| AC-1 | ux-flow: the button when `lines` and `pendingLines` are empty and the receipt is not posted |
| AC-2 | `@Roles('OWNER')` + `@NoMcp()`, access-matrix |
| AC-3 | ux-flow: the window; `supplierId` is active |
| AC-4, AC-5 | `invoiceForm.ts` + DTO, the validation table, `413` |
| AC-6 | ux-flow: `AbortController`, a response after closing is ignored |
| AC-7 | calling Gemini, the 90 s timeout, G6 |
| AC-8 | Calculation, step 2 |
| AC-9, AC-11 | `warnings`, step 6 |
| AC-10 | `invoiceNumber`, `note` |
| AC-12 | `422` |
| AC-13 | steps 1, 4; `quantity`/`unitCost` `null` |
| AC-14…AC-16 | steps 3, 4 |
| AC-17 | `expectedTotal`, `invoiceLines.ts` |
| AC-18 | `invoiceLines.ts`, `itemNos` |
| AC-19 | ux-flow: `retailPrice: ''` for recognised lines |
| AC-20…AC-23 | Matching |
| AC-24 | `typeUk` from `ProductTypeTranslation` or Gemini |
| AC-25, AC-26 | ux-flow: the product form; `invoiceLine` in `POST /api/products` |
| AC-27 | ux-flow: "Save draft" and "Post" with non-empty `pendingLines` |
| AC-28 | `itemMatches` in the saving transaction |
| AC-29 | the memory is written only on saving |
| AC-30, AC-31 | the error table, `GEMINI_MESSAGES`, `onEachModel` |
| AC-32 | ux-flow: the `loading` button |
| AC-33 | the white list of fields, a log without the body |
| AC-34 | files only in memory, `store: false`, no Files API |
| AC-35 | `recognize` does not write to the DB; writes are only in `POST/PUT /receipts` and `POST /products` |

## Handoff
1 new endpoint and 3 extended ones (`POST`/`PUT /api/receipts`, `POST /api/products`), a migration (2 tables), ADR 0007. 7 assumptions about Gemini go to an early live-check task.
