# Задачі: Авторизація «власник / продавець»

Дві поставки в одній гілці:
- **A (T-01…T-17):** вхід, сесії, guard-и, користувачі, автор продажу, MCP-токен, UI входу і користувачів.
- **B (T-18…T-25):** права продавця — заборонені дії, приховування собівартості в API та UI, e2e, документація.

Порядок: T-01 → … → T-25. Незалежні: T-10 (MCP) — будь-коли після T-09; T-17 — після T-11 і T-13.
Після кожної задачі `npm run typecheck`, `npm test` зелені; для задач з БД — ще `npm run test:int -w api`; для T-09, T-24 — `npm run test:e2e`.

Джерела: [spec.md](spec.md), [contracts.md](contracts.md), [ux-flow.md](ux-flow.md), [ADR 0003](../../adr/0003-auth.md).

---

## Поставка A

### [x] T-01 Shared auth types
Залежить від: — · Закриває: основа для AC-1, AC-21…AC-29
Файли: `packages/shared/src/index.ts`

Контекст:
- [contracts.md#Спільні типи] `Role = 'OWNER' | 'SELLER'`; `CurrentUser { id, name, login, role }`; `UserSummary extends CurrentUser { isActive, createdAt }`; `LoginRequest`, `ChangeOwnPasswordRequest`, `CreateUserRequest`, `UpdateUserRequest`, `SetUserPasswordRequest`, `OkResponse { ok: true }`.
- Зміни наявних типів (`sellerName`, `userName`, необов'язкові поля собівартості) — НЕ тут, а в T-11 і T-20.

Чек-ліст: лише типи, без логіки (файл без юніт-тесту за правилом type-only).
Definition of done: `npm run typecheck` зелений.

---

### [x] T-02 Users and sessions schema + migration
Залежить від: — · Закриває: основа для AC-17, AC-18, AC-19, AC-23a, AC-27
Файли:
- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/migrations/<timestamp>_users_and_sessions/migration.sql`
- тест: `apps/api/src/auth/auth-schema.int.test.ts`

Контекст:
- [contracts.md#Нові моделі] enum `Role { OWNER SELLER }`; `User { id, login VarChar(32) @unique, name VarChar(50), nameKey VarChar(50) @unique, passwordHash, role, isActive @default(true), createdAt, sessions, sales, saleReturns }`; `Session { id, tokenHash Char(64) @unique, userId → User onDelete Cascade, createdAt, expiresAt; @@index(userId), @@index(expiresAt) }`.
- [contracts.md#Зміни в наявних моделях] `Sale.userId Int?` і `SaleReturn.userId Int?` → `User`, `onDelete: Restrict`, з індексами.
- [contracts.md#Міграція] наявні продажі й повернення отримують `NULL`; користувачів міграція не створює.

Чек-ліст: `prisma migrate dev --create-only`, перевірити SQL · `prisma generate` · наявні дані не змінюються.
Definition of done: int-тест: міграції застосовуються; два користувачі з однаковим `login` або `nameKey` → помилка унікальності; видалення користувача з `Sale.userId` → помилка FK; видалення користувача каскадно видаляє його `Session`.

---

### [x] T-03 Password hashing and user input rules
Залежить від: — · Закриває: AC-3, AC-24 (правила), основа для AC-1, AC-2
Файли:
- `apps/api/src/auth/password.ts` + `password.test.ts`
- `apps/api/src/auth/user-input.ts` + `user-input.test.ts`

Контекст:
- [ADR 0003 §3] `crypto.scrypt`, N=2^15, r=8, p=1, сіль 16 байт, ключ 64 байти, `maxmem` 64 MiB; формат `scrypt$32768$8$1$<salt b64>$<hash b64>`; порівняння `timingSafeEqual`; `DUMMY_HASH` для неіснуючих логінів. Функції: `hashPassword(plain)`, `verifyPassword(plain, stored)`.
- [spec.md#AC-24] логін 3–32 символи `[a-z0-9._-]` після обрізання і нижнього регістру; ім'я 1–50 символів після обрізання; пароль ≥ 8.
- [contracts.md#POST /api/users] тексти помилок у порядку ім'я → логін → пароль → роль: «Вкажіть ім'я», «Ім'я: до 50 символів», «Логін: 3–32 символи, латиниця, цифри, . _ -», «Пароль має бути щонайменше 8 символів», «Невідома роль».
- [spec.md#AC-3] `normalizeLogin(" Olena ") === "olena"`; `nameKey(" Олена ") === "олена"`.
- Функції `parseCreateUser(body)`, `parseUpdateUser(body)` (ігнорує інші ключі), `parsePassword(value)`, `isValidLogin(value)` — повертають нормалізовані дані або кидають `BadRequestException` з одним рядком.

Чек-ліст: чисті функції, без Prisma · жодного логування паролів чи хешів.
Definition of done: unit-тести: хеш перевіряється, чужий пароль ні, два хеші одного пароля різні, хеш у старому форматі з іншим N перевіряється; кожне правило поля з межовими значеннями (2/3/32/33 символи логіна, кирилиця, 7/8 символів пароля, ім'я з пробілів, 50/51 символ) і точний текст помилки.

---

### [x] T-04 Session store
Залежить від: T-02 · Закриває: AC-4, AC-24b (роль читається з `User` при кожному `resolve`), основа для AC-5, AC-25, AC-26, AC-29
Файли:
- `apps/api/src/auth/session-cookie.ts` + `session-cookie.test.ts` (розбір `Cookie`, побудова `Set-Cookie`)
- `apps/api/src/auth/sessions.service.ts` + `sessions.service.test.ts`
- тест: `apps/api/src/auth/sessions.int.test.ts`

Контекст:
- [ADR 0003 §1] токен — 32 випадкові байти base64url; у БД `sha256` hex. `resolve(token)` — один SQL: `UPDATE "Session" s SET "expiresAt" = now() + interval '30 days' FROM "User" u WHERE s."tokenHash" = $1 AND s."expiresAt" > now() AND u.id = s."userId" AND u."isActive" RETURNING u.id, u.name, u.login, u.role` → `CurrentUser | null`.
- Методи: `create(userId) → token` (тут же видаляє прострочені сесії), `resolve(token)`, `revoke(token)`, `revokeAll(userId)`, `revokeAllExcept(userId, token)`.
- [contracts.md#POST /api/auth/login] cookie: `crm_session=<token>; HttpOnly; SameSite=Strict; Path=/api; Max-Age=2592000[; Secure]`; очищення — `crm_session=; Max-Age=0; Path=/api`. `Secure` — за `COOKIE_SECURE`, за замовчуванням увімкнено при `NODE_ENV=production`.

Чек-ліст: токен ніколи не зберігається відкритим · `$queryRaw` з параметрами, без конкатенації.
Definition of done: int-тест: `resolve` повертає користувача і зсуває `expiresAt`; сесія з `expiresAt` у минулому → `null`; вимкнений користувач → `null`; після зміни `User.role` той самий токен повертає нову роль (AC-24b); `revokeAllExcept` лишає лише одну сесію. Unit: розбір cookie з кількома парами, атрибути `Set-Cookie` з `Secure` і без.

---

### [x] T-05 Users service
Залежить від: T-03, T-04 · Закриває: AC-21, AC-22, AC-23, AC-23a, AC-24a, AC-25, AC-26, AC-27, AC-28, AC-29 (логіка)
Файли:
- `apps/api/src/auth/users.service.ts` + `users.service.test.ts`
- тест: `apps/api/src/auth/users.int.test.ts`

Контекст:
- [contracts.md#/users] `list()` за `name`; `create(body)` → `UserSummary`; `update(actorId, id, body)`; `setPassword(actorId, id, body)`; `remove(actorId, id)`; `changeOwnPassword(userId, token, body)`.
- Помилки: `404 «Користувача не знайдено»`; `409 «Логін уже зайнятий»`, `409 «Ім'я вже зайняте»` (також з `P2002` при гонці); `409 «Не можна вимкнути, видалити чи понизити себе»`; `409 «Свій пароль змінюйте через «Змінити пароль»»`; `409 «Користувач має продажі або повернення, вимкніть його замість видалення»`; `400 «Поточний пароль невірний»`.
- Побічні дії: `isActive: false` → `revokeAll`; `setPassword` → `revokeAll`; `changeOwnPassword` → `revokeAllExcept(current)`; зміна ролі сесій не чіпає.
- Відповіді ніколи не містять `passwordHash` (явний `select`).

Чек-ліст: валідація через `user-input.ts` · `nameKey` пишеться разом з `name` · шари: лише сервіс, без HTTP.
Definition of done: int-тести на кожну помилку і побічну дію (дубль логіна в іншому регістрі, дубль імені « олена », видалення користувача з продажем, дії над собою, вимкнення видаляє сесії, зміна свого пароля лишає поточну сесію).

---

### [x] T-06 Startup checks, first owner and set-password CLI
Залежить від: T-05 · Закриває: AC-30, AC-31, AC-32, AC-32a, AC-36
Файли:
- `apps/api/src/auth/startup-config.ts` + `startup-config.test.ts` (чиста перевірка env)
- `apps/api/src/auth/users.bootstrap.ts` + `users.bootstrap.test.ts`
- `apps/api/src/cli/set-password.ts` + `set-password.test.ts`
- `apps/api/package.json` (скрипт `user:set-password`)
- тест: `apps/api/src/auth/users.bootstrap.int.test.ts`

Контекст:
- [contracts.md#Старт API і CLI] 0 користувачів: `OWNER_LOGIN` не задано / невалідний або `OWNER_PASSWORD` < 8 → лог `OWNER_LOGIN and OWNER_PASSWORD (8+ chars) are required to create the first owner`, виняток (Nest завершується). Інакше створити `{ login, name: "Власник", role: OWNER, isActive: true }`. Є користувачі → нічого.
- `MCP_API_TOKEN` задано і < 32 → `MCP_API_TOKEN must be at least 32 characters`, виняток.
- CLI `set-password <login> <password> [--owner]`: логін нормалізується; пароль, `isActive = true`, з `--owner` — `role = OWNER`; видаляє сесії; друкує `Password set for <login>`, код 0. Немає логіна — `User <login> not found`, код 1; пароль < 8 — `Password must be at least 8 characters`, код 1.
- Скрипт: `"user:set-password": "nest build && node dist/cli/set-password.js"` (як `import:torgsoft`).

Чек-ліст: логіка CLI — у функції `runSetPassword(prisma, argv, log)`, вхідний файл лише викликає її · bootstrap — `OnApplicationBootstrap`, логіка в методі, що приймає env.
Definition of done: unit-тести на всі гілки `startup-config`, bootstrap і CLI (мок Prisma); int-тест: порожня БД + валідні env → власник створений і пароль перевіряється; наявний користувач + інші env → нічого не змінилось.

---

### [x] T-07 Guards and decorators
Залежить від: T-04 · Закриває: AC-7, AC-8, AC-34, AC-35 (механізм), основа для AC-9a, AC-13
Файли:
- `apps/api/src/auth/auth.decorators.ts` + test (`@Public()`, `@Roles('OWNER')`, `@SellerForbids({ body?, query? })`, `@CurrentUser()`)
- `apps/api/src/auth/auth.guard.ts` + test
- `apps/api/src/auth/csrf.guard.ts` + test
- `apps/api/src/auth/roles.guard.ts` + test

Контекст:
- [contracts.md#Автентифікація і права] Порядок: AuthGuard → CsrfGuard → RolesGuard.
  1. AuthGuard: є `X-Api-Token` → лише він (`timingSafeEqual` з `MCP_API_TOKEN`; збіг → `{ kind: 'mcp', role: 'OWNER' }`, інакше `401`). Інакше cookie `crm_session` → `SessionsService.resolve`; успіх → `{ kind: 'user', user, token }` у `request.principal` і повторний `Set-Cookie` з тим самим токеном, крім `POST /auth/logout`. `@Public()` без принципала пропускає. Решта → `401 «Потрібен вхід»`.
  2. CsrfGuard: не-GET без `X-Api-Token` і без `X-Requested-With: crm` → `403 «Недостатньо прав»`, також на `@Public()`.
  3. RolesGuard: MCP — лише `GET`, не `/api/users*`, не `/api/auth/*`, інакше `403`; `@Roles('OWNER')` для `SELLER` → `403`; `@SellerForbids` — для `SELLER` ключ у сирому `request.body` або значення в `request.query` → `403 «Недостатньо прав»`.
- Guard-и НЕ реєструються глобально в цій задачі (це T-09).

Чек-ліст: guard-и без доступу до Prisma напряму (лише через `SessionsService`) · повідомлення точні.
Definition of done: unit-тести з фейковим `ExecutionContext` на кожне правило: без принципала/публічний, неправильний токен поряд із валідною cookie → 401, MCP POST → 403, MCP `/api/users` → 403, POST без заголовка CSRF → 403 (і на публічному), продавець + `@Roles('OWNER')` → 403, продавець + `purchasePrice: 0` у тілі → 403, продавець + `sort=purchasePrice` → 403, власник проходить.

---

### [x] T-08 Auth and users controllers
Залежить від: T-05, T-07 · Закриває: AC-1, AC-2, AC-5, AC-6, AC-21…AC-29 (HTTP)
Файли:
- `apps/api/src/auth/auth.controller.ts` + test
- `apps/api/src/auth/users.controller.ts` + test
- `apps/api/src/auth/auth.service.ts` + test (логін: нормалізація, завжди один scrypt — `DUMMY_HASH` для невідомого, справжній для вимкненого, потім `isActive`)
- `apps/api/src/auth/auth.module.ts`
- `apps/api/src/app.module.ts`

Контекст:
- [contracts.md#API: нові роути] `POST /auth/login` (`@Public()`, 200 + cookie, `401 «Невірний логін або пароль»`, `400 «Вкажіть логін і пароль»`), `POST /auth/logout` (200 `{ ok: true }` + очищення cookie), `GET /auth/me`, `POST /auth/password`, `GET/POST /users`, `PATCH /users/:id`, `PUT /users/:id/password`, `DELETE /users/:id` (`@Roles('OWNER')` на `UsersController`). DTO з `@Allow()`, тіло розбирає `user-input.ts`.
- Контролери лише HTTP: беруть `@CurrentUser()` і викликають сервіси; cookie ставлять через `Response` (`passthrough: true`).
- Guard-и поки що підключені на цих двох контролерах через `@UseGuards(AuthGuard, CsrfGuard, RolesGuard)`, щоб решта API і e2e працювали без змін.

Чек-ліст: шари controller/service · жодного `passwordHash` у відповідях · помилки одним рядком.
Definition of done: unit-тести контролерів (мок сервісів): кожен роут, коди і тексти з контракту, `Set-Cookie` при логіні і виході; unit-тест `auth.service`: три випадки 401 однакові і кожен викликає `verifyPassword` рівно один раз.

---

### [x] T-09 Switch on the global guards
Залежить від: T-06, T-08 · Закриває: AC-7 (увесь API), AC-8 (механізм для всіх роутів)
Файли:
- `apps/api/src/app.module.ts` (`APP_GUARD` × 3 у порядку Auth → Csrf → Roles; прибрати `@UseGuards` з T-08)
- `apps/api/src/health.controller.ts` (`@Public()`)
- `apps/api/src/main.ts` (прибрати `app.enableCors()`)
- `apps/web/src/api/request.ts` + test (заголовок `X-Requested-With: crm` у кожному запиті)
- `e2e/stand.ts`, `e2e/auth.ts` (новий: `apiContext(playwright)` логіниться через `POST /api/auth/login` з `X-Requested-With`; `loginBrowser(context)` переносить cookie з API-контексту в браузер через `storageState`), `e2e/sale-returns.spec.ts`

Контекст:
- [contracts.md#Інфраструктура] стенд e2e отримує `OWNER_LOGIN=owner`, `OWNER_PASSWORD=e2e-owner-pass`; фікстура `request` не ділить cookie зі сторінкою, тому наявний spec переходить на `apiContext`.
- UI входу ще немає (T-13): у e2e браузер отримує cookie напряму.

Чек-ліст: публічні лише health і login · `npm run test:e2e` зелений.
Definition of done: e2e `sale-returns.spec.ts` зелений з входом; новий unit-тест `request.ts` перевіряє заголовок; ручна перевірка в тесті guard-ів не потрібна — вона в T-07.

---

### [x] T-10 MCP token
Залежить від: T-09 · Закриває: AC-33, AC-35
Файли: `apps/mcp/src/crm-api.ts` + `crm-api.test.ts`, `apps/mcp/src/index.ts`

Контекст:
- [contracts.md#MCP] `createCrmGet(baseUrl, token?)` додає `X-Api-Token: <token>`, якщо токен задано; `index.ts` читає `MCP_API_TOKEN`. Помилка API — `CRM API <status>: <text>` як зараз.

Definition of done: unit-тести: заголовок є з токеном і відсутній без нього; 401 перетворюється на помилку `CRM API 401: ...`.

---

### [x] T-11 Sale and return author
Залежить від: T-09 · Закриває: AC-17, AC-18, AC-19, AC-20 (API)
Файли:
- `packages/shared/src/index.ts` (`SaleListItem.sellerName`, `SaleDetail.sellerName`, `SaleReturn.userName`: `string | null`)
- `apps/api/src/sales/sales.controller.ts` + test (передає `@CurrentUser()` id)
- `apps/api/src/sales/sales.service.ts` + test (`create(dto, userId)` пише `Sale.userId`; `list`/`get` включають `user: { select: { name } }`)
- `apps/api/src/sales/sale-returns.service.ts` + test (`create(saleId, body, userId)` пише `SaleReturn.userId`)
- `apps/api/src/sales/sale-view.ts` + test (`sellerName`, `userName` або `null`)
- тест: `apps/api/src/sales/sales.int.test.ts` (доповнити)

Контекст:
- [spec.md#AC-17…AC-20] Олена провела №201 → «Продавець: Олена»; Іван повернув з №201 → у поверненні «Провів: Іван», продавець чека лишається Олена; старі/імпортовані → `null` («—»); вимкнена Олена — ім'я лишається.

Чек-ліст: продаж і повернення лишаються в тій самій транзакції, `StockMovement` без змін · `Decimal` без змін.
Definition of done: int-тест: продаж з userId → `sellerName`; повернення іншим користувачем → `userName` інший, `sellerName` той самий; продаж без userId → `null`; вимкнений автор → ім'я є.

---

### [x] T-12 Web auth and users API modules
Залежить від: T-01, T-09 · Закриває: основа для AC-1, AC-5, AC-6, AC-21…AC-29 (UI)
Файли:
- `apps/web/src/api/auth.ts` + test (`login`, `logout`, `getMe`, `changeOwnPassword`)
- `apps/web/src/api/users.ts` + test (`getUsers`, `createUser`, `updateUser`, `setUserPassword`, `deleteUser`)
- `apps/web/src/api/request.ts` + test (`setUnauthorizedHandler(fn)`; на `401` з будь-якого шляху, окрім `/auth/login`, `/auth/me`, `/auth/logout`, — викликати обробник і повернути проміс, що ніколи не завершується; для цих трьох — кинути помилку як зараз)

Контекст: [ux-flow.md#request.ts], [contracts.md#API: нові роути].
Definition of done: unit-тести: шляхи і методи кожної функції; 401 на `/products` викликає обробник і проміс лишається в стані pending; 401 на `/auth/login` кидає помилку з текстом сервера.

---

### [x] T-13 Login page and current user context
Залежить від: T-12 · Закриває: AC-1, AC-2, AC-6 (UI)
Файли:
- `apps/web/src/auth/CurrentUserContext.tsx` + test (провайдер і `useCurrentUser()`)
- `apps/web/src/components/LoginForm.tsx` + test
- `apps/web/src/pages/LoginPage.tsx` + test
- `apps/web/src/App.tsx` + `App.test.tsx` (при старті `getMe`; поки йде — `LoadingOverlay`; 401 → `LoginPage`; 200 → `AppShell` у провайдері; `setUnauthorizedHandler` → `LoginPage` з `Alert` «Сесія закінчилась, увійдіть знову»)

Контекст:
- [ux-flow.md#Вхід] `TextInput` «Логін» (`autoComplete="username"`), `PasswordInput` «Пароль», `Button` «Увійти» з `loading`; помилка → `notifyError("Невірний логін або пароль")` (текст сервера), поле пароля очищається.
- [spec.md#AC-1] після входу — «Каса», у шапці ім'я.

Чек-ліст: компоненти презентаційні · `notifyError` через `utils/notify.ts` · стрілкові функції.
Definition of done: page-тести: успішний вхід показує «Каса»; помилка входу показує сповіщення і очищає пароль; `getMe` 401 показує вхід без `Alert`; виклик обробника 401 показує вхід з `Alert`.

---

### [x] T-14 User menu: logout and own password
Залежить від: T-13 · Закриває: AC-5, AC-29 (UI)
Файли:
- `apps/web/src/components/UserMenu.tsx` + test
- `apps/web/src/components/ChangePasswordForm.tsx` + test
- `apps/web/src/App.tsx` + test (меню в шапці; вихід скидає користувача за будь-якого результату `logout()`)

Контекст:
- [ux-flow.md#Шапка] `Menu` з ім'ям (`IconUser`), «Змінити пароль» (`IconKey`), «Вийти» (`IconLogout`).
- [ux-flow.md#Зміна свого пароля] три `PasswordInput`, клієнтська перевірка збігу і довжини ≥ 8; успіх → `notifySuccess("Пароль змінено")`; помилка → `notifyError(<сервер>)`.
- [ux-flow.md] «Вийти» — звичайна сторінка входу без `Alert` і без сповіщень, навіть якщо `logout()` відповів 401.

Definition of done: тести: «Вийти» → сторінка входу (і при відхиленому `logout`); форма пароля: незбіг → помилка поля, успіх → `notifySuccess`, 400 → `notifyError`.

---

### [x] T-15 Users components
Залежить від: T-01 · Закриває: AC-21, AC-22, AC-24, AC-24a, AC-26, AC-28 (UI-частина)
Файли:
- `apps/web/src/components/UsersTable.tsx` + test
- `apps/web/src/components/UserForm.tsx` + test
- `apps/web/src/components/UserPasswordForm.tsx` + test
- `apps/web/src/utils/userForm.ts` + test (ті самі правила полів, що й сервер)

Контекст:
- [ux-flow.md#Користувачі] таблиця: ім'я, логін, роль `Badge` («Власник» `grape` / «Продавець» `gray`), «Вимкнений» `red`, меню рядка «Редагувати», «Новий пароль», «Вимкнути»/«Увімкнути», «Видалити»; для свого рядка «Вимкнути», «Видалити», «Новий пароль» неактивні.
- `UserForm`: «Ім'я», «Логін» і «Пароль» лише при створенні, `SegmentedControl` роль (для себе вимкнений).

Definition of done: тести компонентів: рядок власний — пункти неактивні; форма створення валідує поля з текстами AC-24; форма редагування не показує логін і пароль.

---

### [x] T-16 Users page and nav item
Залежить від: T-13, T-15 · Закриває: AC-21…AC-28 (UI), частина AC-10
Файли:
- `apps/web/src/pages/UsersPage.tsx` + test
- `apps/web/src/App.tsx` + test (пункт «Користувачі», `IconUsers`, лише для `OWNER`)

Контекст:
- [ux-flow.md#Потік] успіх: «Користувача додано», «Зміни збережено», «Пароль змінено», «Користувача вимкнено», «Користувача увімкнено», «Користувача видалено»; помилки — `notifyError(<сервер>)`, модалка лишається відкритою; видалення — підтвердження «Видалити користувача Іван? Це не можна скасувати.».

Definition of done: page-тести (мок `api/users`): кожна дія викликає потрібну функцію і сповіщення; 409 лишає модалку; продавець не бачить пункт «Користувачі».

---

### [x] T-17 Author in sales list and receipt card
Залежить від: T-11, T-13 · Закриває: AC-17, AC-18, AC-19, AC-20 (UI)
Файли: `apps/web/src/components/SalesTable.tsx` + test, `apps/web/src/components/SaleCard.tsx` + test

Контекст: колонка «Продавець» у списку; у шапці картки «Продавець: Олена» або «—»; у кожному поверненні «Провів: Іван» або «—».
Definition of done: тести компонентів з `sellerName`/`userName` заданими і `null`.

---

## Поставка B

### [x] T-18 Cost redaction for sellers
Залежить від: T-09 · Закриває: AC-9, AC-11, AC-14, AC-15, AC-16 (API)
Файли:
- `apps/api/src/auth/cost-redaction.ts` + test (чиста функція `redactCost(value)` і `COST_KEYS`)
- `apps/api/src/auth/cost-redaction.interceptor.ts` + test (глобальний `APP_INTERCEPTOR`, лише для `SELLER`)
- `apps/api/src/app.module.ts`
- тест: `apps/api/src/auth/cost-redaction.int.test.ts` (справжні відповіді сервісів продуктів, руху і продажу проходять через `redactCost`)

Контекст:
- [ADR 0003 §4] `COST_KEYS = purchasePrice, unitCost, cost, profit, costValue, shortageCost, surplusCost`; обхід лише простих об'єктів і масивів; `Decimal`, `Date` — листя; ключі видаляються, а не обнуляються.

Definition of done: unit: вкладені масиви/об'єкти, `Decimal` не ламається, власник і MCP отримують відповідь без змін; int: `GET /products` / `GET /products/:id/movements` / `POST /sales` для продавця не містять жодного ключа з `COST_KEYS`.

---

### [x] T-19 Seller access matrix on existing routes
Залежить від: T-09 · Закриває: AC-8, AC-9a, AC-12, AC-13, AC-14
Файли:
- `apps/api/src/products/products.controller.ts` + test (`@Roles('OWNER')` на `inventory`, `receipts`; `@SellerForbids({ body: ['purchasePrice'] })` на `POST`, `PATCH`; `@SellerForbids({ query: { sort: 'purchasePrice' } })` на `GET /products`)
- `apps/api/src/receipts/receipts.controller.ts`, `apps/api/src/stocktakes/stocktakes.controller.ts` (`@Roles('OWNER')` на клас) + tests
- `apps/api/src/suppliers/suppliers.controller.ts` + test (`@Roles('OWNER')` на `POST`, `PATCH`)
- `apps/api/src/reports/reports.controller.ts` + test (`@Roles('OWNER')` на `low-stock`, `discounts`, `stock-value`, `dead-stock`, `movements`)
- тест: `apps/api/src/auth/access-matrix.test.ts` — читає метадані декораторів через `Reflector` і порівнює з таблицею з contracts.md

Контекст: [contracts.md#Матриця доступу продавця] (скопіювати таблицю в тест як очікування).
Definition of done: `access-matrix.test.ts` зелений для кожного рядка таблиці; продавець створює товар без `purchasePrice` (тест контролера — сервіс викликається).

---

### [x] T-20 Optional cost fields in shared types + product list components
Залежить від: T-13 · Закриває: AC-11, AC-14 (UI)
Файли:
- `packages/shared/src/index.ts` (`Product.purchasePrice?: string`, `StockMovement.unitCost?: string | null`)
- `apps/web/src/types/reports.ts` (`DailySales.cost?`, `profit?`, `GroupSales.cost?`, `profit?`)
- `apps/web/src/components/ProductsTable.tsx` + test, `ProductPicker.tsx` + test, `MovementsTable.tsx` + test (проп `showCost`, за замовчуванням `true`)

Контекст: [ux-flow.md#Товари для продавця]. Наявний код, що читає ці поля, має пережити `undefined` (typecheck підкаже).
Definition of done: тести з `showCost={false}`: немає колонки «Закупівля»/«Собівартість», немає сортування за нею; `npm run typecheck` зелений.

---

### [x] T-21 Product card and form for sellers
Залежить від: T-20 · Закриває: AC-11, AC-12, AC-14 (UI)
Файли:
- `apps/web/src/components/ProductForm.tsx` + test, `apps/web/src/utils/productForm.ts` + test (без `showCost` поле не показується і `purchasePrice` не потрапляє в тіло запиту)
- `apps/web/src/components/ProductCard.tsx` + test (без закупівлі і націнки; лише операція «Списати»)
- `apps/web/src/components/StockOperationForm.tsx` + test (за потреби)
- `apps/web/src/pages/ProductsPage.tsx` + test (передає `showCost={user.role === 'OWNER'}`)

Контекст: [spec.md#AC-12] у формі продавця немає поля закупівельної ціни, і форма не надсилає його; [spec.md#AC-14] списання дозволене.
Definition of done: тест `productForm`: тіло без ключа `purchasePrice`, коли `showCost=false`; page-тест продавця: немає «Закупівля», «Націнка», «Прихід», «Виправити залишок», є «Списати».

---

### [x] T-22 Reports for sellers
Залежить від: T-20 · Закриває: AC-15 (UI), частина AC-10
Файли: `apps/web/src/pages/ReportsPage.tsx` + test, `pages/reports/SalesReport.tsx` + test, `components/SalesSummary.tsx` + test, `components/SalesByDayChart.tsx` + test

Контекст: [spec.md#AC-15] продавцю лише вкладка «Продажі» з усіма блоками, але без собівартості, прибутку, націнки (зокрема «Середня націнка»); графік — лише виручка.
Definition of done: page-тест продавця: одна вкладка, немає колонок «Собівартість»/«Прибуток»/«Націнка», немає картки «Середня націнка», графік з однією серією.

---

### [x] T-23 Role-based nav and read-only suppliers
Залежить від: T-16 · Закриває: AC-10, рядки «Постачальники» таблиці прав
Файли: `apps/web/src/App.tsx` + test (продавцю немає «Прихід», «Ревізія», «Користувачі»), `apps/web/src/pages/SuppliersPage.tsx` + test, `apps/web/src/components/SuppliersTable.tsx` + test (`canEdit`)

Definition of done: тест `App`: меню продавця — «Каса», «Продажі», «Товари», «Постачальники», «Звіти»; власника — усі пункти; page-тест: продавець не бачить «Додати постачальника», рядок не відкриває форму.

---

### [x] T-24 E2E: login, seller flow, users
Залежить від: T-14, T-16, T-17, T-18, T-19, T-21, T-23 · Закриває: AC-1, AC-5, AC-11, AC-17, AC-18, AC-22, AC-25 (наскрізно)
Файли: `e2e/auth.spec.ts` (новий), `e2e/auth.ts` (доповнити `loginPage(page, login, password)` через форму)

Сценарії:
1. Власник входить через форму → «Каса»; створює продавця «Олена» (`olena` / `kasa2026!`); виходить.
2. Олена входить; меню без «Прихід», «Ревізія», «Користувачі»; у товарах немає закупівельної ціни; проводить продаж; бачить у картці «Продавець: Олена».
3. Власник вимикає Олену; наступна дія Олени (у її контексті) → сторінка входу з «Сесія закінчилась, увійдіть знову».

Definition of done: `npm run test:e2e` зелений.

---

### [x] T-25 Config, docs and architecture map
Залежить від: T-24 · Закриває: NFR (документація змінних), AC-30/AC-33 (як налаштувати)
Файли: `docker-compose.prod.yml`, `.env.example`, `README.md`, `apps/web/nginx/default.conf` (коментар), `docs/architecture-map.md`, `CLAUDE.md` (рядок про auth у Rules)

Контекст:
- [contracts.md#Інфраструктура] `OWNER_LOGIN`, `OWNER_PASSWORD`, `MCP_API_TOKEN`, `COOKIE_SECURE` в `api`; README: перший вхід, скидання пароля (`docker exec <api> node dist/cli/set-password.js <login> <password> [--owner]`), MCP-токен.
- Мапа архітектури застаріла з `64970e0`: оновити під повернення і авторизацію, записати новий хеш коміту.

Definition of done: `docker compose -f docker-compose.prod.yml config` без помилок; мапа містить модуль `auth/` і нові роути.

### [x] T-26 (review 1.1) MCP block by controller, not path
Залежить від: T-25 · Закриває: AC-34
Файли: `apps/api/src/auth/auth.decorators.ts`, `apps/api/src/auth/roles.guard.ts`, `apps/api/src/auth/users.controller.ts`, `apps/api/src/auth/auth.controller.ts` (+ тести)

Контекст:
- [review.md ітерація 1, зауваження 1] `RolesGuard` порівнює `request.path` з `/api/users`, `/api/auth` з урахуванням регістру, а Express маршрутизує без нього: `GET /api/USERS` з `X-Api-Token` повертає список користувачів.
- [spec AC-34] MCP: лише GET, і не `/api/users*`, `/api/auth/*` → 403.
- Рішення: декоратор `@NoMcp()` на класах `UsersController` і `AuthController`, `RolesGuard` читає його через `Reflector` (handler + class); список префіксів прибрати.

Definition of done: `roles.guard.test.ts` — MCP на хендлері з `@NoMcp()` → 403 незалежно від шляху (`/api/USERS`, `/api/Users/`); без `@NoMcp()` GET → дозволено; `access-matrix.test.ts` перевіряє, що обидва контролери мають `@NoMcp()`.

### [ ] T-27 (review 1.2) Integration tests for redacting report and receipt responses
Залежить від: T-25 · Закриває: AC-15, AC-16 (API-частина)
Файли: `apps/api/src/auth/cost-redaction.int.test.ts`

Контекст:
- [review.md ітерація 1, зауваження 2] `redactCost` обходить лише plain-об'єкти; рядки `$queryRaw` (`reports.service.ts` salesByDay/salesByGroup з `cost`/`profit`) і `GET /sales/:id` з поверненнями (`unitCost`) інтеграційно не перевірені.

Definition of done: int-кейси проганяють `ReportsService.salesByDay`, `salesByGroup` і `SalesService.get` (продаж з поверненням) на Postgres через `redactCost` і перевіряють, що жодного ключа з `COST_KEYS` немає; власнику ключі лишаються.

## Handoff
Задач: 25. Далі: /implement owner-seller-auth T-01.
