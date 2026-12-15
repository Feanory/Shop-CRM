# Test plan: <feature name>

| Criterion | Level | Test file | Edge cases |
|---|---|---|---|
| AC-1 | integration (Postgres) | apps/api/src/<feature>/<file>.int.test.ts | zero, negative, race |

Levels: unit (Vitest, mocked Prisma) · integration (Testcontainers, real Postgres) · page (Testing Library) · e2e.

## Handoff
