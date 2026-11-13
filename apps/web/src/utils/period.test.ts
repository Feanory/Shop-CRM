import { describe, expect, it } from 'vitest';
import { resolvePeriod } from './period';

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
