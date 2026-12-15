import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { createValidationPipe } from '../common/validation-errors.js';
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

  it('AC-21: rejects a question of 501 characters with the coded message', () => {
    const errors = validate({ question: 'а'.repeat(501) });

    expect(errors.map((error) => error.property)).toEqual(['question']);
    expect(Object.values(errors[0].constraints ?? {})).toContain('A question must be 1 to 500 characters');
  });

  it('AC-21: rejects an empty question with the coded message', () => {
    const errors = validate({ question: '' });

    expect(errors.map((error) => error.property)).toEqual(['question']);
    expect(Object.values(errors[0].constraints ?? {})).toContain('A question must be 1 to 500 characters');
  });

  it('AC-21: rejects a question of only spaces and line breaks', () => {
    const errors = validate({ question: '   \n  ' });

    expect(errors.map((error) => error.property)).toEqual(['question']);
    expect(Object.values(errors[0].constraints ?? {})).toContain('A question must be 1 to 500 characters');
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

interface Body {
  code?: string;
  message: string[];
  errors: { code?: string; message: string }[];
}

const pipe = createValidationPipe();

const rejection = async (body: object): Promise<Body | undefined> => {
  try {
    await pipe.transform(body, { type: 'body', metatype: AskQuestionDto });
    return undefined;
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    return (error as BadRequestException).getResponse() as Body;
  }
};

describe('AskQuestionDto through the validation pipe', () => {
  it('AC-25: accepts language "en" and "uk", and a missing language', async () => {
    expect(await rejection({ question: 'q', language: 'en' })).toBeUndefined();
    expect(await rejection({ question: 'q', language: 'uk' })).toBeUndefined();
    expect(await rejection({ question: 'q' })).toBeUndefined();
  });

  it.each([['de'], [''], [5]])('AC-25: rejects language %j with one LANGUAGE_INVALID item', async (language) => {
    const body = await rejection({ question: 'q', language });

    expect(body?.errors).toEqual([{ code: 'LANGUAGE_INVALID', message: 'Language must be "en" or "uk"' }]);
    expect(body?.code).toBe('LANGUAGE_INVALID');
  });

  it.each([[''], ['а'.repeat(501)]])('AC-25: a bad question gives one QUESTION_LENGTH item (%#)', async (question) => {
    const body = await rejection({ question });

    expect(body?.errors).toEqual([{ code: 'QUESTION_LENGTH', message: 'A question must be 1 to 500 characters' }]);
    expect(body?.code).toBe('QUESTION_LENGTH');
  });

  it('AC-25: a bad question and a bad language give two items and no top-level code', async () => {
    const body = await rejection({ question: '', language: 'de' });

    expect(body?.errors.map((item) => item.code).sort()).toEqual(['LANGUAGE_INVALID', 'QUESTION_LENGTH']);
    expect(body?.code).toBeUndefined();
  });
});
