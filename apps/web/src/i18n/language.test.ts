import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LANGUAGES, readStoredLanguage, storeLanguage } from './language';

const throwingStorage = () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked');
  });
};

describe('language storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('lists EN and УКР', () => {
    expect(LANGUAGES).toEqual([
      { value: 'en', label: 'EN' },
      { value: 'uk', label: 'УКР' },
    ]);
  });

  it('reads English when nothing is stored', () => {
    expect(readStoredLanguage()).toBe('en');
  });

  it('stores under the key crm.language and reads it back', () => {
    storeLanguage('uk');
    expect(localStorage.getItem('crm.language')).toBe('uk');
    expect(readStoredLanguage()).toBe('uk');
    storeLanguage('en');
    expect(readStoredLanguage()).toBe('en');
  });

  it('AC-6: unknown stored value "de" gives English', () => {
    localStorage.setItem('crm.language', 'de');
    expect(readStoredLanguage()).toBe('en');
  });

  it('AC-6: empty stored value gives English', () => {
    localStorage.setItem('crm.language', '');
    expect(readStoredLanguage()).toBe('en');
  });

  it('AC-7: reading from blocked storage gives English without throwing', () => {
    throwingStorage();
    expect(() => readStoredLanguage()).not.toThrow();
    expect(readStoredLanguage()).toBe('en');
  });

  it('AC-7: writing to blocked storage does not throw', () => {
    throwingStorage();
    expect(() => storeLanguage('uk')).not.toThrow();
  });
});
