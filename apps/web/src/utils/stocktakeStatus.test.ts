import { describe, expect, it } from 'vitest';
import {
  stocktakeScopeLabel,
  stocktakeStatusColor,
  stocktakeStatusLabel,
  stocktakeStatusOptions,
} from './stocktakeStatus';

describe('stocktakeStatus', () => {
  it('labels every status in English', () => {
    expect(stocktakeStatusLabel('IN_PROGRESS', 'en')).toBe('in progress');
    expect(stocktakeStatusLabel('POSTED', 'en')).toBe('posted');
  });

  it('labels every status in Ukrainian', () => {
    expect(stocktakeStatusLabel('IN_PROGRESS', 'uk')).toBe('триває');
    expect(stocktakeStatusLabel('POSTED', 'uk')).toBe('проведено');
  });

  it('keeps the colors', () => {
    expect(stocktakeStatusColor('IN_PROGRESS')).toBe('orange');
    expect(stocktakeStatusColor('POSTED')).toBe('green');
  });

  it('names the scope with its brand or category in English', () => {
    expect(stocktakeScopeLabel({ scope: 'ALL', scopeValue: null }, 'en')).toBe('Whole store');
    expect(stocktakeScopeLabel({ scope: 'BRAND', scopeValue: 'Lavanda' }, 'en')).toBe('Brand: Lavanda');
    expect(stocktakeScopeLabel({ scope: 'CATEGORY', scopeValue: 'Мило' }, 'en')).toBe('Category: Мило');
    expect(stocktakeScopeLabel({ scope: 'CUSTOM', scopeValue: null }, 'en')).toBe('Chosen products');
  });

  it('names the scope with its brand or category in Ukrainian', () => {
    expect(stocktakeScopeLabel({ scope: 'ALL', scopeValue: null }, 'uk')).toBe('Весь магазин');
    expect(stocktakeScopeLabel({ scope: 'BRAND', scopeValue: 'Lavanda' }, 'uk')).toBe('Бренд: Lavanda');
    expect(stocktakeScopeLabel({ scope: 'CATEGORY', scopeValue: 'Мило' }, 'uk')).toBe('Категорія: Мило');
    expect(stocktakeScopeLabel({ scope: 'CUSTOM', scopeValue: null }, 'uk')).toBe('Довільні товари');
  });

  it('keeps a scope value literal, even when it looks like a placeholder', () => {
    const scope = { scope: 'BRAND' as const, scopeValue: '{{count}} $t(common.save) & <b>' };

    expect(stocktakeScopeLabel(scope, 'en')).toBe('Brand: {{count}} $t(common.save) & <b>');
    expect(stocktakeScopeLabel(scope, 'uk')).toBe('Бренд: {{count}} $t(common.save) & <b>');
  });

  it('offers both statuses in the filter, labelled per language', () => {
    expect(stocktakeStatusOptions('en')).toEqual([
      { value: 'IN_PROGRESS', label: 'In progress' },
      { value: 'POSTED', label: 'Posted' },
    ]);
    expect(stocktakeStatusOptions('uk')).toEqual([
      { value: 'IN_PROGRESS', label: 'Тривають' },
      { value: 'POSTED', label: 'Проведені' },
    ]);
  });
});
