import type { Language } from '@crm/shared';
import { i18n } from '../i18n';

// Every formatter takes `language: Language` as its last parameter.
const locales: Record<Language, string> = { en: 'en-GB', uk: 'uk-UA' };

const amountFormats: Record<Language, Intl.NumberFormat> = {
  en: new Intl.NumberFormat(locales.en, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  uk: new Intl.NumberFormat(locales.uk, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
};

/** Formats a money amount without the currency, e.g. "1,234.50" (en); Ukrainian uses a space and a decimal comma. */
export const formatAmount = (value: string | number, language: Language): string =>
  amountFormats[language].format(Number(value));

/**
 * Formats money for display, e.g. "1,234.50 UAH" (en); Ukrainian uses a decimal comma and the hryvnia label.
 * The currency comes from the dictionary: browsers disagree on the hryvnia label vs "₴" for the built-in UAH format.
 * The API sends money as strings; Number() is fine here because it is only for display.
 */
export const formatMoney = (value: string | number, language: Language): string =>
  `${formatAmount(value, language)} ${i18n.getFixedT(language)('common.currency')}`;
