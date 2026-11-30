# План тестів: Повернення товару

Рівні: **unit** (Vitest, мок Prisma) · **int** (Testcontainers, справжній Postgres 16) · **page** (Testing Library + `userEvent`, мок `src/api/*` і `utils/notify`) · **e2e** (Playwright, повний стенд).
Шлях hard: кожен критерій про гроші або залишок має int-тест; головний потік має e2e.

| Критерій | Рівень | Файл тесту | Задача | Крайні випадки |
|---|---|---|---|---|
| AC-1 список дня | int, page | `sales.int.test.ts`, `SalesTable.test.tsx`, `SalesPage.test.tsx` | T-07, T-11, T-13 | чек о 23:30 за Києвом у своєму дні; порожній день; без `date` — сьогодні; неправильна дата → 400 |
| AC-2 пошук за номером | unit, page | `sales.service.test.ts`, `SalesPage.test.tsx` | T-07, T-13 | чек іншого дня і джерела; 404 «Чек №999 не знайдено» |
| AC-3 картка | unit, page | `sale-view.test.ts`, `SaleCard.test.tsx` | T-07, T-11 | позиція з частковим поверненням; кілька повернень у хронологічному порядку |
| AC-4 повне повернення | int, page, e2e | `sale-returns.int.test.ts`, `SalesPage.test.tsx`, `MovementsTable.test.tsx`, `e2e/sale-returns.spec.ts` | T-05, T-13, T-14, T-15 | залишок 5 → 7; рух RETURN +2 з `saleId` і `returnId`; спосіб = спосіб чека; «Чек №101» у журналі |
| AC-5 накопичене округлення | unit, int, e2e | `return-amount.test.ts`, `sale-returns.int.test.ts`, `e2e/sale-returns.spec.ts` | T-02, T-05, T-15 | 146,67 → 146,66 → 146,67, разом 440,00 |
| AC-6 дрібні суми | unit | `return-amount.test.ts` | T-02 | S = 1,00, n = 150: кожен крок ≥ 0, Σ = 1,00; також веб-розрахунок у `returnAmount.test.ts` |
| AC-7 знижка на чек | unit | `return-amount.test.ts`, `returnAmount.test.ts` | T-02, T-10 | частка знижки на чек уже в `discount` позиції |
| AC-8 сума 0,00 | unit, int | `return-amount.test.ts`, `sale-returns.int.test.ts` | T-02, T-05 | повернення 0,00, залишок зростає |
| AC-9 сума і спосіб у формі | unit, page | `returnAmount.test.ts`, `ReturnForm.test.tsx` | T-10, T-12 | сума змінюється з кількістю; спосіб не редагується |
| AC-10 понад залишок | int, page | `sale-returns.int.test.ts`, `ReturnForm.test.tsx` | T-05, T-12 | 409 «не більше 1 шт.»; 409 «уже повернено повністю»; нічого не записано; поле не приймає більше залишку |
| AC-11 нічого не вибрано | unit, page | `return-request.test.ts`, `ReturnForm.test.tsx` | T-03, T-12 | порожні / відсутні `items`; кнопка неактивна |
| AC-12 неправильний запит | unit, int | `return-request.test.ts`, `sale-returns.int.test.ts`, `sales.dto.test.ts` | T-03, T-05, T-06 | кількість 0, −1, 0,5; дубль позиції; позиція з іншого чека; порядок перевірок; поля проходять `whitelist` |
| AC-13 повернено повністю | unit, page | `sale-view.test.ts`, `SaleCard.test.tsx`, `SalesTable.test.tsx` | T-07, T-11 | `returnStatus FULL`, `returnable false`, бейдж у списку і картці |
| AC-14 одночасні повернення | int | `sale-returns.int.test.ts` | T-05 | два паралельні запити на останню штуку: один 201, один 409; залишок +1; один рух |
| AC-15 імпорт / Хорошоп | unit, int | `sale-view.test.ts`, `sale-returns.int.test.ts`, `SaleCard.test.tsx` | T-05, T-07, T-11 | IMPORT і HOROSHOP: `returnable false`, 400, нічого не записано |
| AC-16 нефіскалізований чек | int | `sale-returns.int.test.ts` | T-05 | чек SKIPPED і FAILED повертається |
| AC-17 архівний товар | int | `sale-returns.int.test.ts` | T-05 | залишок зростає, `isActive` лишається `false` |
| AC-18 коментар | unit, int, page | `return-request.test.ts`, `sale-returns.int.test.ts`, `ReturnForm.test.tsx`, `MovementsTable.test.tsx` | T-03, T-05, T-12, T-14 | без коментаря; 500 символів проходить, 501 → 400; коментар у `note` руху і в картці |
| AC-19 без Checkbox | unit | `fiscal.service.test.ts`, `sale-returns.service.test.ts` | T-04, T-05 | `fiscalStatus SKIPPED` |
| AC-20 ПРРО з помилкою | unit, page | `sale-returns.service.test.ts`, `SalesPage.test.tsx` | T-05, T-13 | виняток → `FAILED`, повернення і залишок збережені; повідомлення з попередженням |
| AC-21 звіт за днями | int, e2e | `reports-returns.int.test.ts`, `e2e/sale-returns.spec.ts` | T-09, T-15 | день лише з поверненням (receipts 0, discount 0); 1 грудня не змінюється; підсумок 150 / 80 / 70; межа дня за Києвом |
| AC-22 звіт за групами | int | `reports-returns.int.test.ts` | T-09 | від'ємна кількість у періоді лише з поверненнями |
| AC-23 зведення і топ | int, unit | `reports-returns.int.test.ts`, `SalesSummary.test.tsx` | T-08, T-14 | `revenue` рядок навіть без продажів; товар із нетто ≤ 0 не в топі; середній чек (revenue + returns) / receipts |
| AC-24 MCP | unit | `apps/mcp/src/server.test.ts` | T-10 | опис згадує повернення; інструмент передає `returns` з API без змін |

## Покриття
Кожен із 24 критеріїв має задачу і запланований тест. Критерії про гроші та залишок (AC-4, 5, 8, 10, 12, 14–18, 21–23) мають int-тести на Postgres. Головний потік (продаж → часткове повернення → залишок → звіт) покриває e2e у T-15.

## Handoff
24/24 критеріїв покрито. Далі: `/implement sale-returns T-01`.
