/** Reads JSON from the CRM REST API. */
export type CrmGet = (path: string) => Promise<unknown>;

export interface CrmAuth {
  /** API token sent as X-Api-Token. */
  token?: string;
  /** "user:password" for the nginx basic auth in front of the API. */
  basicAuth?: string;
}

function authHeaders(auth: CrmAuth): Record<string, string> {
  const headers: Record<string, string> = {};
  if (auth.token) {
    headers['X-Api-Token'] = auth.token;
  }
  if (auth.basicAuth) {
    headers.Authorization = `Basic ${Buffer.from(auth.basicAuth).toString('base64')}`;
  }
  return headers;
}

export function createCrmGet(baseUrl: string, auth: CrmAuth = {}): CrmGet {
  const headers = authHeaders(auth);
  const hasHeaders = Object.keys(headers).length > 0;
  return async function get(path) {
    const url = `${baseUrl}${path}`;
    let response: Response;
    if (hasHeaders) {
      response = await fetch(url, { headers });
    } else {
      response = await fetch(url);
    }
    if (!response.ok) {
      throw new Error(`CRM API ${response.status}: ${await response.text()}`);
    }
    return response.json();
  };
}

/** "/reports/summary?from=...&to=..." with only the dates that are given. */
export function summaryPath(from?: string, to?: string): string {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  return `/reports/summary?${params}`;
}
