import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { lineAmount, refundAmount } from './return-amount.js';

const dec = (value: string) => new Prisma.Decimal(value);

describe('lineAmount', () => {
  it('AC-7: price 100 x 1 with discount 10 gives 90.00', () => {
    const result = lineAmount(dec('100.00'), 1, dec('10.00'));

    expect(result.toFixed(2)).toBe('90.00');
  });

  it('AC-7: price 200 x 1 with discount 20 gives 180.00', () => {
    expect(lineAmount(dec('200.00'), 1, dec('20.00')).toFixed(2)).toBe('180.00');
  });

  it('multiplies price by quantity with exact decimal math', () => {
    // floats would give 599.8000000000001
    expect(lineAmount(dec('199.90'), 3, dec('0.00')).toFixed(2)).toBe('599.70');
    expect(lineAmount(dec('0.10'), 3, dec('0.00')).toFixed(2)).toBe('0.30');
  });

  it('edge: a full discount gives 0.00', () => {
    expect(lineAmount(dec('50.00'), 2, dec('100.00')).toFixed(2)).toBe('0.00');
  });
});

describe('refundAmount', () => {
  it('AC-5: 440.00 over 3 units refunds 146.67, 146.66, 146.67 (total 440.00)', () => {
    const S = dec('440.00');
    const steps = [0, 1, 2].map((returnedBefore) =>
      refundAmount({ lineAmount: S, sold: 3, returnedBefore, quantity: 1 }),
    );

    expect(steps.map((s) => s.toFixed(2))).toEqual(['146.67', '146.66', '146.67']);
    const total = steps.reduce((sum, s) => sum.plus(s), dec('0'));
    expect(total.toFixed(2)).toBe('440.00');
  });

  it('AC-6: S = 1.00, n = 150, 150 single returns: each >= 0 and total exactly 1.00', () => {
    const S = dec('1.00');
    let total = dec('0');
    for (let returnedBefore = 0; returnedBefore < 150; returnedBefore++) {
      const step = refundAmount({ lineAmount: S, sold: 150, returnedBefore, quantity: 1 });
      expect(step.isNegative()).toBe(false);
      total = total.plus(step);
    }

    expect(total.toFixed(2)).toBe('1.00');
  });

  it('AC-7: returning item B (90.00, 1 of 1) refunds 90.00', () => {
    const S = lineAmount(dec('100.00'), 1, dec('10.00'));

    const result = refundAmount({ lineAmount: S, sold: 1, returnedBefore: 0, quantity: 1 });

    expect(result.toFixed(2)).toBe('90.00');
  });

  it('AC-8: S = 0.00 refunds 0.00', () => {
    const result = refundAmount({ lineAmount: dec('0.00'), sold: 3, returnedBefore: 0, quantity: 2 });

    expect(result.toFixed(2)).toBe('0.00');
  });

  it('partial return: 2 of 3 at once refunds 293.33', () => {
    const result = refundAmount({ lineAmount: dec('440.00'), sold: 3, returnedBefore: 0, quantity: 2 });

    expect(result.toFixed(2)).toBe('293.33');
  });

  it('partial return after one earlier: 2 more of 3 refunds 293.33 (440 - 146.67)', () => {
    const result = refundAmount({ lineAmount: dec('440.00'), sold: 3, returnedBefore: 1, quantity: 2 });

    expect(result.toFixed(2)).toBe('293.33');
  });

  it('edge: returning everything at once refunds exactly S', () => {
    const result = refundAmount({ lineAmount: dec('440.00'), sold: 3, returnedBefore: 0, quantity: 3 });

    expect(result.toFixed(2)).toBe('440.00');
  });

  it('edge: the remainder after earlier returns equals S minus what was refunded', () => {
    const S = dec('440.00');
    const first = refundAmount({ lineAmount: S, sold: 3, returnedBefore: 0, quantity: 1 });
    const rest = refundAmount({ lineAmount: S, sold: 3, returnedBefore: 1, quantity: 2 });

    expect(first.plus(rest).toFixed(2)).toBe('440.00');
  });

  it('rounds half up to kopecks', () => {
    // 0.05 * 1 / 2 = 0.025 -> 0.03; second step 0.05 - 0.03 = 0.02
    const S = dec('0.05');
    const first = refundAmount({ lineAmount: S, sold: 2, returnedBefore: 0, quantity: 1 });
    const second = refundAmount({ lineAmount: S, sold: 2, returnedBefore: 1, quantity: 1 });

    expect(first.toFixed(2)).toBe('0.03');
    expect(second.toFixed(2)).toBe('0.02');
  });

  it('returns a Prisma.Decimal', () => {
    const result = refundAmount({ lineAmount: dec('10.00'), sold: 1, returnedBefore: 0, quantity: 1 });

    expect(result).toBeInstanceOf(Prisma.Decimal);
  });
});
