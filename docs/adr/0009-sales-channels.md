# ADR 0009: Sales channels and surcharge

- **Status:** accepted (approved by the owner 2026-12-28)
- **Date:** 2026-12-28
- **Feature:** [docs/features/sales-channels](../features/sales-channels/spec.md)

## Context

The store sells on Instagram and in its Horoshop store, where prices are about 10% higher. A sale must keep the price the customer paid, and the reports must show the surcharge apart from discounts. Refunds, revenue and profit are already counted from `SaleItem.price`, `quantity` and `discount`.

## Options

1. **A surcharge amount on the sale**, the mirror of a discount. It would have to be spread over the lines, and every refund and report formula would need one more term.
2. **The real sale price on the line, plus the base price next to it.** The surcharge is derived: (`price` − `basePrice`) × `quantity`.
3. **A second price on every product.** Exact, but the owner would have to fill in and maintain it for the whole catalogue.

For the channel itself: reuse `Sale.source`, or add a new field.

## Decision

- Option 2. A sale price below the base price is stored as `price = basePrice` and the difference goes into `discount`, so `price >= basePrice` always holds and a line never has a negative surcharge.
- A new nullable `Sale.channel`. `source` says where the record came from, and only `POS` sales can be returned; a Horoshop order typed into the till is still a `POS` record.
- The percent is stored once per channel. A sale keeps the prices, not the percent, because a price can be typed by hand.

## Consequences

- Refund and revenue formulas do not change.
- Changing the percent or the product price never changes a paid sale.
- Correcting the channel of a sale moves it between report rows, but its amounts stay.
- Sales made before this feature have no channel and are reported as "Not specified".

## Rolling back

The old code ignores the new column and table, but it does not fill the required `basePrice`, so a rollback needs a migration that drops it or makes it nullable. Paid sales keep the right totals; only the split between base price and surcharge, and the channel, are lost.
