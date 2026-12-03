# ADR 0005: AI provider for report questions

- **Status:** accepted (contracts approved by the owner 2026-12-03)
- **Date:** 2026-12-03
- **Feature:** [docs/features/report-questions](../features/report-questions/spec.md)

## Context
The owner wants to ask questions about sales and stock in plain language. This is the first AI feature and the first outbound HTTP call in the API. The owner chose Google Gemini on the free tier, knowing that Google may use that data for its products and that people may review it.

## Options
1. **Provider.** Claude API (paid, not used for training), Gemini paid, Gemini free.
2. **Client.** The `@google/genai` SDK, or plain `fetch` to one endpoint.
3. **API.** `generateContent`, or the Interactions API that Google's function-calling docs now use.
4. **Who does the order math.** The model, or the CRM.

## Decision
- Gemini free tier, `gemini-3.8-flash`, changeable through `GEMINI_MODEL`.
- Plain `fetch` in one file. We need one request without streaming, and the SDK would bring `protobufjs`, `ws` and `google-auth-library`.
- The Interactions API with `store: false`, so the conversation is resent each time and not kept as a stored interaction.
- The CRM computes the order list. The model only picks tools and explains.
- Tools build rows from an allow-list of fields. Cost, profit, customers, suppliers, user names and notes never enter a request.

## Consequences
- Sales, revenue, stock and retail prices leave the store. This is accepted by the owner.
- Free limits are not published per model and can change. When they run out, questions stop, but the order list still works.
- We maintain the request and response types ourselves. The shapes come from the SDK's type definitions and were checked with a real key on 2026-12-03.
- The free tier can be overloaded: `gemini-3.8-flash` answered `503` for the whole check, while `gemini-3.5-flash-lite` worked.
- Moving to the paid tier needs only billing on the same key. Sending cost data afterwards would be a new decision.

## Rolling back
Clear `GEMINI_API_KEY`: questions are off and the rest works. To change provider, replace `gemini-client.ts`; the tools and the UI stay.
