---
description: Pipeline step 1. Interview the owner and write docs/features/<slug>/spec.md with testable acceptance criteria, checked by the critic subagent.
argument-hint: <slug>
---

# /spec

Feature: `$ARGUMENTS`

Write the specification for this feature. Do not write code.

## Steps
1. Read `docs/features/$ARGUMENTS/triage.md`, `CLAUDE.md` and `docs/architecture-map.md`. Read the code the triage lists, so you do not ask the owner what the code already answers.
2. Interview the owner. Ask in small batches (3–5 questions), in Ukrainian, about: who does it (owner or seller) and when, what they see and click, what must never happen, numbers and limits, what is out of scope. Offer your best guess with each question so the owner can just say "так".
3. Write `docs/features/$ARGUMENTS/spec.md` from `docs/features/_template/spec.md`. In English; translate what the owner said in the interview. Quote UI texts in English, and keep Ukrainian only for data (product names, search queries, invoice lines) and for texts that exist only in Ukrainian.
   - Every acceptance criterion gets an id (`AC-1`, `AC-2` ...) and the form "Given ... When ... Then ...", with concrete values ("stock 2", "discount 10%", "total 450.00 UAH").
   - Cover the failure cases, not just the happy path.
   - Anything undecided goes to "Open questions", not into a criterion.
4. Run the `critic` subagent on the file. Fix every finding that is a real defect; turn its questions into questions for the owner. Repeat until the critic returns `clean` (at most three rounds; after that list what is left and let the owner decide).
5. Ask the owner to approve the spec. Do not continue until they do.

## Stop condition
The critic found no contradictions, there are no open questions that block a criterion, and the owner approved.

## Handoff
Fill the spec's `## Handoff` section and end your reply with:
```
## Handoff
AC: N criteria. Open questions: N.
Next: /design $ARGUMENTS (hard) | /tasks $ARGUMENTS (easy)
```
