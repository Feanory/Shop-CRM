export interface ReportPeriod {
  start: Date;
  end: Date;
}

/** Report period from optional ISO dates. Defaults: from the start of today until now. */
export function resolveReportPeriod(from?: string, to?: string, now = new Date()): ReportPeriod {
  const start = from ? new Date(from) : startOfDay(now);
  const end = to ? new Date(to) : now;
  return { start, end };
}

export function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}
