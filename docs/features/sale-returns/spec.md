# Sale returns

## Problem and audience
A customer brings back a product bought in the store: mostly a defect or an allergic reaction. Now the system can neither find an old sale nor make a return. A seller cannot give the money back in a way that keeps the stock, the movement log and the reports correct.

Who: a seller or the owner at the till. While there is no authorization, anyone with access to the CRM can make a return; a separate "Authorization" feature will limit the rights.

## Goals / Out of scope
- Goal: find a sale and make a full or partial return of a till sale. The money is calculated with all discounts taken into account, the product goes back to stock, the sales reports show net revenue.
- Out of scope:
  - exchanging a product for another one;
  - writing off a defective product during the return (it is written off later through a stocktake);
  - returns of Horoshop orders and imported sales;
  - a real fiscal return receipt in Checkbox (a stub for now, as for sales);
  - cancelling or editing a return that was already made;
  - a limit on the return period;
  - printing a return receipt;
  - the "Discounts" report (it shows the discounts given at the sale, and returns do not change it);
  - the "Dead stock" report (a sale that was returned in full still counts as a sale).

## Terms
- **Sale number** — `Sale.id`, shown as "#101". One sequence of numbers for all sources (till, import, Horoshop).
- **Till sale** — a sale with the source `POS`. Only such sales can be returned.
- **Line sum** — price × sold quantity − the full line discount (its own discount plus its share of the receipt discount), as stored in the sale.

## User stories
- As a seller, I find a sale by date or number, so that I see what the customer bought.
- As a seller, I return the whole sale or several pieces of separate lines and see the sum before I pay it out, so that I give the customer the right money.
- As the owner, I see revenue and profit in the reports with returns subtracted, so that I know the real numbers.

## Acceptance criteria

### Sales list and sale card
- AC-1. Given sales #101 (10:15) and #102 (12:40) were made today, and sale #100 yesterday. When I open the "Sales" tab. Then:
  - I see all sales of the chosen day (today by default), newest first: #102 and #101 with the time, sum, payment method and source;
  - sale #100 appears only when I choose yesterday's date;
  - the list is always for one day.
- AC-2. Given sale #100 from yesterday exists. When I type "100" into the search by number. Then I see sale #100, whatever date is chosen and whatever source it has. When I type "999", and there is no such sale. Then I see "Sale #999 not found".
- AC-3. Given sale #101 — cream 150.00 UAH × 2 and shampoo 150.00 UAH × 3 with a line discount of 10.00 UAH; 1 pc of the shampoo was already returned. When I open the sale card. Then:
  - for every line I see the quantity sold / returned, the price, the discount and the line sum (cream: 2 / 0, 300.00 UAH; shampoo: 3 / 1, 440.00 UAH);
  - below is the list of this sale's returns with the date, sum, payment method, fiscal status and comment.

### Making a return
- AC-4. Given till sale #101 — cream 150.00 UAH × 2 without discounts, paid by card; the cream's stock is 5. When I press "Return", then "Return all", and confirm. Then:
  - a return of 300.00 UAH by the "Card" method is made;
  - the cream's stock becomes 7;
  - the movement log gets a "Return" +2 movement with a link to sale #101;
  - I see the message "Return of 300.00 UAH completed".
- AC-5. The refund is calculated from the accumulated quantity, so that kopecks do not pile up:
  `sum = round(S × (returned before + q) / n) − round(S × returned before / n)`,
  where S is the line sum, n is the sold quantity, q is the quantity in this return. Rounding is to a kopeck, half up.
  Given the line "shampoo 150.00 UAH × 3, discount 10.00 UAH", S = 440.00 UAH. When I return 1 pc. Then 146.67 UAH. When I then return 1 more. Then 146.66 UAH. When I then return the last one. Then 146.67 UAH. In total exactly 440.00 UAH is returned.
- AC-6. Given the line "napkins 1.00 UAH for 150 pcs" (S = 1.00 UAH). When I return 1 pc at a time 150 times. Then no return has a negative sum, and in total exactly 1.00 UAH is returned.
- AC-7. Given a sale with product A 200.00 UAH × 1 and product B 100.00 UAH × 1, a receipt discount of 10% (30.00 UAH: 20.00 UAH on A, 10.00 UAH on B), 270.00 UAH in total. When I return only product B. Then the refund is 90.00 UAH.
- AC-8. Given a line sold with a 100% discount (S = 0.00 UAH). When I return it. Then a return of 0.00 UAH is made, and the product goes back to stock.
- AC-9. Given I typed quantities in the return form. When I look at the form before confirming. Then:
  - I see the sum to pay out, calculated by the AC-5 rule;
  - I see the refund method, the same as the sale's payment (cash or card); it cannot be changed.
- AC-10. Given the line "shampoo × 3", of which 2 were already returned. When I try to return 2 pcs. Then:
  - the field in the form does not let me type more than 1;
  - if such a request still reaches the server, no return is made and I see 'You can return at most 1 pcs of "Шампунь"';
  - the stock, the log and the money do not change.
  If nothing is left of the line (returned in full), the server answers '"Шампунь" has already been fully returned'.
- AC-11. Given all quantities in the return form are 0. Then the "Confirm" button is disabled. The server answers a request without lines with "Choose at least one line" and changes nothing.
- AC-12. The server rejects a return request and changes nothing if:
  - a quantity is not an integer or is less than 1 → "Quantity must be a whole number from 1";
  - a line does not belong to this sale → "This line is not from this sale";
  - one line is given twice → "This line is repeated".
  These cases are impossible in the form: the fields accept only integers from 0 to what is left of the line.
- AC-13. Given all lines of sale #101 are returned in full. When I open the card. Then I see the badge "Fully returned", and there is no "Return" button. The sale has the same badge in the sales list.
- AC-14. Given 1 pc is left of a line, and two returns of this piece are sent at the same time. Then only one is made; the other gets '"…" has already been fully returned' (AC-10). The stock grows by 1 once, and there is one "Return" movement.
- AC-15. Given a sale was imported from Torgsoft or came from Horoshop. When I open its card. Then there is no "Return" button. The server answers a return request for such a sale with "Only till sales can be returned" and changes nothing.
- AC-16. Given a till sale whose fiscal status is "not fiscalized" or "fiscalization failed". When I make a return. Then it is made in the same way as for a fiscalized sale.
- AC-17. Given a product from the sale has been archived since. When I return it. Then the return is made, the product's stock grows, and the product stays archived.
- AC-18. The comment on a return is optional, up to 500 characters.
  - Given I typed the comment "Алергія". When I make the return. Then the comment is visible in the sale card among the returns and in the movement log next to the "Return" movement.
  - A return without a comment is made too.
  - The field in the form does not let me type more than 500 characters. The server answers a longer comment with "Comment: up to 500 characters" and changes nothing.

### Fiscalization
- AC-19. Given Checkbox is not configured. When I make a return. Then the return is saved with the fiscal status "not fiscalized" (`SKIPPED`), like sales.
- AC-20. Given the PRRO returns an error. When I make a return. Then:
  - the return, the stock and the movement are already saved and stay;
  - the fiscal status of the return is "fiscalization failed" (`FAILED`);
  - I see the message about a successful return with a warning that the return receipt was not fiscalized.

### Reports
A return counts on the date of the return, not of the sale.

- AC-21. Given on 1 December cream 150.00 UAH × 2 was sold (cost in the sale 80.00 UAH per piece), on 5 December one piece was returned (150.00 UAH). When I look at the sales report by day. Then:
  - 1 December: revenue 300.00 UAH, cost 160.00 UAH, profit 140.00 UAH, 1 receipt — not changed by the return;
  - 5 December: revenue −150.00 UAH, cost −80.00 UAH, profit −70.00 UAH, 0 receipts, markup "—";
  - the total for 1–5 December: revenue 150.00 UAH, cost 80.00 UAH, profit 70.00 UAH.
  Explanation: the cost of a return is taken from the sale (`unitCost`), not from the product's current price. The "Discounts" column does not take returns into account. The number of receipts counts only sales.
- AC-22. Given the situation from AC-21. When I look at the report by product group for 1–5 December. Then the cream's group has quantity 1, revenue 150.00 UAH, cost 80.00 UAH, profit 70.00 UAH. For a period with only returns (5 December) the quantity −1 is shown as is.
- AC-23. Given the situation from AC-21. When I look at the summary for 1–5 December. Then:
  - revenue 150.00 UAH, 1 receipt;
  - separately "Returns: 150.00 UAH";
  - in the top products the cream has 1 pc (2 sold − 1 returned).
  Products whose sold minus returned for the period is ≤ 0 do not get into the top.
- AC-24. Given the situation from AC-21. When the assistant calls the MCP tool `sales_summary` for 1–5 December. Then it gets the same revenue 150.00 UAH and the same returns sum 150.00 UAH as the summary. The tool description mentions returns.

## Non-functional requirements
- Money: only `Decimal` on the server, strings in JSON. The AC-5 rule guarantees that every return is ≥ 0, and the sum of all returns of a line is never larger than S and equals S when everything is returned.
- The return, the stock increase and the `RETURN` movement are written in one transaction; the check "not more than is left" is protected from simultaneous requests (AC-14).
- Fiscalization of a return happens after the DB commit, and its failure does not cancel the return (AC-19, AC-20).
- The product's average cost (`purchasePrice`) does not change on a return. Reports subtract the cost by `unitCost` from the sale. A small difference between the stock value and the cost in the reports is acceptable.
- The list of a day's sales opens in no more than 1 s with 300 sales per day and shows all sales of the day without cutting them off.

## Open questions
— (all closed. Interview: money by the same method; the product always goes back to stock; reports by the return date; no time limit; a list by date with search by number; the comment is optional; imported sales are not returned. Default decisions after the critic review, approved by the owner on 2026-11-30: AC-8, AC-16, AC-17, AC-21 (cost from the sale), AC-23 (negative ones are not in the top).)

## Handoff
24 criteria, no open questions. Next: `/design sale-returns` (hard path):
- the return model and the migration;
- `POST /api/sales/:id/returns`, the sales list for a day, search by number, the card with returns;
- the returns field in `/reports/summary`, reports with returns subtracted;
- the "Sales" screen and the sale card.
