# Tasks: Report questions

Order: T-01 → T-02 → T-03 → T-04 → T-05 → T-06 → T-07 → T-08 → T-09. T-02 needs T-01; T-03 depends on nothing; T-04 needs T-01; T-05 — T-03 and T-04; T-07 — T-05. **T-06 is a manual check with the owner's real key**; T-07…T-09 do not start before it.
After every task `npm run typecheck` and `npm test` are green; for T-01, T-04, T-05 also `npm run test:int -w api`.
No automated test calls the real Gemini: `fetch` is replaced.

---

### [x] T-01 API: order list computed by the CRM
Depends on: — · Closes: AC-3…AC-12 (and the server part of AC-2, AC-14, AC-17, AC-19)
Files:
- `packages/shared/src/index.ts` (`OrderListItem`, `OrderList`)
- new: `apps/api/src/reports/order-quantity.ts`, `apps/api/src/reports/order-list.service.ts` with tests, `apps/api/src/reports/order-list.int.test.ts`
- `apps/api/src/reports/reports.controller.ts`, `reports.dto.ts`, `reports.module.ts` with tests; `apps/api/src/auth/access-matrix.test.ts`

Context (copied, with its source):
- [spec.md#Formula] `sold` = sales minus returns for the last 30 × 24 h, not less than 0; `need` = sold × days / 30, rounded up; `order` = max(need, minimum stock) − stock; only active products with `order` > 0.
- [spec.md#AC-3…AC-8] (sold, stock, minimum → order): 30, 4, 0 → 10; 30, 4, 20 → 16; 10, 0, 0 → 5; 0, 1, 3 → 2; 30, −2, 0 → 16; 30, 14, 0 → not in the list.
- [spec.md#AC-9…AC-11] 32 sold, 2 returned → "Sold" 30. An archived product is not there. The only sale was 31 days ago → the product is not there.
- [spec.md#AC-12] Order by brand, then by name, without a brand at the end. 10 × 120.00 = 1200.00; price 0 → `sum: null`, not included in `total`; all `null` → `total: null`.
- [spec.md#AC-17] 7 days instead of 14: 30, 4, 0 → 3. Days — an integer 1–90.
- [contracts.md#GET /api/reports/order-list] the response format; `brand` ignoring case; `days` out of range → `400`; a seller → `403`.

Checklist: sums only as `Decimal`, strings in JSON · the query is parameterized · `@Roles('OWNER')` · returns by the return date, as in `summary`.
Definition of done: unit `order-quantity.test.ts` — all six examples and 7 days; integration `order-list.int.test.ts` — AC-9, AC-10, AC-11, AC-12, the brand filter on Postgres; `access-matrix.test.ts` contains the route.

---

### [x] T-02 Web: order list table and copying
Depends on: T-01 · Closes: AC-13 (and the web part of AC-12, AC-17, AC-19)
Files: new `apps/web/src/components/OrderListTable.tsx`, `apps/web/src/utils/orderList.ts`, `apps/web/src/utils/clipboard.ts` with tests; `apps/web/src/api/reports.ts` (`getOrderList`) with a test

Context (copied, with its source):
- [spec.md#AC-12] The columns "Product" (with the SKU), "Stock", "Sold in 30 days", "To order", "Total", a "Total" row; 1200.00 → "1,200.00 UAH"; `null` → "—".
- [spec.md#AC-13] The line to copy "Мус для волосся (KL-101) — 10 pcs", without prices and brand; "List copied"; a failure → "Could not copy the list".
- [spec.md#AC-17, AC-19] The title "Stock for 7 days", with a brand "Stock for 14 days · Kallos".
- [ux-flow.md#States] no `navigator.clipboard` → the same error.

Checklist: a component without API calls · `ReportTable` instead of a new table · money through `formatMoney` · feedback through `notify`.
Definition of done: component `OrderListTable.test.tsx`, unit `orderList.test.ts` and `clipboard.test.ts`.

---

### [x] T-03 API: Gemini client, config and error messages
Depends on: — · Closes: AC-23…AC-26, AC-31 (at the client level)
Files: new `apps/api/src/report-questions/gemini-config.ts`, `gemini-errors.ts`, `gemini-client.ts` with tests; `.env.example`, `docker-compose.prod.yml`, `e2e/stand.ts` (`GEMINI_API_KEY: ''`)

Context (copied, with its source):
- [contracts.md#Calling Gemini] `POST https://generativelanguage.googleapis.com/v1beta/interactions`, `x-goog-api-key`, `store: false`, `thinking_level: "low"`; one shared `AbortSignal` for the whole question; no retries.
- [contracts.md#The error table] an empty key; `401`/`403`/`400` with `API_KEY_INVALID` in the body; `429`; `5xx`, network, timeout; other `4xx` — the texts word for word from the table.
- The live body of the bad key error: `[{"error":{"code":400,"status":"INVALID_ARGUMENT","details":[{"reason":"API_KEY_INVALID"}]}}]` — it is an **array**.
- [contracts.md#Environment variables] the formats of `GEMINI_API_KEY` and `GEMINI_MODEL`, the log texts; a wrong value does not stop the API; a key with a space → the AC-24 message without a request.

Checklist: the key, questions, answers and bodies are not logged, only the status and the code · no new dependency · `fetch` is passed in from outside, to replace it in tests.
Definition of done: unit tests for every row of the error table, for the request shape and for the absence of the key in the logs.

---

### [x] T-04 API: read-only data tools for the model
Depends on: T-01 · Closes: AC-32 (and the data for AC-17, AC-19, AC-28, AC-29)
Files: new `apps/api/src/report-questions/ai-sales.service.ts`, `ai-tools.ts`, `ai-tool-args.ts` with tests, `ai-tools.int.test.ts`; `apps/api/src/reports/reports.module.ts` (export)

Context (copied, with its source):
- [contracts.md#Model tools] seven tools, their parameters, fields and row order; `{ total, rows }`, up to 100 rows; rows from **a list of allowed fields**.
- [spec.md#AC-32] A sale for 500.00 on 02.12.2026 at 23:30 and one for 300.00 on 03.12.2026 at 00:30 Kyiv time; a query for 2026-12-02 → revenue 500.00.
- [spec.md#AC-28] No purchase prices, cost, profit, order sums, customers, users, suppliers, notes.
- [spec.md#AC-17] `days` outside 1–90 → a tool error, not a list.

Checklist: read only · day boundaries through `kyivDayRange` · the row order does not depend on purchase prices · `product_sales` and `dead_stock` are new queries, the existing `deadStock` is not used.
Definition of done: unit `ai-tool-args.test.ts`, `ai-tools.test.ts` (row fields, 100 rows, `total`); integration `ai-tools.int.test.ts`: AC-32 and `dead_stock` by stock on Postgres.

---

### [x] T-05 API: POST /api/report-questions
Depends on: T-03, T-04 · Closes: AC-27, AC-28, AC-29, AC-34 (and the server part of AC-2, AC-15, AC-16, AC-18, AC-19, AC-21, AC-33)
Files:
- `packages/shared/src/index.ts` (`QuestionTurn`, `AskQuestionRequest`, `AskQuestionResponse`)
- new: `apps/api/src/report-questions/report-questions.controller.ts`, `report-questions.service.ts`, `report-questions.dto.ts`, `system-instruction.ts` with tests, `report-questions.module.ts`, `report-questions.int.test.ts`
- `apps/api/src/app.module.ts`, `apps/api/src/auth/access-matrix.test.ts`

Context (copied, with its source):
- [contracts.md#POST /api/report-questions] the request, the `200` response with `answer`, `orderList`, `error`; exactly one of `answer` and `error` is not `null`; `@Roles('OWNER')` and `@NoMcp()`.
- [contracts.md#Calling Gemini] the loop: all received `steps` back unchanged, then a `function_result` for every call; at most 5 rounds; 60 s for the whole question.
- [contracts.md#explainOrderList] the request gets **the result of the `order_list` tool**, not the `GET /reports/order-list` response; no tools; an empty answer → "AI could not explain the list".
- [spec.md#AC-21] 501 characters or only spaces → `400`. [spec.md#AC-33] a failure after `order_list` → `orderList` and `error` together.
- [spec.md#AC-34] the instruction about profit, markup, cost; today's Kyiv date; plain text.

Checklist: the controller is HTTP only · writes nothing to the DB · texts of questions and answers are not logged.
Definition of done: service unit tests with a replaced client (rounds, history, AC-27, AC-33, explain); integration `report-questions.int.test.ts` on Postgres with a replaced `fetch`: no request body (both modes, all seven tools) contains a purchase price, order sums, a customer, a seller, a supplier or notes (AC-28), and the table rows did not change after the question (AC-29).

---

### [x] T-06 Live check with the owner's key (manual)
Depends on: T-05 · Closes: —  (confirms the Gemini contract for AC-15…AC-19)
Files: `docs/features/report-questions/contracts.md`; if needed `gemini-client.ts` and its tests

Context: the Gemini response shape comes from the SDK types and has not been checked with a real key. The owner creates a key in AI Studio and adds `GEMINI_API_KEY` to `.env` themselves; they do not send the key to the chat, and no agent reads the `.env` file.
Steps: through the dev API ask "What should I order for next week?", "How much did we sell yesterday?" and the follow-up "only Kallos?"; check that the model calls the tools and returns text.
Definition of done: all three questions got an answer; differences are fixed in the client, the tests and contracts.md.

---

### [x] T-06a API: fallback model
Depends on: T-06 · Closes: AC-35
Files: `apps/api/src/report-questions/gemini-client.ts`, `gemini-config.ts`, `gemini-errors.ts`, `report-questions.service.ts` with tests

Context (copied, with its source):
- [spec.md#AC-35] The main model answered `5xx` or `429`, the fallback answered → the owner sees the answer without an error. Neither answered → the fallback's error.
- [contracts.md#Fallback model] The question starts from the beginning on `gemini-3.5-flash-lite`, within the same 60 s; a network failure, a timeout and other `4xx` do not call the fallback; if the main model is the fallback itself, there is no second attempt.

Checklist: the same `AbortSignal` for both models · no new environment variable · both modes (`explainOrderList` too).
Definition of done: service unit tests: a failure in the first and in the second round, neither answered, a timeout; the fallback model's request has no steps of the main one.

---

### [x] T-07 Web: question form, conversation, history
Depends on: T-02, T-05 · Closes: AC-18 (and the web part of AC-19, AC-21, AC-22)
Files: new `apps/web/src/components/QuestionForm.tsx`, `QuestionTurns.tsx`, `apps/web/src/utils/questionHistory.ts`, `apps/web/src/types/questions.ts`, `apps/web/src/api/reportQuestions.ts` with tests

Context (copied, with its source):
- [spec.md#AC-18] Paragraphs are kept, HTML is shown as ordinary characters.
- [spec.md#AC-21, AC-22] An empty field → "Ask" is disabled; up to 500 characters; while answering there is an indicator, and the field, "Ask", "Start over" and the ready buttons are disabled.
- [ux-flow.md#History for AI] the last 6 questions with an answer or a table; a mark about the shown list; an answer up to 4000 characters.

Checklist: components without API calls · only Mantine · no `useMemo`/`useCallback`.
Definition of done: component tests for the form and the conversation, unit `questionHistory.test.ts`.

---

### [x] T-08 Web: "Questions" tab
Depends on: T-06, T-07 · Closes: AC-1, AC-2, AC-14, AC-15, AC-16, AC-20, AC-22, AC-30, AC-33
Files: new `apps/web/src/pages/reports/QuestionsReport.tsx` with a test; `apps/web/src/pages/ReportsPage.tsx` with a test

Context (copied, with its source):
- [spec.md#AC-1] the hint text word for word; [spec.md#AC-2] a seller does not see the tab.
- [spec.md#AC-14] an empty list → "Nothing to order", no request to AI. [spec.md#AC-15] the table before the AI answer. [spec.md#AC-16, AC-33] the error below the table.
- [spec.md#AC-20] "Start over" and switching the tab of "Reports" erase the conversation. [spec.md#AC-30] the texts of the ready questions word for word.
- [ux-flow.md#States] an error without a table → `notifyError`, the question stays in the field.

Checklist: the page holds the state, the components are presentational · feedback through `notify` · `keepMounted={false}` does not change.
Definition of done: a page test `QuestionsReport.test.tsx` for every criterion; `ReportsPage.test.tsx` — the tab is for the owner only.

---

### [x] T-09 E2E: order list without AI
Depends on: T-08 · Closes: the main flow (AC-1, AC-2, AC-3, AC-13, AC-16, AC-23)
Files: new `e2e/report-questions.spec.ts`

Context: the stand works without a Gemini key. The owner makes a sale, opens "Reports" → "Questions" → "What to order?", sees the product in the table and the AC-23 text below it, and copies the list. Their own question shows the same text in a notification. A seller does not see the tab.
Checklist: the specs share one DB, the checks do not depend on the order · the test itself grants the clipboard permission.
Definition of done: `npm run test:e2e` — all specs are green.

---

### [x] T-10 (review 1.1) API: exact brand filter
Depends on: T-01 · Closes: finding 1.1 (AC-19)
Files: `apps/api/src/reports/order-list.service.ts` and `order-list.int.test.ts`, `apps/api/src/report-questions/ai-sales.service.ts` (shared escaping) with tests

Context: `equals` with `mode: 'insensitive'` in Prisma becomes `ILIKE`, so `%` and `_` in a brand work as wildcards. "100% pure" must not show "100 X Pure", and "a_b" must not show "AXB".
Definition of done: an integration test on Postgres with both examples; the escaping is in one place.

---

### [x] T-11 (review 1.2) Web: loader while the order list is loading
Depends on: T-08 · Closes: finding 1.2 (AC-22)
Files: `apps/web/src/pages/reports/QuestionsReport.tsx` with a test

Context: after "What to order?" the question with an indicator must appear at once, before the `getOrderList` response. If `getOrderList` failed, the question disappears and `notifyError` is shown, as now.
Definition of done: a page test with a `getOrderList` response that is still pending.

## Handoff
Tasks: 12. Next: /implement report-questions T-01..T-05.
