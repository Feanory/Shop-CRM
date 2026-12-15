import type { ApiErrorBody, ApiErrorInfo, ApiErrorCode, ApiErrorParams } from '@crm/shared';

type ApiErrorItem = NonNullable<ApiErrorBody['errors']>[number];

const AUTH_PATHS = ['/auth/login', '/auth/me', '/auth/logout'];

let onUnauthorized: () => void = () => {};

/** Registers what to do when a non-auth request comes back 401 (session expired). */
export const setUnauthorizedHandler = (handler: () => void) => {
  onUnauthorized = handler;
};

/** Error from a failed API call. `status` is 0 when the server could not be reached. */
export class ApiError extends Error {
  status: number;
  /** Machine-readable error code from the API, or NO_CONNECTION. */
  code?: ApiErrorCode | 'NO_CONNECTION';
  params?: ApiErrorParams;
  /** One entry per failed validation rule. */
  items?: ApiErrorItem[];

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const LOST_CONNECTION_STATUSES = [502, 503, 504];

const isAbort = (error: unknown) => (error as { name?: string } | null)?.name === 'AbortError';

const messageOf = (body: Partial<ApiErrorBody> | null, status: number): string => {
  const message = body?.message;
  if (Array.isArray(message)) {
    return message.join('; ');
  }
  return message ?? `HTTP ${status}`;
};

const errorFrom = (body: Partial<ApiErrorBody> | null, status: number): ApiError => {
  const error = new ApiError(messageOf(body, status), status);
  if (body === null) {
    if (LOST_CONNECTION_STATUSES.includes(status)) {
      error.code = 'NO_CONNECTION';
    }
    return error;
  }
  error.code = body.code;
  error.params = body.params;
  if (Array.isArray(body.errors)) {
    error.items = body.errors;
  }
  return error;
};

/** An error the API returned inside a 200 response (for example the AI error of a question). */
export const apiErrorFromInfo = (info: ApiErrorInfo): ApiError => {
  const error = new ApiError(info.message, 200);
  error.code = info.code;
  error.params = info.params;
  return error;
};

/**
 * Calls the CRM API and returns the parsed JSON.
 * On an error response it throws an ApiError with the server's message.
 */
export const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'crm', ...init?.headers },
    });
  } catch (error) {
    const failure = new ApiError(error instanceof Error ? error.message : String(error), 0);
    if (!isAbort(error)) {
      failure.code = 'NO_CONNECTION';
    }
    throw failure;
  }

  if (response.status === 401 && !AUTH_PATHS.includes(path)) {
    onUnauthorized();
    // Never settle: the app is going to the login screen, so callers must not show an error toast.
    return new Promise<T>(() => {});
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw errorFrom(body, response.status);
  }

  return response.json() as Promise<T>;
};
