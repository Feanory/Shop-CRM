import { describe, expect, it } from 'vitest';
import { buildSystemInstruction } from './system-instruction.js';

describe('buildSystemInstruction', () => {
  it('AC-34: tells the model it has no profit, markup or cost data and points to the Sales and Stock tabs', () => {
    const text = buildSystemInstruction(new Date('2026-12-03T12:00:00.000Z'), 'uk');

    expect(text).toMatch(/прибут/i);
    expect(text).toMatch(/націнк/i);
    expect(text).toMatch(/собівартіст/i);
    expect(text).toContain('Продажі');
    expect(text).toContain('Склад');
  });

  it('AC-34: contains the Kyiv date even when it is still yesterday in UTC (00:30 in winter)', () => {
    // 22:30 UTC on 2 Dec is 00:30 on 3 Dec in Kyiv (UTC+2).
    const text = buildSystemInstruction(new Date('2026-12-02T22:30:00.000Z'), 'uk');

    expect(text).toContain('2026-12-03');
    expect(text).not.toContain('2026-12-02');
  });

  it('AC-34: contains the Kyiv date at 00:30 in summer time (UTC+3)', () => {
    const text = buildSystemInstruction(new Date('2026-07-01T21:30:00.000Z'), 'uk');

    expect(text).toContain('2026-07-02');
    expect(text).not.toContain('2026-07-01');
  });

  it('asks for a plain Ukrainian answer without Markdown, and is itself plain text', () => {
    const text = buildSystemInstruction(new Date('2026-12-03T12:00:00.000Z'), 'uk');

    expect(text).toMatch(/українськ/i);
    expect(text).toMatch(/Markdown/i);
    expect(text).not.toContain('**');
    expect(text).not.toContain('```');
    expect(text).not.toMatch(/^#/m);
  });

  it('tells the model to say so when total is larger than the number of rows', () => {
    const text = buildSystemInstruction(new Date('2026-12-03T12:00:00.000Z'), 'uk');

    expect(text).toContain('total');
  });

  it('says profit data is not available, to be mentioned only when asked', () => {
    const text = buildSystemInstruction(new Date('2026-12-03T10:00:00Z'), 'uk');

    expect(text).toContain('Прибуток, націнка і собівартість тут недоступні');
    expect(text).toContain('згадуй, лише коли про них питають');
  });
});

const NOW = new Date('2026-12-03T12:00:00.000Z');
const UK_TEXT = [
  'Ти помічник власника невеликого магазину косметики. Відповідай українською мовою.',
  'Відповідай звичайним текстом без Markdown: без зірочок, решіток, таблиць і блоків коду. Коротко, абзацами або рядками.',
  'Сьогодні 2026-12-03 за київським часом. Дати для інструментів передавай у форматі YYYY-MM-DD.',
  "Усі числа бери лише з результатів інструментів. Нічого не вигадуй і не рахуй з пам'яті; якщо даних немає, так і скажи.",
  'Кожен інструмент повертає total і rows. Якщо total більший за кількість отриманих рядків, скажи, що бачиш не все.',
  'Прибуток, націнка і собівартість тут недоступні. Їх можна подивитися у вкладках «Продажі» та «Склад».',
  'Про недоступні дані згадуй, лише коли про них питають.',
];

describe('buildSystemInstruction by language', () => {
  it('AC-25: uk is byte for byte the current text', () => {
    expect(buildSystemInstruction(NOW, 'uk')).toBe(UK_TEXT.join('\n'));
  });

  it('AC-25: en changes only the answer-language sentence and the tab names', () => {
    const english = [...UK_TEXT];
    english[0] =
      'Ти помічник власника невеликого магазину косметики. Відповідай англійською мовою (answer in English).';
    english[5] = 'Прибуток, націнка і собівартість тут недоступні. Їх можна подивитися у вкладках «Sales» та «Stock».';

    expect(buildSystemInstruction(NOW, 'en')).toBe(english.join('\n'));
  });

  it('AC-25: the lines other than the language line and the tab line are equal in both languages', () => {
    const uk = buildSystemInstruction(NOW, 'uk').split('\n');
    const en = buildSystemInstruction(NOW, 'en').split('\n');

    expect(en).toHaveLength(uk.length);
    const different = uk.map((line, index) => (line === en[index] ? -1 : index)).filter((index) => index >= 0);
    expect(different).toEqual([0, 5]);
  });
});
