# Рев'ю: Авторизація «власник / продавець»

<!-- reviewer дописує нову ітерацію знизу; попередні не змінюються -->

## Ітерація 1 (2026-12-01, 1c58f94)

База диффу — `origin/main` (51ae586). Локальний `main` застарів (ddad173): `git diff main...HEAD` показує ще й уже змерджену фічу sale-returns (#14), тож вона тут не рев'юїться.

| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | apps/api/src/auth/auth.service.ts:17, apps/api/src/auth/auth.controller.ts:34, apps/web/src/App.tsx:143 | apps/web/src/App.test.tsx:117, apps/api/src/auth/auth.controller.test.ts:33, e2e/auth.spec.ts:50 | ок |
| AC-2 | apps/api/src/auth/auth.service.ts:24-31 | apps/api/src/auth/auth.service.test.ts:59, :69, :79; apps/web/src/pages/LoginPage.test.tsx:45 | ок |
| AC-3 | apps/api/src/auth/user-input.ts:26, apps/api/src/auth/auth.service.ts:23 | apps/api/src/auth/auth.service.test.ts:52, apps/api/src/auth/user-input.test.ts:31 | ок |
| AC-4 | apps/api/src/auth/sessions.service.ts:28-36, apps/api/src/auth/auth.guard.ts:66-72 | apps/api/src/auth/sessions.int.test.ts:52, :69; apps/api/src/auth/auth.guard.test.ts:107 | ок |
| AC-5 | apps/api/src/auth/auth.controller.ts:43-51, apps/web/src/App.tsx:59 | apps/api/src/auth/auth.controller.test.ts:60, apps/web/src/App.test.tsx:165, :180 | ок |
| AC-6 | apps/web/src/api/request.ts:20-24, apps/web/src/App.tsx:137 | apps/web/src/api/request.test.ts:75, apps/web/src/App.test.tsx:131, e2e/auth.spec.ts:81 | ок |
| AC-7 | apps/api/src/auth/auth.guard.ts:43-81, apps/api/src/auth/auth.module.ts:25, apps/api/src/health.controller.ts:4 | apps/api/src/auth/auth.guard.test.ts:57, e2e/api-guard.spec.ts:4 | ок |
| AC-8 | apps/api/src/auth/roles.guard.ts:42-47, apps/api/src/products/products.controller.ts:39, :67 | apps/api/src/auth/roles.guard.test.ts:106, :112; apps/api/src/auth/access-matrix.test.ts:96 | ок |
| AC-9 | apps/api/src/auth/cost-redaction.ts:19, apps/api/src/auth/cost-redaction.interceptor.ts:13-14 | apps/api/src/auth/cost-redaction.int.test.ts:65, :72; apps/api/src/auth/cost-redaction.interceptor.test.ts:24 | ок |
| AC-9a | apps/api/src/products/products.controller.ts:18, apps/api/src/auth/roles.guard.ts:67-72 | apps/api/src/auth/roles.guard.test.ts:143, apps/api/src/auth/access-matrix.test.ts:96 | ок |
| AC-10 | apps/web/src/App.tsx:37-46, :80 | apps/web/src/App.test.tsx:263, :284; e2e/auth.spec.ts:53 | ок |
| AC-11 | apps/web/src/pages/ProductsPage.tsx:51, apps/web/src/components/ProductsTable.tsx:109, apps/web/src/components/ProductCard.tsx:112 | apps/web/src/pages/ProductsPage.test.tsx:158, apps/api/src/auth/cost-redaction.int.test.ts:72, e2e/auth.spec.ts:59 | ок |
| AC-12 | apps/web/src/utils/productForm.ts:51-65, apps/web/src/components/ProductForm.tsx:70; DB default apps/api/prisma/schema.prisma:23 | apps/web/src/utils/productForm.test.ts:46, :56; apps/web/src/pages/ProductsPage.test.tsx:187 | ок |
| AC-13 | apps/api/src/products/products.controller.ts:55, :61; apps/api/src/auth/roles.guard.ts:58-66 | apps/api/src/auth/roles.guard.test.ts:139, apps/api/src/auth/access-matrix.test.ts:96 | ок |
| AC-14 | apps/web/src/components/ProductCard.tsx:121-160 (лише «Списати» без showCost), apps/api/src/auth/cost-redaction.interceptor.ts:14 | apps/web/src/pages/ProductsPage.test.tsx:172, apps/api/src/auth/cost-redaction.int.test.ts:78 | ок |
| AC-15 | apps/web/src/pages/ReportsPage.tsx:12, apps/web/src/pages/reports/SalesReport.tsx:120-161, apps/web/src/components/SalesSummary.tsx:44 | apps/web/src/pages/ReportsPage.test.tsx:54, apps/web/src/pages/reports/SalesReport.test.tsx:100, :115 | ок (API-частина — див. 2) |
| AC-16 | apps/api/src/auth/cost-redaction.interceptor.ts:14 | apps/api/src/auth/cost-redaction.int.test.ts:88 | ок (картка чека й повернення — див. 2) |
| AC-17 | apps/api/src/sales/sales.service.ts:89, apps/api/src/sales/sale-view.ts:44, :101; apps/web/src/components/SaleCard.tsx:36, apps/web/src/components/SalesTable.tsx:48 | apps/api/src/sales/sales.int.test.ts:151, apps/web/src/components/SaleCard.test.tsx:128, e2e/auth.spec.ts:72 | ок |
| AC-18 | apps/api/src/sales/sale-returns.service.ts:99, apps/api/src/sales/sale-view.ts:122, apps/web/src/components/SaleCard.tsx:85 | apps/api/src/sales/sales.int.test.ts:168, apps/web/src/components/SaleCard.test.tsx:140 | ок |
| AC-19 | apps/api/src/sales/sale-view.ts:44, :122 | apps/api/src/sales/sales.int.test.ts:190, apps/web/src/components/SaleCard.test.tsx:134, :148 | ок |
| AC-20 | apps/api/src/sales/sales.service.ts (include `user.name` без фільтра isActive) | apps/api/src/sales/sales.int.test.ts:219 | ок |
| AC-21 | apps/api/src/auth/users.service.ts:66 | apps/api/src/auth/users.int.test.ts:39, apps/web/src/pages/UsersPage.test.tsx:55 | ок |
| AC-22 | apps/api/src/auth/users.service.ts:70 | apps/api/src/auth/users.int.test.ts:51, apps/web/src/pages/UsersPage.test.tsx:63 | ок |
| AC-23 | apps/api/src/auth/users.service.ts:167-176 | apps/api/src/auth/users.int.test.ts:61, :87 | ок |
| AC-23a | apps/api/src/auth/users.service.ts:177-178, apps/api/src/auth/user-input.ts:28 | apps/api/src/auth/users.int.test.ts:70, :79 | ок |
| AC-24 | apps/api/src/auth/user-input.ts:39-79, apps/web/src/utils/userForm.ts | apps/api/src/auth/user-input.test.ts:52-112, apps/api/src/auth/users.int.test.ts:98 | ок |
| AC-24a | apps/api/src/auth/users.service.ts:89-115 | apps/api/src/auth/users.int.test.ts:108, apps/web/src/pages/UsersPage.test.tsx:81 | ок |
| AC-24b | apps/api/src/auth/sessions.service.ts:30-34 | apps/api/src/auth/sessions.int.test.ts:87, apps/api/src/auth/users.int.test.ts:121 | ок |
| AC-25 | apps/api/src/auth/users.service.ts:111-113 | apps/api/src/auth/users.int.test.ts:130, e2e/auth.spec.ts:76 | ок |
| AC-26 | apps/api/src/auth/users.service.ts:117-131 | apps/api/src/auth/users.int.test.ts:146, :163 | ок |
| AC-27 | apps/api/src/auth/users.service.ts:133-151 | apps/api/src/auth/users.int.test.ts:176, :186, :196; apps/api/src/auth/auth-schema.int.test.ts:99 | ок |
| AC-28 | apps/api/src/auth/users.service.ts:91, :134 | apps/api/src/auth/users.int.test.ts:211, :224 | ок |
| AC-29 | apps/api/src/auth/users.service.ts:153-165, apps/web/src/App.tsx:68 | apps/api/src/auth/users.int.test.ts:238, :253, :267; apps/web/src/App.test.tsx:207 | ок |
| AC-30 | apps/api/src/auth/users.bootstrap.ts:20-40 | apps/api/src/auth/users.bootstrap.int.test.ts:25 | ок |
| AC-31 | apps/api/src/auth/users.bootstrap.ts:21-24 | apps/api/src/auth/users.bootstrap.int.test.ts:42 | ок |
| AC-32 | apps/api/src/auth/startup-config.ts:44-55, apps/api/src/auth/users.bootstrap.ts:26-29 | apps/api/src/auth/users.bootstrap.int.test.ts:34, apps/api/src/auth/startup-config.test.ts:69-81 | ок |
| AC-32a | apps/api/src/cli/set-password.ts:8-41 | apps/api/src/cli/set-password.test.ts:22, :53, :64 | ок |
| AC-33 | apps/api/src/auth/auth.guard.ts:51-58, apps/mcp/src/crm-api.ts:9 | apps/api/src/auth/auth.guard.test.ts:140, apps/mcp/src/crm-api.test.ts:27 | ок |
| AC-34 | apps/api/src/auth/roles.guard.ts:15-40 | apps/api/src/auth/roles.guard.test.ts:72, :76, :80 | ні — обхід через регістр шляху (див. 1) |
| AC-35 | apps/api/src/auth/auth.guard.ts:54-56 | apps/api/src/auth/auth.guard.test.ts:153, :167; apps/mcp/src/crm-api.test.ts:50 | ок |
| AC-36 | apps/api/src/auth/startup-config.ts:23-26 | apps/api/src/auth/startup-config.test.ts:35, :41 | ок |

Задачі: T-01…T-25 позначені `[x]`, кожна має окремий коміт (`a7ad3b1`…`1c58f94`).

## Попередні зауваження
—

## Нові зауваження
1. [major] apps/api/src/auth/roles.guard.ts:15-17, :35 — заборона MCP на `/api/users*` перевіряє `request.path` як рядок з урахуванням регістру, а Express (Nest 12, express 5.3, `case sensitive routing` вимкнено в apps/api/src/main.ts) маршрутизує без урахування регістру. `GET /api/USERS` (або `/api/Users/`) з правильним `X-Api-Token` доходить до `UsersController.list`: `@Roles('OWNER')` пропускає, бо принципал MCP має роль `OWNER`, і повертається список користувачів. Перевірено на express 5.3.0 з цього репо: `/api/USERS` → 200 з тим самим хендлером. Порушує AC-34 і contracts.md п. 3. Fix: вирішувати за контролером, а не за шляхом (наприклад, метадані `@NoMcp()` на `UsersController`/`AuthController`, які читає `Reflector`), або хоча б порівнювати `request.path.toLowerCase()`, і додати тест на `/api/USERS`.
2. [minor] apps/api/src/auth/cost-redaction.int.test.ts:58-96 — інтеграційно перевірено лише продукти, рухи і `POST /sales`. Не перевірені відповіді, дозволені продавцю, що будуються з `$queryRaw` (`GET /reports/sales-by-day`, `/reports/sales-by-group` з `cost`/`profit`, apps/api/src/reports/reports.service.ts:105-184), і `GET /sales/:id` з поверненнями (`unitCost` у позиціях чека і повернення). `redactCost` обходить лише об'єкти з прототипом `Object.prototype`/`null` (apps/api/src/auth/cost-redaction.ts:11-17), тож це припущення про рядки raw-запитів має бути зафіксоване тестом. Fix: додати int-кейси, що проганяють `ReportsService.salesByDay/salesByGroup` і `SalesService.get` (з поверненням) через `redactCost` і перевіряють відсутність `COST_KEYS`.

## Перевірки
npm run typecheck: ok · npm test: 1123 passed (api 615, mcp 13, web 495) · npm run test:int -w api: 104 passed (9 файлів)
`npm run test:e2e` рев'юером не запускався; e2e/auth.spec.ts і e2e/api-guard.spec.ts прочитані.

## Вердикт: changes requested

## Ітерація 2 (2026-12-01, 82068ab)

База диффу — `origin/main` (як і в ітерації 1). Нове з ітерації 1: `1f2e279` (T-26), `82068ab` (T-27); `git diff 4404ef3 HEAD` зачіпає лише `apps/api/src/auth/*` і `tasks.md`. Номери рядків у `roles.guard.ts`/`roles.guard.test.ts` для AC-8, AC-9a, AC-13 оновлені після T-26.

| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | apps/api/src/auth/auth.service.ts:17, apps/api/src/auth/auth.controller.ts:34, apps/web/src/App.tsx:143 | apps/web/src/App.test.tsx:117, apps/api/src/auth/auth.controller.test.ts:33, e2e/auth.spec.ts:50 | ок |
| AC-2 | apps/api/src/auth/auth.service.ts:24-31 | apps/api/src/auth/auth.service.test.ts:59, :69, :79; apps/web/src/pages/LoginPage.test.tsx:45 | ок |
| AC-3 | apps/api/src/auth/user-input.ts:26, apps/api/src/auth/auth.service.ts:23 | apps/api/src/auth/auth.service.test.ts:52, apps/api/src/auth/user-input.test.ts:31 | ок |
| AC-4 | apps/api/src/auth/sessions.service.ts:28-36, apps/api/src/auth/auth.guard.ts:66-72 | apps/api/src/auth/sessions.int.test.ts:52, :69; apps/api/src/auth/auth.guard.test.ts:107 | ок |
| AC-5 | apps/api/src/auth/auth.controller.ts:43-51, apps/web/src/App.tsx:59 | apps/api/src/auth/auth.controller.test.ts:60, apps/web/src/App.test.tsx:165, :180 | ок |
| AC-6 | apps/web/src/api/request.ts:20-24, apps/web/src/App.tsx:137 | apps/web/src/api/request.test.ts:75, apps/web/src/App.test.tsx:131, e2e/auth.spec.ts:81 | ок |
| AC-7 | apps/api/src/auth/auth.guard.ts:43-81, apps/api/src/auth/auth.module.ts:25, apps/api/src/health.controller.ts:4 | apps/api/src/auth/auth.guard.test.ts:57, e2e/api-guard.spec.ts:4 | ок |
| AC-8 | apps/api/src/auth/roles.guard.ts:41-44, apps/api/src/products/products.controller.ts:39, :67 | apps/api/src/auth/roles.guard.test.ts:147, :153; apps/api/src/auth/access-matrix.test.ts:96 | ок |
| AC-9 | apps/api/src/auth/cost-redaction.ts:19, apps/api/src/auth/cost-redaction.interceptor.ts:13-14 | apps/api/src/auth/cost-redaction.int.test.ts:65, :72; apps/api/src/auth/cost-redaction.interceptor.test.ts:24 | ок |
| AC-9a | apps/api/src/products/products.controller.ts:18, apps/api/src/auth/roles.guard.ts:64-69 | apps/api/src/auth/roles.guard.test.ts:184, apps/api/src/auth/access-matrix.test.ts:96 | ок |
| AC-10 | apps/web/src/App.tsx:37-46, :80 | apps/web/src/App.test.tsx:263, :284; e2e/auth.spec.ts:53 | ок |
| AC-11 | apps/web/src/pages/ProductsPage.tsx:51, apps/web/src/components/ProductsTable.tsx:109, apps/web/src/components/ProductCard.tsx:112 | apps/web/src/pages/ProductsPage.test.tsx:158, apps/api/src/auth/cost-redaction.int.test.ts:72, e2e/auth.spec.ts:59 | ок |
| AC-12 | apps/web/src/utils/productForm.ts:51-65, apps/web/src/components/ProductForm.tsx:70; DB default apps/api/prisma/schema.prisma:23 | apps/web/src/utils/productForm.test.ts:46, :56; apps/web/src/pages/ProductsPage.test.tsx:187 | ок |
| AC-13 | apps/api/src/products/products.controller.ts:55, :61; apps/api/src/auth/roles.guard.ts:56-62 | apps/api/src/auth/roles.guard.test.ts:174, apps/api/src/auth/access-matrix.test.ts:96 | ок |
| AC-14 | apps/web/src/components/ProductCard.tsx:121-160 (лише «Списати» без showCost), apps/api/src/auth/cost-redaction.interceptor.ts:14 | apps/web/src/pages/ProductsPage.test.tsx:172, apps/api/src/auth/cost-redaction.int.test.ts:78 | ок |
| AC-15 | apps/web/src/pages/ReportsPage.tsx:12, apps/web/src/pages/reports/SalesReport.tsx:120-161, apps/web/src/components/SalesSummary.tsx:44, apps/api/src/auth/cost-redaction.interceptor.ts:14 | apps/web/src/pages/ReportsPage.test.tsx:54, apps/web/src/pages/reports/SalesReport.test.tsx:100, :115; apps/api/src/auth/cost-redaction.int.test.ts:111, :123, :148 | ок |
| AC-16 | apps/api/src/auth/cost-redaction.interceptor.ts:14 | apps/api/src/auth/cost-redaction.int.test.ts:88, :137, :148 | ок |
| AC-17 | apps/api/src/sales/sales.service.ts:89, apps/api/src/sales/sale-view.ts:44, :101; apps/web/src/components/SaleCard.tsx:36, apps/web/src/components/SalesTable.tsx:48 | apps/api/src/sales/sales.int.test.ts:151, apps/web/src/components/SaleCard.test.tsx:128, e2e/auth.spec.ts:72 | ок |
| AC-18 | apps/api/src/sales/sale-returns.service.ts:99, apps/api/src/sales/sale-view.ts:122, apps/web/src/components/SaleCard.tsx:85 | apps/api/src/sales/sales.int.test.ts:168, apps/web/src/components/SaleCard.test.tsx:140 | ок |
| AC-19 | apps/api/src/sales/sale-view.ts:44, :122 | apps/api/src/sales/sales.int.test.ts:190, apps/web/src/components/SaleCard.test.tsx:134, :148 | ок |
| AC-20 | apps/api/src/sales/sales.service.ts (include `user.name` без фільтра isActive) | apps/api/src/sales/sales.int.test.ts:219 | ок |
| AC-21 | apps/api/src/auth/users.service.ts:66 | apps/api/src/auth/users.int.test.ts:39, apps/web/src/pages/UsersPage.test.tsx:55 | ок |
| AC-22 | apps/api/src/auth/users.service.ts:70 | apps/api/src/auth/users.int.test.ts:51, apps/web/src/pages/UsersPage.test.tsx:63 | ок |
| AC-23 | apps/api/src/auth/users.service.ts:167-176 | apps/api/src/auth/users.int.test.ts:61, :87 | ок |
| AC-23a | apps/api/src/auth/users.service.ts:177-178, apps/api/src/auth/user-input.ts:28 | apps/api/src/auth/users.int.test.ts:70, :79 | ок |
| AC-24 | apps/api/src/auth/user-input.ts:39-79, apps/web/src/utils/userForm.ts | apps/api/src/auth/user-input.test.ts:52-112, apps/api/src/auth/users.int.test.ts:98 | ок |
| AC-24a | apps/api/src/auth/users.service.ts:89-115 | apps/api/src/auth/users.int.test.ts:108, apps/web/src/pages/UsersPage.test.tsx:81 | ок |
| AC-24b | apps/api/src/auth/sessions.service.ts:30-34 | apps/api/src/auth/sessions.int.test.ts:87, apps/api/src/auth/users.int.test.ts:121 | ок |
| AC-25 | apps/api/src/auth/users.service.ts:111-113 | apps/api/src/auth/users.int.test.ts:130, e2e/auth.spec.ts:76 | ок |
| AC-26 | apps/api/src/auth/users.service.ts:117-131 | apps/api/src/auth/users.int.test.ts:146, :163 | ок |
| AC-27 | apps/api/src/auth/users.service.ts:133-151 | apps/api/src/auth/users.int.test.ts:176, :186, :196; apps/api/src/auth/auth-schema.int.test.ts:99 | ок |
| AC-28 | apps/api/src/auth/users.service.ts:91, :134 | apps/api/src/auth/users.int.test.ts:211, :224 | ок |
| AC-29 | apps/api/src/auth/users.service.ts:153-165, apps/web/src/App.tsx:68 | apps/api/src/auth/users.int.test.ts:238, :253, :267; apps/web/src/App.test.tsx:207 | ок |
| AC-30 | apps/api/src/auth/users.bootstrap.ts:20-40 | apps/api/src/auth/users.bootstrap.int.test.ts:25 | ок |
| AC-31 | apps/api/src/auth/users.bootstrap.ts:21-24 | apps/api/src/auth/users.bootstrap.int.test.ts:42 | ок |
| AC-32 | apps/api/src/auth/startup-config.ts:44-55, apps/api/src/auth/users.bootstrap.ts:26-29 | apps/api/src/auth/users.bootstrap.int.test.ts:34, apps/api/src/auth/startup-config.test.ts:69-81 | ок |
| AC-32a | apps/api/src/cli/set-password.ts:8-41 | apps/api/src/cli/set-password.test.ts:22, :53, :64 | ок |
| AC-33 | apps/api/src/auth/auth.guard.ts:51-58, apps/mcp/src/crm-api.ts:9 | apps/api/src/auth/auth.guard.test.ts:140, apps/mcp/src/crm-api.test.ts:27 | ок |
| AC-34 | apps/api/src/auth/roles.guard.ts:25-36, apps/api/src/auth/auth.decorators.ts:22, apps/api/src/auth/users.controller.ts:6, apps/api/src/auth/auth.controller.ts:25 | apps/api/src/auth/roles.guard.test.ts:84, :95, :103; apps/api/src/auth/access-matrix.test.ts:119 | ок |
| AC-35 | apps/api/src/auth/auth.guard.ts:54-56 | apps/api/src/auth/auth.guard.test.ts:153, :167; apps/mcp/src/crm-api.test.ts:50 | ок |
| AC-36 | apps/api/src/auth/startup-config.ts:23-26 | apps/api/src/auth/startup-config.test.ts:35, :41 | ок |

Задачі: T-01…T-27 позначені `[x]`, кожна має окремий коміт (`a7ad3b1`…`82068ab`; T-26 — `1f2e279`, T-27 — `82068ab`).

## Попередні зауваження
- [1.1] fixed: перевірку за шляхом прибрано, її замінив декоратор `@NoMcp()` (apps/api/src/auth/auth.decorators.ts:22), який `RolesGuard` читає через `Reflector.getAllAndOverride` для хендлера і класу (apps/api/src/auth/roles.guard.ts:29-35). Поле `path` з `RolesRequest` видалене, тож регістр і слеш у кінці вже ні на що не впливають. Декоратор стоїть на `UsersController` (apps/api/src/auth/users.controller.ts:6) і `AuthController` (apps/api/src/auth/auth.controller.ts:25); інших контролерів під `/users` чи `/auth` немає (`grep @Controller(`). Тести: `/api/USERS`, `/api/Users/`, `/api/AUTH/me` → 403 (apps/api/src/auth/roles.guard.test.ts:84); на реальних класах контролерів метадані перевіряє apps/api/src/auth/access-matrix.test.ts:119, а відсутність `@NoMcp()` на products/sales/reports — :127.
- [1.2] fixed: apps/api/src/auth/cost-redaction.int.test.ts:111, :123 проганяють `ReportsService.salesByDay` і `salesByGroup` (brand і category) на Postgres через `redactCost` після продажу з поверненням; :137 — `SalesService.get` із поверненням. Висновок «ключів немає» тут не тривіальний: `collectKeys` обходить лише plain-об'єкти, але кейс власника (:148) показує, що в сирих рядках `$queryRaw` знаходяться `cost`/`profit`, тобто прототип у рядків простий і `redactCost` їх справді обходить.

## Нові зауваження
—

## Перевірки
npm run typecheck: ok · npm test: 1136 passed (api 628, mcp 13, web 495) · npm run test:int -w api: 108 passed (9 файлів)
`npm run test:e2e` рев'юер не запускав: e2e-файли з ітерації 1 не змінювалися.

## Вердикт: approve
