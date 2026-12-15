# Рев'ю: Мови інтерфейсу (i18n)

<!-- reviewer дописує нову ітерацію знизу; попередні не змінюються -->

## Ітерація 1 (2026-12-15, 60d32db)
| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | apps/web/src/i18n/language.ts:12, apps/web/src/i18n/index.ts:9 | apps/web/src/pages/LoginPage.test.tsx:70, apps/web/src/i18n/index.test.ts:32 | ок |
| AC-2 | apps/web/src/hooks/useLanguage.ts:10, apps/web/src/pages/LoginPage.tsx | apps/web/src/pages/LoginPage.test.tsx:88, e2e/language.spec.ts:5 | ок |
| AC-3 | apps/web/src/App.tsx:113 | apps/web/src/App.test.tsx:503, apps/web/src/pages/PosPage.test.tsx:204 | ок |
| AC-4 | apps/web/src/App.tsx:106 | apps/web/src/App.test.tsx:603 (додатково перевірено в Chromium на 375 px) | ок |
| AC-5 | apps/web/src/i18n/language.ts:12 | apps/web/src/App.test.tsx:641 | ок |
| AC-6 | apps/web/src/i18n/language.ts:12 | apps/web/src/i18n/index.test.ts:57 | ок |
| AC-7 | apps/web/src/i18n/language.ts:12 | apps/web/src/i18n/index.test.ts:65, apps/web/src/hooks/useLanguage.test.tsx:32 | ок |
| AC-8 | apps/web/src/utils/money.ts, apps/web/src/utils/returnMessage.ts | apps/web/src/utils/money.test.ts:31, apps/web/src/utils/returnMessage.test.ts:27 | ок |
| AC-9 | apps/web/src/utils/date.ts | apps/web/src/utils/date.test.ts:34 | ок |
| AC-10 | apps/web/src/utils/markup.ts | apps/web/src/utils/markup.test.ts:31, apps/web/src/components/ProductCard.test.tsx:132 | ок |
| AC-11 | apps/web/src/utils/orderList.ts | apps/web/src/utils/orderList.test.ts:74 | ок |
| AC-12 | apps/web/src/components/ProductsTable.tsx | apps/web/src/components/ProductsTable.test.tsx:124 | ок |
| AC-13 | apps/api/src/receipts/receipts.service.ts:68 | apps/api/src/receipts/invoice-recognition/invoice-recognition.int.test.ts:182, apps/web/src/utils/errorMessage.test.ts:40 | ок |
| AC-14 | apps/api/src/sales/sale-returns.service.ts:127 | apps/api/src/sales/sale-returns.int.test.ts:490, apps/web/src/utils/errorMessage.test.ts:48 | ок |
| AC-15 | apps/api/src/common/validation-errors.ts, apps/api/src/auth/user-input.ts:50 | apps/api/src/app-setup.int.test.ts:83, apps/api/src/auth/user-input.test.ts:157, apps/web/src/utils/errorMessage.test.ts:117 | ок |
| AC-16 | apps/api/src/common/validation-errors.ts | apps/api/src/app-setup.int.test.ts:119, apps/web/src/utils/errorMessage.test.ts:177 | ок |
| AC-17 | apps/web/src/utils/errorMessage.ts | apps/web/src/utils/errorMessage.test.ts:186 | ок |
| AC-18 | apps/web/src/api/request.ts:46, :80 | apps/web/src/api/request.test.ts:261 | ок |
| AC-19 | apps/api/src/auth/auth.service.ts:31 | apps/api/src/auth/auth.service.test.ts:27, apps/web/src/utils/errorMessage.test.ts:72 | ок |
| AC-20 | apps/api/src/receipts/invoice-recognition/invoice-costs.ts, apps/web/src/utils/invoiceWarning.ts | apps/api/src/receipts/invoice-recognition/invoice-recognition.int.test.ts:142, apps/web/src/utils/invoiceWarning.test.ts:12 | ок |
| AC-21 | apps/api/src/common/api-errors.ts | apps/api/src/no-cyrillic.test.ts | не виконано: зайвий файл в allow-list, див. 1.1 |
| AC-22 | packages/shared/src/system-notes.ts, apps/web/src/components/MovementsTable.tsx:24 | packages/shared/src/system-notes.test.ts:46, apps/web/src/components/MovementsTable.test.tsx:150 | ок |
| AC-23 | apps/web/src/components/StockOperationForm.tsx:79 | apps/web/src/components/StockOperationForm.test.tsx:54 | ок |
| AC-24 | apps/web/src/utils/recognitionNote.ts, apps/web/src/pages/ReceiptsPage.tsx:193 | apps/web/src/pages/ReceiptsPage.test.tsx:367, :379 | ок |
| AC-25 | apps/api/src/report-questions/report-questions.dto.ts:38, apps/api/src/report-questions/system-instruction.ts | apps/api/src/report-questions/report-questions.dto.test.ts:102, apps/api/src/report-questions/report-questions.service.test.ts:650, apps/web/src/pages/reports/QuestionsReport.test.tsx:460; live-check.md | ок |
| AC-26 | apps/web/src/i18n/en.ts:655, apps/web/src/i18n/uk.ts:651, apps/web/src/i18n/i18next.d.ts | apps/web/src/i18n/dictionaries.test.ts, typecheck | ок |
| AC-27 | apps/web/src/i18n/ | apps/web/src/no-cyrillic.test.ts:53 | ок |
| AC-28 | e2e/*.spec.ts | e2e/language.spec.ts:5 | ок |

Задачі: T-01..T-26 позначені виконаними, у кожної свій коміт. T-10 виконана не повністю (див. 1.1).

## Попередні зауваження
—

## Нові зауваження
1. [major] apps/api/src/receipts/invoice-recognition/recognition-note.ts:3 — файл мав бути видалений (contracts.md:165, T-10 «recognition-note.ts (delete)»), але лишився з українським текстом; його імпортує тільки власний тест. Щоб guard проходив, файл внесено в allow-list як «Temporary» (apps/api/src/no-cyrillic.test.ts:18-19), а такого винятку в AC-21 і contracts.md#Guards немає. Fix: видалити `recognition-note.ts`, `recognition-note.test.ts` і запис в allow-list.
2. [minor] apps/web/src/i18n/en.ts:218 — підказка поля «Min. stock» посилається на звіт “Running low”, а блок у звіті називається “Running out” (en.ts:562); в українській назви збігаються («Закінчується»). Fix: написати “Running out” у підказці й у ProductForm.test.tsx:122.
3. [minor] apps/web/src/pages/reports/DiscountsReport.tsx:28 — номер чека зібрано в коді як `№5` повз словник, тож в англійському інтерфейсі він відрізняється від «Sale #5» на інших екранах. Fix: додати ключ словника з `#{{id}}` / `№{{id}}`.
4. [minor] apps/web/src/App.tsx:106,112 — через `wrap="nowrap"` на 375 px меню користувача з довгим іменем виходить за правий край (ім'я з 29 символів: кнопка закінчується на 435 px; дозволено до 50). Перемикач мови видно, AC-4 виконано. Fix: обмежити ширину кнопки `UserMenu` і обрізати ім'я.
5. [minor] apps/web/src/i18n/en.ts:55, apps/web/src/i18n/uk.ts:56 — ключ `confirm.currency` ніде не використовується (валюта береться з `common.currency`). Fix: видалити ключ з обох словників.

## Перевірки
npm run typecheck: ok · npm test: 3039 passed (shared 16, api 1638, mcp 15, web 1370) · npm run test:int -w api: 227 passed · npm run format:check: ok · npm run test:e2e: 12 passed (запущено в окремому клоні 60d32db, щоб не перезбирати `apps/api/dist` під запущеним dev-сервером)

Не перевірялось: збірка Docker-образу API з runtime-імпортом `@crm/shared/system-notes` (її робить CI); відповіді Gemini наживо (взято з live-check.md).

## Вердикт: changes requested

Після рев'ю: Docker-образ API зібрано й запущено на порожній тимчасовій базі. Міграції пройшли, API стартував, імпорт `@crm/shared/system-notes` працює, `GET /api/health` — 200.
Запропоновані задачі: 1.1 → T-27, 1.2, 1.3 і 1.5 → T-28, 1.4 → T-29.

## Ітерація 2 (2026-12-15, e330524)
| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | apps/web/src/i18n/language.ts:12, apps/web/src/i18n/index.ts:9 | apps/web/src/pages/LoginPage.test.tsx:70, apps/web/src/i18n/index.test.ts:32 | ок |
| AC-2 | apps/web/src/hooks/useLanguage.ts:10, apps/web/src/pages/LoginPage.tsx | apps/web/src/pages/LoginPage.test.tsx:88, e2e/language.spec.ts:5 | ок |
| AC-3 | apps/web/src/App.tsx:113 | apps/web/src/App.test.tsx:503, apps/web/src/pages/PosPage.test.tsx:204 | ок |
| AC-4 | apps/web/src/App.tsx:106 | apps/web/src/App.test.tsx:603 (додатково перевірено в Chromium на 375 px) | ок |
| AC-5 | apps/web/src/i18n/language.ts:12 | apps/web/src/App.test.tsx:641 | ок |
| AC-6 | apps/web/src/i18n/language.ts:12 | apps/web/src/i18n/index.test.ts:57 | ок |
| AC-7 | apps/web/src/i18n/language.ts:12 | apps/web/src/i18n/index.test.ts:65, apps/web/src/hooks/useLanguage.test.tsx:32 | ок |
| AC-8 | apps/web/src/utils/money.ts, apps/web/src/utils/returnMessage.ts | apps/web/src/utils/money.test.ts:31, apps/web/src/utils/returnMessage.test.ts:27 | ок |
| AC-9 | apps/web/src/utils/date.ts | apps/web/src/utils/date.test.ts:34 | ок |
| AC-10 | apps/web/src/utils/markup.ts | apps/web/src/utils/markup.test.ts:31, apps/web/src/components/ProductCard.test.tsx:132 | ок |
| AC-11 | apps/web/src/utils/orderList.ts | apps/web/src/utils/orderList.test.ts:74 | ок |
| AC-12 | apps/web/src/components/ProductsTable.tsx | apps/web/src/components/ProductsTable.test.tsx:124 | ок |
| AC-13 | apps/api/src/receipts/receipts.service.ts:68 | apps/api/src/receipts/invoice-recognition/invoice-recognition.int.test.ts:182, apps/web/src/utils/errorMessage.test.ts:40 | ок |
| AC-14 | apps/api/src/sales/sale-returns.service.ts:127 | apps/api/src/sales/sale-returns.int.test.ts:490, apps/web/src/utils/errorMessage.test.ts:48 | ок |
| AC-15 | apps/api/src/common/validation-errors.ts, apps/api/src/auth/user-input.ts:50 | apps/api/src/app-setup.int.test.ts:83, apps/api/src/auth/user-input.test.ts:157, apps/web/src/utils/errorMessage.test.ts:117 | ок |
| AC-16 | apps/api/src/common/validation-errors.ts | apps/api/src/app-setup.int.test.ts:119, apps/web/src/utils/errorMessage.test.ts:177 | ок |
| AC-17 | apps/web/src/utils/errorMessage.ts | apps/web/src/utils/errorMessage.test.ts:186 | ок |
| AC-18 | apps/web/src/api/request.ts:46, :80 | apps/web/src/api/request.test.ts:261 | ок |
| AC-19 | apps/api/src/auth/auth.service.ts:31 | apps/api/src/auth/auth.service.test.ts:27, apps/web/src/utils/errorMessage.test.ts:72 | ок |
| AC-20 | apps/api/src/receipts/invoice-recognition/invoice-costs.ts, apps/web/src/utils/invoiceWarning.ts | apps/api/src/receipts/invoice-recognition/invoice-recognition.int.test.ts:142, apps/web/src/utils/invoiceWarning.test.ts:12 | ок |
| AC-21 | apps/api/src/common/api-errors.ts | apps/api/src/no-cyrillic.test.ts:81 | ок (зайвий запис в allow-list прибрано) |
| AC-22 | packages/shared/src/system-notes.ts, apps/web/src/components/MovementsTable.tsx:24 | packages/shared/src/system-notes.test.ts:46, apps/web/src/components/MovementsTable.test.tsx:150 | ок |
| AC-23 | apps/web/src/components/StockOperationForm.tsx:79 | apps/web/src/components/StockOperationForm.test.tsx:54 | ок |
| AC-24 | apps/web/src/utils/recognitionNote.ts, apps/web/src/pages/ReceiptsPage.tsx:193 | apps/web/src/pages/ReceiptsPage.test.tsx:367, :379 | ок |
| AC-25 | apps/api/src/report-questions/report-questions.dto.ts:38, apps/api/src/report-questions/system-instruction.ts | apps/api/src/report-questions/report-questions.dto.test.ts:102, apps/api/src/report-questions/report-questions.service.test.ts:650, apps/web/src/pages/reports/QuestionsReport.test.tsx:460; live-check.md | ок |
| AC-26 | apps/web/src/i18n/en.ts:655, apps/web/src/i18n/uk.ts:651, apps/web/src/i18n/i18next.d.ts | apps/web/src/i18n/dictionaries.test.ts, typecheck | ок |
| AC-27 | apps/web/src/i18n/ | apps/web/src/no-cyrillic.test.ts:53 | ок |
| AC-28 | e2e/*.spec.ts | e2e/language.spec.ts:5 | ок |

Задачі: T-01..T-29 позначені виконаними, у кожної свій коміт.

## Попередні зауваження
- [1.1] fixed: `recognition-note.ts` і його тест видалено, посилань у коді немає; тимчасовий запис прибрано з allow-list (apps/api/src/no-cyrillic.test.ts:10-18), guard проходить.
- [1.2] fixed: підказка посилається на “Running out” (apps/web/src/i18n/en.ts:217), тест — apps/web/src/components/ProductForm.test.tsx:122.
- [1.3] fixed: номер чека береться з `reports.receiptNumber` (apps/web/src/pages/reports/DiscountsReport.tsx:28), тести обома мовами — apps/web/src/pages/reports/DiscountsReport.test.tsx:49, :111.
- [1.4] fixed: ширину кнопки обмежено, ім'я обрізається (apps/web/src/components/UserMenu.tsx:18-21), тест — apps/web/src/components/UserMenu.test.tsx:58. У Chromium на 375 px з іменем із 50 символів кнопка закінчується на 359 px, горизонтальної прокрутки немає, перемикач мови видно, меню відкривається; на 320 px теж уміщається.
- [1.5] fixed: `confirm.currency` видалено з обох словників, використань немає.

## Нові зауваження
1. [minor] apps/web/src/components/SalesTable.tsx:34, apps/web/src/components/StocktakesTable.tsx:40 — заголовок колонки `№` записано в коді повз словник (CLAUDE.md: «No UI text outside the dictionaries»), хоча ReceiptsTable.tsx:32 бере такий самий заголовок із `receipts.number`. Пропущено в ітерації 1; на вигляд екранів зараз не впливає. Fix: винести обидва заголовки в словники.

## Перевірки
npm run typecheck: ok · npm test: 3034 passed (shared 16, api 1632, mcp 15, web 1371) · npm run test:int -w api: 227 passed · npm run format:check: ok · npm run test:e2e: 12 passed (усе запущено в окремому клоні e330524, щоб не чіпати запущені dev-сервери)

Тестів API на 6 менше, ніж в ітерації 1: це видалений `recognition-note.test.ts`.

Не перевірялось: відповіді Gemini наживо (взято з live-check.md); Docker-образ API після ітерації 1 повторно не збирався.

## Вердикт: approve

Після ітерації: зауваження 2.1 виправлено в T-30 (спільний ключ `common.number` для трьох таблиць); окремої ітерації рев'ю після цього не було.
