import { describe, expect, it } from 'vitest';
import { parseTorgsoftDay } from './torgsoft-day.js';

describe('parseTorgsoftDay', () => {
  it('turns dd.mm.yyyy into an ISO day', () => {
    expect(parseTorgsoftDay(' 01.09.2026 ')).toBe('2026-09-01');
  });

  it('returns null for anything else', () => {
    expect(parseTorgsoftDay('Дата')).toBeNull();
    expect(parseTorgsoftDay('1.9.2026')).toBeNull();
    expect(parseTorgsoftDay('')).toBeNull();
  });
});
