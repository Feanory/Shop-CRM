import { describe, expect, it } from 'vitest';
import { buildSystemInstruction } from './system-instruction.js';

describe('buildSystemInstruction', () => {
  it('AC-34: tells the model it has no profit, markup or cost data and points to the Sales and Stock tabs', () => {
    const text = buildSystemInstruction(new Date('2026-12-03T12:00:00.000Z'));

    expect(text).toMatch(/прибут/i);
    expect(text).toMatch(/націнк/i);
    expect(text).toMatch(/собівартіст/i);
    expect(text).toContain('Продажі');
    expect(text).toContain('Склад');
  });

  it('AC-34: contains the Kyiv date even when it is still yesterday in UTC (00:30 in winter)', () => {
    // 22:30 UTC on 2 Dec is 00:30 on 3 Dec in Kyiv (UTC+2).
    const text = buildSystemInstruction(new Date('2026-12-02T22:30:00.000Z'));

    expect(text).toContain('2026-12-03');
    expect(text).not.toContain('2026-12-02');
  });

  it('AC-34: contains the Kyiv date at 00:30 in summer time (UTC+3)', () => {
    const text = buildSystemInstruction(new Date('2026-07-01T21:30:00.000Z'));

    expect(text).toContain('2026-07-02');
    expect(text).not.toContain('2026-07-01');
  });

  it('asks for a plain Ukrainian answer without Markdown, and is itself plain text', () => {
    const text = buildSystemInstruction(new Date('2026-12-03T12:00:00.000Z'));

    expect(text).toMatch(/українськ/i);
    expect(text).toMatch(/Markdown/i);
    expect(text).not.toContain('**');
    expect(text).not.toContain('```');
    expect(text).not.toMatch(/^#/m);
  });

  it('tells the model to say so when total is larger than the number of rows', () => {
    const text = buildSystemInstruction(new Date('2026-12-03T12:00:00.000Z'));

    expect(text).toContain('total');
  });

  it('says profit data is not available, to be mentioned only when asked', () => {
    const text = buildSystemInstruction(new Date('2026-12-03T10:00:00Z'));

    expect(text).toContain('Прибуток, націнка і собівартість тут недоступні');
    expect(text).toContain('згадуй, лише коли про них питають');
  });
});
