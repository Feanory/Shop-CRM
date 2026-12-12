# ADR 0007: Invoice recognition with Gemini

- **Status:** accepted (contracts approved by the owner 2026-12-12)
- **Date:** 2026-12-12
- **Feature:** [docs/features/invoice-recognition](../features/invoice-recognition/spec.md)

## Context
The owner buys from the Bath & Body Works website and gets order confirmations as emails with 15–30 lines in US dollars. Entering them into a goods receipt by hand is slow and error-prone. The CRM already calls Gemini for report questions ([ADR 0005](0005-report-questions-ai.md)). That feature reads data and never writes, and it keeps cost data out of every request. Invoice recognition differs in three ways:
- it sends images that contain purchase prices and the recipient's name and US address;
- its result leads to database writes;
- it is the first upload in the CRM.

## Options
1. **Provider.** Gemini through the existing client and key, or the Claude API (the plan of the postponed triage of 2026-12-03, needing a new key and a paid account).
2. **How files reach Gemini.** Inline base64 in the request, or the Files API (Google keeps uploaded files for 48 hours).
3. **How files reach the API.** Multipart (`multer`), or JSON with base64 and a larger body limit only on this route.
4. **Who does the money math.** The model (asked for prices in hryvnias), or the CRM (the model only reads the numbers as printed).
5. **What may be written.** The model's result saved directly as a draft, or returned to the browser and saved only by the owner.

## Decision
- Gemini, through `GeminiClient` from `report-questions/`, same key and models, `store: false`, structured JSON output with a schema.
- Files inline in the request, at most 10 MB of files (about 13.4 MB as base64, under the 20 MB request limit given in Google's docs). No Files API, so nothing is kept on Google's side beyond the request.
- JSON with base64 from the browser, a `json({ limit: '14mb' })` parser mounted only on `POST /api/receipts/recognize`; the global 100 KB limit stays. It needs no new dependency and follows the error-tracking intake route.
- The CRM does all money math in `Decimal`: exchange rate, delivery split, rounding. The model returns quantities and line sums as printed.
- **AI proposes, the person confirms.** The recognition route never writes. Its response fills the unsaved draft in the browser. Rows are written only when the owner presses «Зберегти» (receipt and item matches, in one transaction) or «Створити товар» (the product and the type translation). Rows that need a decision cannot be saved until the owner decides. This is the pattern for future AI features that lead to writes.
- The server builds the response from an allow-list of schema fields, so the recipient's name and address never leave the request to Gemini.

## Consequences
- **Purchase prices and the recipient's name and address go to Google.** This is a change from ADR 0005, which kept cost data out of Gemini. On the free tier Google may use request data to improve its products, and people may review it. The owner accepted sending the address in the spec interview (2026-12-11). Purchase prices are accepted when these contracts are approved. Moving to the paid tier only needs billing on the same key.
- Two new tables: `SupplierItemMatch` (per supplier) and `ProductTypeTranslation` (shared by all suppliers).
- The request and response shapes for images, PDF and structured output come from Google's docs and are not yet checked with a real key. HEIC support is unclear in the docs. An early live-check task confirms them on the owner's sample screenshots before any UI work.
- A 90 s timeout covers both models, so a slow free tier fails with a clear message instead of an nginx 504.
- The recognition quality depends on the model. The owner checks every row before saving, and rows matched only by name stay marked «Перевірте» until confirmed.

## Rolling back
Remove the «Розпізнати накладну» button and the route; receipts work as before. The two tables can stay (nothing reads them without the feature) or be dropped by a migration. The `itemMatches` and `invoiceLine` request fields are optional, so older clients are not affected.
