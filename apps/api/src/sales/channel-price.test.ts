import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { automaticPrice } from './channel-price.js';

describe('automaticPrice', () => {
  it.each([
    ['497.00', '10', '545.00'], // 546.70
    ['25.00', '10', '30.00'], // 27.50: exactly halfway goes up
    ['11.00', '10', '11.00'], // 12.10 -> 10.00 would be below the base price
    ['500.00', '12.5', '565.00'], // 562.50
    ['497.30', '0', '497.30'], // no surcharge, no rounding
  ])('AC-2, AC-9: %s with %s%% is %s', (base, percent, expected) => {
    expect(automaticPrice(new Prisma.Decimal(base), new Prisma.Decimal(percent)).toFixed(2)).toBe(expected);
  });
});
