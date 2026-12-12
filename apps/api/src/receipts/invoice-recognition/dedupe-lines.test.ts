import { describe, it, expect } from 'vitest';
import { dedupeLines } from './dedupe-lines.js';
import { SAMPLE_LINES } from './sample-lines.fixture.js';
import type { ParsedLine } from './recognition-response.js';

const line = (image: number, overrides: Partial<ParsedLine> = {}): ParsedLine => ({
  image,
  itemNo: '028004921',
  scent: 'Mahogany Teakwood',
  type: 'PocketBac',
  typeUk: null,
  quantity: 5,
  sum: '4.01',
  ...overrides,
});

describe('dedupeLines', () => {
  it('AC-8: a line seen once on image 1 and once on image 2 stays once', () => {
    expect(dedupeLines([line(1), line(2)])).toHaveLength(1);
  });

  it('AC-8: a line seen twice on image 1 and twice on image 2 stays twice', () => {
    expect(dedupeLines([line(1), line(1), line(2), line(2)])).toHaveLength(2);
  });

  it('AC-8: a line seen twice on image 1 and once on image 2 stays twice', () => {
    expect(dedupeLines([line(1), line(1), line(2)])).toHaveLength(2);
  });

  it('AC-8: same itemNo with another quantity or sum is a different line', () => {
    const lines = [line(1), line(2, { quantity: 6 }), line(2, { sum: '4.02' })];
    expect(dedupeLines(lines)).toHaveLength(3);
  });

  it('AC-8: key with itemNo ignores scent and type', () => {
    const lines = [line(1), line(2, { scent: 'Other', type: 'Other' })];
    expect(dedupeLines(lines)).toHaveLength(1);
  });

  it('AC-8: itemNo is compared ignoring case and extra spaces', () => {
    const lines = [line(1, { itemNo: 'AB 12' }), line(2, { itemNo: '  ab   12 ' })];
    expect(dedupeLines(lines)).toHaveLength(1);
  });

  it('AC-8: without itemNo the key is scent, type, quantity and sum (case and spaces ignored)', () => {
    const a = line(1, { itemNo: null });
    const b = line(2, { itemNo: null, scent: ' mahogany   TEAKWOOD ', type: 'pocketbac ' });
    expect(dedupeLines([a, b])).toHaveLength(1);
    const c = line(2, { itemNo: null, type: 'Other' });
    expect(dedupeLines([a, c])).toHaveLength(2);
  });

  it('AC-8: a line without itemNo does not merge with one that has itemNo', () => {
    expect(dedupeLines([line(1), line(2, { itemNo: null })])).toHaveLength(2);
  });

  it('AC-8: keeps the first lines by order and preserves overall order', () => {
    const first = line(1, { scent: 'first' });
    const other = line(1, { itemNo: 'OTHER', scent: 'other' });
    const second = line(2, { scent: 'second' });
    const result = dedupeLines([first, other, second]);
    expect(result).toEqual([first, other]);
    expect(result[0]).toBe(first);
  });

  it('keeps all 16 sample lines (all distinct)', () => {
    expect(dedupeLines(SAMPLE_LINES)).toEqual(SAMPLE_LINES);
  });

  it('returns an empty list for no lines', () => {
    expect(dedupeLines([])).toEqual([]);
  });
});
