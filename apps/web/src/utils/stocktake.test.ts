import { describe, expect, it } from 'vitest';
import { makeProduct, makeStocktakeItem } from '../test/fixtures';
import {
  countProgress,
  filterLines,
  formatDifference,
  lineDifference,
  lineDifferenceCost,
  lineUnitCost,
  removeLine,
  reviewTotals,
  upsertLine,
} from './stocktake';

const missing = makeStocktakeItem({ productId: 1, counted: 7, expected: 10 });
const extra = makeStocktakeItem({
  productId: 2,
  counted: 3,
  expected: 1,
  product: makeProduct({ id: 2, purchasePrice: '10.00' }),
});
const same = makeStocktakeItem({ productId: 3, counted: 4, expected: 4 });
const notCounted = makeStocktakeItem({ productId: 4, counted: null, expected: 6 });
const items = [missing, extra, same, notCounted];

describe('stocktake utils', () => {
  it('countProgress counts the counted lines', () => {
    expect(countProgress(items)).toEqual({ counted: 3, total: 4, percent: 75 });
    expect(countProgress([])).toEqual({ counted: 0, total: 0, percent: 0 });
  });

  it('filterLines', () => {
    expect(filterLines(items, 'counted')).toEqual([missing, extra, same]);
    expect(filterLines(items, 'uncounted')).toEqual([notCounted]);
    expect(filterLines(items, 'all')).toEqual(items);
  });

  it('lineDifference is counted minus expected', () => {
    expect(lineDifference(missing)).toBe(-3);
    expect(lineDifference(extra)).toBe(2);
    expect(lineDifference(notCounted)).toBeNull();
  });

  it('uses the stored unit cost after posting, the product price before', () => {
    expect(lineUnitCost(missing)).toBe(30);
    expect(lineUnitCost({ ...missing, unitCost: '25.00' })).toBe(25);
    expect(lineDifferenceCost(missing)).toBe(-90);
    expect(lineDifferenceCost(notCounted)).toBe(0);
  });

  it('reviewTotals sums shortage and surplus', () => {
    expect(reviewTotals(items)).toEqual({
      shortageUnits: 3,
      surplusUnits: 2,
      shortageCost: 90,
      surplusCost: 20,
      differentLines: 2,
      uncountedLines: 1,
    });
  });

  it('upsertLine replaces or appends, removeLine removes', () => {
    const recounted = { ...missing, counted: 10 };
    expect(upsertLine(items, recounted)[0]).toBe(recounted);
    expect(upsertLine([missing], extra)).toEqual([missing, extra]);
    expect(removeLine(items, 2)).toEqual([missing, same, notCounted]);
  });

  it('formatDifference shows the sign', () => {
    expect(formatDifference(2)).toBe('+2');
    expect(formatDifference(-3)).toBe('−3');
    expect(formatDifference(0)).toBe('0');
  });
});
