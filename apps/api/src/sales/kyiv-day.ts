/** Store days (reports, day boundaries) are local Kyiv days, not UTC days. */
export const STORE_TIME_ZONE = 'Europe/Kyiv';
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const kyivParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: STORE_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function kyivWallClockAsUtc(instant: Date): number {
  const parts: Record<string, string> = {};
  for (const part of kyivParts.formatToParts(instant)) {
    parts[part.type] = part.value;
  }
  return Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
}

/** Today's date in Kyiv as YYYY-MM-DD. */
export function kyivToday(now: Date): string {
  return new Date(kyivWallClockAsUtc(now)).toISOString().slice(0, 10);
}

/** UTC instant of Kyiv midnight at the start of the given YYYY-MM-DD day (DST-aware). */
function kyivMidnight(date: string): Date {
  const utcMidnight = Date.parse(`${date}T00:00:00.000Z`);
  // DST switches at 01:00 UTC, so the offset 2 hours before UTC midnight equals the offset at Kyiv midnight.
  const probe = new Date(utcMidnight - 2 * HOUR_MS);
  const offset = kyivWallClockAsUtc(probe) - probe.getTime();
  return new Date(utcMidnight - offset);
}

/** [gte, lt) UTC range covering one Kyiv calendar day. */
export function kyivDayRange(date: string): { gte: Date; lt: Date } {
  const nextDate = new Date(Date.parse(`${date}T00:00:00.000Z`) + DAY_MS).toISOString().slice(0, 10);
  return { gte: kyivMidnight(date), lt: kyivMidnight(nextDate) };
}
