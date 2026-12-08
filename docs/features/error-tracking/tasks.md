# Задачі: Збір помилок у GlitchTip

Порядок: T-01 → T-02 → T-03, T-04, T-05 → T-06 → T-07 → T-08 → T-09.
- T-03, T-04 і T-05 потребують T-02 і не залежать одна від одної.
- T-06 (веб) не залежить від API і може йти паралельно з T-02…T-05.
- **T-09 — ручна перевірка зі справжнім GlitchTip і Telegram**, до неї потрібні всі інші задачі та налаштування власника.

Після кожної задачі `npm run typecheck` і `npm test` зелені; для T-03, T-04 і T-05 ще `npm run test:int -w api`. Жоден автотест не звертається до GlitchTip чи Telegram: `fetch` підміняється.

---

### [x] T-01 API: cleaning, Prisma messages, Node stack parser
Залежить від: — · Закриває: AC-16 (на рівні функцій)
Файли: нові `apps/api/src/error-tracking/scrub.ts`, `prisma-message.ts`, `node-stack-parser.ts` з тестами

Контекст (скопійовано, з джерелом):
- [spec.md#AC-16] Телефон («+380671234567», «380671234567», «0671234567») або email у тексті → «[прибрано]», решта тексту лишається.
- [contracts.md#Очищення] Шаблони `\+?380\d{9}`, окремі `0\d{9}`, email. Для помилок Prisma (`name` починається з `PrismaClient`) лишаються перший непорожній рядок, останній непорожній рядок і код з `code` або `errorCode`.
- [contracts.md#Звітувальник API] Парсер рядків стека Node для `createStackParser` з `@sentry/core`: формати `at fn (file:line:col)`, `at file:line:col`, `at async fn (...)`, `file://` шляхи.

Чек-ліст: чисті функції, без залежностей від Nest · 13-цифровий штрихкод не чіпається.
Definition of done: unit-тести на кожен шаблон, на штрихкод, на три види помилок Prisma (з `code`, з `errorCode`, без коду) і на кожен формат рядка стека.

---

### [x] T-02 API: config and reporter
Залежить від: T-01 · Закриває: AC-17, AC-18, AC-24, AC-25
Файли: нові `apps/api/src/error-tracking/error-tracking-config.ts`, `error-reporter.ts` з тестами, `error-tracking.module.ts`; `apps/api/src/app.module.ts`; `apps/api/package.json` і `package-lock.json` (`@sentry/core` 11)

Контекст (скопійовано, з джерелом):
- [contracts.md#Змінні оточення] `ERROR_TRACKING_DSN`, `ERROR_TRACKING_URL`, `SOURCE_COMMIT`: формати, тексти логів, неправильне значення не зупиняє API. Порожній DSN → «Error tracking is off».
- [contracts.md#Звітувальник API] `report(error, context)` і `warn(message, error, context)` не чекають і не кидають; тайм-аут 5 с; черга до 20; що подія містить і чого ніколи не містить; `user`: `{ id, role }`, `{ id: "mcp" }` або нічого; `flush(ms)` для аварійного виходу.
- [spec.md#AC-25] GlitchTip не відповідає → відповідь API не чекає.

Чек-ліст: значення змінних не логуються · `fetch` передається ззовні · `@sentry/node` не встановлюється.
Definition of done: unit-тести конфігурації (кожен рядок таблиці змінних) і звітувальника (форма envelope, адреса й `X-Sentry-Auth`, очищення, відсутність заборонених полів, черга, тайм-аут, вимкнений стан).

---

### [x] T-03 API: what gets reported
Залежить від: T-02 · Закриває: AC-1, AC-2, AC-3, AC-3a, AC-4, AC-5, AC-6, AC-7, AC-7a
Файли: новий `apps/api/src/error-tracking/report-exceptions.filter.ts` з тестом; `apps/api/src/main.ts`; `apps/api/src/sales/sales.service.ts`, `sale-returns.service.ts`, `apps/api/src/report-questions/ai-tools.ts` з тестами; `apps/api/src/error-tracking/error-tracking.int.test.ts`

Контекст (скопійовано, з джерелом):
- [contracts.md#таблиця «Де»] Глобальний фільтр: усе, що не `HttpException` або зі статусом ≥ 500, крім `/api/errors/*`; відповідь клієнту не змінюється. `process.on`: стек у лог, `report`, `flush` до 2 с, `process.exit(1)`. Фіскалізація: `warn('Fiscalization failed', error, { kind, number })`, `fingerprint: ['fiscalization-failed']`. `ai-tools`: `report(error, { tool })` без аргументів. SKIPPED і Gemini — нічого.
- [spec.md#AC-2] `400`, `401`, `403`, `404`, `413`, `429` → подій немає.

Чек-ліст: продаж і фіскалізація поводяться як раніше · тег `route` — шаблон шляху, а не реальний шлях з id.
Definition of done: unit-тести фільтра й сервісів; integration-тест на Postgres: збій після продажу дає одне попередження з номером чека, а відповідь `500` від справжнього маршруту дає подію з `route` `POST /api/sales`.

---

### [x] T-04 API: POST /api/errors/envelope
Залежить від: T-02 · Закриває: AC-12, AC-13, AC-14, AC-15, AC-15a (і серверну частину AC-19, AC-24)
Файли: нові `apps/api/src/error-tracking/envelope.controller.ts`, `envelope-intake.ts`, `rate-limit.ts` з тестами; `apps/api/src/main.ts` (розбір тексту лише на цьому маршруті); `apps/api/src/auth/access-matrix.test.ts`

Контекст (скопійовано, з джерелом):
- [contracts.md#POST /api/errors/envelope] Порядок: `413` → `400` (не envelope або `dsn` ≠ `https://crm@errors.invalid/1`) → `429` (60 за календарну хвилину на весь сервер; ліміт рахує лише запити, що пройшли) → `204`. Лишаються лише елементи `event`, очищені; підставляється справжній DSN; пересилання без очікування.
- [spec.md#AC-19] Значень полів браузера в події немає; є лише id і роль.

Чек-ліст: `@Public()`, CSRF як звичайно · помилки маршруту лише в лог · час для ліміту передається ззовні.
Definition of done: unit-тести розбору, перевірок і ліміту (59, 60, 61; нова хвилина; відхилені не рахуються); тест контролера з HTTP через Nest на 413, 400, 429, 204.

---

### [x] T-05 API: alerts webhook to Telegram
Залежить від: T-02 · Закриває: AC-20, AC-21, AC-22, AC-23
Файли: нові `apps/api/src/error-tracking/alerts.controller.ts`, `telegram-alerts.ts`, `alerts-config.ts` з тестами; `apps/api/src/auth/auth.decorators.ts`, `csrf.guard.ts` (`@SkipCsrf()`) з тестами; `apps/api/src/auth/access-matrix.test.ts`; `.env.example`, `docker-compose.prod.yml` (мережа `crm-errors`, змінні), `e2e/stand.ts`

Контекст (скопійовано, з джерелом):
- [contracts.md#POST /api/errors/alerts/:secret] Секрет за сталий час, інакше `404`; формат вебхука GlitchTip; текст повідомлення в Telegram; перші 5 проблем і «…і ще N»; завжди `200` після правильного секрету.
- [contracts.md#Змінні оточення] `ERROR_ALERT_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`: формати й тексти логів.
- [contracts.md#Як іде подія] Мережа `crm-errors` з `external: true`; `api` у `default` і `crm-errors` з псевдонімом `crm-api`.

Чек-ліст: токен бота не потрапляє в лог (він є в адресі Telegram) · `@SkipCsrf()` діє лише там, де стоїть.
Definition of done: unit-тести конфігурації, тексту повідомлення й контролера (404, 200 з Telegram, без Telegram, Telegram впав); тест CSRF-guard з `@SkipCsrf()` і без.

---

### [x] T-06 Web: browser errors
Залежить від: — · Закриває: AC-9, AC-10, AC-11, AC-19 (і браузерну частину AC-16)
Файли: нові `apps/web/src/errors/errorTracking.ts`, `apps/web/src/utils/scrub.ts` з тестами; `apps/web/src/api/request.ts` (`ApiError`) з тестом; `apps/web/src/main.tsx`; `apps/web/package.json` і `package-lock.json` (`@sentry/browser` 11)

Контекст (скопійовано, з джерелом):
- [contracts.md#Веб] `dsn: BROWSER_DSN`, `tunnel: '/api/errors/envelope'`, заголовок `X-Requested-With: crm`; лише `globalHandlers`, `linkedErrors`, `dedupe`; `sendDefaultPii: false`; `beforeSend` відкидає `ApiError` і очищує рядки; `ApiError` з `status` (`0` — сервер недоступний), текст той самий.
- [spec.md#AC-10] Помилка API не надсилається, навіть якщо її ніхто не обробив.

Чек-ліст: наявні повідомлення про помилки не змінюються · функція очищення дає ті самі результати, що й в API (однакові тестові випадки).
Definition of done: unit-тести `beforeSend` (ApiError, мережа, звичайна помилка, очищення) і `request.ts` (статус, текст, мережа).

---

### [x] T-07 Web: error screens, section and user
Залежить від: T-06 · Закриває: AC-8, AC-8a (і `section`, `user` для AC-19)
Файли: новий `apps/web/src/components/ErrorFallback.tsx` з тестом; `apps/web/src/App.tsx`, `apps/web/src/main.tsx` з тестами; `apps/web/package.json` і `package-lock.json` (`react-error-boundary` 6)

Контекст (скопійовано, з джерелом):
- [ux-flow.md] Межа розділу навколо `<main>` з ключем розділу і кнопкою «Відкрити знову» (`resetErrorBoundary`); коренева межа навколо `App` з «Оновити сторінку». Тексти «Щось пішло не так» і «Ми вже знаємо про це.». Перемикання розділу скидає межу.
- [contracts.md#Веб] `setUser({ id, role })` після входу, `setUser(null)` після виходу; тег `section`.

Чек-ліст: класів у нашому коді немає · `notifyError` для цих помилок не викликається.
Definition of done: тест компонента; page-тести `App`: розділ, що кидає помилку, показує заглушку при робочому меню; «Відкрити знову» показує його знову; зміна розділу скидає заглушку; помилка оболонки дає кореневу заглушку.

---

### [x] T-08 E2E: intake and webhook without GlitchTip
Залежить від: T-04, T-05, T-07 · Закриває: головний потік (AC-13, AC-15, AC-15a, AC-21, AC-24)
Файли: новий `e2e/error-tracking.spec.ts`

Контекст: стенд без змінних GlitchTip і Telegram. Через nginx і справжній API:
- правильний envelope → `204`;
- 201 КБ → `413`;
- чужий `dsn` → `400`;
- вебхук з будь-яким секретом → `404`;
- після входу сторінка працює й не показує заглушку.

Definition of done: `npm run test:e2e` — усі специфікації зелені.

---

### [x] T-09 Live check with GlitchTip and Telegram (manual)
Залежить від: T-01…T-08 і налаштувань власника · Закриває: — (підтверджує контракт для AC-1, AC-3a, AC-12, AC-20)
Файли: за потреби код і тести, `contracts.md`

Контекст: формат envelope, який приймає GlitchTip 7, і вебхук перевірено лише за кодом GlitchTip. Власник створює мережу `crm-errors`, встановлює GlitchTip, бота і змінні. Тоді з dev-стенду (або прод-стенду до мержу) надсилаються: помилка API, помилка браузера, тестове сповіщення GlitchTip.
Definition of done: усі три видно в GlitchTip і в Telegram; розбіжності виправлено в коді, тестах і `contracts.md`.

Результат (2026-12-07, dev-стенд → GlitchTip 7.0 на сервері через tailnet):
- Помилка браузера: `throw` на сторінці → `/api/errors/envelope` 204 → issue «Error: T-09 browser check», `mechanism: onerror`, `environment: production`, без користувача (вхід не виконано).
- Помилка API: `GET /api/receipts/99999999999` → 500 → issue `PrismaClientKnownRequestError`; текст скорочено до першого й останнього рядка та `(P2020)`; тег `route: GET /api/receipts/:id`; `user: { id: "1" }`; `extra` порожній; ні тіла, ні cookie, ні IP.
- Сповіщення: вебхук у форматі GlitchTip на `/api/errors/alerts/<секрет>` → 200 → повідомлення «Нова помилка в CRM / Error: T-09 Telegram check / T-09 / посилання» у Telegram.
- Розбіжність: GlitchTip відкидає `user.role`. Виправлено: роль ще й у тезі `role` (API `buildTags`, веб `setTrackedUser`), тести додано, `contracts.md` оновлено.
- Лишається перевірити після мержу: доставку вебхука GlitchTip → `http://crm-api:3000` у мережі `crm-errors` («Send test notification»).

## Handoff
Задач: 9. Далі: /implement error-tracking T-01..T-08.
