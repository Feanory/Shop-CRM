# Retro: Sales channels and surcharge

Risky change: a migration and a change to how prices, discounts and totals are counted. It went through `spec`, `build` and `ship` of acceptline 0.3.0.

## Numbers
- Documents: spec (18 AC), ADR 0009, review (two iterations). No separate contracts, UX flow or task list.
- PR #47: 7 commits, 87 files, +2389 / −258 lines. About 1 h 10 min from the spec commit to the merge (2026-12-28, 12:50 → 13:58).
- Review: 1 major and 4 minor findings in the first iteration, 1 minor in the second. All six are fixed.

## What worked
- **The interview settled the money rules before any code.** "Below the base price is a discount, above it is a surcharge", rounding to 5 UAH and "the channel can be corrected, the amounts cannot" came from the owner's answers. No calculation rule changed after the spec was approved.
- **Concrete numbers in the criteria.** The same examples (497.00 → 545.00, 25.00 → 30.00, 11.00 → 11.00) test both the API and the till, so the two copies of the price formula cannot drift apart unnoticed.
- **The independent reviewer found what the author's checks did not.** The author's e2e run was green, while the reviewer's failed three times out of three.
- **Each fix was checked against the old code.** The new tests for the late answers and for `null` prices fail without the fix.
- **The migration was tried first** on a throwaway database and then on a backed-up dev database. On the server the totals before and after it were compared: 3 sales, 1210.00, unchanged.

## What got in the way

| # | Problem | Effect | Change |
|---|---|---|---|
| 1 | The e2e measured the page width once, right after `setViewportSize`, while the desktop table was still on the page | Passed for the author, failed for the reviewer. In CI it would have blocked `Promote to production` | `docs/harness.md`, Test notes: after a viewport change wait for the new layout, then poll the measurement |
| 2 | The same kind of bug three times: an answer that came after the user had left the screen still changed it. The sale card opened again, and twice a closed till could overwrite a newer saved receipt | Three of the six review findings; the third was found only in the second iteration, because the first fixes covered only the reported places | `docs/harness.md`, Design checklist: decide what a late answer does. After one such finding, check every async handler of the same screen |
| 3 | Another project's Postgres had taken port 5433. The CRM database could not start there, and Prisma went to the other project's database | The owner got `P1000` during the walkthrough and the stand lost its database. The other database refused the login, so nothing was changed | PR #46 moved the dev database to 5434. `docs/harness.md`, Dev stand: check whose database answers before applying a migration |

## Without changes
- **`null` in an optional price gave a 500 instead of a 400.** `@IsOptional()` lets `null` through. The till never sends it, and the two fields are fixed. A rule for every optional field would cost more than it saves.
- **The last fix was not reviewed again.** The process allows two iterations. The fix is one condition with a test, and the PR says so.
- **"Cash" and "Card" labels are cut off in Ukrainian on a 1280 px screen.** Seen in the screenshots; the buttons were not part of this change. It is a separate small fix.
- **Monthly Horoshop costs and the net result of the channel** were left out of the spec on purpose. They are the next possible feature.
