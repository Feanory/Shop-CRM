import { describe, expect, it } from 'vitest';
import { toProductQueryString } from './productQuery';

describe('toProductQueryString', () => {
  it('returns an empty string for an empty query', () => {
    expect(toProductQueryString({})).toBe('');
  });

  it('encodes values and skips empty ones and the "all" stock filter', () => {
    const query = toProductQueryString({
      q: 'rose & oud',
      brand: '',
      stock: 'all',
      page: 2,
      sort: 'stock',
      order: 'desc',
    });

    expect(query).toBe('?q=rose+%26+oud&page=2&sort=stock&order=desc');
  });

  it('keeps other stock filters', () => {
    expect(toProductQueryString({ stock: 'out' })).toBe('?stock=out');
  });
});
