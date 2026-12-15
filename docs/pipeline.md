# Development pipeline (Claude Code)

How a change goes from an idea to production. The pipeline lives in `.claude/` and is driven by
seven slash commands; each one reads files, writes one artifact into `docs/features/<slug>/`, and
ends with a `## Handoff` block that names the next command. Subagents isolate context: whoever
checks a piece of work did not see it being written.

## Paths

```mermaid
flowchart LR
  triage["/triage"] -->|fast| implement
  triage -->|easy| spec["/spec"]
  triage -->|hard| spec
  spec -->|easy| tasks["/tasks"]
  spec -->|hard| design["/design"]
  design --> tasks
  tasks --> implement["/implement<br/>one task = one commit"]
  implement -->|next task| implement
  implement --> review["/crm-review"]
  review -->|changes requested| implement
  review -->|approve| ship["/crm-ship"]
  ship --> pr[PR → main] --> ci[CI green] --> prod[production branch → Coolify]
```

`/triage` picks the path, first match wins:

| Path | When | Docs written |
|---|---|---|
| **hard** | new migration, money math, stock movements, external integration (PRRO, Horoshop, Claude API), auth | triage, spec, ux-flow, contracts, ADR, tasks, test-plan, review; integration tests for money/stock criteria, e2e for the main flow |
| **easy** | new screen, endpoint or report on existing data | triage, spec, tasks, test-plan, review |
| **fast** | small fix: up to ~3 files, no contract change | triage, tasks (one task with inline criteria), review |

## Commands

| Command | Reads | Writes | Stop condition |
|---|---|---|---|
| `/triage <task>` | task, code via `scout` | `triage.md`, branch `feature/<slug>` | path chosen with a reason |
| `/spec <slug>` | triage, code, owner interview | `spec.md` | `critic` clean, owner approved |
| `/design <slug>` | spec, architecture map, design system | `contracts.md`, `ux-flow.md`, ADR | owner approved contracts |
| `/tasks <slug>` | spec, contracts | `tasks.md`, `test-plan.md` | every AC covered by a task and a test |
| `/implement <slug> [T-xx \| T-xx..T-yy]` | one task or a range | tests, code, one commit per task | tests red before, green after |
| `/crm-review <slug>` | spec, contracts, diff | next iteration of `review.md` | every AC has code and a test, `approve` |
| `/crm-ship <slug>` | review, commits | `CHANGELOG.md`, PR | CI green, checked by hand |

`/crm-review` and `/crm-ship` carry a prefix so they do not clash with the built-in
`/code-review` and `/ship`.

## Subagents (`.claude/agents/`)

| Agent | Model | Role | Main rule |
|---|---|---|---|
| `critic` | Opus | finds contradictions and untestable criteria in spec and contracts | read-only |
| `test-writer` | Sonnet | writes tests from "Given / When / Then" criteria | tests must fail before the code exists; mocks only at process boundaries |
| `implementer` | Sonnet | writes code until the tests pass | cannot edit tests: blocked by `.claude/hooks/block-test-edits.mjs` |
| `refactorer` | Sonnet | brings code in line with `CLAUDE.md` and the architecture map | behaviour and tests unchanged |
| `reviewer` | Opus | checks the diff against spec and contracts, cites `file:line` | reads the previous `review.md` first; no invented remarks |
| `scout` | Haiku | locates files, models, routes; checks if the architecture map is stale | paths and lines only |

The test-edit hook is declared in the `implementer` frontmatter, so it applies only while that
subagent runs; normal sessions and `test-writer` can still edit tests. It blocks `Edit`/`Write`
on `*.test.*`, `*.spec.*` and `src/test/`, and shell commands that would write to them. Its own
tests run with `npm run test:hooks` (also in CI).

## Feature folder

All documents here are written in English, like the code. The owner interview and the approvals happen in
Ukrainian. Ukrainian stays in a document only as data (product names, search queries, invoice lines) and for
texts that exist only in Ukrainian.

Templates are in [`docs/features/_template/`](features/_template/). After a feature ships,
`spec.md`, `contracts.md` and the ADR stay as documentation; `tasks.md`, `test-plan.md` and
`review.md` stay too, as the record of how it was built.

After a hard feature ships, write `retro.md` in its folder: what worked, what got in the way, and
the change to `.claude/` that each problem led to. The first one is
[`owner-seller-auth/retro.md`](features/owner-seller-auth/retro.md).
