# Tasks: Error tracking in GlitchTip

Order: T-01 → T-02 → T-03, T-04, T-05 → T-06 → T-07 → T-08 → T-09.
- T-03, T-04 and T-05 need T-02 and do not depend on each other.
- T-06 (web) does not depend on the API and can go in parallel with T-02…T-05.
- **T-09 is a manual check with the real GlitchTip and Telegram**; it needs all the other tasks and the owner's setup.

After every task `npm run typecheck` and `npm test` are green; for T-03, T-04 and T-05 also `npm run test:int -w api`. No automated test calls GlitchTip or Telegram: `fetch` is replaced.

---

### [x] T-01 API: cleaning, Prisma messages, Node stack parser
Depends on: — · Closes: AC-16 (at the function level)
Files: new `apps/api/src/error-tracking/scrub.ts`, `prisma-message.ts`, `node-stack-parser.ts` with tests

Context (copied, with its source):
- [spec.md#AC-16] A phone number ("+380671234567", "380671234567", "0671234567") or an email in the text → «[прибрано]», the rest of the text stays.
- [contracts.md#Cleaning] Patterns `\+?380\d{9}`, standalone `0\d{9}`, email. For Prisma errors (`name` starts with `PrismaClient`) the first non-empty line, the last non-empty line and the code from `code` or `errorCode` stay.
- [contracts.md#API reporter] A Node stack line parser for `createStackParser` from `@sentry/core`: the formats `at fn (file:line:col)`, `at file:line:col`, `at async fn (...)`, `file://` paths.

Checklist: pure functions, no Nest dependencies · a 13-digit barcode is not touched.
Definition of done: unit tests for every pattern, for a barcode, for three kinds of Prisma errors (with `code`, with `errorCode`, without a code) and for every stack line format.

---

### [x] T-02 API: config and reporter
Depends on: T-01 · Closes: AC-17, AC-18, AC-24, AC-25
Files: new `apps/api/src/error-tracking/error-tracking-config.ts`, `error-reporter.ts` with tests, `error-tracking.module.ts`; `apps/api/src/app.module.ts`; `apps/api/package.json` and `package-lock.json` (`@sentry/core` 11)

Context (copied, with its source):
- [contracts.md#Environment variables] `ERROR_TRACKING_DSN`, `ERROR_TRACKING_URL`, `SOURCE_COMMIT`: formats, log texts, a wrong value does not stop the API. An empty DSN → "Error tracking is off".
- [contracts.md#API reporter] `report(error, context)` and `warn(message, error, context)` do not wait and do not throw; timeout 5 s; queue up to 20; what an event contains and what it never contains; `user`: `{ id, role }`, `{ id: "mcp" }` or nothing; `flush(ms)` for an emergency exit.
- [spec.md#AC-25] GlitchTip does not respond → the API response does not wait.

Checklist: variable values are not logged · `fetch` is passed in from outside · `@sentry/node` is not installed.
Definition of done: unit tests for the configuration (every row of the variables table) and for the reporter (envelope shape, address and `X-Sentry-Auth`, cleaning, no forbidden fields, queue, timeout, the off state).

---

### [x] T-03 API: what gets reported
Depends on: T-02 · Closes: AC-1, AC-2, AC-3, AC-3a, AC-4, AC-5, AC-6, AC-7, AC-7a
Files: new `apps/api/src/error-tracking/report-exceptions.filter.ts` with a test; `apps/api/src/main.ts`; `apps/api/src/sales/sales.service.ts`, `sale-returns.service.ts`, `apps/api/src/report-questions/ai-tools.ts` with tests; `apps/api/src/error-tracking/error-tracking.int.test.ts`

Context (copied, with its source):
- [contracts.md#the "Where" table] Global filter: everything that is not an `HttpException` or has a status ≥ 500, except `/api/errors/*`; the response to the client does not change. `process.on`: the stack to the log, `report`, `flush` up to 2 s, `process.exit(1)`. Fiscalization: `warn('Fiscalization failed', error, { kind, number })`, `fingerprint: ['fiscalization-failed']`. `ai-tools`: `report(error, { tool })` without arguments. SKIPPED and Gemini — nothing.
- [spec.md#AC-2] `400`, `401`, `403`, `404`, `413`, `429` → no events.

Checklist: a sale and its fiscalization behave as before · the `route` tag is the path template, not the real path with an id.
Definition of done: unit tests for the filter and the services; an integration test on Postgres: a failure after a sale gives one warning with the receipt number, and a `500` response from a real route gives an event with `route` `POST /api/sales`.

---

### [x] T-04 API: POST /api/errors/envelope
Depends on: T-02 · Closes: AC-12, AC-13, AC-14, AC-15, AC-15a (and the server part of AC-19, AC-24)
Files: new `apps/api/src/error-tracking/envelope.controller.ts`, `envelope-intake.ts`, `rate-limit.ts` with tests; `apps/api/src/main.ts` (text parsing only on this route); `apps/api/src/auth/access-matrix.test.ts`

Context (copied, with its source):
- [contracts.md#POST /api/errors/envelope] Order: `413` → `400` (not an envelope, or `dsn` ≠ `https://crm@errors.invalid/1`) → `429` (60 per calendar minute for the whole server; the limit counts only the requests that passed) → `204`. Only the `event` items stay, cleaned; the real DSN is put in; forwarding without waiting.
- [spec.md#AC-19] The event has no browser field values; only the id and the role.

Checklist: `@Public()`, CSRF as usual · errors of the route go only to the log · the time for the limit is passed in from outside.
Definition of done: unit tests for parsing, the checks and the limit (59, 60, 61; a new minute; rejected ones do not count); a controller test over HTTP through Nest for 413, 400, 429, 204.

---

### [x] T-05 API: alerts webhook to Telegram
Depends on: T-02 · Closes: AC-20, AC-21, AC-22, AC-23
Files: new `apps/api/src/error-tracking/alerts.controller.ts`, `telegram-alerts.ts`, `alerts-config.ts` with tests; `apps/api/src/auth/auth.decorators.ts`, `csrf.guard.ts` (`@SkipCsrf()`) with tests; `apps/api/src/auth/access-matrix.test.ts`; `.env.example`, `docker-compose.prod.yml` (the `crm-errors` network, variables), `e2e/stand.ts`

Context (copied, with its source):
- [contracts.md#POST /api/errors/alerts/:secret] The secret in constant time, otherwise `404`; the GlitchTip webhook format; the Telegram message text; the first 5 issues and «…і ще N»; always `200` after a correct secret.
- [contracts.md#Environment variables] `ERROR_ALERT_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`: formats and log texts.
- [contracts.md#How an event travels] The `crm-errors` network with `external: true`; `api` is in `default` and `crm-errors` with the alias `crm-api`.

Checklist: the bot token never reaches the log (it is in the Telegram address) · `@SkipCsrf()` works only where it is placed.
Definition of done: unit tests for the configuration, the message text and the controller (404, 200 with Telegram, without Telegram, Telegram failed); a CSRF guard test with and without `@SkipCsrf()`.

---

### [x] T-06 Web: browser errors
Depends on: — · Closes: AC-9, AC-10, AC-11, AC-19 (and the browser part of AC-16)
Files: new `apps/web/src/errors/errorTracking.ts`, `apps/web/src/utils/scrub.ts` with tests; `apps/web/src/api/request.ts` (`ApiError`) with a test; `apps/web/src/main.tsx`; `apps/web/package.json` and `package-lock.json` (`@sentry/browser` 11)

Context (copied, with its source):
- [contracts.md#Web] `dsn: BROWSER_DSN`, `tunnel: '/api/errors/envelope'`, the header `X-Requested-With: crm`; only `globalHandlers`, `linkedErrors`, `dedupe`; `sendDefaultPii: false`; `beforeSend` drops `ApiError` and cleans the strings; `ApiError` with `status` (`0` — the server is unreachable), the text is the same.
- [spec.md#AC-10] An API error is not sent, even if nobody handled it.

Checklist: the existing error messages do not change · the cleaning function gives the same results as in the API (the same test cases).
Definition of done: unit tests for `beforeSend` (ApiError, network, an ordinary error, cleaning) and `request.ts` (status, text, network).

---

### [x] T-07 Web: error screens, section and user
Depends on: T-06 · Closes: AC-8, AC-8a (and `section`, `user` for AC-19)
Files: new `apps/web/src/components/ErrorFallback.tsx` with a test; `apps/web/src/App.tsx`, `apps/web/src/main.tsx` with tests; `apps/web/package.json` and `package-lock.json` (`react-error-boundary` 6)

Context (copied, with its source):
- [ux-flow.md] A section boundary around `<main>` with the section as its key and a "Reopen" button (`resetErrorBoundary`); a root boundary around `App` with "Reload page". Texts "Something went wrong" and "We already know about it.". Switching the section resets the boundary.
- [contracts.md#Web] `setUser({ id, role })` after login, `setUser(null)` after logout; the `section` tag.

Checklist: no classes in our code · `notifyError` is not called for these errors.
Definition of done: a component test; `App` page tests: a section that throws shows the fallback while the menu works; "Reopen" shows it again; changing the section resets the fallback; a shell error gives the root fallback.

---

### [x] T-08 E2E: intake and webhook without GlitchTip
Depends on: T-04, T-05, T-07 · Closes: the main flow (AC-13, AC-15, AC-15a, AC-21, AC-24)
Files: new `e2e/error-tracking.spec.ts`

Context: a stand without the GlitchTip and Telegram variables. Through nginx and the real API:
- a correct envelope → `204`;
- 201 KB → `413`;
- a foreign `dsn` → `400`;
- the webhook with any secret → `404`;
- after login the page works and does not show the fallback.

Definition of done: `npm run test:e2e` — all specs are green.

---

### [x] T-09 Live check with GlitchTip and Telegram (manual)
Depends on: T-01…T-08 and the owner's setup · Closes: — (confirms the contract for AC-1, AC-3a, AC-12, AC-20)
Files: code and tests if needed, `contracts.md`

Context: the envelope format GlitchTip 7 accepts and the webhook were checked only against the GlitchTip code. The owner creates the `crm-errors` network, installs GlitchTip, the bot and the variables. Then from the dev stand (or a production stand before the merge) these are sent: an API error, a browser error, a GlitchTip test alert.
Definition of done: all three are visible in GlitchTip and Telegram; differences are fixed in the code, the tests and `contracts.md`.

Result (2026-12-07, dev stand → GlitchTip 7.0 on the server through the tailnet):
- Browser error: a `throw` on the page → `/api/errors/envelope` 204 → issue "Error: T-09 browser check", `mechanism: onerror`, `environment: production`, without a user (not signed in).
- API error: `GET /api/receipts/99999999999` → 500 → issue `PrismaClientKnownRequestError`; the text is shortened to the first and the last line and `(P2020)`; the tag `route: GET /api/receipts/:id`; `user: { id: "1" }`; `extra` is empty; no body, no cookie, no IP.
- Alert: a webhook in the GlitchTip format to `/api/errors/alerts/<secret>` → 200 → the message «Нова помилка в CRM / Error: T-09 Telegram check / T-09 / link» in Telegram.
- Difference: GlitchTip drops `user.role`. Fixed: the role is also in the `role` tag (API `buildTags`, web `setTrackedUser`), tests added, `contracts.md` updated.
- Left to check after the merge: the delivery of the webhook GlitchTip → `http://crm-api:3000` in the `crm-errors` network ("Send test notification").

## Handoff
Tasks: 9. Next: /implement error-tracking T-01..T-08.
