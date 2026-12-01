# План тестів: Авторизація «власник / продавець»

Рівні: unit (Vitest, мок Prisma) · integration (Testcontainers, справжній Postgres) · page (Testing Library) · e2e (Playwright).

Фіча не змінює гроші і залишки; правило «int на кожен критерій грошей/залишків» тут застосовується до безпеки: усе, що залежить від SQL (сесії, унікальність, FK, автор у транзакції продажу), перевіряється на Postgres, а наскрізний сценарій — в e2e.

| Критерій | Рівень | Файл тесту | Крайні випадки |
|---|---|---|---|
| AC-1 | unit + page + e2e | `auth.controller.test.ts`, `LoginPage.test.tsx`, `App.test.tsx`, `e2e/auth.spec.ts` | ім'я в шапці; одразу «Каса» |
| AC-2 | unit | `auth.service.test.ts`, `auth.controller.test.ts` | невідомий логін, хибний пароль, вимкнений — однаковий текст і рівно один `verifyPassword` |
| AC-3 | unit | `user-input.test.ts`, `auth.service.test.ts` | « Olena », «OLENA»; пароль з регістром не нормалізується |
| AC-4 | integration + unit | `sessions.int.test.ts`, `auth.guard.test.ts` | `expiresAt` зсувається; прострочена → `null`; повторний `Set-Cookie` з тим самим токеном, крім logout |
| AC-5 | unit + page + e2e | `auth.controller.test.ts`, `App.test.tsx` (T-14), `e2e/auth.spec.ts` | logout з простроченою сесією (401) → звичайний вхід без `Alert` |
| AC-6 | unit + page | `request.test.ts`, `App.test.tsx` | 401 на будь-якому роуті → обробник, проміс pending, без `notifyError`; `Alert` «Сесія закінчилась» |
| AC-7 | unit + e2e | `auth.guard.test.ts`, `e2e/sale-returns.spec.ts` (з входом) | `/health` і `/auth/login` публічні; решта 401 |
| AC-8 | unit | `roles.guard.test.ts`, `access-matrix.test.ts` | кожен рядок матриці контрактів |
| AC-9 | unit + integration | `cost-redaction.test.ts`, `cost-redaction.int.test.ts` | вкладені масиви, `Decimal`, ключі відсутні (не `null`); власник/MCP без змін |
| AC-9a | unit | `roles.guard.test.ts`, `access-matrix.test.ts` | `sort=purchasePrice` продавцю → 403, власнику ок |
| AC-10 | page + e2e | `App.test.tsx` (T-16, T-23), `e2e/auth.spec.ts` | меню продавця і власника |
| AC-11 | page + e2e | `ProductsTable.test.tsx`, `ProductCard.test.tsx`, `ProductsPage.test.tsx`, `e2e/auth.spec.ts` | немає колонки, поля і націнки |
| AC-12 | unit + page | `productForm.test.ts`, `ProductForm.test.tsx`, `products.controller.test.ts` | тіло без ключа `purchasePrice`; зміна ціни продажу дозволена |
| AC-13 | unit | `roles.guard.test.ts` | `purchasePrice`: `0`, `null`, `"abc"`, `-1` → 403 (до `ValidationPipe`) |
| AC-14 | unit + page + integration | `access-matrix.test.ts`, `ProductCard.test.tsx`, `cost-redaction.int.test.ts` | «Списати» є, «Прихід»/«Виправити залишок» немає; відповідь руху без `unitCost` |
| AC-15 | page + integration | `ReportsPage.test.tsx`, `SalesReport.test.tsx`, `SalesSummary.test.tsx`, `SalesByDayChart.test.tsx`, `cost-redaction.int.test.ts` | одна вкладка, усі блоки без собівартості/прибутку/націнки, графік з однією серією |
| AC-16 | integration + page | `cost-redaction.int.test.ts`, `SaleCard.test.tsx` | `POST /sales` і `GET /sales/:id` без `unitCost`/`purchasePrice` |
| AC-17 | integration + page + e2e | `sales.int.test.ts`, `SalesTable.test.tsx`, `SaleCard.test.tsx`, `e2e/auth.spec.ts` | автор у тій самій транзакції |
| AC-18 | integration + page | `sales.int.test.ts`, `SaleCard.test.tsx` | повертає інший користувач — `sellerName` не змінюється |
| AC-19 | integration + page | `sales.int.test.ts`, `SaleCard.test.tsx` | `userId = NULL` → `null` → «—» |
| AC-20 | integration | `sales.int.test.ts` | вимкнений автор — ім'я є |
| AC-21 | integration + page | `users.int.test.ts`, `UsersTable.test.tsx`, `UsersPage.test.tsx` | сортування за ім'ям, без `passwordHash` |
| AC-22 | integration + page + e2e | `users.int.test.ts`, `UsersPage.test.tsx`, `e2e/auth.spec.ts` | новий користувач одразу входить |
| AC-23 | integration | `users.int.test.ts`, `auth-schema.int.test.ts` | «IVAN» проти «ivan» |
| AC-23a | integration | `users.int.test.ts`, `auth-schema.int.test.ts` | « олена » проти «Олена»; перейменування; гонка → `P2002` → 409 |
| AC-24 | unit + page | `user-input.test.ts`, `userForm.test.ts`, `UserForm.test.tsx` | 2/3/32/33 символи логіна, кирилиця, 7/8 символів пароля, ім'я з пробілів, 50/51 символ |
| AC-24a | integration + page | `users.int.test.ts`, `UserForm.test.tsx` | логін у тілі ігнорується |
| AC-24b | integration + unit | `sessions.int.test.ts` (роль з `User` при кожному `resolve`), `roles.guard.test.ts` | понижений власник отримує 403 без повторного входу |
| AC-25 | integration + e2e | `users.int.test.ts`, `sessions.int.test.ts`, `e2e/auth.spec.ts` | вимкнення видаляє сесії; увімкнення — старий пароль працює |
| AC-26 | integration | `users.int.test.ts` | старий пароль не підходить, сесії видалено; для себе — 409 |
| AC-27 | integration + page | `users.int.test.ts`, `auth-schema.int.test.ts`, `UsersPage.test.tsx` | з продажем або поверненням → 409; FK `Restrict` |
| AC-28 | integration + page | `users.int.test.ts`, `UsersTable.test.tsx` | вимкнути/видалити/понизити себе → 409; дії з іншим власником дозволені |
| AC-29 | integration + page | `users.int.test.ts`, `ChangePasswordForm.test.tsx` | поточна сесія лишається, інші — 401; хибний поточний пароль |
| AC-30 | unit + integration | `users.bootstrap.test.ts`, `users.bootstrap.int.test.ts` | ім'я «Власник», роль OWNER |
| AC-31 | unit + integration | `users.bootstrap.test.ts`, `users.bootstrap.int.test.ts` | змінені env при наявних користувачах — нічого |
| AC-32 | unit | `startup-config.test.ts`, `users.bootstrap.test.ts` | немає змінних, «admin@shop», «ab», пароль 7 символів |
| AC-32a | unit | `set-password.test.ts` | немає логіна, короткий пароль, `--owner`, нормалізація логіна, видалення сесій |
| AC-33 | unit | `crm-api.test.ts`, `auth.guard.test.ts` | заголовок `X-Api-Token`; MCP бачить собівартість (redaction не діє) |
| AC-34 | unit | `roles.guard.test.ts` | MCP POST, `/api/users`, `/api/auth/me` → 403 |
| AC-35 | unit | `auth.guard.test.ts`, `crm-api.test.ts` | хибний токен поряд з валідною cookie → 401; токен у API не задано → 401 |
| AC-36 | unit | `startup-config.test.ts` | 31 символ → виняток; порожній — вимкнено |

Нефункційні:
- Хеш і пароль не потрапляють у відповіді та логи — `users.int.test.ts` (немає `passwordHash`), `password.test.ts`.
- Одне звернення до БД на запит — `sessions.service.test.ts` (`resolve` робить рівно один `$queryRaw`).
- CSRF — `csrf.guard.test.ts` (POST без заголовка → 403, також на `/auth/login`).

## Handoff
Покрито: 42 з 42 AC. Далі: /implement owner-seller-auth T-01.
