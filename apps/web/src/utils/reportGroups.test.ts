import { describe, expect, it } from 'vitest';
import { reportGroupOptions } from './reportGroups';

describe('reportGroupOptions', () => {
  it('offers brand and category', () => {
    expect(reportGroupOptions('en').map((option) => option.value)).toEqual(['brand', 'category']);
  });

  it('labels the options in English', () => {
    expect(reportGroupOptions('en')).toEqual([
      { value: 'brand', label: 'By brand' },
      { value: 'category', label: 'By category' },
    ]);
  });

  it('labels the options in Ukrainian', () => {
    expect(reportGroupOptions('uk')).toEqual([
      { value: 'brand', label: 'За брендами' },
      { value: 'category', label: 'За категоріями' },
    ]);
  });
});
