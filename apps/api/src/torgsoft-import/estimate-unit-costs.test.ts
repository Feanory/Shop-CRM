import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { estimateUnitCosts } from './estimate-unit-costs.js';
import type { DailyTrade } from './read-trade-report.js';
import type { TorgsoftSaleLine } from './torgsoft-sales.js';

const money = (value: string) => new Prisma.Decimal(value);

function line(sku: string, day: string, quantity: number, paid: string): TorgsoftSaleLine {
  return { day, checkNumber: 1, title: `BBW Item ${sku} gel`, sku, quantity, price: money(paid), paid: money(paid) };
}

function trade(revenue: string, cost: string): DailyTrade {
  return { revenue: money(revenue), cost: money(cost) };
}

describe('estimateUnitCosts', () => {
  const known = new Map([['00001', money('100.00')]]);

  it('uses the purchase price of known products', () => {
    const [costed] = estimateUnitCosts([line('00001', '2026-10-01', 2, '400')], known, new Map());

    expect(costed.unitCost.toFixed(2)).toBe('100.00');
    expect(costed.costSource).toBe('product');
  });

  it('spreads the leftover daily cost from the trade report over unknown products by what was paid', () => {
    const lines = [
      line('00001', '2026-10-01', 1, '200'),
      line('00002', '2026-10-01', 1, '300'),
      line('00003', '2026-10-01', 2, '600'),
    ];
    // Day cost 550: 100 is the known product, 450 is left for 900 UAH paid -> 0.5 of the price.
    const costed = estimateUnitCosts(lines, known, new Map([['2026-10-01', trade('1100', '550')]]));

    expect(costed.map((item) => item.costSource)).toEqual(['product', 'trade-report', 'trade-report']);
    expect(costed[1].unitCost.toFixed(2)).toBe('150.00');
    expect(costed[2].unitCost.toFixed(2)).toBe('150.00');
  });

  it('uses the average cost share of the trade report for days it does not cover', () => {
    const lines = [line('00002', '2026-09-15', 1, '300')];
    const tradeDays = new Map([
      ['2026-10-01', trade('1000', '600')],
      ['2026-10-02', trade('0', '0')],
    ]);

    const [costed] = estimateUnitCosts(lines, known, tradeDays);

    expect(costed.costSource).toBe('average');
    expect(costed.unitCost.toFixed(2)).toBe('180.00');
  });

  it('falls back to the average when known products already cost more than the trade report says', () => {
    const lines = [line('00001', '2026-10-01', 3, '600'), line('00002', '2026-10-01', 1, '100')];
    const tradeDays = new Map([['2026-10-01', trade('700', '250')]]);

    const costed = estimateUnitCosts(lines, known, tradeDays);

    expect(costed[1].costSource).toBe('average');
    // 250 / 700 of 100 UAH, rounded to kopecks.
    expect(costed[1].unitCost.toFixed(2)).toBe('35.71');
  });

  it('without a trade report, averages the cost share of known products', () => {
    const lines = [line('00001', '2026-09-01', 1, '250'), line('00002', '2026-09-01', 1, '500')];

    const costed = estimateUnitCosts(lines, known, new Map());

    expect(costed[1].costSource).toBe('average');
    expect(costed[1].unitCost.toFixed(2)).toBe('200.00');
  });

  it('fails when nothing is known to estimate from', () => {
    expect(() => estimateUnitCosts([line('00002', '2026-09-01', 1, '500')], new Map(), new Map())).toThrow(
      'No cost for "BBW Item 00002 gel"',
    );
  });
});
