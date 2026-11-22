import { describe, expect, it } from 'vitest';
import { formatMarkup, markupPercent } from './markup';

describe('markupPercent', () => {
  it('is the profit share of cost', () => {
    expect(markupPercent('160.00', '100.00')).toBe(60);
    expect(markupPercent(125534, 74531)).toBeCloseTo(68.43, 2);
  });

  it('can be negative when sold below cost', () => {
    expect(markupPercent(80, 100)).toBe(-20);
  });

  it('is null when the cost is unknown', () => {
    expect(markupPercent('100.00', '0')).toBeNull();
    expect(markupPercent(null, null)).toBeNull();
  });
});

describe('formatMarkup', () => {
  it('formats with one decimal', () => {
    expect(formatMarkup(125534, 74531)).toBe('68,4 %');
  });

  it('shows a dash without cost', () => {
    expect(formatMarkup('100.00', 0)).toBe('—');
  });
});
