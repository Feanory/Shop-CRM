# Architecture map

> Written against commit **`4ecfb0d`**. If `git log 4ecfb0d..HEAD -- apps/` shows changes to
> controllers, folders or layers, this map may be stale: check and update it.

Where things live and how they talk to each other. Conventions and rules (file naming, tests,
money, stock) are in [CLAUDE.md](../CLAUDE.md); the reasons behind the stack are in
[ADR 0001](adr/0001-stack.md). UI building blocks are in [design-system.md](design-system.md).

## Runtime topology

```mermaid
flowchart LR
  browser[Browser<br/>React SPA] -->|HTTPS, basic auth + session cookie| nginx
  subgraph prod[docker-compose.prod.yml]
    nginx[web: nginx<br/>static Vite build] -->|/api/* proxy| api[api: NestJS<br/>:3000, prefix /api]
    api -->|Prisma + pg adapter| db[(db: PostgreSQL 16)]
  end
  mcp[apps/mcp<br/>MCP server, stdio] -->|HTTP GET, CRM_API_URL, X-Api-Token| api
  claude[Claude / MCP client] --> mcp
  api -.->|after commit| prro[Checkbox PRRO<br/>FiscalService, stub]
```

- In dev, Vite proxies `/api` to `localhost:3000` instead of nginx; Postgres runs from
  `docker-compose.yml` on host port 5433.
- The MCP server only reads, and only through the REST API (never the DB). It authenticates with
  `MCP_API_TOKEN` sent as `X-Api-Token`.
- Auth: nginx basic auth is an extra layer; the app's own login uses session cookies
  ([ADR 0003](adr/0003-auth.md)).

## Packages

| Path | Role |
|---|---|
| `apps/api` | REST API, all business rules and DB access |
| `apps/web` | POS and back-office UI |
| `apps/mcp` | Read-only MCP tools over the REST API (`server.ts` tools, `crm-api.ts` HTTP client) |
| `packages/shared` | Types shared by `api` and `web` (`@crm/shared`) |

## API feature folders (`apps/api/src/`)

All routes are under the global prefix `/api`.

| Folder | Routes | Purpose |
|---|---|---|
| `health.controller.ts` | `GET /health` | Liveness check |
| `auth/` | `POST /auth/login` (`@Public()`), `POST /auth/logout`, `GET /auth/me`, `POST /auth/password`, `GET /users`, `POST /users`, `PATCH /users/:id`, `PUT /users/:id/password`, `DELETE /users/:id` (`/users*` owner-only) | Login and roles: global `AuthGuard`, `CsrfGuard`, `RolesGuard` (`@Public()`, `@Roles('OWNER')`, `@SellerForbids()` in `auth.decorators.ts`), sessions (`sessions.service.ts`), users (`users.service.ts`, `users.bootstrap.ts` creates the first owner from `OWNER_LOGIN`/`OWNER_PASSWORD`), password hashing, MCP token principal, `CostRedactionInterceptor` (keys in `cost-redaction.ts`) |
| `cli/` | — (CLI: `npm run user:set-password -w api`, built as `dist/cli/set-password-main.js`) | Password recovery; logic in `set-password.ts` |
| `prisma/` | — | `PrismaService` / module shared by every feature |
| `products/` | `GET /products`, `GET /products/filter-options`, `GET /products/barcode/:code`, `GET /products/:id`, `GET /products/:id/movements`, `POST /products`, `PATCH /products/:id`, `POST /products/:id/write-off`, `POST /products/:id/inventory`, `POST /products/receipts` | Catalog CRUD and search, per-product stock history, single-product write-off and stock count; `POST /products/receipts` is a quick receive that creates and posts a receipt in one step |
| `receipts/` | `GET /receipts`, `GET /receipts/:id`, `POST /receipts`, `PUT /receipts/:id`, `DELETE /receipts/:id`, `POST /receipts/:id/post` | Goods-in documents: editable drafts, posting updates stock and weighted average cost |
| `suppliers/` | `GET /suppliers`, `GET /suppliers/:id`, `POST /suppliers`, `PATCH /suppliers/:id` | Supplier directory |
| `sales/` | `POST /sales`, `GET /sales`, `GET /sales/:id`, `POST /sales/:id/returns` | POS sale in one transaction (stock check, write-down, movements, discounts), then fiscalization via `FiscalService`; full or partial returns in `sale-returns.service.ts` ([ADR 0002](adr/0002-sale-returns.md)) |
| `stocktakes/` | `GET /stocktakes`, `GET /stocktakes/:id`, `POST /stocktakes`, `POST /stocktakes/:id/scan`, `PUT /stocktakes/:id/items/:productId`, `DELETE /stocktakes/:id/items/:productId`, `DELETE /stocktakes/:id`, `POST /stocktakes/:id/post` | Blind stock counts (ревізія) by scope; posting writes adjustments |
| `reports/` | `GET /reports/summary`, `GET /reports/sales-by-day`, `GET /reports/sales-by-group`, `GET /reports/discounts`, `GET /reports/stock-value`, `GET /reports/movements`, `GET /reports/dead-stock`, `GET /reports/low-stock` | Read-only analytics by period; `low-stock`, `discounts`, `stock-value`, `movements` and `dead-stock` are owner-only |
| `torgsoft-import/` | — (CLI: `npm run import:torgsoft -w api`, `npm run import:torgsoft-sales -w api`) | One-off import of products/stock and sales history from Torgsoft exports |

Inside a folder: controller (HTTP only) → service (DB work, transactions) → plain helper files
for pure logic (`sale-totals.ts`, `allocate-discount.ts`, `receipt-costs.ts`,
`stocktake-math.ts`, `report-period.ts`, `product-search.ts`, `return-amount.ts`, `return-request.ts`, `sale-view.ts`). Put new pure logic in a helper,
not in the service.

## Web layers (`apps/web/src/`)

```mermaid
flowchart TD
  App[App.tsx<br/>AppShell + page switch] --> pages
  pages[pages/<br/>one per screen, owns state] --> components[components/<br/>presentational]
  pages --> hooks[hooks/<br/>useLoad]
  pages --> apiMod[api/<br/>one module per resource]
  apiMod --> request[api/request.ts]
  pages --> utils[utils/<br/>pure functions, notify, confirm]
  components --> utils
```

| Layer | May import | Must not |
|---|---|---|
| `pages/` (+ `pages/reports/` tabs) | `api/`, `components/`, `hooks/`, `utils/`, `types/` | — |
| `components/` | `utils/`, `types/`, other components | call `api/`, own server data |
| `api/` | `request.ts`, `types/`, pure `utils/` (query strings, periods), `@crm/shared` | touch UI or notifications |
| `hooks/` | `utils/` (e.g. `notifyError`) | contain screen-specific logic |
| `utils/` | other utils, Mantine notifications/modals in `notify.ts` / `confirm.tsx` | call `api/` |

Screens today: `LoginPage`, `PosPage` (Каса), `SalesPage` (Продажі), `ProductsPage` (Товари), `ReceiptsPage` (Прихід),
`StocktakesPage` (Ревізія), `SuppliersPage` (Постачальники), `UsersPage` (Користувачі, owner-only), `ReportsPage` (Звіти) with tabs in
`pages/reports/`: `SalesReport`, `DiscountsReport`, `StockReport`, `DeadStockReport`,
`MovementsReport`. API modules match the API folders: `products`, `receipts`, `suppliers`,
`sales`, `stocktakes`, `reports`, plus `auth` and `users`. Nav and screens depend on the role (`AppNav`, `UserMenu`).
