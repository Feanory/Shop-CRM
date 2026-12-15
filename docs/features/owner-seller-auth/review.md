# Review: Owner / seller authorization

<!-- the reviewer appends each new iteration at the bottom; earlier ones do not change -->

## Iteration 1 (2026-12-01, 1c58f94)

The diff base is `origin/main` (51ae586). The local `main` is stale (ddad173): `git diff main...HEAD` also shows the already merged feature sale-returns (#14), so it is not reviewed here.

| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/api/src/auth/auth.service.ts:17, apps/api/src/auth/auth.controller.ts:34, apps/web/src/App.tsx:143 | apps/web/src/App.test.tsx:117, apps/api/src/auth/auth.controller.test.ts:33, e2e/auth.spec.ts:50 | ok |
| AC-2 | apps/api/src/auth/auth.service.ts:24-31 | apps/api/src/auth/auth.service.test.ts:59, :69, :79; apps/web/src/pages/LoginPage.test.tsx:45 | ok |
| AC-3 | apps/api/src/auth/user-input.ts:26, apps/api/src/auth/auth.service.ts:23 | apps/api/src/auth/auth.service.test.ts:52, apps/api/src/auth/user-input.test.ts:31 | ok |
| AC-4 | apps/api/src/auth/sessions.service.ts:28-36, apps/api/src/auth/auth.guard.ts:66-72 | apps/api/src/auth/sessions.int.test.ts:52, :69; apps/api/src/auth/auth.guard.test.ts:107 | ok |
| AC-5 | apps/api/src/auth/auth.controller.ts:43-51, apps/web/src/App.tsx:59 | apps/api/src/auth/auth.controller.test.ts:60, apps/web/src/App.test.tsx:165, :180 | ok |
| AC-6 | apps/web/src/api/request.ts:20-24, apps/web/src/App.tsx:137 | apps/web/src/api/request.test.ts:75, apps/web/src/App.test.tsx:131, e2e/auth.spec.ts:81 | ok |
| AC-7 | apps/api/src/auth/auth.guard.ts:43-81, apps/api/src/auth/auth.module.ts:25, apps/api/src/health.controller.ts:4 | apps/api/src/auth/auth.guard.test.ts:57, e2e/api-guard.spec.ts:4 | ok |
| AC-8 | apps/api/src/auth/roles.guard.ts:42-47, apps/api/src/products/products.controller.ts:39, :67 | apps/api/src/auth/roles.guard.test.ts:106, :112; apps/api/src/auth/access-matrix.test.ts:96 | ok |
| AC-9 | apps/api/src/auth/cost-redaction.ts:19, apps/api/src/auth/cost-redaction.interceptor.ts:13-14 | apps/api/src/auth/cost-redaction.int.test.ts:65, :72; apps/api/src/auth/cost-redaction.interceptor.test.ts:24 | ok |
| AC-9a | apps/api/src/products/products.controller.ts:18, apps/api/src/auth/roles.guard.ts:67-72 | apps/api/src/auth/roles.guard.test.ts:143, apps/api/src/auth/access-matrix.test.ts:96 | ok |
| AC-10 | apps/web/src/App.tsx:37-46, :80 | apps/web/src/App.test.tsx:263, :284; e2e/auth.spec.ts:53 | ok |
| AC-11 | apps/web/src/pages/ProductsPage.tsx:51, apps/web/src/components/ProductsTable.tsx:109, apps/web/src/components/ProductCard.tsx:112 | apps/web/src/pages/ProductsPage.test.tsx:158, apps/api/src/auth/cost-redaction.int.test.ts:72, e2e/auth.spec.ts:59 | ok |
| AC-12 | apps/web/src/utils/productForm.ts:51-65, apps/web/src/components/ProductForm.tsx:70; DB default apps/api/prisma/schema.prisma:23 | apps/web/src/utils/productForm.test.ts:46, :56; apps/web/src/pages/ProductsPage.test.tsx:187 | ok |
| AC-13 | apps/api/src/products/products.controller.ts:55, :61; apps/api/src/auth/roles.guard.ts:58-66 | apps/api/src/auth/roles.guard.test.ts:139, apps/api/src/auth/access-matrix.test.ts:96 | ok |
| AC-14 | apps/web/src/components/ProductCard.tsx:121-160 (only "Write off" without showCost), apps/api/src/auth/cost-redaction.interceptor.ts:14 | apps/web/src/pages/ProductsPage.test.tsx:172, apps/api/src/auth/cost-redaction.int.test.ts:78 | ok |
| AC-15 | apps/web/src/pages/ReportsPage.tsx:12, apps/web/src/pages/reports/SalesReport.tsx:120-161, apps/web/src/components/SalesSummary.tsx:44 | apps/web/src/pages/ReportsPage.test.tsx:54, apps/web/src/pages/reports/SalesReport.test.tsx:100, :115 | ok (the API part — see 2) |
| AC-16 | apps/api/src/auth/cost-redaction.interceptor.ts:14 | apps/api/src/auth/cost-redaction.int.test.ts:88 | ok (the sale card and the return — see 2) |
| AC-17 | apps/api/src/sales/sales.service.ts:89, apps/api/src/sales/sale-view.ts:44, :101; apps/web/src/components/SaleCard.tsx:36, apps/web/src/components/SalesTable.tsx:48 | apps/api/src/sales/sales.int.test.ts:151, apps/web/src/components/SaleCard.test.tsx:128, e2e/auth.spec.ts:72 | ok |
| AC-18 | apps/api/src/sales/sale-returns.service.ts:99, apps/api/src/sales/sale-view.ts:122, apps/web/src/components/SaleCard.tsx:85 | apps/api/src/sales/sales.int.test.ts:168, apps/web/src/components/SaleCard.test.tsx:140 | ok |
| AC-19 | apps/api/src/sales/sale-view.ts:44, :122 | apps/api/src/sales/sales.int.test.ts:190, apps/web/src/components/SaleCard.test.tsx:134, :148 | ok |
| AC-20 | apps/api/src/sales/sales.service.ts (include `user.name` without an isActive filter) | apps/api/src/sales/sales.int.test.ts:219 | ok |
| AC-21 | apps/api/src/auth/users.service.ts:66 | apps/api/src/auth/users.int.test.ts:39, apps/web/src/pages/UsersPage.test.tsx:55 | ok |
| AC-22 | apps/api/src/auth/users.service.ts:70 | apps/api/src/auth/users.int.test.ts:51, apps/web/src/pages/UsersPage.test.tsx:63 | ok |
| AC-23 | apps/api/src/auth/users.service.ts:167-176 | apps/api/src/auth/users.int.test.ts:61, :87 | ok |
| AC-23a | apps/api/src/auth/users.service.ts:177-178, apps/api/src/auth/user-input.ts:28 | apps/api/src/auth/users.int.test.ts:70, :79 | ok |
| AC-24 | apps/api/src/auth/user-input.ts:39-79, apps/web/src/utils/userForm.ts | apps/api/src/auth/user-input.test.ts:52-112, apps/api/src/auth/users.int.test.ts:98 | ok |
| AC-24a | apps/api/src/auth/users.service.ts:89-115 | apps/api/src/auth/users.int.test.ts:108, apps/web/src/pages/UsersPage.test.tsx:81 | ok |
| AC-24b | apps/api/src/auth/sessions.service.ts:30-34 | apps/api/src/auth/sessions.int.test.ts:87, apps/api/src/auth/users.int.test.ts:121 | ok |
| AC-25 | apps/api/src/auth/users.service.ts:111-113 | apps/api/src/auth/users.int.test.ts:130, e2e/auth.spec.ts:76 | ok |
| AC-26 | apps/api/src/auth/users.service.ts:117-131 | apps/api/src/auth/users.int.test.ts:146, :163 | ok |
| AC-27 | apps/api/src/auth/users.service.ts:133-151 | apps/api/src/auth/users.int.test.ts:176, :186, :196; apps/api/src/auth/auth-schema.int.test.ts:99 | ok |
| AC-28 | apps/api/src/auth/users.service.ts:91, :134 | apps/api/src/auth/users.int.test.ts:211, :224 | ok |
| AC-29 | apps/api/src/auth/users.service.ts:153-165, apps/web/src/App.tsx:68 | apps/api/src/auth/users.int.test.ts:238, :253, :267; apps/web/src/App.test.tsx:207 | ok |
| AC-30 | apps/api/src/auth/users.bootstrap.ts:20-40 | apps/api/src/auth/users.bootstrap.int.test.ts:25 | ok |
| AC-31 | apps/api/src/auth/users.bootstrap.ts:21-24 | apps/api/src/auth/users.bootstrap.int.test.ts:42 | ok |
| AC-32 | apps/api/src/auth/startup-config.ts:44-55, apps/api/src/auth/users.bootstrap.ts:26-29 | apps/api/src/auth/users.bootstrap.int.test.ts:34, apps/api/src/auth/startup-config.test.ts:69-81 | ok |
| AC-32a | apps/api/src/cli/set-password.ts:8-41 | apps/api/src/cli/set-password.test.ts:22, :53, :64 | ok |
| AC-33 | apps/api/src/auth/auth.guard.ts:51-58, apps/mcp/src/crm-api.ts:9 | apps/api/src/auth/auth.guard.test.ts:140, apps/mcp/src/crm-api.test.ts:27 | ok |
| AC-34 | apps/api/src/auth/roles.guard.ts:15-40 | apps/api/src/auth/roles.guard.test.ts:72, :76, :80 | no — a bypass through the path case (see 1) |
| AC-35 | apps/api/src/auth/auth.guard.ts:54-56 | apps/api/src/auth/auth.guard.test.ts:153, :167; apps/mcp/src/crm-api.test.ts:50 | ok |
| AC-36 | apps/api/src/auth/startup-config.ts:23-26 | apps/api/src/auth/startup-config.test.ts:35, :41 | ok |

Tasks: T-01…T-25 are marked `[x]`, each has its own commit (`a7ad3b1`…`1c58f94`).

## Previous findings
—

## New findings
1. [major] apps/api/src/auth/roles.guard.ts:15-17, :35 — the MCP ban on `/api/users*` checks `request.path` as a case-sensitive string, while Express (Nest 12, express 5.3, `case sensitive routing` is off in apps/api/src/main.ts) routes case-insensitively. `GET /api/USERS` (or `/api/Users/`) with the right `X-Api-Token` reaches `UsersController.list`: `@Roles('OWNER')` lets it through, because the MCP principal has the role `OWNER`, and the user list is returned. Checked on express 5.3.0 from this repo: `/api/USERS` → 200 with the same handler. It breaks AC-34 and contracts.md item 3. Fix: decide by the controller, not by the path (for example, `@NoMcp()` metadata on `UsersController`/`AuthController` that `Reflector` reads), or at least compare `request.path.toLowerCase()`, and add a test for `/api/USERS`.
2. [minor] apps/api/src/auth/cost-redaction.int.test.ts:58-96 — integration tests check only products, movements and `POST /sales`. The responses allowed for a seller that are built from `$queryRaw` (`GET /reports/sales-by-day`, `/reports/sales-by-group` with `cost`/`profit`, apps/api/src/reports/reports.service.ts:105-184) and `GET /sales/:id` with returns (`unitCost` in the sale and return lines) are not checked. `redactCost` walks only objects with the prototype `Object.prototype`/`null` (apps/api/src/auth/cost-redaction.ts:11-17), so this assumption about raw query rows must be fixed with a test. Fix: add int cases that run `ReportsService.salesByDay/salesByGroup` and `SalesService.get` (with a return) through `redactCost` and check that `COST_KEYS` are absent.

## Checks
npm run typecheck: ok · npm test: 1123 passed (api 615, mcp 13, web 495) · npm run test:int -w api: 104 passed (9 files)
The reviewer did not run `npm run test:e2e`; e2e/auth.spec.ts and e2e/api-guard.spec.ts were read.

## Verdict: changes requested

## Iteration 2 (2026-12-01, 82068ab)

The diff base is `origin/main` (as in iteration 1). New since iteration 1: `1f2e279` (T-26), `82068ab` (T-27); `git diff 4404ef3 HEAD` touches only `apps/api/src/auth/*` and `tasks.md`. The line numbers in `roles.guard.ts`/`roles.guard.test.ts` for AC-8, AC-9a, AC-13 are updated after T-26.

| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/api/src/auth/auth.service.ts:17, apps/api/src/auth/auth.controller.ts:34, apps/web/src/App.tsx:143 | apps/web/src/App.test.tsx:117, apps/api/src/auth/auth.controller.test.ts:33, e2e/auth.spec.ts:50 | ok |
| AC-2 | apps/api/src/auth/auth.service.ts:24-31 | apps/api/src/auth/auth.service.test.ts:59, :69, :79; apps/web/src/pages/LoginPage.test.tsx:45 | ok |
| AC-3 | apps/api/src/auth/user-input.ts:26, apps/api/src/auth/auth.service.ts:23 | apps/api/src/auth/auth.service.test.ts:52, apps/api/src/auth/user-input.test.ts:31 | ok |
| AC-4 | apps/api/src/auth/sessions.service.ts:28-36, apps/api/src/auth/auth.guard.ts:66-72 | apps/api/src/auth/sessions.int.test.ts:52, :69; apps/api/src/auth/auth.guard.test.ts:107 | ok |
| AC-5 | apps/api/src/auth/auth.controller.ts:43-51, apps/web/src/App.tsx:59 | apps/api/src/auth/auth.controller.test.ts:60, apps/web/src/App.test.tsx:165, :180 | ok |
| AC-6 | apps/web/src/api/request.ts:20-24, apps/web/src/App.tsx:137 | apps/web/src/api/request.test.ts:75, apps/web/src/App.test.tsx:131, e2e/auth.spec.ts:81 | ok |
| AC-7 | apps/api/src/auth/auth.guard.ts:43-81, apps/api/src/auth/auth.module.ts:25, apps/api/src/health.controller.ts:4 | apps/api/src/auth/auth.guard.test.ts:57, e2e/api-guard.spec.ts:4 | ok |
| AC-8 | apps/api/src/auth/roles.guard.ts:41-44, apps/api/src/products/products.controller.ts:39, :67 | apps/api/src/auth/roles.guard.test.ts:147, :153; apps/api/src/auth/access-matrix.test.ts:96 | ok |
| AC-9 | apps/api/src/auth/cost-redaction.ts:19, apps/api/src/auth/cost-redaction.interceptor.ts:13-14 | apps/api/src/auth/cost-redaction.int.test.ts:65, :72; apps/api/src/auth/cost-redaction.interceptor.test.ts:24 | ok |
| AC-9a | apps/api/src/products/products.controller.ts:18, apps/api/src/auth/roles.guard.ts:64-69 | apps/api/src/auth/roles.guard.test.ts:184, apps/api/src/auth/access-matrix.test.ts:96 | ok |
| AC-10 | apps/web/src/App.tsx:37-46, :80 | apps/web/src/App.test.tsx:263, :284; e2e/auth.spec.ts:53 | ok |
| AC-11 | apps/web/src/pages/ProductsPage.tsx:51, apps/web/src/components/ProductsTable.tsx:109, apps/web/src/components/ProductCard.tsx:112 | apps/web/src/pages/ProductsPage.test.tsx:158, apps/api/src/auth/cost-redaction.int.test.ts:72, e2e/auth.spec.ts:59 | ok |
| AC-12 | apps/web/src/utils/productForm.ts:51-65, apps/web/src/components/ProductForm.tsx:70; DB default apps/api/prisma/schema.prisma:23 | apps/web/src/utils/productForm.test.ts:46, :56; apps/web/src/pages/ProductsPage.test.tsx:187 | ok |
| AC-13 | apps/api/src/products/products.controller.ts:55, :61; apps/api/src/auth/roles.guard.ts:56-62 | apps/api/src/auth/roles.guard.test.ts:174, apps/api/src/auth/access-matrix.test.ts:96 | ok |
| AC-14 | apps/web/src/components/ProductCard.tsx:121-160 (only "Write off" without showCost), apps/api/src/auth/cost-redaction.interceptor.ts:14 | apps/web/src/pages/ProductsPage.test.tsx:172, apps/api/src/auth/cost-redaction.int.test.ts:78 | ok |
| AC-15 | apps/web/src/pages/ReportsPage.tsx:12, apps/web/src/pages/reports/SalesReport.tsx:120-161, apps/web/src/components/SalesSummary.tsx:44, apps/api/src/auth/cost-redaction.interceptor.ts:14 | apps/web/src/pages/ReportsPage.test.tsx:54, apps/web/src/pages/reports/SalesReport.test.tsx:100, :115; apps/api/src/auth/cost-redaction.int.test.ts:111, :123, :148 | ok |
| AC-16 | apps/api/src/auth/cost-redaction.interceptor.ts:14 | apps/api/src/auth/cost-redaction.int.test.ts:88, :137, :148 | ok |
| AC-17 | apps/api/src/sales/sales.service.ts:89, apps/api/src/sales/sale-view.ts:44, :101; apps/web/src/components/SaleCard.tsx:36, apps/web/src/components/SalesTable.tsx:48 | apps/api/src/sales/sales.int.test.ts:151, apps/web/src/components/SaleCard.test.tsx:128, e2e/auth.spec.ts:72 | ok |
| AC-18 | apps/api/src/sales/sale-returns.service.ts:99, apps/api/src/sales/sale-view.ts:122, apps/web/src/components/SaleCard.tsx:85 | apps/api/src/sales/sales.int.test.ts:168, apps/web/src/components/SaleCard.test.tsx:140 | ok |
| AC-19 | apps/api/src/sales/sale-view.ts:44, :122 | apps/api/src/sales/sales.int.test.ts:190, apps/web/src/components/SaleCard.test.tsx:134, :148 | ok |
| AC-20 | apps/api/src/sales/sales.service.ts (include `user.name` without an isActive filter) | apps/api/src/sales/sales.int.test.ts:219 | ok |
| AC-21 | apps/api/src/auth/users.service.ts:66 | apps/api/src/auth/users.int.test.ts:39, apps/web/src/pages/UsersPage.test.tsx:55 | ok |
| AC-22 | apps/api/src/auth/users.service.ts:70 | apps/api/src/auth/users.int.test.ts:51, apps/web/src/pages/UsersPage.test.tsx:63 | ok |
| AC-23 | apps/api/src/auth/users.service.ts:167-176 | apps/api/src/auth/users.int.test.ts:61, :87 | ok |
| AC-23a | apps/api/src/auth/users.service.ts:177-178, apps/api/src/auth/user-input.ts:28 | apps/api/src/auth/users.int.test.ts:70, :79 | ok |
| AC-24 | apps/api/src/auth/user-input.ts:39-79, apps/web/src/utils/userForm.ts | apps/api/src/auth/user-input.test.ts:52-112, apps/api/src/auth/users.int.test.ts:98 | ok |
| AC-24a | apps/api/src/auth/users.service.ts:89-115 | apps/api/src/auth/users.int.test.ts:108, apps/web/src/pages/UsersPage.test.tsx:81 | ok |
| AC-24b | apps/api/src/auth/sessions.service.ts:30-34 | apps/api/src/auth/sessions.int.test.ts:87, apps/api/src/auth/users.int.test.ts:121 | ok |
| AC-25 | apps/api/src/auth/users.service.ts:111-113 | apps/api/src/auth/users.int.test.ts:130, e2e/auth.spec.ts:76 | ok |
| AC-26 | apps/api/src/auth/users.service.ts:117-131 | apps/api/src/auth/users.int.test.ts:146, :163 | ok |
| AC-27 | apps/api/src/auth/users.service.ts:133-151 | apps/api/src/auth/users.int.test.ts:176, :186, :196; apps/api/src/auth/auth-schema.int.test.ts:99 | ok |
| AC-28 | apps/api/src/auth/users.service.ts:91, :134 | apps/api/src/auth/users.int.test.ts:211, :224 | ok |
| AC-29 | apps/api/src/auth/users.service.ts:153-165, apps/web/src/App.tsx:68 | apps/api/src/auth/users.int.test.ts:238, :253, :267; apps/web/src/App.test.tsx:207 | ok |
| AC-30 | apps/api/src/auth/users.bootstrap.ts:20-40 | apps/api/src/auth/users.bootstrap.int.test.ts:25 | ok |
| AC-31 | apps/api/src/auth/users.bootstrap.ts:21-24 | apps/api/src/auth/users.bootstrap.int.test.ts:42 | ok |
| AC-32 | apps/api/src/auth/startup-config.ts:44-55, apps/api/src/auth/users.bootstrap.ts:26-29 | apps/api/src/auth/users.bootstrap.int.test.ts:34, apps/api/src/auth/startup-config.test.ts:69-81 | ok |
| AC-32a | apps/api/src/cli/set-password.ts:8-41 | apps/api/src/cli/set-password.test.ts:22, :53, :64 | ok |
| AC-33 | apps/api/src/auth/auth.guard.ts:51-58, apps/mcp/src/crm-api.ts:9 | apps/api/src/auth/auth.guard.test.ts:140, apps/mcp/src/crm-api.test.ts:27 | ok |
| AC-34 | apps/api/src/auth/roles.guard.ts:25-36, apps/api/src/auth/auth.decorators.ts:22, apps/api/src/auth/users.controller.ts:6, apps/api/src/auth/auth.controller.ts:25 | apps/api/src/auth/roles.guard.test.ts:84, :95, :103; apps/api/src/auth/access-matrix.test.ts:119 | ok |
| AC-35 | apps/api/src/auth/auth.guard.ts:54-56 | apps/api/src/auth/auth.guard.test.ts:153, :167; apps/mcp/src/crm-api.test.ts:50 | ok |
| AC-36 | apps/api/src/auth/startup-config.ts:23-26 | apps/api/src/auth/startup-config.test.ts:35, :41 | ok |

Tasks: T-01…T-27 are marked `[x]`, each has its own commit (`a7ad3b1`…`82068ab`; T-26 — `1f2e279`, T-27 — `82068ab`).

## Previous findings
- [1.1] fixed: the path check is removed and replaced by the decorator `@NoMcp()` (apps/api/src/auth/auth.decorators.ts:22), which `RolesGuard` reads through `Reflector.getAllAndOverride` for the handler and the class (apps/api/src/auth/roles.guard.ts:29-35). The field `path` is removed from `RolesRequest`, so the case and a slash at the end no longer affect anything. The decorator is on `UsersController` (apps/api/src/auth/users.controller.ts:6) and `AuthController` (apps/api/src/auth/auth.controller.ts:25); there are no other controllers under `/users` or `/auth` (`grep @Controller(`). Tests: `/api/USERS`, `/api/Users/`, `/api/AUTH/me` → 403 (apps/api/src/auth/roles.guard.test.ts:84); apps/api/src/auth/access-matrix.test.ts:119 checks the metadata on the real controller classes, and :127 — that products/sales/reports have no `@NoMcp()`.
- [1.2] fixed: apps/api/src/auth/cost-redaction.int.test.ts:111, :123 run `ReportsService.salesByDay` and `salesByGroup` (brand and category) on Postgres through `redactCost` after a sale with a return; :137 — `SalesService.get` with a return. The conclusion "the keys are absent" is not trivial here: `collectKeys` walks only plain objects, but the owner case (:148) shows that `cost`/`profit` are found in the raw `$queryRaw` rows, so the rows have a plain prototype and `redactCost` really walks them.

## New findings
—

## Checks
npm run typecheck: ok · npm test: 1136 passed (api 628, mcp 13, web 495) · npm run test:int -w api: 108 passed (9 files)
The reviewer did not run `npm run test:e2e`: the e2e files have not changed since iteration 1.

## Verdict: approve
