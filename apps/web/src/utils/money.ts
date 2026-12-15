import type { Language } from '@crm/shared';

// Every formatter takes `language: Language = 'uk'` as its last parameter. The default is temporary (T-24 removes it).
const locales: Record<Language, string> = { en: 'en-GB', uk: 'uk-UA' };
const currencies: Record<Language, string> = { en: 'UAH', uk: 'грн' };

const amountFormats: Record<Language, Intl.NumberFormat> = {
  en: new Intl.NumberFormat(locales.en, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  uk: new Intl.NumberFormat(locales.uk, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
};

/** Formats a money amount without the currency, e.g. "1 234,50" (uk) or "1,234.50" (en). */
export const formatAmount = (value: string | number, language: Language = 'uk'): string =>
  amountFormats[language].format(Number(value));

/**
 * Formats money for display, e.g. "1 234,50 грн" or "1,234.50 UAH".
 * The currency is added by hand: browsers disagree on "грн" vs "₴" for the built-in UAH format.
 * The API sends money as strings; Number() is fine here because it is only for display.
 */
export const formatMoney = (value: string | number, language: Language = 'uk'): string =>
  `${formatAmount(value, language)} ${currencies[language]}`;
