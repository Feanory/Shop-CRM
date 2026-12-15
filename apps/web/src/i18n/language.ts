import type { Language } from '@crm/shared';

export const LANGUAGE_STORAGE_KEY = 'crm.language';

export const LANGUAGES: { value: Language; label: string }[] = [
  { value: 'en', label: 'EN' },
  { value: 'uk', label: 'УКР' },
];

export const readStoredLanguage = (): Language => {
  try {
    if (localStorage.getItem(LANGUAGE_STORAGE_KEY) === 'uk') {
      return 'uk';
    }
    return 'en';
  } catch {
    return 'en';
  }
};

export const storeLanguage = (language: Language): void => {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Storage may be blocked; the language still changes for this page.
  }
};
