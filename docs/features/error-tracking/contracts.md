# Contracts: Error tracking in GlitchTip

The decisions about GlitchTip and our own light reporter are in [ADR 0006](../../adr/0006-error-tracking.md).

## DB schema
No changes and no migration.

## How an event travels (AC-12, AC-20)
```
browser ──POST /api/errors/envelope──> nginx (basic auth) ──> API ──crm-errors network──> GlitchTip
API (its own errors) ─────────────────────────────────────crm-errors network──> GlitchTip
GlitchTip ──webhook──crm-errors network──> API /api/errors/alerts/<secret> ──HTTPS──> Telegram
```
- `crm-errors` is a separate Docker network on the server. The owner creates it once (`docker network create crm-errors`).
- In `docker-compose.prod.yml` the `api` service gets the networks `default` and `crm-errors` (the full form, with `aliases: [crm-api]` in `crm-errors`), and the top level gets `networks: { crm-errors: { external: true } }`. Without `default` the API would lose its connection to `db` and nginx. In GlitchTip (a Coolify service) the network is added in the same way, with the alias `glitchtip`.
- Aliases do not change between deploys, unlike container names.
- GlitchTip needs `GLITCHTIP_ALLOW_PRIVATE_IPS=true`, otherwise it does not send the webhook to an internal address.

## API

### `POST /api/errors/envelope` (AC-9, AC-11…AC-15a, AC-19, AC-24)
- `@Public()`. It passes the CSRF check as usual: the browser adds `X-Requested-With: crm`.
- The body is a Sentry envelope as text (`text/plain` or `application/x-sentry-envelope`), parsed only on this route, up to 200 KB.
- The first line is a header with `dsn`. It must equal `BROWSER_DSN = "https://crm@errors.invalid/1"`. The browser does not know the real DSN.
- The API checks the limit, keeps only the `event` items in the envelope, cleans them (AC-16, AC-19), puts in the real DSN and forwards `POST {ERROR_TRACKING_URL}/api/{projectId}/envelope/` with `X-Sentry-Auth`. It does not wait for the GlitchTip response.

The checks run in this order, and the first three always run, even when tracking is off:

| Case | Response | AC |
|---|---|---|
| 1. The body is larger than 200 KB | `413` | AC-13 |
| 2. Not an envelope, or another `dsn` | `400` | AC-15 |
| 3. The limit of 60 events per calendar minute (for the whole server) is used up | `429` | AC-14 |
| 4. Tracking is off: the event is dropped | `204` | AC-15a, AC-24 |
| 5. Accepted and forwarded (or GlitchTip did not respond) | `204` | AC-12, AC-15a |

The limit counts only the requests that reached step 3 and passed it.

Errors of the route itself are only written to the log (AC-7a).

### `POST /api/errors/alerts/:secret` (AC-20…AC-23)
- `@Public()` and the new `@SkipCsrf()`: GlitchTip cannot add headers.
- It is called only over the internal network: `http://crm-api:3000/api/errors/alerts/<ERROR_ALERT_SECRET>`.
- The secret is compared in constant time. Another secret, or `ERROR_ALERT_SECRET` not set → `404`.
- The body is the GlitchTip webhook: `{ "text", "attachments": [{ "title", "title_link", "text", "fields": [{ "title", "value" }] }] }`. One request can contain several issues.
- For the first 5 attachments one message `POST https://api.telegram.org/bot<TOKEN>/sendMessage` is sent, without `parse_mode` and with `disable_web_page_preview: true` (the text is Ukrainian; the first line means "New error in the CRM"):
  ```
  Нова помилка в CRM
  <title>
  <text>
  <title_link>
  ```
  Then «…і ще N» ("…and N more") if there are more.
- The response is always `200` after a correct secret, also when Telegram is unavailable (a log line without the token, AC-22) or not configured (the log line "Telegram alerts are off", AC-23).
- Errors of the route go only to the log (AC-7a).

## API reporter (`error-reporter`)
Our own class on `@sentry/core` 11 (`makeDsn`, `createEventEnvelope`, `serializeEnvelope`, `exceptionFromError`, `createStackParser`) and our own Node stack line parser. `@sentry/node` and OpenTelemetry are not used.
- `report(error, context)` and `warn(message, error, context)` do not wait for sending and never throw. Timeout 5 s, at most 20 events in the queue. GlitchTip is off → it does nothing.
- **An event contains:** `exception` (type, text after cleaning, stack frames), `level`, `environment: "production"`, `release` (from `SOURCE_COMMIT`, if present), the tags `route` (`POST /api/sales`, the template from `request.route.path`) and `section` or `tool` when needed, `user: { id, role }` or `{ id: "mcp" }`. GlitchTip 7 keeps only the standard fields in `user` (`id`, `username`, `email`, `ip_address`) and drops `role`, so the role is also in the `role` tag (checked in T-09).
- **An event never contains** (AC-17): the body, the query string, headers, cookies, the IP.
- **Cleaning (AC-16):**
  - in every string of the event `\+?380\d{9}`, standalone `0\d{9}` and emails are replaced with «[прибрано]» (the web has the same function);
  - Prisma errors (`name` starts with `PrismaClient`) are shortened, because the middle of the full text has the query arguments. What stays is the first non-empty line (where it was called, for example "Invalid `prisma.sale.create()` invocation"), the last non-empty line (the cause, for example "Can't reach database server at `db:5432`") and the code from `code` or `errorCode`, if there is one.

| Where | What | AC |
|---|---|---|
| Global exception filter (`APP_FILTER`, based on `BaseExceptionFilter`) | `report` for everything that is not an `HttpException` or has a status ≥ 500, except the `/api/errors/*` routes. The response to the client does not change. | AC-1, AC-2, AC-7a |
| `process.on('unhandledRejection' / 'uncaughtException')` in `main.ts` | the stack to the log through `Logger` (as Node prints it now), `report`, then wait for sending up to 2 s and `process.exit(1)` | AC-7, AC-24 |
| `sales.service.ts`, `sale-returns.service.ts` (`fiscalize`, catch) | `warn('Fiscalization failed', error, { kind: 'sale' \| 'return', number })`: the error text and stack in the event, `fingerprint: ['fiscalization-failed']` | AC-3, AC-3a |
| `fiscal.service.ts` SKIPPED, Gemini (`GeminiError`) | nothing | AC-4, AC-5 |
| `ai-tools.ts` (catch) | `report(error, { tool })`, without the arguments | AC-6 |

## Web
- `@sentry/browser` 11 with `dsn: BROWSER_DSN`, `tunnel: '/api/errors/envelope'`, `transportOptions.headers: { 'X-Requested-With': 'crm' }`.
- Only the integrations `globalHandlers`, `linkedErrors`, `dedupe`: no breadcrumbs, tracing or session replay. `sendDefaultPii: false`.
- `beforeSend`: drops `ApiError` (AC-10) and cleans the strings (AC-16).
- `request.ts` throws `ApiError` with a `status` field (`0` — the server is unreachable), so that API errors can be told from the others. The message text is the same.
- `setUser({ id, role })` and `setTag('role', role)` after login, `setUser(null)` and `setTag('role', undefined)` after logout (AC-18, AC-19). The `section` tag is the current section (AC-8).
- Error boundaries use `react-error-boundary` 6: there are no classes in our code. Details in [ux-flow.md](ux-flow.md).

## Shared types
None: the contracts are internal to each app.

## Environment variables (API)
All are optional. A wrong value writes a line to the log at startup and turns its part off, but **does not stop the API**.

| Variable | Format | Empty | Wrong |
|---|---|---|---|
| `ERROR_TRACKING_DSN` | the DSN from GlitchTip: `https://<key>@<host>/<projectId>` | tracking is off, log "Error tracking is off" (AC-24) | log "ERROR_TRACKING_DSN is not a valid DSN; error tracking is off" |
| `ERROR_TRACKING_URL` | the internal GlitchTip address, `http://glitchtip:8000` | tracking is off, the same log line | log "ERROR_TRACKING_URL is not a valid URL; error tracking is off" |
| `ERROR_ALERT_SECRET` | 32+ characters `A-Za-z0-9_-` | webhook → `404` | log "ERROR_ALERT_SECRET must be 32+ characters of A-Za-z0-9_-; alerts webhook is off" |
| `TELEGRAM_BOT_TOKEN` | `<digits>:<30+ characters A-Za-z0-9_->` | log "Telegram alerts are off" | log "TELEGRAM_BOT_TOKEN has a wrong format; Telegram alerts are off" |
| `TELEGRAM_CHAT_ID` | an integer, may have a minus | as for the token | log "TELEGRAM_CHAT_ID must be a number; Telegram alerts are off" |
| `SOURCE_COMMIT` | any string, passed by Coolify | no `release` | — |

The values never reach the logs. The new variables are added to `.env.example` and `docker-compose.prod.yml`. `e2e/stand.ts` sets them empty.

## Production path
- **Browser:** Funnel → nginx (basic auth) → `/api/errors/envelope`. The nginx body limit is 20 MB, the API limit is 200 KB.
- **API → GlitchTip and GlitchTip → API:** only the `crm-errors` network. GlitchTip has no public addresses, its interface is available through Tailscale.
- **API → Telegram:** outgoing HTTPS.
- **CI, tests:** without these variables. Tests replace `fetch` and call neither GlitchTip nor Telegram.

## AC coverage
| AC | Contract |
|---|---|
| AC-1, AC-2, AC-7a | global filter |
| AC-3, AC-3a, AC-4, AC-5, AC-6 | the "Where" table |
| AC-7 | `process.on` |
| AC-8, AC-8a | ux-flow |
| AC-9, AC-10, AC-11, AC-19 | web and `POST /api/errors/envelope` |
| AC-12…AC-15a, AC-24 | `POST /api/errors/envelope` |
| AC-16, AC-17, AC-18 | API reporter, cleaning |
| AC-20…AC-23 | `POST /api/errors/alerts/:secret` |
| AC-25 | `report` does not wait for sending |

## Handoff
Endpoints: 2 new. No migration. ADR 0006. Next: /tasks error-tracking.
