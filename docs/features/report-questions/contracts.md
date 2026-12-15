# Contracts: Report questions

The choice of Gemini and of the way to connect it is in [ADR 0005](../../adr/0005-report-questions-ai.md).

## DB schema (Prisma)
No changes and no migration. The conversation lives only in the browser (AC-20).

## API

### `GET /api/reports/order-list?days=14&brand=Kallos` (AC-2…AC-12, AC-14, AC-16)
Only `@Roles('OWNER')`, AI is not needed. `days` — an integer 1–90, 14 by default. `brand` — optional, an exact match ignoring case.

Response `200`:
```json
{
  "days": 14,
  "brand": null,
  "items": [
    { "productId": 12, "sku": "KL-101", "name": "Мус для волосся", "brand": "Kallos", "stock": 4, "sold": 30, "order": 10, "sum": "1200.00" }
  ],
  "total": "1200.00"
}
```
- `sold`, `order` — by the formula in the spec. Returns are subtracted by the return date, as in `ReportsService.summary`.
- `sum` = `order` × `purchasePrice` (`Decimal`); `null` if the price is 0. `total` — the sum of the known `sum` values; `null` if all are `null`.
- Order: brand, then name (`localeCompare`, `uk`); without a brand — at the end.
- Errors: `400` — `days` out of range; `401`; `403` — a seller.

### `POST /api/report-questions` (AC-2, AC-15…AC-19, AC-21…AC-34)
`@Roles('OWNER')` and `@NoMcp()`: an MCP client is AI itself and does not need to spend the Gemini limit.

Request:
```json
{
  "question": "only Kallos?",
  "history": [{ "question": "What to order?", "answer": "Order the mousse first..." }],
  "explainOrderList": false
}
```
- `question` — 1–500 characters after trimming spaces, otherwise `400` "A question must be 1 to 500 characters" (AC-21).
- `history` — optional, at most 6 pairs, `question` up to 500 and `answer` up to 4000 characters. This way the request body fits into the Nest limit of 100 KB.
- `explainOrderList: true` is sent by the "What to order?" button. The server itself calculates the list for 14 days and puts **the result of the `order_list` tool** into the request (the same allowed fields, up to 100 rows, without `sum` and the `total` sum), not the `GET /reports/order-list` response. It gives the model no tools in this mode. `orderList` in the response is then `null`, because the table is already on the screen (AC-15).

The response is always `200`, even when AI did not answer: the table and the error must arrive together (AC-33).
```json
{ "answer": "Order the Kallos mousse first...", "orderList": null, "error": null }
```
- `answer` — plain text or `null`. `orderList` — the last list the model asked for, in the `GET /reports/order-list` format, or `null`.
- `error` — a text for the owner or `null`. Exactly one of `answer` and `error` is not `null`.
- Request errors: `400`, `401`, `403` (a seller or MCP).

| What happened | `error` | AC |
|---|---|---|
| `GEMINI_API_KEY` is empty | AI is not set up: add a Gemini key to the server settings | AC-23 |
| `401`, `403` or `400` with `API_KEY_INVALID` in the body | Gemini did not accept the key. Check it in the server settings | AC-24 |
| `429` | The free Gemini limit is used up. Try later | AC-25 |
| `5xx`, a network failure, 60 s passed | AI is not answering now. Try again | AC-26 |
| No text, the answer is blocked, or after 5 rounds the model asks for data again | AI could not answer. Try asking differently | AC-27 |
| The same with `explainOrderList` | AI could not explain the list | AC-16 |
| Other `4xx` | Gemini rejected the request. Check the model settings on the server | AC-31 |

## Calling Gemini (`gemini-client.ts`)
`POST https://generativelanguage.googleapis.com/v1beta/interactions`, the header `x-goog-api-key`, through `fetch`.
```json
{
  "model": "gemini-3.8-flash",
  "store": false,
  "system_instruction": "...",
  "tools": [{ "type": "function", "name": "order_list", "description": "...", "parameters": { "type": "object", "properties": {} } }],
  "input": [{ "type": "user_input", "content": [{ "type": "text", "text": "..." }] }],
  "generation_config": { "thinking_level": "low" }
}
```
- The history is pairs of `user_input` / `model_output` with plain text.
- If `steps` in the response contain a `function_call` (`id`, `name`, `arguments`), the server adds **all** received `steps` to `input` unchanged (including `thought` with its signature), then `{ "type": "function_result", "call_id", "name", "result": "<JSON>" }` for every call, and asks again. An error in the arguments is `is_error: true` with an explanation. A round is one model response with calls, no matter how many it contains; there are at most 5 rounds.
- The answer text is all `text` values from the `model_output` steps.
- One `AbortSignal.timeout(60_000)` for the whole question. There are no retries on the same model.
- **Fallback model (AC-35).** On `429` or `5xx` from the main model the service starts the question **from the beginning** on `gemini-3.5-flash-lite`, within the same 60 s. It cannot continue in the middle of a conversation: the signatures in the `thought` steps belong to the model that created them. A network failure, a timeout and other `4xx` do not call the fallback model. If it did not answer either, we show its error. If the main model in `GEMINI_MODEL` is the fallback itself, there is no second attempt.
- The shape was compared with the `@google/genai` 3.7.0 types; the bad key error was checked with a live request (`400`, the body is an array `[{ "error": ... }]`). The whole chain was checked with a real key on 2026-12-03 on `gemini-3.5-flash-lite`: tool calls, returning `thought` unchanged, the history as plain text, the `explainOrderList` mode, a live `429`. `gemini-3.8-flash` answered `503` ("high demand") all that evening.
- The log gets only the HTTP status and the error code; the key, questions, answers and request bodies are not logged.

### Model tools (AC-17…AC-19, AC-28, AC-29, AC-32, AC-34)
All of them only read. Each returns `{ "total": N, "rows": [...] }`, at most 100 rows, and builds a row **from a list of allowed fields** instead of cutting out the forbidden ones. Dates are `YYYY-MM-DD` in Kyiv time, both days included (`kyivDayRange`).

| Tool | Parameters | Row fields |
|---|---|---|
| `order_list` | `days?`, `brand?` | name, sku, brand, stock, sold, order (the largest `order` first) |
| `products` | `query?`, `stock?`: all, in, low, out | name, sku, brand, category, stock, minStock, retailPrice (by name) |
| `product_sales` | `from`, `to`, `query?` | name, sku, brand, quantity, revenue (the largest quantity first) |
| `sales_summary` | `from`, `to` | one row: revenue, returns, receipts |
| `sales_by_day` | `from`, `to` | day, receipts, discount, revenue |
| `sales_by_group` | `from`, `to`, `groupBy`: brand, category | group, quantity, discount, revenue |
| `dead_stock` | `days?` (60; 1–3650) | name, sku, brand, stock, lastSaleAt (the largest stock first) |

`product_sales` and `dead_stock` are new queries: the existing `deadStock` cuts the list by cost. The model instruction: answer in Ukrainian in plain text without Markdown; take numbers only from the tools; today's Kyiv date; about profit, markup and cost say that this data is not available, and point to the "Sales" and "Stock" tabs; if `total` is larger than the number of rows, say that it does not see everything.

## Shared types (`packages/shared`)
`OrderListItem`, `OrderList`, `QuestionTurn` (`question`, `answer`), `AskQuestionRequest`, `AskQuestionResponse`.

## Modules
- `reports/`: `order-quantity.ts` (the formula), `order-list.service.ts`; `ReportsModule` exports `ReportsService` and `OrderListService`.
- `report-questions/`: controller, service (the loop of rounds), DTO, `gemini-client.ts`, `gemini-config.ts`, `gemini-errors.ts`, `ai-tools.ts`, `ai-sales.service.ts` (new queries), `system-instruction.ts`.
- The new routes are added to `auth/access-matrix.test.ts`.

## Production path
- **Browser:** Funnel → nginx (basic auth, waits 120 s) → `/api` with the session cookie and `X-Requested-With`. 60 s fit, nginx does not change.
- **API → Google:** outgoing HTTPS to `generativelanguage.googleapis.com:443`; compose has no limits on outgoing traffic.
- **MCP:** `order-list` is available with the token, like the other reports; `report-questions` returns `403`.
- **CI, integration and e2e tests:** they do not call Gemini. Unit tests replace `fetch`. `e2e/stand.ts` explicitly sets `GEMINI_API_KEY: ''`, because otherwise the API would pick up the key from the local `.env`.

## Environment variables
Both are optional; they are added to `.env.example` and `docker-compose.prod.yml`. A wrong value writes an error to the log at startup but **does not stop the API**: the till must not go down because of AI.

| Variable | Format | Empty | Wrong |
|---|---|---|---|
| `GEMINI_API_KEY` | no spaces or line breaks | AI is off, AC-23 | log `GEMINI_API_KEY contains spaces or line breaks; AI questions will fail`; a question gets the AC-24 message without a request to Google |
| `GEMINI_MODEL` | `a-z`, `0-9`, `.`, `-` | `gemini-3.8-flash` | log `GEMINI_MODEL is not a valid model id; using gemini-3.8-flash` |

## AC coverage
| AC | Contract |
|---|---|
| AC-1, AC-13, AC-20, AC-22, AC-30 | [ux-flow.md](ux-flow.md) |
| AC-2 | roles of both routes + ux-flow |
| AC-3…AC-12, AC-14 | `GET /reports/order-list` |
| AC-15, AC-16, AC-33 | `explainOrderList`, `orderList` together with `error` |
| AC-17, AC-19 | `order_list`, `history` |
| AC-18 | `answer` as text + ux-flow |
| AC-21 | `question` validation |
| AC-23…AC-27, AC-31 | the error table |
| AC-35 | fallback model |
| AC-28, AC-29, AC-32, AC-34 | model tools and the instruction; for AC-28 also `explainOrderList` |

## Handoff
Endpoints: 2 new. No migration. ADR 0005. Next: /tasks report-questions.
