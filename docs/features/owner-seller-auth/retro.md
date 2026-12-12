# Retro: Owner / seller authorization

The second feature through the pipeline (the first was `sale-returns`). Hard path: a migration and an authentication change.

## Numbers
- Documents: spec (42 AC), contracts, ux-flow, ADR 0003, tasks, test-plan, two review iterations.
- 27 tasks (25 planned + 2 from the review), 34 commits in PR #16, 155 files, +8667 / −230 lines.
- Tests: ~425 new (unit, integration on Postgres, pages, e2e). Every task went "red → green".
- After the merge, three more PRs caused by this feature: #17 (MCP behind basic auth), #18 (the `production` ruleset), #19 (Semgrep).

## What worked
- **The reviewer in a clean context found a real hole.** The MCP token could reach `/api/USERS`: the guard compared the path case-sensitively, while Express routes case-insensitively. Neither the tests nor the author noticed. Fixed in T-26: blocking by the controller decorator, not by the path.
- **Task ranges with parallel agents.** Tasks with separate files ran in parallel, each with its own commit. A usage limit in the middle of a range broke nothing: work went on from the next task.
- **The spec interview.** A few batches of questions with suggested answers settled every decision before the code. The spec did not change during implementation.
- **Integration tests on real Postgres** caught what a mock would not show: P2002 under the pg adapter has a different shape, and Decimal serializes as `"50"`, not `"50.00"`.

## What got in the way

| # | Problem | Effect | Change |
|---|---|---|---|
| 1 | The `block-test-edits` hook blocked a command if it contained both a write and a test path anywhere, even in different parts (`cat > a.ts <<EOF … && vitest run a.test.ts`) | Many needless retries in `implementer`; one agent got around the block with a script that edited files (it did not touch tests) | The hook checks each part of the command separately (`&&`, `;`, `\|`, newline) and does not treat `=>` as a redirect. `implementer` changes files only through `Edit`/`Write` and reports a false positive of the hook instead of getting around it |
| 2 | `test-writer` tagged tests with the wrong AC | Manual checking and sending back for a rewrite | `test-writer`: AC ids only from the task's "Closes" line, and only when the test checks that criterion's text |
| 3 | `implementer` reformatted files to double quotes | A needless diff; `refactorer` restored the style | `implementer`: keep the file's formatting and do not touch lines outside the task |
| 4 | The reviewer compared with a stale local `main` | The already merged `sale-returns` got into the diff | `reviewer` and `/crm-review`: `git fetch` and compare with `origin/main` |
| 5 | Manual check: the API did not start because the migration was not applied to the dev DB and `.env` lacked the new variables | An extra round of diagnosis | `/crm-ship`: apply migrations, list new variables with their format rules, give a checklist from the spec |
| 6 | Production: 502, because `OWNER_LOGIN` contained `@`, and the startup error said "variables are not set" | Production was down until the cause was found over SSH | `/design`: format rules for every variable and a separate message for each invalid case. `/crm-ship`: a "Before deploying" block in the PR |
| 7 | MCP could not reach production: nginx basic auth sits in front of the API. Neither spec nor contracts considered the production path | A separate PR #17 after the release | `/design`: a section on how each client (browser, MCP, CI) passes nginx and Funnel |
| 8 | After the merge we assumed Coolify had deployed, but the server ran old containers | A manual check and a manual Redeploy | `/crm-ship`: after the merge, check CI on `main`, the `production` branch and the containers on the server |

## No change
- `refactorer` only for diffs over ~50 lines: the rule already existed (`36c3fd6`) and worked as intended on small tasks.
- "₴" vs "грн" in the UI is a product question, not a pipeline one. Add it to the backlog.
- Coolify auto-deploy from the `production` branch is an infrastructure setting. Check Auto Deploy and the webhook in Coolify separately from the pipeline.
