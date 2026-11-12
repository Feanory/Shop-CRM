import { describe, expect, it } from 'vitest';
import { formatMoney } from './money';

// Intl puts a non-breaking space before "₴" and between thousands; `\s` matches it.
describe('formatMoney', () => {
  it('formats a string from the API', () => {
    expect(formatMoney('199.9')).toMatch(/^199,90\s₴$/);
  });

  it('formats a number with thousands separators', () => {
    expect(formatMoney(1234.5)).toMatch(/^1\s234,50\s₴$/);
  });

  it('formats zero', () => {
    expect(formatMoney(0)).toMatch(/^0,00\s₴$/);
  });
});
