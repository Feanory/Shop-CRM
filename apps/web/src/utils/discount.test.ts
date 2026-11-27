import { describe, expect, it } from 'vitest';
import { discountAmount, isDiscountValid, toSaleDiscount } from './discount';

describe('discountAmount', () => {
  it('returns an amount as is', () => {
    expect(discountAmount(200, { mode: 'amount', value: 25.5 })).toBe(25.5);
  });

  it('turns a percent into kopecks, rounding half up', () => {
    expect(discountAmount(199.9, { mode: 'percent', value: 10 })).toBe(19.99);
    // 15% of 199.90 = 29.985
    expect(discountAmount(199.9, { mode: 'percent', value: 15 })).toBe(29.99);
  });

  it('is 0 without a discount', () => {
    expect(discountAmount(100, { mode: 'percent', value: 0 })).toBe(0);
  });
});

describe('isDiscountValid', () => {
  it('allows a percent up to 100', () => {
    expect(isDiscountValid(50, { mode: 'percent', value: 100 })).toBe(true);
    expect(isDiscountValid(50, { mode: 'percent', value: 101 })).toBe(false);
  });

  it('allows an amount up to the sum', () => {
    expect(isDiscountValid(50, { mode: 'amount', value: 50 })).toBe(true);
    expect(isDiscountValid(50, { mode: 'amount', value: 50.01 })).toBe(false);
  });

  it('rejects a negative value', () => {
    expect(isDiscountValid(50, { mode: 'amount', value: -1 })).toBe(false);
  });
});

describe('toSaleDiscount', () => {
  it('sends a percent as discountPercent', () => {
    expect(toSaleDiscount({ mode: 'percent', value: 10 })).toEqual({ discountPercent: 10 });
  });

  it('sends an amount as discount', () => {
    expect(toSaleDiscount({ mode: 'amount', value: 50 })).toEqual({ discount: 50 });
  });

  it('sends nothing without a discount', () => {
    expect(toSaleDiscount({ mode: 'amount', value: 0 })).toEqual({});
  });
});
