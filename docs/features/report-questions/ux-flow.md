# UX flow: Report questions

## Screens
| Screen | Where | Components |
|---|---|---|
| "Questions" tab (owner only) | `src/pages/reports/QuestionsReport.tsx`, registered in `ReportsPage.tsx` | `Paper`, `Stack`, `Alert` is not used; the hint is `Text c="dimmed"` |
| Question form | new `components/QuestionForm.tsx` | `Textarea` (`maxLength` 500), `Button` "Ask", buttons of the ready questions, "Start over" |
| Conversation | new `components/QuestionTurns.tsx` | a `Paper` per question, `Text` with `whiteSpace: 'pre-wrap'`, `Loader` |
| Order list | new `components/OrderListTable.tsx` | the existing `ReportTable` (it already supports a "Total" row), `Button` "Copy" |

The hint is at the top, the conversation below it (the newest question at the bottom), the form below the conversation: a new answer appears next to the field.

## Flow
```mermaid
flowchart TD
  tab[Questions tab] -->|What to order?| list[GET order-list]
  list -->|empty| none[Nothing to order, AI is not called]
  list -->|has products| table[The table at once]
  table --> explain[POST explainOrderList]
  explain -->|answer| text[Explanation below the table]
  explain -->|error| dim[Error text instead of the explanation]
  tab -->|own question or a ready button| ask[POST report-questions]
  ask -->|answer| turn[The answer, and the table if there is an orderList]
  ask -->|error and orderList| both[The table and the error text in the conversation]
  ask -->|error without orderList| toast[notifyError, the question stays in the field]
```

## States
- **Loading:** the question is visible at once with a `Loader`; the field, "Ask", "Start over" and the ready buttons are disabled (AC-22).
- **Empty:** there is no conversation — only the hint and the form. An empty list — "Nothing to order" (AC-14).
- **Error:** if there is a table on the screen, the error text is below it (`Text c="red"`); if there is no table, the question disappears from the conversation and `notifyError` is shown. In both cases the typed text stays in the field (AC-16, AC-23…AC-27, AC-31, AC-33).
- **Success:** the field is cleared. "Copy" → `notifySuccess('List copied')`; a failure or no `navigator.clipboard` (HTTP not from localhost) → `notifyError(new Error('Could not copy the list'))` (AC-13).
- **Table title:** "Stock for 14 days", with a brand — "Stock for 14 days · Kallos" (AC-17, AC-19).

## History for AI
`utils/questionHistory.ts` takes the last 6 questions of the conversation that have an answer or a table. For a table, "[Shown order list: stock for 14 days, brand Kallos]" is added before the answer text, so that a follow-up works even when the explanation did not arrive. An answer is cut to 4000 characters.
The state lives in `QuestionsReport`. The tabs of "Reports" are unmounted (`keepMounted={false}`), so switching to another tab erases the conversation by itself (AC-20).

## Handoff
New components: 3, pages: 1. Next: /tasks report-questions.
