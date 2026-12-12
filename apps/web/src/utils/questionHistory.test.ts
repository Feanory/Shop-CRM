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
    expect(buildHistory([])).toEqual([]);
  });

  it('maps answered items to question and answer, oldest first', () => {
    const items = [item({ question: 'Q1', answer: 'A1' }), item({ question: 'Q2', answer: 'A2' })];

    expect(buildHistory(items)).toEqual([
      { question: 'Q1', answer: 'A1' },
      { question: 'Q2', answer: 'A2' },
    ]);
  });

  it('keeps only the last 6 items', () => {
    const items = Array.from({ length: 8 }, (_, index) => item({ question: `Q${index + 1}`, answer: `A${index + 1}` }));

    const history = buildHistory(items);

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
      item({ question: 'failed', answer: null, error: 'AI не налаштований' }),
      item({ question: 'pending', answer: null, loading: true }),
    ];

    const history = buildHistory(items);

    expect(history.map((turn) => turn.question)).toEqual(['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6']);
  });

  it('puts the shown-list marker before the answer when the item has a table', () => {
    const items = [item({ question: 'Що замовити?', answer: 'Замовте мус', orderList: list({ brand: 'Kallos' }) })];

    const [turn] = buildHistory(items);

    expect(turn.answer.startsWith('[Показано список замовлення: запас на 14 днів, бренд Kallos]')).toBe(true);
    expect(turn.answer.endsWith('Замовте мус')).toBe(true);
  });

  it('leaves the brand out of the marker when the list has no brand', () => {
    const items = [item({ answer: 'Текст', orderList: list({ days: 7 }) })];

    const [turn] = buildHistory(items);

    expect(turn.answer.startsWith('[Показано список замовлення: запас на 7 днів]')).toBe(true);
    expect(turn.answer).not.toContain('бренд');
  });

  it('keeps an item with a table and an error, using the marker alone as the answer', () => {
    const items = [
      item({ question: 'Що замовити?', answer: null, error: 'Вичерпано ліміт', orderList: list({ brand: 'Kallos' }) }),
    ];

    expect(buildHistory(items)).toEqual([
      { question: 'Що замовити?', answer: '[Показано список замовлення: запас на 14 днів, бренд Kallos]' },
    ]);
  });

  it('cuts a long answer to 4000 characters', () => {
    const [turn] = buildHistory([item({ answer: 'я'.repeat(5000) })]);

    expect(turn.answer).toHaveLength(4000);
  });

  it('keeps an answer of exactly 4000 characters whole', () => {
    const [turn] = buildHistory([item({ answer: 'я'.repeat(4000) })]);

    expect(turn.answer).toBe('я'.repeat(4000));
  });

  it('keeps the whole entry, marker included, within 4000 characters', () => {
    const items = [item({ answer: 'я'.repeat(5000), orderList: list({ brand: 'Kallos' }) })];

    const [turn] = buildHistory(items);

    expect(turn.answer.length).toBeLessThanOrEqual(4000);
    expect(turn.answer.startsWith('[Показано список замовлення: запас на 14 днів, бренд Kallos]')).toBe(true);
  });

  it('cuts a question longer than 500 characters to 500', () => {
    const [turn] = buildHistory([item({ question: 'п'.repeat(700) })]);

    expect(turn.question).toHaveLength(500);
  });

  it('never leaves a question or an answer empty', () => {
    const history = buildHistory([item({ answer: 'x' }), item({ answer: null, orderList: list() })]);

    for (const turn of history) {
      expect(turn.question.length).toBeGreaterThan(0);
      expect(turn.answer.length).toBeGreaterThan(0);
    }
  });
});
