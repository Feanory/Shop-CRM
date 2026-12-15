# Test plan: Owner / seller authorization

Levels: unit (Vitest, mocked Prisma) · integration (Testcontainers, real Postgres) · page (Testing Library) · e2e (Playwright).

The feature does not change money and stock; the rule "an int test for every money/stock criterion" applies here to security: everything that depends on SQL (sessions, uniqueness, FK, the author in the sale transaction) is checked on Postgres, and the end-to-end scenario in e2e.

| Criterion | Level | Test file | Edge cases |
|---|---|---|---|
| AC-1 | unit + page + e2e | `auth.controller.test.ts`, `LoginPage.test.tsx`, `App.test.tsx`, `e2e/auth.spec.ts` | the name in the header; "Till" at once |
| AC-2 | unit | `auth.service.test.ts`, `auth.controller.test.ts` | an unknown login, a wrong password, a disabled user — the same text and exactly one `verifyPassword` |
| AC-3 | unit | `user-input.test.ts`, `auth.service.test.ts` | " Olena ", "OLENA"; a password with case is not normalized |
| AC-4 | integration + unit | `sessions.int.test.ts`, `auth.guard.test.ts` | `expiresAt` moves; an expired one → `null`; a repeated `Set-Cookie` with the same token, except logout |
| AC-5 | unit + page + e2e | `auth.controller.test.ts`, `App.test.tsx` (T-14), `e2e/auth.spec.ts` | logout with an expired session (401) → the normal login without an `Alert` |
| AC-6 | unit + page | `request.test.ts`, `App.test.tsx` | 401 on any route → the handler, a pending promise, no `notifyError`; the `Alert` "Session expired…" |
| AC-7 | unit + e2e | `auth.guard.test.ts`, `e2e/sale-returns.spec.ts` (with a login) | `/health` and `/auth/login` are public; the rest 401 |
| AC-8 | unit | `roles.guard.test.ts`, `access-matrix.test.ts` | every row of the contracts matrix |
| AC-9 | unit + integration | `cost-redaction.test.ts`, `cost-redaction.int.test.ts` | nested arrays, `Decimal`, the keys are absent (not `null`); the owner/MCP unchanged |
| AC-9a | unit | `roles.guard.test.ts`, `access-matrix.test.ts` | `sort=purchasePrice` for a seller → 403, for the owner ok |
| AC-10 | page + e2e | `App.test.tsx` (T-16, T-23), `e2e/auth.spec.ts` | the seller's and the owner's menu |
| AC-11 | page + e2e | `ProductsTable.test.tsx`, `ProductCard.test.tsx`, `ProductsPage.test.tsx`, `e2e/auth.spec.ts` | no column, field or markup |
| AC-12 | unit + page | `productForm.test.ts`, `ProductForm.test.tsx`, `products.controller.test.ts` | a body without the `purchasePrice` key; changing the retail price is allowed |
| AC-13 | unit | `roles.guard.test.ts` | `purchasePrice`: `0`, `null`, `"abc"`, `-1` → 403 (before `ValidationPipe`) |
| AC-14 | unit + page + integration | `access-matrix.test.ts`, `ProductCard.test.tsx`, `cost-redaction.int.test.ts` | "Write off" is there, "Receive"/"Stock count" are not; the movement response without `unitCost` |
| AC-15 | page + integration | `ReportsPage.test.tsx`, `SalesReport.test.tsx`, `SalesSummary.test.tsx`, `SalesByDayChart.test.tsx`, `cost-redaction.int.test.ts` | one tab, all blocks without cost/profit/markup, a chart with one series |
| AC-16 | integration + page | `cost-redaction.int.test.ts`, `SaleCard.test.tsx` | `POST /sales` and `GET /sales/:id` without `unitCost`/`purchasePrice` |
| AC-17 | integration + page + e2e | `sales.int.test.ts`, `SalesTable.test.tsx`, `SaleCard.test.tsx`, `e2e/auth.spec.ts` | the author in the same transaction |
| AC-18 | integration + page | `sales.int.test.ts`, `SaleCard.test.tsx` | another user makes the return — `sellerName` does not change |
| AC-19 | integration + page | `sales.int.test.ts`, `SaleCard.test.tsx` | `userId = NULL` → `null` → «—» |
| AC-20 | integration | `sales.int.test.ts` | a disabled author — the name is there |
| AC-21 | integration + page | `users.int.test.ts`, `UsersTable.test.tsx`, `UsersPage.test.tsx` | sorting by name, no `passwordHash` |
| AC-22 | integration + page + e2e | `users.int.test.ts`, `UsersPage.test.tsx`, `e2e/auth.spec.ts` | a new user can sign in at once |
| AC-23 | integration | `users.int.test.ts`, `auth-schema.int.test.ts` | "IVAN" against "ivan" |
| AC-23a | integration | `users.int.test.ts`, `auth-schema.int.test.ts` | " олена " against "Олена"; renaming; a race → `P2002` → 409 |
| AC-24 | unit + page | `user-input.test.ts`, `userForm.test.ts`, `UserForm.test.tsx` | a login of 2/3/32/33 characters, Cyrillic, a password of 7/8 characters, a name of spaces, 50/51 characters |
| AC-24a | integration + page | `users.int.test.ts`, `UserForm.test.tsx` | a login in the body is ignored |
| AC-24b | integration + unit | `sessions.int.test.ts` (the role from `User` on every `resolve`), `roles.guard.test.ts` | a demoted owner gets 403 without signing in again |
| AC-25 | integration + e2e | `users.int.test.ts`, `sessions.int.test.ts`, `e2e/auth.spec.ts` | disabling deletes sessions; enabling — the old password works |
| AC-26 | integration | `users.int.test.ts` | the old password does not work, sessions are deleted; for yourself — 409 |
| AC-27 | integration + page | `users.int.test.ts`, `auth-schema.int.test.ts`, `UsersPage.test.tsx` | with a sale or a return → 409; the FK `Restrict` |
| AC-28 | integration + page | `users.int.test.ts`, `UsersTable.test.tsx` | disabling/deleting/demoting yourself → 409; actions on another owner are allowed |
| AC-29 | integration + page | `users.int.test.ts`, `ChangePasswordForm.test.tsx` | the current session stays, the others — 401; a wrong current password |
| AC-30 | unit + integration | `users.bootstrap.test.ts`, `users.bootstrap.int.test.ts` | the name «Власник», the role OWNER |
| AC-31 | unit + integration | `users.bootstrap.test.ts`, `users.bootstrap.int.test.ts` | changed env with existing users — nothing |
| AC-32 | unit | `startup-config.test.ts`, `users.bootstrap.test.ts` | no variables, "admin@shop", "ab", a password of 7 characters |
| AC-32a | unit | `set-password.test.ts` | no such login, a short password, `--owner`, login normalization, deleting sessions |
| AC-33 | unit | `crm-api.test.ts`, `auth.guard.test.ts` | the header `X-Api-Token`; MCP sees the cost (redaction does not apply) |
| AC-34 | unit | `roles.guard.test.ts` | MCP POST, `/api/users`, `/api/auth/me` → 403 |
| AC-35 | unit | `auth.guard.test.ts`, `crm-api.test.ts` | a wrong token next to a valid cookie → 401; the token is not set in the API → 401 |
| AC-36 | unit | `startup-config.test.ts` | 31 characters → an exception; empty — off |

Non-functional:
- The hash and the password do not get into responses and logs — `users.int.test.ts` (no `passwordHash`), `password.test.ts`.
- One DB call per request — `sessions.service.test.ts` (`resolve` makes exactly one `$queryRaw`).
- CSRF — `csrf.guard.test.ts` (POST without the header → 403, also on `/auth/login`).

## Handoff
Covered: 42 of 42 AC. Next: /implement owner-seller-auth T-01.
