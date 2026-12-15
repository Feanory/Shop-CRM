import { describe, expect, it, vi } from 'vitest';
import type { ApiErrorInfo, AskQuestionResponse, OrderList } from '@crm/shared';
import { GeminiError } from './gemini-errors.js';
import { failedAttempt, finishedAttempt, onEachModel } from './model-fallback.js';
import type { AttemptResult } from './model-fallback.js';

const LIST_A: OrderList = { days: 7, brand: 'Kallos', items: [], total: '0.00' };
const LIST_B: OrderList = { days: 14, brand: 'Other', items: [], total: '0.00' };

const err = (message: string): ApiErrorInfo => ({ code: 'AI_UNAVAILABLE', message });
const answered = (answer: string, orderList: OrderList | null = null): AttemptResult =>
  finishedAttempt({ answer, orderList, error: null });
const retry = (orderList: OrderList | null = null, message = 'busy'): AttemptResult => ({
  response: { answer: null, orderList, error: err(message) },
  retryOnNextModel: true,
});
const stop = (orderList: OrderList | null = null, message = 'rejected'): AttemptResult => ({
  response: { answer: null, orderList, error: err(message) },
  retryOnNextModel: false,
});

const run = (models: string[], results: AttemptResult[]) => {
  let next = 0;
  const attempt = vi.fn(async (_model: string) => results[next++]);
  return { attempt, result: onEachModel(models, attempt) };
};

describe('onEachModel', () => {
  it('stops on an answer from the first model', async () => {
    const { attempt, result } = run(['a', 'b'], [answered('ok')]);
    await expect(result).resolves.toEqual({ answer: 'ok', orderList: null, error: null });
    expect(attempt.mock.calls.map((c) => c[0])).toEqual(['a']);
  });

  it('stops on an error that another model cannot fix', async () => {
    const { attempt, result } = run(['a', 'b'], [stop(null, 'nope')]);
    await expect(result).resolves.toEqual({ answer: null, orderList: null, error: err('nope') });
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('goes on to the next model when retryOnNextModel is true', async () => {
    const { attempt, result } = run(['a', 'b'], [retry(), answered('from b')]);
    await expect(result).resolves.toEqual({ answer: 'from b', orderList: null, error: null });
    expect(attempt.mock.calls.map((c) => c[0])).toEqual(['a', 'b']);
  });

  it('does not retry after the last model, and returns its error', async () => {
    const { attempt, result } = run(['a', 'b'], [retry(null, 'first'), retry(null, 'last')]);
    await expect(result).resolves.toEqual({ answer: null, orderList: null, error: err('last') });
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it('does not try a second model when there is only one', async () => {
    const { attempt, result } = run(['a'], [retry(null, 'only')]);
    await expect(result).resolves.toMatchObject({ error: err('only') });
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('uses the abandoned order list when the final response has neither an answer nor a list', async () => {
    const { result } = run(['a', 'b'], [retry(LIST_A), stop(null, 'final')]);
    await expect(result).resolves.toEqual({ answer: null, orderList: LIST_A, error: err('final') });
  });

  it('does not use the abandoned list when the final response has an answer', async () => {
    const { result } = run(['a', 'b'], [retry(LIST_A), answered('ok')]);
    await expect(result).resolves.toEqual({ answer: 'ok', orderList: null, error: null });
  });

  it('does not use the abandoned list when the final response has its own list', async () => {
    const { result } = run(['a', 'b'], [retry(LIST_A), stop(LIST_B, 'final')]);
    await expect(result).resolves.toEqual({ answer: null, orderList: LIST_B, error: err('final') });
  });

  it('keeps the latest abandoned list across three models', async () => {
    const { result } = run(['a', 'b', 'c'], [retry(LIST_A), retry(LIST_B), stop(null, 'final')]);
    await expect(result).resolves.toMatchObject({ orderList: LIST_B });
  });

  it('keeps an earlier abandoned list when a later abandoned attempt has none', async () => {
    const { result } = run(['a', 'b', 'c'], [retry(LIST_A), retry(null), stop(null, 'final')]);
    await expect(result).resolves.toMatchObject({ orderList: LIST_A });
  });

  it('throws when there are no models', async () => {
    const attempt = vi.fn();
    await expect(onEachModel([], attempt)).rejects.toThrow();
    expect(attempt).not.toHaveBeenCalled();
  });

  it('lets an exception from an attempt through', async () => {
    await expect(
      onEachModel(['a'], async () => {
        throw new TypeError('boom');
      }),
    ).rejects.toThrow('boom');
  });
});

describe('finishedAttempt', () => {
  it('wraps the response and never retries', () => {
    const response: AskQuestionResponse = { answer: 'x', orderList: null, error: null };
    expect(finishedAttempt(response)).toEqual({ response, retryOnNextModel: false });
  });
});

describe('failedAttempt', () => {
  it('turns a GeminiError into an error response with the given list and its retry flag', () => {
    expect(failedAttempt(new GeminiError('AI_UNAVAILABLE', { fallbackMayHelp: true }), LIST_A)).toEqual({
      response: {
        answer: null,
        orderList: LIST_A,
        error: { code: 'AI_UNAVAILABLE', message: 'AI is not answering now. Try again' },
      },
      retryOnNextModel: true,
    });
    expect(failedAttempt(new GeminiError('AI_REQUEST_REJECTED'), null)).toEqual({
      response: {
        answer: null,
        orderList: null,
        error: {
          code: 'AI_REQUEST_REJECTED',
          message: 'Gemini rejected the request. Check the model settings on the server',
        },
      },
      retryOnNextModel: false,
    });
  });

  it('rethrows errors that are not GeminiError', () => {
    const boom = new TypeError('boom');
    expect(() => failedAttempt(boom, null)).toThrow(boom);
  });
});
