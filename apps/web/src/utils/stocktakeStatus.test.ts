import { describe, expect, it } from 'vitest';
import {
  stocktakeScopeLabel,
  stocktakeScopeOptions,
  stocktakeStatusColor,
  stocktakeStatusLabel,
  stocktakeStatusOptions,
} from './stocktakeStatus';

describe('stocktakeStatus', () => {
  it('has a label and a color for every status', () => {
    expect(stocktakeStatusLabel('IN_PROGRESS')).toBe('триває');
    expect(stocktakeStatusLabel('POSTED')).toBe('проведено');
    expect(stocktakeStatusColor('IN_PROGRESS')).toBe('orange');
    expect(stocktakeStatusColor('POSTED')).toBe('green');
  });

  it('names the scope with its brand or category', () => {
    expect(stocktakeScopeLabel({ scope: 'ALL', scopeValue: null })).toBe('Весь магазин');
    expect(stocktakeScopeLabel({ scope: 'BRAND', scopeValue: 'Lavanda' })).toBe('Бренд: Lavanda');
    expect(stocktakeScopeLabel({ scope: 'CUSTOM', scopeValue: null })).toBe('Довільні товари');
  });

  it('offers every scope and status', () => {
    expect(stocktakeScopeOptions.map((option) => option.value)).toEqual(['ALL', 'BRAND', 'CATEGORY', 'CUSTOM']);
    expect(stocktakeStatusOptions.map((option) => option.value)).toEqual(['IN_PROGRESS', 'POSTED']);
  });
});
