/**
 * Calls the CRM API and returns the parsed JSON.
 * On an error response it throws an Error with the server's message.
 */
export const request = async <T,>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'crm', ...init?.headers },
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.message ?? `HTTP ${response.status}`);
  }

  return response.json() as Promise<T>;
};
