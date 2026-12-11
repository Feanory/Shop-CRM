export const GEMINI_MESSAGES = {
  notConfigured: 'AI не налаштований: додайте ключ Gemini в налаштування сервера',
  keyRejected: 'Gemini не прийняв ключ. Перевірте його в налаштуваннях сервера',
  rateLimited: 'Вичерпано безкоштовний ліміт Gemini. Спробуйте пізніше',
  unavailable: 'AI зараз не відповідає. Спробуйте ще раз',
  requestRejected: 'Gemini відхилив запит. Перевірте налаштування моделі на сервері',
};

export type GeminiErrorKind = 'notConfigured' | 'keyRejected' | 'overloaded' | 'badResponse' | 'rejected';

export class GeminiError extends Error {
  /** True when another model may answer the same question (HTTP 429 and 5xx only). */
  readonly fallbackMayHelp: boolean;
  readonly kind: GeminiErrorKind;

  constructor(message: string, options: { kind?: GeminiErrorKind; fallbackMayHelp?: boolean } = {}) {
    super(message);
    this.name = 'GeminiError';
    this.kind = options.kind ?? 'rejected';
    this.fallbackMayHelp = options.fallbackMayHelp ?? false;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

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

export const messageForHttpError = (status: number, body: unknown): string => {
  if (status === 401 || status === 403) {
    return GEMINI_MESSAGES.keyRejected;
  }
  if (status === 400 && hasInvalidKeyReason(body)) {
    return GEMINI_MESSAGES.keyRejected;
  }
  if (status === 429) {
    return GEMINI_MESSAGES.rateLimited;
  }
  if (status >= 500) {
    return GEMINI_MESSAGES.unavailable;
  }
  return GEMINI_MESSAGES.requestRejected;
};
