# Рев'ю: Питання до звітів

<!-- reviewer дописує нову ітерацію знизу; попередні не змінюються -->

## Ітерація 1 (2026-12-03, ca3387b)
Скорочення: `RQ` = `apps/api/src/report-questions`, `RP` = `apps/api/src/reports`, `W` = `apps/web/src`.

| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | W/pages/reports/QuestionsReport.tsx:15, W/pages/ReportsPage.tsx:43 | W/pages/reports/QuestionsReport.test.tsx:66, W/pages/ReportsPage.test.tsx:56 | ок |
| AC-2 | W/pages/ReportsPage.tsx:43, RP/reports.controller.ts:23, RQ/report-questions.controller.ts:13 | W/pages/ReportsPage.test.tsx:65, apps/api/src/auth/access-matrix.test.ts:89 | ок |
| AC-3 | RP/order-quantity.ts:13 | RP/order-list.int.test.ts:83 | ок |
| AC-4 | RP/order-quantity.ts:15 | RP/order-list.int.test.ts:108 | ок |
| AC-5 | RP/order-quantity.ts:14 | RP/order-quantity.test.ts:16 | ок |
| AC-6 | RP/order-quantity.ts:15 | RP/order-quantity.test.ts:20 | ок |
| AC-7 | RP/order-quantity.ts:15 | RP/order-list.int.test.ts:117 | ок |
| AC-8 | RP/order-list.service.ts:53 | RP/order-list.int.test.ts:126 | ок |
| AC-9 | RP/order-list.service.ts:22 | RP/order-list.int.test.ts:136 | ок |
| AC-10 | RP/order-list.service.ts:39 | RP/order-list.int.test.ts:170 | ок |
| AC-11 | RP/order-list.service.ts:20 | RP/order-list.int.test.ts:179 | ок |
| AC-12 | RP/order-list-rows.ts:5, W/components/OrderListTable.tsx:22 | RP/order-list.int.test.ts:197, W/components/OrderListTable.test.tsx:29 | ок |
| AC-13 | W/utils/orderList.ts:4, W/utils/clipboard.ts:4 | W/pages/reports/QuestionsReport.test.tsx:351, W/utils/clipboard.test.ts:13 | ок |
| AC-14 | W/pages/reports/QuestionsReport.tsx:71 | W/pages/reports/QuestionsReport.test.tsx:95 | ок |
| AC-15 | W/pages/reports/QuestionsReport.tsx:58, RQ/report-questions.service.ts:78 | W/pages/reports/QuestionsReport.test.tsx:77, RQ/report-questions.service.test.ts:366 | ок |
| AC-16 | W/pages/reports/QuestionsReport.tsx:75, RQ/report-questions.service.ts:99 | W/pages/reports/QuestionsReport.test.tsx:105, RQ/report-questions.service.test.ts:392 | ок |
| AC-17 | RQ/ai-tool-args.ts:83, RQ/ai-tools.ts:150 | RQ/ai-tool-args.test.ts:30, RP/order-list.int.test.ts:236, W/components/OrderListTable.test.tsx:72 | ок |
| AC-18 | W/components/QuestionTurns.tsx:25 | W/components/QuestionTurns.test.tsx:37 | ок |
| AC-19 | W/utils/questionHistory.ts:32, RQ/interaction-steps.ts:8, RP/order-list.service.ts:41 | W/pages/reports/QuestionsReport.test.tsx:235, RQ/report-questions.service.test.ts:104, RP/order-list.int.test.ts:246 | ок, крім брендів з `%` чи `_` (1.1) |
| AC-20 | W/pages/reports/QuestionsReport.tsx:119, W/pages/ReportsPage.tsx:18 | W/pages/reports/QuestionsReport.test.tsx:279 | ок |
| AC-21 | W/components/QuestionForm.tsx:18, RQ/report-questions.dto.ts:12 | W/components/QuestionForm.test.tsx:39, RQ/report-questions.dto.test.ts:20 | ок |
| AC-22 | W/components/QuestionForm.tsx:34, W/components/QuestionTurns.tsx:24 | W/pages/reports/QuestionsReport.test.tsx:313 | ок, крім часу, поки вантажиться список (1.2) |
| AC-23 | RQ/gemini-client.ts:33 | RQ/gemini-client.test.ts:106, e2e/report-questions.spec.ts:11 (e2e не запускав) | ок |
| AC-24 | RQ/gemini-errors.ts:52 | RQ/gemini-client.test.ts:121 | ок |
| AC-25 | RQ/gemini-errors.ts:59 | RQ/gemini-client.test.ts:133 | ок |
| AC-26 | RQ/gemini-client.ts:65, RQ/report-questions.service.ts:26 | RQ/gemini-client.test.ts:138 | ок |
| AC-27 | RQ/report-questions.service.ts:43 | RQ/report-questions.service.test.ts:196 | ок |
| AC-28 | RQ/ai-tools.ts:47 | RQ/report-questions.int.test.ts:204, RQ/ai-tools.int.test.ts:363 | ок |
| AC-29 | RQ/ai-tools.ts:73 | RQ/report-questions.int.test.ts:233 | ок |
| AC-30 | W/pages/reports/QuestionsReport.tsx:19 | W/pages/reports/QuestionsReport.test.tsx:142 | ок |
| AC-31 | RQ/gemini-errors.ts:65 | RQ/gemini-client.test.ts:162 | ок |
| AC-32 | RQ/ai-tools.ts:37, RQ/ai-sales.service.ts:49 | RQ/ai-tools.int.test.ts:123 | ок |
| AC-33 | RQ/model-fallback.ts:16, W/pages/reports/QuestionsReport.tsx:42 | RQ/report-questions.service.test.ts:247, W/pages/reports/QuestionsReport.test.tsx:196 | ок |
| AC-34 | RQ/system-instruction.ts:12 | RQ/system-instruction.test.ts:5 | ок |
| AC-35 | RQ/model-fallback.ts:32, RQ/gemini-client.ts:112 | RQ/report-questions.service.test.ts:421 | ок |

## Попередні зауваження
—

## Нові зауваження
1. [minor] apps/api/src/reports/order-list.service.ts:41 — `equals` з `mode: 'insensitive'` стає `ILIKE`, тож `%` і `_` у назві бренду працюють як шаблон. Перевірено на Postgres 16: для `100% pure` у список потрапляє і `100 X Pure`, для `a_b` — і `AXB`. Контракт вимагає точного збігу. Fix: екранувати `\`, `%` і `_` у `brand` перед запитом (як `likePattern` в `ai-sales.service.ts:38`) і додати integration-тест.
  Власник: виправити → T-10
2. [minor] apps/web/src/pages/reports/QuestionsReport.tsx:58 — після «Що замовити?», поки вантажиться `GET order-list`, кнопки неактивні, але ні питання, ні індикатора не видно (AC-22; ux-flow: «питання видно одразу з `Loader`»). Fix: додавати питання з `loading: true` до виклику `getOrderList`, а при помилці прибирати його.
  Власник: виправити → T-11

## Перевірки
npm run typecheck: ok · npm test: 926 + 15 + 613 passed · npm run test:int -w api: 160 passed · `npm run test:e2e` не запускався

Задачі: усі 10 позначені виконаними, кожна має свій коміт.

## Вердикт: approve

## Ітерація 2 (2026-12-03, 0c99d9a)
Скорочення ті самі, що в ітерації 1.

| Критерій | Код | Тест | Статус |
|---|---|---|---|
| AC-1 | W/pages/reports/QuestionsReport.tsx:15, W/pages/ReportsPage.tsx:43 | W/pages/reports/QuestionsReport.test.tsx:66, W/pages/ReportsPage.test.tsx:56 | ок |
| AC-2 | W/pages/ReportsPage.tsx:43, RP/reports.controller.ts:23, RQ/report-questions.controller.ts:13 | W/pages/ReportsPage.test.tsx:65, apps/api/src/auth/access-matrix.test.ts:89 | ок |
| AC-3 | RP/order-quantity.ts:13 | RP/order-list.int.test.ts:83 | ок |
| AC-4 | RP/order-quantity.ts:15 | RP/order-list.int.test.ts:108 | ок |
| AC-5 | RP/order-quantity.ts:14 | RP/order-quantity.test.ts:16 | ок |
| AC-6 | RP/order-quantity.ts:15 | RP/order-quantity.test.ts:20 | ок |
| AC-7 | RP/order-quantity.ts:15 | RP/order-list.int.test.ts:117 | ок |
| AC-8 | RP/order-list.service.ts:55 | RP/order-list.int.test.ts:126 | ок |
| AC-9 | RP/order-list.service.ts:23 | RP/order-list.int.test.ts:136 | ок |
| AC-10 | RP/order-list.service.ts:40 | RP/order-list.int.test.ts:170 | ок |
| AC-11 | RP/order-list.service.ts:21 | RP/order-list.int.test.ts:179 | ок |
| AC-12 | RP/order-list-rows.ts:5, W/components/OrderListTable.tsx:22 | RP/order-list.int.test.ts:197, W/components/OrderListTable.test.tsx:29 | ок |
| AC-13 | W/utils/orderList.ts:4, W/utils/clipboard.ts:4 | W/pages/reports/QuestionsReport.test.tsx:368, W/utils/clipboard.test.ts:13 | ок |
| AC-14 | W/pages/reports/QuestionsReport.tsx:73 | W/pages/reports/QuestionsReport.test.tsx:111 | ок |
| AC-15 | W/pages/reports/QuestionsReport.tsx:72, RQ/report-questions.service.ts:78 | W/pages/reports/QuestionsReport.test.tsx:77, RQ/report-questions.service.test.ts:366 | ок |
| AC-16 | W/pages/reports/QuestionsReport.tsx:77, RQ/report-questions.service.ts:99 | W/pages/reports/QuestionsReport.test.tsx:122, RQ/report-questions.service.test.ts:392 | ок |
| AC-17 | RQ/ai-tool-args.ts:83, RQ/ai-tools.ts:150 | RQ/ai-tool-args.test.ts:30, RP/order-list.int.test.ts:236, W/components/OrderListTable.test.tsx:72 | ок |
| AC-18 | W/components/QuestionTurns.tsx:25 | W/components/QuestionTurns.test.tsx:37 | ок |
| AC-19 | W/utils/questionHistory.ts:32, RQ/interaction-steps.ts:8, RP/order-list.service.ts:43 | W/pages/reports/QuestionsReport.test.tsx:252, RQ/report-questions.service.test.ts:104, RP/order-list.int.test.ts:246, RP/order-list.int.test.ts:260 | ок |
| AC-20 | W/pages/reports/QuestionsReport.tsx:121, W/pages/ReportsPage.tsx:18 | W/pages/reports/QuestionsReport.test.tsx:296 | ок |
| AC-21 | W/components/QuestionForm.tsx:18, RQ/report-questions.dto.ts:12 | W/components/QuestionForm.test.tsx:39, RQ/report-questions.dto.test.ts:20 | ок |
| AC-22 | W/components/QuestionForm.tsx:34, W/components/QuestionTurns.tsx:24, W/pages/reports/QuestionsReport.tsx:60 | W/pages/reports/QuestionsReport.test.tsx:330, W/pages/reports/QuestionsReport.test.tsx:95 | ок |
| AC-23 | RQ/gemini-client.ts:33 | RQ/gemini-client.test.ts:106, e2e/report-questions.spec.ts:11 (e2e не запускав) | ок |
| AC-24 | RQ/gemini-errors.ts:52 | RQ/gemini-client.test.ts:121 | ок |
| AC-25 | RQ/gemini-errors.ts:59 | RQ/gemini-client.test.ts:133 | ок |
| AC-26 | RQ/gemini-client.ts:65, RQ/report-questions.service.ts:26 | RQ/gemini-client.test.ts:138 | ок |
| AC-27 | RQ/report-questions.service.ts:43 | RQ/report-questions.service.test.ts:196 | ок |
| AC-28 | RQ/ai-tools.ts:47 | RQ/report-questions.int.test.ts:204, RQ/ai-tools.int.test.ts:363 | ок |
| AC-29 | RQ/ai-tools.ts:73 | RQ/report-questions.int.test.ts:233 | ок |
| AC-30 | W/pages/reports/QuestionsReport.tsx:19 | W/pages/reports/QuestionsReport.test.tsx:159 | ок |
| AC-31 | RQ/gemini-errors.ts:65 | RQ/gemini-client.test.ts:162 | ок |
| AC-32 | RQ/ai-tools.ts:37, RQ/ai-sales.service.ts:50 | RQ/ai-tools.int.test.ts:123 | ок |
| AC-33 | RQ/model-fallback.ts:16, W/pages/reports/QuestionsReport.tsx:42 | RQ/report-questions.service.test.ts:247, W/pages/reports/QuestionsReport.test.tsx:213 | ок |
| AC-34 | RQ/system-instruction.ts:12 | RQ/system-instruction.test.ts:5 | ок |
| AC-35 | RQ/model-fallback.ts:32, RQ/gemini-client.ts:112 | RQ/report-questions.service.test.ts:421 | ок |

## Попередні зауваження
- [1.1] fixed: `brand` екранується в RP/order-list.service.ts:43 спільним `escapeLike` (apps/api/src/prisma/like-pattern.ts:2). Тести RP/order-list.int.test.ts:269, :273 і :277 проходять, а без екранування падають (перевірено на тимчасовій копії).
- [1.2] fixed: питання з `loading: true` додається до виклику `getOrderList` (W/pages/reports/QuestionsReport.tsx:60), при помилці прибирається (:66). Тест W/pages/reports/QuestionsReport.test.tsx:95 проходить, а на попередній версії сторінки падає; помилку списку перевіряє :143.

## Нові зауваження
Немає.

## Перевірки
npm run typecheck: ok · npm test: 929 + 15 + 614 passed · npm run test:int -w api: 164 passed · `npm run test:e2e` не запускався

Задачі: усі 12 позначені виконаними, кожна має свій коміт.

## Вердикт: approve
