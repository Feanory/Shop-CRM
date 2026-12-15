# Triage: Owner / seller authorization

Date: 2026-11-30 · Branch: `feature/owner-seller-auth`

## Task
The CRM is now public through Tailscale Funnel, and only basic auth in nginx protects it from strangers; the API itself checks nothing. We need a password login for the owner and the sellers, a guard on all `/api/*` except `/api/health`, and two roles. A seller does not see cost, profit and profit reports, does not post receipts and stocktakes, and does not change prices. The owner sees everything and manages users. A sale and a return remember who made them. Basic auth stays as a second layer, and the MCP server must still be able to read data, so it needs its own way to authenticate.

## What it touches (from scout)
**API, the frame**
- `apps/api/src/main.ts:8-10`: the global prefix, `ValidationPipe`, `enableCors()` without options. There is no guard, cookie-parser or sessions.
- `apps/api/src/app.module.ts:13-27`: no `APP_GUARD`, `AuthModule`, `UsersModule`. `health.controller.ts:5` is the only route that must stay open.
- `apps/api/package.json`: no auth dependency at all (passport, jwt, bcrypt/argon2, cookie-parser). The choice of scheme is for an ADR.

**API, routes that return the cost** (Prisma returns the whole row, so `purchasePrice` / `unitCost` go into the JSON even where nobody asked for them)
- `products.controller.ts`: the list `:17`, `:id` `:47`, `barcode/:code` `:42`, create `:52` and update `:57` (the DTO accepts `purchasePrice`, `products.dto.ts:35`), `write-off` `:32`, `inventory` `:37`, `:id/movements` `:27` (`unitCost`), the quick receipt `POST /products/receipts` `:62` (`unitCost`, `products.dto.ts:61`).
- `receipts.controller.ts`: all 6 routes (`:11`–`:36`) — receipts, owner only.
- `stocktakes.controller.ts`: all 8 routes (`:11`–`:50`), `shortageCost` / `surplusCost` / `unitCost` — stocktakes, owner only.
- `reports.controller.ts`: `sales-by-day` `:28`, `sales-by-group` `:40`, `stock-value` `:46`, `movements` `:52`, `dead-stock` `:58` return cost or profit. Without cost: `low-stock` `:17`, `summary` `:23`, `discounts` `:34`.
- `sales.controller.ts`: `POST /sales` `:19` and `GET /sales/:id` `:29` (`SaleItem.unitCost`, `product.purchasePrice`), `POST /sales/:id/returns` `:14` (`SaleReturnItem.unitCost`). `GET /sales` `:24` has no cost. A seller needs the till and returns, so here the fields must be removed from the response instead of closing the route.
- `suppliers.controller.ts` (`:10`–`:25`): no cost; whether a seller needs suppliers is a question for the spec.

**Prisma** (`apps/api/prisma/schema.prisma`)
- There is no `User` model. `Sale` `:203` (`customerId` `:207`) and `SaleReturn` `:242` — `userId` goes here. Existing sales and returns (including the Torgsoft import) stay without an author, so the field is nullable or gets a backfill — a decision for contracts.
- The last migration is `20261201120000_sale_returns`.

**Web** (`apps/web/src`)
- `api/request.ts:6-9`: a bare `fetch` without credentials or a header; 401 is not handled. There is no login page.
- `App.tsx:26-32`: navigation without a role check (Till, Sales, Products, Receipts, Stocktakes, Suppliers, Reports).
- Cost on the screens: `ProductCard.tsx:51-57,109-110`, `ProductsTable.tsx:107,126`, `ProductPicker.tsx:52`, `StockOperationForm.tsx:25,54,85-86,119`, `MovementsTable.tsx:12,82`, `ReportsPage.tsx:15-43` and `pages/reports/*` (`SalesReport`, `StockReport`, `DeadStockReport`, `SalesByDayChart`, `SalesSummary`), `ReceiptsPage` / `ReceiptLinesTable`, `StocktakesPage` / `StocktakesTable` / `StocktakeReviewTable` / `StocktakeSummary`.

**MCP** (`apps/mcp/src`)
- `crm-api.ts:6`: `fetch` without headers; `index.ts:13` takes only `CRM_API_URL`. A token from env is needed. `search_products` (`server.ts:12-19`) goes to `GET /products`, which returns `purchasePrice`, so we must decide with which role MCP reads.

**Infrastructure**
- `apps/web/nginx/default.conf:6-8`: basic auth for the whole site (the comment "The API has no auth yet" becomes outdated), `/healthz` is open `:11-16`, the `/api/` proxy `:21-34`. Stays as is.
- `docker-compose.prod.yml:24-27`: `api` has no variables for a session / JWT secret and the first owner. The MCP token will appear here too.

## Path: hard
Reason: the first rule — the task changes authentication and authorization; a new migration is also needed (`User`, `userId` in `Sale` and `SaleReturn`).

The scope is large: it touches all 7 API modules, most web screens, MCP and the production config. At the `/tasks` stage it is worth thinking about two deliveries: (1) login, guard, users, the sale author, the MCP token; (2) roles and hiding the cost.

## Handoff
Next: /spec owner-seller-auth. Questions for the interview: how the first owner is created (env variables at startup or a CLI script); how long a session lives and whether a seller logs out themselves; whether a seller sees suppliers, stock, the movement log, the sales report without profit; whether a seller can write off products; with which role MCP reads and whether it sees the cost; what to do with existing sales without an author.

`docs/architecture-map.md` is stale: it was written against the commit `64970e0`, since then 23 commits changed `apps/` (returns, new routes). Update it together with `/design`.
