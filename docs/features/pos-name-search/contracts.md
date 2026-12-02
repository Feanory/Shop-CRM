# Контракти: Пошук товару на касі і продаж у мінус

Рішення про від'ємний залишок — у [ADR 0004](../../adr/0004-negative-stock.md). Повідомлення про помилки, які бачить користувач, сервер віддає українською (їх показує `notifyError`).

## Схема БД (Prisma)
Змін немає, міграції немає. `Product.stock` — `Int` без check-обмеження, тож від'ємні значення база вже допускає. Наявні рядки не змінюються.

## API

### `GET /api/products?q=…&pageSize=8` — без змін (AC-2…AC-7, AC-27)
Наявний маршрут, доступний продавцю і власнику. Пошук: регістронезалежний підрядок у `name`, `brand`, `sku`; точний збіг `barcode` і ноти аромату; лише `isActive = true` (за замовчуванням `status=active`); сортування за назвою, потім `id`. Для продавця `CostRedactionInterceptor` прибирає `purchasePrice`. Каса не передає `sort`, тож обмеження `SellerForbids` її не стосується.

Відповідь `200` (без змін):
```json
{ "items": [{ "id": 12, "sku": "KL-101", "barcode": "4820000000028", "name": "Мус для волосся Kallos", "brand": "Kallos", "retailPrice": "189.00", "stock": 4, "isActive": true }], "total": 1, "page": 1, "pageSize": 8 }
```

### `GET /api/products/barcode/:code` — без змін (AC-24, AC-27)
Як і раніше, повертає і архівний товар (з `"isActive": false`): на нього покладається прихід. Перевірку «товар в архіві» для каси робить веб (див. UX-flow).

### `POST /api/sales` — змінюється (AC-11, AC-13…AC-16, AC-25, AC-23)
Запит і успішна відповідь `201` не змінюються.

Зміни поведінки:
1. **Немає перевірки залишку.** Прибрати:
   - `sale-totals.ts` `calculateSaleTotals`: гілку `product.stock < line.quantity` → `400 Not enough stock…`; поле `stock` більше не потрібне в `PricedProduct`.
   - `sales.service.ts` `saveSale`: умову `stock: { gte: item.quantity }` в `updateMany`.
   Залишок зменшується атомарно: `UPDATE … SET stock = stock - q`. Два одночасні продажі не губляться (AC-15).
2. **Архівний товар відхиляється.**
   - `calculateSaleTotals`: якщо `product.isActive === false` → `400 Товар «<name>» в архіві`. `PricedProduct` отримує `isActive: boolean`.
   - `saveSale`: `updateMany({ where: { id, isActive: true }, data: { stock: { decrement: q } } })`; `count === 0` (товар заархівували між читанням і записом) → `400 Товар «<name>» в архіві`. Уся транзакція відкочується: чека, рухів і зміни залишків немає.
   - Порядок перевірок: невідомий товар (`404`, як і зараз, AC-23) → архівний (`400`) → знижки (як і зараз).

Помилки (нові або змінені):
- `400` — `Товар «Мус Old» в архіві` (AC-25).
- ~~`400 Not enough stock for "…": N left`~~ і ~~`400 Stock changed for product N, retry`~~ — більше не повертаються.
- Решта помилок без змін (`404 Product N not found`, помилки знижок, `401`/`403`).

### Проведення ревізії `POST /api/stocktakes/:id/post` — змінюється (AC-20, AC-26)
`stocktake-math.ts` `adjustment(counted, expected, currentStock)` повертає просто `counted − expected`, без обрізання до `−currentStock`. Параметр `currentStock` прибирається. Залишок після проведення = поточний залишок + різниця, може бути від'ємним. Вартість нестачі/надлишку (`costTotals`) рахується від тієї самої різниці, як і зараз. Запити й відповіді не змінюються.

### Без змін, але закріплюється тестами
- `POST /api/products/:id/write-off` — `400 Not enough stock: N left`, коли кількість більша за залишок; веб-форма показує «На складі лише N» (AC-22).
- Проведення приходу: `averageCost` при `stockBefore ≤ 0` бере ціну поставки (AC-19).
- Повернення: `increment` залишку, рух `RETURN` (AC-21).
- Звіти: `low-stock` (`stock <= minStock`) включає від'ємні; `stock-value` (`stock > 0`) їх не враховує; фільтри «Немає» (`stock <= 0`) і «Мало» (`stock > 0 AND stock <= minStock`) (AC-17, AC-18).

## Спільні типи (`packages/shared`)
Змін немає: `Product` уже має `brand: string | null`, `retailPrice: string`, `stock: number`, `isActive: boolean`.

## Веб (контракти компонентів)

### `ProductPicker` — нові необов'язкові пропси (AC-4, AC-27)
```ts
/** What price to show on the right: purchase price (receipts, default) or retail price (till). */
price?: 'cost' | 'retail';
/** Show the brand before the SKU: "Kallos · KL-101 · залишок 4". */
showBrand?: boolean;
/** False while the results do not answer the current text (typing, loading, failed request). Default true. */
answered?: boolean;
```
- Значення за замовчуванням (`price: 'cost'`, `showBrand: false`) дають рівно нинішній вигляд — приходи й ревізії не змінюються (AC-27).
- `price: 'retail'` показує `formatMoney(retailPrice)` і ніколи `purchasePrice`, незалежно від `showCost`; `hideStock` і далі ховає і залишок, і ціну.
- Бренд `null` або порожній → частина з брендом пропускається разом із « · » (AC-4).
- «Нічого не знайдено» показується, лише коли `answered` (за замовчуванням `true`, тож приходи й ревізії поводяться як і зараз), текст непорожній, `loading` false і `results` порожні (AC-10, AC-10a).

### `CartTable` — позначка нестачі (AC-11, AC-12, AC-12a)
У колонці «Товар» під назвою: `Badge color="yellow"` з текстом `на складі ${line.product.stock}`, коли `line.quantity > line.product.stock`. `product` — знімок на момент першого додавання (як і зараз у `addToCart`). Новий чистий хелпер `isShort(line)` у `utils/cart.ts`. Текст порожнього кошика: «Кошик порожній. Відскануйте або знайдіть товар.»

### `PosPage` (AC-1, AC-8…AC-10a, AC-24)
Описано в [ux-flow.md](ux-flow.md).

## Шлях у продакшн
Нових клієнтів, маршрутів і змінних оточення немає. Браузер ходить, як і раніше: Funnel → nginx basic auth → `/api` з cookie сесії. MCP і CI не зачіпаються.

## Змінні оточення
Немає нових.

## Покриття AC
| AC | Контракт |
|---|---|
| AC-1, AC-8, AC-9, AC-10, AC-10a | PosPage + ux-flow |
| AC-2, AC-3, AC-5, AC-6, AC-7 | `GET /products` (без змін) + PosPage (debounce 300 мс, 8 результатів, порожній текст без запиту) |
| AC-4 | `ProductPicker` `price: 'retail'`, `showBrand` |
| AC-10, AC-10a | `ProductPicker` `answered` + відповідь пошуку з `query` (ux-flow) |
| AC-11, AC-12, AC-12a | `CartTable` + `isShort` |
| AC-13, AC-14, AC-15, AC-16 | `POST /sales` без перевірки залишку |
| AC-17, AC-18 | звіти й фільтри без змін |
| AC-19 | `averageCost` без змін |
| AC-20, AC-26 | `adjustment()` без обрізання |
| AC-21 | повернення без змін |
| AC-22 | списання без змін |
| AC-23 | `POST /sales` `404` без змін |
| AC-24 | PosPage: перевірка `isActive` після сканування |
| AC-25 | `POST /sales` `400 Товар «…» в архіві` |
| AC-27 | `ProductPicker` за замовчуванням без змін; `GET /products/barcode/:code` без змін |

## Handoff
Ендпоінтів змінено: 2 (`POST /api/sales`, проведення ревізії); нових немає. Міграції немає. ADR 0004. Далі: /tasks pos-name-search.
