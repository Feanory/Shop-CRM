# Review: Error alert webhook log

<!-- the reviewer appends each new iteration at the bottom; earlier ones do not change -->

## Iteration 1 (2026-12-12, 49271f8)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/api/src/error-tracking/alerts.controller.ts:32 | apps/api/src/error-tracking/alerts.controller.test.ts:127 | ok |
| AC-2 | apps/api/src/error-tracking/telegram-alerts.ts:49-50 | apps/api/src/error-tracking/telegram-alerts.test.ts:99 | ok |
| Failures and "Telegram alerts are off" unchanged | apps/api/src/error-tracking/telegram-alerts.ts:52,55; apps/api/src/error-tracking/alerts.controller.ts:36 | apps/api/src/error-tracking/telegram-alerts.test.ts:112,123,135,145 | ok |
| Through `ALERTS_LOG`, in English | apps/api/src/error-tracking/alerts.controller.ts:23,32 | apps/api/src/error-tracking/alerts.controller.test.ts:41,136 | ok |

T-01 checklist: the lines contain no secret, token or text (checked by the tests above); the route, statuses and bodies did not change (the diff touches only the `log` call); `@Public()` and `@SkipCsrf()` are in place (alerts.controller.ts:26-27). T-01 is marked `[x]`, separate commit 49271f8.

## Previous findings
—

## New findings
1. [minor] apps/api/src/error-tracking/alerts.controller.ts:31-32 When `ERROR_ALERT_SECRET` is not set (`config.secret === ''`), every request is also logged as "Alert rejected: wrong secret". This can point the search at the webhook address, although the real cause is an unset environment variable on the server; AC-1 describes only the case when the secret is set, so this is not a violation. Fix: write a separate line for an empty secret (for example "Alert rejected: secret is not configured") or leave it as is on purpose.
   - Owner: fix it, task T-02 (review 1.1).

## Checks
npm run typecheck: ok · npm test: 2256 passed (1408 + 15 + 833) · npm run test:int -w api: 220 passed

## Verdict: approve

## Iteration 2 (2026-12-12, 560bb0a)
| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | apps/api/src/error-tracking/alerts.controller.ts:35-36 | apps/api/src/error-tracking/alerts.controller.test.ts:127 | ok |
| AC-2 | apps/api/src/error-tracking/telegram-alerts.ts:49-50 | apps/api/src/error-tracking/telegram-alerts.test.ts:99 | ok |
| AC-3 | apps/api/src/error-tracking/alerts.controller.ts:31-33 | apps/api/src/error-tracking/alerts.controller.test.ts:187 | ok |
| Failures and "Telegram alerts are off" unchanged | apps/api/src/error-tracking/telegram-alerts.ts:52,55; apps/api/src/error-tracking/alerts.controller.ts:40 | apps/api/src/error-tracking/telegram-alerts.test.ts:112,123,135,145; apps/api/src/error-tracking/alerts.controller.test.ts:201 | ok |
| Through `ALERTS_LOG`, in English | apps/api/src/error-tracking/alerts.controller.ts:23,32,36 | apps/api/src/error-tracking/alerts.controller.test.ts:41,196 | ok |

T-02 checklist: the "not set" line does not contain the sent value (test :197), there is no "wrong secret" line (:198); status 404 and no Telegram call are checked (:193-194); the route, `@Public()` and `@SkipCsrf()` did not change (alerts.controller.ts:26-28). The empty secret is checked before `sameSecret`, so the response for an empty secret is the same as before (AC-21, test :178, green). T-01 and T-02 are marked `[x]`; separate code commits: 49271f8 (T-01), 560bb0a (T-02).

## Previous findings
- [1.1] fixed: a separate branch for `config.secret === ''` with the line "Alert rejected: ERROR_ALERT_SECRET is not set" (apps/api/src/error-tracking/alerts.controller.ts:31-33); the test apps/api/src/error-tracking/alerts.controller.test.ts:187 checks that there is one line and that the sent value and "wrong secret" are absent.

## New findings
—

## Checks
npm run typecheck: ok · npm test: 2257 passed (1409 + 15 + 833) · npm run test:int -w api: 220 passed

## Verdict: approve
