import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { AskQuestionDto } from './report-questions.dto.js';

const validate = (body: object) => validateSync(plainToInstance(AskQuestionDto, body));
const invalidFields = (body: object) => validate(body).map((error) => error.property);

const turn = (index: number) => ({ question: `Питання ${index}`, answer: `Відповідь ${index}` });

describe('AskQuestionDto', () => {
  it('accepts a question alone', () => {
    expect(invalidFields({ question: 'Що замовити?' })).toEqual([]);
  });

  it('AC-21: accepts a question of exactly 500 characters', () => {
    expect(invalidFields({ question: 'а'.repeat(500) })).toEqual([]);
  });

  it('AC-21: rejects a question of 501 characters with the Ukrainian message', () => {
    const errors = validate({ question: 'а'.repeat(501) });

    expect(errors.map((error) => error.property)).toEqual(['question']);
    expect(Object.values(errors[0].constraints ?? {})).toContain('Питання має містити від 1 до 500 символів');
  });

  it('AC-21: rejects an empty question with the Ukrainian message', () => {
    const errors = validate({ question: '' });

    expect(errors.map((error) => error.property)).toEqual(['question']);
    expect(Object.values(errors[0].constraints ?? {})).toContain('Питання має містити від 1 до 500 символів');
  });

  it('AC-21: rejects a question of only spaces and line breaks', () => {
    const errors = validate({ question: '   \n  ' });

    expect(errors.map((error) => error.property)).toEqual(['question']);
    expect(Object.values(errors[0].constraints ?? {})).toContain('Питання має містити від 1 до 500 символів');
  });

  it('AC-21: rejects a missing question', () => {
    expect(invalidFields({})).toEqual(['question']);
  });

  it('AC-21: trims the question, so 500 characters padded with spaces is accepted', () => {
    const dto: AskQuestionDto = plainToInstance(AskQuestionDto, { question: `  ${'а'.repeat(500)}  ` });

    expect(validateSync(dto)).toEqual([]);
    expect(dto.question).toBe('а'.repeat(500));
  });

  it('accepts up to 6 history pairs and rejects 7', () => {
    expect(invalidFields({ question: 'q', history: [1, 2, 3, 4, 5, 6].map(turn) })).toEqual([]);
    expect(invalidFields({ question: 'q', history: [1, 2, 3, 4, 5, 6, 7].map(turn) })).toEqual(['history']);
  });

  it('limits history question to 500 and answer to 4000 characters', () => {
    expect(
      invalidFields({ question: 'q', history: [{ question: 'а'.repeat(500), answer: 'б'.repeat(4000) }] }),
    ).toEqual([]);
    expect(invalidFields({ question: 'q', history: [{ question: 'а'.repeat(501), answer: 'ok' }] })).toEqual([
      'history',
    ]);
    expect(invalidFields({ question: 'q', history: [{ question: 'ok', answer: 'б'.repeat(4001) }] })).toEqual([
      'history',
    ]);
  });

  it('rejects history items that are not question/answer pairs', () => {
    expect(invalidFields({ question: 'q', history: ['text'] })).toEqual(['history']);
    expect(invalidFields({ question: 'q', history: 'text' })).toEqual(['history']);
  });

  it('accepts explainOrderList as a boolean and rejects other types', () => {
    expect(invalidFields({ question: 'q', explainOrderList: true })).toEqual([]);
    expect(invalidFields({ question: 'q', explainOrderList: 'yes' })).toEqual(['explainOrderList']);
  });
});
