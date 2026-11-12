/** Reads JSON from the CRM REST API. */
export type CrmGet = (path: string) => Promise<unknown>;

export function createCrmGet(baseUrl: string): CrmGet {
  return async function get(path) {
    const response = await fetch(`${baseUrl}${path}`);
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
