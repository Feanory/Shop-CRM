import { Prisma } from '../generated/prisma/client.js';

/**
 * Spreads `amount` over lines in proportion to their `weights`, rounded half up to kopecks.
 * The shares always add up to `amount` exactly: the rounding remainder goes to the biggest line
 * (the first one on a tie), so it never lands on a line with nothing left to discount.
 * The prisma migration `sale_item_discount` backfills old sales with the same rule.
 */
export function allocateDiscount(amount: Prisma.Decimal, weights: Prisma.Decimal[]): Prisma.Decimal[] {
  let totalWeight = new Prisma.Decimal(0);
  for (const weight of weights) {
    totalWeight = totalWeight.add(weight);
  }

  if (amount.isZero() || totalWeight.isZero()) {
    return weights.map(() => new Prisma.Decimal(0));
  }

  const shares = weights.map((weight) =>
    amount.mul(weight).div(totalWeight).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP),
  );

  let allocated = new Prisma.Decimal(0);
  for (const share of shares) {
    allocated = allocated.add(share);
  }

  let biggest = 0;
  for (let index = 1; index < weights.length; index++) {
    if (weights[index].gt(weights[biggest])) {
      biggest = index;
    }
  }
  shares[biggest] = shares[biggest].add(amount.sub(allocated));

  return shares;
}
