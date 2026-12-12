import { describe, expect, it } from 'vitest';
import { classifyFound, normalizeText } from './line-matching.js';

const product = (id: number, name: string) => ({ id, name, sku: `SKU-${id}` });

describe('normalizeText', () => {
  it('trims, collapses whitespace runs and lower-cases', () => {
    expect(normalizeText('  Mahogany   Teakwood \t')).toBe('mahogany teakwood');
  });

  it('lower-cases Cyrillic', () => {
    expect(normalizeText('Антисептик')).toBe('антисептик');
  });
});

describe('classifyFound', () => {
  it('AC-23: no products found -> notFound', () => {
    expect(classifyFound([])).toEqual({ status: 'notFound', product: null, candidates: [] });
  });

  it('AC-21: exactly one product -> check with product and no candidates', () => {
    const one = product(1, 'Антисептик Mahogany Teakwood');
    expect(classifyFound([one])).toEqual({ status: 'check', product: one, candidates: [] });
  });

  it('AC-22: two products -> check, product null, both as candidates', () => {
    const found = [product(1, 'A'), product(2, 'B')];
    expect(classifyFound(found)).toEqual({ status: 'check', product: null, candidates: found });
  });

  it('AC-22: six products (the query LIMIT) -> only the first 5 are candidates', () => {
    const found = [1, 2, 3, 4, 5, 6].map((id) => product(id, `P${id}`));
    const result = classifyFound(found);
    expect(result.status).toBe('check');
    expect(result.product).toBeNull();
    expect(result.candidates).toEqual(found.slice(0, 5));
  });
});
