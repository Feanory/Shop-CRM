import { describe, it, expect } from 'vitest';
import { en } from './en';
import { uk } from './uk';

const flatten = (value: unknown, prefix = ''): Record<string, unknown> => {
  const result: Record<string, unknown> = {};
  if (typeof value === 'object' && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      const path = prefix === '' ? key : `${prefix}.${key}`;
      if (typeof child === 'object' && child !== null) {
        Object.assign(result, flatten(child, path));
      } else {
        result[path] = child;
      }
    }
  }
  return result;
};

describe('dictionaries', () => {
  const flatEn = flatten(en);
  const flatUk = flatten(uk);

  it('AC-26: every value in en is a non-empty string', () => {
    expect(Object.keys(flatEn).length).toBeGreaterThan(0);
    for (const [key, value] of Object.entries(flatEn)) {
      expect(typeof value, key).toBe('string');
      expect((value as string).trim(), key).not.toBe('');
    }
  });

  it('AC-26: every value in uk is a non-empty string', () => {
    for (const [key, value] of Object.entries(flatUk)) {
      expect(typeof value, key).toBe('string');
      expect((value as string).trim(), key).not.toBe('');
    }
  });

  describe('plural keys', () => {
    const pluralSuffix = /_(zero|one|two|few|many|other)$/;
    const baseOf = (key: string) => key.replace(pluralSuffix, '');

    // base key -> sorted plural forms present
    const pluralForms = (flat: Record<string, unknown>) => {
      const forms: Record<string, string[]> = {};
      for (const key of Object.keys(flat)) {
        const match = pluralSuffix.exec(key);
        if (match) {
          const base = baseOf(key);
          forms[base] = [...(forms[base] ?? []), match[1]].sort();
        }
      }
      return forms;
    };

    const needed = (lang: string) => [...new Intl.PluralRules(lang).resolvedOptions().pluralCategories].sort();

    it('AC-26: en and uk have the same keys after collapsing plural suffixes', () => {
      const bases = (flat: Record<string, unknown>) => [...new Set(Object.keys(flat).map(baseOf))].sort();
      expect(bases(flatUk)).toEqual(bases(flatEn));
    });

    it('AC-11: the dictionaries have plural keys at all', () => {
      expect(Object.keys(pluralForms(flatEn)).length).toBeGreaterThan(0);
      expect(Object.keys(pluralForms(flatUk)).length).toBeGreaterThan(0);
    });

    it('AC-11: every plural base in en has exactly the forms English needs (_one, _other)', () => {
      for (const [base, forms] of Object.entries(pluralForms(flatEn))) {
        expect(forms, base).toEqual(needed('en'));
      }
    });

    it('AC-11: every plural base in uk has exactly the forms Ukrainian needs (_one, _few, _many, _other)', () => {
      expect(needed('uk')).toEqual(['few', 'many', 'one', 'other']);
      for (const [base, forms] of Object.entries(pluralForms(flatUk))) {
        expect(forms, base).toEqual(needed('uk'));
      }
    });
  });
});
