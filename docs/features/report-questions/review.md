# Review: Report questions

<!-- the reviewer appends each new iteration at the bottom; earlier ones do not change -->

## Iteration 1 (2026-12-03, ca3387b)
Abbreviations: `RQ` = `apps/api/src/report-questions`, `RP` = `apps/api/src/reports`, `W` = `apps/web/src`.

| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | W/pages/reports/QuestionsReport.tsx:15, W/pages/ReportsPage.tsx:43 | W/pages/reports/QuestionsReport.test.tsx:66, W/pages/ReportsPage.test.tsx:56 | ok |
| AC-2 | W/pages/ReportsPage.tsx:43, RP/reports.controller.ts:23, RQ/report-questions.controller.ts:13 | W/pages/ReportsPage.test.tsx:65, apps/api/src/auth/access-matrix.test.ts:89 | ok |
| AC-3 | RP/order-quantity.ts:13 | RP/order-list.int.test.ts:83 | ok |
| AC-4 | RP/order-quantity.ts:15 | RP/order-list.int.test.ts:108 | ok |
| AC-5 | RP/order-quantity.ts:14 | RP/order-quantity.test.ts:16 | ok |
| AC-6 | RP/order-quantity.ts:15 | RP/order-quantity.test.ts:20 | ok |
| AC-7 | RP/order-quantity.ts:15 | RP/order-list.int.test.ts:117 | ok |
| AC-8 | RP/order-list.service.ts:53 | RP/order-list.int.test.ts:126 | ok |
| AC-9 | RP/order-list.service.ts:22 | RP/order-list.int.test.ts:136 | ok |
| AC-10 | RP/order-list.service.ts:39 | RP/order-list.int.test.ts:170 | ok |
| AC-11 | RP/order-list.service.ts:20 | RP/order-list.int.test.ts:179 | ok |
| AC-12 | RP/order-list-rows.ts:5, W/components/OrderListTable.tsx:22 | RP/order-list.int.test.ts:197, W/components/OrderListTable.test.tsx:29 | ok |
| AC-13 | W/utils/orderList.ts:4, W/utils/clipboard.ts:4 | W/pages/reports/QuestionsReport.test.tsx:351, W/utils/clipboard.test.ts:13 | ok |
| AC-14 | W/pages/reports/QuestionsReport.tsx:71 | W/pages/reports/QuestionsReport.test.tsx:95 | ok |
| AC-15 | W/pages/reports/QuestionsReport.tsx:58, RQ/report-questions.service.ts:78 | W/pages/reports/QuestionsReport.test.tsx:77, RQ/report-questions.service.test.ts:366 | ok |
| AC-16 | W/pages/reports/QuestionsReport.tsx:75, RQ/report-questions.service.ts:99 | W/pages/reports/QuestionsReport.test.tsx:105, RQ/report-questions.service.test.ts:392 | ok |
| AC-17 | RQ/ai-tool-args.ts:83, RQ/ai-tools.ts:150 | RQ/ai-tool-args.test.ts:30, RP/order-list.int.test.ts:236, W/components/OrderListTable.test.tsx:72 | ok |
| AC-18 | W/components/QuestionTurns.tsx:25 | W/components/QuestionTurns.test.tsx:37 | ok |
| AC-19 | W/utils/questionHistory.ts:32, RQ/interaction-steps.ts:8, RP/order-list.service.ts:41 | W/pages/reports/QuestionsReport.test.tsx:235, RQ/report-questions.service.test.ts:104, RP/order-list.int.test.ts:246 | ok, except brands with `%` or `_` (1.1) |
| AC-20 | W/pages/reports/QuestionsReport.tsx:119, W/pages/ReportsPage.tsx:18 | W/pages/reports/QuestionsReport.test.tsx:279 | ok |
| AC-21 | W/components/QuestionForm.tsx:18, RQ/report-questions.dto.ts:12 | W/components/QuestionForm.test.tsx:39, RQ/report-questions.dto.test.ts:20 | ok |
| AC-22 | W/components/QuestionForm.tsx:34, W/components/QuestionTurns.tsx:24 | W/pages/reports/QuestionsReport.test.tsx:313 | ok, except the time while the list is loading (1.2) |
| AC-23 | RQ/gemini-client.ts:33 | RQ/gemini-client.test.ts:106, e2e/report-questions.spec.ts:11 (e2e was not run) | ok |
| AC-24 | RQ/gemini-errors.ts:52 | RQ/gemini-client.test.ts:121 | ok |
| AC-25 | RQ/gemini-errors.ts:59 | RQ/gemini-client.test.ts:133 | ok |
| AC-26 | RQ/gemini-client.ts:65, RQ/report-questions.service.ts:26 | RQ/gemini-client.test.ts:138 | ok |
| AC-27 | RQ/report-questions.service.ts:43 | RQ/report-questions.service.test.ts:196 | ok |
| AC-28 | RQ/ai-tools.ts:47 | RQ/report-questions.int.test.ts:204, RQ/ai-tools.int.test.ts:363 | ok |
| AC-29 | RQ/ai-tools.ts:73 | RQ/report-questions.int.test.ts:233 | ok |
| AC-30 | W/pages/reports/QuestionsReport.tsx:19 | W/pages/reports/QuestionsReport.test.tsx:142 | ok |
| AC-31 | RQ/gemini-errors.ts:65 | RQ/gemini-client.test.ts:162 | ok |
| AC-32 | RQ/ai-tools.ts:37, RQ/ai-sales.service.ts:49 | RQ/ai-tools.int.test.ts:123 | ok |
| AC-33 | RQ/model-fallback.ts:16, W/pages/reports/QuestionsReport.tsx:42 | RQ/report-questions.service.test.ts:247, W/pages/reports/QuestionsReport.test.tsx:196 | ok |
| AC-34 | RQ/system-instruction.ts:12 | RQ/system-instruction.test.ts:5 | ok |
| AC-35 | RQ/model-fallback.ts:32, RQ/gemini-client.ts:112 | RQ/report-questions.service.test.ts:421 | ok |

## Previous findings
—

## New findings
1. [minor] apps/api/src/reports/order-list.service.ts:41 — `equals` with `mode: 'insensitive'` becomes `ILIKE`, so `%` and `_` in a brand name work as a pattern. Checked on Postgres 16: for `100% pure` the list also gets `100 X Pure`, for `a_b` — also `AXB`. The contract requires an exact match. Fix: escape `\`, `%` and `_` in `brand` before the query (like `likePattern` in `ai-sales.service.ts:38`) and add an integration test.
  Owner: fix it → T-10
2. [minor] apps/web/src/pages/reports/QuestionsReport.tsx:58 — after "What to order?", while `GET order-list` is loading, the buttons are disabled, but neither the question nor an indicator is visible (AC-22; ux-flow: "the question is visible at once with a `Loader`"). Fix: add the question with `loading: true` before the `getOrderList` call and remove it on an error.
  Owner: fix it → T-11

## Checks
npm run typecheck: ok · npm test: 926 + 15 + 613 passed · npm run test:int -w api: 160 passed · `npm run test:e2e` was not run

Tasks: all 10 are marked done, each has its own commit.

## Verdict: approve

## Iteration 2 (2026-12-03, 0c99d9a)
The abbreviations are the same as in iteration 1.

| Criterion | Code | Test | Status |
|---|---|---|---|
| AC-1 | W/pages/reports/QuestionsReport.tsx:15, W/pages/ReportsPage.tsx:43 | W/pages/reports/QuestionsReport.test.tsx:66, W/pages/ReportsPage.test.tsx:56 | ok |
| AC-2 | W/pages/ReportsPage.tsx:43, RP/reports.controller.ts:23, RQ/report-questions.controller.ts:13 | W/pages/ReportsPage.test.tsx:65, apps/api/src/auth/access-matrix.test.ts:89 | ok |
| AC-3 | RP/order-quantity.ts:13 | RP/order-list.int.test.ts:83 | ok |
| AC-4 | RP/order-quantity.ts:15 | RP/order-list.int.test.ts:108 | ok |
| AC-5 | RP/order-quantity.ts:14 | RP/order-quantity.test.ts:16 | ok |
| AC-6 | RP/order-quantity.ts:15 | RP/order-quantity.test.ts:20 | ok |
| AC-7 | RP/order-quantity.ts:15 | RP/order-list.int.test.ts:117 | ok |
| AC-8 | RP/order-list.service.ts:55 | RP/order-list.int.test.ts:126 | ok |
| AC-9 | RP/order-list.service.ts:23 | RP/order-list.int.test.ts:136 | ok |
| AC-10 | RP/order-list.service.ts:40 | RP/order-list.int.test.ts:170 | ok |
| AC-11 | RP/order-list.service.ts:21 | RP/order-list.int.test.ts:179 | ok |
| AC-12 | RP/order-list-rows.ts:5, W/components/OrderListTable.tsx:22 | RP/order-list.int.test.ts:197, W/components/OrderListTable.test.tsx:29 | ok |
| AC-13 | W/utils/orderList.ts:4, W/utils/clipboard.ts:4 | W/pages/reports/QuestionsReport.test.tsx:368, W/utils/clipboard.test.ts:13 | ok |
| AC-14 | W/pages/reports/QuestionsReport.tsx:73 | W/pages/reports/QuestionsReport.test.tsx:111 | ok |
| AC-15 | W/pages/reports/QuestionsReport.tsx:72, RQ/report-questions.service.ts:78 | W/pages/reports/QuestionsReport.test.tsx:77, RQ/report-questions.service.test.ts:366 | ok |
| AC-16 | W/pages/reports/QuestionsReport.tsx:77, RQ/report-questions.service.ts:99 | W/pages/reports/QuestionsReport.test.tsx:122, RQ/report-questions.service.test.ts:392 | ok |
| AC-17 | RQ/ai-tool-args.ts:83, RQ/ai-tools.ts:150 | RQ/ai-tool-args.test.ts:30, RP/order-list.int.test.ts:236, W/components/OrderListTable.test.tsx:72 | ok |
| AC-18 | W/components/QuestionTurns.tsx:25 | W/components/QuestionTurns.test.tsx:37 | ok |
| AC-19 | W/utils/questionHistory.ts:32, RQ/interaction-steps.ts:8, RP/order-list.service.ts:43 | W/pages/reports/QuestionsReport.test.tsx:252, RQ/report-questions.service.test.ts:104, RP/order-list.int.test.ts:246, RP/order-list.int.test.ts:260 | ok |
| AC-20 | W/pages/reports/QuestionsReport.tsx:121, W/pages/ReportsPage.tsx:18 | W/pages/reports/QuestionsReport.test.tsx:296 | ok |
| AC-21 | W/components/QuestionForm.tsx:18, RQ/report-questions.dto.ts:12 | W/components/QuestionForm.test.tsx:39, RQ/report-questions.dto.test.ts:20 | ok |
| AC-22 | W/components/QuestionForm.tsx:34, W/components/QuestionTurns.tsx:24, W/pages/reports/QuestionsReport.tsx:60 | W/pages/reports/QuestionsReport.test.tsx:330, W/pages/reports/QuestionsReport.test.tsx:95 | ok |
| AC-23 | RQ/gemini-client.ts:33 | RQ/gemini-client.test.ts:106, e2e/report-questions.spec.ts:11 (e2e was not run) | ok |
| AC-24 | RQ/gemini-errors.ts:52 | RQ/gemini-client.test.ts:121 | ok |
| AC-25 | RQ/gemini-errors.ts:59 | RQ/gemini-client.test.ts:133 | ok |
| AC-26 | RQ/gemini-client.ts:65, RQ/report-questions.service.ts:26 | RQ/gemini-client.test.ts:138 | ok |
| AC-27 | RQ/report-questions.service.ts:43 | RQ/report-questions.service.test.ts:196 | ok |
| AC-28 | RQ/ai-tools.ts:47 | RQ/report-questions.int.test.ts:204, RQ/ai-tools.int.test.ts:363 | ok |
| AC-29 | RQ/ai-tools.ts:73 | RQ/report-questions.int.test.ts:233 | ok |
| AC-30 | W/pages/reports/QuestionsReport.tsx:19 | W/pages/reports/QuestionsReport.test.tsx:159 | ok |
| AC-31 | RQ/gemini-errors.ts:65 | RQ/gemini-client.test.ts:162 | ok |
| AC-32 | RQ/ai-tools.ts:37, RQ/ai-sales.service.ts:50 | RQ/ai-tools.int.test.ts:123 | ok |
| AC-33 | RQ/model-fallback.ts:16, W/pages/reports/QuestionsReport.tsx:42 | RQ/report-questions.service.test.ts:247, W/pages/reports/QuestionsReport.test.tsx:213 | ok |
| AC-34 | RQ/system-instruction.ts:12 | RQ/system-instruction.test.ts:5 | ok |
| AC-35 | RQ/model-fallback.ts:32, RQ/gemini-client.ts:112 | RQ/report-questions.service.test.ts:421 | ok |

## Previous findings
- [1.1] fixed: `brand` is escaped in RP/order-list.service.ts:43 with the shared `escapeLike` (apps/api/src/prisma/like-pattern.ts:2). The tests RP/order-list.int.test.ts:269, :273 and :277 pass, and fail without the escaping (checked on a temporary copy).
- [1.2] fixed: the question with `loading: true` is added before the `getOrderList` call (W/pages/reports/QuestionsReport.tsx:60) and removed on an error (:66). The test W/pages/reports/QuestionsReport.test.tsx:95 passes, and fails on the previous version of the page; :143 checks a list error.

## New findings
None.

## Checks
npm run typecheck: ok · npm test: 929 + 15 + 614 passed · npm run test:int -w api: 164 passed · `npm run test:e2e` was not run

Tasks: all 12 are marked done, each has its own commit.

## Verdict: approve
