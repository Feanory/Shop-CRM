import { describe, expect, it } from 'vitest';
import { adjustment, costTotals, movementsAfter, stockAtCount } from './stocktake-math.js';

const at = (time: string) => new Date(`2026-11-19T${time}:00.000Z`);

describe('movementsAfter', () => {
  const movements = [
    { productId: 1, quantity: -1, createdAt: at('10:00') },
    { productId: 1, quantity: -2, createdAt: at('12:00') },
    { productId: 1, quantity: 5, createdAt: at('13:00') },
    { productId: 2, quantity: -4, createdAt: at('12:00') },
  ];

  it('sums only this product and only after the count', () => {
    expect(movementsAfter(movements, 1, at('11:00'))).toBe(3);
    expect(movementsAfter(movements, 2, at('11:00'))).toBe(-4);
  });

  it('is zero for a line that was not counted', () => {
    expect(movementsAfter(movements, 1, null)).toBe(0);
  });

  it('ignores a movement at the exact moment of counting', () => {
    expect(movementsAfter(movements, 1, at('13:00'))).toBe(0);
  });
});

describe('stockAtCount', () => {
  it('undoes what happened after the count', () => {
    // 8 now, a sale of 2 after the count: there were 10 on the shelf at that moment.
    expect(stockAtCount(8, -2)).toBe(10);
  });
});

describe('adjustment', () => {
  it('is the difference between the count and the expected stock', () => {
    expect(adjustment(7, 10)).toBe(-3);
    expect(adjustment(12, 10)).toBe(2);
    expect(adjustment(10, 10)).toBe(0);
  });

  it('AC-26: is not clamped, the stock may go below zero', () => {
    // Counted 1 of 3, then 2 were sold: the removal is still -2, so stock 1 becomes -1.
    expect(adjustment(1, 3)).toBe(-2);
    expect(adjustment(0, 3)).toBe(-3);
  });

  it('AC-20: a negative expected stock gives a positive adjustment', () => {
    // Stock was -2, the shelf has 3: add 5.
    expect(adjustment(3, -2)).toBe(5);
  });

  it('takes only counted and expected: no current stock parameter', () => {
    expect(adjustment.length).toBe(2);
  });
});

describe('costTotals', () => {
  it('splits the value into shortage and surplus', () => {
    const totals = costTotals([
      { difference: -2, unitCost: '30.50' },
      { difference: -1, unitCost: '10.00' },
      { difference: 3, unitCost: '5.10' },
      { difference: 0, unitCost: '99.00' },
    ]);

    expect(totals.shortageCost.toFixed(2)).toBe('71.00');
    expect(totals.surplusCost.toFixed(2)).toBe('15.30');
  });
});
