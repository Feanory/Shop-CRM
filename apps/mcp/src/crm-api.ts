/** Reads JSON from the CRM REST API. */
export type CrmGet = (path: string) => Promise<unknown>;

export function createCrmGet(baseUrl: string, token?: string): CrmGet {
  return async function get(path) {
    const url = `${baseUrl}${path}`;
    let response: Response;
    if (token) {
      response = await fetch(url, { headers: { 'X-Api-Token': token } });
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
