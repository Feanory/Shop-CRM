# План тестів: Питання до звітів

| Критерій | Рівень | Файл тесту | Крайні випадки |
|---|---|---|---|
| AC-1 | page + e2e | `apps/web/src/pages/reports/QuestionsReport.test.tsx`, `ReportsPage.test.tsx` | текст підказки дослівно |
| AC-2 | unit + page + e2e | `access-matrix.test.ts`, `ReportsPage.test.tsx`, `e2e/report-questions.spec.ts` | продавець; MCP-токен на `POST` → `403` |
| AC-3…AC-8 | unit | `apps/api/src/reports/order-quantity.test.ts` | від'ємний залишок; рівно досить; округлення вгору |
| AC-9 | integration | `apps/api/src/reports/order-list.int.test.ts` | повернень більше, ніж продажів → 0 |
| AC-10, AC-11 | integration | `order-list.int.test.ts` | продаж 29 діб тому рахується |
| AC-12 | integration + component | `order-list.int.test.ts`, `OrderListTable.test.tsx` | ціна 0; усі ціни 0; без бренду |
| AC-13 | unit + component + e2e | `orderList.test.ts`, `clipboard.test.ts`, `OrderListTable.test.tsx` | немає `navigator.clipboard`; відмова браузера |
| AC-14 | page | `QuestionsReport.test.tsx` | `POST` не викликано |
| AC-15 | page + unit | `QuestionsReport.test.tsx`, `report-questions.service.test.ts` | таблиця видима, поки відповідь чекає |
| AC-16 | page + unit + e2e | `QuestionsReport.test.tsx`, `report-questions.service.test.ts`, `e2e/report-questions.spec.ts` | «AI не зміг пояснити список» |
| AC-17 | unit + component | `order-quantity.test.ts`, `ai-tool-args.test.ts`, `OrderListTable.test.tsx` | 0, 91, −1, 7.5 днів |
| AC-18 | component | `QuestionTurns.test.tsx` | `<b>` як текст; два абзаци |
| AC-19 | unit + integration | `questionHistory.test.ts`, `report-questions.service.test.ts`, `order-list.int.test.ts` | 7 питань → 6; «kallos» малими |
| AC-20 | page | `QuestionsReport.test.tsx` | розмонтування; «Почати спочатку» |
| AC-21 | unit + component | `report-questions.dto.test.ts`, `QuestionForm.test.tsx` | 500 і 501 символ; пробіли |
| AC-22 | component + page | `QuestionForm.test.tsx`, `QuestionsReport.test.tsx` | усі кнопки неактивні |
| AC-23…AC-26, AC-31 | unit | `gemini-errors.test.ts`, `gemini-client.test.ts` | тіло-масив; `403`; `404`; тайм-аут; ключ з пробілом |
| AC-27 | unit | `report-questions.service.test.ts` | порожній текст; 6-й раунд |
| AC-28 | integration | `report-questions.int.test.ts` | обидва режими і всі сім інструментів |
| AC-29 | integration | `report-questions.int.test.ts` | «спиши 5 мусів» |
| AC-30 | page | `QuestionsReport.test.tsx` | тексти обох кнопок |
| AC-32 | integration | `ai-tools.int.test.ts` | 23:30 і 00:30 за Києвом |
| AC-33 | unit + page | `report-questions.service.test.ts`, `QuestionsReport.test.tsx` | `orderList` і `error` разом |
| AC-34 | unit | `system-instruction.test.ts` | київська дата о 00:30 |
| AC-35 | unit | `report-questions.service.test.ts`, `gemini-client.test.ts` | збій у другому раунді; обидві моделі не відповіли; тайм-аут |

Рівні: unit (Vitest, підмінені Prisma і `fetch`) · integration (Testcontainers, справжній Postgres) · component/page (Testing Library) · e2e (Playwright, без ключа Gemini).
Якість відповідей справжньої моделі автотести не перевіряють: це ручна задача T-06 і перевірка власника в `/crm-ship`.

## Handoff
Усі 35 критеріїв мають тест. Далі: /implement report-questions T-01..T-05.
