# Контракти: Повернення товару

Рішення про модель даних і облік — у [ADR 0002](../../adr/0002-sale-returns.md). Повідомлення про помилки, які бачить користувач, сервер віддає українською (їх показує `notifyError`).

## Схема БД (Prisma)

### Нові моделі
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

### Зміни в наявних моделях
- `SaleItem.returnedQuantity Int @default(0)` — скільки штук позиції вже повернено. Завжди `0 ≤ returnedQuantity ≤ quantity`. Є також `CHECK`-обмеження в міграції (AC-10, AC-14).
- `SaleItem.returnItems SaleReturnItem[]`, `Sale.returns SaleReturn[]` — зворотні зв'язки.
- `StockMovement.returnId Int?` + зв'язок `saleReturn SaleReturn?`. Рух повернення має `type = RETURN`, `quantity = +q`, `saleId` (посилання на чек, AC-4), `returnId`, `unitCost` = `SaleItem.unitCost`, `note` = коментар повернення (AC-18).

### Міграція `<timestamp>_sale_returns`
- Створює таблиці `SaleReturn`, `SaleReturnItem` з індексами.
- Додає `SaleItem.returnedQuantity` (наявні рядки отримують `0`) і `CHECK ("returnedQuantity" >= 0 AND "returnedQuantity" <= quantity)`.
- Додає `StockMovement.returnId` (наявні рядки — `NULL`) з індексом і зовнішнім ключем.
- Наявні дані не змінюються. Відкат: видалити дві таблиці та дві колонки.

## API

### `GET /api/sales?date=YYYY-MM-DD` (AC-1, AC-13)
Усі чеки одного дня магазину (Europe/Kyiv), новіші зверху, без обмеження кількості. Без `date` повертає сьогоднішні. Параметри `from`/`to` прибираються: їх ніхто не використовує.

Відповідь `200`: `SaleListItem[]`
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
`returnStatus`: `NONE` — нічого не повернено; `PARTIAL` — частину; `FULL` — усі штуки всіх позицій.
Помилки: `400` «Дата має бути у форматі РРРР-ММ-ДД».

### `GET /api/sales/:id` (AC-2, AC-3, AC-10, AC-13, AC-15)
Відповідь `200`: `SaleDetail`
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
- `amount` позиції = `price × quantity − discount` (сума позиції S).
- `returnable` = `source = POS` і `returnStatus ≠ FULL`. Веб показує кнопку «Повернення» лише коли воно `true` (AC-13, AC-15).
- `returns` — від старіших до новіших.

Помилки: `404` «Чек №999 не знайдено» (AC-2); `400` на нечисловий id (стандартний `ParseIntPipe`).

### `POST /api/sales/:id/returns` (AC-4 – AC-20)
Запит: `CreateSaleReturnRequest`
```json
{ "items": [{ "saleItemId": 501, "quantity": 1 }], "comment": "Алергія" }
```
Кроки сервера:
1. Перевірити запит. DTO лише пропускає поля (`@Allow()` на `items` і `comment`, щоб `whitelist` їх не відкинув). Перевірки форми запиту (рядки 1–4 таблиці нижче) робить чиста функція `apps/api/src/sales/return-request.ts` ще до звернення до БД. Вона кидає `BadRequestException` з **одним** рядком-повідомленням. Глобальний `ValidationPipe` не чіпаємо: на іншу помилку він віддав би масив повідомлень. Додаткові випадки, яких немає у spec, теж отримують українські тексти:
   - `saleItemId` не ціле → «Позиція не з цього чека»;
   - `comment` не рядок → «Коментар — до 500 символів».
   Нечисловий `:id` лишається стандартною помилкою `ParseIntPipe`: веб такого не надсилає.
2. В одній транзакції заблокувати позиції чека (`SELECT ... FOR UPDATE`), перевірити залишки, порахувати суми, створити `SaleReturn` і `SaleReturnItem`, збільшити `returnedQuantity`, `Product.stock` і записати рухи `RETURN`.
3. Після коміту — фіскалізація новим методом `FiscalService.fiscalizeReturn({ id })`. Він повертає той самий `FiscalResult`: без `CHECKBOX_LICENSE_KEY` — `SKIPPED`, а виняток означає `FAILED` (AC-19, AC-20).

Сума позиції повернення (AC-5, AC-6, AC-8): `round(S × (r + q) / n) − round(S × r / n)`, де r — `returnedQuantity` до цього повернення. Округлення до копійки, половина вгору, лише `Decimal`. Помічник `apps/api/src/sales/return-amount.ts`.

Відповідь `201`: `SaleReturn`, той самий формат, що й елемент `returns` у картці. Збій ПРРО не дає помилки: відповідь `201` з `fiscalStatus: "FAILED"` (AC-20). Без Checkbox — `"SKIPPED"` (AC-19).

Позначення: q — кількість у запиті; n — `SaleItem.quantity` (продано); r — `SaleItem.returnedQuantity` (повернено раніше, після `FOR UPDATE`). Перевірки йдуть згори вниз, повертається перша, що не пройшла. Рядки 1–4 — етап 1 (форма запиту, без БД). Рядки 5–9 — етап 2 (у транзакції: чек, його позиції, залишки після `FOR UPDATE`). Тож порожній запит до імпортованого або неіснуючого чека отримає «Виберіть хоча б одну позицію».

| # | Статус | Повідомлення | Коли | AC |
|---|---|---|---|---|
| 1 | `400` | «Виберіть хоча б одну позицію» | `items` порожній або відсутній | AC-11 |
| 2 | `400` | «Кількість має бути цілим числом від 1» | `quantity` не ціле або < 1 | AC-12 |
| 3 | `400` | «Позиція повторюється» | один `saleItemId` двічі | AC-12 |
| 4 | `400` | «Коментар — до 500 символів» | `comment` довший | AC-18 |
| 5 | `404` | «Чек №N не знайдено» | немає такого чека | AC-2 |
| 6 | `400` | «Повернення можливе лише для чеків каси» | `source` ≠ `POS` | AC-15 |
| 7 | `400` | «Позиція не з цього чека» | `saleItemId` не належить чеку | AC-12 |
| 8 | `409` | «Товар "X" уже повернено повністю» | n − r = 0 | AC-10, AC-14 |
| 9 | `409` | «Можна повернути не більше N шт. товару "X"» (N = n − r) | q > n − r > 0 | AC-10 |

Будь-яка помилка — нічого не записано. Статус фіскалізації чека, архівний товар і нульова сума не заважають (AC-8, AC-16, AC-17).

### `GET /api/reports/summary` (AC-23, AC-24)
Нове поле `returns`, змінений зміст `revenue` і `topProducts`. Повернення рахуються за `SaleReturn.createdAt` у межах періоду.
```json
{
  "from": "...", "to": "...",
  "revenue": "150.00",
  "returns": "150.00",
  "receipts": 1,
  "topProducts": [{ "productId": 7, "name": "Крем", "quantity": 1 }]
}
```
- `revenue` = Σ `Sale.total` за період − Σ `SaleReturn.total` за період. Тепер завжди рядок, раніше бувало число `0`.
- `returns` = Σ `SaleReturn.total` за період, рядок.
- `receipts` — лише продажі.
- `topProducts.quantity` = продано за період − повернено за період. Рядки з результатом ≤ 0 відкидаються, далі топ-10.

### `GET /api/reports/sales-by-day` (AC-21)
Ті самі колонки. Кожен день = продажі дня + повернення дня:
- `receipts` — лише продажі;
- `discount` — лише продажі;
- `revenue` −= Σ `SaleReturn.total`;
- `cost` −= Σ `SaleReturnItem.unitCost × quantity`;
- `profit` = `revenue − cost`.

День, у якому були лише повернення, теж з'являється (`receipts: 0`, `discount: "0.00"`).

### `GET /api/reports/sales-by-group` (AC-22)
Ті самі колонки. Рядки повернень додаються до групи свого товару:
- `quantity` −= q;
- `discount` не змінюється;
- `revenue` −= `amount`;
- `cost` −= `unitCost × q`.

Від'ємні значення показуються як є.

### `GET /api/reports/movements` (AC-4, AC-18)
API не змінюється: рух уже віддає `saleId` і `note`. Змінюється веб:
- тип `MovementWithProduct` (`apps/web/src/types/reports.ts`) отримує `saleId: number | null`;
- `MovementsTable` у колонці «Коментар» показує «Чек №101» перед текстом `note`, коли є `saleId` (і для продажів, і для повернень);
- у `MovementRow` додається `saleId?`.

### Без змін
`GET /api/reports/discounts`, `GET /api/reports/dead-stock` — поза скоупом.

### MCP
`sales_summary` нічого не рахує сам, бере `/reports/summary` (AC-24). Змінюється лише опис: «Net revenue (after returns), returns total, receipt count and top products for a period…».

## Спільні типи (`packages/shared`)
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
- `StockMovement` (наявний тип) отримує `returnId: number | null`.
- Тип `Summary` у вебі (`apps/web/src/types/reports.ts`) отримує `returns: string`, а `revenue` стає `string`.

## Покриття критеріїв
| AC | Де |
|---|---|
| 1, 13 | `GET /api/sales?date`, `returnStatus` |
| 2, 3 | `GET /api/sales/:id` |
| 4–12, 14–18 | `POST /api/sales/:id/returns`, `return-request.ts`, `return-amount.ts`, `SaleItem.returnedQuantity` + `FOR UPDATE`, `StockMovement.returnId/note`; журнал рухів показує «Чек №N» (AC-4) |
| 19, 20 | фіскалізація повернення після коміту, `SaleReturn.fiscalStatus` |
| 21 | `sales-by-day` |
| 22 | `sales-by-group` |
| 23 | `summary.returns`, `revenue`, `topProducts` |
| 24 | MCP `sales_summary` через `summary` |
| 9, 10, 11, 13, 15, 18 (UI-частина) | [ux-flow.md](ux-flow.md) |

## Handoff
3 ендпоінти продажів (1 новий, 2 змінені), 3 змінені звіти, міграція `sale_returns`, ADR 0002. Далі: `/tasks sale-returns` після затвердження.
