# Review: Error tracking in GlitchTip

<!-- the reviewer appends each new iteration at the bottom; earlier ones do not change -->

## Iteration 1 (2026-12-07, 0068891)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/api/src/error-tracking/report-exceptions.filter.ts:59, apps/api/src/error-tracking/error-reporter.ts:135 | apps/api/src/error-tracking/report-exceptions.filter.http.test.ts:48, apps/api/src/error-tracking/report-exceptions.filter.test.ts:64, apps/api/src/error-tracking/error-reporter.test.ts:77 | ok (see finding 2) |
| AC-2 | apps/api/src/error-tracking/report-exceptions.filter.ts:36 | apps/api/src/error-tracking/report-exceptions.filter.test.ts:96, apps/api/src/error-tracking/report-exceptions.filter.http.test.ts:60 | ok |
| AC-3 | apps/api/src/sales/sales.service.ts:138, apps/api/src/sales/sale-returns.service.ts:221 | apps/api/src/error-tracking/error-tracking.int.test.ts:32, apps/api/src/sales/sales.service.test.ts:181, apps/api/src/sales/sale-returns.service.test.ts:90 | ok |
| AC-3a | apps/api/src/error-tracking/error-reporter.ts:115 | apps/api/src/error-tracking/error-reporter.test.ts:196, apps/api/src/sales/sale-returns.service.test.ts:105 | ok |
| AC-4 | apps/api/src/sales/fiscal.service.ts:35 (SKIPPED does not throw, warn only in catch) | apps/api/src/sales/sales.service.test.ts:193, apps/api/src/error-tracking/error-tracking.int.test.ts:55, apps/api/src/sales/sale-returns.service.test.ts:113 | ok |
| AC-5 | apps/api/src/report-questions/model-fallback.ts:17 (a GeminiError becomes the `error` field and does not reach the filter; the questions service has no reporter) | apps/api/src/report-questions/report-questions.service.test.ts:328 | ok |
| AC-6 | apps/api/src/report-questions/ai-tools.ts:71 | apps/api/src/report-questions/ai-tools.test.ts:102, :114 | ok |
| AC-7 | apps/api/src/error-tracking/process-handlers.ts:22, apps/api/src/main.ts:11 | apps/api/src/error-tracking/process-handlers.test.ts:40, :71, :82, :103 | ok |
| AC-7a | apps/api/src/error-tracking/report-exceptions.filter.ts:17, apps/api/src/error-tracking/envelope.controller.ts:64 | apps/api/src/error-tracking/report-exceptions.filter.test.ts:109, :122, :134 | ok |
| AC-8 | apps/web/src/App.tsx:112, apps/web/src/components/ErrorFallback.tsx:9 | apps/web/src/App.test.tsx:364, :375, :385, :396, apps/web/src/components/ErrorFallback.test.tsx:8 | ok |
| AC-8a | apps/web/src/App.tsx:186 | apps/web/src/App.test.tsx:417, :433 | ok |
| AC-9 | apps/web/src/errors/errorTracking.ts:8, :38 | apps/web/src/errors/errorTracking.test.ts:51, :57 | ok |
| AC-10 | apps/web/src/errors/errorTracking.ts:18, apps/web/src/api/request.ts:33, :44 | apps/web/src/errors/errorTracking.test.ts:63, :68, apps/web/src/api/request.test.ts:109, :130 | ok |
| AC-11 | apps/web/src/errors/errorTracking.ts:17, apps/api/src/error-tracking/envelope.controller.ts:32 | apps/web/src/errors/errorTracking.test.ts:72, apps/api/src/auth/access-matrix.test.ts:141 | ok |
| AC-12 | apps/api/src/error-tracking/envelope.controller.ts:53, apps/api/src/error-tracking/envelope-intake.ts:104 | apps/api/src/error-tracking/envelope.controller.test.ts:78, apps/api/src/error-tracking/envelope-intake.test.ts:41, e2e/error-tracking.spec.ts:23 | ok |
| AC-13 | apps/api/src/error-tracking/envelope.controller.ts:17, apps/api/src/main.ts:13 | apps/api/src/error-tracking/envelope.controller.test.ts:146, :155, :172, e2e/error-tracking.spec.ts:34 | ok |
| AC-14 | apps/api/src/error-tracking/rate-limit.ts:11, apps/api/src/error-tracking/envelope.controller.ts:44 | apps/api/src/error-tracking/rate-limit.test.ts:15–55, apps/api/src/error-tracking/envelope.controller.test.ts:208, :220, :233 | ok |
| AC-15 | apps/api/src/error-tracking/envelope-intake.ts:80 | apps/api/src/error-tracking/envelope.controller.test.ts:180, :189, e2e/error-tracking.spec.ts:40 | ok |
| AC-15a | apps/api/src/error-tracking/envelope.controller.ts:47, :64 | apps/api/src/error-tracking/envelope.controller.test.ts:107, :117, :126 | ok |
| AC-16 | apps/api/src/error-tracking/scrub.ts:7, apps/api/src/error-tracking/prisma-message.ts:8, apps/web/src/utils/scrub.ts:10 | apps/api/src/error-tracking/scrub.test.ts:5–23, apps/api/src/error-tracking/error-reporter.test.ts:107, :119, apps/web/src/utils/scrub.test.ts:5–21, apps/web/src/errors/errorTracking.test.ts:78, :90 | ok |
| AC-17 | apps/api/src/error-tracking/error-reporter.ts:135 (the event is built only from the exception and the context) | apps/api/src/error-tracking/error-reporter.test.ts:268 | ok |
| AC-18 | apps/api/src/error-tracking/report-exceptions.filter.ts:22, apps/api/src/error-tracking/error-reporter.ts:72, :163 | apps/api/src/error-tracking/report-exceptions.filter.test.ts:152, :171, :180, apps/api/src/error-tracking/error-reporter.test.ts:226–258 | ok |
| AC-19 | apps/api/src/error-tracking/envelope-intake.ts:62, apps/web/src/errors/errorTracking.ts:37, :53 | apps/api/src/error-tracking/envelope-intake.test.ts:84–167, apps/web/src/errors/errorTracking.test.ts:36, :40, :131, apps/web/src/App.test.tsx:445–464 | ok |
| AC-20 | apps/api/src/error-tracking/alerts.controller.ts:30, apps/api/src/error-tracking/telegram-alerts.ts:12, :37, docker-compose.prod.yml:41 | apps/api/src/error-tracking/alerts.controller.test.ts:67–105, apps/api/src/error-tracking/telegram-alerts.test.ts:16, :81 | ok (the delivery GlitchTip → crm-api in the `crm-errors` network is not checked yet, tasks.md T-09) |
| AC-21 | apps/api/src/error-tracking/alerts.controller.ts:12, :31 | apps/api/src/error-tracking/alerts.controller.test.ts:118–164, e2e/error-tracking.spec.ts:48 | ok |
| AC-22 | apps/api/src/error-tracking/telegram-alerts.ts:49 | apps/api/src/error-tracking/alerts.controller.test.ts:185, :198, :211, apps/api/src/error-tracking/telegram-alerts.test.ts:105–138 | ok |
| AC-23 | apps/api/src/error-tracking/alerts.controller.ts:34, apps/api/src/error-tracking/alerts-config.ts:26 | apps/api/src/error-tracking/alerts.controller.test.ts:173, apps/api/src/error-tracking/alerts-config.test.ts:33–53 | ok |
| AC-24 | apps/api/src/error-tracking/error-tracking-config.ts:47, apps/api/src/error-tracking/error-reporter.ts:174 | apps/api/src/error-tracking/error-tracking-config.test.ts:14–67, apps/api/src/error-tracking/error-reporter.test.ts:389, apps/api/src/error-tracking/envelope.controller.test.ts:137 | ok |
| AC-25 | apps/api/src/error-tracking/error-reporter.ts:103, :173 | apps/api/src/error-tracking/error-reporter.test.ts:290, :300, :315, :325 | ok |

CLAUDE.md rules: stock and `StockMovement` did not change; fiscalization stays after the commit, `warn` does not throw or wait (sales.service.ts:138, sale-returns.service.ts:221); AI writes nothing; the new `@Public()` routes are checked in access-matrix.test.ts:140; `@SkipCsrf()` works only where it is placed (csrf.guard.test.ts:66–83); web: arrow functions, Mantine, no classes (boundaries from `react-error-boundary`). Tasks T-01…T-09 are marked `[x]`, each has its own commit.

## Previous findings
—

## New findings
1. [minor] apps/api/src/auth/auth.decorators.ts:28: T-05 (0905872) accidentally changed the formatting of a line unrelated to the feature: `export const SellerForbids =(options` instead of `= (options`. Fix: put the space after `=` back.
   - Fixed: the space is back, the line matches `main`.
2. [minor] apps/api/src/error-tracking/error-tracking.int.test.ts: the Definition of done in T-03 requires an integration test where a `500` from a real route gives an event with `route` `POST /api/sales`. There is no such test. AC-1 is covered only by an HTTP test through Nest with a test controller (report-exceptions.filter.http.test.ts:48), so the criterion itself is checked, but T-03 is marked done without this DoD item. Fix: add an int test with a replaced Prisma failure on the real `SalesController`, or honestly narrow the DoD in tasks.md.
   - Won't fix (owner, 2026-12-07): AC-1 is checked by an HTTP test through Nest and live in T-09 (a 500 from `GET /api/receipts/:id` reached GlitchTip with the `route` tag).
3. [minor] docker-compose.prod.yml:43, :69: the `crm-errors` network has `external: true`. If it does not exist on the server, the deploy fails completely, even with an empty `ERROR_TRACKING_DSN`, so the rollback from ADR 0006 ("Clear `ERROR_TRACKING_DSN`… the CRM works as before") works only while the network exists. Also, T-09 leaves the delivery of the GlitchTip webhook → `crm-api` unchecked. Fix: before the merge make sure `docker network create crm-errors` was run in production, and after the deploy run "Send test notification"; in the ADR section Rolling back mention that the network is needed while it is in the compose file.
   - The `crm-errors` network was created on the server on 2026-12-07; GlitchTip is in it with the alias `glitchtip`. The Rolling back section of ADR 0006 now says the network is needed while it is in the compose file. "Send test notification" after the deploy is in the PR checklist.

## Checks
npm run typecheck: ok · npm test: 1821 passed (92 + 2 + 103 files; 1151 + 15 + 655 tests) · npm run test:int -w api: 166 passed (14 files) · npm run test:e2e: not run in this review

## Verdict: approve
