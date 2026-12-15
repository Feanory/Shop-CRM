import type { Language } from '@crm/shared';

const dateTimeFormats: Record<Language, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-GB', { dateStyle: 'short', timeStyle: 'short' }),
  uk: new Intl.DateTimeFormat('uk-UA', { dateStyle: 'short', timeStyle: 'short' }),
};
const dayFormats: Record<Language, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit' }),
  uk: new Intl.DateTimeFormat('uk-UA', { day: '2-digit', month: '2-digit' }),
};

/** "13.11.26, 10:05" (uk) or "13/11/2026, 10:05" (en) in the browser's time zone. */
export const formatDateTime = (iso: string, language: Language = 'uk'): string =>
  dateTimeFormats[language].format(new Date(iso));

const twoDigits = (value: number): string => String(value).padStart(2, '0');

/** Today as "YYYY-MM-DD" in the browser's time zone (toISOString would give the UTC day). */
export const todayIso = (now: Date = new Date()): string =>
  `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;

/** "13.11" (uk) or "13/11" (en) for chart axes; takes a "YYYY-MM-DD" day. */
export const formatDay = (day: string, language: Language = 'uk'): string => {
  const [year, month, date] = day.split('-').map(Number);
  return dayFormats[language].format(new Date(year, month - 1, date));
};
