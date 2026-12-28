# Harness config

Read by the acceptline plugin. The JSON block holds the settings; the sections below are notes for the
agents. Project rules (architecture, style, money, stock) are in `CLAUDE.md`, not here.

```json
{
  "version": 1,
  "language": { "docs": "en", "conversation": "uk", "changelog": "uk" },
  "git": { "remote": "origin", "base": "main", "branch": "feature/{slug}" },
  "paths": {
    "features": "docs/features",
    "adr": "docs/adr",
    "architecture": "docs/architecture-map.md",
    "designSystem": "docs/design-system.md",
    "changelog": "CHANGELOG.md"
  },
  "checks": {
    "format": "npm run format",
    "task": ["npm run typecheck", "npm test"],
    "conditional": [
      {
        "when": ["apps/api/prisma/**", "apps/api/**/*.module.ts", "apps/api/**/*.service.ts", "apps/api/**/*.int.test.ts"],
        "run": "npm run test:int -w api"
      }
    ],
    "ship": ["npm run typecheck", "npm run format:check", "npm test", "npm run test:int -w api"],
    "e2e": "npm run test:e2e"
  }
}
```

## Risk areas
For a task that matches any item, `build` offers to write a spec first.
- A new Prisma migration.
- A change to how money is calculated (totals, discounts, cost, refunds).
- Anything that touches stock movements.
- A new or changed external integration (Checkbox PRRO, Horoshop, Claude API, Gemini).
- A change to authentication or authorization.

## Spec edge cases
- Who does the action: the owner or a seller.
- Zero or negative quantities, discounts, partial operations.
- Concurrent sales of the last unit.
- The PRRO is down.

## Design checklist
- Money is a string in JSON and `Decimal` on the server.
- Types shared with the API go into `packages/shared`.
- Production path: how each client (browser, MCP server, CI, scripts) reaches the API through nginx basic auth and Tailscale Funnel.
- A new container goes to Coolify: give a ready-to-paste compose block, networks included.
- UI: Mantine components from the design system; name where `notifySuccess` / `notifyError` fire.
- A late answer (the user has left the screen, opened another record or started a new receipt) must not change what is on the screen now or a saved draft. Check every async handler of the screen, not only one.
- ADRs follow the format of `docs/adr/0001-stack.md` (`000N-<topic>.md`).

## Test notes
- Levels: unit (Vitest, mocked Prisma), integration (`*.int.test.ts`, real PostgreSQL through Testcontainers, helpers in `apps/api/src/test/`), page (Testing Library, mocked `src/api/*`), e2e (Playwright, `e2e/`).
- One file: `npx vitest run <file>` inside the app's folder (unit and page tests), `npm run test:int -w api -- <file>` (integration, needs Docker).
- Transactions, stock races and SQL behaviour are proved by integration tests.
- Minimum for a risky change: one integration test per money or stock criterion and one e2e for the main flow.
- Unit tests never boot Nest modules, so an import cycle shows up only in integration tests.
- An integration test that boots `AppModule` sets every env var the app needs at start itself (`OWNER_LOGIN`, `OWNER_PASSWORD`, tokens): `ConfigModule` reads the root `.env` locally, and CI has none.
- Stock changes are asserted through the stock value and the `StockMovement` rows.
- e2e: after `setViewportSize` wait for something that only the new layout has (or lacks), then measure with `expect.poll`, not once.
- In a fresh worktree run `npx prisma generate` in `apps/api` first: the generated client is not in git.

## Dev stand
- Start: `npm run dev`
- Apply migrations: `npm run db:migrate` (they are in `apps/api/prisma/migrations`)
- Before applying migrations run `docker port crm-db-1`: it must show host port 5434. If the port is missing or taken, another project's database may answer; do not stop that project's containers.
- New env vars are listed in `.env.example`; the owner adds them to `.env`.

## Deploy
- After the merge CI runs on `main`, and the `Promote to production` job moves the `production` branch, which Coolify deploys.
- Check: CI on `main` is green, `production` points at the merge commit, and on the server (`ssh denys@server`) the app's containers were recreated and the API log says it started. If Coolify did not redeploy, tell the owner.
- "Before deploying" in the PR says what to set in Coolify.
- Settings that live in GlitchTip (for example the webhook URL) are read on the server and compared with the spec.
