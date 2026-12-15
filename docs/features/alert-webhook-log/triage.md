# Triage: Error alert webhook log

Date: 2026-12-12 · Branch: `feature/alert-webhook-log`

## Task
The webhook `POST /api/errors/alerts/:secret` (GlitchTip → API → Telegram) writes nothing to the log when the secret is wrong or when an alert is delivered. Because of that, during error-tracking the webhook address problems had to be traced through the GlitchTip database instead of the API log (error-tracking retro, "No change"). Two log lines are needed: one for a rejected request (without the secret itself) and one for a delivered alert.

## What it touches (from scout)
- `apps/api/src/error-tracking/alerts.controller.ts:30-33` — wrong or empty secret: `NotFoundException` with nothing in the log.
- `apps/api/src/error-tracking/alerts.controller.ts:38` — the `sendTelegramAlert(...)` call.
- `apps/api/src/error-tracking/telegram-alerts.ts:2-20` — `sendTelegramAlert` logs failures only (`:15` HTTP not OK, `:18` request failed).
- `apps/api/src/error-tracking/error-tracking.module.ts:37` — `ALERTS_LOG` wraps `logger.log`.
- Tests: `alerts.controller.test.ts:118-125` (wrong secret → 404, log not checked), `:67-82` (success, log not checked); `telegram-alerts.test.ts:99-103` "does not log on success" — will change.

## Path: fast
Reason: a small change in 2 code files without a contract change: the route, statuses and response bodies stay the same, only log lines are added.

## Handoff
Next: /implement alert-webhook-log T-01
