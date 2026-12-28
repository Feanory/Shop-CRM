import { describe, expect, it } from 'vitest';
import { automaticPrice } from './channelPrice';

describe('automaticPrice', () => {
  // The same cases as in apps/api/src/sales/channel-price.test.ts: the till must show what the API saves.
  it.each([
    ['497.00', 10, 545],
    ['25.00', 10, 30],
    ['11.00', 10, 11],
    ['500.00', 12.5, 565],
    ['497.30', 0, 497.3],
  ])('AC-2, AC-9: %s with %s%% is %s', (base, percent, expected) => {
    expect(automaticPrice(base, percent)).toBe(expected);
  });
});
