import { describe, expect, it } from 'vitest';
import { receiptStatusColor, receiptStatusLabel, receiptStatusOptions } from './receiptStatus';

describe('receiptStatus', () => {
  it('labels every status in English', () => {
    expect(receiptStatusLabel('DRAFT', 'en')).toBe('draft');
    expect(receiptStatusLabel('POSTED', 'en')).toBe('posted');
  });

  it('labels every status in Ukrainian', () => {
    expect(receiptStatusLabel('DRAFT', 'uk')).toBe('чернетка');
    expect(receiptStatusLabel('POSTED', 'uk')).toBe('проведено');
  });

  it('keeps the colors', () => {
    expect(receiptStatusColor('DRAFT')).toBe('orange');
    expect(receiptStatusColor('POSTED')).toBe('green');
  });

  it('offers both statuses in the filter, labelled per language', () => {
    expect(receiptStatusOptions('en')).toEqual([
      { value: 'DRAFT', label: 'Drafts' },
      { value: 'POSTED', label: 'Posted' },
    ]);
    expect(receiptStatusOptions('uk')).toEqual([
      { value: 'DRAFT', label: 'Чернетки' },
      { value: 'POSTED', label: 'Проведені' },
    ]);
  });
});
