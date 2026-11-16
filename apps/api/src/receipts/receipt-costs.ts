import { Prisma } from '../generated/prisma/client.js';

type Money = Prisma.Decimal | number | string;

export interface CostLine {
  quantity: number;
  unitCost: Money;
}

/** Sum of quantity × unit cost. Decimal math only. */
export function receiptTotal(lines: CostLine[]): Prisma.Decimal {
  let total = new Prisma.Decimal(0);
  for (const line of lines) {
    total = total.add(new Prisma.Decimal(line.unitCost).mul(line.quantity));
  }
  return total;
}

/**
 * Weighted average purchase price after a delivery:
 * (stock × old cost + received × delivery cost) / (stock + received), rounded to kopecks.
 * With nothing in stock the delivery cost simply becomes the new price.
 */
export function averageCost(
  stockBefore: number,
  costBefore: Money,
  receivedQuantity: number,
  unitCost: Money,
): Prisma.Decimal {
  const deliveryCost = new Prisma.Decimal(unitCost);
  if (stockBefore <= 0) {
    return deliveryCost.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  }
  const valueBefore = new Prisma.Decimal(costBefore).mul(stockBefore);
  const valueReceived = deliveryCost.mul(receivedQuantity);
  return valueBefore
    .add(valueReceived)
    .div(stockBefore + receivedQuantity)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}
