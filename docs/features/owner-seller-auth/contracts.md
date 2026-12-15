# Contracts: Owner / seller authorization

The session scheme, CSRF, hashing, the place of the rights check and the MCP token are in [ADR 0003](../../adr/0003-auth.md). The server returns error texts in Ukrainian, `notifyError` shows them; they are quoted here in English.

The error format is `{ "statusCode": 400, "message": "<one string in Ukrainian>" }`. The new routes (`/auth/*`, `/users*`) do not rely on `class-validator`: their DTOs have `@Allow()` (like `CreateSaleReturnDto`), and the body is checked by a pure function (`auth/user-input.ts`), which throws a `BadRequestException` with one string in the order: name → login → password → role. The global `ValidationPipe` does not change.

Successful actions without data answer `200 { "ok": true }`, not `204`, because `request.ts` always reads JSON (like `{ deleted: true }` in receipts).

## DB schema (Prisma)

### New models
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
`nameKey` is an ordinary column with `@unique`, so Prisma knows about the constraint and will not remove it in the next migration. A uniqueness violation of `login` / `nameKey` (`P2002`) becomes `409` even with simultaneous requests.

### Changes in existing models
- `Sale.userId Int?` + `user User? @relation(fields: [userId], references: [id], onDelete: Restrict)`, `@@index([userId])` — the author of a sale (AC-17). `Restrict` does not let a user with sales be deleted at the DB level (AC-27).
- `SaleReturn.userId Int?` + `user User?` in the same way — who made the return (AC-18).

### Migration `<timestamp>_users_and_sessions`
- Creates the enum `Role`, the tables `User`, `Session` with indexes.
- Adds nullable `Sale.userId`, `SaleReturn.userId` with indexes and foreign keys `ON DELETE RESTRICT`. Existing sales and returns get `NULL` — "—" in the UI (AC-19).
- The migration does not create users: the API creates the first owner at startup (AC-30).

## Authentication and rights (all routes)

The order of checks for every request (global guards, before body validation):
1. **Principal.** If there is an `X-Api-Token` header, only it counts: a match with `MCP_API_TOKEN` → the MCP principal; no match, or the token is not set in the API → `401 "Please sign in"` (the cookie is ignored then). Otherwise — the cookie `crm_session` with a valid session of an enabled user. `@Public()` routes (`GET /api/health`, `POST /api/auth/login`) do not need a principal; the rest without a principal → `401 "Please sign in"` (AC-7, AC-25, AC-35).
2. **CSRF.** Every non-GET request without `X-Api-Token`, including the public `POST /auth/login`, must have the header `X-Requested-With: crm`, otherwise `403 "Not enough rights"` (ADR 0003 §2).
3. **MCP only reads.** The MCP principal has the owner's rights, but only `GET` and not `/api/users*`, not `/api/auth/*`; anything else — `403 "Not enough rights"` (AC-33, AC-34). In particular, `POST /auth/logout` with the MCP token → `403`.
4. **Role.** A route with `@Roles('OWNER')` for a seller → `403 "Not enough rights"` (AC-8).
5. **Fields forbidden for a seller** (`@SellerForbids(...)`, checked by a guard on the raw body and query, that is, before `ValidationPipe`): the key `purchasePrice` in the body of `POST/PATCH /products` with any value (including `0`, `null`, `"abc"`, `-1`) or `sort=purchasePrice` in `GET /products` → `403 "Not enough rights"`, nothing is changed (AC-9a, AC-13).
6. **Response.** For a seller the keys `purchasePrice`, `unitCost`, `cost`, `profit`, `costValue`, `shortageCost`, `surplusCost` are removed from all responses at any depth (AC-9, AC-11, AC-14, AC-15, AC-16).
7. **Sliding cookie.** Every successful response to a request with a cookie session, except `POST /auth/logout` (it only sets `Max-Age=0`), sets `Set-Cookie: crm_session=<the same token>; …; Max-Age=2592000` again, so both the cookie and `Session.expiresAt` live 30 days from the last request (AC-4).

### Seller access matrix for existing routes
`✓` — allowed (the response has no cost), `✗` — `403 "Not enough rights"` (AC-8).

| Route | Seller |
|---|---|
| `GET /products`, `GET /products/filter-options`, `GET /products/:id`, `GET /products/barcode/:code`, `GET /products/:id/movements` | ✓; `GET /products?sort=purchasePrice` — ✗ (AC-9a) |
| `POST /products`, `PATCH /products/:id` | ✓, if the body has no `purchasePrice` key; otherwise ✗ (AC-12, AC-13) |
| `POST /products/:id/write-off` | ✓ (AC-14) |
| `POST /products/:id/inventory`, `POST /products/receipts` | ✗ |
| `/receipts*`, `/stocktakes*` (all methods) | ✗ |
| `GET /suppliers`, `GET /suppliers/:id` | ✓ |
| `POST /suppliers`, `PATCH /suppliers/:id` | ✗ |
| `GET /reports/summary`, `GET /reports/sales-by-day`, `GET /reports/sales-by-group` | ✓ (AC-15) |
| `GET /reports/low-stock`, `GET /reports/discounts`, `GET /reports/stock-value`, `GET /reports/dead-stock`, `GET /reports/movements` | ✗ (the tabs "Stock", "Discounts", "Dead stock", "Stock movements") |
| `GET /sales`, `GET /sales/:id`, `POST /sales`, `POST /sales/:id/returns` | ✓, for any sale (AC-16, AC-18) |
| `/users*` | ✗ |

## API: new routes

### `POST /api/auth/login` (AC-1, AC-2, AC-3)
Public, but needs `X-Requested-With: crm`. Request:
```json
{ "login": " Olena ", "password": "kasa2026!" }
```
The login is trimmed and lowercased before the search; the password is used as is. The hash is always checked: for a non-existent login — against a dummy hash, for a disabled user — against their real one, and only after that `isActive` is checked, so the response time is the same (ADR §3).
Response `200` + `Set-Cookie: crm_session=<token>; HttpOnly; SameSite=Strict; Path=/api; Max-Age=2592000[; Secure]`:
```json
{ "id": 2, "name": "Olena", "login": "olena", "role": "SELLER" }
```
Errors: `401 "Wrong login or password"` — there is no such login, the password is wrong or the user is disabled (the same for all three); `400 "Enter login and password"` — `login` or `password` is not a string or is empty.

### `POST /api/auth/logout` (AC-5)
Deletes the current session and answers `200 { "ok": true }` + `Set-Cookie: crm_session=; Max-Age=0; Path=/api`. Without a valid session — `401 "Please sign in"` (the client treats it as a successful logout, see ux-flow). With the MCP token — `403`.

### `GET /api/auth/me` (AC-1, AC-6, AC-10)
Response `200`: `CurrentUser` (as in login). `401 "Please sign in"` — there is no session, it expired, the user is disabled. For the MCP principal — `403 "Not enough rights"`.

### `POST /api/auth/password` (AC-29)
Any signed-in user (not MCP). Request:
```json
{ "currentPassword": "kasa2026!", "newPassword": "kasa2027!" }
```
Response `200 { "ok": true }`. Deletes all other sessions of this user, the current one stays.
Errors (checked in this order): `400 "Password must be at least 8 characters"` — the new password; `400 "Current password is wrong"`.

### `GET /api/users` (AC-21) — owner only
Response `200`, sorted by `name`:
```json
[{ "id": 1, "name": "Власник", "login": "owner", "role": "OWNER", "isActive": true, "createdAt": "2026-12-01T08:00:00.000Z" }]
```

### `POST /api/users` (AC-22, AC-23, AC-23a, AC-24) — owner only
Request:
```json
{ "name": "Ivan", "login": "ivan", "password": "sklad2026", "role": "SELLER" }
```
The name is stored trimmed, the login — trimmed and in lower case. Response `201`: `UserSummary`.
Errors (the first one that applies):
- `400 "Enter a name"` — the name is missing or empty after trimming;
- `400 "Name: up to 50 characters"` — longer than 50 characters after trimming;
- `400 "Login: 3–32 characters, Latin letters, digits, . _ -"`;
- `400 "Password must be at least 8 characters"`;
- `400 "Unknown role"` — `role` is not `OWNER` / `SELLER`;
- `409 "This login is already taken"` — the login matches ignoring case;
- `409 "This name is already taken"` — the name matches ignoring case and spaces at the ends.

### `PATCH /api/users/:id` (AC-24a, AC-24b, AC-25, AC-28) — owner only
Request (all fields are optional; other keys, including `login` and `password`, are ignored):
```json
{ "name": "Ivan K.", "role": "OWNER", "isActive": false }
```
Response `200`: `UserSummary`.
- `isActive: false` deletes all sessions of the user (AC-25); `true` only enables them, the password does not change.
- Changing `role` does not touch sessions; the rights apply from the next request, because the role is read from `User` on every request (AC-24b).
Errors: `404 "User not found"`; for the name and the role — as in creation; `409 "You cannot deactivate, delete or demote yourself"` — `:id` = the current user and `isActive: false` or `role: "SELLER"` (changing your own name is allowed).

### `PUT /api/users/:id/password` (AC-26) — owner only
Request: `{ "password": "nova2026!" }`. Response `200 { "ok": true }`. Deletes all sessions of this user.
Errors: `404 "User not found"`; `400 "Password must be at least 8 characters"`; `409 'Change your own password via "Change password"'` — `:id` = the current user.

### `DELETE /api/users/:id` (AC-27, AC-28) — owner only
Response `200 { "ok": true }`; sessions are deleted by cascade.
Errors: `404 "User not found"`; `409 "You cannot deactivate, delete or demote yourself"` — `:id` = the current user; `409 "The user has sales or returns; deactivate them instead of deleting"` — there is a `Sale` or `SaleReturn` with this `userId` (a check in the service plus the FK `Restrict` as a safety net).

## API: changes in existing routes

### `POST /api/sales` (AC-17)
Stores `Sale.userId` = the id of the current user. The body and the response shape do not change (for a seller — without the cost).

### `POST /api/sales/:id/returns` (AC-18)
Stores `SaleReturn.userId` = the id of the current user. The `SaleReturn` response gets the field `userName`.

### `GET /api/sales` and `GET /api/sales/:id` (AC-17…AC-20)
- `SaleListItem` and `SaleDetail` get `sellerName: string | null` — the author's `User.name` or `null` (old and imported sales, AC-19). A disabled author is shown in the same way (AC-20).
- Every `SaleReturn` in `SaleDetail.returns` gets `userName: string | null`.

### `GET /api/products?sort=purchasePrice` (AC-9a)
For a seller — `403 "Not enough rights"`. For the owner — as now.

## API startup and CLI

- `api` variables: `OWNER_LOGIN`, `OWNER_PASSWORD`, `MCP_API_TOKEN` (optional), `COOKIE_SECURE` (optional; `true` by default when `NODE_ENV=production`; `false` allows login over plain HTTP, for example `http://127.0.0.1:8082` on the server).
- Startup when `User` has 0 rows: if `OWNER_LOGIN` is not set or breaks the login rule, or `OWNER_PASSWORD` is shorter than 8 characters — the log gets `OWNER_LOGIN and OWNER_PASSWORD (8+ chars) are required to create the first owner`, the process ends with a non-zero code (AC-32). Otherwise `{ login, name: "Власник", role: OWNER, isActive: true }` is created (AC-30).
- Startup when there is at least one user: `OWNER_*` are ignored (AC-31).
- `MCP_API_TOKEN` is set and shorter than 32 characters — the log gets `MCP_API_TOKEN must be at least 32 characters`, the process ends (AC-36). Empty or not set — token access is off (AC-35).
- CLI `node dist/cli/set-password-main.js <login> <password> [--owner]` (the logic is in `set-password.ts`; locally `npm run user:set-password -w api -- <login> <password> [--owner]`): the login is normalized as at sign-in (AC-3); it sets the password, `isActive = true`, with `--owner` also `role = OWNER`, deletes sessions, prints `Password set for <login>`, code 0. No such login — `User <login> not found`, code 1; the password < 8 — `Password must be at least 8 characters`, code 1; it changes nothing (AC-32a). `--owner` is the way out if two owners demoting each other at the same time (ADR §6) left the system without an owner.

## MCP (`apps/mcp`)
- `index.ts` reads `MCP_API_TOKEN` from env; `createCrmGet(baseUrl, token)` adds the header `X-Api-Token: <token>` if the token is set (AC-33).
- An API error, as now, throws `CRM API <status>: <text>` — for a wrong token `CRM API 401: ...` (AC-35).
- MCP goes to the API directly (a local `npm run dev` or a tunnel to the container), not through nginx and Funnel; basic auth in the MCP client is out of scope.

## Infrastructure
- `docker-compose.prod.yml`, the `api` service: `OWNER_LOGIN: ${OWNER_LOGIN:-}`, `OWNER_PASSWORD: ${OWNER_PASSWORD:-}`, `MCP_API_TOKEN: ${MCP_API_TOKEN:-}`, `COOKIE_SECURE: ${COOKIE_SECURE:-}`.
- `.env.example`: these variables with explanations; README: a section about the first login, the password reset and the MCP token.
- `apps/api/src/main.ts`: remove `app.enableCors()` (ADR 0003 §2).
- `apps/web/nginx/default.conf`: remove the comment "The API has no auth yet"; nothing else changes.
- e2e (`e2e/stand.ts`): the stand's API gets test `OWNER_LOGIN` / `OWNER_PASSWORD`. A new helper `e2e/auth.ts`: `loginPage(page)` (through the login form) and `apiContext(playwright)` — a separate `APIRequestContext` that logs in through `POST /api/auth/login` and sends `X-Requested-With: crm`. The existing `e2e/sale-returns.spec.ts` switches to them (the `request` fixture does not share cookies with the page).
- Integration tests (`*.int.test.ts`) create services directly, as now; the startup logic (`UsersBootstrap`) and sessions are checked by separate int tests on Postgres, without starting Nest.

## Shared types (`packages/shared`)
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
Changes in existing types:
- `Product.purchasePrice?: string` — absent for a seller.
- `StockMovement.unitCost?: string | null` — absent for a seller.
- `SaleListItem.sellerName: string | null`, `SaleDetail.sellerName: string | null`, `SaleReturn.userName: string | null`.
- Web report types (`apps/web/src/types/reports.ts`): `DailySales.cost?`, `DailySales.profit?`, `GroupSales.cost?`, `GroupSales.profit?` — absent for a seller.

## AC coverage
| AC | Contract |
|---|---|
| AC-1, AC-2, AC-3 | `POST /auth/login` |
| AC-4 | `Session.expiresAt` + a repeated `Set-Cookie` (item 7) |
| AC-5 | `POST /auth/logout` |
| AC-6 | `401` on any route + `GET /auth/me` |
| AC-7 | a global guard, only health and login are public |
| AC-8, AC-10 | the access matrix, `@Roles('OWNER')` |
| AC-9, AC-11, AC-14, AC-15, AC-16 | removing the cost keys for a seller |
| AC-9a, AC-12, AC-13 | `@SellerForbids` on the raw request |
| AC-17, AC-18, AC-19, AC-20 | `Sale.userId`, `SaleReturn.userId`, `sellerName`, `userName` |
| AC-21…AC-24b | `/users` CRUD, field rules, `nameKey` |
| AC-25 | `PATCH /users/:id` `isActive` + deleting sessions |
| AC-26 | `PUT /users/:id/password` |
| AC-27 | `DELETE /users/:id`, FK `Restrict` |
| AC-28 | `409` for actions on yourself |
| AC-29 | `POST /auth/password` |
| AC-30, AC-31, AC-32 | API startup |
| AC-32a | CLI `set-password` |
| AC-33, AC-34, AC-35, AC-36 | `X-Api-Token`, the MCP client, the startup check |

## Handoff
Contracts: 9 new endpoints, 5 changed; migration: yes; ADR: 0003. Next: /tasks owner-seller-auth.
