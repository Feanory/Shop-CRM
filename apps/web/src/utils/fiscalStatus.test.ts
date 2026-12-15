import { describe, expect, it } from 'vitest';
import { fiscalStatusLabel } from './fiscalStatus';

describe('fiscalStatusLabel', () => {
  it('has English text for every status', () => {
    expect(fiscalStatusLabel('PENDING', 'en')).toBe('awaiting fiscalization');
    expect(fiscalStatusLabel('FISCALIZED', 'en')).toBe('fiscalized');
    expect(fiscalStatusLabel('FAILED', 'en')).toBe('fiscalization failed');
    expect(fiscalStatusLabel('SKIPPED', 'en')).toBe('not fiscalized');
  });

  it('has Ukrainian text for every status', () => {
    expect(fiscalStatusLabel('FISCALIZED', 'uk')).toBe('фіскалізовано');
    expect(fiscalStatusLabel('SKIPPED', 'uk')).toBe('без фіскалізації');
    expect(fiscalStatusLabel('FAILED', 'uk')).toBe('помилка фіскалізації');
    expect(fiscalStatusLabel('PENDING', 'uk')).toBe('очікує фіскалізації');
  });
});
