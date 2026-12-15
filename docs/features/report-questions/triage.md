# Triage: Report questions

Date: 2026-12-03 · Branch: `feature/report-questions`

## Task
The owner types a question in plain language ("what should I order for next week?"), and the CRM answers through the Claude API based on sales, stock and reports. Read only: AI changes nothing in the DB.

## What it touches (from scout)
- **Reports:** `apps/api/src/reports/reports.service.ts` — ready methods the model can call: `lowStock` :37, `summary` :49, `salesByGroup` :151, `stockValue` :187, `deadStock` :238.
- **What is missing for "what to order":** sales per product for a period (`summary` returns only the top 10) and the last receipt of a product (date, supplier, price). The data is in the DB (`SaleItem`, `ReceiptItem`), new queries are needed.
- **Web:** a new tab in `apps/web/src/pages/ReportsPage.tsx`, next to the other owner-only tabs.
- **Claude API:** this will be the first outgoing HTTP request in the API (`fiscal.service.ts` is a stub). It needs a key in the environment, a timeout and a clear error when there is no key or the service is unavailable.
- **Response time:** `apps/web/src/api/request.ts` has no timeout, nginx waits 120 s. There is no streaming in the project.
- **Cost:** the API has no rate limit.
- **Privacy:** reports contain no customer data, but `GET /sales` responses contain the phone. Give the model only reports and products. Cost and profit would go to Anthropic's servers.
- **MCP:** `apps/mcp/src/server.ts:12-41` has three similar tools, but it goes through REST and describes them with zod, which the API does not have. It cannot be reused directly.

## Path: hard
Reason: it adds an external integration (Claude API). A migration is needed only if the question history is stored; /spec will decide that.

Updated during /spec (2026-12-03): the owner chose Google Gemini (the free tier) instead of the Claude API. The path stays hard: it is an external integration too. Cost and profit are not sent to Google, the history is not stored, there is no migration.

## Handoff
Next: /spec report-questions. Questions for the interview: free questions or only ready buttons like "What to order"; how to calculate the quantity to order (sales for which period, stock for how many days); whether to store the history; a monthly cost limit; whether cost and profit may be sent.
`docs/architecture-map.md` is stale: there were 11 commits in `apps/` after `4ecfb0d`, no routes or modules were added.
