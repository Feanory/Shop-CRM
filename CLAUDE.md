# CLAUDE.md

Project context for Claude Code.

## What this is
CRM/POS for a small Ukrainian cosmetics store (also sells online via Horoshop). Owner is a frontend dev (React/Angular); this is also a portfolio project. UI languages: English by default, Ukrainian by choice (the store's staff use Ukrainian). Code, comments, commits, docs: English.

## Layout
- `apps/api` — NestJS 12 + Prisma 7 (PostgreSQL). Global prefix `/api`. Schema: `apps/api/prisma/schema.prisma`, DB URL in `apps/api/prisma.config.ts`.
  - ESM: relative imports end in `.js`. Prisma Client is generated into `src/generated/prisma` (gitignored) and imported from there, not from `@prisma/client`.
  - Stays on TypeScript 6: Nest CLI needs the TS compiler API, which TS 7.0 doesn't ship (expected back in 7.1). Other packages use TS 7.
  - One folder per feature (`products/`, `sales/`, `reports/`): `*.controller.ts` (HTTP only), `*.service.ts` (DB work), `*.dto.ts` (validation), plus plain helper files for pure logic (e.g. `sale-totals.ts`).
- `apps/web` — React 19 + Vite 8 + React Compiler + Mantine 9 (UI kit, `@mantine/form`, `@mantine/notifications`, icons from `@tabler/icons-react`). Dev proxy `/api` -> `localhost:3000`.
  - Build UI from Mantine components and style props (`p`, `c`, `w={{ base, sm }}`); no custom CSS files. Theme: `src/theme.ts`.
  - User feedback goes through `utils/notify.ts` (`notifySuccess` / `notifyError`), not inline messages.
  - `src/pages/` — one component per screen; loads data and holds state.
  - `src/components/` — presentational components; data in via props, events out via callbacks; no API calls.
  - `src/api/` — one module per API resource, all built on `request.ts`.
  - `src/utils/` — pure functions (money formatting, cart math, form parsing).
  - `src/hooks/` — small reusable hooks (e.g. `useLoad` for loading data with a loading flag).
  - `src/pages/reports/` — one component per reports tab; each loads its own data.
  - `src/types/` — web-only types. Types shared with the API live in `packages/shared`.
  - `src/i18n/` — react-i18next with typed keys (ADR 0008). `en.ts` defines the shape, `uk.ts` must match it (`errors.en.ts` / `errors.uk.ts` hold the API error texts). No UI text outside the dictionaries: components use `useTranslation()`, plain helpers take a required `language` and use `i18n.getFixedT(language)`.
  - Money, dates, percents and plurals go through `useFormat()` in components; never format inline.
  - No `useMemo`/`useCallback`/`memo`: the React Compiler handles memoization.
- `apps/mcp` — MCP server over the REST API (read-only tools). `server.ts` defines tools, `index.ts` only starts it.
- `packages/shared` — shared TS types. A request body or query has a shared type and a DTO: add the pair to `apps/api/src/common/request-contracts.ts`, where typecheck compares them.

## Commands
npm workspaces (no pnpm). Run a script in one app with `-w <name>`: `api`, `web`, `mcp`, `@crm/shared`.
- `npm run db:up` / `npm run db:migrate` / `npm run db:studio` (Docker Postgres is on host port 5433)
- `npm run dev` — api + web
- `npm run typecheck`
- `npm run format` — Prettier (`.prettierrc.json`: single quotes, 120 columns); CI runs `npm run format:check`
- `npm test` — Vitest in every app (`npm run test:watch -w web` for watch mode)
- `npm run test:int -w api` — API integration tests (`*.int.test.ts`) against real PostgreSQL 16 via Testcontainers; needs Docker. Helpers in `apps/api/src/test/`.
- `npm run test:e2e` — Playwright end-to-end (`e2e/`): own Postgres via Testcontainers, API on :3100, Vite on :5174; needs Docker, never touches the dev DB.
- `npm run test:hooks` — tests for the Claude Code hooks in `.claude/hooks/` (`node:test`).
- `npm run test:ops` — tests for the server scripts in `ops/` (`node:test`).
- npm 11 runs dependency install scripts only if listed in root `allowScripts` (`npm install-scripts approve <pkg>`).

## Pipeline
Features go through `/triage` → `/spec` → `/design` → `/tasks` → `/implement` → `/crm-review` → `/crm-ship` (commands in `.claude/commands/`, subagents in `.claude/agents/`, artifacts in `docs/features/<slug>/`). Paths, rules and agents: `docs/pipeline.md`.

## Code style
- Simple and explicit over clever: plain `if`s instead of nested ternaries/spreads, descriptive names, small files with one job.
- Web code uses arrow functions only (`export const Foo = () => ...`, `const handleClick = () => ...`); no `function` declarations. Nest classes keep normal methods.
- Tests must earn their place; fewer good ones beat many weak ones:
  - Test behaviour that can break: money, stock, access rights, parsing, branching, error handling. A file without its own logic needs no test.
  - Test each behaviour once, at the lowest level that can prove it. Page tests cover the flow, not the texts of child components.
  - Translations: one Ukrainian test per screen or component; more only where the logic depends on the language.
  - Do not copy constants, catalogs or dictionaries into a test.
  - Before adding a test, name the bug it would catch that no other test does. If there is none, do not write it.
- Unit tests sit next to the source (`foo.ts` -> `foo.test.ts`): Vitest with explicit imports (`import { describe, it, expect, vi } from 'vitest'`). Web uses Testing Library + `userEvent`, rendering through `src/test/render.tsx` (wraps in `MantineProvider`); mock `src/api/*` and `utils/notify` in page tests. API tests construct services directly with a `vi.fn()` Prisma mock.

## Rules
- Money: Prisma `Decimal` on the server; never do float math for totals there. JSON sends money as strings.
- API errors the user can see: throw `CodedException` with a code from `packages/shared/src/api-errors.ts`; the English text and status live in `apps/api/src/common/api-errors.ts`, the translations in the web `errors.*` dictionaries.
- No Cyrillic in source outside the allow-lists of the `no-cyrillic.test.ts` guards (`apps/web/src`, `apps/api/src`).
- Every stock change goes through a transaction that also writes a `StockMovement`.
- Goods come in through `Receipt` documents (`receipts/`): a DRAFT never touches stock; posting is final and sets `purchasePrice` to the weighted average cost.
- Fiscalization (Checkbox PRRO) happens after the DB commit; never lose a sale because PRRO is down.
- AI features must not write to the DB without explicit user confirmation in the UI.
- Auth: every `/api` route requires login except those marked `@Public()`; owner-only routes use `@Roles('OWNER')`; cost fields are stripped for sellers by `CostRedactionInterceptor` (keys in `auth/cost-redaction.ts`).
- Keep MCP tools read-only unless asked otherwise.
- Prefer small PR-sized changes; run `npm run format`, `npm run typecheck` and `npm test` before finishing.
