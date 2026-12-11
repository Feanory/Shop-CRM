# Retro: Error tracking with GlitchTip

Hard path: a new external integration (GlitchTip, Telegram). The first feature where part of the work is a new service on the server, not only CRM code.

## Numbers
- Documents: spec (25 AC), contracts, ux-flow, ADR 0006, tasks, test-plan, one review iteration.
- 9 tasks (8 automated + manual T-09), 15 commits in PR #24, 76 files, +4781 / −63 lines.
- Tests: 229 new (unit, integration on Postgres, pages, e2e without GlitchTip).
- Less than a day from triage to merge (2026-12-07 18:51 → 2026-12-08 09:42).

## What worked
- **Parallel tasks.** T-06 (web) ran in parallel with the API tasks (T-02…T-05), as `tasks.md` planned. Each task still got its own commit.
- **Review passed first time.** The reviewer approved with three minor findings. One was a space accidentally removed in `auth.decorators.ts`, which neither the tests nor typecheck noticed.
- **The live check T-09 was a task of its own.** It found a mismatch no mock could catch: GlitchTip 7 drops `user.role`. Fixed with TDD before the review: the role now also goes as the `role` tag.
- **Secrets never passed through the agent.** The agent did not read `.env` and did not know the secrets. To check the webhook, the owner ran a command the agent prepared in their own terminal. In production the agent compared the secret by hash only.
- **Checking after the merge.** The agent itself checked CI on `main`, the `production` branch, the containers and the API → GlitchTip connection, instead of assuming "Coolify deployed".

## What got in the way

| # | Problem | Effect | Change |
|---|---|---|---|
| 1 | The contracts described the `crm-errors` network in words but gave no ready compose for GlitchTip in Coolify | Three rounds: "Database Name is required", `GLITCHTIP_DOMAIN` "Derived in Compose", the first deploy without ports and network | `/design`: when a feature adds a service on the server, contracts carry a ready-to-paste compose and a step-by-step checklist for the owner |
| 2 | Assumptions about GlitchTip (which fields it keeps) were checked only against GlitchTip's source code | The `user.role` mismatch surfaced only in T-09, after every other task | `/design`: a list of assumptions about the external service and how each was checked; unchecked ones go to an early live-check task. `/tasks`: put that task as early as possible |
| 3 | The webhook secret: first generated in the wrong format, then copied with the `%` zsh prints after a line without a newline | The first "Send test notification" after the merge did not arrive; the cause was found by comparing the stored URL with `ERROR_ALERT_SECRET` by hash | `/crm-ship`: the "Before deploying" block gives the exact generation command ending with a newline, the full URL template to paste, and a warning about `%` |
| 4 | The webhook URL in GlitchTip said `https://crm-api:3000` instead of `http://` | The same first notification; the error was visible only in GlitchTip's settings | `/crm-ship`, step 6: when an integration's settings are stored in another service, read them on the server (secrets by hash only), compare with the contract and ask the owner to send a test message |
| 5 | The first e2e run timed out after 9.7 min: the Mac went to sleep | An extra run and an explanation in the PR | `/crm-ship`, step 1: on macOS run the long suites under `caffeinate -i` |

## No change
- **The removed space in `auth.decorators.ts`.** The rule "do not touch lines outside the task" is already in `implementer` (`owner-seller-auth` retro, item 3), and the reviewer caught it. A formatter (Prettier) in CI is a separate decision; add it to the backlog.
- **The API logs nothing about the alerts webhook:** neither a successful send nor a wrong secret. Because of that, items 3–4 were diagnosed through GlitchTip's database, not the API log. This is a code change, not a pipeline one: a separate small task (fast).
- **A manual Redeploy at 09:57 wiped the API log** in the middle of the check. Coolify logs live until the next deploy; for errors, that is exactly what this feature solves.
