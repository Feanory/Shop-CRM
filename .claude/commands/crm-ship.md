---
description: Pipeline step 6. After an approved review, run every check, update CHANGELOG.md, push and open a PR whose description carries the evidence.
argument-hint: <slug>
---

# /crm-ship

Feature: `$ARGUMENTS`

Named `crm-ship` so it does not clash with the built-in `/ship`.

## Preconditions (stop if any fails)
- The latest iteration in `docs/features/$ARGUMENTS/review.md` says `approve`.
- The branch is `feature/$ARGUMENTS` and the working tree is clean.

## Steps
1. Run `npm run typecheck`, `npm test`, `npm run test:int -w api`, `npm run test:hooks`, and the e2e suite if the feature has one. All green, or stop and report. On macOS run the long suites under `caffeinate -i` so the Mac does not sleep mid-run.
2. Prepare the dev stand before the owner walks through the feature:
   - if the branch adds migrations (`git diff --name-only origin/main...HEAD -- apps/api/prisma/migrations`), apply them with `npm run db:migrate`;
   - list every new env var from `.env.example` and `contracts.md` with its format rules (length, allowed characters) and ask the owner to add them to `.env`;
   - give the owner a short checklist built from the spec's main flow. Name the data the flow needs (an active supplier, a product to match) and check the dev database has it; if not, tell the owner what to create first.
   Then ask the owner to walk through the feature by hand (`npm run dev`) and confirm it works. Do not continue without that confirmation. Note what they checked.
3. Add an entry to `CHANGELOG.md` under `## Unreleased` (create the file with that heading if missing): one line per user-visible change, in Ukrainian, plus the slug. Commit it (`<slug>: changelog`).
4. Push the branch and open a PR to `main` with `gh pr create`. Title: the feature name in English. Body:
   - what the feature does (2–3 sentences) and a link to `docs/features/$ARGUMENTS/spec.md`;
   - the criteria table from the last `review.md` iteration (criterion, code, test);
   - the check results from step 1 and what the owner checked by hand;
   - the path from triage (fast / easy / hard) and links to the ADR and contracts if any;
   - a "Before deploying" block when the feature adds env vars or a migration: what to set in Coolify (with format rules) and what the migration does to existing rows. For a generated secret give the exact command, ending with a newline (`openssl rand ... ; echo`), and warn that zsh shows `%` after output without one, which must not be copied. For a value pasted into another service (a webhook URL), give the full template with scheme, host and port.
5. Do not merge. After the owner merges, CI runs on `main` and the `Promote to production` job moves the `production` branch, which Coolify deploys.
6. After the merge, check the deploy instead of assuming it: CI on `main` is green, `production` points at the merge commit, and on the server (`ssh denys@server`) the app's containers were recreated and the API log says it started. If Coolify did not redeploy, tell the owner.
   When the feature's settings live in another service (a webhook URL in GlitchTip, a bot), read them on the server and compare them with `contracts.md`; compare secrets only by hash, never print them. Then ask the owner to send a test message through the whole path and confirm it arrived.

## Stop condition
CI is green on the PR and the feature was checked by hand.

## Handoff
```
## Handoff
PR: <url>. After the merge: check that CI on main is green and Coolify recreated the containers.
```
