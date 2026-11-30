---
description: Pipeline step 4. Implement one task from tasks.md with TDD — test-writer makes it red, implementer makes it green, refactorer cleans up — then commit it.
argument-hint: <slug> [T-xx]
---

# /implement

Arguments: `$ARGUMENTS` (feature slug, optionally a task id; without one take the first task not marked done whose dependencies are done).

One run = one task = one commit. You coordinate; the subagents write the tests and the code.

## Steps
1. Check the branch is `feature/<slug>` and the working tree is clean (ask if not). Read the task in `docs/features/<slug>/tasks.md`; check its dependencies are marked done.
2. **Red.** Run the `test-writer` subagent with the slug and task id. Then run the tests it reports yourself and confirm they fail for the reason it says. If any test passes already or fails for a wrong reason, send it back with the output.
3. **Green.** Run the `implementer` subagent with the slug, task id and the test-writer's notes. It cannot edit tests. When it finishes, run the task's tests yourself and confirm they pass.
   - If it reports a wrong test: read both sides against `spec.md`. If the test is wrong, send it back to `test-writer` with the reason, then rerun the implementer. If the spec is ambiguous, ask the owner.
   - If it reports a new untested source file: run `test-writer` for that file, then confirm green again.
4. **Refactor.** Run the `refactorer` subagent with the changed files.
5. **Checks.** Run `npm run typecheck` and `npm test`. If the task touched `apps/api` data access, also `npm run test:int -w api` (needs Docker). Everything must be green.
6. **Commit.** Mark the task `[x]` in `tasks.md`. Stage only the task's files and `tasks.md` (never `git add -A`; never `package-lock.json` unless the task added a dependency). Commit with:
   ```
   <slug> T-xx: <task title in English>

   Closes: AC-1, AC-2
   ```
   Do not push.

## Stop condition
The new tests were red before the code and are green after; typecheck and all tests are green; one commit exists for the task.

## Handoff
```
## Handoff
T-xx зроблено (<short sha>). Тести: N нових. Лишилось задач: N.
Далі: /implement <slug> T-yy | /crm-review <slug> (коли задачі скінчились)
```
