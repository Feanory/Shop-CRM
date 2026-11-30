# Triage: Авторизація «власник / продавець»

Дата: 2026-11-30 · Гілка: `feature/owner-seller-auth`

## Задача
Зараз CRM публічна через Tailscale Funnel, і від чужих її захищає лише basic auth у nginx; сам API не перевіряє нічого. Потрібен вхід за паролем для власника і продавців, guard на всіх `/api/*`, крім `/api/health`, і дві ролі. Продавець не бачить собівартість, прибуток і звіти прибутку, не проводить приходи й ревізії і не змінює ціни. Власник бачить усе й керує користувачами. Продаж і повернення запам'ятовують, хто їх провів. Basic auth лишається другим шаром, а MCP-сервер має й далі читати дані, тож йому потрібен свій спосіб автентифікації.

## Що зачіпає (від scout)
**API, каркас**
- `apps/api/src/main.ts:8-10`: глобальний префікс, `ValidationPipe`, `enableCors()` без опцій. Немає guard, cookie-parser чи сесій.
- `apps/api/src/app.module.ts:13-27`: немає `APP_GUARD`, `AuthModule`, `UsersModule`. `health.controller.ts:5` — єдиний роут, що має лишитись відкритим.
- `apps/api/package.json`: немає жодної auth-залежності (passport, jwt, bcrypt/argon2, cookie-parser). Вибір схеми — для ADR.

**API, роути, що віддають собівартість** (Prisma повертає весь рядок, тож `purchasePrice` / `unitCost` їдуть у JSON навіть там, де їх не просили)
- `products.controller.ts`: список `:17`, `:id` `:47`, `barcode/:code` `:42`, створення `:52` і зміна `:57` (DTO приймає `purchasePrice`, `products.dto.ts:35`), `write-off` `:32`, `inventory` `:37`, `:id/movements` `:27` (`unitCost`), швидкий прихід `POST /products/receipts` `:62` (`unitCost`, `products.dto.ts:61`).
- `receipts.controller.ts`: усі 6 роутів (`:11`–`:36`) — приходи, лише власник.
- `stocktakes.controller.ts`: усі 8 роутів (`:11`–`:50`), `shortageCost` / `surplusCost` / `unitCost` — ревізії, лише власник.
- `reports.controller.ts`: `sales-by-day` `:28`, `sales-by-group` `:40`, `stock-value` `:46`, `movements` `:52`, `dead-stock` `:58` віддають собівартість або прибуток. Без собівартості: `low-stock` `:17`, `summary` `:23`, `discounts` `:34`.
- `sales.controller.ts`: `POST /sales` `:19` і `GET /sales/:id` `:29` (`SaleItem.unitCost`, `product.purchasePrice`), `POST /sales/:id/returns` `:14` (`SaleReturnItem.unitCost`). `GET /sales` `:24` собівартості не має. Каса і повернення потрібні продавцю, тож тут треба прибирати поля з відповіді, а не закривати роут.
- `suppliers.controller.ts` (`:10`–`:25`): собівартості немає; чи потрібні постачальники продавцю — питання для spec.

**Prisma** (`apps/api/prisma/schema.prisma`)
- Моделі `User` немає. `Sale` `:203` (`customerId` `:207`) і `SaleReturn` `:242` — сюди піде `userId`. Наявні продажі й повернення (зокрема імпорт Torgsoft) лишаться без автора, тож поле nullable або з бекфілом — рішення для contracts.
- Остання міграція `20261201120000_sale_returns`.

**Web** (`apps/web/src`)
- `api/request.ts:6-9`: голий `fetch` без credentials чи заголовка; немає обробки 401. Сторінки входу немає.
- `App.tsx:26-32`: навігація без перевірки ролі (Каса, Продажі, Товари, Прихід, Ревізія, Постачальники, Звіти).
- Собівартість на екранах: `ProductCard.tsx:51-57,109-110`, `ProductsTable.tsx:107,126`, `ProductPicker.tsx:52`, `StockOperationForm.tsx:25,54,85-86,119`, `MovementsTable.tsx:12,82`, `ReportsPage.tsx:15-43` і `pages/reports/*` (`SalesReport`, `StockReport`, `DeadStockReport`, `SalesByDayChart`, `SalesSummary`), `ReceiptsPage` / `ReceiptLinesTable`, `StocktakesPage` / `StocktakesTable` / `StocktakeReviewTable` / `StocktakeSummary`.

**MCP** (`apps/mcp/src`)
- `crm-api.ts:6`: `fetch` без заголовків; `index.ts:13` бере лише `CRM_API_URL`. Потрібен токен з env. `search_products` (`server.ts:12-19`) ходить у `GET /products`, який віддає `purchasePrice`, тож треба вирішити, з якою роллю читає MCP.

**Інфра**
- `apps/web/nginx/default.conf:6-8`: basic auth на весь сайт (коментар «The API has no auth yet» застаріє), `/healthz` відкритий `:11-16`, `/api/` проксі `:21-34`. Лишається як є.
- `docker-compose.prod.yml:24-27`: в `api` немає змінних для секрету сесій / JWT і першого власника. Тут же з'явиться токен MCP.

## Шлях: hard
Причина: перше правило — задача змінює автентифікацію і авторизацію; крім того, потрібна нова міграція (`User`, `userId` у `Sale` і `SaleReturn`).

Обсяг великий: зачіпає всі 7 модулів API, більшість екранів веба, MCP і прод-конфіг. На етапі `/tasks` варто подумати про поділ на дві поставки: (1) вхід, guard, користувачі, автор продажу, MCP-токен; (2) ролі й приховування собівартості.

## Handoff
Далі: /spec owner-seller-auth. Питання для інтерв'ю: як створюється перший власник (env-змінні при старті чи CLI-скрипт); скільки живе сесія і чи виходить продавець сам; чи бачить продавець постачальників, залишки, журнал рухів, звіт продажів без прибутку; чи може продавець списувати товар; з якою роллю читає MCP і чи бачить собівартість; що робити з наявними продажами без автора.

`docs/architecture-map.md` застаріла: її написано проти коміту `64970e0`, відтоді 23 коміти змінили `apps/` (повернення, нові роути). Оновити разом із `/design`.
