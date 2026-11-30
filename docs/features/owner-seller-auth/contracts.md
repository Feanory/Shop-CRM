# Контракти: Авторизація «власник / продавець»

Схема сесій, CSRF, хешування, місце перевірки прав і MCP-токен — у [ADR 0003](../../adr/0003-auth.md). Тексти помилок сервер віддає українською, їх показує `notifyError`.

Формат помилки — `{ "statusCode": 400, "message": "<один рядок українською>" }`. Нові роути (`/auth/*`, `/users*`) не покладаються на `class-validator`: їхні DTO мають `@Allow()` (як `CreateSaleReturnDto`), а тіло перевіряє чиста функція (`auth/user-input.ts`), яка кидає `BadRequestException` з одним рядком у порядку: ім'я → логін → пароль → роль. Глобальний `ValidationPipe` не змінюється.

Успішні дії без даних відповідають `200 { "ok": true }`, а не `204`, бо `request.ts` завжди читає JSON (як `{ deleted: true }` у приходах).

## Схема БД (Prisma)

### Нові моделі
```prisma
enum Role {
  OWNER
  SELLER
}

model User {
  id           Int          @id @default(autoincrement())
  /// lower-cased and trimmed on write; 3–32 chars of [a-z0-9._-] (AC-3, AC-24)
  login        String       @unique @db.VarChar(32)
  /// display name, stored trimmed, 1–50 chars (AC-24)
  name         String       @db.VarChar(50)
  /// lower(trim(name)), written by the service with name; enforces AC-23a in the DB
  nameKey      String       @unique @db.VarChar(50)
  /// "scrypt$N$r$p$salt$hash", never returned by the API
  passwordHash String
  role         Role
  isActive     Boolean      @default(true)
  createdAt    DateTime     @default(now())
  sessions     Session[]
  sales        Sale[]
  saleReturns  SaleReturn[]
}

model Session {
  id        Int      @id @default(autoincrement())
  /// sha256 of the cookie token, hex
  tokenHash String   @unique @db.Char(64)
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  userId    Int
  createdAt DateTime @default(now())
  /// sliding: moved to now() + 30 days on every authenticated request (AC-4)
  expiresAt DateTime

  @@index([userId])
  @@index([expiresAt])
}
```
`nameKey` — звичайна колонка з `@unique`, тож Prisma знає про обмеження і не видалить його наступною міграцією. Порушення унікальності `login` / `nameKey` (`P2002`) перетворюється на `409` навіть при одночасних запитах.

### Зміни в наявних моделях
- `Sale.userId Int?` + `user User? @relation(fields: [userId], references: [id], onDelete: Restrict)`, `@@index([userId])` — автор продажу (AC-17). `Restrict` не дає видалити користувача з продажами на рівні БД (AC-27).
- `SaleReturn.userId Int?` + `user User?` так само — хто провів повернення (AC-18).

### Міграція `<timestamp>_users_and_sessions`
- Створює enum `Role`, таблиці `User`, `Session` з індексами.
- Додає nullable `Sale.userId`, `SaleReturn.userId` з індексами і зовнішніми ключами `ON DELETE RESTRICT`. Наявні продажі та повернення отримують `NULL` — у UI «—» (AC-19).
- Користувачів міграція не створює: першого власника створює API при старті (AC-30).

## Автентифікація і права (усі роути)

Порядок перевірок для кожного запиту (глобальні guard-и, до валідації тіла):
1. **Принципал.** Якщо є заголовок `X-Api-Token` — лише він: збіг з `MCP_API_TOKEN` → принципал MCP; не збіг або токен у API не задано → `401 «Потрібен вхід»` (cookie при цьому ігнорується). Інакше — cookie `crm_session` з дійсною сесією увімкненого користувача. Роути `@Public()` (`GET /api/health`, `POST /api/auth/login`) принципала не вимагають; решта без принципала → `401 «Потрібен вхід»` (AC-7, AC-25, AC-35).
2. **CSRF.** Кожен не-GET запит без `X-Api-Token`, включно з публічним `POST /auth/login`, має заголовок `X-Requested-With: crm`, інакше `403 «Недостатньо прав»` (ADR 0003 §2).
3. **MCP лише читає.** Принципал MCP має права власника, але лише `GET` і не `/api/users*`, не `/api/auth/*`; інше — `403 «Недостатньо прав»` (AC-33, AC-34). Зокрема `POST /auth/logout` з токеном MCP → `403`.
4. **Роль.** Роут з `@Roles('OWNER')` для продавця → `403 «Недостатньо прав»` (AC-8).
5. **Заборонені поля продавця** (`@SellerForbids(...)`, перевіряється guard-ом на сирому тілі й query, тобто до `ValidationPipe`): ключ `purchasePrice` у тілі `POST/PATCH /products` з будь-яким значенням (зокрема `0`, `null`, `"abc"`, `-1`) або `sort=purchasePrice` у `GET /products` → `403 «Недостатньо прав»`, нічого не змінено (AC-9a, AC-13).
6. **Відповідь.** Продавцю з усіх відповідей видаляються ключі `purchasePrice`, `unitCost`, `cost`, `profit`, `costValue`, `shortageCost`, `surplusCost` на будь-якій глибині (AC-9, AC-11, AC-14, AC-15, AC-16).
7. **Ковзна cookie.** Кожна успішна відповідь на запит з cookie-сесією, окрім `POST /auth/logout` (він ставить лише `Max-Age=0`), повторно ставить `Set-Cookie: crm_session=<той самий токен>; …; Max-Age=2592000`, тож і cookie, і `Session.expiresAt` живуть 30 днів від останнього запиту (AC-4).

### Матриця доступу продавця до наявних роутів
`✓` — дозволено (відповідь без собівартості), `✗` — `403 «Недостатньо прав»` (AC-8).

| Роут | Продавець |
|---|---|
| `GET /products`, `GET /products/filter-options`, `GET /products/:id`, `GET /products/barcode/:code`, `GET /products/:id/movements` | ✓; `GET /products?sort=purchasePrice` — ✗ (AC-9a) |
| `POST /products`, `PATCH /products/:id` | ✓, якщо в тілі немає ключа `purchasePrice`; інакше ✗ (AC-12, AC-13) |
| `POST /products/:id/write-off` | ✓ (AC-14) |
| `POST /products/:id/inventory`, `POST /products/receipts` | ✗ |
| `/receipts*`, `/stocktakes*` (усі методи) | ✗ |
| `GET /suppliers`, `GET /suppliers/:id` | ✓ |
| `POST /suppliers`, `PATCH /suppliers/:id` | ✗ |
| `GET /reports/summary`, `GET /reports/sales-by-day`, `GET /reports/sales-by-group` | ✓ (AC-15) |
| `GET /reports/low-stock`, `GET /reports/discounts`, `GET /reports/stock-value`, `GET /reports/dead-stock`, `GET /reports/movements` | ✗ (вкладки «Склад», «Знижки», «Неліквід», «Рухи») |
| `GET /sales`, `GET /sales/:id`, `POST /sales`, `POST /sales/:id/returns` | ✓, для будь-якого чека (AC-16, AC-18) |
| `/users*` | ✗ |

## API: нові роути

### `POST /api/auth/login` (AC-1, AC-2, AC-3)
Публічний, але потребує `X-Requested-With: crm`. Запит:
```json
{ "login": " Olena ", "password": "kasa2026!" }
```
Логін обрізається і переводиться в нижній регістр перед пошуком; пароль — як є. Хеш перевіряється завжди: для неіснуючого логіна — проти фіктивного хеша, для вимкненого — проти його справжнього, і лише після цього перевіряється `isActive`, тож час відповіді однаковий (ADR §3).
Відповідь `200` + `Set-Cookie: crm_session=<token>; HttpOnly; SameSite=Strict; Path=/api; Max-Age=2592000[; Secure]`:
```json
{ "id": 2, "name": "Олена", "login": "olena", "role": "SELLER" }
```
Помилки: `401 «Невірний логін або пароль»` — немає такого логіна, неправильний пароль або користувач вимкнений (однаково для всіх трьох); `400 «Вкажіть логін і пароль»` — `login` чи `password` не рядок або порожній.

### `POST /api/auth/logout` (AC-5)
Видаляє поточну сесію і відповідає `200 { "ok": true }` + `Set-Cookie: crm_session=; Max-Age=0; Path=/api`. Без дійсної сесії — `401 «Потрібен вхід»` (клієнт вважає це успішним виходом, див. ux-flow). З токеном MCP — `403`.

### `GET /api/auth/me` (AC-1, AC-6, AC-10)
Відповідь `200`: `CurrentUser` (як у логіні). `401 «Потрібен вхід»` — немає сесії, вона прострочена, користувача вимкнено. Для принципала MCP — `403 «Недостатньо прав»`.

### `POST /api/auth/password` (AC-29)
Будь-який увійшлий користувач (не MCP). Запит:
```json
{ "currentPassword": "kasa2026!", "newPassword": "kasa2027!" }
```
Відповідь `200 { "ok": true }`. Видаляє всі інші сесії цього користувача, поточна лишається.
Помилки (перевіряються в цьому порядку): `400 «Пароль має бути щонайменше 8 символів»` — новий пароль; `400 «Поточний пароль невірний»`.

### `GET /api/users` (AC-21) — лише власник
Відповідь `200`, відсортовано за `name`:
```json
[{ "id": 1, "name": "Власник", "login": "owner", "role": "OWNER", "isActive": true, "createdAt": "2026-12-01T08:00:00.000Z" }]
```

### `POST /api/users` (AC-22, AC-23, AC-23a, AC-24) — лише власник
Запит:
```json
{ "name": "Іван", "login": "ivan", "password": "sklad2026", "role": "SELLER" }
```
Ім'я зберігається обрізаним, логін — обрізаним і в нижньому регістрі. Відповідь `201`: `UserSummary`.
Помилки (перша, що спрацювала):
- `400 «Вкажіть ім'я»` — ім'я відсутнє або порожнє після обрізання;
- `400 «Ім'я: до 50 символів»` — довше за 50 символів після обрізання;
- `400 «Логін: 3–32 символи, латиниця, цифри, . _ -»`;
- `400 «Пароль має бути щонайменше 8 символів»`;
- `400 «Невідома роль»` — `role` не `OWNER` / `SELLER`;
- `409 «Логін уже зайнятий»` — логін збігається без урахування регістру;
- `409 «Ім'я вже зайняте»` — ім'я збігається без урахування регістру і пробілів на краях.

### `PATCH /api/users/:id` (AC-24a, AC-24b, AC-25, AC-28) — лише власник
Запит (усі поля необов'язкові; інші ключі, зокрема `login` і `password`, ігноруються):
```json
{ "name": "Іван К.", "role": "OWNER", "isActive": false }
```
Відповідь `200`: `UserSummary`.
- `isActive: false` видаляє всі сесії користувача (AC-25); `true` — лише вмикає, пароль не змінюється.
- Зміна `role` сесій не чіпає; права діють з наступного запиту, бо роль читається з `User` при кожному запиті (AC-24b).
Помилки: `404 «Користувача не знайдено»`; для імені й ролі — як у створенні; `409 «Не можна вимкнути, видалити чи понизити себе»` — `:id` = поточний користувач і `isActive: false` або `role: "SELLER"` (зміна власного імені дозволена).

### `PUT /api/users/:id/password` (AC-26) — лише власник
Запит: `{ "password": "nova2026!" }`. Відповідь `200 { "ok": true }`. Видаляє всі сесії цього користувача.
Помилки: `404 «Користувача не знайдено»`; `400 «Пароль має бути щонайменше 8 символів»`; `409 «Свій пароль змінюйте через «Змінити пароль»»` — `:id` = поточний користувач.

### `DELETE /api/users/:id` (AC-27, AC-28) — лише власник
Відповідь `200 { "ok": true }`; сесії видаляються каскадом.
Помилки: `404 «Користувача не знайдено»`; `409 «Не можна вимкнути, видалити чи понизити себе»` — `:id` = поточний користувач; `409 «Користувач має продажі або повернення, вимкніть його замість видалення»` — є `Sale` або `SaleReturn` з цим `userId` (перевірка в сервісі плюс FK `Restrict` як запобіжник).

## API: зміни в наявних роутах

### `POST /api/sales` (AC-17)
Зберігає `Sale.userId` = id поточного користувача. Тіло і форма відповіді без змін (продавцю — без собівартості).

### `POST /api/sales/:id/returns` (AC-18)
Зберігає `SaleReturn.userId` = id поточного користувача. Відповідь `SaleReturn` отримує поле `userName`.

### `GET /api/sales` і `GET /api/sales/:id` (AC-17…AC-20)
- `SaleListItem` і `SaleDetail` отримують `sellerName: string | null` — `User.name` автора або `null` (старі та імпортовані чеки, AC-19). Вимкнений автор показується так само (AC-20).
- Кожне `SaleReturn` у `SaleDetail.returns` отримує `userName: string | null`.

### `GET /api/products?sort=purchasePrice` (AC-9a)
Продавцю — `403 «Недостатньо прав»`. Власнику — як зараз.

## Старт API і CLI

- Змінні `api`: `OWNER_LOGIN`, `OWNER_PASSWORD`, `MCP_API_TOKEN` (необов'язкова), `COOKIE_SECURE` (необов'язкова; за замовчуванням `true`, коли `NODE_ENV=production`; `false` дозволяє вхід по plain HTTP, наприклад `http://127.0.0.1:8082` на сервері).
- Старт, коли в `User` 0 рядків: якщо `OWNER_LOGIN` не задано або порушує правило логіна, або `OWNER_PASSWORD` коротший за 8 символів — у лог `OWNER_LOGIN and OWNER_PASSWORD (8+ chars) are required to create the first owner`, процес завершується з ненульовим кодом (AC-32). Інакше створюється `{ login, name: "Власник", role: OWNER, isActive: true }` (AC-30).
- Старт, коли є хоч один користувач: `OWNER_*` ігноруються (AC-31).
- `MCP_API_TOKEN` задано і коротший за 32 символи — у лог `MCP_API_TOKEN must be at least 32 characters`, процес завершується (AC-36). Порожній чи не заданий — токен-доступ вимкнено (AC-35).
- CLI `node dist/cli/set-password-main.js <login> <password> [--owner]` (логіка в `set-password.ts`; локально `npm run user:set-password -w api -- <login> <password> [--owner]`): логін нормалізується як при вході (AC-3); ставить пароль, `isActive = true`, з `--owner` ще й `role = OWNER`, видаляє сесії, друкує `Password set for <login>`, код 0. Логіна немає — `User <login> not found`, код 1; пароль < 8 — `Password must be at least 8 characters`, код 1; нічого не змінює (AC-32a). `--owner` — вихід, якщо одночасне пониження двох власників (ADR §6) лишило систему без власника.

## MCP (`apps/mcp`)
- `index.ts` читає `MCP_API_TOKEN` з env; `createCrmGet(baseUrl, token)` додає заголовок `X-Api-Token: <token>`, якщо токен задано (AC-33).
- Помилка API, як і зараз, кидає `CRM API <status>: <text>` — для неправильного токена `CRM API 401: ...` (AC-35).
- MCP ходить в API напряму (локальний `npm run dev` або тунель до контейнера), не через nginx і Funnel; basic auth у MCP-клієнті поза скоупом.

## Інфраструктура
- `docker-compose.prod.yml`, сервіс `api`: `OWNER_LOGIN: ${OWNER_LOGIN:-}`, `OWNER_PASSWORD: ${OWNER_PASSWORD:-}`, `MCP_API_TOKEN: ${MCP_API_TOKEN:-}`, `COOKIE_SECURE: ${COOKIE_SECURE:-}`.
- `.env.example`: ці змінні з поясненнями; README: розділ про перший вхід, скидання пароля і MCP-токен.
- `apps/api/src/main.ts`: прибрати `app.enableCors()` (ADR 0003 §2).
- `apps/web/nginx/default.conf`: прибрати коментар «The API has no auth yet»; нічого більше не змінюється.
- e2e (`e2e/stand.ts`): API стенду отримує тестові `OWNER_LOGIN` / `OWNER_PASSWORD`. Новий хелпер `e2e/auth.ts`: `loginPage(page)` (через форму входу) і `apiContext(playwright)` — окремий `APIRequestContext`, який логіниться через `POST /api/auth/login` і шле `X-Requested-With: crm`. Наявний `e2e/sale-returns.spec.ts` переходить на них (фікстура `request` не ділить cookie зі сторінкою).
- Інтеграційні тести (`*.int.test.ts`) створюють сервіси напряму, як зараз; старт-логіку (`UsersBootstrap`) і сесії перевіряють окремі int-тести на Postgres, без підняття Nest.

## Спільні типи (`packages/shared`)
```ts
export type Role = 'OWNER' | 'SELLER';

/** GET /api/auth/me, POST /api/auth/login */
export interface CurrentUser {
  id: number;
  name: string;
  login: string;
  role: Role;
}

/** A row of GET /api/users */
export interface UserSummary extends CurrentUser {
  isActive: boolean;
  createdAt: string;
}

export interface LoginRequest { login: string; password: string }
export interface ChangeOwnPasswordRequest { currentPassword: string; newPassword: string }
export interface CreateUserRequest { name: string; login: string; password: string; role: Role }
export interface UpdateUserRequest { name?: string; role?: Role; isActive?: boolean }
export interface SetUserPasswordRequest { password: string }
/** Answer of actions that return no data. */
export interface OkResponse { ok: true }
```
Зміни в наявних типах:
- `Product.purchasePrice?: string` — відсутнє для продавця.
- `StockMovement.unitCost?: string | null` — відсутнє для продавця.
- `SaleListItem.sellerName: string | null`, `SaleDetail.sellerName: string | null`, `SaleReturn.userName: string | null`.
- Web-типи звітів (`apps/web/src/types/reports.ts`): `DailySales.cost?`, `DailySales.profit?`, `GroupSales.cost?`, `GroupSales.profit?` — відсутні для продавця.

## Покриття AC
| AC | Контракт |
|---|---|
| AC-1, AC-2, AC-3 | `POST /auth/login` |
| AC-4 | `Session.expiresAt` + повторний `Set-Cookie` (п. 7) |
| AC-5 | `POST /auth/logout` |
| AC-6 | `401` на будь-якому роуті + `GET /auth/me` |
| AC-7 | глобальний guard, публічні лише health і login |
| AC-8, AC-10 | матриця доступу, `@Roles('OWNER')` |
| AC-9, AC-11, AC-14, AC-15, AC-16 | видалення ключів собівартості для продавця |
| AC-9a, AC-12, AC-13 | `@SellerForbids` на сирому запиті |
| AC-17, AC-18, AC-19, AC-20 | `Sale.userId`, `SaleReturn.userId`, `sellerName`, `userName` |
| AC-21…AC-24b | `/users` CRUD, правила полів, `nameKey` |
| AC-25 | `PATCH /users/:id` `isActive` + видалення сесій |
| AC-26 | `PUT /users/:id/password` |
| AC-27 | `DELETE /users/:id`, FK `Restrict` |
| AC-28 | `409` для дій над собою |
| AC-29 | `POST /auth/password` |
| AC-30, AC-31, AC-32 | старт API |
| AC-32a | CLI `set-password` |
| AC-33, AC-34, AC-35, AC-36 | `X-Api-Token`, MCP-клієнт, перевірка при старті |

## Handoff
Контракти: 9 нових ендпоінтів, 5 змінених; міграція: так; ADR: 0003. Далі: /tasks owner-seller-auth.
