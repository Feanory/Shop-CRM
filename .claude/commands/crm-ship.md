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
1. Run `npm run typecheck`, `npm test`, `npm run test:int -w api`, `npm run test:hooks`, and the e2e suite if the feature has one. All green, or stop and report.
2. Ask the owner to walk through the feature by hand on the dev stand (`npm run dev`) and confirm it works. Do not continue without that confirmation. Note what they checked.
3. Add an entry to `CHANGELOG.md` under `## Unreleased` (create the file with that heading if missing): one line per user-visible change, in Ukrainian, plus the slug. Commit it (`<slug>: changelog`).
4. Push the branch and open a PR to `main` with `gh pr create`. Title: the feature name in English. Body:
   - what the feature does (2–3 sentences) and a link to `docs/features/$ARGUMENTS/spec.md`;
   - the criteria table from the last `review.md` iteration (criterion, code, test);
   - the check results from step 1 and what the owner checked by hand;
   - the path from triage (fast / easy / hard) and links to the ADR and contracts if any.
5. Do not merge. After the owner merges, CI runs on `main` and the `Promote to production` job moves the `production` branch, which Coolify deploys.

## Stop condition
CI is green on the PR and the feature was checked by hand.

## Handoff
```
## Handoff
PR: <url>. Після злиття CI сам викотить у прод.
```
