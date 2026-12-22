# Development pipeline (Claude Code)

How a change goes from an idea to production. The pipeline is the **acceptline** plugin
(`Feanory/acceptline`): seven slash commands, six subagents and a hook that keeps the code-writing agent
away from the tests. Each command writes one artifact into `docs/features/<slug>/` and ends with a
`## Handoff` block that names the next command.

It started as this repository's own `.claude/` commands; the last version with them is tagged `pre-plugin`.

## What lives where

| Where | What |
|---|---|
| acceptline plugin | the process: commands, agents, the test guard |
| [`docs/harness.md`](harness.md) | this project's settings: checks, protected tests, risk areas, dev stand, deploy |
| `CLAUDE.md` | the rules for the code itself: architecture, style, money, stock |
| [`docs/features/_template/`](features/_template/) | document templates with this project's paths |
| `.claude/settings.json` | the pinned plugin version, allow and deny rules |

## Install
The repository is private for now, so git must be able to read it (an SSH key or `gh auth setup-git`).
In a trusted checkout run once:

```bash
claude plugin marketplace add 'Feanory/acceptline#v0.1.0' --scope project
claude plugin install acceptline@acceptline --scope project
```

The settings file declares the plugin but does not install it.

## Update
The version is pinned by the tag in `.claude/settings.json` (`extraKnownMarketplaces.acceptline.source.ref`).
To move to another version, newer or older, use its tag here and commit the changed settings file in its own PR:

```bash
claude plugin marketplace add 'Feanory/acceptline#<tag>' --scope project
claude plugin update acceptline@acceptline --scope project
```

After pulling such a change, run the same two commands: the settings file alone does not change the installed copy.

## Paths

```mermaid
flowchart LR
  triage -->|fast| implement
  triage -->|easy| spec
  triage -->|hard| spec
  spec -->|easy| tasks
  spec -->|hard| design
  design --> tasks
  tasks --> implement["implement<br/>one task = one commit"]
  implement -->|next task| implement
  implement --> review
  review -->|changes requested| implement
  review -->|approve| ship
  ship --> pr[PR → main] --> ci[CI green] --> prod[production branch → Coolify]
```

`/acceptline:triage` picks the path, first match wins:

| Path | When | Docs written |
|---|---|---|
| **hard** | any item of "Risk areas" in `docs/harness.md` | triage, spec, ux-flow, contracts, ADR, tasks, test-plan, review |
| **easy** | new behaviour on existing data | triage, spec, tasks, test-plan, review |
| **fast** | small fix: up to ~3 files, no contract change | triage, tasks (one task with inline criteria), review |

The owner approves the spec and the contracts, checks the feature by hand and merges the PR.

## Feature folder

All documents here are written in English, like the code. The owner interview and the approvals happen in
Ukrainian. Ukrainian stays in a document only as data (product names, search queries, invoice lines) and for
texts that exist only in Ukrainian.

After a feature ships its documents stay as the record of how it was built. After a hard feature, write
`retro.md` in its folder: what worked, what got in the way, and the change to `docs/harness.md`, `CLAUDE.md` or
the plugin that each problem led to. The first one is
[`owner-seller-auth/retro.md`](features/owner-seller-auth/retro.md).
