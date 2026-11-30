import { describe, expect, it } from 'vitest';
import { kyivDayRange, kyivToday } from './kyiv-day.js';

const range = (date: string) => {
  const { gte, lt } = kyivDayRange(date);
  return { gte: gte.toISOString(), lt: lt.toISOString() };
};

describe('kyivDayRange', () => {
  it('AC-1: winter day is UTC+2', () => {
    expect(range('2026-12-01')).toEqual({ gte: '2026-11-30T22:00:00.000Z', lt: '2026-12-01T22:00:00.000Z' });
  });

  it('AC-1: summer day is UTC+3', () => {
    expect(range('2026-07-01')).toEqual({ gte: '2026-06-30T21:00:00.000Z', lt: '2026-07-01T21:00:00.000Z' });
  });

  it('AC-1: spring DST change day is 23 hours long', () => {
    expect(range('2026-03-29')).toEqual({ gte: '2026-03-28T22:00:00.000Z', lt: '2026-03-29T21:00:00.000Z' });
  });

  it('AC-1: autumn DST change day is 25 hours long', () => {
    expect(range('2026-10-25')).toEqual({ gte: '2026-10-24T21:00:00.000Z', lt: '2026-10-25T22:00:00.000Z' });
  });
});

describe('kyivToday', () => {
  it('AC-1: 22:30Z is already the next day in Kyiv (winter)', () => {
    expect(kyivToday(new Date('2026-12-01T22:30:00.000Z'))).toBe('2026-12-02');
  });

  it('AC-1: 21:59Z is still the same day in Kyiv (winter)', () => {
    expect(kyivToday(new Date('2026-12-01T21:59:00.000Z'))).toBe('2026-12-01');
  });

  it('AC-1: uses the summer offset (21:30Z is next day in July)', () => {
    expect(kyivToday(new Date('2026-07-01T21:30:00.000Z'))).toBe('2026-07-02');
  });
});
