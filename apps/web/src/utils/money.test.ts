import { describe, expect, it, expectTypeOf } from 'vitest';
import { formatAmount, formatMoney } from './money';

describe('formatMoney', () => {
  it('formats a string from the API', () => {
    expect(formatMoney('199.9', 'uk')).toBe('199,90 грн');
  });

  it('formats a number with thousands separators', () => {
    // Intl separates thousands with a non-breaking space; `\s` matches it.
    expect(formatMoney(1234.5, 'uk')).toMatch(/^1\s234,50 грн$/);
  });

  it('formats zero', () => {
    expect(formatMoney(0, 'uk')).toBe('0,00 грн');
  });
});

describe('formatAmount', () => {
  it('formats without a currency', () => {
    expect(formatAmount('300.00', 'uk')).toBe('300,00');
    expect(formatAmount('146.67', 'uk')).toBe('146,67');
  });

  it('formats a number with thousands separators', () => {
    expect(formatAmount(1234.5, 'uk')).toMatch(/^1\s234,50$/);
  });
});

describe('money in English', () => {
  it('AC-8: formats with a comma thousands separator and UAH', () => {
    expect(formatMoney(1234.5, 'en')).toBe('1,234.50 UAH');
  });

  it('AC-8: formats a small negative amount', () => {
    expect(formatMoney(-0.12, 'en')).toBe('-0.12 UAH');
  });

  it('AC-8: formatAmount has no currency', () => {
    expect(formatAmount('1234.5', 'en')).toBe('1,234.50');
  });

  it('AC-8: Ukrainian keeps the old output when passed explicitly', () => {
    expect(formatMoney(1234.5, 'uk')).toMatch(/^1\s234,50 грн$/);
    expect(formatMoney(-0.12, 'uk')).toBe('-0,12 грн');
    expect(formatAmount('300.00', 'uk')).toBe('300,00');
  });
});

describe('language', () => {
  it('is a required argument', () => {
    expectTypeOf<Parameters<typeof formatAmount>['length']>().toEqualTypeOf<2>();
    expectTypeOf<Parameters<typeof formatMoney>['length']>().toEqualTypeOf<2>();
  });
});
