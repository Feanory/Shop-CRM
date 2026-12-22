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
export const formatDateTime = (iso: string, language: Language): string =>
  dateTimeFormats[language].format(new Date(iso));

const twoDigits = (value: number): string => String(value).padStart(2, '0');

/** Today as "YYYY-MM-DD" in the browser's time zone (toISOString would give the UTC day). */
export const todayIso = (now: Date = new Date()): string =>
  `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;

/** "13.11" (uk) or "13/11" (en) for chart axes; takes a "YYYY-MM-DD" day. */
export const formatDay = (day: string, language: Language): string => {
  const [year, month, date] = day.split('-').map(Number);
  return dayFormats[language].format(new Date(year, month - 1, date));
};

const kyivParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Kyiv',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The calendar day in Kyiv as "YYYY-MM-DD", whatever the browser's time zone is. */
export const kyivDay = (now: Date = new Date()): string => {
  const parts = kyivParts.formatToParts(now);
  const pick = (type: string): string => parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
};
