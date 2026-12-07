# Контракти: Збір помилок у GlitchTip

Рішення про GlitchTip і про власний легкий звітувальник — у [ADR 0006](../../adr/0006-error-tracking.md).

## Схема БД
Змін і міграції немає.

## Як іде подія (AC-12, AC-20)
```
браузер ──POST /api/errors/envelope──> nginx (basic auth) ──> API ──мережа crm-errors──> GlitchTip
API (власні помилки) ─────────────────────────────────────мережа crm-errors──> GlitchTip
GlitchTip ──вебхук──мережа crm-errors──> API /api/errors/alerts/<секрет> ──HTTPS──> Telegram
```
- `crm-errors` — окрема Docker-мережа на сервері. Власник створює її один раз (`docker network create crm-errors`).
- У `docker-compose.prod.yml` сервіс `api` отримує мережі `default` і `crm-errors` (повна форма запису, з `aliases: [crm-api]` у `crm-errors`), а на верхньому рівні `networks: { crm-errors: { external: true } }`. Без `default` API втратив би зв'язок із `db` і nginx. У GlitchTip (сервіс у Coolify) мережа додається так само, з псевдонімом `glitchtip`.
- Псевдоніми не змінюються між деплоями, на відміну від імен контейнерів.
- У GlitchTip потрібне `GLITCHTIP_ALLOW_PRIVATE_IPS=true`, інакше він не надсилає вебхук на внутрішню адресу.

## API

### `POST /api/errors/envelope` (AC-9, AC-11…AC-15a, AC-19, AC-24)
- `@Public()`. Перевірку CSRF проходить звичайно: браузер додає `X-Requested-With: crm`.
- Тіло — envelope Sentry як текст (`text/plain` або `application/x-sentry-envelope`), розбирається лише на цьому маршруті, до 200 КБ.
- Перший рядок — заголовок із `dsn`. Він має дорівнювати `BROWSER_DSN = "https://crm@errors.invalid/1"`. Справжнього DSN браузер не знає.
- API перевіряє ліміт, лишає в envelope лише елементи типу `event`, очищує їх (AC-16, AC-19), підставляє справжній DSN і пересилає `POST {ERROR_TRACKING_URL}/api/{projectId}/envelope/` із `X-Sentry-Auth`. Відповіді GlitchTip не чекає.

Перевірки йдуть у такому порядку, і перші три виконуються завжди, навіть коли збір вимкнений:

| Випадок | Відповідь | AC |
|---|---|---|
| 1. Тіло більше 200 КБ | `413` | AC-13 |
| 2. Не envelope, або `dsn` інший | `400` | AC-15 |
| 3. Ліміт 60 подій за календарну хвилину (на весь сервер) вичерпано | `429` | AC-14 |
| 4. Збір вимкнений: подія відкидається | `204` | AC-15a, AC-24 |
| 5. Прийнято й переслано (або GlitchTip не відповів) | `204` | AC-12, AC-15a |

Ліміт рахує лише запити, що дійшли до кроку 3 і пройшли його.

Помилки самого маршруту лише пишуться в лог (AC-7a).

### `POST /api/errors/alerts/:secret` (AC-20…AC-23)
- `@Public()` і новий `@SkipCsrf()`: GlitchTip не вміє додавати заголовки.
- Звертаються лише внутрішньою мережею: `http://crm-api:3000/api/errors/alerts/<ERROR_ALERT_SECRET>`.
- Секрет порівнюється за сталий час. Інший секрет або `ERROR_ALERT_SECRET` не заданий → `404`.
- Тіло — вебхук GlitchTip: `{ "text", "attachments": [{ "title", "title_link", "text", "fields": [{ "title", "value" }] }] }`. В одному запиті може бути кілька проблем.
- Для перших 5 attachments надсилається одне повідомлення `POST https://api.telegram.org/bot<TOKEN>/sendMessage`, без `parse_mode` і з `disable_web_page_preview: true`:
  ```
  Нова помилка в CRM
  <title>
  <text>
  <title_link>
  ```
  Далі «…і ще N», якщо їх більше.
- Відповідь `200` завжди після правильного секрету, зокрема коли Telegram недоступний (лог без токена, AC-22) або не налаштований (лог «Telegram alerts are off», AC-23).
- Помилки маршруту лише в лог (AC-7a).

## Звітувальник API (`error-reporter`)
Власний клас на `@sentry/core` 11 (`makeDsn`, `createEventEnvelope`, `serializeEnvelope`, `exceptionFromError`, `createStackParser`) і власному парсері рядків стека Node. `@sentry/node` і OpenTelemetry не використовуються.
- `report(error, context)` і `warn(message, error, context)` не чекають відправки й ніколи не кидають. Тайм-аут 5 с, не більше 20 подій у черзі. GlitchTip вимкнений → нічого не робить.
- **Подія містить:** `exception` (тип, текст після очищення, кадри стека), `level`, `environment: "production"`, `release` (з `SOURCE_COMMIT`, якщо є), теги `route` (`POST /api/sales`, шаблон з `request.route.path`) і `section` чи `tool` за потреби, `user: { id, role }` або `{ id: "mcp" }`. GlitchTip 7 зберігає в `user` лише стандартні поля (`id`, `username`, `email`, `ip_address`) і відкидає `role`, тому роль ще й у тезі `role` (перевірено в T-09).
- **Подія ніколи не містить** (AC-17): тіла, рядка запиту, заголовків, cookie, IP.
- **Очищення (AC-16):**
  - у кожному рядку події `\+?380\d{9}`, окремі `0\d{9}` і email замінюються на «[прибрано]» (та сама функція є у вебі);
  - помилки Prisma (`name` починається з `PrismaClient`) скорочуються, бо посередині повного тексту є аргументи запиту. Лишаються перший непорожній рядок (де викликано, наприклад «Invalid `prisma.sale.create()` invocation»), останній непорожній рядок (причина, наприклад «Can't reach database server at `db:5432`») і код з `code` або `errorCode`, якщо він є.

| Де | Що | AC |
|---|---|---|
| Глобальний фільтр винятків (`APP_FILTER`, на основі `BaseExceptionFilter`) | `report` для всього, що не `HttpException` або має статус ≥ 500, крім маршрутів `/api/errors/*`. Відповідь клієнту не змінюється. | AC-1, AC-2, AC-7a |
| `process.on('unhandledRejection' / 'uncaughtException')` у `main.ts` | стек у лог через `Logger` (як Node друкує зараз), `report`, потім чекати відправки до 2 с і `process.exit(1)` | AC-7, AC-24 |
| `sales.service.ts`, `sale-returns.service.ts` (`fiscalize`, catch) | `warn('Fiscalization failed', error, { kind: 'sale' \| 'return', number })`: текст і стек помилки в події, `fingerprint: ['fiscalization-failed']` | AC-3, AC-3a |
| `fiscal.service.ts` SKIPPED, Gemini (`GeminiError`) | нічого | AC-4, AC-5 |
| `ai-tools.ts` (catch) | `report(error, { tool })`, без аргументів | AC-6 |

## Веб
- `@sentry/browser` 11 з `dsn: BROWSER_DSN`, `tunnel: '/api/errors/envelope'`, `transportOptions.headers: { 'X-Requested-With': 'crm' }`.
- Лише інтеграції `globalHandlers`, `linkedErrors`, `dedupe`: без хлібних крихт, трасування й запису сесій. `sendDefaultPii: false`.
- `beforeSend`: відкидає `ApiError` (AC-10) і очищує рядки (AC-16).
- `request.ts` кидає `ApiError` з полем `status` (`0` — сервер недоступний), щоб помилки API відрізнялися від інших. Текст повідомлення той самий.
- `setUser({ id, role })` і `setTag('role', role)` після входу, `setUser(null)` і `setTag('role', undefined)` після виходу (AC-18, AC-19). Тег `section` — поточний розділ (AC-8).
- Межі помилок — `react-error-boundary` 6: класів у нашому коді немає. Деталі в [ux-flow.md](ux-flow.md).

## Спільні типи
Немає: контракти внутрішні для кожного застосунку.

## Змінні оточення (API)
Усі необов'язкові. Неправильне значення пише рядок у лог при старті і вимикає свою частину, але **не зупиняє API**.

| Змінна | Формат | Порожня | Неправильна |
|---|---|---|---|
| `ERROR_TRACKING_DSN` | DSN із GlitchTip: `https://<key>@<host>/<projectId>` | збір вимкнений, лог «Error tracking is off» (AC-24) | лог «ERROR_TRACKING_DSN is not a valid DSN; error tracking is off» |
| `ERROR_TRACKING_URL` | внутрішня адреса GlitchTip, `http://glitchtip:8000` | збір вимкнений, той самий лог | лог «ERROR_TRACKING_URL is not a valid URL; error tracking is off» |
| `ERROR_ALERT_SECRET` | 32+ символи `A-Za-z0-9_-` | вебхук → `404` | лог «ERROR_ALERT_SECRET must be 32+ characters of A-Za-z0-9_-; alerts webhook is off» |
| `TELEGRAM_BOT_TOKEN` | `<цифри>:<30+ символів A-Za-z0-9_->` | лог «Telegram alerts are off» | лог «TELEGRAM_BOT_TOKEN has a wrong format; Telegram alerts are off» |
| `TELEGRAM_CHAT_ID` | ціле, можна з мінусом | як для токена | лог «TELEGRAM_CHAT_ID must be a number; Telegram alerts are off» |
| `SOURCE_COMMIT` | будь-який рядок, його передає Coolify | без `release` | — |

У логи значення не потрапляють. Нові змінні додаються в `.env.example` і `docker-compose.prod.yml`. `e2e/stand.ts` задає їх порожніми.

## Шлях у продакшн
- **Браузер:** Funnel → nginx (basic auth) → `/api/errors/envelope`. Ліміт тіла nginx 20 МБ, API — 200 КБ.
- **API → GlitchTip і GlitchTip → API:** лише мережа `crm-errors`. Публічних адрес у GlitchTip немає, його інтерфейс доступний через Tailscale.
- **API → Telegram:** вихідний HTTPS.
- **CI, тести:** без цих змінних. Тести підміняють `fetch` і не звертаються ні до GlitchTip, ні до Telegram.

## Покриття AC
| AC | Контракт |
|---|---|
| AC-1, AC-2, AC-7a | глобальний фільтр |
| AC-3, AC-3a, AC-4, AC-5, AC-6 | таблиця «Де» |
| AC-7 | `process.on` |
| AC-8, AC-8a | ux-flow |
| AC-9, AC-10, AC-11, AC-19 | веб і `POST /api/errors/envelope` |
| AC-12…AC-15a, AC-24 | `POST /api/errors/envelope` |
| AC-16, AC-17, AC-18 | звітувальник API, очищення |
| AC-20…AC-23 | `POST /api/errors/alerts/:secret` |
| AC-25 | `report` не чекає відправки |

## Handoff
Ендпоінтів: 2 нові. Міграції немає. ADR 0006. Далі: /tasks error-tracking.
