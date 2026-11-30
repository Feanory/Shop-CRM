import type { SaleDetailItem } from '@crm/shared';
import { describe, expect, it } from 'vitest';
import { returnTotalPreview, refundPreview, toKopecks } from './returnAmount';

const item = (overrides: Partial<SaleDetailItem>): SaleDetailItem => ({
  id: 1,
  productId: 1,
  productName: 'Крем',
  sku: 'KR-1',
  quantity: 3,
  returnedQuantity: 0,
  price: '146.67',
  discount: '0.00',
  amount: '440.00',
  ...overrides,
});

describe('toKopecks', () => {
  it('converts a money string to integer kopecks without float drift', () => {
    expect(toKopecks('440.00')).toBe(44000);
    expect(toKopecks('0.10')).toBe(10);
    expect(toKopecks('199.90')).toBe(19990);
    expect(toKopecks('0.00')).toBe(0);
  });
});

describe('refundPreview', () => {
  it('AC-5: 440.00 over 3 units refunds 146.67, 146.66, 146.67 (total 440.00)', () => {
    const steps = [0, 1, 2].map((returnedQuantity) => refundPreview(item({ returnedQuantity }), 1));

    expect(steps).toEqual(['146.67', '146.66', '146.67']);
  });

  it('AC-6: S = 1.00, n = 150, 150 single returns: each >= 0 and total exactly 1.00', () => {
    let totalKopecks = 0;
    for (let returnedQuantity = 0; returnedQuantity < 150; returnedQuantity++) {
      const step = refundPreview(item({ quantity: 150, amount: '1.00', returnedQuantity }), 1);
      expect(toKopecks(step)).toBeGreaterThanOrEqual(0);
      totalKopecks += toKopecks(step);
    }

    expect(totalKopecks).toBe(100);
  });

  it('AC-7: item B (price 100, discount 10, 1 of 1) refunds 90.00', () => {
    const result = refundPreview(
      item({ quantity: 1, price: '100.00', discount: '10.00', amount: '90.00' }),
      1,
    );

    expect(result).toBe('90.00');
  });

  it('AC-7: item A (price 200, discount 20) refunds 180.00', () => {
    const result = refundPreview(
      item({ quantity: 1, price: '200.00', discount: '20.00', amount: '180.00' }),
      1,
    );

    expect(result).toBe('180.00');
  });

  it('AC-8: S = 0.00 refunds 0.00', () => {
    expect(refundPreview(item({ amount: '0.00' }), 2)).toBe('0.00');
  });

  it('partial: 2 of 3 at once refunds 293.33', () => {
    expect(refundPreview(item({}), 2)).toBe('293.33');
  });

  it('partial after one earlier: 2 more of 3 refunds 293.33', () => {
    expect(refundPreview(item({ returnedQuantity: 1 }), 2)).toBe('293.33');
  });

  it('edge: all at once refunds exactly S', () => {
    expect(refundPreview(item({}), 3)).toBe('440.00');
  });

  it('edge: quantity 0 refunds 0.00', () => {
    expect(refundPreview(item({}), 0)).toBe('0.00');
  });

  it('rounds half up to kopecks: S = 0.05 over 2 units gives 0.03 then 0.02', () => {
    const base = { quantity: 2, amount: '0.05' };

    expect(refundPreview(item({ ...base, returnedQuantity: 0 }), 1)).toBe('0.03');
    expect(refundPreview(item({ ...base, returnedQuantity: 1 }), 1)).toBe('0.02');
  });
});

describe('returnTotalPreview', () => {
  const items = [
    item({ id: 10 }),
    item({ id: 11, quantity: 1, price: '100.00', discount: '10.00', amount: '90.00' }),
  ];

  it('sums the refunds of the chosen quantities', () => {
    expect(returnTotalPreview(items, { 10: 1, 11: 1 })).toBe('236.67');
  });

  it('ignores items with no chosen quantity and gives 0.00 for nothing', () => {
    expect(returnTotalPreview(items, { 11: 1 })).toBe('90.00');
    expect(returnTotalPreview(items, {})).toBe('0.00');
  });
});
