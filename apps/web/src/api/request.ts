const AUTH_PATHS = ['/auth/login', '/auth/me', '/auth/logout'];

let onUnauthorized: () => void = () => {};

/** Registers what to do when a non-auth request comes back 401 (session expired). */
export const setUnauthorizedHandler = (handler: () => void) => {
  onUnauthorized = handler;
};

/**
 * Calls the CRM API and returns the parsed JSON.
 * On an error response it throws an Error with the server's message.
 */
export const request = async <T,>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'crm', ...init?.headers },
  });

  if (response.status === 401 && !AUTH_PATHS.includes(path)) {
    onUnauthorized();
    // Never settle: the app is going to the login screen, so callers must not show an error toast.
    return new Promise<T>(() => {});
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.message ?? `HTTP ${response.status}`);
  }

  return response.json() as Promise<T>;
};
