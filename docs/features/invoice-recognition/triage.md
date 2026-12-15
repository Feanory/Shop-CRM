# Triage: Supplier invoice recognition

Date: 2026-12-03, updated 2026-12-11 · Branch: `feature/invoice-recognition`

## Task
Now the owner finds and types every receipt line by hand. We need the owner to take a photo or upload a PDF of an invoice, AI to recognise the supplier, the invoice number and date and the lines (product, quantity, purchase price), and the receipt form to fill itself in. Products are matched with the catalog, the ones not found are marked. The owner checks and corrects the lines; nothing is written to the DB until they save the draft. Posting a receipt stays manual, as now.

Change from 2026-12-03: the plan then was the Claude API. Now the project already has Gemini (`report-questions/`), so we take it: the same key and client.

## What it touches (from scout)
- **Receipts, API:** `apps/api/src/receipts/receipts.controller.ts:7` — all routes are owner only (`@Roles('OWNER')`). Creating a draft, `POST /api/receipts` (`:23`, `receipts.service.ts:64-76`), takes `{ supplierId, invoiceNumber, note, items: [{ productId, quantity, unitCost, retailPrice }] }` and does not change stock. Saving and posting (`postWithin`, `:145-192`) need no changes.
- **Model:** `Receipt` (`schema.prisma:92-108`) has `invoiceNumber`, but no invoice date; `ReceiptItem` (`:110-123`) — `quantity Int`, `unitCost Decimal(10,2)`. /spec will decide whether new fields are needed (the invoice date, remembered matches for a supplier).
- **Receipt form, web:** `apps/web/src/pages/ReceiptsPage.tsx:43` (an unsaved draft lives in the page state), `components/ReceiptEditor.tsx:28`, `components/ReceiptLinesTable.tsx:26`, `utils/receiptDraft.ts` (`addLine :10`, `receiptToDraft :68`, `toSaveRequest :81`). The recognised lines go into this same unsaved draft, so the requirement "no write without confirmation" is met naturally.
- **Gemini:** `report-questions/gemini-client.ts` (Interactions API, `store: false`, the key in a header, only the status and the error code are logged), `gemini-config.ts` (`GEMINI_API_KEY`, `GEMINI_MODEL`), `model-fallback.ts` (a fallback model on 429/5xx), a timeout of 60 s (`report-questions.service.ts:13`). The input is text only for now (`interaction-steps.ts:6`); nobody has sent images and PDFs yet. There is no rate limit of our own.
- **File upload:** the project has none, neither in the API nor in the web. Nest accepts JSON up to 100 KB (no limit is set in `main.ts`); nginx lets through up to 20 MB and waits 120 s (`apps/web/nginx/default.conf:30-31`). A request must carry `X-Requested-With: crm` (`auth/csrf.guard.ts:23`). There is no Dropzone/FileInput component in the web yet.
- **Matching with products:** search by a substring in the name, brand and SKU (`products/product-search.ts:34-72`) and by an exact barcode (`products.service.ts:143`). There is no fuzzy search (trigram); the schema has no supplier product codes.
- **Personal data:** `scrub.ts` removes only phones and emails in the digital format. The invoice text, the supplier name and the Gemini response must not get into error messages and logs.
- **The first "AI suggests — a person confirms":** until now AI in the CRM only read (`ai-tools.ts`, `SELECT` only). This feature is the first case when an AI result leads to a write, so the boundary must be fixed in the contracts.

## Path: hard
Reason: it changes an external integration (Gemini gets images and PDFs, a new type of request) and for the first time leads an AI result to a DB write. A migration is possible (the invoice date, supplier matches) — /spec will decide.

## Handoff
Next: /spec invoice-recognition. Questions for the interview:
- which invoices arrive (printed, handwritten, PDF, photos, several pages) and whether they have barcodes or SKUs;
- what to do with a line that has no product (skip it, create a product, choose by hand);
- whether to remember the match "name in the invoice → product" for a supplier;
- whether to store the invoice file itself.

`docs/architecture-map.md` is behind: 31 commits in `apps/` after `4ecfb0d`, the map has no modules `report-questions/` and `error-tracking/`.
