import { describe, expect, it } from 'vitest';
import type { Prisma } from '../generated/prisma/client.js';
import { buildProductFilter, buildProductOrder, normalizeScentNotes } from './product-search.js';

const minStockField = { name: 'minStock' } as unknown as Prisma.FieldRef<'Product', 'Int'>;

const wordCondition = (word: string): Prisma.ProductWhereInput => ({
  OR: [
    { name: { contains: word, mode: 'insensitive' } },
    { brand: { contains: word, mode: 'insensitive' } },
    { sku: { contains: word, mode: 'insensitive' } },
    { barcode: word },
    { scentNotes: { has: word.toLowerCase() } },
  ],
});

const multiWordCondition = (words: string[], wholeQuery: string): Prisma.ProductWhereInput => ({
  OR: [{ AND: words.map(wordCondition) }, { scentNotes: { has: wholeQuery } }],
});

describe('buildProductFilter', () => {
  it('returns only active products when nothing is set', () => {
    expect(buildProductFilter({})).toEqual({ isActive: true });
    expect(buildProductFilter({ q: '   ' })).toEqual({ isActive: true });
  });

  it('shows archived products on request', () => {
    expect(buildProductFilter({ status: 'archived' })).toEqual({ isActive: false });
  });

  it('AC-2: a single word is searched by name, brand, sku, barcode and scent note', () => {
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

  it('AC-2: a barcode with surrounding spaces gives one OR for the trimmed barcode', () => {
    expect(buildProductFilter({ q: ' 4820000000017  ' })).toEqual({
      AND: [{ isActive: true }, wordCondition('4820000000017')],
    });
  });

  it('AC-1: requires every word, each with its own OR, in the order typed', () => {
    expect(buildProductFilter({ q: 'sanitizer a thousand WISHES' })).toEqual({
      AND: [
        { isActive: true },
        multiWordCondition(['sanitizer', 'a', 'thousand', 'WISHES'], 'sanitizer a thousand wishes'),
      ],
    });
  });

  it('AC-1: the same words in another order give the same set of word conditions', () => {
    const forward = buildProductFilter({ q: 'a thousand wishes sanitizer' });
    const shuffled = buildProductFilter({ q: 'sanitizer a thousand wishes' });
    const wordsOf = (where: Prisma.ProductWhereInput) => {
      const text = (where.AND as Prisma.ProductWhereInput[])[1];
      const variants = text.OR as Prisma.ProductWhereInput[];
      return variants[0].AND as Prisma.ProductWhereInput[];
    };
    expect(wordsOf(forward)).toHaveLength(4);
    expect(wordsOf(shuffled)).toHaveLength(4);
    expect(wordsOf(shuffled)).toEqual(expect.arrayContaining(wordsOf(forward)));
  });

  it('AC-1: lower-cases each word for the scent note match only', () => {
    const where = buildProductFilter({ q: 'Vanilla AMBER' });
    expect(where).toEqual({
      AND: [{ isActive: true }, multiWordCondition(['Vanilla', 'AMBER'], 'vanilla amber')],
    });
  });

  it('AC-2: repeated spaces, tabs and edge spaces between words give no empty words', () => {
    expect(buildProductFilter({ q: '  vanilla \t  amber   ' })).toEqual({
      AND: [{ isActive: true }, multiWordCondition(['vanilla', 'amber'], 'vanilla amber')],
    });
  });

  it('AC-4: a multi-word query also matches a whole scent note, trimmed, lower-cased and single-spaced', () => {
    expect(buildProductFilter({ q: '  White  Tea ' })).toEqual({
      AND: [{ isActive: true }, multiWordCondition(['White', 'Tea'], 'white tea')],
    });
  });

  it('AC-4: the whole-query scent note is an alternative to the per-word AND, not an extra requirement', () => {
    const where = buildProductFilter({ q: 'White Tea' });
    const text = (where.AND as Prisma.ProductWhereInput[])[1];
    expect(text.OR).toHaveLength(2);
    expect(text.OR).toContainEqual({ scentNotes: { has: 'white tea' } });
  });

  it('a single word has no whole-query scent alternative', () => {
    const where = buildProductFilter({ q: 'Tea' });
    expect(JSON.stringify(where)).not.toContain('"AND":[{"OR"');
    expect((where.AND as Prisma.ProductWhereInput[])[1]).toEqual(wordCondition('Tea'));
  });

  it('AC-3: a query of only whitespace adds no text condition', () => {
    expect(buildProductFilter({ q: ' \t  ' })).toEqual({ isActive: true });
    expect(buildProductFilter({ q: '   ', brand: 'BBW' })).toEqual({
      AND: [{ isActive: true }, { brand: 'BBW' }],
    });
  });

  it('keeps the other filters next to a multi-word search', () => {
    expect(buildProductFilter({ q: 'red rose', brand: 'BBW' })).toEqual({
      AND: [{ isActive: true }, multiWordCondition(['red', 'rose'], 'red rose'), { brand: 'BBW' }],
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
