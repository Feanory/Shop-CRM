# Error tracking in GlitchTip

## Problem and audience
The owner learns about a failure only when a seller complains or when they read the log over SSH themselves. The API log disappears on every deploy. Errors in the seller's browser are not visible at all, and when a page crashes, the seller sees a blank white screen.

## Goals / Out of scope
- Goal: unhandled API and browser errors and failed fiscalization reach our own GlitchTip on the store's server, without personal data.
- Goal: the owner learns about a new error in Telegram.
- Goal: instead of a white screen the seller sees a clear message in the section that crashed.
- Out of scope:
  - performance tracing and session replay;
  - source maps;
  - uptime monitoring (Uptime Kuma does that);
  - installing GlitchTip and the Telegram bot (the owner does it);
  - errors of the MCP server and of the import scripts.

## Owner's decisions (2026-12-07)
- Failures are unhandled API errors (5xx responses), browser errors outside API requests and AI tool errors. A failed receipt fiscalization is a warning. Gemini failures and 4xx responses are not sent.
- Errors from the login screen are accepted. The intake route is behind nginx basic auth anyway.
- Alerts: GlitchTip sends a webhook to the CRM, the CRM forwards it to the owner's Telegram bot.
- GlitchTip opens only through Tailscale, like Coolify. It has no public page.
- All failed fiscalizations are one issue in GlitchTip. GlitchTip sends a message once per issue (this is how it works): later failures are visible there in the counter, but there will be no new Telegram message.
- After an unhandled background error the API process exits, as now, and Docker restarts it.
- When a section crashes, the message replaces only that section. The menu and the other sections work.
- Production only: without GlitchTip settings (dev, tests, CI) nothing is sent.
- Events are kept for 90 days; this is a setting of GlitchTip itself.

## User stories
- As the owner, I see every new error in Telegram and open it in GlitchTip, so that I fix it before a seller complains.
- As a seller, when a section crashes, I see what to do and can keep working in the other sections.

## Acceptance criteria

### API
- AC-1. Given GlitchTip is configured. When the request `POST /api/sales` fails with an unexpected error (for example, the database is unavailable). Then the response is the same as now (`500`), and GlitchTip gets an event with the error type and text (cleaned per AC-16), the method and the path template (`POST /api/sales`) and the stack.
- AC-2. Given the responses `400`, `401`, `403`, `404`, `413`, `429` (for example, 'Product "Мус Old" is archived' or a wrong password). Then there are no events in GlitchTip.
- AC-3. Given a sale is saved and the fiscalization of receipt #15 failed. Then the sale stays saved with the fiscal status "fiscalization failed", as now, and GlitchTip gets a warning with receipt number 15 and the error text. The same for a return: a warning with the return number.
- AC-3a. Given the fiscalization of receipts #15, #16 and #17 failed during one day. Then in GlitchTip it is one issue with three events, and the new-error webhook arrives once.
- AC-4. Given the Checkbox key is not set, and a sale gets the status "not fiscalized". Then there are no events.
- AC-5. Given Gemini returned any error (`429`, `503`, a bad key). Then there are no events.
- AC-6. Given an AI tool failed because of a CRM error (for example, the database is unavailable). Then GlitchTip gets an event with the tool name, without the arguments the model sent.
- AC-7. Given a rejected promise that nobody handled happened in the API background. Then the event reaches GlitchTip, and after that the process exits, as now.
- AC-7a. Given an error happened in the event intake route (AC-12) or in the alert webhook (AC-20). Then it is written to the log and not sent to GlitchTip, so that no loop appears.

### Browser
- AC-8. Given an error happened while rendering the "Reports" section. Then instead of the section the seller sees "Something went wrong. We already know about it." and a "Reopen" button, which shows the section again without a page reload. The menu and the other sections work. GlitchTip gets an event with the error type and text and the section name ("reports").
- AC-8a. Given an error happened outside a section: in the shell (menu, header), on the login screen or while the user is loading. Then the same message replaces the whole page, with a "Reload page" button that reloads the page. The event reaches GlitchTip.
- AC-9. Given an unhandled error or a rejected promise happened in the browser and it is not an API request error. Then the event reaches GlitchTip, and the screen stays as it is.
- AC-10. Given an API request error: a `4xx` or `5xx` response or an unreachable server. Then the browser does not send it to GlitchTip, even if nobody handled it. The API itself records `5xx` failures.
- AC-11. Given the seller has not signed in yet. When an error happens on the login screen. Then the event reaches GlitchTip in the same way.

### Intake route
- AC-12. Given the browser sends an event. Then it goes to the address of the CRM itself (behind the same basic auth), and the API forwards it to GlitchTip over the server's internal network.
- AC-13. Given an intake request larger than 200 KB. Then the response is `413`, nothing is forwarded.
- AC-14. Given 60 events have already been forwarded during the current minute (by the server clock), from all browsers together. When the next one arrives. Then the response is `429`, it is not forwarded. Intake resumes when a new minute starts. Rejected requests do not use up the limit.
- AC-15. Given an event addressed to something other than the CRM project in GlitchTip (another host or project). Then the response is `400`, nothing is forwarded.
- AC-15a. Given GlitchTip is not configured or does not respond. Then the intake route answers `204`, the event is dropped, and the browser shows no errors.

### Personal data
- AC-16. Given the error text contains a phone number ("+380671234567", "380671234567" or "0671234567") or an email. Then the event has «[прибрано]» ("removed") in their place, and the rest of the text stays. The same for browser events.
- AC-17. Given any API event. Then it contains no request body, no query string after "?", no cookie, no `X-Api-Token` and `Authorization` headers, no IP address. This covers all routes, including sales, suppliers, users, passwords and questions to AI.
- AC-18. Given an API event. Then about the person who made the request it has only: the user's id and role; "mcp" for a request with the MCP token; nothing for a request without a login.
- AC-19. Given a seller typed a phone number, a password or a question to AI into the fields. When an error happens in the browser. Then the event has no field values. It has only the user's id and role, if they are signed in.

### Telegram alerts
- AC-20. Given GlitchTip sends a webhook about a new error "TypeError: x is undefined". Then the owner gets a Telegram message with the error title and a link to it in GlitchTip. The link opens through Tailscale. The webhook goes from GlitchTip to the API over the server's internal network, not through nginx, and the route checks only the secret.
- AC-21. Given the webhook came without the correct secret. Then the response is `404`, nothing is sent to Telegram.
- AC-22. Given Telegram is unavailable or the bot token is wrong. Then the CRM writes a line to the log and does not create a new GlitchTip event about it.
- AC-23. Given the Telegram bot is not configured. Then the webhook is accepted without an error, and the log gets a line that alerts are off.

### Without settings and during failures
- AC-24. Given the GlitchTip address is not set (dev, tests, CI). Then the API starts as usual, forwards nothing, and at startup the log gets one line "Error tracking is off". The browser may send events to the intake route, and it answers per AC-15a.
- AC-25. Given GlitchTip does not respond. Then a sale goes through in the same way, without errors and without waiting for GlitchTip, and the seller notices nothing.

## Non-functional requirements
- Sending events does not delay the API response: it happens in the background.
- Events are marked with the build version (commit) if Coolify passes it, to see after which deploy an error appeared.
- Secrets (the address with the project key, the bot token, the webhook secret) live only in environment variables on the server. The repository is public.
- Automated tests call neither GlitchTip nor Telegram.

## Setup outside the code (owner)
- Install GlitchTip in Coolify, create a CRM project, set retention to 90 days, add the GlitchTip database to the backups.
- Create a Telegram bot and find out the id of their chat.
- In GlitchTip add a webhook recipient with the internal API address (not the public CRM address) and the secret. /design will give the exact address.

## Open questions
- None.

## Handoff
ACs: 29. Open questions: 0. Next: /design error-tracking.
