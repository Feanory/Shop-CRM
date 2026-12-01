---
description: Pipeline step 5. Review the feature branch in a clean context with the reviewer subagent; it writes the next iteration of review.md with evidence for every criterion.
argument-hint: <slug>
---

# /crm-review

Feature: `$ARGUMENTS`

Named `crm-review` so it does not clash with the built-in `/code-review`. That one hunts for general bugs in a diff; this one checks the diff against the feature's own spec and contracts.

## Steps
1. Make sure every task in `docs/features/$ARGUMENTS/tasks.md` is marked done and the working tree is clean. If not, say what is missing and stop. Run `git fetch origin` so the reviewer diffs against an up-to-date `origin/main`.
2. Run the `reviewer` subagent with the slug. Do not give it your own summary of the work: it must judge from the files and the diff alone.
3. Read the new iteration it appended to `review.md` and report the verdict and findings to the owner.
4. If the verdict is `changes requested`:
   - For each finding, propose the fix as a new task `T-xx (review N.M)` in `tasks.md`, and ask the owner which to do and which to close as "won't fix" (record that in `review.md` under the finding).
   - Fixes go through `/implement`, then run `/crm-review` again. Commit the `review.md` update with the fix tasks.
5. If the verdict is `approve`, commit `review.md` (`<slug>: review iteration N, approve`).

## Stop condition
Every acceptance criterion has code and a test, and the latest iteration says `approve`.

## Handoff
```
## Handoff
Ітерація N: approve | changes requested (відкритих зауважень: N).
Далі: /crm-ship $ARGUMENTS | /implement $ARGUMENTS T-xx
```
