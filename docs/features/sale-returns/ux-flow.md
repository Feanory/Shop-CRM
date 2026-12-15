# UX flow: Sale returns

## Screens
| Screen | Where | Components |
|---|---|---|
| Sales: the day's list | `src/pages/SalesPage.tsx` (a new "Sales" tab in `App.tsx`, the icon `IconReceipt`, between "Till" and "Products") | `TextInput type="date"` (the date, today by default), `TextInput` + `Button` "Find" (search by number), new `SalesTable`, `LoadingOverlay` |
| Sale card | the same place, instead of the list (as in `ReceiptsPage`: the "← Back to the list" button) | new `SaleCard`: a header with the number, date, payment, fiscal status and a return status `Badge`; the table of lines; the list of returns; the "Return" button |
| Return form | a `Modal` over the card | new `ReturnForm`: a `NumberInput` per line (from 0 to "left"), the "Return all" button, a comment `Textarea` (`maxLength={500}`), the sum to pay out, the refund method (text only), the "Confirm" button |
| Reports | `src/pages/reports/SalesReport.tsx` | `SalesSummary` gets a "Returns" card |
| Movement log | `MovementsTable` (the "Stock movements" report and the product card) | in the "Comment" column — "Sale #101" before the comment, if the movement has a `saleId` (AC-4) |

New components are presentational: data through props, events through callbacks. The page makes requests through the new `src/api/sales.ts` (`getSales(date)`, `getSale(id)`, `createSaleReturn(id, request)`).

## Flow
```mermaid
flowchart LR
  nav[Sales tab] --> list[List of the day's sales]
  list -->|change the date| list
  list -->|search by #| found{Is there a sale?}
  found -->|yes| card[Sale card]
  found -->|no| err1[notifyError 'Sale #N not found']
  list -->|click on a row| card
  card -->|returnable = false| ro[View only]
  card -->|'Return'| form[ReturnForm in a Modal]
  form -->|'Return all'| form
  form -->|'Confirm'| post[POST /sales/:id/returns]
  post -->|201| ok[notifySuccess, the card reloads]
  post -->|error| err2[notifyError with the server text, the form stays open]
```

## Behaviour
- **List** (AC-1, AC-13): the columns "№", "Time", "Total", "Payment", "Source" (Till / Import / Horoshop), "Returns" (`Badge`: nothing / "Partly returned" / "Fully returned"). Newest first. A row opens the card.
- **Search** (AC-2): the field accepts only digits. "Find" or Enter calls `GET /sales/:id` and opens the card; the date does not change.
- **Card** (AC-3, AC-10, AC-13, AC-15):
  - line columns: "Product", "Sold / Returned", "Price", "Discount", "Total";
  - below the table — "Returns": date, sum, method, fiscal status (`fiscalStatusLabel`), comment;
  - the "Return" button is there only when `returnable`; for `FULL` there is a `Badge` "Fully returned" instead.
- **Form** (AC-9 – AC-12, AC-18):
  - every field is an integer from 0 to `quantity − returnedQuantity`; lines that are already returned in full are shown disabled;
  - "Return all" sets every field to its maximum;
  - the sum to pay out is recalculated on every change by the AC-5 rule. The calculation in the web is only for display: in whole kopecks, in the new `utils/returnAmount.ts`. The server calculates by itself, and the message shows its sum;
  - "Refund method: Card" (or "Cash") — from the sale, not editable;
  - "Confirm" is disabled while all fields are 0 or a request is running;
  - only the lines with a quantity > 0 go into the request.
- **After success** (AC-4, AC-19, AC-20): the `Modal` closes, the card reloads (`GET /sales/:id`), the day's list too.
  - `fiscalStatus` ≠ `FAILED`: `notifySuccess("Return of 300.00 UAH completed")`;
  - `fiscalStatus` = `FAILED`: `notifySuccess("Return of 300.00 UAH completed. The return receipt was not fiscalized")`.
- **Reports** (AC-21 – AC-23):
  - `SalesSummary`: "Revenue" (already net), a new card "Returns", "Receipts";
  - "Average receipt" is calculated from sales without returns: `(revenue + returns) / receipts`, so that returns of old sales do not look like cheaper sales (approved by the owner on 2026-11-30);
  - the tables by day and by group do not change, because negative rows come from the server; the markup already shows "—" when the cost is ≤ 0.

## States
- Loading: `LoadingOverlay` on the list and the card; the "Confirm" button with `loading`.
- Empty: "No sales on this day" (`emptyText` in the `ReportTable` style).
- Error: `notifyError(error)` with the server text (all texts are in [contracts.md](contracts.md)).
- Success: `notifySuccess(...)`, as above.

## Handoff
3 new components (`SalesTable`, `SaleCard`, `ReturnForm`), 1 new page, 1 new utility, a change in `SalesSummary`. There are no suitable components in the inventory; `ReportTable` does not fit the list, because a click on a row is needed.
