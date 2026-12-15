import { describe, expect, it, expectTypeOf } from 'vitest';
import { formatMarkup, formatPercent, markupPercent } from './markup';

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
    expect(formatMarkup(125534, 74531, 'uk')).toBe('68,4 %');
  });

  it('shows a dash without cost', () => {
    expect(formatMarkup('100.00', 0, 'uk')).toBe('—');
  });
});

describe('formatMarkup by language', () => {
  it('AC-10: English uses a dot and no space before the percent sign', () => {
    expect(formatMarkup(160, 100, 'en')).toBe('60.0%');
  });

  it('AC-10: Ukrainian uses a comma and a space', () => {
    expect(formatMarkup(160, 100, 'uk')).toBe('60,0 %');
  });

  it('AC-10: a dash without cost in both languages', () => {
    expect(formatMarkup(100, 0, 'en')).toBe('—');
    expect(formatMarkup(100, 0, 'uk')).toBe('—');
  });
});

describe('language', () => {
  it('is a required argument', () => {
    expectTypeOf<Parameters<typeof formatPercent>['length']>().toEqualTypeOf<2>();
    expectTypeOf<Parameters<typeof formatMarkup>['length']>().toEqualTypeOf<3>();
  });
});
