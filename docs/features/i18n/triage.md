# Triage: Інтернаціоналізація (англійська за замовчуванням, українська на вибір)

Дата: 2026-12-15 · Гілка: `feature/i18n`

## Задача
Інтерфейс CRM зараз лише українською. Код і проєкт треба показувати на співбесідах, тож за замовчуванням має бути англійська, а українська — на вибір (перемикач EN/УКР у шапці й на сторінці входу, вибір у `localStorage`). Бібліотека — react-i18next з типізованими ключами. Гроші, дати, відсотки й множини форматуються за мовою. API повертає англійські повідомлення помилок і стабільний `code` (типи в `packages/shared`), web перекладає помилку за кодом. Українською лишаються дані (назви, нотатки), промпти Gemini, Telegram-сповіщення й шаблони парсингу Торгсофт.

## Що зачіпає (від scout)
**Web** (86 файлів з кирилицею поза тестами, ~100 тест-файлів):
- `apps/web/src/main.tsx:14` — підписи `ModalsProvider`; i18n-провайдера немає. `App.tsx:40-49` (меню), `:91-105` (шапка, місце для перемикача поруч з `UserMenu`), `components/UserMenu.tsx:14-23`, `pages/LoginPage.tsx:30-32`, `components/LoginForm.tsx:31-43`, `components/ErrorFallback.tsx:11-12`.
- `src/test/render.tsx:11` — обгортка тестів, сюди додається i18n.
- Локаль `'uk-UA'` жорстко: `utils/date.ts:1-2`, `utils/money.ts:1,11` (« грн» вручну), `utils/markup.ts:1`, `utils/discount.ts:30`, `utils/orderList.ts:7-18` (множини вручну). `utils/returnMessage.ts` пише «₴», а `money.ts` — «грн».
- Підписи в utils: `fiscalStatus`, `paymentMethod`, `movementType`, `receiptStatus`, `stocktakeStatus`, `returnStatus`, `returnMessage`, `saleSource`, `period`, `reportGroups`, `clipboard`, `notify.ts:6-16`, `confirm.tsx:18`, `receiptDraft.ts:65-68`, `questionHistory.ts:15-17`, валідація в `productForm`, `supplierForm`, `userForm`, `invoiceForm`.
- Помилки API: `api/request.ts:33-53` читає лише `body.message` (масив від ValidationPipe склеюється), `utils/errorMessage.ts:2`.

**API** (формат помилки — стандартний Nest `{ statusCode, message, error }`, поля `code` немає):
- Глобальний фільтр `error-tracking/report-exceptions.filter.ts:33-68` (лише репортить 5xx), `main.ts:16` ValidationPipe.
- Українські повідомлення в ~14 модулях: `auth/` (`auth.service.ts:20,30`, `auth.guard.ts:55,80`, `csrf.guard.ts:31`, `roles.guard.ts:75`, `auth.controller.ts:14`, `users.service.ts:16-22`, `user-input.ts:18-22`), `sales/` (`sales.service.ts:62,116`, `sale-totals.ts:65`, `sale-returns.service.ts:126-160`, `store-date.ts:14`, `return-request.ts:3-7`), `receipts/` (`receipts.service.ts:67,236`, `invoice-recognition.dto.ts:14-16`, `invoice-recognition.service.ts:18-20,49-59,86,143`, `recognize-body.ts:11-22`, `recognition-response.ts:32`, попередження `invoice-costs.ts:34-51`, `recognition-note.ts:6`), `stocktakes/stocktakes.service.ts` (10 місць), `report-questions/` (`gemini-errors.ts:2-6`, `report-questions.dto.ts:13`, `report-questions.service.ts:15-16`), `error-tracking/envelope.controller.ts:42,45`.
- Уже англійською: `products.service.ts`, частина `receipts.service.ts`, `suppliers.service.ts:25`.
- Лишити українською: промпти `receipts/invoice-recognition/system-instruction.ts`, `recognition-request.ts:49`, `report-questions/system-instruction.ts`, `report-questions.service.ts:85-86`; `telegram-alerts.ts`; `scrub.ts:1` (і web-копія); `torgsoft-import/*` (парсинг і нотатки); `products.service.ts:129`, `users.bootstrap.ts:7` (дані в БД). Фіскальний чек (`fiscal.service.ts`) — заглушка без тексту.

**Auth:** українські лише тексти повідомлень; поведінка від тексту не залежить.
**Prisma:** налаштувань користувача немає (`User`, `schema.prisma:313-329`); мова в `localStorage` міграції не потребує.
**e2e:** українські селектори в `auth.spec.ts`, `auth.ts`, `error-tracking.spec.ts`, `invoice-recognition.spec.ts`, `report-questions.spec.ts`, `sale-returns.spec.ts`, `pos-name-search.spec.ts`.
**MCP:** лише приклад «ваніль» в описі інструмента — лишити.

## Шлях: easy
Причина: жодне hard-правило не спрацювало — без міграції (мова в `localStorage`), розрахунки грошей і склад не змінюються (лише форматування для показу), промпти Gemini не змінюються, у auth міняються тільки тексти повідомлень. Але це не fast: новий контракт помилок API (`code`), зміна багатьох файлів і нова поведінка (перемикач мови). Через рішення про бібліотеку й формат помилок раджу `/design` з ADR.

## Handoff
Далі: /spec i18n
