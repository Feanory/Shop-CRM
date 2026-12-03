# Задачі: Питання до звітів

Порядок: T-01 → T-02 → T-03 → T-04 → T-05 → T-06 → T-07 → T-08 → T-09. T-02 потребує T-01; T-03 ні від чого не залежить; T-04 потребує T-01; T-05 — T-03 і T-04; T-07 — T-05. **T-06 — ручна перевірка зі справжнім ключем власника**, до неї T-07…T-09 не починаємо.
Після кожної задачі `npm run typecheck` і `npm test` зелені; для T-01, T-04, T-05 ще `npm run test:int -w api`.
Жоден автотест не звертається до справжнього Gemini: `fetch` підміняється.

---

### [x] T-01 API: order list computed by the CRM
Залежить від: — · Закриває: AC-3…AC-12 (і серверну частину AC-2, AC-14, AC-17, AC-19)
Файли:
- `packages/shared/src/index.ts` (`OrderListItem`, `OrderList`)
- нові: `apps/api/src/reports/order-quantity.ts`, `apps/api/src/reports/order-list.service.ts` з тестами, `apps/api/src/reports/order-list.int.test.ts`
- `apps/api/src/reports/reports.controller.ts`, `reports.dto.ts`, `reports.module.ts` з тестами; `apps/api/src/auth/access-matrix.test.ts`

Контекст (скопійовано, з джерелом):
- [spec.md#Формула] `продано` = продажі мінус повернення за останні 30 × 24 год, не менше 0; `потреба` = продано × днів / 30, вгору; `замовити` = max(потреба, мінімальний залишок) − залишок; лише активні товари із `замовити` > 0.
- [spec.md#AC-3…AC-8] (продано, залишок, мінімум → замовити): 30, 4, 0 → 10; 30, 4, 20 → 16; 10, 0, 0 → 5; 0, 1, 3 → 2; 30, −2, 0 → 16; 30, 14, 0 → немає в списку.
- [spec.md#AC-9…AC-11] Продано 32, повернено 2 → «Продано» 30. Архівного товару немає. Єдиний продаж 31 добу тому → товару немає.
- [spec.md#AC-12] Порядок за брендом, потім за назвою, без бренду в кінці. 10 × 120,00 = 1200.00; ціна 0 → `sum: null`, у `total` не входить; усі `null` → `total: null`.
- [spec.md#AC-17] 7 днів замість 14: 30, 4, 0 → 3. Дні — ціле 1–90.
- [contracts.md#GET /api/reports/order-list] формат відповіді; `brand` без урахування регістру; `days` поза межами → `400`; продавець → `403`.

Чек-ліст: суми лише `Decimal`, у JSON рядками · запит параметризований · `@Roles('OWNER')` · повернення за датою повернення, як у `summary`.
Definition of done: unit `order-quantity.test.ts` — усі шість прикладів і 7 днів; integration `order-list.int.test.ts` — AC-9, AC-10, AC-11, AC-12, фільтр бренду на Postgres; `access-matrix.test.ts` містить маршрут.

---

### [x] T-02 Web: order list table and copying
Залежить від: T-01 · Закриває: AC-13 (і веб-частину AC-12, AC-17, AC-19)
Файли: нові `apps/web/src/components/OrderListTable.tsx`, `apps/web/src/utils/orderList.ts`, `apps/web/src/utils/clipboard.ts` з тестами; `apps/web/src/api/reports.ts` (`getOrderList`) з тестом

Контекст (скопійовано, з джерелом):
- [spec.md#AC-12] Колонки «Товар» (з артикулом), «Залишок», «Продано за 30 днів», «Замовити», «Сума», рядок «Разом»; 1200.00 → «1 200,00 грн»; `null` → «—».
- [spec.md#AC-13] Рядок для копіювання «Мус для волосся (KL-101) — 10 шт», без цін і бренду; «Список скопійовано»; збій → «Не вдалося скопіювати список».
- [spec.md#AC-17, AC-19] Заголовок «Запас на 7 днів», з брендом «Запас на 14 днів · Kallos».
- [ux-flow.md#Стани] немає `navigator.clipboard` → та сама помилка.

Чек-ліст: компонент без викликів API · `ReportTable` замість нової таблиці · гроші через `formatMoney` · відгук через `notify`.
Definition of done: component `OrderListTable.test.tsx`, unit `orderList.test.ts` і `clipboard.test.ts`.

---

### [x] T-03 API: Gemini client, config and error messages
Залежить від: — · Закриває: AC-23…AC-26, AC-31 (на рівні клієнта)
Файли: нові `apps/api/src/report-questions/gemini-config.ts`, `gemini-errors.ts`, `gemini-client.ts` з тестами; `.env.example`, `docker-compose.prod.yml`, `e2e/stand.ts` (`GEMINI_API_KEY: ''`)

Контекст (скопійовано, з джерелом):
- [contracts.md#Виклик Gemini] `POST https://generativelanguage.googleapis.com/v1beta/interactions`, `x-goog-api-key`, `store: false`, `thinking_level: "low"`; один спільний `AbortSignal` на все питання; без повторів.
- [contracts.md#Таблиця помилок] порожній ключ; `401`/`403`/`400` з `API_KEY_INVALID` у тілі; `429`; `5xx`, мережа, тайм-аут; інші `4xx` — тексти дослівно з таблиці.
- Живе тіло помилки хибного ключа: `[{"error":{"code":400,"status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]}}]` — це **масив**.
- [contracts.md#Змінні оточення] формати `GEMINI_API_KEY` і `GEMINI_MODEL`, тексти логів; неправильне значення не зупиняє API; ключ з пробілом → повідомлення AC-24 без запиту.

Чек-ліст: ключ, питання, відповіді й тіла не логуються, лише статус і код · без нової залежності · `fetch` передається ззовні, щоб підміняти в тестах.
Definition of done: unit-тести на кожен рядок таблиці помилок, на форму запиту і на те, що ключа немає в логах.

---

### [x] T-04 API: read-only data tools for the model
Залежить від: T-01 · Закриває: AC-32 (і дані для AC-17, AC-19, AC-28, AC-29)
Файли: нові `apps/api/src/report-questions/ai-sales.service.ts`, `ai-tools.ts`, `ai-tool-args.ts` з тестами, `ai-tools.int.test.ts`; `apps/api/src/reports/reports.module.ts` (експорт)

Контекст (скопійовано, з джерелом):
- [contracts.md#Інструменти моделі] сім інструментів, їхні параметри, поля й порядок рядків; `{ total, rows }`, до 100 рядків; рядки з **переліку дозволених полів**.
- [spec.md#AC-32] Продаж 500,00 02.12.2026 о 23:30 і 300,00 03.12.2026 о 00:30 за Києвом; запит за 2026-12-02 → виручка 500.00.
- [spec.md#AC-28] Без закупівельних цін, собівартості, прибутку, сум замовлення, клієнтів, користувачів, постачальників, приміток.
- [spec.md#AC-17] `days` поза 1–90 → помилка інструмента, а не список.

Чек-ліст: лише читання · межі днів через `kyivDayRange` · порядок рядків не залежить від закупівельних цін · `product_sales` і `dead_stock` — нові запити, наявний `deadStock` не використовується.
Definition of done: unit `ai-tool-args.test.ts`, `ai-tools.test.ts` (поля рядків, 100 рядків, `total`); integration `ai-tools.int.test.ts`: AC-32 і `dead_stock` за залишком на Postgres.

---

### [x] T-05 API: POST /api/report-questions
Залежить від: T-03, T-04 · Закриває: AC-27, AC-28, AC-29, AC-34 (і серверну частину AC-2, AC-15, AC-16, AC-18, AC-19, AC-21, AC-33)
Файли:
- `packages/shared/src/index.ts` (`QuestionTurn`, `AskQuestionRequest`, `AskQuestionResponse`)
- нові: `apps/api/src/report-questions/report-questions.controller.ts`, `report-questions.service.ts`, `report-questions.dto.ts`, `system-instruction.ts` з тестами, `report-questions.module.ts`, `report-questions.int.test.ts`
- `apps/api/src/app.module.ts`, `apps/api/src/auth/access-matrix.test.ts`

Контекст (скопійовано, з джерелом):
- [contracts.md#POST /api/report-questions] запит, відповідь `200` з `answer`, `orderList`, `error`; рівно одне з `answer` і `error` не `null`; `@Roles('OWNER')` і `@NoMcp()`.
- [contracts.md#Виклик Gemini] цикл: усі отримані `steps` назад без змін, потім `function_result` для кожного виклику; не більше 5 раундів; 60 с на все питання.
- [contracts.md#explainOrderList] у запит іде **результат інструмента `order_list`**, а не відповідь `GET /reports/order-list`; без інструментів; порожня відповідь → «AI не зміг пояснити список».
- [spec.md#AC-21] 501 символ або лише пробіли → `400`. [spec.md#AC-33] збій після `order_list` → `orderList` і `error` разом.
- [spec.md#AC-34] інструкція про прибуток, націнку, собівартість; сьогоднішня київська дата; звичайний текст.

Чек-ліст: контролер лише HTTP · нічого не пише в БД · тексти питань і відповідей не логуються.
Definition of done: unit-тести сервісу з підміненим клієнтом (раунди, історія, AC-27, AC-33, explain); integration `report-questions.int.test.ts` на Postgres з підміненим `fetch`: у всіх тілах запитів (обидва режими, всі сім інструментів) немає закупівельної ціни, сум замовлення, клієнта, продавця, постачальника і приміток (AC-28), а рядки таблиць після питання не змінилися (AC-29).

---

### [x] T-06 Live check with the owner's key (manual)
Залежить від: T-05 · Закриває: —  (підтверджує контракт Gemini для AC-15…AC-19)
Файли: `docs/features/report-questions/contracts.md`; за потреби `gemini-client.ts` і його тести

Контекст: форма відповіді Gemini взята з типів SDK і не перевірена справжнім ключем. Власник створює ключ в AI Studio і сам додає `GEMINI_API_KEY` у `.env`; ключ у чат не надсилає, файл `.env` ніхто з агентів не читає.
Кроки: через dev API поставити питання «Що замовити на наступний тиждень?», «Скільки продали вчора?» і уточнення «а тільки Kallos?»; перевірити, що модель викликає інструменти й повертає текст.
Definition of done: усі три питання отримали відповідь; розбіжності виправлено в клієнті, тестах і contracts.md.

---

### [x] T-06a API: fallback model
Залежить від: T-06 · Закриває: AC-35
Файли: `apps/api/src/report-questions/gemini-client.ts`, `gemini-config.ts`, `gemini-errors.ts`, `report-questions.service.ts` з тестами

Контекст (скопійовано, з джерелом):
- [spec.md#AC-35] Основна модель відповіла `5xx` або `429`, запасна відповіла → власник бачить відповідь без помилки. Не відповіли обидві → помилка запасної.
- [contracts.md#Запасна модель] Питання починається спочатку на `gemini-3.5-flash-lite`, у межах тих самих 60 с; збій мережі, тайм-аут та інші `4xx` запасну не викликають; якщо основна і є запасною, другої спроби немає.

Чек-ліст: той самий `AbortSignal` для обох моделей · нової змінної оточення немає · обидва режими (`explainOrderList` теж).
Definition of done: unit-тести сервісу: збій у першому і в другому раунді, обидві не відповіли, тайм-аут; у запиті запасної моделі немає кроків основної.

---

### [x] T-07 Web: question form, conversation, history
Залежить від: T-02, T-05 · Закриває: AC-18 (і веб-частину AC-19, AC-21, AC-22)
Файли: нові `apps/web/src/components/QuestionForm.tsx`, `QuestionTurns.tsx`, `apps/web/src/utils/questionHistory.ts`, `apps/web/src/types/questions.ts`, `apps/web/src/api/reportQuestions.ts` з тестами

Контекст (скопійовано, з джерелом):
- [spec.md#AC-18] Абзаци збережено, HTML показано як звичайні символи.
- [spec.md#AC-21, AC-22] Порожнє поле → «Запитати» неактивна; до 500 символів; під час відповіді індикатор, а поле, «Запитати», «Почати спочатку» і готові кнопки неактивні.
- [ux-flow.md#Історія для AI] останні 6 питань з відповіддю або таблицею; позначка про показаний список; відповідь до 4000 символів.

Чек-ліст: компоненти без викликів API · лише Mantine · без `useMemo`/`useCallback`.
Definition of done: component-тести форми й розмови, unit `questionHistory.test.ts`.

---

### [x] T-08 Web: «Питання» tab
Залежить від: T-06, T-07 · Закриває: AC-1, AC-2, AC-14, AC-15, AC-16, AC-20, AC-22, AC-30, AC-33
Файли: новий `apps/web/src/pages/reports/QuestionsReport.tsx` з тестом; `apps/web/src/pages/ReportsPage.tsx` з тестом

Контекст (скопійовано, з джерелом):
- [spec.md#AC-1] текст підказки дослівно; [spec.md#AC-2] продавець вкладки не бачить.
- [spec.md#AC-14] порожній список → «Замовляти нічого не треба», без запиту до AI. [spec.md#AC-15] таблиця до відповіді AI. [spec.md#AC-16, AC-33] помилка під таблицею.
- [spec.md#AC-20] «Почати спочатку» і зміна вкладки «Звітів» стирають розмову. [spec.md#AC-30] тексти готових питань дослівно.
- [ux-flow.md#Стани] помилка без таблиці → `notifyError`, питання лишається в полі.

Чек-ліст: сторінка тримає стан, компоненти презентаційні · відгук через `notify` · `keepMounted={false}` не змінюється.
Definition of done: page-тест `QuestionsReport.test.tsx` на кожен критерій; `ReportsPage.test.tsx` — вкладка лише для власника.

---

### [x] T-09 E2E: order list without AI
Залежить від: T-08 · Закриває: головний потік (AC-1, AC-2, AC-3, AC-13, AC-16, AC-23)
Файли: новий `e2e/report-questions.spec.ts`

Контекст: стенд працює без ключа Gemini. Власник проводить продаж, відкриває «Звіти» → «Питання» → «Що замовити?», бачить товар у таблиці, текст AC-23 під нею і копіює список. Власне питання показує той самий текст у сповіщенні. Продавець вкладки не бачить.
Чек-ліст: специфікації ділять одну БД, перевірки не залежать від порядку · дозвіл на буфер обміну задає сам тест.
Definition of done: `npm run test:e2e` — усі специфікації зелені.

---

### [ ] T-10 (review 1.1) API: exact brand filter
Залежить від: T-01 · Закриває: зауваження 1.1 (AC-19)
Файли: `apps/api/src/reports/order-list.service.ts` і `order-list.int.test.ts`, `apps/api/src/report-questions/ai-sales.service.ts` (спільне екранування) з тестами

Контекст: `equals` з `mode: 'insensitive'` у Prisma стає `ILIKE`, тож `%` і `_` у бренді працюють як шаблони. «100% pure» не має показувати «100 X Pure», а «a_b» — «AXB».
Definition of done: integration-тест на Postgres з обома прикладами; екранування в одному місці.

---

### [ ] T-11 (review 1.2) Web: loader while the order list is loading
Залежить від: T-08 · Закриває: зауваження 1.2 (AC-22)
Файли: `apps/web/src/pages/reports/QuestionsReport.tsx` з тестом

Контекст: після «Що замовити?» питання з індикатором має з'явитися одразу, ще до відповіді `getOrderList`. Якщо `getOrderList` впав, питання зникає і показується `notifyError`, як і зараз.
Definition of done: page-тест з відповіддю `getOrderList`, яка ще чекає.

## Handoff
Задач: 12. Далі: /implement report-questions T-01..T-05.
