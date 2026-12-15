import { describe, it, expect } from 'vitest';
import type { ApiErrorCode } from '@crm/shared';
import { API_ERRORS } from '../common/api-errors.js';
import * as geminiErrors from './gemini-errors.js';
import { GeminiError, codeForHttpError, errorCodeFromBody } from './gemini-errors.js';

// Assumed API (T-10):
//   class GeminiError extends Error { code: ApiErrorCode; kind; fallbackMayHelp;
//     constructor(code: ApiErrorCode, options?: { kind?; fallbackMayHelp? }) }  -- message is the English catalog text
//   codeForHttpError(status: number, body: unknown): ApiErrorCode             -- replaces messageForHttpError
//   GEMINI_MESSAGES and messageForHttpError no longer exist.
const invalidKeyBody = [{ error: { code: 400, status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } }];

describe('removed exports', () => {
  it('GEMINI_MESSAGES and messageForHttpError are gone', () => {
    expect(geminiErrors).not.toHaveProperty('GEMINI_MESSAGES');
    expect(geminiErrors).not.toHaveProperty('messageForHttpError');
  });
});

describe('codeForHttpError', () => {
  it('AC-24: 401 means the key was rejected', () => {
    expect(codeForHttpError(401, undefined)).toBe('AI_KEY_REJECTED');
  });

  it('AC-24: 403 means the key was rejected', () => {
    expect(codeForHttpError(403, { error: {} })).toBe('AI_KEY_REJECTED');
  });

  it('AC-24: 400 with API_KEY_INVALID in an array body means the key was rejected', () => {
    expect(codeForHttpError(400, invalidKeyBody)).toBe('AI_KEY_REJECTED');
  });

  it('AC-24: 400 with API_KEY_INVALID in a plain object body means the key was rejected', () => {
    expect(codeForHttpError(400, invalidKeyBody[0])).toBe('AI_KEY_REJECTED');
  });

  it('AC-31: other 400 is a rejected request', () => {
    const body = [{ error: { code: 400, status: 'INVALID_ARGUMENT', details: [{ reason: 'SOMETHING_ELSE' }] } }];
    expect(codeForHttpError(400, body)).toBe('AI_REQUEST_REJECTED');
    expect(codeForHttpError(400, undefined)).toBe('AI_REQUEST_REJECTED');
  });

  it('AC-25: 429 is the rate limit', () => {
    expect(codeForHttpError(429, undefined)).toBe('AI_RATE_LIMITED');
  });

  it.each([500, 502, 503, 504])('AC-26: %i is unavailable', (status) => {
    expect(codeForHttpError(status, undefined)).toBe('AI_UNAVAILABLE');
  });

  it.each([404, 409, 413, 422])('AC-31: %i is a rejected request', (status) => {
    expect(codeForHttpError(status, undefined)).toBe('AI_REQUEST_REJECTED');
  });
});

describe('GeminiError', () => {
  it.each([
    'AI_NOT_CONFIGURED',
    'AI_KEY_REJECTED',
    'AI_RATE_LIMITED',
    'AI_UNAVAILABLE',
    'AI_REQUEST_REJECTED',
    'RECOGNITION_FAILED',
  ] as ApiErrorCode[])('carries the code %s and its English catalog text as the message', (code) => {
    const error = new GeminiError(code);
    expect(error).toBeInstanceOf(Error);
    expect(error.code).toBe(code);
    expect(error.message).toBe(API_ERRORS[code].message({}));
  });

  it('the rate-limit message is the English text from the catalog', () => {
    expect(new GeminiError('AI_RATE_LIMITED').message).toBe('The free Gemini limit is used up. Try later');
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
    expect(new GeminiError('AI_UNAVAILABLE').fallbackMayHelp).toBe(false);
  });

  it('AC-35: is true when the constructor option says so', () => {
    expect(new GeminiError('AI_UNAVAILABLE', { fallbackMayHelp: true }).fallbackMayHelp).toBe(true);
  });
});

describe('GeminiError.kind', () => {
  it.each(['notConfigured', 'keyRejected', 'overloaded', 'badResponse', 'rejected'] as const)(
    'AC-30, AC-31: keeps kind %s given in the constructor options',
    (kind) => {
      const error = new GeminiError('AI_UNAVAILABLE', { kind });
      expect(error.kind).toBe(kind);
      expect(error.code).toBe('AI_UNAVAILABLE');
      expect(error.message).toBe('AI is not answering now. Try again');
      expect(error.fallbackMayHelp).toBe(false);
    },
  );

  it('defaults to kind rejected', () => {
    expect(new GeminiError('AI_REQUEST_REJECTED').kind).toBe('rejected');
  });

  it('AC-31: kind and fallbackMayHelp can be given together', () => {
    const error = new GeminiError('AI_RATE_LIMITED', { kind: 'overloaded', fallbackMayHelp: true });
    expect(error.kind).toBe('overloaded');
    expect(error.fallbackMayHelp).toBe(true);
  });
});
