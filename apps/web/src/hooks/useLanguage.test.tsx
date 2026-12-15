import { act, renderHook } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { i18n } from '../i18n';
import { useLanguage } from './useLanguage';

describe('useLanguage', () => {
  it('returns the current language, English by default', () => {
    const { result } = renderHook(() => useLanguage());
    expect(result.current.language).toBe('en');
  });

  it('AC-2: changeLanguage updates the language, storage, html lang and title, and re-renders', async () => {
    const { result } = renderHook(() => useLanguage());
    await act(async () => {
      result.current.changeLanguage('uk');
    });
    expect(result.current.language).toBe('uk');
    expect(i18n.language).toBe('uk');
    expect(localStorage.getItem('crm.language')).toBe('uk');
    expect(document.documentElement.lang).toBe('uk');
    expect(document.title).toBe('Магазин косметики');

    await act(async () => {
      result.current.changeLanguage('en');
    });
    expect(result.current.language).toBe('en');
    expect(localStorage.getItem('crm.language')).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('Cosmetics store');
  });

  it('AC-7: switching works for the page when storage throws', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { result } = renderHook(() => useLanguage());
    await act(async () => {
      result.current.changeLanguage('uk');
    });
    expect(result.current.language).toBe('uk');
    expect(document.documentElement.lang).toBe('uk');
  });
});
