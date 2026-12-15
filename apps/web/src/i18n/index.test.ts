import { describe, it, expect, vi, beforeEach } from 'vitest';
import { en } from './en';

const loadI18n = async () => {
  vi.resetModules();
  const module = await import('./index');
  return module.i18n;
};

const firstEnglishEntry = () => {
  const walk = (value: object, prefix: string): [string, string] | undefined => {
    for (const [key, child] of Object.entries(value)) {
      const path = prefix === '' ? key : `${prefix}.${key}`;
      if (typeof child === 'string') return [path, child];
      if (typeof child === 'object' && child !== null) {
        const found = walk(child, path);
        if (found) return found;
      }
    }
    return undefined;
  };
  return walk(en, '')!;
};

describe('i18n instance', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = '';
    document.title = '';
  });

  it('AC-1: starts in English with html lang and title when nothing is stored', async () => {
    const i18n = await loadI18n();
    expect(i18n.language).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('Cosmetics store');
  });

  it('AC-2: starts in Ukrainian when uk is stored, with html lang and title', async () => {
    localStorage.setItem('crm.language', 'uk');
    const i18n = await loadI18n();
    expect(i18n.language).toBe('uk');
    expect(document.documentElement.lang).toBe('uk');
    expect(document.title).toBe('Магазин косметики');
  });

  it('AC-2: changing the language updates html lang and title both ways', async () => {
    const i18n = await loadI18n();
    await i18n.changeLanguage('uk');
    expect(document.documentElement.lang).toBe('uk');
    expect(document.title).toBe('Магазин косметики');
    await i18n.changeLanguage('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('Cosmetics store');
  });

  it('AC-6: unknown stored language opens in English', async () => {
    localStorage.setItem('crm.language', 'de');
    const i18n = await loadI18n();
    expect(i18n.language).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('Cosmetics store');
  });

  it('AC-7: blocked storage opens in English', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const i18n = await loadI18n();
    expect(i18n.language).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('falls back to the English text for an unsupported language', async () => {
    const i18n = await loadI18n();
    const [key, english] = firstEnglishEntry();
    await i18n.changeLanguage('de');
    const translate = i18n.t as unknown as (key: string) => string;
    expect(translate(key)).toBe(english);
  });
});
