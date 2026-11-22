const DAY_PATTERN = /^(\d{2})\.(\d{2})\.(\d{4})$/;

/** Torgsoft writes days as "01.09.2026"; returns "2026-09-01", or null if the text is not such a day. */
export function parseTorgsoftDay(text: string): string | null {
  const match = DAY_PATTERN.exec(text.trim());
  if (!match) {
    return null;
  }
  const [, day, month, year] = match;
  return `${year}-${month}-${day}`;
}
