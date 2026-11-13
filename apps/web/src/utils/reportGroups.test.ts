import { describe, expect, it } from 'vitest';
import { reportGroupOptions } from './reportGroups';

describe('reportGroupOptions', () => {
  it('offers brand and category', () => {
    expect(reportGroupOptions.map((option) => option.value)).toEqual(['brand', 'category']);
  });
});
