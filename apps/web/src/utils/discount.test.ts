import { describe, expect, it, expectTypeOf } from 'vitest';
import { discountAmount, formatDiscount, formatDiscountShare, isDiscountValid, toSaleDiscount } from './discount';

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
    expect(toSaleDiscount(undefined)).toEqual({});
  });
});

describe('formatDiscount', () => {
  it('shows a percent or an amount', () => {
    expect(formatDiscount({ mode: 'percent', value: 15 }, 'uk')).toBe('15%');
    expect(formatDiscount({ mode: 'amount', value: 5 }, 'uk')).toMatch(/^5,00 грн$/);
  });
});

describe('formatDiscountShare', () => {
  it('shows the discount as a percent of the sum before it', () => {
    expect(formatDiscountShare('90.00', 900, 'uk')).toBe('10,0 %');
    expect(formatDiscountShare(1, 3, 'uk')).toBe('33,3 %');
  });

  it('shows a dash for an empty sum', () => {
    expect(formatDiscountShare(0, 0, 'uk')).toBe('—');
  });
});

describe('discount formatting in English', () => {
  it('formatDiscount shows a percent or an amount in UAH', () => {
    expect(formatDiscount({ mode: 'percent', value: 15 }, 'en')).toBe('15%');
    expect(formatDiscount({ mode: 'amount', value: 15 }, 'en')).toBe('15.00 UAH');
  });

  it('formatDiscount in Ukrainian keeps hryvnias', () => {
    expect(formatDiscount({ mode: 'amount', value: 15 }, 'uk')).toBe('15,00 грн');
  });

  it('AC-10: formatDiscountShare uses a dot and no space', () => {
    expect(formatDiscountShare('90.00', 900, 'en')).toBe('10.0%');
    expect(formatDiscountShare(1, 3, 'en')).toBe('33.3%');
  });

  it('AC-10: formatDiscountShare in Ukrainian and the dash', () => {
    expect(formatDiscountShare('90.00', 900, 'uk')).toBe('10,0 %');
    expect(formatDiscountShare(0, 0, 'en')).toBe('—');
    expect(formatDiscountShare(0, 0, 'uk')).toBe('—');
  });
});

describe('language', () => {
  it('is a required argument', () => {
    expectTypeOf<Parameters<typeof formatDiscount>['length']>().toEqualTypeOf<2>();
    expectTypeOf<Parameters<typeof formatDiscountShare>['length']>().toEqualTypeOf<3>();
  });
});
