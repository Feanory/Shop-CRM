import { describe, expect, it } from 'vitest';
import { periodPresets, resolvePeriod } from './period';

const now = new Date(2026, 10, 13, 15, 30);

describe('resolvePeriod', () => {
  it('today starts at local midnight and ends now', () => {
    expect(resolvePeriod('today', now)).toEqual({
      from: new Date(2026, 10, 13).toISOString(),
      to: now.toISOString(),
    });
  });

  it('7 days includes today', () => {
    expect(resolvePeriod('week', now).from).toBe(new Date(2026, 10, 7).toISOString());
  });

  it('30 and 90 days go back over month borders', () => {
    expect(resolvePeriod('month', now).from).toBe(new Date(2026, 9, 15).toISOString());
    expect(resolvePeriod('quarter', now).from).toBe(new Date(2026, 7, 16).toISOString());
  });

  it('this month starts on the 1st', () => {
    expect(resolvePeriod('thisMonth', now).from).toBe(new Date(2026, 10, 1).toISOString());
  });
});

describe('periodPresets', () => {
  it('keeps the values in the same order for both languages', () => {
    const values = ['today', 'week', 'month', 'thisMonth', 'quarter'];
    expect(periodPresets('en').map((preset) => preset.value)).toEqual(values);
    expect(periodPresets('uk').map((preset) => preset.value)).toEqual(values);
  });

  it('labels the presets in English', () => {
    expect(periodPresets('en').map((preset) => preset.label)).toEqual([
      'Today',
      '7 days',
      '30 days',
      'This month',
      '90 days',
    ]);
  });

  it('labels the presets in Ukrainian', () => {
    expect(periodPresets('uk').map((preset) => preset.label)).toEqual([
      'Сьогодні',
      '7 днів',
      '30 днів',
      'Цей місяць',
      '90 днів',
    ]);
  });
});
