import { describe, expect, it } from 'vitest';
import { saleSourceLabel } from './saleSource';

describe('saleSource', () => {
  it('has an English label for every source', () => {
    expect(saleSourceLabel('POS', 'en')).toBe('Till');
    expect(saleSourceLabel('IMPORT', 'en')).toBe('Import');
    expect(saleSourceLabel('HOROSHOP', 'en')).toBe('Horoshop');
  });

  it('has a Ukrainian label for every source', () => {
    expect(saleSourceLabel('POS', 'uk')).toBe('Каса');
    expect(saleSourceLabel('IMPORT', 'uk')).toBe('Імпорт');
    expect(saleSourceLabel('HOROSHOP', 'uk')).toBe('Хорошоп');
  });
});
