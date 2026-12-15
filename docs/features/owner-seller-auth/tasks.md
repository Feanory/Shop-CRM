# Tasks: Owner / seller authorization

Two deliveries in one branch:
- **A (T-01…T-17):** login, sessions, guards, users, the sale author, the MCP token, the login and users UI.
- **B (T-18…T-25):** seller rights — forbidden actions, hiding the cost in the API and the UI, e2e, documentation.

Order: T-01 → … → T-25. Independent: T-10 (MCP) — any time after T-09; T-17 — after T-11 and T-13.
After every task `npm run typecheck`, `npm test` are green; for DB tasks also `npm run test:int -w api`; for T-09, T-24 — `npm run test:e2e`.

Sources: [spec.md](spec.md), [contracts.md](contracts.md), [ux-flow.md](ux-flow.md), [ADR 0003](../../adr/0003-auth.md).

---

## Delivery A

### [x] T-01 Shared auth types
Depends on: — · Closes: the base for AC-1, AC-21…AC-29
Files: `packages/shared/src/index.ts`

Context:
- [contracts.md#Shared types] `Role = 'OWNER' | 'SELLER'`; `CurrentUser { id, name, login, role }`; `UserSummary extends CurrentUser { isActive, createdAt }`; `LoginRequest`, `ChangeOwnPasswordRequest`, `CreateUserRequest`, `UpdateUserRequest`, `SetUserPasswordRequest`, `OkResponse { ok: true }`.
- Changes in existing types (`sellerName`, `userName`, optional cost fields) are NOT here, but in T-11 and T-20.

Checklist: types only, no logic (a file without a unit test by the type-only rule).
Definition of done: `npm run typecheck` is green.

---

### [x] T-02 Users and sessions schema + migration
Depends on: — · Closes: the base for AC-17, AC-18, AC-19, AC-23a, AC-27
Files:
- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/migrations/<timestamp>_users_and_sessions/migration.sql`
- test: `apps/api/src/auth/auth-schema.int.test.ts`

Context:
- [contracts.md#New models] enum `Role { OWNER SELLER }`; `User { id, login VarChar(32) @unique, name VarChar(50), nameKey VarChar(50) @unique, passwordHash, role, isActive @default(true), createdAt, sessions, sales, saleReturns }`; `Session { id, tokenHash Char(64) @unique, userId → User onDelete Cascade, createdAt, expiresAt; @@index(userId), @@index(expiresAt) }`.
- [contracts.md#Changes in existing models] `Sale.userId Int?` and `SaleReturn.userId Int?` → `User`, `onDelete: Restrict`, with indexes.
- [contracts.md#Migration] existing sales and returns get `NULL`; the migration does not create users.

Checklist: `prisma migrate dev --create-only`, check the SQL · `prisma generate` · existing data does not change.
Definition of done: an int test: the migrations apply; two users with the same `login` or `nameKey` → a uniqueness error; deleting a user with a `Sale.userId` → an FK error; deleting a user deletes their `Session` by cascade.

---

### [x] T-03 Password hashing and user input rules
Depends on: — · Closes: AC-3, AC-24 (the rules), the base for AC-1, AC-2
Files:
- `apps/api/src/auth/password.ts` + `password.test.ts`
- `apps/api/src/auth/user-input.ts` + `user-input.test.ts`

Context:
- [ADR 0003 §3] `crypto.scrypt`, N=2^15, r=8, p=1, a 16-byte salt, a 64-byte key, `maxmem` 64 MiB; the format `scrypt$32768$8$1$<salt b64>$<hash b64>`; comparison with `timingSafeEqual`; `DUMMY_HASH` for non-existent logins. Functions: `hashPassword(plain)`, `verifyPassword(plain, stored)`.
- [spec.md#AC-24] a login is 3–32 characters `[a-z0-9._-]` after trimming and lowercasing; a name is 1–50 characters after trimming; a password ≥ 8.
- [contracts.md#POST /api/users] the error texts in the order name → login → password → role: "Enter a name", "Name: up to 50 characters", "Login: 3–32 characters, Latin letters, digits, . _ -", "Password must be at least 8 characters", "Unknown role".
- [spec.md#AC-3] `normalizeLogin(" Olena ") === "olena"`; `nameKey(" Олена ") === "олена"`.
- The functions `parseCreateUser(body)`, `parseUpdateUser(body)` (ignores other keys), `parsePassword(value)`, `isValidLogin(value)` return normalized data or throw a `BadRequestException` with one string.

Checklist: pure functions, no Prisma · no logging of passwords or hashes.
Definition of done: unit tests: a hash verifies, a wrong password does not, two hashes of one password differ, a hash in the old format with another N verifies; every field rule with boundary values (a login of 2/3/32/33 characters, Cyrillic, a password of 7/8 characters, a name of spaces, 50/51 characters) and the exact error text.

---

### [x] T-04 Session store
Depends on: T-02 · Closes: AC-4, AC-24b (the role is read from `User` on every `resolve`), the base for AC-5, AC-25, AC-26, AC-29
Files:
- `apps/api/src/auth/session-cookie.ts` + `session-cookie.test.ts` (parsing `Cookie`, building `Set-Cookie`)
- `apps/api/src/auth/sessions.service.ts` + `sessions.service.test.ts`
- test: `apps/api/src/auth/sessions.int.test.ts`

Context:
- [ADR 0003 §1] the token is 32 random bytes in base64url; the DB has its `sha256` hex. `resolve(token)` is one SQL: `UPDATE "Session" s SET "expiresAt" = now() + interval '30 days' FROM "User" u WHERE s."tokenHash" = $1 AND s."expiresAt" > now() AND u.id = s."userId" AND u."isActive" RETURNING u.id, u.name, u.login, u.role` → `CurrentUser | null`.
- Methods: `create(userId) → token` (also deletes expired sessions), `resolve(token)`, `revoke(token)`, `revokeAll(userId)`, `revokeAllExcept(userId, token)`.
- [contracts.md#POST /api/auth/login] the cookie: `crm_session=<token>; HttpOnly; SameSite=Strict; Path=/api; Max-Age=2592000[; Secure]`; clearing — `crm_session=; Max-Age=0; Path=/api`. `Secure` — by `COOKIE_SECURE`, on by default when `NODE_ENV=production`.

Checklist: the token is never stored in plain text · `$queryRaw` with parameters, no concatenation.
Definition of done: an int test: `resolve` returns the user and moves `expiresAt`; a session with `expiresAt` in the past → `null`; a disabled user → `null`; after a change of `User.role` the same token returns the new role (AC-24b); `revokeAllExcept` leaves only one session. Unit: parsing a cookie with several pairs, the `Set-Cookie` attributes with and without `Secure`.

---

### [x] T-05 Users service
Depends on: T-03, T-04 · Closes: AC-21, AC-22, AC-23, AC-23a, AC-24a, AC-25, AC-26, AC-27, AC-28, AC-29 (the logic)
Files:
- `apps/api/src/auth/users.service.ts` + `users.service.test.ts`
- test: `apps/api/src/auth/users.int.test.ts`

Context:
- [contracts.md#/users] `list()` by `name`; `create(body)` → `UserSummary`; `update(actorId, id, body)`; `setPassword(actorId, id, body)`; `remove(actorId, id)`; `changeOwnPassword(userId, token, body)`.
- Errors: `404 "User not found"`; `409 "This login is already taken"`, `409 "This name is already taken"` (also from `P2002` in a race); `409 "You cannot deactivate, delete or demote yourself"`; `409 'Change your own password via "Change password"'`; `409 "The user has sales or returns; deactivate them instead of deleting"`; `400 "Current password is wrong"`.
- Side effects: `isActive: false` → `revokeAll`; `setPassword` → `revokeAll`; `changeOwnPassword` → `revokeAllExcept(current)`; a role change does not touch sessions.
- Responses never contain `passwordHash` (an explicit `select`).

Checklist: validation through `user-input.ts` · `nameKey` is written together with `name` · layers: only the service, no HTTP.
Definition of done: int tests for every error and side effect (a duplicate login in another case, a duplicate name " олена ", deleting a user with a sale, actions on yourself, disabling deletes sessions, changing your own password keeps the current session).

---

### [x] T-06 Startup checks, first owner and set-password CLI
Depends on: T-05 · Closes: AC-30, AC-31, AC-32, AC-32a, AC-36
Files:
- `apps/api/src/auth/startup-config.ts` + `startup-config.test.ts` (a pure env check)
- `apps/api/src/auth/users.bootstrap.ts` + `users.bootstrap.test.ts`
- `apps/api/src/cli/set-password.ts` + `set-password.test.ts`
- `apps/api/package.json` (the script `user:set-password`)
- test: `apps/api/src/auth/users.bootstrap.int.test.ts`

Context:
- [contracts.md#API startup and CLI] 0 users: `OWNER_LOGIN` is not set / invalid or `OWNER_PASSWORD` < 8 → the log `OWNER_LOGIN and OWNER_PASSWORD (8+ chars) are required to create the first owner`, an exception (Nest ends). Otherwise create `{ login, name: "Власник", role: OWNER, isActive: true }`. There are users → nothing.
- `MCP_API_TOKEN` is set and < 32 → `MCP_API_TOKEN must be at least 32 characters`, an exception.
- CLI `set-password <login> <password> [--owner]`: the login is normalized; the password, `isActive = true`, with `--owner` — `role = OWNER`; deletes sessions; prints `Password set for <login>`, code 0. No such login — `User <login> not found`, code 1; the password < 8 — `Password must be at least 8 characters`, code 1.
- The script: `"user:set-password": "nest build && node dist/cli/set-password.js"` (like `import:torgsoft`).

Checklist: the CLI logic is in the function `runSetPassword(prisma, argv, log)`, the entry file only calls it · bootstrap is `OnApplicationBootstrap`, the logic is in a method that takes env.
Definition of done: unit tests for all branches of `startup-config`, bootstrap and the CLI (mocked Prisma); an int test: an empty DB + valid env → the owner is created and the password verifies; an existing user + other env → nothing changed.

---

### [x] T-07 Guards and decorators
Depends on: T-04 · Closes: AC-7, AC-8, AC-34, AC-35 (the mechanism), the base for AC-9a, AC-13
Files:
- `apps/api/src/auth/auth.decorators.ts` + test (`@Public()`, `@Roles('OWNER')`, `@SellerForbids({ body?, query? })`, `@CurrentUser()`)
- `apps/api/src/auth/auth.guard.ts` + test
- `apps/api/src/auth/csrf.guard.ts` + test
- `apps/api/src/auth/roles.guard.ts` + test

Context:
- [contracts.md#Authentication and rights] Order: AuthGuard → CsrfGuard → RolesGuard.
  1. AuthGuard: there is `X-Api-Token` → only it (`timingSafeEqual` with `MCP_API_TOKEN`; a match → `{ kind: 'mcp', role: 'OWNER' }`, otherwise `401`). Otherwise the cookie `crm_session` → `SessionsService.resolve`; success → `{ kind: 'user', user, token }` in `request.principal` and a repeated `Set-Cookie` with the same token, except `POST /auth/logout`. `@Public()` lets a request without a principal through. The rest → `401 "Please sign in"`.
  2. CsrfGuard: non-GET without `X-Api-Token` and without `X-Requested-With: crm` → `403 "Not enough rights"`, also on `@Public()`.
  3. RolesGuard: MCP — only `GET`, not `/api/users*`, not `/api/auth/*`, otherwise `403`; `@Roles('OWNER')` for `SELLER` → `403`; `@SellerForbids` — for `SELLER` a key in the raw `request.body` or a value in `request.query` → `403 "Not enough rights"`.
- The guards are NOT registered globally in this task (that is T-09).

Checklist: the guards do not access Prisma directly (only through `SessionsService`) · the messages are exact.
Definition of done: unit tests with a fake `ExecutionContext` for every rule: no principal/public, a wrong token next to a valid cookie → 401, MCP POST → 403, MCP `/api/users` → 403, POST without the CSRF header → 403 (on a public one too), a seller + `@Roles('OWNER')` → 403, a seller + `purchasePrice: 0` in the body → 403, a seller + `sort=purchasePrice` → 403, the owner passes.

---

### [x] T-08 Auth and users controllers
Depends on: T-05, T-07 · Closes: AC-1, AC-2, AC-5, AC-6, AC-21…AC-29 (HTTP)
Files:
- `apps/api/src/auth/auth.controller.ts` + test
- `apps/api/src/auth/users.controller.ts` + test
- `apps/api/src/auth/auth.service.ts` + test (login: normalization, always one scrypt — `DUMMY_HASH` for an unknown user, the real one for a disabled user, then `isActive`)
- `apps/api/src/auth/auth.module.ts`
- `apps/api/src/app.module.ts`

Context:
- [contracts.md#API: new routes] `POST /auth/login` (`@Public()`, 200 + cookie, `401 "Wrong login or password"`, `400 "Enter login and password"`), `POST /auth/logout` (200 `{ ok: true }` + clearing the cookie), `GET /auth/me`, `POST /auth/password`, `GET/POST /users`, `PATCH /users/:id`, `PUT /users/:id/password`, `DELETE /users/:id` (`@Roles('OWNER')` on `UsersController`). DTOs with `@Allow()`, `user-input.ts` parses the body.
- Controllers are HTTP only: they take `@CurrentUser()` and call services; they set cookies through `Response` (`passthrough: true`).
- For now the guards are attached to these two controllers through `@UseGuards(AuthGuard, CsrfGuard, RolesGuard)`, so that the rest of the API and e2e work unchanged.

Checklist: controller/service layers · no `passwordHash` in responses · errors as one string.
Definition of done: controller unit tests (mocked services): every route, the codes and texts from the contract, `Set-Cookie` at login and logout; an `auth.service` unit test: the three 401 cases are the same, and each calls `verifyPassword` exactly once.

---

### [x] T-09 Switch on the global guards
Depends on: T-06, T-08 · Closes: AC-7 (the whole API), AC-8 (the mechanism for all routes)
Files:
- `apps/api/src/app.module.ts` (`APP_GUARD` × 3 in the order Auth → Csrf → Roles; remove `@UseGuards` from T-08)
- `apps/api/src/health.controller.ts` (`@Public()`)
- `apps/api/src/main.ts` (remove `app.enableCors()`)
- `apps/web/src/api/request.ts` + test (the header `X-Requested-With: crm` in every request)
- `e2e/stand.ts`, `e2e/auth.ts` (new: `apiContext(playwright)` logs in through `POST /api/auth/login` with `X-Requested-With`; `loginBrowser(context)` moves the cookie from the API context to the browser through `storageState`), `e2e/sale-returns.spec.ts`

Context:
- [contracts.md#Infrastructure] the e2e stand gets `OWNER_LOGIN=owner`, `OWNER_PASSWORD=e2e-owner-pass`; the `request` fixture does not share cookies with the page, so the existing spec switches to `apiContext`.
- There is no login UI yet (T-13): in e2e the browser gets the cookie directly.

Checklist: only health and login are public · `npm run test:e2e` is green.
Definition of done: the e2e `sale-returns.spec.ts` is green with a login; a new `request.ts` unit test checks the header; a manual check is not needed in the guard test — it is in T-07.

---

### [x] T-10 MCP token
Depends on: T-09 · Closes: AC-33, AC-35
Files: `apps/mcp/src/crm-api.ts` + `crm-api.test.ts`, `apps/mcp/src/index.ts`

Context:
- [contracts.md#MCP] `createCrmGet(baseUrl, token?)` adds `X-Api-Token: <token>` if the token is set; `index.ts` reads `MCP_API_TOKEN`. An API error is `CRM API <status>: <text>` as now.

Definition of done: unit tests: the header is there with a token and absent without it; 401 becomes the error `CRM API 401: ...`.

---

### [x] T-11 Sale and return author
Depends on: T-09 · Closes: AC-17, AC-18, AC-19, AC-20 (API)
Files:
- `packages/shared/src/index.ts` (`SaleListItem.sellerName`, `SaleDetail.sellerName`, `SaleReturn.userName`: `string | null`)
- `apps/api/src/sales/sales.controller.ts` + test (passes the `@CurrentUser()` id)
- `apps/api/src/sales/sales.service.ts` + test (`create(dto, userId)` writes `Sale.userId`; `list`/`get` include `user: { select: { name } }`)
- `apps/api/src/sales/sale-returns.service.ts` + test (`create(saleId, body, userId)` writes `SaleReturn.userId`)
- `apps/api/src/sales/sale-view.ts` + test (`sellerName`, `userName` or `null`)
- test: `apps/api/src/sales/sales.int.test.ts` (extend)

Context:
- [spec.md#AC-17…AC-20] Olena made #201 → "Seller: Olena"; Ivan returned from #201 → the return has "Processed by: Ivan", Olena stays the seller of the sale; old/imported → `null` ("—"); a disabled Olena — the name stays.

Checklist: the sale and the return stay in the same transaction, `StockMovement` unchanged · `Decimal` unchanged.
Definition of done: an int test: a sale with userId → `sellerName`; a return by another user → another `userName`, the same `sellerName`; a sale without userId → `null`; a disabled author → the name is there.

---

### [x] T-12 Web auth and users API modules
Depends on: T-01, T-09 · Closes: the base for AC-1, AC-5, AC-6, AC-21…AC-29 (UI)
Files:
- `apps/web/src/api/auth.ts` + test (`login`, `logout`, `getMe`, `changeOwnPassword`)
- `apps/web/src/api/users.ts` + test (`getUsers`, `createUser`, `updateUser`, `setUserPassword`, `deleteUser`)
- `apps/web/src/api/request.ts` + test (`setUnauthorizedHandler(fn)`; on `401` from any path except `/auth/login`, `/auth/me`, `/auth/logout` — call the handler and return a promise that never settles; for these three — throw an error as now)

Context: [ux-flow.md#request.ts], [contracts.md#API: new routes].
Definition of done: unit tests: the paths and methods of every function; 401 on `/products` calls the handler, and the promise stays pending; 401 on `/auth/login` throws an error with the server text.

---

### [x] T-13 Login page and current user context
Depends on: T-12 · Closes: AC-1, AC-2, AC-6 (UI)
Files:
- `apps/web/src/auth/CurrentUserContext.tsx` + test (the provider and `useCurrentUser()`)
- `apps/web/src/components/LoginForm.tsx` + test
- `apps/web/src/pages/LoginPage.tsx` + test
- `apps/web/src/App.tsx` + `App.test.tsx` (`getMe` at startup; while it runs — `LoadingOverlay`; 401 → `LoginPage`; 200 → `AppShell` in the provider; `setUnauthorizedHandler` → `LoginPage` with the `Alert` "Session expired, please sign in again")

Context:
- [ux-flow.md#Login] `TextInput` "Login" (`autoComplete="username"`), `PasswordInput` "Password", `Button` "Sign in" with `loading`; an error → `notifyError("Wrong login or password")` (the server text), the password field is cleared.
- [spec.md#AC-1] after login — "Till", the name in the header.

Checklist: presentational components · `notifyError` through `utils/notify.ts` · arrow functions.
Definition of done: page tests: a successful login shows "Till"; a login error shows a notification and clears the password; `getMe` 401 shows the login without an `Alert`; calling the 401 handler shows the login with an `Alert`.

---

### [x] T-14 User menu: logout and own password
Depends on: T-13 · Closes: AC-5, AC-29 (UI)
Files:
- `apps/web/src/components/UserMenu.tsx` + test
- `apps/web/src/components/ChangePasswordForm.tsx` + test
- `apps/web/src/App.tsx` + test (the menu in the header; logout resets the user whatever `logout()` returns)

Context:
- [ux-flow.md#Header] a `Menu` with the name (`IconUser`), "Change password" (`IconKey`), "Log out" (`IconLogout`).
- [ux-flow.md#Changing your own password] three `PasswordInput`, the client checks the match and the length ≥ 8; success → `notifySuccess("Password changed")`; an error → `notifyError(<server>)`.
- [ux-flow.md] "Log out" — the normal login page without an `Alert` and without notifications, even if `logout()` answered 401.

Definition of done: tests: "Log out" → the login page (with a rejected `logout` too); the password form: a mismatch → a field error, success → `notifySuccess`, 400 → `notifyError`.

---

### [x] T-15 Users components
Depends on: T-01 · Closes: AC-21, AC-22, AC-24, AC-24a, AC-26, AC-28 (the UI part)
Files:
- `apps/web/src/components/UsersTable.tsx` + test
- `apps/web/src/components/UserForm.tsx` + test
- `apps/web/src/components/UserPasswordForm.tsx` + test
- `apps/web/src/utils/userForm.ts` + test (the same field rules as the server)

Context:
- [ux-flow.md#Users] the table: name, login, a role `Badge` ("Owner" `grape` / "Seller" `gray`), "Disabled" `red`, the row menu "Edit", "New password", "Disable"/"Enable", "Delete"; for your own row "Disable", "Delete", "New password" are disabled.
- `UserForm`: "Name", "Login" and "Password" only when creating, a role `SegmentedControl` (disabled for yourself).

Definition of done: component tests: your own row — the items are disabled; the create form validates fields with the AC-24 texts; the edit form does not show the login and the password.

---

### [x] T-16 Users page and nav item
Depends on: T-13, T-15 · Closes: AC-21…AC-28 (UI), a part of AC-10
Files:
- `apps/web/src/pages/UsersPage.tsx` + test
- `apps/web/src/App.tsx` + test (the item "Users", `IconUsers`, only for `OWNER`)

Context:
- [ux-flow.md#Flow] success: "User added", "Changes saved", "Password changed", "User disabled", "User enabled", "User deleted"; errors — `notifyError(<server>)`, the modal stays open; deletion — the confirmation "Delete the user Ivan? This cannot be undone.".

Definition of done: page tests (mocked `api/users`): every action calls the right function and notification; 409 keeps the modal; a seller does not see the "Users" item.

---

### [x] T-17 Author in sales list and receipt card
Depends on: T-11, T-13 · Closes: AC-17, AC-18, AC-19, AC-20 (UI)
Files: `apps/web/src/components/SalesTable.tsx` + test, `apps/web/src/components/SaleCard.tsx` + test

Context: a "Seller" column in the list; in the card header "Seller: Olena" or "—"; in every return "Processed by: Ivan" or "—".
Definition of done: component tests with `sellerName`/`userName` set and `null`.

---

## Delivery B

### [x] T-18 Cost redaction for sellers
Depends on: T-09 · Closes: AC-9, AC-11, AC-14, AC-15, AC-16 (API)
Files:
- `apps/api/src/auth/cost-redaction.ts` + test (the pure function `redactCost(value)` and `COST_KEYS`)
- `apps/api/src/auth/cost-redaction.interceptor.ts` + test (a global `APP_INTERCEPTOR`, only for `SELLER`)
- `apps/api/src/app.module.ts`
- test: `apps/api/src/auth/cost-redaction.int.test.ts` (real responses of the products, movement and sale services go through `redactCost`)

Context:
- [ADR 0003 §4] `COST_KEYS = purchasePrice, unitCost, cost, profit, costValue, shortageCost, surplusCost`; it walks only plain objects and arrays; `Decimal`, `Date` are leaves; the keys are removed, not set to zero.

Definition of done: unit: nested arrays/objects, `Decimal` does not break, the owner and MCP get an unchanged response; int: `GET /products` / `GET /products/:id/movements` / `POST /sales` for a seller contain no key from `COST_KEYS`.

---

### [x] T-19 Seller access matrix on existing routes
Depends on: T-09 · Closes: AC-8, AC-9a, AC-12, AC-13, AC-14
Files:
- `apps/api/src/products/products.controller.ts` + test (`@Roles('OWNER')` on `inventory`, `receipts`; `@SellerForbids({ body: ['purchasePrice'] })` on `POST`, `PATCH`; `@SellerForbids({ query: { sort: 'purchasePrice' } })` on `GET /products`)
- `apps/api/src/receipts/receipts.controller.ts`, `apps/api/src/stocktakes/stocktakes.controller.ts` (`@Roles('OWNER')` on the class) + tests
- `apps/api/src/suppliers/suppliers.controller.ts` + test (`@Roles('OWNER')` on `POST`, `PATCH`)
- `apps/api/src/reports/reports.controller.ts` + test (`@Roles('OWNER')` on `low-stock`, `discounts`, `stock-value`, `dead-stock`, `movements`)
- test: `apps/api/src/auth/access-matrix.test.ts` — reads the decorator metadata through `Reflector` and compares it with the table from contracts.md

Context: [contracts.md#Seller access matrix for existing routes] (copy the table into the test as the expectation).
Definition of done: `access-matrix.test.ts` is green for every row of the table; a seller creates a product without `purchasePrice` (a controller test — the service is called).

---

### [x] T-20 Optional cost fields in shared types + product list components
Depends on: T-13 · Closes: AC-11, AC-14 (UI)
Files:
- `packages/shared/src/index.ts` (`Product.purchasePrice?: string`, `StockMovement.unitCost?: string | null`)
- `apps/web/src/types/reports.ts` (`DailySales.cost?`, `profit?`, `GroupSales.cost?`, `profit?`)
- `apps/web/src/components/ProductsTable.tsx` + test, `ProductPicker.tsx` + test, `MovementsTable.tsx` + test (the prop `showCost`, `true` by default)

Context: [ux-flow.md#Products for a seller]. Existing code that reads these fields must survive `undefined` (typecheck will show where).
Definition of done: tests with `showCost={false}`: there is no "Cost" column and no sorting by it; `npm run typecheck` is green.

---

### [x] T-21 Product card and form for sellers
Depends on: T-20 · Closes: AC-11, AC-12, AC-14 (UI)
Files:
- `apps/web/src/components/ProductForm.tsx` + test, `apps/web/src/utils/productForm.ts` + test (without `showCost` the field is not shown, and `purchasePrice` does not get into the request body)
- `apps/web/src/components/ProductCard.tsx` + test (without the cost and the markup; only the "Write off" operation)
- `apps/web/src/components/StockOperationForm.tsx` + test (if needed)
- `apps/web/src/pages/ProductsPage.tsx` + test (passes `showCost={user.role === 'OWNER'}`)

Context: [spec.md#AC-12] a seller's form has no purchase price field, and the form does not send it; [spec.md#AC-14] a write-off is allowed.
Definition of done: a `productForm` test: a body without the `purchasePrice` key when `showCost=false`; a page test for a seller: there is no "Cost", "Markup", "Receive", "Stock count", there is "Write off".

---

### [x] T-22 Reports for sellers
Depends on: T-20 · Closes: AC-15 (UI), a part of AC-10
Files: `apps/web/src/pages/ReportsPage.tsx` + test, `pages/reports/SalesReport.tsx` + test, `components/SalesSummary.tsx` + test, `components/SalesByDayChart.tsx` + test

Context: [spec.md#AC-15] a seller has only the "Sales" tab with all blocks, but without cost, profit, markup (including "Average markup"); the chart — only revenue.
Definition of done: a page test for a seller: one tab, no "Cost"/"Profit"/"Markup" columns, no "Average markup" card, a chart with one series.

---

### [x] T-23 Role-based nav and read-only suppliers
Depends on: T-16 · Closes: AC-10, the "Suppliers" rows of the rights table
Files: `apps/web/src/App.tsx` + test (a seller has no "Receipts", "Stocktakes", "Users"), `apps/web/src/pages/SuppliersPage.tsx` + test, `apps/web/src/components/SuppliersTable.tsx` + test (`canEdit`)

Definition of done: an `App` test: a seller's menu — "Till", "Sales", "Products", "Suppliers", "Reports"; the owner's — all items; a page test: a seller does not see "Add supplier", a row does not open the form.

---

### [x] T-24 E2E: login, seller flow, users
Depends on: T-14, T-16, T-17, T-18, T-19, T-21, T-23 · Closes: AC-1, AC-5, AC-11, AC-17, AC-18, AC-22, AC-25 (end to end)
Files: `e2e/auth.spec.ts` (new), `e2e/auth.ts` (add `loginPage(page, login, password)` through the form)

Scenarios:
1. The owner signs in through the form → "Till"; creates the seller "Olena" (`olena` / `kasa2026!`); logs out.
2. Olena signs in; the menu has no "Receipts", "Stocktakes", "Users"; products have no purchase price; Olena makes a sale; sees "Seller: Olena" in the card.
3. The owner disables Olena; Olena's next action (in their own context) → the login page with "Session expired, please sign in again".

Definition of done: `npm run test:e2e` is green.

---

### [x] T-25 Config, docs and architecture map
Depends on: T-24 · Closes: NFR (documentation of the variables), AC-30/AC-33 (how to set up)
Files: `docker-compose.prod.yml`, `.env.example`, `README.md`, `apps/web/nginx/default.conf` (the comment), `docs/architecture-map.md`, `CLAUDE.md` (a line about auth in Rules)

Context:
- [contracts.md#Infrastructure] `OWNER_LOGIN`, `OWNER_PASSWORD`, `MCP_API_TOKEN`, `COOKIE_SECURE` in `api`; README: the first login, the password reset (`docker exec <api> node dist/cli/set-password.js <login> <password> [--owner]`), the MCP token.
- The architecture map is stale since `64970e0`: update it for returns and authorization, record the new commit hash.

Definition of done: `docker compose -f docker-compose.prod.yml config` without errors; the map has the module `auth/` and the new routes.

### [x] T-26 (review 1.1) MCP block by controller, not path
Depends on: T-25 · Closes: AC-34
Files: `apps/api/src/auth/auth.decorators.ts`, `apps/api/src/auth/roles.guard.ts`, `apps/api/src/auth/users.controller.ts`, `apps/api/src/auth/auth.controller.ts` (+ tests)

Context:
- [review.md iteration 1, finding 1] `RolesGuard` compares `request.path` with `/api/users`, `/api/auth` case-sensitively, while Express routes case-insensitively: `GET /api/USERS` with `X-Api-Token` returns the user list.
- [spec AC-34] MCP: only GET, and not `/api/users*`, `/api/auth/*` → 403.
- Decision: a decorator `@NoMcp()` on the classes `UsersController` and `AuthController`, `RolesGuard` reads it through `Reflector` (handler + class); remove the list of prefixes.

Definition of done: `roles.guard.test.ts` — MCP on a handler with `@NoMcp()` → 403 whatever the path is (`/api/USERS`, `/api/Users/`); without `@NoMcp()` GET → allowed; `access-matrix.test.ts` checks that both controllers have `@NoMcp()`.

### [x] T-27 (review 1.2) Integration tests for redacting report and receipt responses
Depends on: T-25 · Closes: AC-15, AC-16 (the API part)
Files: `apps/api/src/auth/cost-redaction.int.test.ts`

Context:
- [review.md iteration 1, finding 2] `redactCost` walks only plain objects; the `$queryRaw` rows (`reports.service.ts` salesByDay/salesByGroup with `cost`/`profit`) and `GET /sales/:id` with returns (`unitCost`) are not checked by integration tests.

Definition of done: int cases run `ReportsService.salesByDay`, `salesByGroup` and `SalesService.get` (a sale with a return) on Postgres through `redactCost` and check that there is no key from `COST_KEYS`; for the owner the keys stay.

## Handoff
Tasks: 25. Next: /implement owner-seller-auth T-01.
