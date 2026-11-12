# CLAUDE.md

Project context for Claude Code.

## What this is
CRM/POS for a small Ukrainian cosmetics store (also sells online via Horoshop). Owner is a frontend dev (React/Angular); this is also a portfolio project. UI language: Ukrainian. Code, comments, commits: English.

## Layout
- `apps/api` — NestJS + Prisma (PostgreSQL). Global prefix `/api`. Schema: `apps/api/prisma/schema.prisma`.
- `apps/web` — React + Vite. Dev proxy `/api` -> `localhost:3000`.
- `apps/mcp` — MCP server over the REST API (read-only tools).
- `packages/shared` — shared TS types.

## Commands
- `pnpm db:up` / `pnpm db:migrate` / `pnpm db:studio`
- `pnpm dev` — api + web
- `pnpm typecheck`

## Rules
- Money: Prisma `Decimal` on the server; never do float math for totals there. JSON sends money as strings.
- Every stock change goes through a transaction that also writes a `StockMovement`.
- Fiscalization (Checkbox PRRO) happens after the DB commit; never lose a sale because PRRO is down.
- AI features must not write to the DB without explicit user confirmation in the UI.
- Keep MCP tools read-only unless asked otherwise.
- Prefer small PR-sized changes; run `pnpm typecheck` before finishing.
