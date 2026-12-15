# UX flow: Supplier invoice recognition

## Screens
| Screen | Where (`src/pages/...`) | Components (from design-system.md) |
|---|---|---|
| Receipt (new or a draft) | `ReceiptsPage.tsx` | `ReceiptEditor` (+ the "Recognise invoice" button), `ReceiptLinesTable` (the "From memory" badge), new `PendingInvoiceLines`, `Text` with the rounding difference |
| "Recognise invoice" window | new `RecognizeInvoiceModal` | `Modal`, `Select` (supplier), `TextInput` (rate, delivery — text, to accept a comma), `FileInput` (`multiple`, `accept`), `Button` with `loading` |
| "New product" window from a line | the existing `Modal` + `ProductForm` | `ProductForm` with `initialValues` (name, brand, purchase price) |

## Flow
```mermaid
flowchart TD
  empty[Receipt without lines] -->|Recognise invoice| modal[Window: supplier, rate, delivery, files]
  modal -->|Cancel / close, even during processing| empty
  modal -->|Recognise: field errors| modal
  modal -->|Recognise| wait[Processing up to 90 s, the button is loading]
  wait -->|422 / 502 / 503| modal
  wait -->|200| draft[Receipt: From memory lines in the table, Check and Not found separately]
  draft -->|Confirm / choose an option / find by search| draft
  draft -->|Create product| product[Product form with filled-in fields]
  product -->|Save the product| draft
  draft -->|Remove a line| draft
  draft -->|Save, there are Check/Not found| draft
  draft -->|Save, all confirmed| saved[Draft saved, memory written]
```

## Details
- **The "Recognise invoice" button** (`IconFileInvoice`) is in `ReceiptEditor` next to the ways to add a product. It is visible when the receipt is not posted and `lines` and `pendingLines` are empty (AC-1). A new prop `onRecognize?: () => void`; without the prop there is no button.
- **The window.** Fields with `useForm`, rules from `utils/invoiceForm.ts`; errors at the fields (AC-4), the file error at `FileInput` (AC-5). Suppliers — only active, from the draft by default (AC-3). During processing the fields and the button are disabled, the button shows `loading` (AC-32). Closing during processing calls `abort()`; a response that comes later is ignored (AC-6).
- **After `200`** (`utils/invoiceLines.ts`):
  - the draft's `supplierId` ← the supplier from the window; `invoiceNumber` ← `invoiceNumber` if the field is empty; `note` ← `note` if the field is empty (AC-3, AC-10);
  - `memory` lines → straight into `lines` (with `itemNos`, `fromMemory: true`, `retailPrice: ''`), the same products are merged (AC-18, AC-19, AC-20);
  - `check` and `notFound` lines → `pendingLines` (AC-21…AC-23);
  - `recognition` ← `{ expectedTotal, differenceVisible: true }`;
  - every warning from `warnings` — `notifyWarning(text)` (yellow, disappears after 15 s), the window closes.
- **`PendingInvoiceLines`** — a table above `ReceiptLinesTable`, visible while there are lines. Columns: the name from the invoice ("Mahogany Teakwood · PocketBac Hand Sanitizer · Item No 028004921"), quantity, purchase price, status (`Badge` "Check" yellow / "Not found" red), actions:
  - `check` with one product: its name and the "Confirm" button;
  - for all: one searchable `Select` (an autocomplete, the list opens over the page instead of taking space in the table) with the placeholder "Another product…". While the field is empty, the list has the options from `candidates` (for `check` with several matches, AC-22); when the owner types — the product search results for **this** line. A choice → the line moves to `lines`. The line search is separate from the receipt's general "Find a product" field: the text is not duplicated, there is no second block of results (the owner's finding from the manual check, 2026-12-12);
  - "Create product" (only `notFound`), "Remove".
  Confirming or choosing moves the line to `lines` with merging (AC-18).
- **"Create product"** opens the existing "New product" modal with `initialValues`: the name `${typeUk} ${scent}` (or what was read), the brand `brand`, the purchase price `unitCost` (AC-25). `createProduct` gets `invoiceLine: { type, scent }` if both were read (AC-26). After saving, the product becomes the product of **this** line, not a new line with quantity 1; the line moves to `lines` with merging.
- **Rounding difference** (`Text c="dimmed"` below the table): "Difference from the invoice due to rounding: 0.12 UAH", calculated in kopecks from `expectedTotal`. Visible when `differenceVisible`, all lines (`lines` and `pendingLines`) have a quantity and a price and the difference ≠ 0 (AC-17). Changing a quantity or a price by hand, adding or removing a line sets `differenceVisible: false`; confirming, choosing, creating a product and merging do not.
- **"Save draft" and "Post":** both buttons save through `saveDraft`. If `pendingLines` is not empty — `notifyError('Confirm the products in the lines marked "Check" and "Not found"')`, no request, and for "Post" even the confirmation window does not open (AC-27). The check is in `saveDraft` before `draftProblem`, so lines cannot silently disappear from a posted receipt. Otherwise — as now, plus `itemMatches` from the lines' `itemNos` (AC-28).
- **After saving** the draft is rebuilt from the server response, as now: `recognition`, `itemNos` and `fromMemory` disappear, that is, the difference row and the "From memory" badge are visible only until the first save. The memory is already written, so nothing is lost.
- **In `PendingInvoiceLines` the quantity and the price are not edited:** a line first gets a product and moves to `lines`, where the fields are edited as now (including the empty ones from AC-13).

## States
- Processing: the "Recognise" button with `loading`, the window fields are disabled.
- Empty: `PendingInvoiceLines` is not shown when there are no lines.
- Error: `notifyError(error)` with the API text (AC-12, AC-30, AC-31); the window stays open with the files.
- Warning: `notifyWarning(...)` — a new function in `utils/notify.ts` (yellow, closes by itself after 15 s or with the cross; a permanent notification covered the "Save draft" button, the owner's decision of 2026-12-12).
- Recognition success: `notifySuccess('Lines recognised: 16')`. Saving the receipt — the existing message.

## Handoff
New components `RecognizeInvoiceModal`, `PendingInvoiceLines`; a new function `notifyWarning`; `ReceiptEditor` gets `onRecognize`. After the implementation add them to `docs/design-system.md`.
