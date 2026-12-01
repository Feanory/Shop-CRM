import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { COST_KEYS, redactCost } from './cost-redaction.js';

// Contract: redactCost returns a NEW value and never mutates its input (responses may be shared/cached objects).
describe('COST_KEYS', () => {
  it('ADR 0003 §4: lists exactly the cost-bearing keys', () => {
    expect([...COST_KEYS].sort()).toEqual(
      ['cost', 'costValue', 'profit', 'purchasePrice', 'shortageCost', 'surplusCost', 'unitCost'].sort(),
    );
  });
});

describe('redactCost', () => {
  it('removes every cost key from a flat object, keys are deleted not nulled', () => {
    const input = {
      id: 1,
      name: 'Soap',
      purchasePrice: '30.00',
      unitCost: '1',
      cost: '2',
      profit: '3',
      costValue: '4',
      shortageCost: '5',
      surplusCost: '6',
    };
    const result = redactCost(input) as Record<string, unknown>;
    expect(result).toEqual({ id: 1, name: 'Soap' });
    for (const key of COST_KEYS) {
      expect(Object.prototype.hasOwnProperty.call(result, key)).toBe(false);
    }
  });

  it('removes cost keys in nested objects and arrays at any depth', () => {
    const input = {
      items: [
        { id: 1, unitCost: '5', product: { sku: 'A', purchasePrice: '3', tags: [{ cost: 1, label: 'x' }] } },
        { id: 2, profit: '9' },
      ],
      totals: { revenue: '10', profit: '4', deep: { deeper: [[{ shortageCost: '1', ok: true }]] } },
    };
    expect(redactCost(input)).toEqual({
      items: [{ id: 1, product: { sku: 'A', tags: [{ label: 'x' }] } }, { id: 2 }],
      totals: { revenue: '10', deep: { deeper: [[{ ok: true }]] } },
    });
  });

  it('handles a top-level array', () => {
    expect(redactCost([{ a: 1, purchasePrice: '1' }, { b: 2 }])).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it('leaves Prisma Decimal values intact (same instance, still a Decimal)', () => {
    const price = new Prisma.Decimal('12.50');
    const result = redactCost({ price, purchasePrice: new Prisma.Decimal('3') }) as { price: Prisma.Decimal };
    expect(result.price).toBe(price);
    expect(result.price).toBeInstanceOf(Prisma.Decimal);
    expect(result.price.toFixed(2)).toBe('12.50');
    expect('purchasePrice' in result).toBe(false);
  });

  it('leaves Date values intact', () => {
    const createdAt = new Date('2026-01-02T03:04:05Z');
    const result = redactCost({ createdAt, cost: 1 }) as { createdAt: Date };
    expect(result.createdAt).toBe(createdAt);
    expect(result.createdAt).toBeInstanceOf(Date);
  });

  it('returns primitives and null/undefined unchanged', () => {
    expect(redactCost(5)).toBe(5);
    expect(redactCost('purchasePrice')).toBe('purchasePrice');
    expect(redactCost(null)).toBeNull();
    expect(redactCost(undefined)).toBeUndefined();
    expect(redactCost(true)).toBe(true);
  });

  it('keeps null and falsy values of non-cost keys', () => {
    expect(redactCost({ a: null, b: 0, c: '', d: false })).toEqual({ a: null, b: 0, c: '', d: false });
  });

  it('does not mutate the input', () => {
    const input = { purchasePrice: '1', nested: { unitCost: '2', list: [{ profit: '3', keep: 1 }] } };
    const snapshot = structuredClone(input);
    const result = redactCost(input);
    expect(input).toEqual(snapshot);
    expect(result).not.toBe(input);
  });

  it('does not walk into non-plain objects such as class instances', () => {
    class Box {
      cost = '1';
    }
    const box = new Box();
    const result = redactCost({ box }) as { box: Box };
    expect(result.box).toBe(box);
    expect(result.box.cost).toBe('1');
  });
});
