# Test plan: Error tracking in GlitchTip

| Criterion | Level | Test file | Edge cases |
|---|---|---|---|
| AC-1 | unit + integration | `report-exceptions.filter.test.ts`, `error-tracking.int.test.ts` | a route with `:id` gives the template; a Prisma error is shortened |
| AC-2 | unit | `report-exceptions.filter.test.ts` | 400, 401, 403, 404, 413, 429; `HttpException` 503 is sent |
| AC-3 | unit + integration | `sales.service.test.ts`, `sale-returns.service.test.ts`, `error-tracking.int.test.ts` | the sale is saved, status "fiscalization failed" |
| AC-3a | unit | `sales.service.test.ts` | the same `fingerprint` for a sale and a return |
| AC-4 | unit | `sales.service.test.ts` | SKIPPED |
| AC-5 | unit | `report-questions.service.test.ts` | any `GeminiError` |
| AC-6 | unit | `ai-tools.test.ts` | the event has no model arguments |
| AC-7 | unit | `process-handlers.test.ts` (in T-03) | log, `flush`, `exit(1)`; tracking off |
| AC-7a | unit | `report-exceptions.filter.test.ts` | `/api/errors/envelope`, `/api/errors/alerts/x` |
| AC-8 | page | `App.test.tsx`, `ErrorFallback.test.tsx` | "Reopen"; changing the section |
| AC-8a | page | `main.test.tsx` or `App.test.tsx` | login screen; loading |
| AC-9 | unit | `errorTracking.test.ts` | a rejected promise |
| AC-10 | unit | `errorTracking.test.ts`, `request.test.ts` | `ApiError` 500; network (`status` 0) |
| AC-11 | unit | `errorTracking.test.ts` | the event goes without `setUser` |
| AC-12 | unit + e2e | `envelope-intake.test.ts`, `e2e/error-tracking.spec.ts` | the real DSN and address are put in |
| AC-13 | unit + e2e | `envelope.controller.test.ts`, `e2e/error-tracking.spec.ts` | 200 KB and 200 KB + 1 byte |
| AC-14 | unit | `rate-limit.test.ts` | 60 / 61; a new minute; rejected ones do not count |
| AC-15 | unit + e2e | `envelope-intake.test.ts`, `e2e/error-tracking.spec.ts` | another host; another project; not an envelope |
| AC-15a | unit + e2e | `envelope.controller.test.ts` | GlitchTip is off; does not respond |
| AC-16 | unit | `scrub.test.ts` (api and web), `error-reporter.test.ts` | three phone formats; email; a barcode is not touched |
| AC-17 | unit | `error-reporter.test.ts` | no body, query string, cookie, tokens, IP |
| AC-18 | unit | `error-reporter.test.ts` | a user; mcp; not signed in |
| AC-19 | unit | `errorTracking.test.ts`, `envelope-intake.test.ts` | only `event`; the fields are cleaned |
| AC-20 | unit | `telegram-alerts.test.ts`, `alerts.controller.test.ts` | one issue; 7 issues → «…і ще 2»; a test alert |
| AC-21 | unit + e2e | `alerts.controller.test.ts`, `e2e/error-tracking.spec.ts` | another secret; the secret is not set |
| AC-22 | unit | `alerts.controller.test.ts` | Telegram 401, network; no token in the log |
| AC-23 | unit | `alerts.controller.test.ts`, `alerts-config.test.ts` | the bot is not configured |
| AC-24 | unit + e2e | `error-tracking-config.test.ts`, `e2e/error-tracking.spec.ts` | one log line; nothing is sent |
| AC-25 | unit | `error-reporter.test.ts` | `report` returns at once; GlitchTip does not respond for 5 s |

Levels: unit (Vitest, replaced Prisma and `fetch`) · integration (Testcontainers, real Postgres) · component/page (Testing Library) · e2e (Playwright, without GlitchTip).
The real GlitchTip and Telegram are checked only by hand in T-09.

## Handoff
All 29 criteria have a test. Next: /implement error-tracking T-01..T-08.
