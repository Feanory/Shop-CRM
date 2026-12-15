---
description: Pipeline step 3. Cut the feature into atomic tasks (one commit each) in tasks.md and plan the tests in test-plan.md.
argument-hint: <slug>
---

# /tasks

Feature: `$ARGUMENTS`

## Steps
1. Read `docs/features/$ARGUMENTS/spec.md`, `contracts.md` and `ux-flow.md` if they exist, plus `CLAUDE.md` and `docs/architecture-map.md`.
2. Write `docs/features/$ARGUMENTS/tasks.md` from the template. Each task:
   - is one commit that leaves `main` working: typecheck and tests green after it;
   - is small enough for one agent run (roughly up to 5 source files plus their tests);
   - lists the AC ids it closes, the tasks it depends on, and the exact files it creates or changes;
   - copies the relevant context (the criteria text, the contract snippet) with its source, so the implementer does not need the whole spec;
   - has a checklist of project rules that apply (transaction + `StockMovement`, `Decimal`, layering, notify) and a definition of done that names the test that proves it.
   Typical order: shared types and migration → service and helpers → controller → web api module → components → page → e2e.
   If `contracts.md` lists external-service assumptions not yet checked on a running instance, add a live-check task right after the first task that can talk to that service, not at the end, so a wrong assumption is fixed before the code built on it.
3. Write `docs/features/$ARGUMENTS/test-plan.md`: for each AC, which level proves it (unit, integration on Postgres, web page test, e2e) and the edge cases. Hard path: at least one integration test per money or stock criterion and one e2e for the main flow. Plan each behaviour at one level only, the lowest that can prove it (test rules in `CLAUDE.md`).
4. Check coverage: every AC appears in at least one task and in the test plan. Report any AC that does not.

## Stop condition
Every acceptance criterion is covered by a task and a planned test.

## Handoff
```
## Handoff
Задач: N. Порядок: T-01 → T-02 → ...
Далі: /implement $ARGUMENTS T-01
```
