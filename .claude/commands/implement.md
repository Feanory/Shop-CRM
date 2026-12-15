---
description: Pipeline step 4. Implement one task or a range of tasks from tasks.md with TDD — test-writer makes it red, implementer makes it green, refactorer cleans up — one commit per task.
argument-hint: <slug> [T-xx | T-xx..T-yy]
---

# /implement

Arguments: `$ARGUMENTS` — the feature slug, then optionally:
- one task id (`T-04`);
- a range (`T-04..T-09`): do the tasks in order, one after another, without waiting for the owner between them;
- nothing: take the first task not marked done whose dependencies are done.

One task = one commit, always, also inside a range. You coordinate; the subagents write the tests and the code.

## Per task
1. Check the branch is `feature/<slug>` (or the worktree branch you were given) and the working tree is clean (ask if not). Read the task in `docs/features/<slug>/tasks.md`; check its dependencies are marked done. Skip a task whose dependency is not done yet and say so.
2. **Red.** Run the `test-writer` subagent with the slug and task id. Then run the tests it reports yourself and confirm they fail for the reason it says. If any test passes already or fails for a wrong reason, send it back with the output.
3. **Green.** Run the `implementer` subagent with the slug, task id and the test-writer's notes. It cannot edit tests. When it finishes, run the task's tests yourself and confirm they pass.
   - If it reports a wrong test: read both sides against `spec.md`. If the test is wrong, send it back to `test-writer` with the reason, then rerun the implementer. If the spec is ambiguous, stop and ask the owner.
   - If it reports a new source file without a test: run `test-writer` for it only when the file has logic that no other test covers (see the test rules in `CLAUDE.md`), then confirm green again. Otherwise say why it needs none.
   - Tell both agents to run only their task's tests; you run the full checks in step 5.
4. **Refactor**, only when the task changed more than ~50 lines of source (`git diff --stat`, tests excluded): run the `refactorer` subagent with the changed files. For smaller changes read the diff yourself; if it already follows `CLAUDE.md`, skip the step and say so.
5. **Checks.** Run `npm run format` (Prettier; CI fails on unformatted code), then `npm run typecheck` and `npm test`. If the task touched `apps/api` data access, migrations or a `*.module.ts`, also `npm run test:int -w api` (needs Docker): unit tests never boot Nest modules, so an import cycle shows up only there. Everything must be green. A test that fails once and passes on a rerun is flaky: find the cause and fix it before the commit, do not just rerun.
6. **Commit.** Mark the task `[x]` in `tasks.md`. Stage only the task's files and `tasks.md` (never `git add -A`; never `package-lock.json` unless the task added a dependency). Commit with:
   ```
   <slug> T-xx: <task title in English>

   Closes: AC-1, AC-2
   ```
   Do not push.

Tiny tasks (a stub or a few lines, like a new method that only returns a constant) may share one test-writer and one implementer run with the next task in the range, as long as each task still gets its own commit.

## When to stop a range early
Stop and ask the owner when: the spec or contracts are ambiguous; a test and the spec disagree and you cannot tell which is right; checks stay red after one round of fixes; or a task needs a file outside its list in a way that changes the design. Otherwise keep going and report at the end.

## Stop condition
For every task: the new tests were red before the code and are green after; typecheck and all tests are green; one commit exists for the task.

## Handoff
```
## Handoff
Зроблено: T-xx (<short sha>), T-yy (<short sha>) ... Тести: N нових. Лишилось задач: N.
Пропущено / зупинено: <task and reason, or "—">
Далі: /implement <slug> T-zz.. | /crm-review <slug> (коли задачі скінчились)
```
