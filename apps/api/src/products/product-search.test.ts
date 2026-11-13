import { describe, expect, it } from 'vitest';
import type { Prisma } from '../generated/prisma/client.js';
import { buildProductFilter, buildProductOrder, normalizeScentNotes } from './product-search.js';

const minStockField = { name: 'minStock' } as unknown as Prisma.FieldRef<'Product', 'Int'>;

describe('buildProductFilter', () => {
  it('returns only active products when nothing is set', () => {
    expect(buildProductFilter({})).toEqual({ isActive: true });
    expect(buildProductFilter({ q: '   ' })).toEqual({ isActive: true });
  });

  it('shows archived products on request', () => {
    expect(buildProductFilter({ status: 'archived' })).toEqual({ isActive: false });
  });

  it('searches by name, brand, sku, barcode and scent note', () => {
    expect(buildProductFilter({ q: '  Vanilla ' })).toEqual({
      AND: [
        { isActive: true },
        {
          OR: [
            { name: { contains: 'Vanilla', mode: 'insensitive' } },
            { brand: { contains: 'Vanilla', mode: 'insensitive' } },
            { sku: { contains: 'Vanilla', mode: 'insensitive' } },
            { barcode: 'Vanilla' },
            { scentNotes: { has: 'vanilla' } },
          ],
        },
      ],
    });
  });

  it('filters by exact brand and category', () => {
    expect(buildProductFilter({ brand: 'BBW', category: 'gel' })).toEqual({
      AND: [{ isActive: true }, { brand: 'BBW' }, { category: 'gel' }],
    });
  });

  it('filters by stock level', () => {
    expect(buildProductFilter({ stock: 'in' })).toEqual({ AND: [{ isActive: true }, { stock: { gt: 0 } }] });
    expect(buildProductFilter({ stock: 'out' })).toEqual({ AND: [{ isActive: true }, { stock: { lte: 0 } }] });
    expect(buildProductFilter({ stock: 'low' }, minStockField)).toEqual({
      AND: [{ isActive: true }, { stock: { gt: 0, lte: minStockField } }],
    });
  });

  it('"all" adds no stock condition', () => {
    expect(buildProductFilter({ stock: 'all' })).toEqual({ isActive: true });
  });
});

describe('buildProductOrder', () => {
  it('sorts by name by default with an id tie-breaker', () => {
    expect(buildProductOrder()).toEqual([{ name: 'asc' }, { id: 'asc' }]);
  });

  it('sorts by the given field and direction', () => {
    expect(buildProductOrder('stock', 'desc')).toEqual([{ stock: 'desc' }, { id: 'asc' }]);
  });

  it('puts empty brands and categories last', () => {
    expect(buildProductOrder('brand', 'desc')).toEqual([{ brand: { sort: 'desc', nulls: 'last' } }, { id: 'asc' }]);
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
