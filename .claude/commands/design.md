---
description: Pipeline step 2 (hard path, optional on easy). Write ux-flow.md, contracts.md and an ADR when needed; contracts must be approved by the owner.
argument-hint: <slug>
---

# /design

Feature: `$ARGUMENTS`

Turn the approved spec into a design the tasks can be cut from. Do not write production code.

## Steps
1. Read `docs/features/$ARGUMENTS/spec.md` and `triage.md`, `CLAUDE.md`, `docs/architecture-map.md`, `docs/design-system.md`, the ADRs in `docs/adr/`, and the code the triage lists. Use the `scout` subagent for anything you need to locate.
2. Write `docs/features/$ARGUMENTS/contracts.md` from the template:
   - Prisma changes: models, fields, enums, indexes, and what the migration does to existing rows.
   - Every endpoint: method, path, request DTO, response JSON (money as strings), status codes and error messages for each failure criterion. For every optional request field, say what the client sends when the input is empty (leave the key out, not `""`), so a page test can check it against the DTO default.
   - Shared types that go into `packages/shared`.
   - Production path: how each client (browser, MCP server, CI, scripts) reaches the API in production, through nginx basic auth and Tailscale Funnel, and what each layer needs from it.
   - Every new env var: format rules and what happens when it is missing or invalid. Each invalid case gets its own startup error message, so a misconfigured deploy says what is wrong.
   - External services (GlitchTip, Telegram, Checkbox, Horoshop, Claude API): list every assumption the design makes about them (which fields they keep, which formats they accept, what they send back) and how each was checked: docs, their source code, or a running instance. Anything not checked on a running instance becomes an early live-check task in `/tasks`.
   - A new service on the server (a container in Coolify, a Docker network, a bot): a ready-to-paste compose block or config for it and a step-by-step checklist for the owner, not just a description.
   - Link each item to the AC ids it serves.
3. Write `docs/features/$ARGUMENTS/ux-flow.md` from the template if the feature has UI: screens, which Mantine components from the design-system inventory, states (loading, empty, error), and where `notifySuccess` / `notifyError` fire. A Mermaid flowchart is enough; no mockups.
4. If the feature makes a decision that is hard to reverse or has real alternatives (data model, sync strategy, auth scheme), write the next ADR in `docs/adr/` (`000N-<topic>.md`, same format as `0001-stack.md`): context, options, decision, consequences and how to roll back.
5. Run the `critic` subagent on `contracts.md` (tell it to check it against `spec.md`). Fix real defects.
6. Show the owner a short summary of the contracts and ask for approval. Do not continue until they approve.

## Stop condition
The owner approved the contracts; every AC is served by at least one contract item.

## Handoff
```
## Handoff
Контракти: N ендпоінтів, міграція: так/ні, ADR: <id or "немає">.
Далі: /tasks $ARGUMENTS
```
