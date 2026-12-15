import type { Language } from '@crm/shared';

const percentFormats: Record<Language, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  uk: new Intl.NumberFormat('uk-UA', { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
};

/** One decimal and the percent sign: "60,0 %" (uk, with a space) or "60.0%" (en). */
export const formatPercent = (percent: number, language: Language = 'uk'): string => {
  if (language === 'en') {
    return `${percentFormats.en.format(percent)}%`;
  }
  return `${percentFormats.uk.format(percent)} %`;
};

type Amount = string | number | null | undefined;

/**
 * Markup over cost in percent: (price - cost) / cost * 100, e.g. bought for 100, sold for 160 -> 60.
 * Null when the cost is unknown (zero). Display only: money strings go through Number().
 */
export const markupPercent = (price: Amount, cost: Amount): number | null => {
  const costValue = Number(cost ?? 0);
  if (costValue <= 0) {
    return null;
  }
  return ((Number(price ?? 0) - costValue) / costValue) * 100;
};

/** "60,0 %", or "—" when the cost is unknown. */
export const formatMarkup = (price: Amount, cost: Amount, language: Language = 'uk'): string => {
  const percent = markupPercent(price, cost);
  if (percent === null) {
    return '—';
  }
  return formatPercent(percent, language);
};
