# Store CRM

CRM/POS for a small cosmetics store: catalog and stock, checkout, returns, goods receipts, stocktakes, reports, an import from Torgsoft and an MCP server that gives Claude read-only access to store data. It runs in production for a real store. The UI is in English by default, with a switch to Ukrainian for the store's staff.

It is also a portfolio project for an agentic development workflow: changes are built with Claude Code, and an independent reviewer agent checks each one against the owner's request before the PR. The process grew in this repository and now lives in its own plugin, acceptline. See [docs/pipeline.md](docs/pipeline.md).

## Stack

| Part | Technology |
|---|---|
| `apps/web` | React 19 + TypeScript 7 + Vite 8 + React Compiler + Mantine 9 |
| `apps/api` | NestJS 12 + Prisma 7 + PostgreSQL 16 |
| `apps/mcp` | MCP server (`@modelcontextprotocol/sdk`): Claude's read-only access to store data |
| `packages/shared` | Shared TypeScript types |

Why it is built this way: [ADR 0001](docs/adr/0001-stack.md). Where things live: [architecture map](docs/architecture-map.md). UI building blocks: [design system](docs/design-system.md).

## Getting started

```bash
cp .env.example .env
npm install
npm run db:up            # Postgres in Docker (port 5434)
npm run db:migrate       # apply migrations
npm run dev              # API on :3000, web on :5173
npm test                 # unit tests of every app
npm run test:int -w api  # API integration tests on a real Postgres (Testcontainers, needs Docker)
npm run test:e2e         # Playwright end-to-end tests on their own Postgres, ports 3100/5174 (needs Docker)
```

Set `OWNER_LOGIN` and `OWNER_PASSWORD` in `.env` before the first start: the API creates the first owner from them when the database has no users. Then sign in at http://localhost:5173.

Add test products with `npm run db:studio` or the form on the "Products" tab. Real catalogs and sales history can be imported from Torgsoft exports with `npm run import:torgsoft -w api` and `npm run import:torgsoft-sales -w api`.

## Deployment (Docker + Coolify)

The production stack is `docker-compose.prod.yml`:
- `db`: Postgres.
- `api`: NestJS. It runs `prisma migrate deploy` on start.
- `web`: nginx. It serves the Vite build, proxies `/api` to `api:3000`, and puts basic auth on the whole site.

Only `web` is exposed.

1. On the server, check that ports 80/443/8000 are free (`docker ps`, `ss -tlnp`).
2. Install Coolify: `curl -fsSL https://cdn.coollabs.io/coolify/install.sh | sudo bash`, open `http://<ip>:8000`, create the admin.
3. Sources → GitHub App → give it access to this repository. It deploys the `production` branch, not `main`.
4. New Resource → the repository → Build Pack **Docker Compose** → file `/docker-compose.prod.yml`.
5. Environment variables:
   - `BASIC_AUTH_USER` and `BASIC_AUTH_PASSWORD` are required; `web` does not start without them.
   - `OWNER_LOGIN` and `OWNER_PASSWORD`: the first owner, created on the first start (min 8 characters). Not needed after that.
   - `COOKIE_SECURE`: `true` when the site is served over HTTPS.
   - `MCP_API_TOKEN`: only if the MCP server must reach the API (see below).
   - `CHECKBOX_*` only if needed.
   - Coolify generates `SERVICE_PASSWORD_POSTGRES` and the domain (`*.sslip.io`) itself.
6. Deploy. Turn on Postgres backups in Coolify (service `db` → Backups).

### Sign-in, password recovery, MCP token

- First login: use `OWNER_LOGIN` / `OWNER_PASSWORD`. The owner then adds sellers on the users screen.
- Forgotten password: run the CLI in the API container, `docker exec <api-container> node dist/cli/set-password-main.js <login> <password> [--owner]`. Locally: `npm run user:set-password -w api -- <login> <password> [--owner]`. It sets the password, enables the user and signs them out everywhere; `--owner` also makes them an owner.
- MCP server: set `MCP_API_TOKEN` to the same value in the API and MCP env. The MCP server sends it as `X-Api-Token` (read-only access).
  For production, also set `CRM_API_URL` to the public API URL and `CRM_BASIC_AUTH` to the nginx basic auth `user:password`; nginx checks it before the API checks the token.

Check the build locally: `docker compose -f docker-compose.prod.yml build`.

CI (`.github/workflows/ci.yml`) runs on every PR and every push to `main`. It covers:
- typecheck and unit tests;
- integration tests on Postgres;
- Playwright end-to-end tests;
- builds of both Docker images;
- Semgrep static analysis (TypeScript, Node, React, secrets, OWASP Top 10, Dockerfiles). Silence a false positive in place with `nosemgrep: <rule-id>` and a reason.

The `main` ruleset requires every one of these checks before a PR can merge (see [.github/rulesets](.github/rulesets/README.md)).

Coolify watches the `production` branch. After a push to `main`, once every check is green, the `Promote to production` job moves `production` to that commit, and only then does Coolify deploy. A red `main` never reaches production. Do not push to `production` by hand.

The push reaches Coolify through its GitHub App webhook (`https://<funnel-host>/webhooks/source/github/events`). Coolify itself (`:8000`) is tailnet-only; Tailscale Funnel exposes just that path, and Coolify rejects any request without a valid GitHub signature:
`tailscale funnel --bg --https=443 --set-path=/webhooks/source/github/events http://127.0.0.1:8000/webhooks/source/github/events`.
If a merge does not redeploy, check the App's "Recent Deliveries" on GitHub first.

### Missed deploys

GitHub sends the webhook once, so a merge while the server is off is never deployed. [`ops/deploy-catch-up.sh`](ops/deploy-catch-up.sh) closes that gap: every 10 minutes it compares the running commit with the `production` branch and, if they still differ a round later, asks Coolify to deploy. It gives up after three attempts per commit, so a broken build does not loop. Setup on the server:

1. In Coolify, enable the API (Settings → Advanced) and create an API token with only the `deploy` permission.
2. Save the token to `~/.config/crm-deploy/token` with mode `600`.
3. Copy the script to `~/deploy-catch-up.sh` and add to `crontab -e`:
   `*/10 * * * * APP_UUID=<application uuid> $HOME/deploy-catch-up.sh >> $HOME/deploy-catch-up.log 2>&1`

## Features

- **Products:** CRUD, archive, search by name, brand, SKU, barcode or scent note, filters, sortable paged list.
- **Checkout:** barcode scanning, cart, line and receipt discounts (amount or percent), cash or card, customer by phone.
- **Sales in one DB transaction:** stock decrease and a `StockMovement` record per line. Stock may go below zero, so a wrong stock count never blocks a sale ([ADR 0004](docs/adr/0004-negative-stock.md)).
- **Sales list and returns:**
  - receipts by day, search by receipt number, receipt card;
  - full or partial returns, with the refund calculated across every discount;
  - stock comes back with a `RETURN` movement.
- **Goods receipts:** draft documents that post to stock and update the weighted average cost; suppliers.
- **Invoice recognition (Gemini):** photos or a PDF of a supplier invoice become a draft goods receipt. The owner confirms the products and saves it. See [ADR 0007](docs/adr/0007-invoice-recognition.md).
- **Stocktakes:** blind count, review of differences, posting.
- **Reports:**
  - revenue, cost and profit by day and by brand or category;
  - top products, discounts, stock value, low stock, dead stock, stock movements journal;
  - returns are counted on the day they happen.
- **Report questions (Gemini):** the owner asks about sales and stock in plain words and gets a list of what to order. See [ADR 0005](docs/adr/0005-report-questions-ai.md).
- **Torgsoft import:** products, stock and sales history from Torgsoft exports.
- **Authorization (owner / seller):** cookie sessions, owner-only screens and routes, cost and profit hidden from sellers, user management, API token for MCP. See [ADR 0003](docs/adr/0003-auth.md).
- **Error tracking:** API and browser errors go to a self-hosted GlitchTip, with Telegram alerts. See [ADR 0006](docs/adr/0006-error-tracking.md).
- **Fiscalization:** a stub for Checkbox PRRO (`FiscalService`). A sale or return is saved even when the PRRO is down.
- **MCP server:** read-only tools `search_products`, `low_stock` and `sales_summary`.

## Roadmap

**Store**
- [ ] Checkbox PRRO: cashier login, shifts, fiscal receipts and return receipts ([#51](https://github.com/Feanory/Shop-CRM/issues/51))
- [ ] Customer bonus program ([#52](https://github.com/Feanory/Shop-CRM/issues/52))

**Horoshop (online store)**
- [ ] Monthly Horoshop costs and the net result of the channel ([#49](https://github.com/Feanory/Shop-CRM/issues/49))
- [ ] Export stock and prices to a file for the Horoshop import ([#53](https://github.com/Feanory/Shop-CRM/issues/53))
- [ ] Import website orders from a Horoshop export file as `Sale` with `source = HOROSHOP` ([#54](https://github.com/Feanory/Shop-CRM/issues/54))

**AI**
- [ ] Owner's chat assistant in the admin (Agent SDK + the MCP server) ([#55](https://github.com/Feanory/Shop-CRM/issues/55))
- [ ] Product descriptions for Horoshop ([#56](https://github.com/Feanory/Shop-CRM/issues/56))
- [ ] Recommendations for customers from their purchase history ([#57](https://github.com/Feanory/Shop-CRM/issues/57))

## Architecture decisions

- **Stock is denormalized** in `Product.stock` so checkout is fast. `StockMovement` is the ledger for audit and recovery.
- **Fiscalization happens outside the DB transaction.** A PRRO failure never loses a sale, and a `FAILED` status can be retried.
- **AI only reads and suggests.** A person confirms any write to the database (human in the loop).
- **The MCP server goes through the REST API**, not straight to the database, so business rules live in one place.
- **Returns** (separate tables, a row lock against concurrent returns, cumulative refund rounding, reporting by return date): [ADR 0002](docs/adr/0002-sale-returns.md).
- **Authorization** (sessions, roles, cost redaction, MCP token): [ADR 0003](docs/adr/0003-auth.md).
