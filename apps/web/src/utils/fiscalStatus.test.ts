import { describe, expect, it } from 'vitest';
import { fiscalStatusLabel } from './fiscalStatus';

describe('fiscalStatusLabel', () => {
  it('has Ukrainian text for every status', () => {
    expect(fiscalStatusLabel('FISCALIZED')).toBe('фіскалізовано');
    expect(fiscalStatusLabel('SKIPPED')).toBe('без фіскалізації');
    expect(fiscalStatusLabel('FAILED')).toBe('помилка фіскалізації');
    expect(fiscalStatusLabel('PENDING')).toBe('очікує фіскалізації');
  });
});
