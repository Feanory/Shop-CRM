# Задачі: Повернення товару

Порядок: T-01 → T-02 → T-03 → T-04 → T-05 → T-06 → T-07 → T-08 → T-09 → T-10 → T-11 → T-12 → T-13 → T-14 → T-15.
Після кожної задачі `npm run typecheck`, `npm test` і (для задач API з БД) `npm run test:int -w api` зелені.

---

### [x] T-01 Schema, migration and shared types for returns
Залежить від: — · Закриває: основа для AC-4, AC-10, AC-14 (обмеження в БД)
Файли:
- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/migrations/<timestamp>_sale_returns/migration.sql`
- `packages/shared/src/index.ts`
- тест: `apps/api/src/sales/sale-returns-schema.int.test.ts`

Контекст (скопійовано, з джерелом):
- [contracts.md#Схема БД] Нові моделі `SaleReturn` (saleId, total Decimal(10,2), paymentMethod, comment VarChar(500)?, fiscalStatus default PENDING, fiscalId?, createdAt; індекси createdAt, saleId) і `SaleReturnItem` (returnId → SaleReturn onDelete Cascade, saleItemId → SaleItem, quantity Int, amount Decimal(10,2), unitCost Decimal(10,2); індекс saleItemId).
- [contracts.md#Зміни в наявних моделях] `SaleItem.returnedQuantity Int @default(0)` + `CHECK ("returnedQuantity" >= 0 AND "returnedQuantity" <= quantity)` вручну в migration.sql; `StockMovement.returnId Int?` + зв'язок і індекс; зворотні зв'язки `Sale.returns`, `SaleItem.returnItems`.
- [contracts.md#Спільні типи] `SaleSource`, `ReturnStatus`, `SaleListItem`, `SaleDetailItem`, `SaleReturnItem`, `SaleReturn`, `SaleDetail`, `CreateSaleReturnRequest`; `StockMovement.returnId: number | null`.

Чек-ліст: міграцію згенерувати через `prisma migrate dev --create-only`, дописати CHECK вручну · наявні дані не змінюються · `prisma generate` після схеми · типи — тільки в `packages/shared`.
Definition of done: інтеграційний тест застосовує всі міграції; новий `SaleItem` має `returnedQuantity = 0`; запис `returnedQuantity > quantity` або `< 0` падає на CHECK.

---

### [x] T-02 Refund amount helper
Залежить від: T-01 · Закриває: AC-5, AC-6, AC-7, AC-8 (розрахунок)
Файли: `apps/api/src/sales/return-amount.ts`, `apps/api/src/sales/return-amount.test.ts`

Контекст:
- [spec.md#AC-5] `сума = округлити(S × (повернено раніше + q) / n) − округлити(S × повернено раніше / n)`, до копійки, половина вгору. S = 440,00, n = 3: 146,67 → 146,66 → 146,67, разом 440,00.
- [spec.md#AC-6] S = 1,00 ₴, n = 150, по 1 шт. 150 разів: жодне не від'ємне, разом рівно 1,00.
- [spec.md#AC-7] А 200,00 зі знижкою 20,00 і Б 100,00 зі знижкою 10,00 → повернення Б = 90,00 (S беремо з `price × quantity − discount` позиції).
- [spec.md#AC-8] S = 0,00 → 0,00.

Чек-ліст: лише `Prisma.Decimal`, без `Number()` · чиста функція `refundAmount({ lineAmount, sold, returnedBefore, quantity })` + `lineAmount(price, quantity, discount)` · `ROUND_HALF_UP`.
Definition of done: unit-тести на всі чотири приклади і на інваріант (Σ по всіх кроках = S, кожен крок ≥ 0) зелені.

---

### [x] T-03 Return request shape validation
Залежить від: T-01 · Закриває: AC-11, AC-12, AC-18 (етап 1 перевірок)
Файли: `apps/api/src/sales/return-request.ts`, `apps/api/src/sales/return-request.test.ts`

Контекст:
- [contracts.md#POST /api/sales/:id/returns, рядки 1–4, у цьому порядку] `400` «Виберіть хоча б одну позицію» (items порожній/відсутній/не масив) → `400` «Кількість має бути цілим числом від 1» → `400` «Позиція повторюється» → `400` «Коментар — до 500 символів». Додатково: `saleItemId` не ціле → «Позиція не з цього чека»; `comment` не рядок → «Коментар — до 500 символів».
- Функція кидає `BadRequestException` з одним рядком; повертає нормалізований `{ items: { saleItemId, quantity }[], comment: string | null }` (порожній коментар → null).

Чек-ліст: чиста функція, без БД · повідомлення дослівно як у контракті · порядок перевірок фіксований.
Definition of done: unit-тести на кожен рядок, на порядок (наприклад, порожні items і довгий коментар → перше повідомлення) і на нормалізацію зелені.

---

### [x] T-04 Fiscalize a return (stub)
Залежить від: — · Закриває: AC-19 (на рівні сервісу)
Файли: `apps/api/src/sales/fiscal.service.ts`, `apps/api/src/sales/fiscal.service.test.ts`

Контекст:
- [contracts.md#POST, крок 3] `FiscalService.fiscalizeReturn({ id })` повертає `FiscalResult`: без `CHECKBOX_LICENSE_KEY` → `{ status: 'SKIPPED', fiscalId: null }`; з ключем → кидає «Checkbox integration not implemented yet» (як `fiscalize`).

Чек-ліст: той самий стиль, що `fiscalize`, з TODO для Checkbox `/receipts/sell` з `is_return`.
Definition of done: unit-тести на SKIPPED і на виняток зелені.

---

### [x] T-05 Create a return: transaction, stock, movements, fiscalization
Залежить від: T-01, T-02, T-03, T-04 · Закриває: AC-4, AC-5, AC-8, AC-10, AC-12 (позиція не з чека), AC-14, AC-15, AC-16, AC-17, AC-18 (збереження), AC-19, AC-20
Файли:
- `apps/api/src/sales/sale-returns.service.ts`
- `apps/api/src/sales/sales.module.ts`
- тести: `apps/api/src/sales/sale-returns.service.test.ts` (мок Prisma для гілок фіскалізації), `apps/api/src/sales/sale-returns.int.test.ts`

Контекст:
- [contracts.md#POST] Кроки: `validateReturnRequest` (T-03) → транзакція: чек (404 «Чек №N не знайдено») → `source ≠ POS` → 400 «Повернення можливе лише для чеків каси» → `SELECT ... FROM "SaleItem" WHERE "saleId" = $1 FOR UPDATE` → позиція не з чека → 400 «Позиція не з цього чека» → n − r = 0 → 409 «Товар "X" уже повернено повністю» → q > n − r → 409 «Можна повернути не більше N шт. товару "X"» → створити `SaleReturn` (+ items з `amount` за T-02, `unitCost` з `SaleItem`), `returnedQuantity += q`, `Product.stock += q`, `StockMovement { type: RETURN, quantity: +q, saleId, returnId, unitCost, note: comment }` → коміт → `fiscalizeReturn`; виняток → `fiscalStatus FAILED`, повернення лишається.
- [spec.md#AC-4] крем 150,00 × 2, CARD, залишок 5 → повернення 300,00 CARD, залишок 7, рух RETURN +2 з saleId.
- [spec.md#AC-14] два паралельні повернення останньої штуки → одне проходить, друге 409 «уже повернено повністю», залишок +1 один раз, один рух.
- [spec.md#AC-16, AC-17] статус фіскалізації чека і архівний товар (`isActive = false`) не заважають; товар лишається архівним.

Чек-ліст: одна транзакція для всіх записів · `Decimal` · `purchasePrice` не змінюється · фіскалізація після коміту · сервіс лише робить роботу з БД, без HTTP.
Definition of done: інтеграційні тести на Postgres для AC-4, AC-5 (три послідовні повернення), AC-10, AC-14, AC-15, AC-16, AC-17, AC-18 зелені; unit-тести на AC-19/AC-20 (SKIPPED і FAILED) зелені.

---

### [x] T-06 POST /api/sales/:id/returns endpoint
Залежить від: T-05 · Закриває: AC-11, AC-12 (через HTTP-шар)
Файли: `apps/api/src/sales/sales.controller.ts`, `apps/api/src/sales/sales.dto.ts`, тести `sales.controller.test.ts`, `sales.dto.test.ts`

Контекст:
- [contracts.md#POST] DTO `CreateSaleReturnDto` з `@Allow()` на `items` і `comment` (щоб глобальний `whitelist` не відкинув їх); перевіряє `return-request.ts` у сервісі. `@Post(':id/returns')` з `ParseIntPipe`, відповідь `201` `SaleReturn`.

Чек-ліст: контролер лише HTTP · глобальний `ValidationPipe` не змінюється.
Definition of done: тест контролера викликає сервіс з id і тілом; тест DTO: `items`/`comment` переживають `whitelist`, зайві поля відкидаються.

---

### [x] T-07 Sales list by day and sale detail with returns
Залежить від: T-01, T-02 · Закриває: AC-1, AC-2, AC-3, AC-13, AC-15 (`returnable`)
Файли:
- `apps/api/src/sales/sale-view.ts` (чисте перетворення: `returnStatus`, `returnable`, `amount`)
- `apps/api/src/sales/sales.service.ts` (`list(date)`, `get(id)`)
- `apps/api/src/sales/sales.controller.ts` (`@Query('date')`, 400 «Дата має бути у форматі РРРР-ММ-ДД»)
- тести: `sale-view.test.ts`, `sales.service.test.ts`, `sales.controller.test.ts`, `sales.int.test.ts` (межі дня Europe/Kyiv)

Контекст:
- [contracts.md#GET /api/sales] `SaleListItem[]` за день магазину (Europe/Kyiv), новіші зверху, без обмеження кількості; без `date` — сьогодні; `from`/`to` прибрати.
- [contracts.md#GET /api/sales/:id] `SaleDetail`: позиції з `returnedQuantity` і `amount = price × quantity − discount`, `returns` від старих до нових (з `saleId` і позиціями з `productName`), `returnStatus` NONE/PARTIAL/FULL, `returnable = source = POS && returnStatus ≠ FULL`; 404 «Чек №N не знайдено».
- [spec.md#AC-3] шампунь 3 / 1, 440,00; крем 2 / 0, 300,00.

Чек-ліст: гроші рядками · межі дня — та сама логіка часового поясу, що в `reports.service.ts` (`STORE_TIME_ZONE`) · без N+1 запитів.
Definition of done: unit-тести `sale-view` на три статуси і `returnable` для POS/IMPORT/HOROSHOP; інтеграційний тест: чек о 23:30 за Києвом потрапляє в свій день, а не в наступний за UTC.

---

### [x] T-08 Summary report with returns
Залежить від: T-05 · Закриває: AC-23, AC-24 (дані)
Файли: `apps/api/src/reports/reports.service.ts` (`summary`), тести `reports.service.test.ts`, `apps/api/src/reports/reports-returns.int.test.ts`

Контекст:
- [contracts.md#summary] `revenue` = Σ Sale.total − Σ SaleReturn.total за період (завжди рядок); `returns` = Σ SaleReturn.total (рядок); `receipts` — лише продажі; `topProducts.quantity` = продано − повернено за період, ≤ 0 відкидаються, далі топ-10.
- [spec.md#AC-21/23] 1 грудня крем 150 × 2, 5 грудня повернення 1 шт.: за 1–5 грудня revenue 150,00, returns 150,00, receipts 1, крем 1 шт.

Чек-ліст: `Decimal`/SQL-суми, без float · повернення за `SaleReturn.createdAt`.
Definition of done: інтеграційний тест зі сценарієм AC-21 для `summary` за 1–5 і за 5 грудня зелений.

---

### [x] T-09 Sales by day and by group with returns
Залежить від: T-05 · Закриває: AC-21, AC-22
Файли: `apps/api/src/reports/reports.service.ts` (`salesByDay`, `salesByGroup`), тести `reports-returns.int.test.ts`

Контекст:
- [contracts.md#sales-by-day] день = продажі + повернення: receipts і discount лише з продажів; revenue −= Σ SaleReturn.total; cost −= Σ SaleReturnItem.unitCost × quantity; profit = revenue − cost; день лише з поверненнями з'являється (receipts 0, discount 0).
- [contracts.md#sales-by-group] quantity −= q, discount без змін, revenue −= amount, cost −= unitCost × q; від'ємні як є.
- [spec.md#AC-21] 1 грудня 300 / 160 / 140, 5 грудня −150 / −80 / −70.

Чек-ліст: сирий SQL лише з параметрами · той самий `STORE_TIME_ZONE` · колонки й типи відповіді не змінюються.
Definition of done: інтеграційні тести для AC-21 (обидва дні й підсумок) і AC-22 зелені; наявні тести звітів зелені.

---

### [x] T-10 Web API module, types, refund preview, MCP description
Залежить від: T-01 · Закриває: AC-9 (розрахунок у формі), AC-24 (опис інструмента)
Файли:
- `apps/web/src/api/sales.ts` (`getSales(date)`, `getSale(id)`, `createSaleReturn(id, request)`)
- `apps/web/src/types/reports.ts` (`Summary.returns`, `revenue: string`, `MovementWithProduct.saleId`)
- `apps/web/src/utils/returnAmount.ts` (той самий розрахунок цілими копійками, лише для показу)
- `apps/mcp/src/server.ts` (опис `sales_summary`)
- тести: `api/sales.test.ts`, `utils/returnAmount.test.ts`, `apps/mcp/src/server.test.ts`

Контекст:
- [ux-flow.md#Поведінка] сума до видачі перераховується за правилом AC-5; сервер рахує сам.
- [contracts.md#MCP] «Net revenue (after returns), returns total, receipt count and top products for a period…».

Чек-ліст: усі запити через `request.ts` · гроші рядками з API, `Number` лише для показу · MCP лишається read-only.
Definition of done: unit-тести `returnAmount` на приклади AC-5/AC-6/AC-7/AC-8 (ті самі числа, що на сервері) і на модуль API зелені.

---

### [x] T-11 SalesTable and SaleCard components
Залежить від: T-10 · Закриває: AC-1, AC-3, AC-13, AC-15 (UI)
Файли: `apps/web/src/components/SalesTable.tsx`, `apps/web/src/components/SaleCard.tsx`, `apps/web/src/utils/returnStatus.ts`, `apps/web/src/utils/saleSource.ts` + тести поруч

Контекст:
- [ux-flow.md#Поведінка] список: «№», «Час», «Сума», «Оплата», «Джерело» (Каса / Імпорт / Хорошоп), «Повернення» (`Badge`: нічого / «Частково» / «Повернено повністю»), рядок відкриває картку; порожньо — «За цей день чеків немає».
- картка: позиції «Товар», «Продано / Повернено», «Ціна», «Знижка», «Сума»; список повернень (дата, сума, спосіб, `fiscalStatusLabel`, коментар); кнопка «Повернення» лише при `returnable`, при FULL — `Badge` «Повернено повністю».

Чек-ліст: презентаційні, без API · Mantine і style props, без CSS · гроші через `utils/money.ts` · підписи статусів у `utils/` (як `receiptStatus.ts`).
Definition of done: тести Testing Library: рядки й клік у `SalesTable`; у `SaleCard` числа AC-3, кнопка для POS, її відсутність для FULL та IMPORT.

---

### [x] T-12 ReturnForm component
Залежить від: T-10 · Закриває: AC-9, AC-10, AC-11, AC-12, AC-18 (UI)
Файли: `apps/web/src/components/ReturnForm.tsx`, `apps/web/src/components/ReturnForm.test.tsx`

Контекст:
- [ux-flow.md#Форма] `NumberInput` на позицію від 0 до `quantity − returnedQuantity`, лише цілі; повністю повернені позиції неактивні; «Повернути все» ставить максимуми; `Textarea` коментаря `maxLength={500}`; сума до видачі (`utils/returnAmount.ts`); «Спосіб повернення: Картка/Готівка» не редагується; «Підтвердити» неактивна при всіх 0 або під час запиту; в `onSubmit` лише позиції з кількістю > 0.

Чек-ліст: презентаційний, `onSubmit(request)` повертає `Promise<boolean>` · `@mantine/form` · без CSS.
Definition of done: тести з `userEvent`: «Повернути все» і сума 300,00; поле не приймає більше залишку; «Підтвердити» неактивна при нулях; коментар обрізається на 500; `onSubmit` отримує лише ненульові позиції.

---

### [x] T-13 SalesPage and navigation
Залежить від: T-11, T-12 · Закриває: AC-1, AC-2, AC-4 (повідомлення), AC-20 (попередження)
Файли: `apps/web/src/pages/SalesPage.tsx`, `apps/web/src/App.tsx`, тести `pages/SalesPage.test.tsx`, `App.test.tsx`

Контекст:
- [ux-flow.md] вкладка «Продажі» (`IconReceipt`) між «Каса» і «Товари»; дата `TextInput type="date"`, за замовчуванням сьогодні; пошук за номером (лише цифри, Enter або «Знайти») → `getSale` → картка, дата не змінюється; «← До списку»; `ReturnForm` у `Modal`.
- Після 201: закрити модалку, перезавантажити картку і список; `notifySuccess("Повернення на 300,00 ₴ проведено")`, при `fiscalStatus FAILED` — `"... проведено. Чек повернення не фіскалізовано"`. Помилки → `notifyError(error)`, форма лишається відкритою.

Чек-ліст: сторінка вантажить дані через `useLoad` і `src/api/*` · мок `src/api/sales` і `utils/notify` у тесті · стрілкові функції, без `useMemo`.
Definition of done: тест сторінки: список за датою, пошук → картка, «Чек №999 не знайдено» через `notifyError`, успішне повернення → `notifySuccess` з текстом AC-4, FAILED → текст AC-20.

---

### [x] T-14 Reports UI: returns card, average receipt, receipt link in movements
Залежить від: T-10 · Закриває: AC-4 (журнал), AC-23 (UI)
Файли: `apps/web/src/components/SalesSummary.tsx`, `apps/web/src/components/MovementsTable.tsx`, тести поруч

Контекст:
- [ux-flow.md#Звіти] `SalesSummary`: картка «Повернення»; «Середній чек» = (revenue + returns) / receipts (затверджено власником).
- [contracts.md#movements] `MovementsTable` у колонці «Коментар» показує «Чек №101» перед `note`, коли є `saleId`; `MovementRow.saleId?`.

Чек-ліст: гроші через `utils/money.ts` · презентаційні компоненти.
Definition of done: тести: картка «Повернення» з сумою; середній чек 300,00 при revenue 150, returns 150, receipts 1; рядок руху з `saleId: 101` і `note: "Алергія"` показує «Чек №101 · Алергія».

---

### [x] T-15 End-to-end: sale, partial return, stock and report (Playwright)
Залежить від: T-13, T-14 · Закриває: AC-4, AC-5, AC-21 (наскрізно)
Файли: `e2e/playwright.config.ts`, `e2e/sale-returns.spec.ts`, `package.json` (скрипт `test:e2e`, devDependency `@playwright/test`), `.github/workflows/ci.yml` (job `e2e`), `README.md`, `CLAUDE.md` (команда)

Контекст:
- Перший e2e у проєкті. Стенд: Postgres через `docker compose up -d db` (у CI — service container), API з `prisma migrate deploy` на чистій БД і Vite; сценарій створює товар і продаж через API, далі все через UI.
- Сценарій: товар 150,00 залишок 5 → продаж 3 шт. зі знижкою позиції 10,00 через касу → «Продажі» → картка → повернути 1 шт. → повідомлення «Повернення на 146,67 ₴ проведено» → залишок товару 3 → звіт за сьогодні: виручка 293,33 ₴, «Повернення: 146,67 ₴».

Чек-ліст: e2e не чіпає dev-БД (окрема БД або schema) · `npm install-scripts approve` для Playwright, якщо потрібно (`allowScripts`) · job `e2e` входить у `needs` job `promote`.
Definition of done: `npm run test:e2e` зелений локально і в CI.

---

## Після рев'ю (ітерація 1)

### [x] T-16 (review 1.1) Strict quantity clamp in ReturnForm
Залежить від: T-12 · Закриває: AC-10 (UI), AC-9
Файли: `apps/web/src/components/ReturnForm.tsx`, `apps/web/src/components/ReturnForm.test.tsx`
Контекст: [review.md#Ітерація 1, 1] поле кількості поки у фокусі приймає більше за залишок, сума до видачі завищується, Enter відправляє завелике значення. [spec.md#AC-10] «у формі поле не дає ввести більше 1».
Definition of done: тест вводить у поле більше за залишок без зняття фокусу і бачить у полі максимум і правильну суму; `clampBehavior="strict"`.

### [ ] T-17 (review 1.2) Success notice must not depend on reloading the card
Залежить від: T-13 · Закриває: AC-4 (повідомлення), AC-20
Файли: `apps/web/src/pages/SalesPage.tsx`, `apps/web/src/pages/SalesPage.test.tsx`
Контекст: [review.md#Ітерація 1, 2] якщо `createSaleReturn` успішний, а `getSale` після нього падає, продавець бачить `notifyError` замість успіху і може провести повернення вдруге.
Definition of done: тест — `createSaleReturn` ок, `getSale` падає → модалка закрита, `notifySuccess` з текстом AC-4 показано, помилку перезавантаження показано окремо (`notifyError`), `handleReturn` повертає `true`.

### [ ] T-18 (review 1.3) Check that all lines belong to the sale before stock checks
Залежить від: T-05 · Закриває: AC-12, порядок перевірок із contracts.md
Файли: `apps/api/src/sales/sale-returns.service.ts`, `apps/api/src/sales/sale-returns.int.test.ts`
Контекст: [review.md#Ітерація 1, 3] [contracts.md#POST, таблиця] рядок 7 («Позиція не з цього чека») перевіряється для всіх позицій раніше за рядки 8–9 (409).
Definition of done: інтеграційний тест `[позиція з надлишком, чужа позиція]` → 400 «Позиція не з цього чека», нічого не записано.

### [ ] T-19 (review 1.4) One store time zone constant
Залежить від: T-07, T-09 · Закриває: —
Файли: `apps/api/src/sales/kyiv-day.ts`, `apps/api/src/reports/reports.service.ts`, за потреби новий `apps/api/src/store-time-zone.ts`
Контекст: [review.md#Ітерація 1, 4] `KYIV_TIME_ZONE` у `kyiv-day.ts` дублює `STORE_TIME_ZONE` у `reports.service.ts:12`.
Definition of done: часовий пояс магазину заданий в одному місці й використаний обома; поведінка й наявні тести без змін (рефакторинг, нових тестів не потрібно, крім тесту нового файлу, якщо він має логіку).

## Handoff
19 задач (15 + 4 після рев'ю). Далі: `/implement sale-returns T-01`.
