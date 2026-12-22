import { describe, expect, it } from 'vitest';
import { formatDateTime, formatDay, kyivDay, todayIso } from './date';

describe('date formatting', () => {
  it('formats a day as dd.mm', () => {
    expect(formatDay('2026-11-03', 'uk')).toBe('03.11');
  });

  it('formats date and time', () => {
    const text = formatDateTime(new Date(2026, 10, 13, 10, 5).toISOString(), 'uk');

    expect(text).toContain('13.11.26');
    expect(text).toContain('10:05');
  });
});

describe('todayIso', () => {
  it('uses local date parts, not UTC', () => {
    expect(todayIso(new Date(2026, 10, 30, 23, 30))).toBe('2026-11-30');
  });

  it('zero-pads month and day', () => {
    expect(todayIso(new Date(2026, 0, 5, 8, 0))).toBe('2026-01-05');
  });

  it('defaults to the current date', () => {
    expect(todayIso()).toBe(todayIso(new Date()));
  });
});

describe('kyivDay', () => {
  it('AC-5: counts the Kyiv day in winter time (UTC+2), not the UTC day', () => {
    expect(kyivDay(new Date('2026-12-15T21:59:00Z'))).toBe('2026-12-15');
    expect(kyivDay(new Date('2026-12-15T22:00:00Z'))).toBe('2026-12-16');
  });

  it('AC-5: counts the Kyiv day in summer time (UTC+3)', () => {
    expect(kyivDay(new Date('2026-07-15T20:59:00Z'))).toBe('2026-07-15');
    expect(kyivDay(new Date('2026-07-15T21:00:00Z'))).toBe('2026-07-16');
  });

  it('zero-pads month and day', () => {
    expect(kyivDay(new Date('2026-01-05T10:00:00Z'))).toBe('2026-01-05');
  });

  it('defaults to the current moment', () => {
    expect(kyivDay()).toBe(kyivDay(new Date()));
  });
});

describe('date formatting by language', () => {
  const iso = new Date(2026, 11, 15, 9, 5).toISOString();

  it('AC-9: English date and time', () => {
    expect(formatDateTime(iso, 'en')).toBe('15/12/2026, 09:05');
  });

  it('AC-9: English day', () => {
    expect(formatDay('2026-12-15', 'en')).toBe('15/12');
  });

  it('AC-9: Ukrainian date and time', () => {
    const text = formatDateTime(iso, 'uk');
    expect(text).toContain('15.12.26');
    expect(text).toContain('09:05');
  });

  it('AC-9: Ukrainian day', () => {
    expect(formatDay('2026-12-15', 'uk')).toBe('15.12');
  });
});
