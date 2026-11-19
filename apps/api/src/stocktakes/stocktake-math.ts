import { Prisma } from '../generated/prisma/client.js';

type Money = Prisma.Decimal | number | string;

export interface TimedMovement {
  productId: number;
  /** signed, as in StockMovement */
  quantity: number;
  createdAt: Date;
}

export interface CostLine {
  /** stock change on posting: + found extra, - missing */
  difference: number;
  unitCost: Money;
}

/**
 * Sum of a product's stock movements made after the moment it was counted.
 * They happened after the shelf was looked at, so they are not part of the count.
 * A line that was never counted has nothing after it.
 */
export function movementsAfter(movements: TimedMovement[], productId: number, countedAt: Date | null): number {
  if (countedAt === null) {
    return 0;
  }
  let sum = 0;
  for (const movement of movements) {
    if (movement.productId === productId && movement.createdAt > countedAt) {
      sum += movement.quantity;
    }
  }
  return sum;
}

/** Stock the system had at the moment of counting: current stock minus what changed since. */
export function stockAtCount(currentStock: number, movementsAfterCount: number): number {
  return currentStock - movementsAfterCount;
}

/**
 * How much to add to the current stock so it matches the count.
 * Never takes stock below zero: that only happens when a sale went through
 * after the shelf was counted as empty, i.e. the count itself was wrong.
 */
export function adjustment(counted: number, expected: number, currentStock: number): number {
  const difference = counted - expected;
  if (currentStock + difference < 0) {
    return -currentStock;
  }
  return difference;
}

/** Value of the missing and the extra goods at purchase price. Decimal math only. */
export function costTotals(lines: CostLine[]): { shortageCost: Prisma.Decimal; surplusCost: Prisma.Decimal } {
  let shortageCost = new Prisma.Decimal(0);
  let surplusCost = new Prisma.Decimal(0);
  for (const line of lines) {
    const value = new Prisma.Decimal(line.unitCost).mul(Math.abs(line.difference));
    if (line.difference < 0) {
      shortageCost = shortageCost.add(value);
    }
    if (line.difference > 0) {
      surplusCost = surplusCost.add(value);
    }
  }
  return { shortageCost, surplusCost };
}
