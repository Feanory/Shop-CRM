import { HttpException } from '@nestjs/common';
import { expect } from 'vitest';
import type { ApiErrorCode, ApiErrorParams } from '@crm/shared';
import { API_ERRORS } from '../common/api-errors.js';

/** Runs `run` (sync or async) and expects an HttpException with the catalog status, code, params and English message. */
export const expectCoded = async (run: () => unknown, code: ApiErrorCode, params?: ApiErrorParams): Promise<void> => {
  let thrown: unknown;
  try {
    await run();
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBeInstanceOf(HttpException);
  const exception = thrown as HttpException;
  const entry = API_ERRORS[code];
  expect(exception.getStatus()).toBe(entry.status);
  const body = exception.getResponse() as Record<string, unknown>;
  expect(body.code).toBe(code);
  // Validation errors carry a list of messages, all other errors a single string.
  expect([body.message].flat()).toEqual([entry.message(params ?? {})]);
  expect(body.params).toEqual(params);
};
