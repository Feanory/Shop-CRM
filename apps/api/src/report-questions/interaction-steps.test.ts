import { describe, expect, it } from 'vitest';
import { answerText, historyInput, textStep, toFunctionResult } from './interaction-steps.js';

describe('textStep', () => {
  it('builds a step of the given type with one text part', () => {
    expect(textStep('user_input', 'Привіт')).toEqual({
      type: 'user_input',
      content: [{ type: 'text', text: 'Привіт' }],
    });
  });
});

describe('historyInput', () => {
  it('is empty without history', () => {
    expect(historyInput({ question: 'q' })).toEqual([]);
    expect(historyInput({ question: 'q', history: [] })).toEqual([]);
  });

  it('turns two turns into user_input / model_output steps in order', () => {
    const input = historyInput({
      question: 'q',
      history: [
        { question: 'Q1', answer: 'A1' },
        { question: 'Q2', answer: 'A2' },
      ],
    });

    expect(input).toEqual([
      textStep('user_input', 'Q1'),
      textStep('model_output', 'A1'),
      textStep('user_input', 'Q2'),
      textStep('model_output', 'A2'),
    ]);
  });
});

describe('answerText', () => {
  it('joins the text of several model_output steps and trims the result', () => {
    const steps = [textStep('model_output', '  Перша'), { type: 'thought' }, textStep('model_output', 'Друга  ')];

    const result = answerText(steps);

    expect(result).toContain('Перша');
    expect(result).toContain('Друга');
    expect(result.indexOf('Перша')).toBeLessThan(result.indexOf('Друга'));
    expect(result).toBe(result.trim());
  });

  it('ignores non-text parts and non-model_output steps', () => {
    const steps = [
      {
        type: 'model_output',
        content: [
          { type: 'image', data: 'x' },
          { type: 'text', text: 'Текст' },
        ],
      },
      textStep('user_input', 'не це'),
    ];

    expect(answerText(steps)).toBe('Текст');
  });

  it('skips steps without content', () => {
    expect(answerText([{ type: 'model_output' }, { type: 'model_output', content: 'str' }])).toBe('');
  });

  it('gives an empty string for spaces only or no steps', () => {
    expect(answerText([textStep('model_output', '  \n ')])).toBe('');
    expect(answerText([])).toBe('');
  });
});

describe('toFunctionResult', () => {
  const call = { type: 'function_call', id: 'c1', name: 'products', arguments: {} };

  it('serialises the result of a successful tool without is_error', () => {
    const step = toFunctionResult(call, { ok: true, result: { total: 1, rows: [{ name: 'Мус' }] } });

    expect(step).toEqual({
      type: 'function_result',
      call_id: 'c1',
      name: 'products',
      result: JSON.stringify({ total: 1, rows: [{ name: 'Мус' }] }),
    });
    expect('is_error' in step).toBe(false);
  });

  it('marks a failed tool with is_error and the error in the JSON result', () => {
    const step = toFunctionResult(call, { ok: false, error: 'bad days' });

    expect(step).toEqual({
      type: 'function_result',
      call_id: 'c1',
      name: 'products',
      is_error: true,
      result: JSON.stringify({ error: 'bad days' }),
    });
  });
});
