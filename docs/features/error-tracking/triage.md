# Triage: Error tracking in GlitchTip

Date: 2026-12-07 · Branch: `feature/error-tracking`

## Task
The owner now learns about an error only when a seller complains or when they read the log over SSH themselves. The log disappears on every deploy, and errors in the seller's browser are not visible at all. Unhandled errors of the API (NestJS) and the web app (React) must reach our own GlitchTip (Sentry-compatible) on the same server in Coolify. The browser sends them to the CRM API, not directly. Errors only: no tracing, no session replay, no personal data. Alerts come through a webhook.

## What it touches (from scout)
- **API now:** there is no exception filter of our own and no `process.on` handlers (`apps/api/src/main.ts:6-15`). Only the default Nest filter logs unhandled errors.
- **Errors that are already handled on purpose** and must not count as failures (decided in /spec):
  - fiscalization after the commit: `sales/sales.service.ts:134-141`, `sales/sale-returns.service.ts:207-225`;
  - the PRRO stub: `sales/fiscal.service.ts:25-40`;
  - Gemini: `report-questions/gemini-client.ts:64-118`;
  - AI tools: `report-questions/ai-tools.ts:64-70`.
- **Personal and secret data:**
  - customer phone: `sales/sales.dto.ts:31`, `sales/sale-view.ts:58`;
  - supplier phone;
  - texts of questions to AI: `report-questions/report-questions.dto.ts:4-15`;
  - login and password: `auth/auth.controller.ts:35-42`, `:61-63`;
  - the `crm_session` cookie, `X-Api-Token`, keys in env.
- **Web:**
  - no error boundary and no global handlers (`apps/web/src/main.tsx:12-21`);
  - the build has no runtime environment variables;
  - source maps are off (`apps/web/vite.config.ts`);
  - nginx sets no CSP (`apps/web/nginx/default.conf`).
- **New route that receives errors:**
  - global guards: `auth/auth.module.ts:25-27`;
  - CSRF requires `X-Requested-With: crm` even for `@Public` (`auth/csrf.guard.ts:11-23`);
  - Nest parses only JSON and forms, up to 100 KB, while the SDK sends `application/x-sentry-envelope`;
  - the browser goes through nginx with basic auth.
- **Configuration:** new environment variables follow the pattern of `report-questions/gemini-config.ts` and `.env.example`, `docker-compose.prod.yml:24-34`. CI has no secrets (`.github/workflows/ci.yml`).
- **Outside the code:** the owner installs GlitchTip in Coolify. Its database must be included in the backups, and the alert webhook is configured in GlitchTip itself.

## Path: hard
Reason: it adds an external integration (GlitchTip through the Sentry SDK) and a new route outside the normal login, that is, it changes authorization.

## Handoff
Next: /spec error-tracking. Questions for the interview:
- which errors count as failures (5xx, browser errors, failed fiscalization, Gemini failures);
- whether to accept errors from the login screen, where there is no session yet;
- where to send alerts (Telegram, Discord) and how often;
- how long to keep events;
- whether to upload source maps.

`docs/architecture-map.md` is stale: there were 22 commits in `apps/` after `4ecfb0d`, and the modules `report-questions/` and `reports/order-list` are not on the map.
