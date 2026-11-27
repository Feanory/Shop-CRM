import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { allocateDiscount } from './allocate-discount.js';

const money = (value: string) => new Prisma.Decimal(value);
const asStrings = (shares: Prisma.Decimal[]) => shares.map((share) => share.toFixed(2));

describe('allocateDiscount', () => {
  it('splits in proportion to the weights', () => {
    expect(asStrings(allocateDiscount(money('30'), [money('100'), money('200')]))).toEqual(['10.00', '20.00']);
  });

  it('gives the rounding remainder to the biggest line so the shares add up exactly', () => {
    // 0.10 over 1 : 1 : 1.5 : 1 -> 0.02, 0.02, 0.03, 0.02 = 0.09, the missing kopeck goes to the 1.5 line
    const shares = allocateDiscount(money('0.10'), [money('1'), money('1'), money('1.5'), money('1')]);

    expect(asStrings(shares)).toEqual(['0.02', '0.02', '0.04', '0.02']);
  });

  it('takes back an over-rounded kopeck from the biggest line', () => {
    // 0.05 / 2 = 0.025 -> 0.03 each = 0.06, one kopeck too much
    const shares = allocateDiscount(money('0.05'), [money('10'), money('10')]);

    expect(asStrings(shares)).toEqual(['0.02', '0.03']);
  });

  it('gives nothing to a line with zero weight', () => {
    expect(asStrings(allocateDiscount(money('5'), [money('0'), money('100')]))).toEqual(['0.00', '5.00']);
  });

  it('returns zeros for a zero amount or zero weights', () => {
    expect(asStrings(allocateDiscount(money('0'), [money('10'), money('20')]))).toEqual(['0.00', '0.00']);
    expect(asStrings(allocateDiscount(money('5'), [money('0')]))).toEqual(['0.00']);
  });
});
