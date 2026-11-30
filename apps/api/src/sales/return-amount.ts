import { Prisma } from '../generated/prisma/client.js';

const roundToKopecks = (value: Prisma.Decimal): Prisma.Decimal =>
  value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

/** What the customer paid for a sale line: price × quantity − discount (the line's S). */
export function lineAmount(price: Prisma.Decimal, quantity: number, discount: Prisma.Decimal): Prisma.Decimal {
  return price.mul(quantity).sub(discount);
}

export interface RefundAmountInput {
  /** S: what the customer paid for the whole line. */
  lineAmount: Prisma.Decimal;
  /** n: units sold on the line. */
  sold: number;
  /** r: units already returned before this return. */
  returnedBefore: number;
  /** q: units returned now. */
  quantity: number;
}

/**
 * Refund for q units of a line, by the cumulative rule:
 * round(S × (r + q) / n) − round(S × r / n), half up to kopecks.
 * Rounding the running total instead of each step means no kopeck drift:
 * every refund is >= 0, and the refunds over all returns add up to exactly S,
 * so returning the last unit refunds whatever is left.
 */
export function refundAmount(input: RefundAmountInput): Prisma.Decimal {
  const { lineAmount: lineSum, sold, returnedBefore, quantity } = input;
  const refundedAfter = roundToKopecks(lineSum.mul(returnedBefore + quantity).div(sold));
  const refundedBefore = roundToKopecks(lineSum.mul(returnedBefore).div(sold));
  return refundedAfter.sub(refundedBefore);
}
