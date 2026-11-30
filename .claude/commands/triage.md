---
description: Pipeline step 0. Classify a task as fast, easy or hard and start its docs/features/<slug>/ folder.
argument-hint: <task description in any language>
---

# /triage

Task: $ARGUMENTS

Decide which path this task takes through the pipeline (see `docs/pipeline.md`) and write the decision down. Do not write code.

## Steps
1. If the description is too thin to judge, ask the owner up to three short questions first.
2. Use the `scout` subagent to find which files, Prisma models, routes and screens the task touches. Also ask it whether `docs/architecture-map.md` is stale; if it is, mention it in the Handoff.
3. Pick the path with these rules, first match wins:
   - **hard**: needs a new Prisma migration, OR changes how money is calculated (totals, discounts, cost, refunds), OR touches stock movements, OR adds or changes an external integration (Checkbox PRRO, Horoshop, Claude API), OR changes authentication or authorization.
   - **fast**: a fix or tweak with no new behaviour to specify: at most ~3 files, no contract change (routes, JSON shapes, props of shared components), no new screen.
   - **easy**: everything else (a new screen or endpoint, a report, a UI flow on existing data).
4. Pick a short English kebab-case slug (`sale-returns`, `low-stock-badge`). Create `docs/features/<slug>/triage.md` from `docs/features/_template/triage.md`.
5. Create the branch `feature/<slug>` from an up-to-date `main` (stop and ask if the working tree is dirty).
6. For the **fast** path, also create `tasks.md` from the template with a single task `T-01` that states the expected behaviour as one or two "Дано / Коли / Тоді" criteria inline, so `/implement` has something to test against.

## Handoff
End your reply with:
```
## Handoff
Шлях: fast | easy | hard. Причина: <one line, which rule matched>
Далі: /spec <slug>   (fast: /implement <slug> T-01)
```
