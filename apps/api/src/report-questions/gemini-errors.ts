import type { ApiErrorCode } from '@crm/shared';
import { API_ERRORS } from '../common/api-errors.js';

export type GeminiErrorKind = 'notConfigured' | 'keyRejected' | 'overloaded' | 'badResponse' | 'rejected';

export class GeminiError extends Error {
  /** True when another model may answer the same question (HTTP 429 and 5xx only). */
  readonly fallbackMayHelp: boolean;
  readonly kind: GeminiErrorKind;
  readonly code: ApiErrorCode;

  constructor(code: ApiErrorCode, options: { kind?: GeminiErrorKind; fallbackMayHelp?: boolean } = {}) {
    super(API_ERRORS[code].message({}));
    this.name = 'GeminiError';
    this.code = code;
    this.kind = options.kind ?? 'rejected';
    this.fallbackMayHelp = options.fallbackMayHelp ?? false;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

// Gemini sends the error either as an object or as an array with one object.
const findErrorObject = (body: unknown): Record<string, unknown> | undefined => {
  const first = Array.isArray(body) ? body[0] : body;
  if (!isRecord(first) || !isRecord(first.error)) {
    return undefined;
  }
  return first.error;
};

export const errorCodeFromBody = (body: unknown): string | undefined => {
  const error = findErrorObject(body);
  if (error && typeof error.status === 'string') {
    return error.status;
  }
  // Errors of the model itself have a text code instead of a status.
  if (error && typeof error.code === 'string') {
    return error.code;
  }
  return undefined;
};

const hasInvalidKeyReason = (body: unknown): boolean => {
  const error = findErrorObject(body);
  if (!error || !Array.isArray(error.details)) {
    return false;
  }
  return error.details.some((detail) => isRecord(detail) && detail.reason === 'API_KEY_INVALID');
};

export const kindForHttpError = (status: number, body: unknown): GeminiErrorKind => {
  if (status === 401 || status === 403) {
    return 'keyRejected';
  }
  if (status === 400 && hasInvalidKeyReason(body)) {
    return 'keyRejected';
  }
  if (status === 429 || status >= 500) {
    return 'overloaded';
  }
  return 'rejected';
};

export const codeForHttpError = (status: number, body: unknown): ApiErrorCode => {
  if (status === 401 || status === 403) {
    return 'AI_KEY_REJECTED';
  }
  if (status === 400 && hasInvalidKeyReason(body)) {
    return 'AI_KEY_REJECTED';
  }
  if (status === 429) {
    return 'AI_RATE_LIMITED';
  }
  if (status >= 500) {
    return 'AI_UNAVAILABLE';
  }
  return 'AI_REQUEST_REJECTED';
};
