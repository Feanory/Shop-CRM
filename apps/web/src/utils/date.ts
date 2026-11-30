const dateTimeFormat = new Intl.DateTimeFormat('uk-UA', { dateStyle: 'short', timeStyle: 'short' });
const dayFormat = new Intl.DateTimeFormat('uk-UA', { day: '2-digit', month: '2-digit' });

/** "13.11.26, 10:05" in the browser's time zone. */
export const formatDateTime = (iso: string): string => dateTimeFormat.format(new Date(iso));

const twoDigits = (value: number): string => String(value).padStart(2, '0');

/** Today as "YYYY-MM-DD" in the browser's time zone (toISOString would give the UTC day). */
export const todayIso = (now: Date = new Date()): string =>
  `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;

/** "13.11" for chart axes; takes a "YYYY-MM-DD" day. */
export const formatDay = (day: string): string => {
  const [year, month, date] = day.split('-').map(Number);
  return dayFormat.format(new Date(year, month - 1, date));
};
