# Test plan: Report questions

| Criterion | Level | Test file | Edge cases |
|---|---|---|---|
| AC-1 | page + e2e | `apps/web/src/pages/reports/QuestionsReport.test.tsx`, `ReportsPage.test.tsx` | the hint text word for word |
| AC-2 | unit + page + e2e | `access-matrix.test.ts`, `ReportsPage.test.tsx`, `e2e/report-questions.spec.ts` | a seller; the MCP token on `POST` → `403` |
| AC-3…AC-8 | unit | `apps/api/src/reports/order-quantity.test.ts` | negative stock; exactly enough; rounding up |
| AC-9 | integration | `apps/api/src/reports/order-list.int.test.ts` | more returns than sales → 0 |
| AC-10, AC-11 | integration | `order-list.int.test.ts` | a sale 29 days ago counts |
| AC-12 | integration + component | `order-list.int.test.ts`, `OrderListTable.test.tsx` | price 0; all prices 0; without a brand |
| AC-13 | unit + component + e2e | `orderList.test.ts`, `clipboard.test.ts`, `OrderListTable.test.tsx` | no `navigator.clipboard`; the browser refuses |
| AC-14 | page | `QuestionsReport.test.tsx` | `POST` is not called |
| AC-15 | page + unit | `QuestionsReport.test.tsx`, `report-questions.service.test.ts` | the table is visible while the answer is pending |
| AC-16 | page + unit + e2e | `QuestionsReport.test.tsx`, `report-questions.service.test.ts`, `e2e/report-questions.spec.ts` | "AI could not explain the list" |
| AC-17 | unit + component | `order-quantity.test.ts`, `ai-tool-args.test.ts`, `OrderListTable.test.tsx` | 0, 91, −1, 7.5 days |
| AC-18 | component | `QuestionTurns.test.tsx` | `<b>` as text; two paragraphs |
| AC-19 | unit + integration | `questionHistory.test.ts`, `report-questions.service.test.ts`, `order-list.int.test.ts` | 7 questions → 6; "kallos" in lower case |
| AC-20 | page | `QuestionsReport.test.tsx` | unmounting; "Start over" |
| AC-21 | unit + component | `report-questions.dto.test.ts`, `QuestionForm.test.tsx` | 500 and 501 characters; spaces |
| AC-22 | component + page | `QuestionForm.test.tsx`, `QuestionsReport.test.tsx` | all buttons are disabled |
| AC-23…AC-26, AC-31 | unit | `gemini-errors.test.ts`, `gemini-client.test.ts` | an array body; `403`; `404`; timeout; a key with a space |
| AC-27 | unit | `report-questions.service.test.ts` | empty text; the 6th round |
| AC-28 | integration | `report-questions.int.test.ts` | both modes and all seven tools |
| AC-29 | integration | `report-questions.int.test.ts` | «спиши 5 мусів» ("write off 5 mousses") |
| AC-30 | page | `QuestionsReport.test.tsx` | the texts of both buttons |
| AC-32 | integration | `ai-tools.int.test.ts` | 23:30 and 00:30 Kyiv time |
| AC-33 | unit + page | `report-questions.service.test.ts`, `QuestionsReport.test.tsx` | `orderList` and `error` together |
| AC-34 | unit | `system-instruction.test.ts` | the Kyiv date at 00:30 |
| AC-35 | unit | `report-questions.service.test.ts`, `gemini-client.test.ts` | a failure in the second round; neither model answered; timeout |

Levels: unit (Vitest, replaced Prisma and `fetch`) · integration (Testcontainers, real Postgres) · component/page (Testing Library) · e2e (Playwright, without a Gemini key).
Automated tests do not check the quality of the real model's answers: that is the manual task T-06 and the owner's check in `/crm-ship`.

## Handoff
All 35 criteria have a test. Next: /implement report-questions T-01..T-05.
