import { describe, expect, it } from 'vitest';
import { buildProductSearch, normalizeScentNotes } from './product-search.js';

describe('buildProductSearch', () => {
  it('returns only active products when there is no query', () => {
    expect(buildProductSearch()).toEqual({ isActive: true });
    expect(buildProductSearch('   ')).toEqual({ isActive: true });
  });

  it('searches by name, brand, sku, barcode and scent note', () => {
    const where = buildProductSearch('  Vanilla ');

    expect(where).toEqual({
      isActive: true,
      OR: [
        { name: { contains: 'Vanilla', mode: 'insensitive' } },
        { brand: { contains: 'Vanilla', mode: 'insensitive' } },
        { sku: { contains: 'Vanilla', mode: 'insensitive' } },
        { barcode: 'Vanilla' },
        { scentNotes: { has: 'vanilla' } },
      ],
    });
  });
});

describe('normalizeScentNotes', () => {
  it('trims, lower-cases and drops empty notes', () => {
    expect(normalizeScentNotes([' Ваніль ', 'AMBER', ' '])).toEqual(['ваніль', 'amber']);
  });

  it('returns an empty list when nothing is given', () => {
    expect(normalizeScentNotes()).toEqual([]);
  });
});
