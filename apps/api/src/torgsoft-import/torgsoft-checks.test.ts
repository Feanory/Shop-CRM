import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { groupChecks } from './torgsoft-checks.js';
import type { TorgsoftSaleLine } from './torgsoft-sales.js';

function line(checkNumber: number, day: string, quantity: number, price: string, paid: string): TorgsoftSaleLine {
  return {
    day,
    checkNumber,
    title: 'BBW Soap 09032 hand soap',
    sku: '09032',
    quantity,
    price: new Prisma.Decimal(price),
    paid: new Prisma.Decimal(paid),
  };
}

describe('groupChecks', () => {
  it('groups lines by check number with subtotal and paid total', () => {
    const checks = groupChecks([
      line(352, '2026-09-02', 2, '300', '586'),
      line(350, '2026-09-01', 1, '310', '310'),
      line(352, '2026-09-02', 1, '490', '490'),
    ]);

    expect(checks.map((check) => check.checkNumber)).toEqual([350, 352]);
    expect(checks[1].lines).toHaveLength(2);
    expect(checks[1].subtotal.toFixed(2)).toBe('1090.00');
    expect(checks[1].total.toFixed(2)).toBe('1076.00');
  });

  it('fails when one check number appears on two days', () => {
    expect(() => groupChecks([line(1, '2026-09-01', 1, '10', '10'), line(1, '2026-10-01', 1, '10', '10')])).toThrow(
      'Check №1 appears on 2026-09-01 and 2026-10-01',
    );
  });
});
