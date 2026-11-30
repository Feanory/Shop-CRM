# Рев'ю: Повернення товару

<!-- reviewer дописує нову ітерацію знизу; попередні не змінюються -->

## Ітерація 1 (2026-11-30, dd5a4af)
| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | apps/api/src/sales/sales.service.ts:31, apps/api/src/sales/kyiv-day.ts:46, apps/web/src/components/SalesTable.tsx:15, apps/web/src/pages/SalesPage.tsx:24 | apps/api/src/sales/sales.int.test.ts:102, :113, :123; apps/api/src/sales/sales.service.test.ts:158; apps/web/src/pages/SalesPage.test.tsx:102, :110; apps/web/src/components/SalesTable.test.tsx:25 | ок |
| AC-2 | apps/api/src/sales/sales.service.ts:43, apps/web/src/pages/SalesPage.tsx:39 | apps/api/src/sales/sales.service.test.ts:259, :277; apps/web/src/pages/SalesPage.test.tsx:129, :163 | ок |
| AC-3 | apps/api/src/sales/sale-view.ts:79, apps/web/src/components/SaleCard.tsx:52, :74 | apps/api/src/sales/sale-view.test.ts:101, :156; apps/web/src/components/SaleCard.test.tsx:71, :84 | ок |
| AC-4 | apps/api/src/sales/sale-returns.service.ts:78, :166; apps/web/src/utils/returnMessage.ts:5; apps/web/src/components/MovementsTable.tsx:20 | apps/api/src/sales/sale-returns.int.test.ts:98; apps/web/src/pages/SalesPage.test.tsx:186; apps/web/src/components/MovementsTable.test.tsx:41; e2e/sale-returns.spec.ts:42 | ок |
| AC-5 | apps/api/src/sales/return-amount.ts:29 | apps/api/src/sales/return-amount.test.ts:30; apps/api/src/sales/sale-returns.int.test.ts:135 | ок |
| AC-6 | apps/api/src/sales/return-amount.ts:29 | apps/api/src/sales/return-amount.test.ts:41; apps/web/src/utils/returnAmount.test.ts:34 | ок |
| AC-7 | apps/api/src/sales/return-amount.ts:7, :29 | apps/api/src/sales/return-amount.test.ts:8, :53 | ок |
| AC-8 | apps/api/src/sales/return-amount.ts:29, apps/api/src/sales/sale-returns.service.ts:149 | apps/api/src/sales/sale-returns.int.test.ts:156 | ок |
| AC-9 | apps/web/src/components/ReturnForm.tsx:100, :101; apps/web/src/utils/returnAmount.ts:41 | apps/web/src/components/ReturnForm.test.tsx:45, :56, :77; apps/web/src/utils/returnAmount.test.ts:28 | ок |
| AC-10 | apps/api/src/sales/sale-returns.service.ts:142-148; apps/web/src/components/ReturnForm.tsx:87-94 | apps/api/src/sales/sale-returns.int.test.ts:170, :190, :206; apps/web/src/components/ReturnForm.test.tsx:89, :111 | ок (див. зауваження 1) |
| AC-11 | apps/api/src/sales/return-request.ts:40; apps/web/src/components/ReturnForm.tsx:102 | apps/api/src/sales/return-request.test.ts:33-46; apps/web/src/components/ReturnForm.test.tsx:124 | ок |
| AC-12 | apps/api/src/sales/return-request.ts:48-63; apps/api/src/sales/sale-returns.service.ts:138 | apps/api/src/sales/return-request.test.ts:53-100; apps/api/src/sales/sale-returns.int.test.ts:228 | ок |
| AC-13 | apps/api/src/sales/sale-view.ts:12, :96; apps/web/src/components/SaleCard.tsx:22, :37; apps/web/src/components/SalesTable.tsx:48 | apps/api/src/sales/sale-view.test.ts:20, :180; apps/web/src/components/SaleCard.test.tsx:110; apps/web/src/components/SalesTable.test.tsx:45 | ок |
| AC-14 | apps/api/src/sales/sale-returns.service.ts:84 (FOR UPDATE); CHECK у apps/api/prisma/migrations/20261201120000_sale_returns/migration.sql:58 | apps/api/src/sales/sale-returns.int.test.ts:250; apps/api/src/sales/sale-returns-schema.int.test.ts:61 | ок |
| AC-15 | apps/api/src/sales/sale-returns.service.ts:123; apps/api/src/sales/sale-view.ts:96; apps/web/src/components/SaleCard.tsx:37 | apps/api/src/sales/sale-returns.int.test.ts:275 (it.each IMPORT/HOROSHOP); apps/api/src/sales/sale-view.test.ts:195, :199; apps/web/src/components/SaleCard.test.tsx:118 | ок |
| AC-16 | apps/api/src/sales/sale-returns.service.ts:115 (статус фіскалізації чека не перевіряється) | apps/api/src/sales/sale-returns.int.test.ts:303 (it.each SKIPPED/FAILED) | ок |
| AC-17 | apps/api/src/sales/sale-returns.service.ts:175 | apps/api/src/sales/sale-returns.int.test.ts:319 | ок |
| AC-18 | apps/api/src/sales/return-request.ts:20; apps/api/src/sales/sale-returns.service.ts:95, :187; apps/web/src/components/ReturnForm.tsx:99; apps/web/src/components/SaleCard.tsx:84 | apps/api/src/sales/return-request.test.ts:81; apps/api/src/sales/sale-returns.int.test.ts:331, :348; apps/web/src/components/ReturnForm.test.tsx:141; apps/web/src/components/MovementsTable.test.tsx:41 | ок |
| AC-19 | apps/api/src/sales/fiscal.service.ts:29; apps/api/src/sales/sale-returns.service.ts:192 | apps/api/src/sales/sale-returns.service.test.ts:45; apps/api/src/sales/fiscal.service.test.ts | ок |
| AC-20 | apps/api/src/sales/sale-returns.service.ts:199; apps/web/src/utils/returnMessage.ts:7 | apps/api/src/sales/sale-returns.service.test.ts:72; apps/api/src/sales/sale-returns.int.test.ts:379; apps/web/src/pages/SalesPage.test.tsx:204 | ок |
| AC-21 | apps/api/src/reports/reports.service.ts (salesByDay, UNION ALL з SaleReturn) | apps/api/src/reports/reports-returns.int.test.ts:209, :231 | ок |
| AC-22 | apps/api/src/reports/reports.service.ts (salesByGroup, UNION ALL з SaleReturnItem) | apps/api/src/reports/reports-returns.int.test.ts:327, :342 | ок |
| AC-23 | apps/api/src/reports/reports.service.ts (summary); apps/web/src/components/SalesSummary.tsx:39 | apps/api/src/reports/reports-returns.int.test.ts:83, :96, :131; apps/web/src/components/SalesSummary.test.tsx:20 | ок |
| AC-24 | apps/mcp/src/server.ts:34 (бере /reports/summary) | apps/mcp/src/server.test.ts:47, :55 | ок |

Контракти: маршрути, статуси (201/400/404/409) і поля відповідають contracts.md; гроші — `Decimal` на сервері, рядки в JSON (`toFixed(2)`); `summary.revenue` тепер завжди рядок. Правила CLAUDE.md: повернення, `returnedQuantity`, `Product.stock` і рух `RETURN` пишуться в одній транзакції (apps/api/src/sales/sale-returns.service.ts:79-112); фіскалізація після коміту, і її збій не скасовує повернення; компоненти презентаційні, запити йдуть через `src/api/sales.ts` → `request.ts`. Задачі: T-01–T-15 позначені `[x]`, кожна має окремий коміт.

## Попередні зауваження
—

## Нові зауваження
1. [minor] apps/web/src/components/ReturnForm.tsx:87 `NumberInput` використовує типову для Mantine поведінку `clampBehavior="blur"`, тож поки поле у фокусі, у нього можна ввести більше за залишок. Тоді «Разом до повернення» показує суму, більшу за решту S, а Enter відправляє форму без обмеження значення (сервер відповідає 409, тож дані не псуються). AC-10 каже: «поле не дає ввести більше 1». Тест ReturnForm.test.tsx:89 проходить лише тому, що перед перевіркою робить `tab()`. Fix: додати `clampBehavior="strict"` і перевіряти значення без blur.
   → власник: виправити, задача T-16.
2. [minor] apps/web/src/pages/SalesPage.tsx:61-69 якщо повернення створено, а наступний `getSale` падає, catch показує `notifyError` замість `notifySuccess`. Продавець бачить помилку після проведеного повернення і може провести його вдруге. Fix: показувати успіх одразу після `createSaleReturn`, а перезавантаження картки обробляти окремо.
   → власник: виправити, задача T-17.
3. [minor] apps/api/src/sales/sale-returns.service.ts:135-148 перевірки йдуть по кожній позиції окремо, тож для запиту `[позиція з надлишком, чужа позиція]` сервер відповідає 409 «Можна повернути не більше…», а не 400 «Позиція не з цього чека». Contracts.md (таблиця, «перевірки йдуть згори вниз») вимагає, щоб рядок 7 перевірявся для всіх позицій раніше за рядки 8–9. Fix: спершу перевірити належність усіх позицій чеку, потім залишки.
   → власник: виправити, задача T-18.
4. [minor] apps/api/src/sales/kyiv-day.ts:1 часовий пояс магазину тепер заданий удруге (`KYIV_TIME_ZONE`) поруч зі `STORE_TIME_ZONE` у apps/api/src/reports/reports.service.ts:12, а T-07 просив брати ту саму логіку. Fix: винести одну константу часового поясу магазину і використовувати її в обох місцях.
   → власник: виправити, задача T-19.

## Перевірки
npm run typecheck: ok · npm test: 683 passed (316 + 10 + 357) · npm run test:int -w api: 49 passed · npm run test:e2e: 1 passed

## Вердикт: approve

## Ітерація 2 (2026-11-30, 9d15c2c)
| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | apps/api/src/sales/sales.service.ts:31, apps/api/src/sales/kyiv-day.ts:46, apps/web/src/components/SalesTable.tsx:15, apps/web/src/pages/SalesPage.tsx:24 | apps/api/src/sales/sales.int.test.ts:102, :113, :123; apps/api/src/sales/sales.service.test.ts:158; apps/web/src/pages/SalesPage.test.tsx:102, :110; apps/web/src/components/SalesTable.test.tsx:25 | ок |
| AC-2 | apps/api/src/sales/sales.service.ts:43, apps/web/src/pages/SalesPage.tsx:39 | apps/api/src/sales/sales.service.test.ts:259, :277; apps/web/src/pages/SalesPage.test.tsx:129, :163 | ок |
| AC-3 | apps/api/src/sales/sale-view.ts:79, apps/web/src/components/SaleCard.tsx:52, :74 | apps/api/src/sales/sale-view.test.ts:101, :156; apps/web/src/components/SaleCard.test.tsx:71, :84 | ок |
| AC-4 | apps/api/src/sales/sale-returns.service.ts:78, :174-197; apps/web/src/pages/SalesPage.tsx:56-76; apps/web/src/utils/returnMessage.ts:5; apps/web/src/components/MovementsTable.tsx:20 | apps/api/src/sales/sale-returns.int.test.ts:98; apps/web/src/pages/SalesPage.test.tsx:186, :233; apps/web/src/components/MovementsTable.test.tsx:41; e2e/sale-returns.spec.ts:42 | ок |
| AC-5 | apps/api/src/sales/return-amount.ts:29 | apps/api/src/sales/return-amount.test.ts:30; apps/api/src/sales/sale-returns.int.test.ts:135 | ок |
| AC-6 | apps/api/src/sales/return-amount.ts:29 | apps/api/src/sales/return-amount.test.ts:41; apps/web/src/utils/returnAmount.test.ts:34 | ок |
| AC-7 | apps/api/src/sales/return-amount.ts:7, :29 | apps/api/src/sales/return-amount.test.ts:8, :53 | ок |
| AC-8 | apps/api/src/sales/return-amount.ts:29, apps/api/src/sales/sale-returns.service.ts:157 | apps/api/src/sales/sale-returns.int.test.ts:156 | ок |
| AC-9 | apps/web/src/components/ReturnForm.tsx:43, :108; apps/web/src/utils/returnAmount.ts:41 | apps/web/src/components/ReturnForm.test.tsx:45, :56, :65, :77, :100; apps/web/src/utils/returnAmount.test.ts:28 | ок |
| AC-10 | apps/api/src/sales/sale-returns.service.ts:150-156; apps/web/src/components/ReturnForm.tsx:87-102 | apps/api/src/sales/sale-returns.int.test.ts:170, :190, :206; apps/web/src/components/ReturnForm.test.tsx:89, :100, :112, :124, :135 | ок |
| AC-11 | apps/api/src/sales/return-request.ts:40; apps/web/src/components/ReturnForm.tsx:109 | apps/api/src/sales/return-request.test.ts:33-46; apps/web/src/components/ReturnForm.test.tsx:148 | ок |
| AC-12 | apps/api/src/sales/return-request.ts:48-63; apps/api/src/sales/sale-returns.service.ts:134-140 | apps/api/src/sales/return-request.test.ts:53-100; apps/api/src/sales/sale-returns.int.test.ts:228, :249 | ок |
| AC-13 | apps/api/src/sales/sale-view.ts:12, :96; apps/web/src/components/SaleCard.tsx:22, :37; apps/web/src/components/SalesTable.tsx:48 | apps/api/src/sales/sale-view.test.ts:20, :180; apps/web/src/components/SaleCard.test.tsx:110; apps/web/src/components/SalesTable.test.tsx:45 | ок |
| AC-14 | apps/api/src/sales/sale-returns.service.ts:84 (FOR UPDATE); CHECK у apps/api/prisma/migrations/20261201120000_sale_returns/migration.sql:58 | apps/api/src/sales/sale-returns.int.test.ts:282; apps/api/src/sales/sale-returns-schema.int.test.ts:61 | ок |
| AC-15 | apps/api/src/sales/sale-returns.service.ts:123; apps/api/src/sales/sale-view.ts:96; apps/web/src/components/SaleCard.tsx:37 | apps/api/src/sales/sale-returns.int.test.ts:306, :326; apps/api/src/sales/sale-view.test.ts:195, :199; apps/web/src/components/SaleCard.test.tsx:118 | ок |
| AC-16 | apps/api/src/sales/sale-returns.service.ts:115 (статус фіскалізації чека не перевіряється) | apps/api/src/sales/sale-returns.int.test.ts:335 | ок |
| AC-17 | apps/api/src/sales/sale-returns.service.ts:183 (stock increment без зміни archived) | apps/api/src/sales/sale-returns.int.test.ts:351 | ок |
| AC-18 | apps/api/src/sales/return-request.ts:20; apps/api/src/sales/sale-returns.service.ts:95, :195; apps/web/src/components/ReturnForm.tsx:106; apps/web/src/components/SaleCard.tsx:84 | apps/api/src/sales/return-request.test.ts:81; apps/api/src/sales/sale-returns.int.test.ts:363, :380; apps/web/src/components/ReturnForm.test.tsx:165, :193; apps/web/src/components/MovementsTable.test.tsx:41 | ок |
| AC-19 | apps/api/src/sales/fiscal.service.ts:29; apps/api/src/sales/sale-returns.service.ts:200 | apps/api/src/sales/sale-returns.service.test.ts:45; apps/api/src/sales/fiscal.service.test.ts | ок |
| AC-20 | apps/api/src/sales/sale-returns.service.ts:207-216; apps/web/src/utils/returnMessage.ts:7; apps/web/src/pages/SalesPage.tsx:68 | apps/api/src/sales/sale-returns.service.test.ts:72; apps/api/src/sales/sale-returns.int.test.ts:411; apps/web/src/pages/SalesPage.test.tsx:204, :248 | ок |
| AC-21 | apps/api/src/reports/reports.service.ts:115-128 (salesByDay, UNION ALL з SaleReturn) | apps/api/src/reports/reports-returns.int.test.ts:209, :231 | ок |
| AC-22 | apps/api/src/reports/reports.service.ts (salesByGroup, UNION ALL з SaleReturnItem) | apps/api/src/reports/reports-returns.int.test.ts:327, :342 | ок |
| AC-23 | apps/api/src/reports/reports.service.ts (summary); apps/web/src/components/SalesSummary.tsx:39 | apps/api/src/reports/reports-returns.int.test.ts:83, :96, :131; apps/web/src/components/SalesSummary.test.tsx:20 | ок |
| AC-24 | apps/mcp/src/server.ts:34 (бере /reports/summary) | apps/mcp/src/server.test.ts:47, :55 | ок |

Диф ітерації 2 (`git diff 167a8f1..HEAD`): лише T-16–T-19, контракти й транзакція повернення не змінювались. Задачі: T-01–T-19 позначені `[x]`; T-16 (0b857d9), T-17 (2f67505), T-18 (9d15c2c), T-19 (fb2b170) мають по окремому коміту.

## Попередні зауваження
- [1.1] fixed: apps/web/src/components/ReturnForm.tsx:96-102 — власний `onChange` одразу обрізає значення більше за `remaining` до `remaining`, тож у полі й у «Разом до повернення» сума не може перевищити залишок навіть до blur. Тести без зняття фокусу: ReturnForm.test.tsx:100 (поле у фокусі, значення `2`, сума `200,00`) і :112 (Enter після `5` відправляє `quantity: 2`). Замість `clampBehavior="strict"` з DoD використано обрізання в `onChange`; поведінку, яку вимагає AC-10, підтверджують тести.
- [1.2] fixed: apps/web/src/pages/SalesPage.tsx:60-75 — у `try` лише `createSaleReturn`; далі модалка закривається, `notifySuccess` показується, а помилка `getSale` іде окремим `notifyError`, `handleReturn` повертає `true`. Тести: SalesPage.test.tsx:233 (AC-4) і :248 (AC-20), обидва перевіряють, що `createSaleReturn` викликано один раз.
- [1.3] fixed: apps/api/src/sales/sale-returns.service.ts:134-140 — перший прохід перевіряє належність усіх позицій чеку, і лише потім другий прохід перевіряє залишки (409). Тест: sale-returns.int.test.ts:249 (`it.each` для обох порядків) → 400 «Позиція не з цього чека», нічого не записано, `stock`/`returnedQuantity` без змін.
- [1.4] fixed: `STORE_TIME_ZONE` визначено один раз у apps/api/src/sales/kyiv-day.ts:2 і імпортується в apps/api/src/reports/reports.service.ts:4; `KYIV_TIME_ZONE` більше немає (grep по `apps/api/src`). Наявні тести без змін і зелені (reports.service.test.ts:82).

## Нові зауваження
—

## Перевірки
npm run typecheck: ok · npm test: 687 passed (316 + 10 + 361) · npm run test:int -w api: 51 passed · npm run test:e2e: 1 passed

## Вердикт: approve
