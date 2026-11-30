import { describe, expect, it } from 'vitest';
import { parseStoreDate } from './store-date.js';

describe('parseStoreDate', () => {
  it('AC-1: returns a valid YYYY-MM-DD date unchanged', () => {
    expect(parseStoreDate('2026-12-01')).toBe('2026-12-01');
  });

  it('AC-1: returns undefined when the date is absent (meaning today)', () => {
    expect(parseStoreDate(undefined)).toBeUndefined();
  });

  it.each(['2026-13-40', '2026-02-30', '01.12.2026', '2026-1-1', 'abc', '', '2026-12-01T10:00:00Z'])(
    'rejects %j with a Ukrainian message',
    (value) => {
      expect(() => parseStoreDate(value)).toThrow('Дата має бути у форматі РРРР-ММ-ДД');
    },
  );
});
