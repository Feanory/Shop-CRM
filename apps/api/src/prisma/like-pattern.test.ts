import { describe, expect, it } from 'vitest';
import { escapeLike } from './like-pattern.js';

describe('escapeLike', () => {
  it('escapes %, _ and backslash so they match literally', () => {
    expect(escapeLike('100% pure')).toBe('100\\% pure');
    expect(escapeLike('a_b')).toBe('a\\_b');
    expect(escapeLike('a\\b')).toBe('a\\\\b');
  });

  it('leaves ordinary text unchanged', () => {
    expect(escapeLike('Kallos Pro')).toBe('Kallos Pro');
  });

  it('returns an empty string for an empty input', () => {
    expect(escapeLike('')).toBe('');
  });
});
