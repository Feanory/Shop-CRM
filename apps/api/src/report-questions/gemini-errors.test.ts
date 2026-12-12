import { describe, it, expect } from 'vitest';
import { GEMINI_MESSAGES, GeminiError, errorCodeFromBody, messageForHttpError } from './gemini-errors.js';

// Assumed API:
//   GEMINI_MESSAGES: { notConfigured, keyRejected, rateLimited, unavailable, requestRejected } (owner texts)
//   messageForHttpError(status: number, body: unknown): string   (body = parsed JSON or undefined)
//   class GeminiError extends Error { constructor(message: string) }  -- message is the owner text
const invalidKeyBody = [{ error: { code: 400, status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } }];

describe('GEMINI_MESSAGES', () => {
  it('has the exact texts from contracts.md', () => {
    expect(GEMINI_MESSAGES).toEqual({
      notConfigured: 'AI не налаштований: додайте ключ Gemini в налаштування сервера',
      keyRejected: 'Gemini не прийняв ключ. Перевірте його в налаштуваннях сервера',
      rateLimited: 'Вичерпано безкоштовний ліміт Gemini. Спробуйте пізніше',
      unavailable: 'AI зараз не відповідає. Спробуйте ще раз',
      requestRejected: 'Gemini відхилив запит. Перевірте налаштування моделі на сервері',
    });
  });
});

describe('messageForHttpError', () => {
  it('AC-24: 401 means the key was rejected', () => {
    expect(messageForHttpError(401, undefined)).toBe(GEMINI_MESSAGES.keyRejected);
  });

  it('AC-24: 403 means the key was rejected', () => {
    expect(messageForHttpError(403, { error: {} })).toBe(GEMINI_MESSAGES.keyRejected);
  });

  it('AC-24: 400 with API_KEY_INVALID in an array body means the key was rejected', () => {
    expect(messageForHttpError(400, invalidKeyBody)).toBe(GEMINI_MESSAGES.keyRejected);
  });

  it('AC-24: 400 with API_KEY_INVALID in a plain object body means the key was rejected', () => {
    expect(messageForHttpError(400, invalidKeyBody[0])).toBe(GEMINI_MESSAGES.keyRejected);
  });

  it('AC-31: other 400 is a rejected request', () => {
    const body = [{ error: { code: 400, status: 'INVALID_ARGUMENT', details: [{ reason: 'SOMETHING_ELSE' }] } }];
    expect(messageForHttpError(400, body)).toBe(GEMINI_MESSAGES.requestRejected);
    expect(messageForHttpError(400, undefined)).toBe(GEMINI_MESSAGES.requestRejected);
  });

  it('AC-25: 429 is the rate limit', () => {
    expect(messageForHttpError(429, undefined)).toBe(GEMINI_MESSAGES.rateLimited);
  });

  it.each([500, 502, 503, 504])('AC-26: %i is unavailable', (status) => {
    expect(messageForHttpError(status, undefined)).toBe(GEMINI_MESSAGES.unavailable);
  });

  it.each([404, 409, 413, 422])('AC-31: %i is a rejected request', (status) => {
    expect(messageForHttpError(status, undefined)).toBe(GEMINI_MESSAGES.requestRejected);
  });
});

describe('GeminiError', () => {
  it('carries the owner text as its message', () => {
    const error = new GeminiError(GEMINI_MESSAGES.rateLimited);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe('Вичерпано безкоштовний ліміт Gemini. Спробуйте пізніше');
  });
});

describe('errorCodeFromBody', () => {
  it.each([
    [
      'the live overload body',
      { error: { message: 'high demand', code: 'service_unavailable' } },
      'service_unavailable',
    ],
    ['the live invalid key body', [{ error: { code: 400, status: 'INVALID_ARGUMENT' } }], 'INVALID_ARGUMENT'],
    ['a body without an error', {}, undefined],
  ])('reads the code from %s', (_name, body, code) => {
    expect(errorCodeFromBody(body)).toBe(code);
  });
});

describe('GeminiError.fallbackMayHelp', () => {
  it('AC-35: is false by default', () => {
    expect(new GeminiError(GEMINI_MESSAGES.unavailable).fallbackMayHelp).toBe(false);
  });

  it('AC-35: is true when the constructor option says so', () => {
    expect(new GeminiError(GEMINI_MESSAGES.unavailable, { fallbackMayHelp: true }).fallbackMayHelp).toBe(true);
  });
});

describe('GeminiError.kind', () => {
  it.each(['notConfigured', 'keyRejected', 'overloaded', 'badResponse', 'rejected'] as const)(
    'AC-30, AC-31: keeps kind %s given in the constructor options',
    (kind) => {
      const error = new GeminiError(GEMINI_MESSAGES.unavailable, { kind });
      expect(error.kind).toBe(kind);
      expect(error.message).toBe(GEMINI_MESSAGES.unavailable);
      expect(error.fallbackMayHelp).toBe(false);
    },
  );

  it('AC-31: kind and fallbackMayHelp can be given together', () => {
    const error = new GeminiError(GEMINI_MESSAGES.rateLimited, { kind: 'overloaded', fallbackMayHelp: true });
    expect(error.kind).toBe('overloaded');
    expect(error.fallbackMayHelp).toBe(true);
  });
});
