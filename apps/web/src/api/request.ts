const AUTH_PATHS = ['/auth/login', '/auth/me', '/auth/logout'];

let onUnauthorized: () => void = () => {};

/** Registers what to do when a non-auth request comes back 401 (session expired). */
export const setUnauthorizedHandler = (handler: () => void) => {
  onUnauthorized = handler;
};

/** Error from a failed API call. `status` is 0 when the server could not be reached. */
export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * Calls the CRM API and returns the parsed JSON.
 * On an error response it throws an ApiError with the server's message.
 */
export const request = async <T,>(path: string, init?: RequestInit): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'crm', ...init?.headers },
    });
  } catch (error) {
    throw new ApiError(error instanceof Error ? error.message : String(error), 0);
  }

  if (response.status === 401 && !AUTH_PATHS.includes(path)) {
    onUnauthorized();
    // Never settle: the app is going to the login screen, so callers must not show an error toast.
    return new Promise<T>(() => {});
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(body.message ?? `HTTP ${response.status}`, response.status);
  }

  return response.json() as Promise<T>;
};
