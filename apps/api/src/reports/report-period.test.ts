import { describe, expect, it } from 'vitest';
import { resolveReportPeriod, startOfDay } from './report-period.js';

describe('resolveReportPeriod', () => {
  const now = new Date(2026, 10, 12, 15, 30);

  it('defaults to today: from midnight until now', () => {
    const period = resolveReportPeriod(undefined, undefined, now);

    expect(period.start).toEqual(new Date(2026, 10, 12, 0, 0));
    expect(period.end).toEqual(now);
  });

  it('uses the given dates', () => {
    const period = resolveReportPeriod('2026-11-01T00:00:00Z', '2026-11-30T00:00:00Z', now);

    expect(period.start.toISOString()).toBe('2026-11-01T00:00:00.000Z');
    expect(period.end.toISOString()).toBe('2026-11-30T00:00:00.000Z');
  });
});

describe('startOfDay', () => {
  it('does not change the original date', () => {
    const date = new Date(2026, 10, 12, 15, 30);

    startOfDay(date);

    expect(date.getHours()).toBe(15);
  });
});
