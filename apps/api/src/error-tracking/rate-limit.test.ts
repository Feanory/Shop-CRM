import { describe, expect, it } from 'vitest';
import { MinuteRateLimiter } from './rate-limit.js';

const minute = (n: number, ms = 0) => Date.UTC(2026, 0, 1, 12, n, 0, ms);

const takeMany = (limiter: MinuteRateLimiter, count: number): boolean[] => {
  const results: boolean[] = [];
  for (let i = 0; i < count; i += 1) {
    results.push(limiter.tryTake());
  }
  return results;
};

describe('MinuteRateLimiter', () => {
  it('AC-14: accepts 59 and 60 requests within one minute', () => {
    const now = minute(0, 100);
    const limiter = new MinuteRateLimiter(60, () => now);

    const results = takeMany(limiter, 60);

    expect(results.every((accepted) => accepted)).toBe(true);
  });

  it('AC-14: rejects the 61st request in the same minute', () => {
    const now = minute(0, 100);
    const limiter = new MinuteRateLimiter(60, () => now);
    takeMany(limiter, 60);

    expect(limiter.tryTake()).toBe(false);
  });

  it('AC-14: a new calendar minute restores intake, even one millisecond after the boundary', () => {
    let now = minute(0) + 59_999;
    const limiter = new MinuteRateLimiter(60, () => now);
    takeMany(limiter, 60);
    expect(limiter.tryTake()).toBe(false);

    now = minute(1);

    expect(limiter.tryTake()).toBe(true);
  });

  it('AC-14: the window is the calendar minute, not 60 seconds since the first request', () => {
    let now = minute(0) + 50_000;
    const limiter = new MinuteRateLimiter(60, () => now);
    takeMany(limiter, 60);

    now = minute(0) + 59_000;
    expect(limiter.tryTake()).toBe(false);
    now = minute(1) + 1;
    expect(takeMany(limiter, 60).every((accepted) => accepted)).toBe(true);
    expect(limiter.tryTake()).toBe(false);
  });

  it('AC-14: rejected requests do not spend the limit of the next minute', () => {
    let now = minute(0);
    const limiter = new MinuteRateLimiter(60, () => now);
    takeMany(limiter, 60);
    takeMany(limiter, 500);

    now = minute(1);

    expect(takeMany(limiter, 60).every((accepted) => accepted)).toBe(true);
    expect(limiter.tryTake()).toBe(false);
  });

  it('uses the injected limit', () => {
    const limiter = new MinuteRateLimiter(2, () => minute(0));

    expect(takeMany(limiter, 3)).toEqual([true, true, false]);
  });
});
