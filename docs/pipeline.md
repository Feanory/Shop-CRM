# Development pipeline (Claude Code)

How a change goes from an idea to production. The pipeline is the **acceptline** plugin
(`Feanory/acceptline`): one session builds a change, and an independent reviewer that did not write it
checks it against the owner's request and the rules of this project. Documents go to `docs/features/<slug>/`;
each command ends with a `## Handoff` block that names the next one.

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
claude plugin marketplace add 'Feanory/acceptline#v0.2.0' --scope project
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
  request --> build["build<br/>code, tests, independent review, fixes"]
  request -->|risky or unclear| spec --> build
  spec -->|new contract or migration| design --> build
  build --> ship --> pr[PR → main] --> ci[CI green] --> prod[production branch → Coolify]
```

| Path | When | Documents |
|---|---|---|
| **default**: `build` → `ship` | most changes | `request.md`, `review.md` |
| **careful**: `spec` → (`design`) → `build` → `ship` | an item of "Risk areas" in `docs/harness.md`, or an unclear request | also `spec.md`, `contracts.md`, `ux-flow.md`, ADR |

Two more commands for the careful path: `tasks` cuts a feature that is too big for one commit, and `implement`
replaces `build` when a weakened test would be costly: one agent writes the tests, another writes the code and
cannot edit them. `review` alone checks any branch, also one made without the plugin.

Until plugin version 0.2.0 every feature took a longer path, so older feature folders also have `triage.md`,
`tasks.md` and `test-plan.md`. In small tests the longer path gave no better code than one plain session for 2 to 9 times the
cost, while the independent review kept finding real bugs.

The owner approves the spec and the contracts, checks the feature by hand and merges the PR.

## Feature folder

All documents here are written in English, like the code. The owner interview and the approvals happen in
Ukrainian. Ukrainian stays in a document only as data (product names, search queries, invoice lines) and for
texts that exist only in Ukrainian.

After a feature ships its documents stay as the record of how it was built. After a feature with a spec, write
`retro.md` in its folder: what worked, what got in the way, and the change to `docs/harness.md`, `CLAUDE.md` or
the plugin that each problem led to. The first one is
[`owner-seller-auth/retro.md`](features/owner-seller-auth/retro.md).
