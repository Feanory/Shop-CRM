# Sales channels and surcharge

## Problem and audience

The store sells in two places: on Instagram, where it started and where most sales happen, and in its Horoshop online store. Prices on the site are about 10% higher, because the site and its services cost money. The till knows one price per product and can only lower it with a discount, so a site order cannot be entered at the price the customer paid, and the reports cannot tell what each place earns. The owner and the sellers both enter sales.

## Goals / Out of scope

- Goal: every new sale has a channel; Horoshop prices get a surcharge automatically; any unit price can be corrected in the receipt.
- Goal: a report that compares the channels, with the surcharge separate from discounts.
- Out of scope: monthly Horoshop costs and the net result after them (the next feature); a price per product for Horoshop; importing orders from Horoshop (no API in the store's plan); a surcharge for Instagram; a channel for walk-in sales; changing the amounts of a paid sale; a channel filter in the other reports, in the AI questions and in the MCP server.

## Terms

- **Base price**: the product's `retailPrice` at the moment of sale. It is the Instagram price.
- **Sale price**: the price of one unit in the receipt before line and receipt discounts.
- **Surcharge**: (sale price − base price) × quantity when the sale price is higher, otherwise 0. The UI calls it "Surcharge" / «Надбавка», because «Накрутка» already means profit over cost in the reports.
- **Automatic price**: the sale price that nobody typed. Instagram: the base price. Horoshop: base price + surcharge percent, rounded to the nearest 5 UAH (exactly halfway goes up), but never below the base price. With 0% it is the base price, without rounding.
- **Manual price**: a sale price typed in the receipt line.

## Acceptance criteria

### Till: channel and prices

- AC-1. Given a new receipt. When the till opens. Then the channel is Instagram and a product with the base price 497.00 is in the receipt at 497.00.
- AC-2. Given the surcharge is 10%. When the user picks Horoshop. Then all lines with an automatic price, and products added later, show the Horoshop price: 497.00 → 545.00 (546.70 rounded), 25.00 → 30.00 (27.50 rounded up), 11.00 → 11.00 (12.10 would round to 10.00, below the base price). Picking Instagram again returns the base prices.
- AC-3. Given a line with the base price 500.00, in either channel. When the user types the unit price 520.00. Then the line uses 520.00, and the base price 500.00 stays visible next to it. The user can return the line to its automatic price. A price is from 0.00 to 999,999.99 with at most 2 decimals; the field does not accept anything else, and the API refuses it. An empty field means the automatic price.
- AC-4. Given a receipt with a manual price. When the user switches the channel. Then the manual price is dropped, and the line gets the automatic price of the new channel; its discount stays.
- AC-5. Given a Horoshop line of 2 units at 550.00 (base 500.00) with a 5% line discount. When it is sold. Then the discount is counted from the sale price: 55.00, the line total is 1045.00 and the surcharge is 100.00. A receipt discount also applies after the surcharge: one unit at 550.00 with a 5% receipt discount gives the total 522.50.
- AC-6. Given a line of 2 units with the base price 500.00 and the manual price 450.00. When it is sold. Then the difference is stored as a discount: price 500.00, discount 100.00, line total 900.00, surcharge 0.00. With a 10% line discount on top, the discount is counted from 900.00: the stored discount is 190.00 and the line total 810.00. An amount discount above 900.00 is refused, as it is today for a discount above the line sum.
- AC-7. Given a paid Horoshop sale. When the next receipt starts, or the user clears a receipt. Then the channel is Instagram. After a failed payment the receipt keeps its channel and manual prices.
- AC-8. Given an unfinished Horoshop receipt with one manual price 520.00. When the user leaves the till and returns on the same store day. Then the channel and the manual price are restored, and automatic prices are counted from the current base price and percent. The existing notice about changed prices compares the unit prices the lines show, so a Horoshop line is listed with its Horoshop prices, also when only the percent changed, and a line with a manual price is not listed. A draft saved before this feature opens as an Instagram receipt with its lines and discounts.

### Surcharge percent

- AC-9. Given the surcharge is 10%. When the owner or a seller changes it at the channel switch on the till to 12.5%. Then it is saved for all users, and automatic Horoshop prices in the open receipt change: 500.00 → 565.00 (562.50 rounded). Paid sales do not change. The percent is from 0 to 100 with at most 2 decimals; other values are refused and the old percent stays.
- AC-10. Given an open receipt, while another user has changed the surcharge percent from 10% to 12% (Horoshop receipt) or the base price of a product in it from 500.00 to 600.00 (either channel, also for a line with a manual price). When the user pays. Then the sale is not saved and stock does not change; the till says that prices have changed and shows the current ones, while manual prices stay as typed. The next payment succeeds.
- AC-11. Given the percent cannot be loaded. When the till opens. Then Horoshop cannot be picked and the till says why, while Instagram sales work. A restored Horoshop receipt cannot be paid until the percent loads or the user picks Instagram.

### Paid sales

- AC-12. Given a paid sale from the till. When a user opens the sales list and the sale card. Then both show the channel; the card also shows the surcharge of the sale when it is above 0. Sales made before this feature show "Not specified".
- AC-13. Given a till sale. When the owner or a seller changes its channel in the sale card: Instagram to Horoshop, Horoshop to Instagram, or "Not specified" to either. Then only the channel changes: prices, discounts, surcharge, total, stock, returns and the fiscal status stay, and the reports count the sale in the new channel. So a Horoshop sale with the surcharge 100.00 moved to Instagram adds 100.00 to the surcharge of the Instagram row. This also works for a sale with returns. A channel cannot be set back to "Not specified", and an imported sale (`source` other than `POS`) cannot get one.
- AC-14. Given the sale from AC-5 (2 units, line total 1045.00). When one unit is returned. Then the refund is 522.50.

### Report

- AC-15. Given in the chosen period: the Horoshop sale from AC-5 with the unit cost 300.00, and later in the same period the return from AC-14. When the owner opens the "Sales" report. Then the "By channel" table has a Horoshop row: receipts 1, average receipt 1045.00, discounts 55.00, surcharge 100.00, returns 522.50, revenue 522.50, cost 300.00, gross profit 222.50. As in the other tables, revenue and cost are after returns, and the average receipt, discounts and surcharge stay as sold.
- AC-16. Given a sale made in one period and returned in the next. When the next period is chosen. Then the return is counted in the channel of its sale, with 0 receipts and "—" as the average receipt.
- AC-17. Given sales in both channels and sales without a channel. When the report opens. Then it has a row for each channel with sales or returns in the period, "Not specified" last, and a total row. The total revenue equals the revenue of the "Sales by day" table for the same period; the total average receipt is all money sold before returns divided by all receipts, or "—" with 0 receipts.
- AC-18. Given a seller. When they open the "Sales" report. Then they see the "By channel" table without cost and gross profit, and the API does not send these fields to them.

## Non-functional requirements

- All money is calculated on the server with `Decimal`; the total the till showed before payment is the total that is saved (AC-10).
- Every action here is open to the owner and to sellers, by the owner's decision, except seeing cost and profit.
- A PRRO outage does not affect the sale, as today. The stored `SaleItem.price` and `SaleItem.discount` are what goes to the fiscal receipt: for AC-6 that is 500.00 × 2 with the discount 100.00.
- The till stays usable on a phone: the channel switch and the price field fit without horizontal scrolling.

## Technical decisions

The reasons for the stored data are in [ADR 0009](../../adr/0009-sales-channels.md).

- **Stored data.** `Sale.channel` is a nullable enum `INSTAGRAM | HOROSHOP`; `Sale.source` keeps its meaning (where the record came from; returns depend on it). `SaleItem.basePrice` is a required `Decimal(10,2)`. A new table holds the surcharge percent of a channel, `Decimal(5,2)`.
- **Migration.** Existing sales get `channel = NULL`; existing lines get `basePrice = price`, so their surcharge is 0. The Horoshop percent starts at 10.00. No amount of an existing sale changes. The Torgsoft import writes `basePrice = price` and no channel.
- **`POST /api/sales`.** New optional fields: `channel` (default `INSTAGRAM`, so a till page opened before the deploy keeps selling), `surchargePercent` (required for Horoshop: the percent the till showed) and, per item, `basePrice` (the base price the till showed) and `unitPrice` (only for a manual price). The server counts automatic prices itself. A percent or base price that differs from the current one gives 409 with a new error code and changes nothing; an old till page sends neither and is not checked.
- **New endpoints**, all for any logged-in user: read and change the surcharge percent; change the channel of a sale; the report by channel. The sale list and the sale card also return `channel`, and the card returns the surcharge.
- **Clients.** The browser is the only client that uses the new fields; the MCP server and the scripts keep working unchanged. No new env vars or external services.

## Open questions

None.
