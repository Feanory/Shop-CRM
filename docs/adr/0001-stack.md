# ADR 0001: Technology stack and core architecture

- **Status:** accepted
- **Date:** 2026-11-29 (records decisions already in the code at `64970e0`)

This ADR writes down decisions that were made while building the first version, so agents and
reviewers can see *why* the code looks the way it does. Each decision follows the
Context / Options / Decision / Consequences format. Day-to-day rules live in
[CLAUDE.md](../../CLAUDE.md); this file only explains the reasoning.

---

## 1. Monorepo with npm workspaces

**Context.** One developer owns the API, the web app, an MCP server and shared types. Types
(for example sale and product shapes) must stay in sync between the server and the client.

**Options.** Separate repositories; npm workspaces; pnpm workspaces; Nx/Turborepo.

**Decision.** A single repository with plain **npm workspaces**: `apps/api`, `apps/web`,
`apps/mcp`, `packages/shared` (consumed as `@crm/shared`).

**Consequences.**
- One `npm install`, one lockfile, one `npm run typecheck` / `npm test` for everything.
- No extra build tool to learn or maintain; scripts run per app with `-w <name>`.
- No task caching or affected-only builds. Acceptable at this size.
- npm 11 runs dependency install scripts only when allow-listed (`allowScripts` in the root
  `package.json`).

## 2. API: NestJS 12 + Prisma 7 on TypeScript 6

**Context.** The API needs validation, a clear module structure and a typed database layer.
The rest of the repo uses TypeScript 7.

**Options.** Express/Fastify with hand-rolled structure; NestJS; Prisma vs. TypeORM/Drizzle.

**Decision.** **NestJS 12** with one module per feature, `class-validator` DTOs and a global
`ValidationPipe`; **Prisma 7** with the `@prisma/adapter-pg` driver adapter, client generated
into `src/generated/prisma`. `apps/api` stays on **TypeScript 6** because the Nest CLI needs the
TypeScript compiler API, which TS 7.0 does not ship (expected back in 7.1).

**Consequences.**
- Predictable layout (controller / service / dto per feature) that agents can follow.
- ESM throughout: relative imports end in `.js`.
- Two TypeScript versions in one repo until TS 7.1; revisit then.
- Money is Prisma `Decimal` on the server and travels as strings in JSON.

## 3. Web: React 19 + Vite 8 + React Compiler + Mantine 9

**Context.** A POS and back-office UI used daily on a desktop at the till and sometimes on a
phone. The owner is a React developer.

**Options.** React vs. Angular; a UI kit (Mantine, MUI, Chakra) vs. Tailwind + custom
components.

**Decision.** **React 19** built with **Vite 8**, the **React Compiler** for memoization and
**Mantine 9** (`core`, `form`, `notifications`, `modals`, `charts`) with icons from
`@tabler/icons-react`. No router: `App.tsx` switches pages with state.

**Consequences.**
- No `useMemo` / `useCallback` / `memo` in app code; the compiler handles it.
- UI is built from Mantine components and style props only, no custom CSS
  (see [design-system.md](../design-system.md)).
- Responsive layout comes from Mantine breakpoints (`AppShell`, `w={{ base, sm }}`).

## 4. Database: PostgreSQL 16

**Context.** Transactional data (sales, stock, receipts) with money and reports by period.

**Options.** SQLite; PostgreSQL; a hosted DB.

**Decision.** **PostgreSQL 16** (`postgres:16-alpine`), in Docker for local dev (host port
5433, `docker-compose.yml`) and as the `db` service in production.

**Consequences.**
- Real transactions and exact `Decimal` types for money.
- Migrations via `prisma migrate`; production applies them on API start
  (`prisma migrate deploy` in the API container command).
- Backups are configured in Coolify, not in the repo.

## 5. `Product.stock` is denormalized; `StockMovement` is the ledger

**Context.** The till must read stock instantly, and every change must be auditable and
recoverable.

**Options.** Compute stock as `SUM(StockMovement.quantity)` on every read; store only a
counter; store both.

**Decision.** Store both: `Product.stock` is the current number used by the POS, and every
stock change writes a `StockMovement` row (`RECEIPT`, `SALE`, `WRITE_OFF`, `ADJUSTMENT`,
`RETURN`) **in the same transaction**. Documents that affect stock (`Receipt`, `Stocktake`)
have a draft state that never touches stock; posting is final.

**Consequences.**
- Fast reads at the till; full history per product.
- Any code that changes `stock` without a movement in the same transaction is a bug.
- Imported Torgsoft sales history (`Sale.source = IMPORT`) never touched stock and is
  excluded from this invariant.

## 6. Fiscalization runs after the DB commit

**Context.** Ukrainian law requires fiscal receipts through a PRRO (Checkbox). The PRRO is an
external service that can be slow or down.

**Options.** Fiscalize inside the sale transaction (roll back on failure); fiscalize after
commit and track status.

**Decision.** The sale is committed first; `FiscalService` is called afterwards. A failure
only sets `Sale.fiscalStatus = FAILED` so it can be retried.

**Consequences.**
- A PRRO outage never loses a sale or blocks the till.
- The system can hold sales that are not yet fiscalized; the UI and a future retry job must
  surface them.
- `FiscalService` is currently a stub; the real Checkbox integration is on the roadmap.

## 7. MCP server is read-only and goes through the REST API

**Context.** Claude should be able to answer questions about the store (stock, sales) without
risking data.

**Options.** MCP server talking to Postgres directly; MCP over the REST API; read/write tools.

**Decision.** `apps/mcp` is a separate process that calls the REST API (`CRM_API_URL`, default
`http://localhost:3000/api`) and exposes only read tools: `search_products`, `low_stock`,
`sales_summary`.

**Consequences.**
- Business rules live in one place (the API); the MCP server cannot bypass them.
- Adding a write tool is an explicit decision (and needs human confirmation in the UI per the
  AI rules in CLAUDE.md).
- The API has no auth yet, so the MCP server must run where it can reach the API privately.

## 8. Deploy: Coolify with `docker-compose.prod.yml`

**Context.** A single small self-hosted server; one person operates it.

**Options.** A PaaS (Vercel/Render); hand-managed Docker; Coolify.

**Decision.** **Coolify** builds `docker-compose.prod.yml` on push to `main`. Services:
`db` (Postgres 16), `api` (multi-stage `node:26-slim` image, runs migrations then
`node dist/main.js`), `web` (Vite build served by `nginx:alpine`, proxies `/api/` to
`api:3000`). Only `web` is exposed; the whole site is behind nginx basic auth because the API
has no auth yet.

**Consequences.**
- One compose file describes production; local check with
  `docker compose -f docker-compose.prod.yml build`.
- `BASIC_AUTH_USER` / `BASIC_AUTH_PASSWORD` are required or `web` will not start.
- When real user auth lands, basic auth and the open API need to be revisited.
