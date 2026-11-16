import { describe, expect, it } from 'vitest';
import { receiptStatusColor, receiptStatusLabel, receiptStatusOptions } from './receiptStatus';

describe('receiptStatus', () => {
  it('has a label and a color for every status', () => {
    expect(receiptStatusLabel('DRAFT')).toBe('чернетка');
    expect(receiptStatusLabel('POSTED')).toBe('проведено');
    expect(receiptStatusColor('DRAFT')).toBe('orange');
    expect(receiptStatusColor('POSTED')).toBe('green');
  });

  it('offers both statuses in the filter', () => {
    expect(receiptStatusOptions.map((option) => option.value)).toEqual(['DRAFT', 'POSTED']);
  });
});
