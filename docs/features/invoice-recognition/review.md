# Review: Supplier invoice recognition

<!-- the reviewer appends each new iteration at the bottom; earlier ones do not change -->

## Iteration 1 (2026-12-12, 97ffe7c)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/web/src/components/ReceiptEditor.tsx:61 | apps/web/src/components/ReceiptEditor.test.tsx:162, apps/web/src/pages/ReceiptsPage.test.tsx:279 | ok |
| AC-2 | apps/api/src/receipts/receipts.controller.ts:20, :31 | apps/api/src/receipts/invoice-recognition/invoice-recognition.int.test.ts:118, :124; apps/api/src/auth/access-matrix.test.ts:142 | ok |
| AC-3 | apps/web/src/components/RecognizeInvoiceModal.tsx:40-60; apps/web/src/utils/invoiceLines.ts:99 | apps/web/src/components/RecognizeInvoiceModal.test.tsx:53; apps/web/src/utils/invoiceLines.test.ts:68 | not ok: an empty delivery does not become 0 (finding 1) |
| AC-4 | apps/web/src/utils/invoiceForm.ts:13; apps/api/src/receipts/invoice-recognition/invoice-recognition.dto.ts:59-65; apps/api/src/receipts/receipts.service.ts:64 | apps/web/src/components/RecognizeInvoiceModal.test.tsx:79; apps/api/src/receipts/invoice-recognition/invoice-recognition.dto.test.ts:59; invoice-recognition.int.test.ts:135 | ok |
| AC-5 | apps/web/src/utils/invoiceForm.ts:36; invoice-recognition.dto.ts:32; apps/api/src/receipts/invoice-recognition/recognize-body.ts:15 | RecognizeInvoiceModal.test.tsx:141; invoice-recognition.dto.test.ts:112; invoice-recognition.int.test.ts:154; recognize-body.test.ts:48 | ok |
| AC-6 | apps/web/src/pages/ReceiptsPage.tsx:155, :175, :188 | apps/web/src/pages/ReceiptsPage.test.tsx:316 | ok |
| AC-7 | apps/api/src/receipts/invoice-recognition/invoice-recognition.service.ts:69, :114 | invoice-recognition.service.test.ts:64; invoice-recognition.int.test.ts:103; e2e/invoice-recognition.spec.ts:22 (the live run — T-04, T-17) | ok |
| AC-8 | apps/api/src/receipts/invoice-recognition/dedupe-lines.ts:16 | dedupe-lines.test.ts:18 | ok |
| AC-9 | apps/api/src/receipts/invoice-recognition/invoice-costs.ts:30 | invoice-costs.test.ts:152; ReceiptsPage.test.tsx:289 | ok |
| AC-10 | apps/api/src/receipts/invoice-recognition/recognition-note.ts:1; invoiceLines.ts:100-101 | recognition-note.test.ts:8; invoiceLines.test.ts:68 | ok |
| AC-11 | invoice-costs.ts:39-48 | invoice-costs.test.ts:175 | ok |
| AC-12 | invoice-recognition.service.ts:85 | invoice-recognition.service.test.ts:357; ReceiptsPage.test.tsx:363 (flaky, finding 2) | ok |
| AC-13 | recognition-response.ts:74; invoice-costs.ts:69 | recognition-response.test.ts:91; invoice-costs.test.ts:128 | ok |
| AC-14 | invoice-costs.ts:65-83, :50 | invoice-costs.test.ts:45 | ok |
| AC-15 | invoice-costs.ts:68-83 | invoice-costs.test.ts:55 | ok |
| AC-16 | invoice-costs.ts:72-76 | invoice-costs.test.ts:100 | ok |
| AC-17 | invoice-costs.ts:85; apps/web/src/utils/invoiceLines.ts:130; ReceiptsPage.tsx:134-153 | invoice-costs.test.ts:62; invoiceLines.test.ts:338; ReceiptsPage.test.tsx:504 | partly: removing a "Check"/"Not found" line does not hide the difference (finding 3) |
| AC-18 | invoiceLines.ts:26, :56 | invoiceLines.test.ts:115 | ok |
| AC-19 | invoiceLines.ts:69 | invoiceLines.test.ts:100 | ok |
| AC-20 | apps/api/src/receipts/invoice-recognition/line-matching.repository.ts:24, :55; apps/web/src/components/ReceiptLinesTable.tsx:57 | line-matching.int.test.ts:52; ReceiptLinesTable.test.tsx:77; invoiceLines.test.ts:89 | ok |
| AC-21 | line-matching.repository.ts:39, :77; line-matching.ts:25 | line-matching.int.test.ts:123; line-matching.test.ts:21; PendingInvoiceLines.test.tsx:93 | ok |
| AC-22 | line-matching.ts:28 | line-matching.int.test.ts:170; PendingInvoiceLines.test.tsx:126 | ok |
| AC-23 | line-matching.repository.ts:35; apps/web/src/components/PendingInvoiceLines.tsx:18 | line-matching.int.test.ts:199; PendingInvoiceLines.test.tsx:102; ReceiptsPage.test.tsx:416 | ok |
| AC-24 | line-matching.repository.ts:34; invoice-recognition.service.ts:103 | line-matching.int.test.ts:223 | ok |
| AC-25 | apps/web/src/utils/pendingProduct.ts:7; ReceiptsPage.tsx:214, :233 | pendingProduct.test.ts:11; ReceiptsPage.test.tsx:383; e2e/invoice-recognition.spec.ts:22 | ok |
| AC-26 | apps/api/src/products/type-translation.ts:17; apps/api/src/products/products.service.ts:152; pendingProduct.ts:18 | type-translation.test.ts:5; type-translation.int.test.ts:30; products.service.test.ts:179; products.dto.test.ts:94 | ok |
| AC-27 | ReceiptsPage.tsx:264, :289 | ReceiptsPage.test.tsx:458 | ok |
| AC-28 | apps/api/src/receipts/receipts.service.ts:73-88, :113, :242; apps/web/src/utils/receiptDraft.ts:101 | item-matches.int.test.ts:34-151; receipts.service.test.ts:266; receiptDraft.test.ts:115; ReceiptsPage.test.tsx:480 | ok |
| AC-29 | the memory is written only in receipts.service.ts:242 (from create/update) | invoice-recognition.int.test.ts:179 (recognize writes nothing); there is no AC-29 tag in the tests | ok |
| AC-30 | invoice-recognition.service.ts:49-55 | invoice-recognition.service.test.ts:328; ReceiptsPage.test.tsx:364 | ok |
| AC-31 | invoice-recognition.service.ts:56-59, :114-143 | invoice-recognition.service.test.ts:237; ReceiptsPage.test.tsx:365 (flaky, finding 2) | ok |
| AC-32 | RecognizeInvoiceModal.tsx:97 | RecognizeInvoiceModal.test.tsx:233 | ok |
| AC-33 | recognition-response.ts:92-108; system-instruction.ts:18 | recognition-response.test.ts:61; system-instruction.test.ts:9 | ok |
| AC-34 | apps/api/src/report-questions/gemini-client.ts:47; invoice-recognition.service.ts:119 | invoice-recognition.service.test.ts:222 | ok |
| AC-35 | invoice-recognition.service.ts:64-67 (no Prisma) | invoice-recognition.service.test.ts:369; invoice-recognition.int.test.ts:179; type-translation.int.test.ts:61 | ok |

## Previous findings
—

## New findings
1. [major] apps/web/src/pages/ReceiptsPage.tsx:172 and apps/api/src/receipts/invoice-recognition/invoice-recognition.dto.ts:65. If the delivery is left empty, the browser sends `delivery: ""` (RecognizeInvoiceModal.test.tsx:222 confirms it). The DTO puts in `'0'` only for a missing key and rejects `""` through `@Matches` (invoice-recognition.dto.test.ts:103 expects exactly this). So recognition without delivery always gets a 400 "Delivery must be a number…", and AC-3 ("optional, 0 by default") is not met in the real flow. The tests do not catch it: the page test has the delivery `12,5`, and the e2e intercepts the request. Fix: in `handleRecognizeSubmit` do not pass `delivery` when the field is empty (or send `'0'`), and add a page test that an empty delivery does not get into the request body as `""`.
2. [major] apps/web/src/pages/ReceiptsPage.test.tsx:378. The `it.each` test for AC-12/AC-30/AC-31 is flaky. `waitFor` waits only for `notifyError`, and `setRecognizing(false)` runs after it (ReceiptsPage.tsx:191-193). So `toBeEnabled()` sometimes sees the button still `loading`. The full `npm test` failed on the 422 case; of three repeated runs of the file one failed on the 503 case. Fix: move the `toBeEnabled()` check (and the other checks of the window state) inside `vi.waitFor` / `findBy…`.
3. [minor] apps/web/src/pages/ReceiptsPage.tsx:202. `handleRemovePending` removes a "Check"/"Not found" line, but does not call `hideDifference`. After that `invoiceDifference` compares an incomplete receipt with the `expectedTotal` of the whole invoice and shows the sum of the removed line as a "rounding difference". AC-17 and ux-flow say that removing a line hides the difference for good. Fix: in `handleRemovePending` wrap the change in `hideDifference` and add a test.

## Checks
npm run typecheck: ok · npm test: fail (api 1407 passed, mcp 15 passed, web 830 passed / 1 failed: ReceiptsPage.test.tsx:378, flaky, 1 of 3 repeated runs of the file failed) · npm run test:int -w api: 220 passed

Tasks: T-01…T-18 are marked [x], each has its own commit (plus a separate 77e161a without a task number, described in T-17).

## Verdict: changes requested

## Iteration 2 (2026-12-12, 7538b2a)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | no changes since iteration 1 | no changes | ok |
| AC-2 | no changes | no changes | ok |
| AC-3 | apps/web/src/pages/ReceiptsPage.tsx:171-174; apps/api/src/receipts/invoice-recognition/invoice-recognition.dto.ts:65 | apps/web/src/pages/ReceiptsPage.test.tsx:385; RecognizeInvoiceModal.test.tsx:53; invoiceLines.test.ts:68 | ok |
| AC-4 … AC-11 | no changes | no changes | ok |
| AC-12 | invoice-recognition.service.ts:85 | invoice-recognition.service.test.ts:357; ReceiptsPage.test.tsx:362 (stable) | ok |
| AC-13 … AC-16 | no changes | no changes | ok |
| AC-17 | invoice-costs.ts:85; invoiceLines.ts:130; ReceiptsPage.tsx:134-153, :205 | invoice-costs.test.ts:62; invoiceLines.test.ts:338; ReceiptsPage.test.tsx:554 | ok |
| AC-18 … AC-29 | no changes | no changes | ok |
| AC-30 | invoice-recognition.service.ts:49-55 | invoice-recognition.service.test.ts:328; ReceiptsPage.test.tsx:362 | ok |
| AC-31 | invoice-recognition.service.ts:56-59, :114-143 | invoice-recognition.service.test.ts:237; ReceiptsPage.test.tsx:362 (stable) | ok |
| AC-32 … AC-35 | no changes | no changes | ok |

## Previous findings
- [1.1] fixed: e758f9a. `handleRecognizeSubmit` adds `delivery` to the body only when the field is not empty (ReceiptsPage.tsx:171-174). Then the DTO puts in `'0'` for the missing key. The page test ReceiptsPage.test.tsx:385 checks that the body has no `delivery` key.
- [1.2] fixed: 6e19f21. The checks of the window state (the fields, `toBeEnabled()`) are moved inside `vi.waitFor` (ReceiptsPage.test.tsx:374-380). The file passed 5 runs in a row (29/29 every time) and the full `npm test`.
- [1.3] fixed: 7538b2a. `handleRemovePending` wraps `removePendingLine` in `hideDifference` (ReceiptsPage.tsx:205). A new test ReceiptsPage.test.tsx:554: first the difference is visible, after "Remove" it disappears.

## New findings
—

## Checks
npm run typecheck: ok · npm test: api 1407 passed, mcp 15 passed, web 833 passed · npm run test:int -w api: 220 passed

Tasks: T-01…T-21 are marked [x], each has its own commit (T-19 e758f9a, T-20 6e19f21, T-21 7538b2a).

## Verdict: approve
