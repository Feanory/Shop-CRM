# Contracts: Sale returns

The decisions about the data model and accounting are in [ADR 0002](../../adr/0002-sale-returns.md). The server returns the error messages that a user sees in Ukrainian (`notifyError` shows them); they are quoted here in English.

## DB schema (Prisma)

### New models
```prisma
/// One return of goods from a POS sale. Money is refunded the way the sale was paid.
model SaleReturn {
  id            Int              @id @default(autoincrement())
  sale          Sale             @relation(fields: [saleId], references: [id])
  saleId        Int
  /// refund: sum of item amounts
  total         Decimal          @db.Decimal(10, 2)
  /// copied from the sale (AC-9)
  paymentMethod PaymentMethod
  comment       String?          @db.VarChar(500)
  fiscalStatus  FiscalStatus     @default(PENDING)
  fiscalId      String?
  createdAt     DateTime         @default(now())
  items         SaleReturnItem[]
  movements     StockMovement[]

  @@index([createdAt])
  @@index([saleId])
}

model SaleReturnItem {
  id         Int        @id @default(autoincrement())
  saleReturn SaleReturn @relation(fields: [returnId], references: [id], onDelete: Cascade)
  returnId   Int
  saleItem   SaleItem   @relation(fields: [saleItemId], references: [id])
  saleItemId Int
  quantity   Int
  /// refund for this line, by the cumulative rule (AC-5)
  amount     Decimal    @db.Decimal(10, 2)
  /// copied from SaleItem.unitCost, so reports reverse cost without a join (AC-21)
  unitCost   Decimal    @db.Decimal(10, 2)

  @@index([saleItemId])
}
```

### Changes in existing models
- `SaleItem.returnedQuantity Int @default(0)` — how many pieces of the line were already returned. Always `0 ≤ returnedQuantity ≤ quantity`. There is also a `CHECK` constraint in the migration (AC-10, AC-14).
- `SaleItem.returnItems SaleReturnItem[]`, `Sale.returns SaleReturn[]` — back relations.
- `StockMovement.returnId Int?` + the relation `saleReturn SaleReturn?`. A return movement has `type = RETURN`, `quantity = +q`, `saleId` (the link to the sale, AC-4), `returnId`, `unitCost` = `SaleItem.unitCost`, `note` = the return comment (AC-18).

### Migration `<timestamp>_sale_returns`
- Creates the tables `SaleReturn`, `SaleReturnItem` with indexes.
- Adds `SaleItem.returnedQuantity` (existing rows get `0`) and `CHECK ("returnedQuantity" >= 0 AND "returnedQuantity" <= quantity)`.
- Adds `StockMovement.returnId` (existing rows get `NULL`) with an index and a foreign key.
- Existing data does not change. Rollback: drop two tables and two columns.

## API

### `GET /api/sales?date=YYYY-MM-DD` (AC-1, AC-13)
All sales of one store day (Europe/Kyiv), newest first, without a limit on the number. Without `date` it returns today's. The parameters `from`/`to` are removed: nobody uses them.

Response `200`: `SaleListItem[]`
```json
[
  {
    "id": 102,
    "createdAt": "2026-12-01T10:40:00.000Z",
    "source": "POS",
    "total": "300.00",
    "paymentMethod": "CARD",
    "returnStatus": "NONE"
  }
]
```
`returnStatus`: `NONE` — nothing is returned; `PARTIAL` — a part; `FULL` — all pieces of all lines.
Errors: `400` "Date must be in YYYY-MM-DD format".

### `GET /api/sales/:id` (AC-2, AC-3, AC-10, AC-13, AC-15)
Response `200`: `SaleDetail`
```json
{
  "id": 101,
  "createdAt": "2026-12-01T08:15:00.000Z",
  "source": "POS",
  "subtotal": "750.00",
  "discount": "10.00",
  "total": "740.00",
  "paymentMethod": "CARD",
  "fiscalStatus": "SKIPPED",
  "fiscalId": null,
  "customerPhone": null,
  "returnStatus": "PARTIAL",
  "returnable": true,
  "items": [
    {
      "id": 501,
      "productId": 7,
      "productName": "Шампунь",
      "sku": "SH-01",
      "quantity": 3,
      "returnedQuantity": 1,
      "price": "150.00",
      "discount": "10.00",
      "amount": "440.00"
    }
  ],
  "returns": [
    {
      "id": 12,
      "saleId": 101,
      "createdAt": "2026-12-03T09:00:00.000Z",
      "total": "146.67",
      "paymentMethod": "CARD",
      "fiscalStatus": "SKIPPED",
      "fiscalId": null,
      "comment": "Алергія",
      "items": [{ "saleItemId": 501, "productName": "Шампунь", "quantity": 1, "amount": "146.67" }]
    }
  ]
}
```
- a line's `amount` = `price × quantity − discount` (the line sum S).
- `returnable` = `source = POS` and `returnStatus ≠ FULL`. The web shows the "Return" button only when it is `true` (AC-13, AC-15).
- `returns` — from older to newer.

Errors: `404` "Sale #999 not found" (AC-2); `400` for a non-numeric id (the standard `ParseIntPipe`).

### `POST /api/sales/:id/returns` (AC-4 – AC-20)
Request: `CreateSaleReturnRequest`
```json
{ "items": [{ "saleItemId": 501, "quantity": 1 }], "comment": "Алергія" }
```
Server steps:
1. Validate the request. The DTO only lets the fields through (`@Allow()` on `items` and `comment`, so that `whitelist` does not drop them). The request shape checks (rows 1–4 of the table below) are done by the pure function `apps/api/src/sales/return-request.ts` before any DB access. It throws a `BadRequestException` with **one** message string. The global `ValidationPipe` is not touched: for another error it would return an array of messages. Extra cases that are not in the spec also get user-facing texts:
   - `saleItemId` is not an integer → "This line is not from this sale";
   - `comment` is not a string → "Comment: up to 500 characters".
   A non-numeric `:id` stays a standard `ParseIntPipe` error: the web does not send such a request.
2. In one transaction lock the sale lines (`SELECT ... FOR UPDATE`), check what is left, calculate the sums, create `SaleReturn` and `SaleReturnItem`, increase `returnedQuantity` and `Product.stock`, and write the `RETURN` movements.
3. After the commit — fiscalization with the new method `FiscalService.fiscalizeReturn({ id })`. It returns the same `FiscalResult`: `SKIPPED` without `CHECKBOX_LICENSE_KEY`, and an exception means `FAILED` (AC-19, AC-20).

The sum of a return line (AC-5, AC-6, AC-8): `round(S × (r + q) / n) − round(S × r / n)`, where r is `returnedQuantity` before this return. Rounding to a kopeck, half up, only `Decimal`. The helper is `apps/api/src/sales/return-amount.ts`.

Response `201`: `SaleReturn`, the same format as an element of `returns` in the card. A PRRO failure gives no error: the response is `201` with `fiscalStatus: "FAILED"` (AC-20). Without Checkbox — `"SKIPPED"` (AC-19).

Notation: q — the quantity in the request; n — `SaleItem.quantity` (sold); r — `SaleItem.returnedQuantity` (returned before, after `FOR UPDATE`). The checks go from top to bottom, the first one that fails is returned. Rows 1–4 are stage 1 (the request shape, without the DB). Rows 5–9 are stage 2 (in the transaction: the sale, its lines, what is left after `FOR UPDATE`). So an empty request for an imported or non-existent sale gets "Choose at least one line".

| # | Status | Message | When | AC |
|---|---|---|---|---|
| 1 | `400` | "Choose at least one line" | `items` is empty or missing | AC-11 |
| 2 | `400` | "Quantity must be a whole number from 1" | `quantity` is not an integer or < 1 | AC-12 |
| 3 | `400` | "This line is repeated" | one `saleItemId` twice | AC-12 |
| 4 | `400` | "Comment: up to 500 characters" | `comment` is longer | AC-18 |
| 5 | `404` | "Sale #N not found" | there is no such sale | AC-2 |
| 6 | `400` | "Only till sales can be returned" | `source` ≠ `POS` | AC-15 |
| 7 | `400` | "This line is not from this sale" | `saleItemId` does not belong to the sale | AC-12 |
| 8 | `409` | '"X" has already been fully returned' | n − r = 0 | AC-10, AC-14 |
| 9 | `409` | 'You can return at most N pcs of "X"' (N = n − r) | q > n − r > 0 | AC-10 |

On any error nothing is written. The fiscal status of the sale, an archived product and a zero sum are not obstacles (AC-8, AC-16, AC-17).

### `GET /api/reports/summary` (AC-23, AC-24)
A new field `returns`, a changed meaning of `revenue` and `topProducts`. Returns count by `SaleReturn.createdAt` within the period.
```json
{
  "from": "...", "to": "...",
  "revenue": "150.00",
  "returns": "150.00",
  "receipts": 1,
  "topProducts": [{ "productId": 7, "name": "Крем", "quantity": 1 }]
}
```
- `revenue` = Σ `Sale.total` for the period − Σ `SaleReturn.total` for the period. Now always a string; it could be the number `0` before.
- `returns` = Σ `SaleReturn.total` for the period, a string.
- `receipts` — sales only.
- `topProducts.quantity` = sold in the period − returned in the period. Rows with a result ≤ 0 are dropped, then the top 10.

### `GET /api/reports/sales-by-day` (AC-21)
The same columns. Each day = the day's sales + the day's returns:
- `receipts` — sales only;
- `discount` — sales only;
- `revenue` −= Σ `SaleReturn.total`;
- `cost` −= Σ `SaleReturnItem.unitCost × quantity`;
- `profit` = `revenue − cost`.

A day with only returns appears too (`receipts: 0`, `discount: "0.00"`).

### `GET /api/reports/sales-by-group` (AC-22)
The same columns. Return rows are added to the group of their product:
- `quantity` −= q;
- `discount` does not change;
- `revenue` −= `amount`;
- `cost` −= `unitCost × q`.

Negative values are shown as is.

### `GET /api/reports/movements` (AC-4, AC-18)
The API does not change: a movement already returns `saleId` and `note`. The web changes:
- the type `MovementWithProduct` (`apps/web/src/types/reports.ts`) gets `saleId: number | null`;
- `MovementsTable` shows "Sale #101" in the "Comment" column before the `note` text when there is a `saleId` (for both sales and returns);
- `MovementRow` gets `saleId?`.

### Unchanged
`GET /api/reports/discounts`, `GET /api/reports/dead-stock` — out of scope.

### MCP
`sales_summary` calculates nothing itself, it takes `/reports/summary` (AC-24). Only the description changes: "Net revenue (after returns), returns total, receipt count and top products for a period…".

## Shared types (`packages/shared`)
```ts
export type SaleSource = 'POS' | 'HOROSHOP' | 'IMPORT';
export type ReturnStatus = 'NONE' | 'PARTIAL' | 'FULL';

export interface SaleListItem {
  id: number; createdAt: string; source: SaleSource; total: string;
  paymentMethod: PaymentMethod; returnStatus: ReturnStatus;
}

export interface SaleDetailItem {
  id: number; productId: number; productName: string; sku: string;
  quantity: number; returnedQuantity: number;
  price: string; discount: string; amount: string;
}

export interface SaleReturnItem { saleItemId: number; productName: string; quantity: number; amount: string; }

export interface SaleReturn {
  id: number; saleId: number; createdAt: string; total: string;
  paymentMethod: PaymentMethod; fiscalStatus: FiscalStatus; fiscalId: string | null;
  comment: string | null; items: SaleReturnItem[];
}

export interface SaleDetail {
  id: number; createdAt: string; source: SaleSource;
  subtotal: string; discount: string; total: string;
  paymentMethod: PaymentMethod; fiscalStatus: FiscalStatus; fiscalId: string | null;
  customerPhone: string | null; returnStatus: ReturnStatus; returnable: boolean;
  items: SaleDetailItem[]; returns: SaleReturn[];
}

export interface CreateSaleReturnRequest {
  items: { saleItemId: number; quantity: number }[];
  comment?: string;
}
```
- `StockMovement` (an existing type) gets `returnId: number | null`.
- The `Summary` type in the web (`apps/web/src/types/reports.ts`) gets `returns: string`, and `revenue` becomes `string`.

## Criteria coverage
| AC | Where |
|---|---|
| 1, 13 | `GET /api/sales?date`, `returnStatus` |
| 2, 3 | `GET /api/sales/:id` |
| 4–12, 14–18 | `POST /api/sales/:id/returns`, `return-request.ts`, `return-amount.ts`, `SaleItem.returnedQuantity` + `FOR UPDATE`, `StockMovement.returnId/note`; the movement log shows "Sale #N" (AC-4) |
| 19, 20 | fiscalization of a return after the commit, `SaleReturn.fiscalStatus` |
| 21 | `sales-by-day` |
| 22 | `sales-by-group` |
| 23 | `summary.returns`, `revenue`, `topProducts` |
| 24 | MCP `sales_summary` through `summary` |
| 9, 10, 11, 13, 15, 18 (the UI part) | [ux-flow.md](ux-flow.md) |

## Handoff
3 sales endpoints (1 new, 2 changed), 3 changed reports, the migration `sale_returns`, ADR 0002. Next: `/tasks sale-returns` after approval.
