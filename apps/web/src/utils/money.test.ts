import { describe, expect, it } from 'vitest';
import { formatAmount, formatMoney } from './money';

describe('formatMoney', () => {
  it('formats a string from the API', () => {
    expect(formatMoney('199.9')).toBe('199,90 грн');
  });

  it('formats a number with thousands separators', () => {
    // Intl separates thousands with a non-breaking space; `\s` matches it.
    expect(formatMoney(1234.5)).toMatch(/^1\s234,50 грн$/);
  });

  it('formats zero', () => {
    expect(formatMoney(0)).toBe('0,00 грн');
  });
});

describe('formatAmount', () => {
  it('formats without a currency', () => {
    expect(formatAmount('300.00')).toBe('300,00');
    expect(formatAmount('146.67')).toBe('146,67');
  });

  it('formats a number with thousands separators', () => {
    expect(formatAmount(1234.5)).toMatch(/^1\s234,50$/);
  });
});
