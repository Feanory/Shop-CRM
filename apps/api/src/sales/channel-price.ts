import { Prisma } from '../generated/prisma/client.js';

const ROUND_TO = 5;

/**
 * Price of one unit with the channel surcharge: rounded to the nearest 5 hryvnias (halfway goes up),
 * but never below the base price. Without a surcharge the base price is not rounded.
 * The till shows the same price before payment: `automaticPrice` in apps/web/src/utils/channelPrice.ts.
 */
export function automaticPrice(basePrice: Prisma.Decimal, surchargePercent: Prisma.Decimal): Prisma.Decimal {
  if (surchargePercent.isZero()) {
    return basePrice;
  }
  const withSurcharge = basePrice.mul(surchargePercent.add(100)).div(100);
  const rounded = withSurcharge.div(ROUND_TO).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).mul(ROUND_TO);
  return Prisma.Decimal.max(rounded, basePrice);
}
