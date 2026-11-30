# План тестів: <назва фічі>

| Критерій | Рівень | Файл тесту | Крайні випадки |
|---|---|---|---|
| AC-1 | integration (Postgres) | apps/api/src/<feature>/<file>.int.test.ts | нуль, від'ємне, гонка |

Рівні: unit (Vitest, мок Prisma) · integration (Testcontainers, справжній Postgres) · page (Testing Library) · e2e.

## Handoff
