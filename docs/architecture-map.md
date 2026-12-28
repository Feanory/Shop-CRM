# Architecture map

> Written against commit **`2940f85`**. If `git log 2940f85..HEAD -- apps/` shows changes to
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
  api -->|HTTPS, GEMINI_API_KEY| gemini[Google Gemini<br/>Interactions API]
  api -->|envelopes, crm-errors network| glitchtip[GlitchTip<br/>separate Coolify service]
  glitchtip -->|alert webhook| api
  api -->|HTTPS, bot token| telegram[Telegram]
```

- In dev, Vite proxies `/api` to `localhost:3000` instead of nginx; Postgres runs from
  `docker-compose.yml` on host port 5433.
- The MCP server only reads, and only through the REST API (never the DB). It authenticates with
  `MCP_API_TOKEN` sent as `X-Api-Token`.
- Gemini answers report questions and reads supplier invoices; the key stays on the server and
  responses are not stored (`store: false`, [ADR 0005](adr/0005-report-questions-ai.md),
  [ADR 0007](adr/0007-invoice-recognition.md)).
- Errors from the browser and the API go to self-hosted GlitchTip through the API (the browser
  never sees the real DSN); GlitchTip calls the API's alert webhook, which posts to Telegram
  ([ADR 0006](adr/0006-error-tracking.md)). The `crm-errors` Docker network is created once on
  the server and shared with GlitchTip.
- Auth: nginx basic auth is an extra layer; the app's own login uses session cookies
  ([ADR 0003](adr/0003-auth.md)).

## Packages

| Path | Role |
|---|---|
| `apps/api` | REST API, all business rules and DB access |
| `apps/web` | POS and back-office UI |
| `apps/mcp` | Read-only MCP tools over the REST API (`server.ts` tools, `crm-api.ts` HTTP client) |
| `packages/shared` | Types shared by `api` and `web` (`@crm/shared`), API error codes (`api-errors.ts`) and the stored system note texts (`system-notes.ts`) |

## API feature folders (`apps/api/src/`)

All routes are under the global prefix `/api`.

| Folder | Routes | Purpose |
|---|---|---|
| `health.controller.ts` | `GET /health` | Liveness check |
| `app-setup.ts` | — | `configureApp`: global prefix, body parsers and the validation pipe, shared by `main.ts` and the integration tests |
| `common/` | — | API error contract: `CodedException`, the catalog of codes, statuses and English texts (`api-errors.ts`), coded validation errors (`validation-errors.ts`) ([ADR 0008](adr/0008-i18n.md)) |
| `auth/` | `POST /auth/login` (`@Public()`), `POST /auth/logout`, `GET /auth/me`, `POST /auth/password`, `GET /users`, `POST /users`, `PATCH /users/:id`, `PUT /users/:id/password`, `DELETE /users/:id` (`/users*` owner-only) | Login and roles: global `AuthGuard`, `CsrfGuard`, `RolesGuard` (`@Public()`, `@Roles('OWNER')`, `@SellerForbids()` in `auth.decorators.ts`), sessions (`sessions.service.ts`), users (`users.service.ts`, `users.bootstrap.ts` creates the first owner from `OWNER_LOGIN`/`OWNER_PASSWORD`), password hashing, MCP token principal, `CostRedactionInterceptor` (keys in `cost-redaction.ts`) |
| `cli/` | — (CLI: `npm run user:set-password -w api`, built as `dist/cli/set-password-main.js`) | Password recovery; logic in `set-password.ts` |
| `prisma/` | — | `PrismaService` / module shared by every feature |
| `error-tracking/` | `POST /errors/envelope` (`@Public()`), `POST /errors/alerts/:secret` (`@Public()`) | Error reporting: global exception filter and process handlers send scrubbed events to GlitchTip (`error-reporter.ts`, `scrub.ts`); the envelope route is the browser's tunnel (rate-limited); the alerts route takes GlitchTip's webhook and posts to Telegram (`telegram-alerts.ts`) |
| `products/` | `GET /products`, `GET /products/filter-options`, `GET /products/barcode/:code`, `GET /products/:id`, `GET /products/:id/movements`, `POST /products`, `PATCH /products/:id`, `POST /products/:id/write-off`, `POST /products/:id/inventory`, `POST /products/receipts` | Catalog CRUD and search, per-product stock history, invoice type translations remembered on create (`type-translation.ts`), single-product write-off and stock count; `POST /products/receipts` is a quick receive that creates and posts a receipt in one step |
| `receipts/` | `POST /receipts/recognize`, `GET /receipts`, `GET /receipts/:id`, `POST /receipts`, `PUT /receipts/:id`, `DELETE /receipts/:id`, `POST /receipts/:id/post` (all owner-only) | Goods-in documents: editable drafts, posting updates stock and weighted average cost; saving a draft also saves supplier item matches. `invoice-recognition/` sends invoice images or a PDF to Gemini and returns lines matched to the catalog (item memory, type translation, name search); it writes nothing ([ADR 0007](adr/0007-invoice-recognition.md)) |
| `suppliers/` | `GET /suppliers`, `GET /suppliers/:id`, `POST /suppliers`, `PATCH /suppliers/:id` | Supplier directory |
| `sales/` | `POST /sales`, `GET /sales`, `GET /sales/:id`, `PATCH /sales/:id/channel`, `POST /sales/:id/returns`, `GET /channel-surcharge`, `PUT /channel-surcharge` | POS sale in one transaction (stock check, write-down, movements, discounts), then fiscalization via `FiscalService`; full or partial returns in `sale-returns.service.ts` ([ADR 0002](adr/0002-sale-returns.md)); sales channels with the Horoshop surcharge ([ADR 0009](adr/0009-sales-channels.md)) |
| `stocktakes/` | `GET /stocktakes`, `GET /stocktakes/:id`, `POST /stocktakes`, `POST /stocktakes/:id/scan`, `PUT /stocktakes/:id/items/:productId`, `DELETE /stocktakes/:id/items/:productId`, `DELETE /stocktakes/:id`, `POST /stocktakes/:id/post` | Blind stock counts by scope; posting writes adjustments |
| `report-questions/` | `POST /report-questions` (owner-only) | Questions about sales in plain language: Gemini calls read-only tools (`ai-tools.ts`, `ai-sales.service.ts`); `gemini.module.ts` provides the shared `GeminiClient` with model fallback, also used by `receipts/invoice-recognition/` |
| `reports/` | `GET /reports/summary`, `GET /reports/sales-by-day`, `GET /reports/sales-by-group`, `GET /reports/sales-by-channel`, `GET /reports/discounts`, `GET /reports/stock-value`, `GET /reports/movements`, `GET /reports/dead-stock`, `GET /reports/low-stock`, `GET /reports/order-list` | Read-only analytics by period; `low-stock`, `order-list`, `discounts`, `stock-value`, `movements` and `dead-stock` are owner-only |
| `torgsoft-import/` | — (CLI: `npm run import:torgsoft -w api`, `npm run import:torgsoft-sales -w api`) | One-off import of products/stock and sales history from Torgsoft exports |

Inside a folder: controller (HTTP only) → service (DB work, transactions) → plain helper files
for pure logic (`sale-totals.ts`, `channel-price.ts`, `allocate-discount.ts`, `receipt-costs.ts`,
`stocktake-math.ts`, `report-period.ts`, `product-search.ts`, `return-amount.ts`, `return-request.ts`, `sale-view.ts`,
`invoice-costs.ts`, `line-matching.ts`, `dedupe-lines.ts`). Put new pure logic in a helper,
not in the service.

## Web layers (`apps/web/src/`)

```mermaid
flowchart TD
  App[App.tsx<br/>AppShell + page switch] --> pages
  pages[pages/<br/>one per screen, owns state] --> components[components/<br/>presentational]
  pages --> hooks[hooks/<br/>useLoad, useLanguage, useFormat]
  components --> hooks
  hooks --> i18n[i18n/<br/>en and uk dictionaries]
  pages --> apiMod[api/<br/>one module per resource]
  apiMod --> request[api/request.ts]
  pages --> utils[utils/<br/>pure functions, notify, confirm]
  components --> utils
  utils --> i18n
```

| Layer | May import | Must not |
|---|---|---|
| `pages/` (+ `pages/reports/` tabs) | `api/`, `components/`, `hooks/`, `utils/`, `types/` | — |
| `components/` | `utils/`, `types/`, `useLanguage` / `useFormat`, other components | call `api/`, own server data |
| `api/` | `request.ts`, `types/`, pure `utils/` (query strings, periods), `@crm/shared` | touch UI or notifications |
| `hooks/` | `utils/` (e.g. `notifyError`), `i18n/` | contain screen-specific logic |
| `utils/` | other utils, `i18n/`, Mantine notifications/modals in `notify.ts` / `confirm.tsx` | call `api/` |
| `i18n/` | `@crm/shared` | import anything else from the app |

Screens today: `LoginPage`, `PosPage` (Till), `SalesPage`, `ProductsPage`, `ReceiptsPage`,
`StocktakesPage`, `SuppliersPage`, `UsersPage` (owner-only), `ReportsPage` with tabs in
`pages/reports/`: `SalesReport`, `DiscountsReport`, `StockReport`, `DeadStockReport`,
`MovementsReport`, `QuestionsReport` (questions to Gemini and the order list). API modules match the API folders: `products`, `receipts`, `suppliers`,
`sales`, `channelSurcharge`, `stocktakes`, `reports`, `reportQuestions`, plus `auth` and `users`. The current user lives in `auth/CurrentUserContext.tsx`;
`errors/errorTracking.ts` sends browser errors to the API tunnel. Nav and screens depend on the role (`AppNav`, `UserMenu`).

Language: `i18n/` holds the typed English and Ukrainian dictionaries; the choice lives in `localStorage`
(`crm.language`), English by default. The API never translates: errors carry a `code` and `params` with an
English `message`, and the web picks the text by code (`utils/errorMessage.ts`); notes written by the system are
stored in Ukrainian and translated on display (`utils/systemNote.ts`); AI answers follow the `language` field
of the request. `no-cyrillic.test.ts` in `web` and `api` keeps Ukrainian text out of the source.
