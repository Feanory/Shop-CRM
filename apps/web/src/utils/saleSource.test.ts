import { describe, expect, it } from 'vitest';
import { saleSourceLabel } from './saleSource';

describe('saleSource', () => {
  it('has a Ukrainian label for every source', () => {
    expect(saleSourceLabel('POS', 'uk')).toBe('Каса');
    expect(saleSourceLabel('IMPORT', 'uk')).toBe('Імпорт');
    expect(saleSourceLabel('HOROSHOP', 'uk')).toBe('Хорошоп');
  });
});
