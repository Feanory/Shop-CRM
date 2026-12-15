import type { OrderList } from '@crm/shared';
import { describe, expect, it } from 'vitest';
import type { ConversationItem } from '../types/questions';
import { buildHistory } from './questionHistory';

const list = (overrides: Partial<OrderList> = {}): OrderList => ({
  days: 14,
  brand: null,
  items: [],
  total: null,
  ...overrides,
});

const item = (overrides: Partial<ConversationItem>): ConversationItem => ({
  question: 'Питання',
  answer: 'Відповідь',
  orderList: null,
  error: null,
  loading: false,
  ...overrides,
});

describe('buildHistory', () => {
  it('returns an empty history for an empty conversation', () => {
    expect(buildHistory([], 'uk')).toEqual([]);
  });

  it('maps answered items to question and answer, oldest first', () => {
    const items = [item({ question: 'Q1', answer: 'A1' }), item({ question: 'Q2', answer: 'A2' })];

    expect(buildHistory(items, 'uk')).toEqual([
      { question: 'Q1', answer: 'A1' },
      { question: 'Q2', answer: 'A2' },
    ]);
  });

  it('keeps only the last 6 items', () => {
    const items = Array.from({ length: 8 }, (_, index) => item({ question: `Q${index + 1}`, answer: `A${index + 1}` }));

    const history = buildHistory(items, 'uk');

    expect(history.map((turn) => turn.question)).toEqual(['Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8']);
  });

  it('skips items without an answer and without a table, then takes the last 6 of the rest', () => {
    const items = [
      item({ question: 'Q1', answer: 'A1' }),
      item({ question: 'Q2', answer: 'A2' }),
      item({ question: 'Q3', answer: 'A3' }),
      item({ question: 'Q4', answer: 'A4' }),
      item({ question: 'Q5', answer: 'A5' }),
      item({ question: 'Q6', answer: 'A6' }),
      item({ question: 'failed', answer: null, error: new Error('AI не налаштований') }),
      item({ question: 'pending', answer: null, loading: true }),
    ];

    const history = buildHistory(items, 'uk');

    expect(history.map((turn) => turn.question)).toEqual(['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6']);
  });

  it('puts the shown-list marker before the answer when the item has a table', () => {
    const items = [item({ question: 'Що замовити?', answer: 'Замовте мус', orderList: list({ brand: 'Kallos' }) })];

    const [turn] = buildHistory(items, 'uk');

    expect(turn.answer.startsWith('[Показано список замовлення: запас на 14 днів, бренд Kallos]')).toBe(true);
    expect(turn.answer.endsWith('Замовте мус')).toBe(true);
  });

  it('leaves the brand out of the marker when the list has no brand', () => {
    const items = [item({ answer: 'Текст', orderList: list({ days: 7 }) })];

    const [turn] = buildHistory(items, 'uk');

    expect(turn.answer.startsWith('[Показано список замовлення: запас на 7 днів]')).toBe(true);
    expect(turn.answer).not.toContain('бренд');
  });

  it('keeps an item with a table and an error, using the marker alone as the answer', () => {
    const items = [
      item({
        question: 'Що замовити?',
        answer: null,
        error: new Error('Вичерпано ліміт'),
        orderList: list({ brand: 'Kallos' }),
      }),
    ];

    expect(buildHistory(items, 'uk')).toEqual([
      { question: 'Що замовити?', answer: '[Показано список замовлення: запас на 14 днів, бренд Kallos]' },
    ]);
  });

  it('cuts a long answer to 4000 characters', () => {
    const [turn] = buildHistory([item({ answer: 'я'.repeat(5000) })], 'uk');

    expect(turn.answer).toHaveLength(4000);
  });

  it('keeps an answer of exactly 4000 characters whole', () => {
    const [turn] = buildHistory([item({ answer: 'я'.repeat(4000) })], 'uk');

    expect(turn.answer).toBe('я'.repeat(4000));
  });

  it('keeps the whole entry, marker included, within 4000 characters', () => {
    const items = [item({ answer: 'я'.repeat(5000), orderList: list({ brand: 'Kallos' }) })];

    const [turn] = buildHistory(items, 'uk');

    expect(turn.answer.length).toBeLessThanOrEqual(4000);
    expect(turn.answer.startsWith('[Показано список замовлення: запас на 14 днів, бренд Kallos]')).toBe(true);
  });

  it('cuts a question longer than 500 characters to 500', () => {
    const [turn] = buildHistory([item({ question: 'п'.repeat(700) })], 'uk');

    expect(turn.question).toHaveLength(500);
  });

  it('never leaves a question or an answer empty', () => {
    const history = buildHistory([item({ answer: 'x' }), item({ answer: null, orderList: list() })], 'uk');

    for (const turn of history) {
      expect(turn.question.length).toBeGreaterThan(0);
      expect(turn.answer.length).toBeGreaterThan(0);
    }
  });

  describe('marker by language (AC-25)', () => {
    it('AC-25: en: marker with the brand', () => {
      const [turn] = buildHistory([item({ answer: 'Order Kallos', orderList: list({ brand: 'Kallos' }) })], 'en');

      expect(turn.answer).toBe('[Shown order list: stock for 14 days, brand Kallos]\nOrder Kallos');
    });

    it('AC-25: en: marker without a brand', () => {
      const [turn] = buildHistory([item({ answer: 'Text', orderList: list({ days: 7 }) })], 'en');

      expect(turn.answer).toBe('[Shown order list: stock for 7 days]\nText');
    });

    it('AC-25: en: one day is singular', () => {
      const [turn] = buildHistory([item({ answer: null, orderList: list({ days: 1 }) })], 'en');

      expect(turn.answer).toBe('[Shown order list: stock for 1 day]');
    });

    it('AC-25: uk: marker with the brand and Ukrainian plurals', () => {
      const turns = [1, 2, 5, 21].map(
        (days) => buildHistory([item({ answer: null, orderList: list({ days, brand: 'Kallos' }) })], 'uk')[0].answer,
      );

      expect(turns).toEqual([
        '[Показано список замовлення: запас на 1 день, бренд Kallos]',
        '[Показано список замовлення: запас на 2 дні, бренд Kallos]',
        '[Показано список замовлення: запас на 5 днів, бренд Kallos]',
        '[Показано список замовлення: запас на 21 день, бренд Kallos]',
      ]);
    });

    it.each([['{{name}} $t(errors.AI_UNAVAILABLE)'], ['{{count}}'], ['A & B <b>']])(
      'AC-25: the brand %j stays literal in both languages',
      (brand) => {
        const items = [item({ answer: null, orderList: list({ brand }) })];

        expect(buildHistory(items, 'en')[0].answer).toBe(`[Shown order list: stock for 14 days, brand ${brand}]`);
        expect(buildHistory(items, 'uk')[0].answer).toBe(
          `[Показано список замовлення: запас на 14 днів, бренд ${brand}]`,
        );
      },
    );
  });
});
