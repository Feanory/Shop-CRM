import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { averageCost, receiptTotal } from './receipt-costs.js';

describe('receiptTotal', () => {
  it('sums quantity × unit cost without float errors', () => {
    const total = receiptTotal([
      { quantity: 3, unitCost: 0.1 },
      { quantity: 2, unitCost: new Prisma.Decimal('40.55') },
    ]);

    expect(total.toFixed(2)).toBe('81.40');
  });

  it('is zero for an empty receipt', () => {
    expect(receiptTotal([]).toFixed(2)).toBe('0.00');
  });
});

describe('averageCost', () => {
  it('weights the old and the new cost by quantity', () => {
    // 10 pcs at 30 + 5 pcs at 45 = 525 / 15
    expect(averageCost(10, '30.00', 5, 45).toFixed(2)).toBe('35.00');
  });

  it('rounds to kopecks, half up', () => {
    // (2 × 10 + 1 × 10.01) / 3 = 10.00333…; (1 × 10 + 1 × 10.01) / 2 = 10.005
    expect(averageCost(2, 10, 1, 10.01).toFixed(2)).toBe('10.00');
    expect(averageCost(1, 10, 1, 10.01).toFixed(2)).toBe('10.01');
  });

  it('takes the delivery cost when nothing was in stock', () => {
    expect(averageCost(0, '99.00', 5, 45).toFixed(2)).toBe('45.00');
  });

  it('keeps the cost when the delivery has the same price', () => {
    expect(averageCost(7, '30.00', 3, '30.00').toFixed(2)).toBe('30.00');
  });
});
