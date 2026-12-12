import { describe, it, expect } from 'vitest';
import { Prisma } from '../../generated/prisma/client.js';
import { calculateInvoiceCosts } from './invoice-costs.js';
import {
  SAMPLE_COSTS_NO_DELIVERY,
  SAMPLE_COSTS_WITH_DELIVERY,
  SAMPLE_HEADER,
  SAMPLE_LINES,
} from './sample-lines.fixture.js';
import type { ParsedHeader, ParsedLine } from './recognition-response.js';

const D = (value: string) => new Prisma.Decimal(value);
const RATE = D('41.50');

const emptyHeader: ParsedHeader = {
  orderNumber: null,
  brand: null,
  subtotal: null,
  tax: null,
  orderDiscount: null,
};

const mk = (quantity: number | null, sum: string | null, itemNo = 'X'): ParsedLine => ({
  image: 0,
  itemNo,
  scent: 'S',
  type: 'T',
  typeUk: null,
  quantity,
  sum,
});

const calc = (lines: ParsedLine[], delivery: string, header: ParsedHeader = emptyHeader, rate = RATE) =>
  calculateInvoiceCosts({ lines, header, delivery: D(delivery), rate });

const receiptTotal = (lines: ParsedLine[], unitCosts: (string | null)[]) => {
  let total = D('0');
  lines.forEach((l, i) => {
    total = total.plus(D(unitCosts[i] as string).times(l.quantity as number));
  });
  return total.toFixed(2);
};

describe('calculateInvoiceCosts: sample invoice', () => {
  it('AC-14: Leather Stitched 266.86 and Mahogany Teakwood 40.82 with delivery 20.00', () => {
    const { unitCosts } = calc(SAMPLE_LINES, '20.00', SAMPLE_HEADER);
    expect(unitCosts[7]).toBe('266.86');
    expect(unitCosts[6]).toBe('40.82');
  });

  it('AC-14: every sample line cost matches exact Decimal math', () => {
    expect(calc(SAMPLE_LINES, '20.00', SAMPLE_HEADER).unitCosts).toEqual(SAMPLE_COSTS_WITH_DELIVERY);
  });

  it('AC-15: without delivery Leather Stitched is 217.60 and Mahogany Teakwood 33.28', () => {
    const { unitCosts } = calc(SAMPLE_LINES, '0', SAMPLE_HEADER);
    expect(unitCosts[7]).toBe('217.60');
    expect(unitCosts[6]).toBe('33.28');
    expect(unitCosts).toEqual(SAMPLE_COSTS_NO_DELIVERY);
  });

  it('AC-17: receipt total 4496.65 and expectedTotal 4496.53 (4496.525 rounds half up)', () => {
    const result = calc(SAMPLE_LINES, '20.00', SAMPLE_HEADER);
    expect(receiptTotal(SAMPLE_LINES, result.unitCosts)).toBe('4496.65');
    expect(result.expectedTotal).toBe('4496.53');
  });

  it('AC-17: expectedTotal without delivery is S x rate', () => {
    expect(calc(SAMPLE_LINES, '0', SAMPLE_HEADER).expectedTotal).toBe('3666.53');
  });

  it('returns linesSum as a string and no warnings for the sample', () => {
    const result = calc(SAMPLE_LINES, '20.00', SAMPLE_HEADER);
    expect(result.linesSum).toBe('88.35');
    expect(result.warnings).toEqual([]);
  });

  it('returns costs as strings with two decimals', () => {
    for (const cost of calc(SAMPLE_LINES, '20.00').unitCosts) {
      expect(typeof cost).toBe('string');
      expect(cost).toMatch(/^\d+\.\d{2}$/);
    }
  });
});

describe('calculateInvoiceCosts: rounding', () => {
  it('AC-14: rounds only the final unit cost, half up', () => {
    // (1.00 + 0) * 1.005 / 1 = 1.005 -> 1.01 (half up)
    expect(calc([mk(1, '1.00')], '0', emptyHeader, D('1.005')).unitCosts).toEqual(['1.01']);
  });

  it('AC-14: no intermediate rounding of the delivery share', () => {
    // shares 3.333... and 6.666...; (1 + 3.333...) * 3 = 13 and (2 + 6.666...) * 3 = 26 exactly
    const result = calc([mk(1, '1.00'), mk(1, '2.00')], '10', emptyHeader, D('3'));
    expect(result.unitCosts).toEqual(['13.00', '26.00']);
  });
});

describe('calculateInvoiceCosts: edge cases', () => {
  it('AC-16: a $0.00 line gets cost 0.00 and no delivery share', () => {
    const lines = [mk(2, '0.00', 'A'), mk(1, '10.00', 'B')];
    const { unitCosts } = calc(lines, '20', emptyHeader, D('1'));
    expect(unitCosts).toEqual(['0.00', '30.00']);
  });

  it('AC-14: S = 0 with delivery gives costs without delivery and a warning', () => {
    const lines = [mk(2, '0.00', 'A'), mk(1, '0.00', 'B')];
    const result = calc(lines, '20.00');
    expect(result.unitCosts).toEqual(['0.00', '0.00']);
    expect(result.warnings).toEqual(['Доставку $20.00 не розподілено: немає рядків із сумою']);
  });

  it('AC-14: S = 0 with delivery leaves delivery out of expectedTotal', () => {
    const result = calc([mk(1, '0.00')], '20.00');
    expect(result.linesSum).toBe('0.00');
    expect(result.expectedTotal).toBe('0.00');
  });

  it('AC-14: all lines without sum and delivery > 0 also warns', () => {
    const result = calc([mk(1, null)], '20.00');
    expect(result.warnings).toEqual(['Доставку $20.00 не розподілено: немає рядків із сумою']);
  });

  it('AC-14: S = 0 without delivery gives no warning', () => {
    expect(calc([mk(1, '0.00')], '0').warnings).toEqual([]);
  });

  it('AC-13: null quantity gives null cost but the line still takes part in the delivery split', () => {
    const lines = [mk(null, '10.00', 'A'), mk(1, '10.00', 'B')];
    const result = calc(lines, '20', emptyHeader, D('1'));
    expect(result.unitCosts).toEqual([null, '20.00']);
    expect(result.linesSum).toBe('20.00');
    expect(result.expectedTotal).toBe('40.00');
  });

  it('AC-13: null sum gives null cost and the line is excluded from S and the delivery split', () => {
    const lines = [mk(2, null, 'A'), mk(1, '10.00', 'B')];
    const result = calc(lines, '20', emptyHeader, D('1'));
    expect(result.unitCosts).toEqual([null, '30.00']);
    expect(result.linesSum).toBe('10.00');
    expect(result.expectedTotal).toBe('30.00');
  });

  it('returns an empty result for no lines', () => {
    const result = calc([], '0');
    expect(result.unitCosts).toEqual([]);
    expect(result.linesSum).toBe('0.00');
  });
});

describe('calculateInvoiceCosts: warnings', () => {
  it('AC-9: no warning when subtotal equals the sum of lines', () => {
    const result = calc(SAMPLE_LINES, '0', { ...emptyHeader, subtotal: '88.35' });
    expect(result.warnings).toEqual([]);
  });

  it('AC-9: no warning when subtotal is not read', () => {
    expect(calc(SAMPLE_LINES, '0', { ...emptyHeader, subtotal: null }).warnings).toEqual([]);
  });

  it('AC-9: warns when subtotal differs from the sum of lines', () => {
    const lines = [mk(1, '50.00', 'A'), mk(1, '34.17', 'B')];
    const result = calc(lines, '0', { ...emptyHeader, subtotal: '88.35' });
    expect(result.warnings).toEqual([
      'Сума рядків $84.17 не збігається з підсумком накладної $88.35. Можливо, якийсь скріншот пропущено',
    ]);
  });

  it('AC-9: lines still get costs when the subtotal does not match', () => {
    const lines = [mk(1, '50.00', 'A')];
    const result = calc(lines, '0', { ...emptyHeader, subtotal: '88.35' }, D('1'));
    expect(result.unitCosts).toEqual(['50.00']);
  });

  it('AC-11: tax and order discount are both mentioned', () => {
    const result = calc([mk(1, '5.00')], '0', { ...emptyHeader, tax: '3.20', orderDiscount: '10.00' });
    expect(result.warnings).toEqual([
      'У накладній є податок $3.20 і знижка на замовлення $10.00. У ціну закупівлі вони не враховані',
    ]);
  });

  it('AC-11: only tax is mentioned', () => {
    const result = calc([mk(1, '5.00')], '0', { ...emptyHeader, tax: '3.20', orderDiscount: '0.00' });
    expect(result.warnings).toEqual(['У накладній є податок $3.20. У ціну закупівлі вони не враховані']);
  });

  it('AC-11: only order discount is mentioned', () => {
    const result = calc([mk(1, '5.00')], '0', { ...emptyHeader, orderDiscount: '10.00' });
    expect(result.warnings).toEqual([
      'У накладній є знижка на замовлення $10.00. У ціну закупівлі вони не враховані',
    ]);
  });

  it('AC-11: zero tax and zero discount give no warning', () => {
    const result = calc([mk(1, '5.00')], '0', { ...emptyHeader, tax: '0.00', orderDiscount: '0.00' });
    expect(result.warnings).toEqual([]);
  });

  it('AC-9, AC-11, AC-14: warnings come in the order subtotal, tax/discount, delivery', () => {
    const lines = [mk(1, '0.00')];
    const result = calc(lines, '20.00', { ...emptyHeader, subtotal: '88.35', tax: '3.20' });
    expect(result.warnings).toEqual([
      'Сума рядків $0.00 не збігається з підсумком накладної $88.35. Можливо, якийсь скріншот пропущено',
      'У накладній є податок $3.20. У ціну закупівлі вони не враховані',
      'Доставку $20.00 не розподілено: немає рядків із сумою',
    ]);
  });
});
