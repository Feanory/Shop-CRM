# Tasks: Error alert webhook log

### [x] T-01 Log rejected alert requests and delivered alerts
Depends on: — · Closes: AC-1, AC-2
Files: apps/api/src/error-tracking/alerts.controller.ts, apps/api/src/error-tracking/telegram-alerts.ts and their tests
Context (copied, with its source):
- AC-1. Given `ERROR_ALERT_SECRET` is set. When a request arrives at `POST /api/errors/alerts/<another secret>`. Then the response stays as now — 404, nothing goes to Telegram; the API log gets one line "Alert rejected: wrong secret"; the line contains neither the sent nor the real secret.
- AC-2. Given the secret is correct, Telegram is configured and answers 200. When an alert arrives. Then the log gets one line "Telegram alert delivered"; the line contains neither the bot token nor the alert text.
- Failures (HTTP not OK, request failed) and "Telegram alerts are off" are logged as now.
- [triage.md] Log lines are in English, like the rest of the API log; through the same `ALERTS_LOG`.
Checklist: no secrets, token or alert data in the log · the route contract does not change · `@Public()` stays
Definition of done: `alerts.controller.test.ts` checks the line for a wrong secret (and that it does not contain the secret); `telegram-alerts.test.ts` checks the delivery line instead of "does not log on success".

### [x] T-02 (review 1.1) Separate log line when the alert secret is not set
Depends on: T-01 · Closes: AC-3
Files: apps/api/src/error-tracking/alerts.controller.ts and its test
Context (copied, with its source):
- [review.md, iteration 1, finding 1] An empty `ERROR_ALERT_SECRET` also gives "Alert rejected: wrong secret" and points the search in the wrong direction.
- AC-3. Given `ERROR_ALERT_SECRET` is not set (empty). When a request arrives at `POST /api/errors/alerts/<anything>`. Then the response stays as now — 404, nothing goes to Telegram; the log gets one line "Alert rejected: ERROR_ALERT_SECRET is not set", without the sent value; there is no "wrong secret" line.
Checklist: no secrets in the log · the route contract does not change
Definition of done: `alerts.controller.test.ts` checks the line for an empty secret; the AC-1 test stays green.

## Handoff
