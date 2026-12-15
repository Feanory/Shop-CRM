import { describe, it, expect } from 'vitest';
import { en } from './en';
import { uk } from './uk';

const flatten = (value: unknown, prefix = ''): Record<string, unknown> => {
  const result: Record<string, unknown> = {};
  if (typeof value === 'object' && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      const path = prefix === '' ? key : `${prefix}.${key}`;
      if (typeof child === 'object' && child !== null) {
        Object.assign(result, flatten(child, path));
      } else {
        result[path] = child;
      }
    }
  }
  return result;
};

describe('dictionaries', () => {
  const flatEn = flatten(en);
  const flatUk = flatten(uk);

  it('AC-26: en and uk have the same flattened keys', () => {
    expect(Object.keys(flatUk).sort()).toEqual(Object.keys(flatEn).sort());
  });

  it('AC-26: every value in en is a non-empty string', () => {
    expect(Object.keys(flatEn).length).toBeGreaterThan(0);
    for (const [key, value] of Object.entries(flatEn)) {
      expect(typeof value, key).toBe('string');
      expect((value as string).trim(), key).not.toBe('');
    }
  });

  it('AC-26: every value in uk is a non-empty string', () => {
    for (const [key, value] of Object.entries(flatUk)) {
      expect(typeof value, key).toBe('string');
      expect((value as string).trim(), key).not.toBe('');
    }
  });
});
