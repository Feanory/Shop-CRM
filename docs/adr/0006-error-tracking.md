# ADR 0006: Error tracking

- **Status:** accepted (contracts approved by the owner 2026-12-07)
- **Date:** 2026-12-07
- **Feature:** [docs/features/error-tracking](../features/error-tracking/spec.md)

## Context
Errors are only visible in container logs that disappear on every deploy, and browser errors are not visible at all. The store's data includes customer phone numbers. The server already runs Coolify, Uptime Kuma and Beszel, has 16 GB RAM, and loses power on a schedule, so anything on it shares its outages.

## Options
1. **Where events go.** Sentry SaaS, Bugsnag, LogRocket or Datadog (hosted, personal data leaves the server), or self-hosted Sentry (needs about 16 GB RAM), or self-hosted GlitchTip (Sentry-compatible, about 512 MB).
2. **Server SDK.** `@sentry/nestjs` / `@sentry/node` (auto-instrumentation through OpenTelemetry, about 11 MB of code, captures requests by default), or a small reporter on `@sentry/core` that sends only what we build.
3. **How the browser reaches it.** A public GlitchTip address, or a tunnel through the CRM API.
4. **Alerts.** GlitchTip email (needs SMTP), or its generic webhook relayed by the CRM to Telegram.

## Decision
- **GlitchTip on the same server**, UI only over Tailscale. If the server is down there is nothing to report anyway.
- **Own reporter on `@sentry/core`** with a small Node stack parser. We decide what goes into every event, and no request data leaves by accident.
- **Tunnel:**
  - The browser posts to `/api/errors/envelope` with a placeholder DSN. The API checks it, cleans the event, swaps in the real DSN and forwards it.
  - No new public address and no runtime config in the web build.
  - The API and GlitchTip talk over a dedicated Docker network `crm-errors` with stable aliases, because Coolify container names change on every deploy.
- **Telegram through the CRM:**
  - GlitchTip's webhook has no signature, so a long secret is part of the URL.
  - The CRM never reports its own failures from these routes, so there can be no loop.

## Consequences
- We maintain the stack parser and the event format ourselves (small, covered by tests).
- GlitchTip notifies once per issue. A repeat of the same failure, such as a second fiscal outage, shows in its counter but sends no second Telegram message.
- Source maps are not uploaded, so browser stack traces show minified code. The error type, message and section are still there.
- The owner installs and backs up GlitchTip, creates the network, and keeps GlitchTip up to date.

## Rolling back
Clear `ERROR_TRACKING_DSN`: nothing is sent, the intake route answers `204`, and the CRM works as before. The `crm-errors` network is external: while the compose file lists it, it must exist on the server (`docker network create crm-errors`), or the deploy fails even with tracking off. Remove the `crm-errors` network from the compose file if GlitchTip is removed.
