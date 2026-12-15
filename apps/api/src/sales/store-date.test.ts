import { describe, expect, it } from 'vitest';
import { expectCoded } from '../test/expect-coded.js';
import { parseStoreDate } from './store-date.js';

describe('parseStoreDate', () => {
  it('AC-1: returns a valid YYYY-MM-DD date unchanged', () => {
    expect(parseStoreDate('2026-12-01')).toBe('2026-12-01');
  });

  it('AC-1: returns undefined when the date is absent (meaning today)', () => {
    expect(parseStoreDate(undefined)).toBeUndefined();
  });

  it.each(['2026-13-40', '2026-02-30', '01.12.2026', '2026-1-1', 'abc', '', '2026-12-01T10:00:00Z'])(
    'rejects %j with DATE_INVALID',
    async (value) => {
      await expectCoded(() => parseStoreDate(value), 'DATE_INVALID');
    },
  );
});
