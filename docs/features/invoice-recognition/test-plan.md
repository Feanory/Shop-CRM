# Test plan: Supplier invoice recognition

No automated test calls Gemini: unit tests replace `fetch` or `GeminiClient`, integration — the provider `GEMINI_CLIENT`, e2e — `page.route` on `POST /api/receipts/recognize`. The real Gemini is only in the manual T-04 and T-17.

| Criterion | Level | Test file | Edge cases |
|---|---|---|---|
| AC-1 | page | `ReceiptEditor.test.tsx`, `ReceiptsPage.test.tsx` | a new receipt; a draft without lines; there is a line; there are only `pendingLines`; a posted one; all lines removed — the button is there again |
| AC-2 | integration | `invoice-recognition.int.test.ts`, `access-matrix.test.ts` | a seller 403; the MCP token 403; Gemini is not called |
| AC-3 | page | `RecognizeInvoiceModal.test.tsx`, `ReceiptsPage.test.tsx` | the supplier from the draft; only active ones; after 200 the receipt's supplier changed |
| AC-4 | unit + integration + page | `invoiceForm.test.ts`, `invoice-recognition.dto.test.ts`, `invoice-recognition.int.test.ts`, `RecognizeInvoiceModal.test.tsx` | rate 0, −1, 1000, 1000.0001, 5 decimals, "41,5" = "41.5"; delivery −1, 3 decimals; no supplier; an archived supplier |
| AC-5 | unit + integration + page | `invoiceFiles.test.ts`, `invoiceForm.test.ts`, `invoice-recognition.dto.test.ts`, `recognize-body.test.ts`, `invoice-recognition.int.test.ts` | 11 files; a PDF + images; 2 PDFs; GIF; HEIC with an empty `File.type`; 10 MB and 10 MB + 1 byte; a 15 MB body → 413 with the text; another route stayed at 100 KB |
| AC-6 | page | `ReceiptsPage.test.tsx` | closing before the response: `abort` is called, a late response did not change the draft |
| AC-7 | unit + e2e + manual | `invoice-recognition.service.test.ts`, `e2e/invoice-recognition.spec.ts`, T-04, T-17 | 16 lines from 4 screenshots (live); a 90 s timeout for both models |
| AC-8 | unit | `dedupe-lines.test.ts` | 1+1 → 1; 2+2 → 2; 2+1 → 2; the same Item No with another quantity; without an Item No; case and spaces; PDF pages |
| AC-9 | unit + page + e2e | `invoice-costs.test.ts`, `ReceiptsPage.test.tsx`, `e2e/invoice-recognition.spec.ts` | $88.35 = $88.35 — none; $84.17 ≠ $88.35 — the text; the subtotal was not read — none |
| AC-10 | unit | `recognition-note.test.ts`, `invoiceLines.test.ts` | `41,5` → `41,50`; `41,5375`; `$0.00`; filled fields are not overwritten |
| AC-11 | unit | `invoice-costs.test.ts` | only tax; only a discount; both; zeros — none |
| AC-12 | unit + page | `invoice-recognition.service.test.ts`, `ReceiptsPage.test.tsx` | 0 lines → 422 with the text; the window is open with the files |
| AC-13 | unit | `recognition-response.test.ts`, `invoice-costs.test.ts` | quantity `null`, 0, −1, 2.5; sum `null`; a line without a quantity takes part in the spreading, without a sum — not |
| AC-14 | unit + integration | `invoice-costs.test.ts`, `invoice-recognition.int.test.ts` | 266.86 and 40.82 on all 16 sample lines; no intermediate rounding of the share; `S` = 0 with delivery — the text |
| AC-15 | unit | `invoice-costs.test.ts` | without delivery 217.60 and 33.28 |
| AC-16 | unit | `invoice-costs.test.ts` | a $0.00 line → 0.00 with delivery $20 |
| AC-17 | unit + page | `invoice-costs.test.ts`, `invoiceLines.test.ts`, `ReceiptsPage.test.tsx` | `expectedTotal` 4496.53 (half up from 4496.525); the difference 0.12; minus; a line without a price — none; a quantity change hides it, confirming does not; after saving it disappears |
| AC-18 | unit | `invoiceLines.test.ts` | 4130 kopecks; both Item No; an empty quantity; an empty price; the retail price from the first / the second line |
| AC-19 | unit | `invoiceLines.test.ts` | `retailPrice: ''` in recognised lines |
| AC-20 | unit + integration + page | `line-matching.test.ts`, `line-matching.int.test.ts`, `ReceiptLinesTable.test.tsx` | an active product from memory; an archived one — as without memory; the "From memory" badge |
| AC-21 | integration + page | `line-matching.int.test.ts`, `PendingInvoiceLines.test.tsx` | one match among 7 products with the same scent; case; double spaces; "Confirm" |
| AC-22 | integration + page | `line-matching.int.test.ts`, `PendingInvoiceLines.test.tsx` | 2 and 6 matches (5 shown); the `Select` of options |
| AC-23 | unit + integration + page | `line-matching.test.ts`, `line-matching.int.test.ts`, `PendingInvoiceLines.test.tsx` | 0 matches; no scent; no type; the actions "Another product", "Create product", "Remove" |
| AC-24 | integration | `line-matching.int.test.ts` | a translation from memory wins over Gemini; without memory — Gemini |
| AC-25 | page + e2e | `ReceiptsPage.test.tsx`, `e2e/invoice-recognition.spec.ts` | `initialValues` (name, brand, price); the product becomes the product of this line; the product is already in another line — merging |
| AC-26 | unit + integration | `type-translation.test.ts`, `type-translation.int.test.ts` | a changed type; the suggested one left; a name without the scent at the end; an empty prefix; replacing the previous one; a seller 403; `PATCH` ignores the field |
| AC-27 | page + e2e | `ReceiptsPage.test.tsx`, `e2e/invoice-recognition.spec.ts` | "Save draft" and "Post" with `pendingLines` — no requests and no confirmation window |
| AC-28 | unit + integration + page + e2e | `receipts.service.test.ts`, `item-matches.int.test.ts`, `invoiceLines.test.ts`, `e2e/invoice-recognition.spec.ts` | pairs with the receipt in one transaction; replacing a product; without a supplier — nothing; a failed transaction — nothing; a `productId` outside `items` → 400 |
| AC-29 | integration + page | `item-matches.int.test.ts`, `ReceiptsPage.test.tsx` | recognised and closed — the table is empty |
| AC-30 | unit + page | `gemini-client.test.ts`, `invoice-recognition.service.test.ts`, `ReceiptsPage.test.tsx` | an empty key → 503; with spaces, 401, 403, 400 `API_KEY_INVALID` → 502; the window is open |
| AC-31 | unit + page | `gemini-client.test.ts`, `invoice-recognition.service.test.ts`, `ReceiptsPage.test.tsx` | 429 → the fallback model; 5xx on both → 503; network; timeout; the body is not JSON; the text is not JSON; a wrong shape; 400 → 502 without the fallback |
| AC-32 | page | `RecognizeInvoiceModal.test.tsx` | `busy`: the button is `loading`, the fields are disabled |
| AC-33 | unit + integration | `recognition-response.test.ts`, `invoice-recognition.service.test.ts`, `invoice-recognition.int.test.ts` | `shipTo`/`billTo` in the Gemini response are dropped; absent in the API response; a log without the body |
| AC-34 | unit | `invoice-recognition.service.test.ts`, `recognition-request.test.ts` | `store: false`; no calls to the file system and the Files API |
| AC-35 | unit + integration | `invoice-recognition.service.test.ts`, `invoice-recognition.int.test.ts`, `type-translation.int.test.ts` | after recognition the number of rows in the tables did not change; a translation only when a product is created |

Levels: unit (Vitest, mocked Prisma) · integration (Testcontainers, real Postgres) · page (Testing Library) · e2e (Playwright) · manual (T-04, T-17).

Money and memory (hard path): AC-14 and AC-28 have integration tests; the main flow is the e2e in T-16.

## Handoff
All 35 AC have a task and a planned test. Manual checks: T-04 (Gemini on the samples, before the UI) and T-17 (the dev stand).
