import { CodedException } from '../common/coded-exception.js';

const STORE_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Validates the ?date= query value; undefined means "today". */
export function parseStoreDate(value?: string): string | undefined {
  if (value === undefined) return undefined;

  const match = STORE_DATE_PATTERN.exec(value);
  if (match) {
    const parsed = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    if (parsed.toISOString().slice(0, 10) === value) return value;
  }
  throw new CodedException('DATE_INVALID');
}
