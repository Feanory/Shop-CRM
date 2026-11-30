import { describe, expect, it } from 'vitest';
import { saleSourceLabel } from './saleSource';

describe('saleSource', () => {
  it('has a Ukrainian label for every source', () => {
    expect(saleSourceLabel('POS')).toBe('Каса');
    expect(saleSourceLabel('IMPORT')).toBe('Імпорт');
    expect(saleSourceLabel('HOROSHOP')).toBe('Хорошоп');
  });
});
