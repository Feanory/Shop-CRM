# Report questions

## Problem and audience
Once a week the owner decides what to order from the suppliers. Now they open several reports and work out the quantity in their head. For other questions ("how did the week go?", "what does not sell?") they also have to collect the answer from different tabs.

## Goals / Out of scope
- Goal: the owner asks in plain language or presses a ready button and gets an answer based on the CRM data.
- Goal: the CRM itself calculates the "what to order" list, so the numbers are exact and available even when AI does not respond.
- Out of scope: creating orders or receipts, sending to a supplier, grouping by supplier, the question history in the database, questions from a seller, taking draft receipts into account, seasonality, choosing the model in the UI.

## Owner's decisions (2026-12-03)
- AI: Google Gemini, a Flash-level model, **the free tier**. Google may use what is sent for its products, and Google employees may read it. So purchase prices, cost, profit and customer data are not sent there. Sales, revenue, stock and retail prices are sent.
- Stock to hold: 14 days at the average sales of the last 30 days, but not less than the product's minimum stock.
- A product whose stock equals the minimum is in the "Running out" report, but gets into the order only when sales require it.
- Follow-up questions are allowed; the conversation is not stored anywhere.

## User stories
- As the owner, I press "What to order?", so that I get a ready list with quantities and copy it for the supplier.
- As the owner, I write a question in my own words, so that I do not look for the answer in several reports.
- As the owner, I refine the answer ("only Kallos?") without repeating the whole question.

## Order formula
- `sold` = sales minus returns of the product for the last 30 days (30 × 24 hours before this moment); if less than 0, then 0.
- `need` = `sold` × `days of stock` / 30, rounded up. Days of stock are 14 by default.
- `order` = the larger of (`need`, `minimum stock`) − `stock`.
- Only active products with `order` > 0 get into the list.

## Acceptance criteria

### Access
- AC-1. Given the owner is signed in. When they open "Reports". Then there is a "Questions" tab with a question field, the buttons "What to order?", "What sells poorly?", "How did the week go?" and the hint: "Questions and sales and stock data are processed by Google Gemini. Do not write customer names or phone numbers here. AI can make mistakes."
- AC-2. Given a seller is signed in. When they open "Reports". Then there is no "Questions" tab, and a direct request to its API returns 403.
- AC-30. Given the "Questions" tab. When the owner presses "What sells poorly?", the question "Which products have not sold in the last 60 days and how many are in stock?" is asked, and for "How did the week go?" — "How did the last 7 days go compared to the previous 7?". Then this text appears in the conversation and goes to AI in the same way as a typed question.

### What to order
- AC-3. Given a product: 30 sold in 30 days, stock 4, minimum stock 0. When the owner presses "What to order?". Then the table shows "To order" 10 for the product.
- AC-4. Given the same product with minimum stock 20. Then "To order" is 16.
- AC-5. Given 10 sold, stock 0, minimum 0. Then "To order" is 5 (4.67 rounded up).
- AC-6. Given 0 sold, stock 1, minimum 3. Then "To order" is 2.
- AC-7. Given 30 sold, stock −2, minimum 0. Then "To order" is 16.
- AC-8. Given 30 sold, stock 14, minimum 0. Then the product is not in the list.
- AC-9. Given 32 sold and 2 returned in 30 days, stock 4, minimum 0. Then "Sold" is 30 and "To order" is 10.
- AC-10. Given an archived product with stock 0 and 30 sales. Then it is not in the list.
- AC-11. Given the only sale of a product was 31 days ago, stock 0, minimum 0. Then the product is not in the list.
- AC-12. Given the list is not empty. Then the table has the columns "Product" (with the SKU), "Stock", "Sold in 30 days", "To order", "Total" and a "Total" row; the order is by brand, then by name, products without a brand at the end. For "To order" 10 and the purchase price 120.00 the sum is 1,200.00 UAH. If the purchase price is 0, "—" is shown instead of the sum, and this product is not included in the "Total" row; if the price is 0 for all products in the list, the "Total" row also shows "—".
- AC-13. Given the list is not empty. When the owner presses "Copy". Then the clipboard has one line per product in the form "name (SKU) — N pcs", without prices and without a separate brand field: for the name "Мус для волосся" and the brand Kallos it is "Мус для волосся (KL-101) — 10 pcs", and "List copied" appears. If the browser did not allow copying, the error "Could not copy the list" appears.
- AC-14. Given all active products have enough stock. When the owner presses "What to order?". Then "Nothing to order" is visible, and no request is sent to AI.
- AC-15. Given the list is not empty. When the owner presses "What to order?". Then the table appears without waiting for AI, and a short explanation from AI is added below it when it arrives.
- AC-16. Given AI is unavailable or the key is not set. When the owner presses "What to order?". Then the table and "Copy" work, and a message from AC-23…AC-26 or AC-31 is visible instead of the explanation. If the answer is empty or blocked (AC-27), "AI could not explain the list" is visible.

### Free questions
- AC-17. Given the owner wrote "What should I order for next week?", and AI asked for a list for 7 days. Then for the product from AC-3 "To order" is 3, and "Stock for 7 days" is written above the table. The number of days is an integer from 1 to 90; for anything else the CRM answers AI with an error, and the table does not appear.
- AC-18. Given AI returned an answer text. Then the question and this text are visible on the screen; paragraphs are kept, HTML in the text is shown as ordinary characters.
- AC-32. Given, in Kyiv time, a sale for 500.00 UAH on 02.12.2026 at 23:30 and one for 300.00 UAH on 03.12.2026 at 00:30. When AI asks the CRM for sales on 2026-12-02. Then it gets revenue 500.00. Days in all data for AI are Kyiv days, and AI gets today's Kyiv date.
- AC-33. Given AI asked for an order list, and then a failure from AC-23…AC-27 or AC-31 happened. Then the table stays on the screen together with the error message.
- AC-34. Given any question. Then the instruction for AI requires it to answer questions about profit, markup or cost by saying that it does not have this data, and to point to the "Sales" and "Stock" tabs.
- AC-19. Given the previous answer is an order list. When the owner writes "only Kallos?". Then AI gets the previous questions and answers of this conversation (the last 6), and the list it asked for with the brand Kallos contains only products of this brand.
- AC-20. Given a conversation of several questions. When the owner presses "Start over", opens another tab of "Reports" or another CRM section, or reloads the page. Then the conversation is empty, and the next question goes without the previous ones. Switching to another browser tab does not erase the conversation.
- AC-21. Given the field is empty or has only spaces. Then the "Ask" button is disabled. More than 500 characters cannot be typed, and the API returns 400 for a longer question.
- AC-22. Given the answer is still being prepared. Then an indicator is visible, and the field, "Ask", "Start over" and the ready buttons are disabled.

### Errors
After each of these errors the question text stays in the field, the previous conversation stays on the screen, and it is possible to try again.
- AC-23. Given `GEMINI_API_KEY` is not set. Then the API starts as usual, and a question shows "AI is not set up: add a Gemini key to the server settings".
- AC-24. Given Gemini rejected the key. Then "Gemini did not accept the key. Check it in the server settings" is visible.
- AC-25. Given the free limit is used up (a 429 response). Then "The free Gemini limit is used up. Try later" is visible.
- AC-26. Given Gemini returned a 5xx error, there is no network, or 60 seconds passed since the question, counting all AI calls to the CRM data. Then "AI is not answering now. Try again" is visible.
- AC-27. Given Gemini returned an empty or blocked answer, or gave no text after 5 rounds of calls to the CRM data. Then "AI could not answer. Try asking differently" is visible.
- AC-31. Given Gemini returned another 4xx error (for example, the model no longer exists). Then "Gemini rejected the request. Check the model settings on the server" is visible.
- AC-35. Given the main Gemini model is overloaded (5xx) or its limit is used up (429). When the fallback model answers. Then the owner sees its answer without any error message. The message from AC-25 and AC-26 appears only if the fallback did not answer either.

### Data
- AC-28. Given any question. Then the requests to Gemini contain no purchase prices, cost, profit, order sums, customer names and phones, CRM user names, supplier names, or notes on movements and receipts. The exception is what the owner wrote in the question themselves.
- AC-29. Given any question, including «спиши 5 мусів» ("write off 5 mousses"). Then after the answer the products, stock, movements, sales and receipts in the database have not changed.

## Non-functional requirements
- The Gemini key is only on the server: it is not in API responses, in the web app or in the logs. Texts of questions and answers are not written to the log.
- One CRM response for AI contains at most 100 rows and their total number. From the order list AI gets the 100 products with the largest "To order". The order of rows in the data for AI does not depend on purchase prices; products that do not sell go by stock, from larger to smaller. The table on the screen shows all rows.
- Automated tests do not call the real Gemini.

## Open questions
- None.

## Handoff
ACs: 35. Open questions: 0. Next: /design report-questions.
