import { describe, expect, it } from 'vitest';
import { fiscalStatusLabel } from './fiscalStatus';

describe('fiscalStatusLabel', () => {
  it('has Ukrainian text for every status', () => {
    expect(fiscalStatusLabel('FISCALIZED', 'uk')).toBe('фіскалізовано');
    expect(fiscalStatusLabel('SKIPPED', 'uk')).toBe('без фіскалізації');
    expect(fiscalStatusLabel('FAILED', 'uk')).toBe('помилка фіскалізації');
    expect(fiscalStatusLabel('PENDING', 'uk')).toBe('очікує фіскалізації');
  });
});
